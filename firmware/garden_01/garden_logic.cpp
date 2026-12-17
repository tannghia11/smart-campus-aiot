#include <ArduinoJson.h>
#include <WiFi.h>
#include "config.h"
#include "log_port.h"
#include "garden_logic.h"
#include "mqtt_manager.h"
#include "wifi_manager.h"
#include "sensor_manager.h"
#include "pump_manager.h"
#include "lcd_manager.h"

// ===================== Trang thai noi bo =====================
static String pumpMode = "auto";   // auto | manual (web/backend dieu khien)
static float soilThreshold = DEFAULT_SOIL_THRESHOLD;

static unsigned long lastDataPublish = 0;
static unsigned long lastHeartbeat = 0;
static unsigned long lastLowWaterAlert = 0;
static unsigned long lastOverflowAlert = 0;
static unsigned long lastDhtAlert = 0;
static unsigned long lastLocalWatered = 0;
static bool lastPumpState = false;

// Nut nhan tai cho
static bool lastBtnLevel = HIGH;
static unsigned long lastBtnChange = 0;
static bool btnPrevPressed = false;

static void syncPumpState() { lastPumpState = pump_is_on(); }

// ===================== Helper =====================
static String epochText() {
  time_t epoch = time(nullptr);
  if (epoch < 1600000000) epoch = millis() / 1000UL;
  return String((uint32_t)epoch);
}

static float clampPercent(float v) {
  return constrain(v, 0.0f, 100.0f);
}

static const char* pumpStateText() {
  return pump_is_on() ? "on" : "off";
}

// Gan 2 dong LCD dang hien thi + so trang vao payload (de web ve lai man hinh LCD)
static void addLcdFields(DynamicJsonDocument& doc) {
  char l0[LCD_COLS + 1];
  char l1[LCD_COLS + 1];
  uint8_t pg = 0;
  if (lcd_snapshot(l0, sizeof(l0), l1, sizeof(l1), &pg)) {
    doc["lcd_line1"] = l0;
    doc["lcd_line2"] = l1;
    doc["lcd_page"] = pg;
  }
}

// ===================== Publish =====================
static void publish_registration() {
  DynamicJsonDocument doc(512);
  doc["node_id"] = NODE_ID;
  doc["name"] = NODE_NAME;
  doc["role"] = "garden";
  doc["zone"] = ZONE_NAME;
  doc["location"] = ZONE_NAME;
  doc["firmware"] = FIRMWARE_VERSION;
  doc["ip"] = WiFi.localIP().toString();
  doc["mac"] = WiFi.macAddress();
  doc["sensors"] = "soil_moisture,dht22,bh1750,water_level,ir_lm393";
  doc["display"] = "lcd16x2_i2c";
  doc["devices"] = "pump";

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_REGISTER, out, true);
  Log.println(F("REGISTER -> campus/garden/register"));
}

static void publish_heartbeat() {
  unsigned long now = millis();
  if (lastHeartbeat != 0 && now - lastHeartbeat < HEARTBEAT_MS) return;
  if (!mqtt_connected()) return;
  lastHeartbeat = now;

  GardenData s = sensors_get();

  DynamicJsonDocument doc(768);
  doc["node_id"] = NODE_ID;
  doc["name"] = NODE_NAME;
  doc["role"] = "garden";
  doc["status"] = "online";
  doc["zone"] = ZONE_NAME;
  doc["firmware"] = FIRMWARE_VERSION;
  doc["ip"] = WiFi.localIP().toString();
  doc["mac"] = WiFi.macAddress();
  doc["rssi"] = WiFi.RSSI();
  doc["uptime"] = now / 1000UL;
  doc["free_heap"] = ESP.getFreeHeap();
  if (s.soilMoisture >= 0) doc["soil_moisture"] = round(s.soilMoisture * 10) / 10.0;
  if (s.waterLevel >= 0) doc["water_level"] = round(s.waterLevel * 10) / 10.0;
  doc["ir_detected"] = s.irDetected;
  addLcdFields(doc);
  doc["pump_state"] = pumpStateText();
  doc["pump_mode"] = pumpMode;
  doc["soil_threshold"] = soilThreshold;
  doc["timestamp"] = epochText();

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_STATUS, out, true);
}

static void publish_data() {
  GardenData s = sensors_get();

  DynamicJsonDocument doc(896);
  doc["node_id"] = NODE_ID;
  doc["zone"] = ZONE_NAME;
  doc["name"] = NODE_NAME;
  doc["firmware"] = FIRMWARE_VERSION;
  doc["ip"] = WiFi.localIP().toString();
  doc["mac"] = WiFi.macAddress();
  doc["rssi"] = WiFi.RSSI();
  doc["uptime"] = millis() / 1000UL;
  doc["free_heap"] = ESP.getFreeHeap();

  // 5 cam bien hien thi tren web Smart Garden
  if (s.soilMoisture >= 0) doc["soil_moisture"] = round(s.soilMoisture * 10) / 10.0;
  if (!isnan(s.temperature)) doc["temperature"] = round(s.temperature * 10) / 10.0;
  if (!isnan(s.humidity)) doc["humidity"] = round(s.humidity * 10) / 10.0;
  if (s.lux >= 0) doc["light_intensity"] = (int)s.lux;
  if (s.waterLevel >= 0) doc["water_level"] = round(s.waterLevel * 10) / 10.0;
  doc["ir_detected"] = s.irDetected;
  addLcdFields(doc);

  doc["pump_state"] = pumpStateText();
  doc["pump_mode"] = pumpMode;
  doc["soil_threshold"] = soilThreshold;
  doc["timestamp"] = epochText();

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_DATA, out, false);
  Log.print(F("DATA -> campus/garden/data: "));
  Log.println(out);
}

static void publish_ack(const String& message) {
  DynamicJsonDocument doc(384);
  doc["node_id"] = NODE_ID;
  doc["pump_state"] = pumpStateText();
  doc["message"] = message;
  doc["timestamp"] = epochText();

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_ACK, out, false);
  Log.print(F("ACK: "));
  Log.println(message);
}

static void publish_alert(const char* level, const char* code, const String& message) {
  DynamicJsonDocument doc(384);
  doc["node_id"] = NODE_ID;
  doc["zone"] = ZONE_NAME;
  doc["level"] = level;
  doc["code"] = code;
  doc["message"] = message;
  doc["timestamp"] = epochText();

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_ALERT, out, false);
  Log.print(F("ALERT: "));
  Log.println(message);
}

// ===================== Lenh tu Master / Dashboard (web) =====================
// Web -> /api/garden/control -> backend publish campus/control/garden-01
static void handle_control(DynamicJsonDocument& doc) {
  String cmd = doc["cmd"] | "";
  cmd.toLowerCase();

  if (cmd == "pump") {
    String state = doc["state"] | "";
    state.toLowerCase();
    if (state != "on" && state != "off") {
      publish_ack("TRANG THAI BOM KHONG HOP LE");
      return;
    }

    if (!doc["mode"].isNull()) {
      String m = doc["mode"].as<String>();
      m.toLowerCase();
      if (m == "auto" || m == "manual") pumpMode = m;
    }

    if (state == "on") {
      GardenData s = sensors_get();
      if (s.waterLevel >= 0 && s.waterLevel <= WATER_CUTOFF_PERCENT) {
        pump_off();
        syncPumpState();
        publish_ack("TU CHOI: muc nuoc qua thap (" + String(s.waterLevel, 1) + "%)");
        publish_alert("critical", "GARDEN_LOW_WATER",
                      String(ZONE_NAME) + ": muc nuoc thap - khong bat bom");
        publish_data();
        return;
      }
      uint32_t duration = doc["duration"] | (uint32_t)PUMP_MAX_SECONDS;
      pump_on_for(duration);
      syncPumpState();
      publish_ack("Da bat bom " + String(pump_remaining_seconds()) + "s (mode " + pumpMode + ")");
    } else {
      pump_off();
      syncPumpState();
      publish_ack("Da tat bom");
    }

    publish_data();
    return;
  }

  if (cmd == "config") {
    if (!doc["mode"].isNull()) {
      String m = doc["mode"].as<String>();
      m.toLowerCase();
      if (m == "auto" || m == "manual") pumpMode = m;
    }
    if (!doc["soil_threshold"].isNull()) {
      soilThreshold = clampPercent(doc["soil_threshold"].as<float>());
    }
    publish_ack("Da cap nhat cau hinh (mode " + pumpMode +
                ", nguong " + String(soilThreshold, 1) + "%)");
    publish_data();
    return;
  }

  if (cmd == "mode") {
    String m = doc["mode"] | "";
    m.toLowerCase();
    if (m != "auto" && m != "manual") {
      publish_ack("CHE DO KHONG HOP LE");
      return;
    }
    pumpMode = m;
    publish_ack("Da chuyen che do " + pumpMode);
    publish_data();
    return;
  }

  if (cmd == "reboot") {
    publish_ack("Node se khoi dong lai");
    delay(300);
    ESP.restart();
    return;
  }

  publish_ack("LENH KHONG HOP LE: " + cmd);
}

// ===================== An toan bom tuoi =====================
static void check_safety() {
  GardenData s = sensors_get();
  unsigned long now = millis();

  // Het nuoc -> ngat bom ngay (uu tien cao nhat)
  if (pump_is_on() && s.waterLevel >= 0 && s.waterLevel <= WATER_CUTOFF_PERCENT) {
    pump_off();
    syncPumpState();
    Log.println(F("LOW WATER -> pump OFF"));
    if (now - lastLowWaterAlert >= ALERT_DEDUP_MS) {
      lastLowWaterAlert = now;
      publish_alert("critical", "GARDEN_LOW_WATER",
                    String(ZONE_NAME) + ": muc nuoc " + String(s.waterLevel, 1) +
                    "% - da ngat bom");
    }
    publish_ack("Da ngat bom do muc nuoc thap");
    publish_data();
  }

  // Muc nuoc cao -> canh bao tran
  if (s.waterLevel >= WATER_FULL_PERCENT && now - lastOverflowAlert >= ALERT_DEDUP_MS) {
    lastOverflowAlert = now;
    publish_alert("info", "GARDEN_WATER_OVERFLOW",
                  String(ZONE_NAME) + ": muc nuoc cao " + String(s.waterLevel, 1) + "%");
  }

  // DHT22 loi keo dai -> canh bao (khong chan hoat dong)
  if (!s.dhtOk && now - lastDhtAlert >= ALERT_DEDUP_MS) {
    lastDhtAlert = now;
    publish_alert("warning", "GARDEN_SENSOR_FAULT",
                  String(ZONE_NAME) + ": khong doc duoc DHT22");
  }
}

// ===================== Tu tuoi cuc bo (tuy chon) =====================
static void local_auto_control() {
#if LOCAL_AUTO_ENABLED
  if (pumpMode != "auto") return;
  GardenData s = sensors_get();
  if (s.soilMoisture < 0 || s.waterLevel < 0) return;
  unsigned long now = millis();

  if (!pump_is_on() &&
      s.soilMoisture < soilThreshold &&
      s.waterLevel > WATER_CUTOFF_PERCENT &&
      (lastLocalWatered == 0 || now - lastLocalWatered >= PUMP_COOLDOWN_MS)) {
    pump_on_for(PUMP_MAX_SECONDS);
    lastLocalWatered = now;
    syncPumpState();
    publish_ack("Auto local: bat bom (dat " + String(s.soilMoisture, 1) + "%)");
    publish_data();
  } else if (pump_is_on() && s.soilMoisture >= SOIL_STOP_PERCENT) {
    pump_off();
    lastLocalWatered = now;
    syncPumpState();
    publish_ack("Auto local: tat bom (dat da am)");
    publish_data();
  }
#endif
}

// ===================== Nut nhan tai cho =====================
static void update_button() {
  bool level = digitalRead(PIN_BTN_PUMP);
  unsigned long now = millis();
  if (level != lastBtnLevel) {
    lastBtnChange = now;
    lastBtnLevel = level;
  }
  if (now - lastBtnChange < BUTTON_DEBOUNCE_MS) return;

  bool pressed = (level == LOW);
  if (pressed && !btnPrevPressed) {
    // Nut nhan tai cho -> chuyen manual, dao trang thai bom
    pumpMode = "manual";
    if (pump_is_on()) {
      pump_off();
      syncPumpState();
      publish_ack("Nut nhan: tat bom (manual)");
    } else {
      GardenData s = sensors_get();
      if (s.waterLevel >= 0 && s.waterLevel <= WATER_CUTOFF_PERCENT) {
        publish_ack("Nut nhan: khong bat bom (het nuoc)");
        publish_alert("critical", "GARDEN_LOW_WATER",
                      String(ZONE_NAME) + ": muc nuoc thap - khong bat bom");
        btnPrevPressed = pressed;
        return;
      }
      pump_on_for(PUMP_MAX_SECONDS);
      syncPumpState();
      publish_ack("Nut nhan: bat bom (manual)");
    }
    publish_data();
  }
  btnPrevPressed = pressed;
}

// ===================== API public =====================
const char* logic_pump_mode() {
  return pumpMode.c_str();
}

float logic_soil_threshold() {
  return soilThreshold;
}

void logic_init() {
  pinMode(PIN_BTN_PUMP, INPUT_PULLUP);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_LED_ALERT, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);
  digitalWrite(PIN_LED_ALERT, LOW);
  lastBtnLevel = digitalRead(PIN_BTN_PUMP);
  btnPrevPressed = (lastBtnLevel == LOW);

  soilThreshold = DEFAULT_SOIL_THRESHOLD;
  pumpMode = "auto";
  lastPumpState = pump_is_on();
  Log.print(F("Garden logic ready. Soil threshold = "));
  Log.print(soilThreshold, 1);
  Log.println(F("%"));
}

void logic_on_mqtt_connected() {
  publish_registration();
  publish_data();
  lastHeartbeat = 0;
  publish_heartbeat();
}

void logic_handle_message(const String& topic, const String& payload) {
  DynamicJsonDocument doc(768);
  DeserializationError err = deserializeJson(doc, payload);
  if (err) {
    Log.print(F("JSON error: "));
    Log.println(err.c_str());
    return;
  }

  if (topic == TOPIC_CONTROL) {
    handle_control(doc);
  }
}

void logic_update() {
  pump_update();
  check_safety();
  local_auto_control();
  update_button();
  publish_heartbeat();

  // Phat hien bom tu tat (het timer) -> gui ACK + data de web/backend dong bo
  bool nowPump = pump_is_on();
  if (nowPump != lastPumpState) {
    lastPumpState = nowPump;
    if (!nowPump) {
      publish_ack("Bom da tu tat");
      publish_data();
    }
  }

  unsigned long now = millis();
  if (now - lastDataPublish >= DATA_PUBLISH_MS && mqtt_connected()) {
    lastDataPublish = now;
    publish_data();
  }
}
