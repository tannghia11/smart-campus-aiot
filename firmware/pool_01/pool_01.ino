//Dia chi MAC ESP32-S3: 68:9D:D2:C1:58:4C
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ESP32Servo.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <ArduinoJson.h>
#include "config.h"
#include <time.h>
#include "espnow_link.h"

// ---- Smart Campus MQTT contract ----
#define NODE_ID         "pool-01"
#define NODE_NAME       "Smart Swimming Pool Node"
#define TOPIC_REGISTER  "campus/pool/register"
#define TOPIC_STATUS    "campus/nodes/pool-01/status"
#define TOPIC_ENTRY     "campus/pool/entry"
#define TOPIC_SHOWER    "campus/pool/shower"
#define TOPIC_CONTROL   "campus/control/pool-01"

// 1. CẤU HÌNH WI-FI & MQTT (EMQX Cloud) -> nam trong config.local.h (khong hardcode o day)
//    WIFI_SSID / WIFI_PASSWORD / MQTT_HOST / MQTT_PORT / MQTT_USER / MQTT_PASS
//    POOL_HEIGHT_SCALE (mac dinh 10.0) / POOL_TYPE_SENT ("small")
//
// 2. KHAI BÁO CHÂN TOÀN HỆ THỐNG (ESP32-S3)
// ==========================================
// --- Chân cũ giữ nguyên ---
const int pin_E3F_Gate   = 4;   // Cảm biến cửa E3F
const int pin_E18_Shower = 5;   // Cảm biến vòi tắm E18
const int pin_Relay_Pump = 6;   // Relay bơm mini 5V (vòi sen)
const int pin_Servo_Gate = 7;   // Servo MG90S
const int pin_Trig       = 15;  // Trig siêu âm HC-SR04
const int pin_Echo       = 16;  // Echo siêu âm HC-SR04 (qua cầu 1k/2k)
const int pin_PWM_R385   = 17;  // PWM MOSFET bơm 12V R385

// --- Chân mới cho OLED & 4 nút nhấn ---
const int pin_OLED_SDA   = 8;
const int pin_OLED_SCL   = 9;

const int pin_Btn_Mode   = 10;  // Nút 1: Đổi AUTO / MANUAL
const int pin_Btn_Pwm    = 11;  // Nút 2: Bật/tắt bơm PWM 12V (chỉ ở MANUAL)
const int pin_Btn_Mini   = 12;  // Nút 3: Bật/tắt bơm mini 5V (chỉ ở MANUAL)
const int pin_Btn_Set    = 13;  // Nút 4: Tăng mực nước Setpoint xoay vòng

// ==========================================
// 3. THÔNG SỐ CƠ CẤU, PID, SETPOINT & OLED
// ==========================================
#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 64
#define OLED_ADDR     0x3C

const int ANGLE_CLOSE = 0;
const int ANGLE_OPEN  = 90;
const int RELAY_ON    = HIGH;
const int RELAY_OFF   = LOW;

const unsigned long hold_Delay        = 3000; // Thời gian giữ mở cửa / bật vòi tắm (ms)
const unsigned long DEBOUNCE_MS       = 60;   // Chống nhiễu cảm biến E3F / E18
const unsigned long BTN_DEBOUNCE_MS   = 40;   // Chống dội phím cho 4 nút nhấn
const unsigned long SETPOINT_PAUSE_MS = 3000; // Dừng cả 2 bơm 3 giây sau lần nhấn chỉnh mực nước cuối

const float SENSOR_HEIGHT_CM = 20.0f;         // Khoảng cách từ HC-SR04 xuống đáy bình
const float SETPOINT_MIN_CM  = 3.0f;          // Mực nước cài đặt thấp nhất (cm)
const float SETPOINT_MAX_CM  = 17.0f;         // Mực nước cài đặt cao nhất (= 20 - 3 cm vùng mù HC-SR04)
float setpoint_cm            = 10.0f;         // Mực nước mục tiêu mặc định

const int MANUAL_PWM_SPEED   = 255;           // Tốc độ bơm PWM khi bật bằng nút tay (có thể chỉnh 180-255)

// --- Tham số PID rời rạc ---
float Kp = 22.0f;
float Ki = 1.8f;
float Kd = 2.5f;
const float Ts            = 0.1f;       // Chu kỳ lấy mẫu PID = 100ms
const int   PWM_DEAD      = 55;         // Bù vùng chết khởi động bơm R385
const float HYSTERESIS_CM = 0.20f;      // Vùng trễ chống bật/tắt liên tục

// ==========================================
// 4. ĐỐI TƯỢNG & BIẾN TRẠNG THÁI
// ==========================================
WiFiClientSecure espClient;
PubSubClient mqttClient(espClient);
unsigned long lastHbAt = 0, lastShowerPub = 0;
int lastShowerSent = -1;        // -1 = chua gui lan nao (giu ten cu)
int lastPersonSent = -1, lastSprayerSent = -1, lastModeSent = -1;  // throttle dung: so voi gia tri da gui
bool entryPublished = false;    // chi gui 1 entry moi lan mo cua (khi E3F mo)

Servo servoGate;
ESP32PWM pwmPump;

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
bool oledReady = false;

// Cấu trúc chống dội cho từng nút nhấn
struct Button {
  int pin;
  int lastReading;
  int stableState;
  unsigned long lastDebounceTime;
};

Button btnMode = {pin_Btn_Mode, HIGH, HIGH, 0};
Button btnPwm  = {pin_Btn_Pwm,  HIGH, HIGH, 0};
Button btnMini = {pin_Btn_Mini, HIGH, HIGH, 0};
Button btnSet  = {pin_Btn_Set,  HIGH, HIGH, 0};

// Chế độ điều khiển & trạng thái tạm dừng khi chỉnh Setpoint
bool manualMode                  = false;
bool setpointPaused              = false;
unsigned long setpointPauseStart = 0;

// Trạng thái & chống nhiễu cảm biến E3F / E18
unsigned long lastTime_Gate      = 0;
unsigned long lastTime_Shower    = 0;
unsigned long detectStart_Gate   = 0;
unsigned long detectStart_Shower = 0;
int lastState_Gate               = HIGH;
int lastState_Shower             = HIGH;

// Trạng thái cơ cấu chấp hành & mực nước
int   currentServoAngle = ANGLE_CLOSE;
int   currentMotor1     = 0;
float lastRawDistCm     = -1.0f;
float lastDistCm        = 0.0f;
float lastWaterLevel    = 0.0f;
int   lastPwmOut        = 0;

// Biến nội bộ PID
float pidIntegral       = 0.0f;
float pidPrevError      = 0.0f;
bool  pumpReachedTarget = false;

// Bộ lọc trung vị 5 mẫu HC-SR04
float samples[5] = {0, 0, 0, 0, 0};
int   sampleIdx   = 0;
bool  bufferReady = false;

// Bộ định thời non-blocking
unsigned long lastEchoTime      = 0;
unsigned long lastCtrlTime      = 0;
unsigned long lastTelemetryTime = 0;
unsigned long lastReconnectTime = 0;
unsigned long lastOledTime      = 0;
bool needImmediatePublish       = false;
bool needOledRefresh            = true;

// ==========================================
// 5. HÀM TIỆN ÍCH, CHỐNG DỘI PHÍM & PID
// ==========================================
void turnOffRgbLed() {
  neopixelWrite(48, 0, 0, 0);
  neopixelWrite(38, 0, 0, 0);
}

void resetPidState() {
  pidIntegral       = 0.0f;
  pidPrevError      = 0.0f;
  pumpReachedTarget = false;
}

void stopBothPumpsNow() {
  lastPwmOut = 0;
  pwmPump.write(0);
  currentMotor1 = 0;
  digitalWrite(pin_Relay_Pump, RELAY_OFF);
  lastState_Shower   = HIGH;
  detectStart_Shower = 0;
}

// Trả về true đúng 1 lần duy nhất mỗi khi ấn nút xuống
bool checkButtonPressed(Button &btn, unsigned long now) {
  int reading = digitalRead(btn.pin);
  if (reading != btn.lastReading) {
    btn.lastDebounceTime = now;
    btn.lastReading = reading;
  }
  if ((now - btn.lastDebounceTime) >= BTN_DEBOUNCE_MS) {
    if (reading != btn.stableState) {
      btn.stableState = reading;
      if (btn.stableState == LOW) {
        return true;
      }
    }
  }
  return false;
}

float readRawDistanceCm() {
  digitalWrite(pin_Trig, LOW);
  delayMicroseconds(2);
  digitalWrite(pin_Trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(pin_Trig, LOW);

  long duration = pulseIn(pin_Echo, HIGH, 20000);
  if (duration == 0) return -1.0f;
  return (duration * 0.0343f) / 2.0f;
}

float getMedian(float arr[], int n) {
  float temp[5];
  for (int i = 0; i < n; i++) temp[i] = arr[i];
  for (int i = 0; i < n - 1; i++) {
    for (int j = i + 1; j < n; j++) {
      if (temp[j] < temp[i]) {
        float t = temp[i];
        temp[i] = temp[j];
        temp[j] = t;
      }
    }
  }
  return temp[n / 2];
}

int computePumpPid(float targetCm, float currentCm) {
  if (currentCm >= targetCm - 0.05f) {
    pumpReachedTarget = true;
  } else if (currentCm < targetCm - HYSTERESIS_CM) {
    pumpReachedTarget = false;
  }

  if (pumpReachedTarget) {
    pidIntegral  = 0.0f;
    pidPrevError = 0.0f;
    return 0;
  }

  float error = targetCm - currentCm;
  float P = Kp * error;
  float D = Kd * (error - pidPrevError) / Ts;
  float candidateIntegral = pidIntegral + Ki * error * Ts;

  float uRaw   = P + candidateIntegral + D;
  float uTotal = (uRaw > 0.5f) ? (uRaw + (float)PWM_DEAD) : 0.0f;

  if ((uTotal >= 0.0f && uTotal <= 255.0f) || (uTotal > 255.0f && error < 0.0f)) {
    pidIntegral = constrain(candidateIntegral, -150.0f, 150.0f);
  }

  pidPrevError = error;
  return constrain((int)roundf(uTotal), 0, 255);
}

// ==========================================
// 6. XỬ LÝ 4 NÚT NHẤN VẬT LÝ
// ==========================================
void handleButtons(unsigned long now) {
  // --- NÚT 1: Chuyển đổi AUTO <-> MANUAL ---
  if (checkButtonPressed(btnMode, now)) {
    manualMode = !manualMode;
    resetPidState();
    stopBothPumpsNow(); // Dừng 2 bơm an toàn khi đổi chế độ

    Serial.println(manualMode ? "[BTN] MODE -> MANUAL" : "[BTN] MODE -> AUTO");
    needImmediatePublish = true;
    needOledRefresh      = true;
  }

  // --- NÚT 4: Tăng mực nước Setpoint xoay vòng + tạm dừng cả 2 bơm 3 giây ---
  if (checkButtonPressed(btnSet, now)) {
    float nextSp = floorf(setpoint_cm) + 1.0f;
    if (nextSp > SETPOINT_MAX_CM) {
      nextSp = SETPOINT_MIN_CM;
    }
    setpoint_cm = nextSp;

    // Ngừng ngay cả 2 bơm và bắt đầu đếm lại 3 giây từ lần nhấn mới nhất
    stopBothPumpsNow();
    resetPidState();
    setpointPaused     = true;
    setpointPauseStart = now;

    Serial.printf("[BTN] Setpoint = %.0f cm -> Tam dung 2 bom trong 3s!\n", setpoint_cm);
    needImmediatePublish = true;
    needOledRefresh      = true;
  }

  // --- NÚT 2: Bật/Tắt bơm PWM 12V (KHÓA hoàn toàn khi đang AUTO hoặc đang chờ 3s) ---
  if (checkButtonPressed(btnPwm, now)) {
    if (!manualMode) {
      Serial.println("[BTN] Bo qua nut Bom PWM vi dang o che do AUTO!");
    } else if (setpointPaused) {
      Serial.println("[BTN] Dang cho 3s sau khi chinh Setpoint!");
    } else {
      if (lastPwmOut > 0) {
        lastPwmOut = 0;
        pwmPump.write(0);
        Serial.println("[BTN] MANUAL -> TAT Bom PWM 12V");
      } else {
        if (lastWaterLevel >= setpoint_cm) {
          lastPwmOut = 0;
          pwmPump.write(0);
          Serial.println("[BTN] Chan bat Bom PWM vi muc nuoc da dat/vuot Setpoint!");
        } else {
          lastPwmOut = MANUAL_PWM_SPEED;
          pwmPump.write(lastPwmOut);
          Serial.printf("[BTN] MANUAL -> BAT Bom PWM 12V (PWM = %d)\n", lastPwmOut);
        }
      }
      needImmediatePublish = true;
      needOledRefresh      = true;
    }
  }

  // --- NÚT 3: Bật/Tắt bơm mini 5V - Vòi sen (KHÓA hoàn toàn khi đang AUTO hoặc đang chờ 3s) ---
  if (checkButtonPressed(btnMini, now)) {
    if (!manualMode) {
      Serial.println("[BTN] Bo qua nut Bom Mini vi dang o che do AUTO!");
    } else if (setpointPaused) {
      Serial.println("[BTN] Dang cho 3s sau khi chinh Setpoint!");
    } else {
      currentMotor1 = (currentMotor1 == 0) ? 1 : 0;
      digitalWrite(pin_Relay_Pump, currentMotor1 ? RELAY_ON : RELAY_OFF);
      Serial.println(currentMotor1 ? "[BTN] MANUAL -> BAT Voi sen (Bom 5V)" : "[BTN] MANUAL -> TAT Voi sen (Bom 5V)");
      needImmediatePublish = true;
      needOledRefresh      = true;
    }
  }
}

// ==========================================
// 7. HIỂN THỊ MÀN HÌNH OLED 0.96" (128x64)
// ==========================================
void updateOled(unsigned long now) {
  if (!oledReady) return;

  display.clearDisplay();
  display.setTextSize(1);

  // Thanh tiêu đề trên cùng: hiển thị chế độ + bộ đếm 3s (hoặc trạng thái mạng)
  display.fillRect(0, 0, 128, 11, SSD1306_WHITE);
  display.setTextColor(SSD1306_BLACK);
  display.setCursor(2, 2);
  display.print(manualMode ? "MODE: MANUAL" : "MODE: AUTO");

  display.setCursor(82, 2);
  if (setpointPaused) {
    unsigned long elapsed = now - setpointPauseStart;
    int remainSec = (elapsed < SETPOINT_PAUSE_MS)
                    ? (int)((SETPOINT_PAUSE_MS - elapsed + 999) / 1000)
                    : 0;
    display.printf("CHO %ds", remainSec);
  } else {
    display.print(mqttClient.connected() ? "TB: ON " : "TB: OFF");
  }

  // 4 dòng thông số chính
  display.setTextColor(SSD1306_WHITE);

  // Dòng 1: Mực nước hiện tại
  display.setCursor(0, 15);
  display.printf("Muc nuoc: %4.1f cm", lastWaterLevel);

  // Dòng 2: Mực nước cài đặt (Set up)
  display.setCursor(0, 28);
  if (setpointPaused) {
    display.printf("Set up  : %4.1f cm <", setpoint_cm);
  } else {
    display.printf("Set up  : %4.1f cm", setpoint_cm);
  }

  // Dòng 3: Tốc độ bơm PWM 12V
  int pwmPct = map(lastPwmOut, 0, 255, 0, 100);
  display.setCursor(0, 41);
  if (setpointPaused) {
    display.print("Bom PWM : PAUSE");
  } else if (lastPwmOut == 0) {
    display.print("Bom PWM : OFF (0%)");
  } else {
    display.printf("Bom PWM : %3d%% (%d)", pwmPct, lastPwmOut);
  }

  // Dòng 4: Trạng thái vòi sen (Bơm mini 5V)
  display.setCursor(0, 54);
  if (setpointPaused) {
    display.print("Voi sen : PAUSE");
  } else {
    display.printf("Voi sen : %s", currentMotor1 ? "ON" : "OFF");
  }

  display.display();
}

// ==========================================
// 8. NHẬN & XỬ LÝ LỆNH RPC TỪ THINGSBOARD
// ==========================================
// ==========================================
// 8. NHẬN LỆNH ĐIỀU KHIỂN TỪ WEB (campus/control/pool-01)
//    {"cmd":"gate","state":"open|closed"}   -> servo + chuyen MANUAL
//    {"cmd":"sprayer","state":"on|off"}     -> relay vòi sen + chuyển MANUAL
// ==========================================
void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  String topicStr = String(topic);
  String msg = "";
  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];
  Serial.print("[MQTT NHAN] ");
  Serial.println(msg);

  DynamicJsonDocument doc(512);
  if (deserializeJson(doc, msg)) return;
  String cmd = doc["cmd"] | "";
  cmd.toLowerCase();
  String state = doc["state"] | "";
  state.toLowerCase();

  if (cmd == "gate") {
    manualMode = true;                       // giong nhan nut Mode -> MANUAL
    resetPidState();
    stopBothPumpsNow();
    if (state == "open") {
      currentServoAngle = ANGLE_OPEN;
    } else {
      currentServoAngle = ANGLE_CLOSE;
    }
    servoGate.write(currentServoAngle);
    needOledRefresh = true;
    Serial.printf("[CTRL] Web dieu khien cua ho: %s (MANUAL)\n", state.c_str());
  } else if (cmd == "sprayer") {
    manualMode = true;
    resetPidState();
    currentMotor1 = (state == "on") ? 1 : 0;
    digitalWrite(pin_Relay_Pump, currentMotor1 ? RELAY_ON : RELAY_OFF);
    lastShowerSent = -1; lastPersonSent = lastSprayerSent = lastModeSent = -1;  // ep gui lai trang thai
    needOledRefresh = true;
    Serial.printf("[CTRL] Web dieu khien voi sen: %s (MANUAL)\n", state.c_str());
  }
}

// ==========================================
// 8b. PUBLISH LEN WEB (campus/pool/*)
// ==========================================
void publishRegister() {
  if (!mqttClient.connected()) return;
  StaticJsonDocument<384> d;
  d["node_id"] = NODE_ID; d["name"] = NODE_NAME; d["role"] = "pool";
  d["firmware"] = FIRMWARE_VERSION; d["ip"] = WiFi.localIP().toString();
  d["mac"] = WiFi.macAddress();
  String p; serializeJson(d, p);
  mqttClient.publish(TOPIC_REGISTER, p.c_str(), true);
}

void publishHeartbeat() {
  if (!mqttClient.connected()) return;
  StaticJsonDocument<384> d;
  d["node_id"] = NODE_ID; d["name"] = NODE_NAME; d["role"] = "pool";
  d["status"] = "online"; d["firmware"] = FIRMWARE_VERSION;
  d["ip"] = WiFi.localIP().toString(); d["mac"] = WiFi.macAddress();
  d["rssi"] = WiFi.RSSI();
  d["uptime"] = millis() / 1000UL; d["free_heap"] = ESP.getFreeHeap();
  d["timestamp"] = (uint32_t)time(nullptr);
  String p; serializeJson(d, p);
  mqttClient.publish(TOPIC_STATUS, p.c_str(), true);
}

// Hang doi entry gui bu khi mat mang (toi da 6, giu trong RAM)
String pendQ[6];
uint8_t pendN = 0;

void flushPendingQueue() {
  while (pendN > 0 && mqttClient.connected()) {
    mqttClient.publish(TOPIC_ENTRY, pendQ[0].c_str(), false);
    for (uint8_t i = 1; i < pendN; i++) pendQ[i - 1] = pendQ[i];
    pendN--;
  }
}

// Helper cho espnow_link (master dieu khien qua ESP-NOW - giong web)
bool manualModePublic() { return manualMode; }

void espnow_apply_gate(bool open) {
  manualMode = true; resetPidState(); stopBothPumpsNow();
  currentServoAngle = open ? ANGLE_OPEN : ANGLE_CLOSE;
  servoGate.write(currentServoAngle);
  needOledRefresh = true;
  Serial.printf("[ESPNOW] Cua ho %s (MANUAL)\n", open ? "MO" : "DONG");
}

void espnow_apply_sprayer(bool on) {
  manualMode = true; resetPidState();
  currentMotor1 = on ? 1 : 0;
  digitalWrite(pin_Relay_Pump, currentMotor1 ? RELAY_ON : RELAY_OFF);
  lastShowerSent = -1;
  needOledRefresh = true;
  Serial.printf("[ESPNOW] Voi sen %s (MANUAL)\n", on ? "BAT" : "TAT");
}

// "Chieu cao" gui web = muc nuoc binh (cm) x POOL_HEIGHT_SCALE (quy uoc trong config.local.h)
void publishPoolEntry() {
  if (!mqttClient.connected()) {
    // offline: khong gui duoc -> luu lai de gui bu khi co mang
    // (van tao payload o duoi roi day vao hang doi)
  }
  StaticJsonDocument<512> d;
  float height = lastWaterLevel * POOL_HEIGHT_SCALE;
  char note[96];
  snprintf(note, sizeof(note), "Do muc nuoc binh %.1f cm (he so x%.0f)", lastWaterLevel, POOL_HEIGHT_SCALE);
  d["node_id"] = NODE_ID;
  d["pool_type"] = POOL_TYPE_SENT;
  d["height_cm"] = roundf(height * 10.0f) / 10.0f;
  d["gate_status"] = (currentServoAngle == ANGLE_OPEN) ? "open" : "closed";
  d["note"] = note;
  d["firmware"] = FIRMWARE_VERSION; d["ip"] = WiFi.localIP().toString();
  d["mac"] = WiFi.macAddress(); d["rssi"] = WiFi.RSSI();
  d["uptime"] = millis() / 1000UL; d["free_heap"] = ESP.getFreeHeap();
  String p; serializeJson(d, p);
  if (mqttClient.connected()) {
    mqttClient.publish(TOPIC_ENTRY, p.c_str(), false);
    Serial.printf("[MQTT] pool/entry height=%.1f cm (%s)\n", height, note);
  } else if (pendN < 6) {
    pendQ[pendN++] = p;
    Serial.println("[OFFLINE] Da luu pool/entry cho gui bu");
  }
}

void publishShower(bool force) {
  if (!mqttClient.connected()) return;
  int person = (digitalRead(pin_E18_Shower) == LOW) ? 1 : 0;
  int sprayer = currentMotor1 ? 1 : 0;
  int mode = manualMode ? 1 : 0;
  bool changed = (person != lastPersonSent) || (sprayer != lastSprayerSent) || (mode != lastModeSent);
  // Chi gui khi co thay doi that, hoac dinh ky 30s (sua loi so sanh cu -> spam moi vong loop)
  if (!force && !changed && millis() - lastShowerPub < 30000UL) return;
  lastPersonSent = person; lastSprayerSent = sprayer; lastModeSent = mode;
  lastShowerSent = person;
  lastShowerPub = millis();
  StaticJsonDocument<420> d;
  d["node_id"] = NODE_ID;
  d["person_detected"] = person;
  d["sprayer_state"] = currentMotor1 ? "on" : "off";
  d["trigger_mode"] = manualMode ? "manual" : "auto";
  d["firmware"] = FIRMWARE_VERSION; d["ip"] = WiFi.localIP().toString();
  d["mac"] = WiFi.macAddress(); d["rssi"] = WiFi.RSSI();
  d["uptime"] = millis() / 1000UL;
  String p; serializeJson(d, p);
  mqttClient.publish(TOPIC_SHOWER, p.c_str(), false);
}

// ==========================================
// 9. MẠNG WI-FI & MQTT (EMQX Cloud - campus)
// ==========================================
void maintainNetwork(unsigned long now) {
  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastReconnectTime >= 5000) {
      lastReconnectTime = now;
      WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    }
    return;
  }

  if (!mqttClient.connected()) {
    if (now - lastReconnectTime >= 5000) {
      lastReconnectTime = now;
      String clientId = String(NODE_ID) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);
      bool ok = strlen(MQTT_USER) > 0
                    ? mqttClient.connect(clientId.c_str(), MQTT_USER, MQTT_PASS)
                    : mqttClient.connect(clientId.c_str());
      if (ok) {
        Serial.println("[MQTT] Da ket noi EMQX broker");
        mqttClient.subscribe(TOPIC_CONTROL);
        publishRegister();
        publishHeartbeat();
        lastHbAt = now;
        lastShowerSent = -1; lastPersonSent = lastSprayerSent = lastModeSent = -1;
        flushPendingQueue();                 // gui bu entry da luu khi mat mang
        needImmediatePublish = true;
        needOledRefresh = true;
      } else {
        Serial.printf("[MQTT] Ket noi that bai rc=%d\n", mqttClient.state());
      }
    }
  } else {
    mqttClient.loop();
    if (now - lastHbAt >= HEARTBEAT_MS) {
      lastHbAt = now;
      publishHeartbeat();
    }
    // Voi sen: gui khi trang thai doi hoac moi 30s
    publishShower(false);
  }
}

// ==========================================
// 10. KHỞI TẠO & VÒNG LẶP CHÍNH
// ==========================================
void setup() {
  Serial.begin(115200);
  delay(1000);
  turnOffRgbLed();

  // Cảm biến & Relay
  pinMode(pin_E3F_Gate, INPUT);
  pinMode(pin_E18_Shower, INPUT);
  pinMode(pin_Relay_Pump, OUTPUT);
  digitalWrite(pin_Relay_Pump, RELAY_OFF);

  pinMode(pin_Trig, OUTPUT);
  pinMode(pin_Echo, INPUT);

  // 4 nút nhấn dùng điện trở kéo lên nội
  pinMode(pin_Btn_Mode, INPUT_PULLUP);
  pinMode(pin_Btn_Pwm,  INPUT_PULLUP);
  pinMode(pin_Btn_Mini, INPUT_PULLUP);
  pinMode(pin_Btn_Set,  INPUT_PULLUP);

  // Khởi tạo OLED I2C trên GPIO 8 (SDA) và GPIO 9 (SCL)
  Wire.begin(pin_OLED_SDA, pin_OLED_SCL);
  if (display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR)) {
    oledReady = true;
    display.clearDisplay();
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
    display.setCursor(10, 26);
    display.println("HO BOI THONG MINH");
    display.display();
  } else {
    Serial.println("[OLED] Khong tim thay man hinh I2C (0x3C)!");
  }

  // Khởi tạo Servo & PWM bơm R385
  ESP32PWM::allocateTimer(0);
  ESP32PWM::allocateTimer(1);

  servoGate.setPeriodHertz(50);
  servoGate.attach(pin_Servo_Gate, 500, 2400);
  servoGate.write(ANGLE_CLOSE);

  pwmPump.attachPin(pin_PWM_R385, 5000, 8);
  pwmPump.write(0);

  // Khởi tạo mạng: WiFi + EMQX Cloud TLS 8883
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  espClient.setInsecure();                 // EMQX Cloud TLS (co the dan CA sau)
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setCallback(onMqttMessage);
  mqttClient.setBufferSize(1024);
  mqttClient.setKeepAlive(15);
  mqttClient.setSocketTimeout(3);
  espnow_link_init();                        // kênh dự phòng ESP-NOW

  Serial.println("=== KHOI DONG THANH CONG ===");
}

void loop() {
  unsigned long now = millis();

  // 1. Đọc 4 nút nhấn vật lý (ưu tiên phản hồi tức thì)
  handleButtons(now);
  espnow_link_update();

  // 2. Kiểm tra hết thời gian tạm dừng 3 giây sau khi chỉnh Setpoint
  if (setpointPaused && (now - setpointPauseStart >= SETPOINT_PAUSE_MS)) {
    setpointPaused = false;
    resetPidState();
    needOledRefresh = true;
    Serial.printf("[SETPOINT] Het 3s -> Hoat dong tro lai voi muc nuoc %.1f cm!\n", setpoint_cm);
  }

  // 3. Duy trì Wi-Fi & ThingsBoard
  maintainNetwork(now);

  // 4. Đọc cảm biến HC-SR04 liên tục (60ms/mẫu) để OLED luôn hiển thị mực nước thật
  int valE3F = digitalRead(pin_E3F_Gate);
  int valE18 = digitalRead(pin_E18_Shower);

  if (now - lastEchoTime >= 60) {
    lastEchoTime = now;
    float d = readRawDistanceCm();
    lastRawDistCm = d;
    if (d > 2.0f && d <= SENSOR_HEIGHT_CM + 5.0f) {
      samples[sampleIdx++] = d;
      if (sampleIdx >= 5) {
        sampleIdx = 0;
        bufferReady = true;
      }
    }
  }

  // 5. Điều khiển bơm PWM 12V theo chu kỳ 100ms
  if (bufferReady && (now - lastCtrlTime >= 100)) {
    lastCtrlTime   = now;
    lastDistCm     = getMedian(samples, 5);
    lastWaterLevel = constrain(SENSOR_HEIGHT_CM - lastDistCm, 0.0f, SENSOR_HEIGHT_CM);

    if (setpointPaused) {
      // Đang trong 3 giây chỉnh Setpoint -> giữ chặt cả 2 bơm ở trạng thái TẮT
      lastPwmOut = 0;
      pwmPump.write(0);
    } else if (!manualMode) {
      // AUTO: PID điều khiển bơm R385 bám theo setpoint_cm mới
      lastPwmOut = computePumpPid(setpoint_cm, lastWaterLevel);
      pwmPump.write(lastPwmOut);
    } else if (lastPwmOut > 0 && lastWaterLevel >= setpoint_cm) {
      // MANUAL: tự động ngắt bơm PWM khi nước chạm/vượt Setpoint để chống tràn
      lastPwmOut = 0;
      pwmPump.write(0);
      needImmediatePublish = true;
      needOledRefresh      = true;
    }
  }

  // 6. Logic tự động cảm biến E3F (Cửa) & E18 (Vòi sen) khi ở AUTO
  if (!manualMode) {
    // Cửa Servo (E3F)
    if (valE3F == LOW) {
      if (detectStart_Gate == 0) detectStart_Gate = now;
      if (now - detectStart_Gate >= DEBOUNCE_MS) {
        lastTime_Gate = now;
        if (lastState_Gate == HIGH) {
          currentServoAngle = ANGLE_OPEN;
          servoGate.write(currentServoAngle);
          lastState_Gate = LOW;
          needImmediatePublish = true;
          // Mot nguoi vua duoc mo cua -> gui 1 ban tin vao ho len web
          publishPoolEntry();
        }
      }
    } else {
      detectStart_Gate = 0;
      if ((lastState_Gate == LOW) && (now - lastTime_Gate >= hold_Delay)) {
        currentServoAngle = ANGLE_CLOSE;
        servoGate.write(currentServoAngle);
        lastState_Gate = HIGH;
        needImmediatePublish = true;
        lastShowerSent = -1; lastPersonSent = lastSprayerSent = lastModeSent = -1;  // cap nhat lai trang thai
      }
    }

    // Vòi sen (E18) -> Chỉ chạy khi KHÔNG nằm trong 3 giây tạm dừng chỉnh Setpoint
    if (!setpointPaused) {
      if (valE18 == LOW) {
        if (detectStart_Shower == 0) detectStart_Shower = now;
        if (now - detectStart_Shower >= DEBOUNCE_MS) {
          lastTime_Shower = now;
          if (lastState_Shower == HIGH) {
            currentMotor1 = 1;
            digitalWrite(pin_Relay_Pump, RELAY_ON);
            lastState_Shower = LOW;
            needImmediatePublish = true;
            needOledRefresh      = true;
          }
        }
      } else {
        detectStart_Shower = 0;
        if ((lastState_Shower == LOW) && (now - lastTime_Shower >= hold_Delay)) {
          currentMotor1 = 0;
          digitalWrite(pin_Relay_Pump, RELAY_OFF);
          lastState_Shower = HIGH;
          needImmediatePublish = true;
          needOledRefresh      = true;
        }
      }
    }
  } else {
    detectStart_Gate   = 0;
    detectStart_Shower = 0;
  }

  // 7. Cập nhật màn hình OLED (tức thì khi ấn nút, hoặc mỗi 250ms)
  if (needOledRefresh || (now - lastOledTime >= 250)) {
    needOledRefresh = false;
    lastOledTime    = now;
    updateOled(now);
  }

  // 8. Gui trang thai voi sen len web ngay khi co thay doi + tat RGB dinh ky (giu kich ban cu)
  if (needImmediatePublish && (now - lastTelemetryTime >= 300)) {
    needImmediatePublish = false;
    lastTelemetryTime    = now;
    publishShower(true);
  }
  if (now - lastTelemetryTime >= 2000) {
    lastTelemetryTime = now;
    turnOffRgbLed();
  }
}
