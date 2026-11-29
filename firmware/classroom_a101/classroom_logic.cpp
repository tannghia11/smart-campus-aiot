#include <ArduinoJson.h>
#include <WiFi.h>
#include "config.h"
#include "classroom_logic.h"
#include "mqtt_manager.h"
#include "wifi_manager.h"
#include "sensor_manager.h"
#include "relay_manager.h"
#include "oled_manager.h"

// ===================== Trang thai noi bo =====================
static String scene = "WAITING";
static String deviceMode = "auto";        // auto | manual
static unsigned long manualUntil = 0;     // het han override manual

// Noi dung OLED tu Master (topic display)
static OledData oled;
static bool remoteTemp = false;           // Master dang gui nhiet do cho OLED
static bool remoteHumid = false;          // Master dang gui do am cho OLED

// Chu ky
static unsigned long lastDataPublish = 0;
static unsigned long lastHeartbeat = 0;
static unsigned long lastOledPush = 0;

// Canh bao + dedup
static unsigned long lastFireAlert = 0;
static unsigned long lastVibAlert = 0;
static unsigned long lastAirAlert = 0;

// Buzzer (non-blocking)
static int buzzBeepsLeft = 0;
static int buzzOnMs = 0;
static int buzzOffMs = 0;
static bool buzzPhaseOn = false;
static unsigned long buzzPhaseUntil = 0;

static bool ledAlertOn = false;

// ===================== Helper =====================
static void buzz(int beeps, int onMs, int offMs) {
  buzzBeepsLeft = beeps;
  buzzOnMs = onMs;
  buzzOffMs = offMs;
  buzzPhaseOn = true;
  buzzPhaseUntil = millis() + onMs;
  digitalWrite(PIN_BUZZER, HIGH);
}

static void buzz_update() {
  if (buzzBeepsLeft <= 0) {
    digitalWrite(PIN_BUZZER, LOW);
    return;
  }
  unsigned long now = millis();
  if (now < buzzPhaseUntil) return;

  if (buzzPhaseOn) {
    buzzPhaseOn = false;
    buzzPhaseUntil = now + buzzOffMs;
    digitalWrite(PIN_BUZZER, LOW);
  } else {
    buzzBeepsLeft--;
    if (buzzBeepsLeft <= 0) {
      digitalWrite(PIN_BUZZER, LOW);
      return;
    }
    buzzPhaseOn = true;
    buzzPhaseUntil = now + buzzOnMs;
    digitalWrite(PIN_BUZZER, HIGH);
  }
}

static String epochText() {
  time_t epoch = time(nullptr);
  if (epoch < 1600000000) epoch = millis() / 1000UL;
  return String((uint32_t)epoch);
}

// ===================== Publish =====================
static void publish_registration() {
  DynamicJsonDocument doc(512);
  doc["node_id"] = NODE_ID;
  doc["name"] = NODE_NAME;
  doc["role"] = "expansion";
  doc["location"] = ROOM_LOCATION;
  doc["firmware"] = FIRMWARE_VERSION;
  doc["ip"] = WiFi.localIP().toString();
  doc["mac"] = WiFi.macAddress();
  doc["sensors"] = "dht22,bh1750,mq135,pir,flame,vibration";
  doc["devices"] = "light,fan";

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_REGISTER, out, true);
}

static void publish_heartbeat() {
  unsigned long now = millis();
  if (lastHeartbeat != 0 && now - lastHeartbeat < HEARTBEAT_MS) return;
  if (!mqtt_connected()) return;
  lastHeartbeat = now;

  DynamicJsonDocument doc(512);
  doc["node_id"] = NODE_ID;
  doc["name"] = NODE_NAME;
  doc["role"] = "expansion";
  doc["status"] = "online";
  doc["firmware"] = FIRMWARE_VERSION;
  doc["ip"] = WiFi.localIP().toString();
  doc["mac"] = WiFi.macAddress();
  doc["rssi"] = WiFi.RSSI();
  doc["uptime"] = now / 1000UL;
  doc["free_heap"] = ESP.getFreeHeap();
  doc["scene"] = scene;
  doc["timestamp"] = epochText();

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_STATUS, out, true);
}

static void publish_data() {
  SensorData s = sensors_get();

  DynamicJsonDocument doc(768);
  doc["node_id"] = NODE_ID;
  doc["room"] = DEFAULT_ROOM;
  doc["name"] = NODE_NAME;
  doc["firmware"] = FIRMWARE_VERSION;
  doc["ip"] = WiFi.localIP().toString();
  doc["mac"] = WiFi.macAddress();
  doc["rssi"] = WiFi.RSSI();
  doc["uptime"] = millis() / 1000UL;
  doc["free_heap"] = ESP.getFreeHeap();
  // KHONG gui "status": Master la nguon su that cho trang thai phong.
  // Gui status tu telemetry se ghi de noi dung OLED vua cap nhat tu web.
  if (!isnan(s.temperature)) doc["temp"] = s.temperature;
  if (!isnan(s.humidity)) doc["humidity"] = s.humidity;
  doc["air"] = s.airIndex;
  if (s.lux >= 0) doc["lux"] = (int)s.lux;
  doc["light"] = relay_light_on() ? "on" : "off";
  doc["fan"] = relay_fan_on() ? "on" : "off";
  doc["mode"] = deviceMode;
  doc["presence"] = s.motion;
  doc["timestamp"] = epochText();

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_DATA, out, false);
}

static void publish_ack(const String& requestId, const String& cmd,
                        const String& result, const String& intent,
                        const String& message, const String& stateText,
                        JsonVariant data) {
  DynamicJsonDocument ack(384);
  ack["node_id"] = NODE_ID;
  ack["room"] = DEFAULT_ROOM;
  ack["request_id"] = requestId;
  ack["result"] = result;
  ack["cmd"] = cmd;
  ack["intent"] = intent;
  ack["message"] = message;
  if (stateText.length()) ack["state"] = stateText;
  if (!data.isNull()) ack["data"] = data;
  ack["timestamp"] = epochText();

  String out;
  serializeJson(ack, out);
  mqtt_publish(TOPIC_ACK, out, false);
}

static void publish_alert(const char* level, const char* code, const String& message) {
  DynamicJsonDocument doc(384);
  doc["node_id"] = NODE_ID;
  doc["room"] = DEFAULT_ROOM;
  doc["subsystem"] = "classroom";
  doc["level"] = level;
  doc["code"] = code;
  doc["message"] = message;
  doc["timestamp"] = epochText();

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_ALERT, out, false);
  oled_alert_banner(message);
}

// ===================== Dieu khien AUTO =====================
static void apply_auto_control() {
  if (deviceMode != "auto") return;
  if (scene == "MAINTENANCE") return;   // bao tri: tam dung logic tu dong

  SensorData s = sensors_get();
  if (isnan(s.temperature)) return;

  bool someone = sensors_motion_active();

  // Den: co nguoi + thieu sang -> bat; khong nguoi / sang ban ngoai -> tat
  if (someone && s.lux >= 0 && s.lux < LIGHT_ON_LUX) {
    relay_set_light(true);
  } else if (!someone || (s.lux >= 0 && s.lux > LIGHT_OFF_LUX)) {
    relay_set_light(false);
  }

  // Quat: nong / khong khi kem -> bat; lanh lai + khong khi tot -> tat (hysteresis)
  bool fanOn = relay_fan_on();
  if (!fanOn && (s.temperature >= FAN_ON_TEMP || s.airIndex >= FAN_ON_AIR)) {
    relay_set_fan(true);
  } else if (fanOn && s.temperature <= FAN_OFF_TEMP && s.airIndex <= FAN_OFF_AIR) {
    relay_set_fan(false);
  }
}

// ===================== Canh bao =====================
static void check_alerts() {
  SensorData s = sensors_get();
  unsigned long now = millis();

  // LUA - critical, keu lien tuc khi con lua
  if (s.flame) {
    digitalWrite(PIN_LED_ALERT, HIGH);
    ledAlertOn = true;
    if (now - lastFireAlert > ALERT_DEDUP_MS) {
      lastFireAlert = now;
      publish_alert("critical", "CLASSROOM_FIRE",
                    "A101: PHAT HIEN LUA - KIEM TRA NGAY!");
    }
    if (buzzBeepsLeft <= 0) buzz(100, 100, 100);
  } else if (ledAlertOn) {
    digitalWrite(PIN_LED_ALERT, LOW);
    ledAlertOn = false;
  }

  // RUNG - warning
  if (s.vibration && now - lastVibAlert > ALERT_DEDUP_MS) {
    lastVibAlert = now;
    publish_alert("warning", "CLASSROOM_VIBRATION",
                  "A101: Phat hien rung dong");
    buzz(2, 120, 120);
  }

  // KHONG KHI - warning (chi so tuong doi, khong phai ppm)
  if (s.airIndex >= AIR_ALERT_LEVEL && now - lastAirAlert > ALERT_DEDUP_MS) {
    lastAirAlert = now;
    publish_alert("warning", "CLASSROOM_AIR_QUALITY",
                  "A101: Chi so khong khi " + String(s.airIndex) + "/100");
    buzz(1, 500, 100);
  }
}

// ===================== Lenh dieu khien (voice / dashboard) =====================
static void handle_control(DynamicJsonDocument& doc) {
  String cmd = doc["cmd"] | "";
  String requestId = doc["request_id"] | "";
  String source = doc["source"] | "master";
  bool fromVoice = (source == "voice_assistant");
  String modeField = doc["mode"] | "";

  if (cmd == "light" || cmd == "fan") {
    String state = doc["state"] | "";
    if (fromVoice) {
      String cmdUpper = cmd;
      cmdUpper.toUpperCase();
      oled_voice_popup("DANG XU LY", "LENH " + cmdUpper);
    }

    if (state != "on" && state != "off") {
      publish_ack(requestId, cmd, "REJECTED", "SET_DEVICE",
                  "TRANG THAI KHONG HOP LE", "", JsonVariant());
      if (fromVoice) oled_voice_popup("VOICE", "LENH KHONG RO");
      return;
    }
    bool on = (state == "on");
    if (cmd == "light") relay_set_light(on); else relay_set_fan(on);

    // Dieu khien truc tiep = override manual (tu ve auto sau MANUAL_TIMEOUT)
    if (modeField != "auto") {
      deviceMode = "manual";
      manualUntil = millis() + MANUAL_TIMEOUT_MS;
    }

    String device = (cmd == "light") ? "DEN" : "QUAT";
    String msg = String(on ? "DA BAT " : "DA TAT ") + device + " PHONG " + DEFAULT_ROOM;
    publish_ack(requestId, cmd, "SUCCESS", "SET_DEVICE", msg, state, JsonVariant());
    if (fromVoice) {
      oled_voice_popup("VOICE", String(on ? "DA BAT " : "DA TAT ") + device);
      buzz(1, 80, 50);
    }
    publish_data();
    return;
  }

  if (cmd == "scene") {
    String newScene = doc["scene"] | "";
    if (newScene != "IN_CLASS" && newScene != "BREAK" && newScene != "EMPTY" &&
        newScene != "WAITING" && newScene != "MAINTENANCE") {
      publish_ack(requestId, cmd, "REJECTED", "SET_SCENE",
                  "SCENE KHONG HOP LE", "", JsonVariant());
      if (fromVoice) oled_voice_popup("VOICE", "LENH KHONG RO");
      return;
    }
    scene = newScene;
    String msg = "CHE DO " + newScene;
    publish_ack(requestId, cmd, "SUCCESS", "SET_SCENE", msg, newScene, JsonVariant());
    if (fromVoice) {
      oled_voice_popup("VOICE", msg);
      buzz(1, 80, 50);
    }
    publish_data();
    return;
  }

  if (cmd == "report") {
    String device = doc["device"] | "";
    if (fromVoice) oled_voice_popup("DANG XU LY", "DOC " + device);
    sensors_force_read();
    SensorData s = sensors_get();

    DynamicJsonDocument data(128);
    String msg;
    if (device == "temperature") {
      if (isnan(s.temperature)) {
        publish_ack(requestId, cmd, "FAILED", "GET_SENSOR",
                    "CHUA DOC DUOC NHIET DO", "", JsonVariant());
        return;
      }
      data["temperature"] = s.temperature;
      msg = "NHIET DO " + String(s.temperature, 1) + " DO C";
    } else if (device == "humidity") {
      if (isnan(s.humidity)) {
        publish_ack(requestId, cmd, "FAILED", "GET_SENSOR",
                    "CHUA DOC DUOC DO AM", "", JsonVariant());
        return;
      }
      data["humidity"] = s.humidity;
      msg = "DO AM " + String(s.humidity, 1) + " PHAN TRAM";
    } else if (device == "air") {
      data["air"] = s.airIndex;
      msg = "CHI SO KHONG KHI " + String(s.airIndex) + " TRAM";
    } else if (device == "light") {
      if (s.lux < 0) {
        publish_ack(requestId, cmd, "FAILED", "GET_SENSOR",
                    "CHUA DOC DUOC ANH SANG", "", JsonVariant());
        return;
      }
      data["lux"] = (int)s.lux;
      msg = "ANH SANG " + String((int)s.lux) + " LUX";
    } else {
      publish_ack(requestId, cmd, "REJECTED", "GET_SENSOR",
                  "KHONG RO THIET BI", "", JsonVariant());
      if (fromVoice) oled_voice_popup("VOICE", "LENH KHONG RO");
      return;
    }

    publish_ack(requestId, cmd, "SUCCESS", "GET_SENSOR", msg, "",
                data.as<JsonVariant>());
    if (fromVoice) {
      oled_voice_popup("VOICE", msg);
      buzz(1, 80, 50);
    }
    return;
  }

  if (cmd == "mode") {
    if (modeField == "manual") {
      deviceMode = "manual";
      manualUntil = millis() + MANUAL_TIMEOUT_MS;
    } else {
      deviceMode = "auto";
      manualUntil = 0;
    }
    publish_ack(requestId, cmd, "SUCCESS", "SET_MODE",
                "CHE DO " + deviceMode, deviceMode, JsonVariant());
    return;
  }

  publish_ack(requestId, cmd, "REJECTED", "UNKNOWN",
              "LENH KHONG HOP LE", "", JsonVariant());
  if (fromVoice) {
    oled_voice_popup("VOICE", "LENH KHONG RO");
    buzz(2, 120, 120);
  }
}

// Master day noi dung OLED cho phong
static void handle_display(DynamicJsonDocument& doc) {
  if (!doc["room"].isNull()) oled.room = String((const char*)doc["room"]);
  if (!doc["status"].isNull()) scene = String((const char*)doc["status"]);
  if (!doc["subject"].isNull()) oled.subject = String((const char*)doc["subject"]);
  if (!doc["teacher"].isNull()) oled.teacher = String((const char*)doc["teacher"]);
  if (!doc["students"].isNull()) oled.students = String((const char*)doc["students"]);

  // Neu Master gui nhiet do / do am (tu web hoac DB) thi uu tien hien thi,
  // nguoc lai tiep tuc lay tu cam bien DHT22.
  remoteTemp = !doc["temp"].isNull();
  if (remoteTemp) oled.tempText = String(doc["temp"].as<float>(), 1) + "C";
  remoteHumid = !doc["humidity"].isNull();
  if (remoteHumid) oled.humidText = String(doc["humidity"].as<float>(), 0) + "%";

  oled.scene = scene;
  oled_show(oled);   // cap nhat OLED ngay, khong doi chu ky 1s

  Serial.print(F("OLED display <- "));
  Serial.print(scene);
  Serial.print(F(" | "));
  Serial.print(oled.subject);
  Serial.print(F(" | GV "));
  Serial.print(oled.teacher);
  Serial.print(F(" | SV "));
  Serial.println(oled.students);
}

// ===================== API public =====================
void logic_init() {
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_LED_ALERT, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);
  digitalWrite(PIN_LED_ALERT, LOW);

  remoteTemp = false;
  remoteHumid = false;

  oled.room = DEFAULT_ROOM;
  oled.scene = scene;
  oled.subject = "--";
  oled.teacher = "--";
  oled.students = "--";
  oled.tempText = "--";
  oled.humidText = "--";
  oled.deviceLine = "D:TAT Q:TAT AUTO";
  oled.mqttUp = false;
  oled.wifiUp = false;
  oled_show(oled);
}

void logic_on_mqtt_connected() {
  publish_registration();
  publish_data();
  lastHeartbeat = 0;
}

void logic_handle_message(const String& topic, const String& payload) {
  DynamicJsonDocument doc(768);
  DeserializationError err = deserializeJson(doc, payload);
  if (err) {
    Serial.print(F("JSON error: "));
    Serial.println(err.c_str());
    return;
  }

  if (topic == TOPIC_CONTROL) {
    handle_control(doc);
  } else if (topic == TOPIC_DISPLAY) {
    handle_display(doc);
  }
}

void logic_update() {
  // Het han override manual -> tu ve auto
  if (deviceMode == "manual" && manualUntil != 0 && millis() > manualUntil) {
    deviceMode = "auto";
    manualUntil = 0;
  }

  // Nut vat ly tai cho -> override manual
  if (button_light_toggled()) {
    relay_set_light(!relay_light_on());
    deviceMode = "manual";
    manualUntil = millis() + MANUAL_TIMEOUT_MS;
  }
  if (button_fan_toggled()) {
    relay_set_fan(!relay_fan_on());
    deviceMode = "manual";
    manualUntil = millis() + MANUAL_TIMEOUT_MS;
  }

  apply_auto_control();
  check_alerts();
  buzz_update();
  publish_heartbeat();

  // Telemetry moi 5s
  unsigned long now = millis();
  if (now - lastDataPublish >= DATA_PUBLISH_MS && mqtt_connected()) {
    lastDataPublish = now;
    publish_data();
  }

  // OLED moi 1s
  if (now - lastOledPush >= OLED_REFRESH_MS) {
    lastOledPush = now;
    SensorData s = sensors_get();

    oled.scene = scene;
    if (!remoteTemp) {
      if (!isnan(s.temperature)) {
        oled.tempText = String(s.temperature, 1) + "C";
      } else {
        oled.tempText = "--C";
      }
    }
    if (!remoteHumid) {
      if (!isnan(s.humidity)) {
        oled.humidText = String(s.humidity, 0) + "%";
      } else {
        oled.humidText = "--%";
      }
    }

    String line = "D:";
    line += relay_light_on() ? "BAT" : "TAT";
    line += " Q:";
    line += relay_fan_on() ? "BAT" : "TAT";
    line += " ";
    line += (deviceMode == "auto") ? "AUTO" : "MAN";
    line += " K:";
    line += String(s.airIndex);
    oled.deviceLine = line;

    oled.mqttUp = mqtt_connected();
    oled.wifiUp = wifi_connected();
    oled_show(oled);
  }
}

String logic_scene() { return scene; }
String logic_device_mode() { return deviceMode; }
