// Pool 01 - firmware tich hop logic 3in-3out (PID/Feedforward/Servo/OLED)
// + Smart Campus MQTT (EMQX) + ESP-NOW (gateway classroom_a101)
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <WiFiUdp.h>
#include <PubSubClient.h>
#include <ESP32Servo.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Preferences.h>
#include <ArduinoJson.h>
#include <time.h>
#include "config.h"
#include "espnow_link.h"

#define NODE_ID         "pool-01"
#define NODE_NAME       "Smart Swimming Pool Node"
#define TOPIC_REGISTER  "campus/pool/register"
#define TOPIC_STATUS    "campus/nodes/pool-01/status"
#define TOPIC_ENTRY     "campus/pool/entry"
#define TOPIC_SHOWER    "campus/pool/shower"
#define TOPIC_CONTROL   "campus/control/pool-01"

// ==========================================
// 1. UDP SIMULINK (giu nguyen tu code 3in-3out)
// ==========================================
const char*    UDP_IP_HOTSPOT = "192.168.137.1";
const char*    UDP_IP_WIFI    = "10.11.2.182";
const uint16_t UDP_PORT       = 5005;
WiFiUDP        udp;

// ==========================================
// 2. KHAI BÁO CHÂN TOÀN HỆ THỐNG (ESP32-S3)
// ==========================================
const int pin_E3F_Gate   = 4;   // Cảm biến cửa E3F (qua cầu 30k/10k + tụ 100nF)
const int pin_E18_Shower = 5;   // Cảm biến vòi tắm E18
const int pin_Relay_Pump = 6;   // Relay bơm mini 5V (vòi sen / xả hạ mực nước)
const int pin_Servo_Gate = 7;   // Servo MG90S
const int pin_Trig       = 15;  // Trig siêu âm HC-SR04
const int pin_Echo       = 16;  // Echo siêu âm HC-SR04 (qua cầu 1k/2k)
const int pin_PWM_R385   = 17;  // PWM MOSFET bơm 12V R385

const int pin_OLED_SDA   = 8;
const int pin_OLED_SCL   = 9;

const int pin_Btn_Pwm    = 10;  // Nút 1: Đổi AUTO / MANUAL
const int pin_Btn_Mini   = 11;  // Nút 2: Bật/tắt bơm PWM 12V (chỉ ở MANUAL)
const int pin_Btn_Mode   = 12;  // Nút 3: Bật/tắt bơm mini 5V (chỉ ở MANUAL)
const int pin_Btn_Set    = 13;  // Nút 4: Tăng mực nước Setpoint xoay vòng 8 -> 14 cm

// ==========================================
// 3. THÔNG SỐ CƠ CẤU, HC-SR04, PID & FEEDFORWARD (TỐI ƯU 8 - 14 CM)
// ==========================================
#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 64
#define OLED_ADDR     0x3C

// Góc xoay thực tế của Servo MG90S
const int ANGLE_CLOSE         = 90;   // Ban đầu / Đóng cửa
const int ANGLE_OPEN          = 180;  // Có người / Mở cửa

// Góc hiển thị lên ThingsBoard (0 độ = Đóng, 90 độ = Mở)
const int DISPLAY_ANGLE_CLOSE = 0;
const int DISPLAY_ANGLE_OPEN  = 90;

const int RELAY_ON    = HIGH;
const int RELAY_OFF   = LOW;

const unsigned long hold_Delay        = 3000;
const unsigned long DEBOUNCE_MS       = 60;
const unsigned long BTN_DEBOUNCE_MS   = 40;
const unsigned long SETPOINT_PAUSE_MS = 3000;

// --- Hiệu chuẩn tuyến tính HC-SR04 (đang khớp chuẩn dải 8 - 14 cm) ---
const float SENSOR_HEIGHT_CM = 20.5f;   // Giữ làm ngưỡng lọc rác (d <= 23.5 cm)
const float CAL_INTERCEPT    = 18.60f;  // Hệ số chặn a (cm)
const float CAL_SLOPE        = 0.855f;  // Hệ số góc b
const int   MEDIAN_SIZE      = 5;       // Tầng 1: Trung vị 5 mẫu
const float MAX_STEP_CM      = 0.6f;    // Tầng 2: Chặn bước nhảy gai tối đa ±0.6 cm / 100ms
const float EMA_ALPHA        = 0.35f;   // Tầng 3: Làm mượt EMA

// --- Ngưỡng an toàn & Dải Setpoint tối ưu 8 - 14 cm ---
const float SAFE_MIN_CM      = 3.0f;
const float SAFE_MAX_CM      = 17.0f;
const float SETPOINT_MIN_CM  = 6.0f;    // Giới hạn dưới vùng ổn định
const float SETPOINT_MAX_CM  = 16.0f;   // Giới hạn trên vùng ổn định
float setpoint_cm            = 10.0f;

const int MANUAL_PWM_SPEED   = 255;

// --- Tham số PID & Mức nền Feedforward cân bằng bơm mini ---
const float DEFAULT_KP       = 25.0f;
const float DEFAULT_KI       = 2.5f;
const float DEFAULT_KD       = 3.5f;
const int   DEFAULT_PWM_DEAD = 45;
const int   DEFAULT_PWM_FF   = 150;     // Xung PWM cân bằng bơm mini (còn 105 cho PID bù)

float Kp         = DEFAULT_KP;
float Ki         = DEFAULT_KI;
float Kd         = DEFAULT_KD;
int   pwmDead    = DEFAULT_PWM_DEAD;
int   pwmFeedfwd = DEFAULT_PWM_FF;
const float Ts   = 0.1f; // Chu kỳ lấy mẫu PID = 100ms

// --- Bù sóng chiều tăng & Hysteresis 2 lớp tinh chỉnh cho dải 8 - 14 cm ---
const float FILL_LEAD_CM              =  0.16f; // Đích tạm khi bơm lên bù sụt sóng lúc ngắt
const float STOP_FILL_OFFSET          =  0.10f; // Ngắt PWM tại Setpoint + 0.10 cm -> lắng về đúng Setpoint
const float STOP_DRAIN_OFFSET         =  0.18f; // Ngắt xả sớm để hạ về 8 cm không bị tụt xuống 7.6 cm
const float WAKE_LOW_OFFSET           = -0.37f; // Kéo được 7.6 cm về 8.0 cm, vẫn bỏ qua nấc -0.35 ở 12 cm
const float WAKE_HIGH_OFFSET          =  0.55f; // Chặn nấc nhảy 12.5 cm kích ngược bơm xả
const unsigned long POST_STOP_LOCK_MS = 2500;   // Khóa nghỉ 2.5s cho mặt nước lắng phẳng hẳn

// --- Thời gian đợi xác nhận chống nhiễu gai ---
const float FAR_NOISE_BAND_CM    = 1.0f;
const unsigned long WAIT_NEAR_MS = 1000;
const unsigned long WAIT_FAR_MS  = 1800;

enum LevelCtrlState {
  CTRL_HOLD = 0,          // Đang ổn định / ngủ đông -> dừng cả 2 nhánh mực nước
  CTRL_FILL_PID = 1,      // Đang bơm PWM chạy PID thường (0..255)
  CTRL_DRAIN_MINI = 2,    // Đang xả nước bằng bơm mini để hạ Setpoint
  CTRL_WAIT_CONFIRM = 3,  // Đang ngưng bơm đợi 1.0s / 1.8s xác nhận HC-SR04
  CTRL_SHOWER_FF_PID = 4  // Bơm mini đang chạy theo E18 -> PWM = 150 + PID bù trừ (max 255)
};

// ==========================================
// 4. ĐỐI TƯỢNG & BIẾN TRẠNG THÁI
// ==========================================
WiFiClientSecure espClient;
PubSubClient mqttClient(espClient);
Preferences preferences;

Servo servoGate;
ESP32PWM pwmPump;

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
bool oledReady             = false;
bool oledConnected         = false;
unsigned long lastOledWake = 0;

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

bool manualMode                  = false;
bool setpointPaused              = false;
unsigned long setpointPauseStart = 0;

unsigned long lastTime_Gate      = 0;
unsigned long lastTime_Shower    = 0;
unsigned long detectStart_Gate   = 0;
unsigned long detectStart_Shower = 0;
int lastState_Gate               = HIGH;
int lastState_Shower             = HIGH;

int   currentServoAngle = ANGLE_CLOSE;
int   currentMotor1     = 0;
bool  drainActive       = false;
bool  showerActive      = false;
float lastRawDistCm     = -1.0f;
float lastDistCm        = 0.0f;
float lastWaterLevel    = 0.0f;
int   lastPwmOut        = 0;

// Trạng thái điều khiển, đợi xác nhận & khóa nghỉ sau khi tắt bơm
LevelCtrlState levelState    = CTRL_HOLD;
LevelCtrlState pendingState  = CTRL_HOLD;
unsigned long waitStartTime  = 0;
unsigned long waitDurationMs = 0;
bool holdLockActive          = false;
unsigned long holdLockStart  = 0;

float pidIntegral  = 0.0f;
float pidPrevError = 0.0f;
bool  pidFirstRun  = true;

// Bộ đệm lọc 3 tầng HC-SR04
float samples[MEDIAN_SIZE] = {0};
int   sampleIdx            = 0;
bool  bufferReady          = false;
float filteredWaterLevel   = 0.0f;
bool  filterInit           = false;

unsigned long lastEchoTime      = 0;
unsigned long lastCtrlTime      = 0;
unsigned long lastTelemetryTime = 0;
unsigned long lastReconnectTime = 0;
unsigned long lastOledTime      = 0;
bool needImmediatePublish       = false;
unsigned long lastHeartbeatAt   = 0;
bool needOledRefresh            = true;
bool udpInitialized             = false;

String serialLineBuffer = "";

// ==========================================
// 5. LƯU / NẠP THÔNG SỐ PID & FEEDFORWARD VÀO FLASH (NVS)
// ==========================================
void loadPidFromFlash() {
  preferences.begin("pool_pid", true);
  Kp         = preferences.getFloat("kp", DEFAULT_KP);
  Ki         = preferences.getFloat("ki", DEFAULT_KI);
  Kd         = preferences.getFloat("kd", DEFAULT_KD);
  pwmDead    = preferences.getInt("dead", DEFAULT_PWM_DEAD);
  pwmFeedfwd = preferences.getInt("ff",   DEFAULT_PWM_FF);
  preferences.end();
}

void savePidToFlash() {
  preferences.begin("pool_pid", false);
  preferences.putFloat("kp", Kp);
  preferences.putFloat("ki", Ki);
  preferences.putFloat("kd", Kd);
  preferences.putInt("dead", pwmDead);
  preferences.putInt("ff",   pwmFeedfwd);
  preferences.end();
}

void printCurrentPid() {
  Serial.printf("[PID HIEN TAI] Kp = %.3f | Ki = %.3f | Kd = %.3f | PWM_DEAD = %d | PWM_FF = %d\n",
                Kp, Ki, Kd, pwmDead, pwmFeedfwd);
}

// ==========================================
// 6. HÀM TIỆN ÍCH, NGƯỠNG AN TOÀN, PID & FEEDFORWARD
// ==========================================
void turnOffRgbLed() {
  neopixelWrite(48, 0, 0, 0);
  neopixelWrite(38, 0, 0, 0);
}

const char* getUdpTargetIp() {
  IPAddress ip = WiFi.localIP();
  if (ip[0] == 192 && ip[1] == 168 && ip[2] == 137) {
    return UDP_IP_HOTSPOT;
  }
  if (ip[0] == 10 && ip[1] == 11) {
    return UDP_IP_WIFI;
  }
  return UDP_IP_HOTSPOT;
}

bool isGateOpen() {
  return (currentServoAngle == ANGLE_OPEN);
}

int getDisplayServoAngle() {
  return isGateOpen() ? DISPLAY_ANGLE_OPEN : DISPLAY_ANGLE_CLOSE;
}

const char* getGateStatusText() {
  return isGateOpen() ? "MO" : "DONG";
}

unsigned long getRequiredWaitMs(float absDiff) {
  return (absDiff > FAR_NOISE_BAND_CM) ? WAIT_FAR_MS : WAIT_NEAR_MS;
}

void resetPidTermsOnly() {
  pidIntegral  = 0.0f;
  pidPrevError = 0.0f;
  pidFirstRun  = true;
}

void resetWaterControl() {
  resetPidTermsOnly();
  levelState     = CTRL_HOLD;
  pendingState   = CTRL_HOLD;
  waitStartTime  = 0;
  waitDurationMs = 0;
  holdLockActive = false;
  holdLockStart  = 0;
  drainActive    = false;
}

void stopBothPumpsNow() {
  lastPwmOut = 0;
  pwmPump.write(0);

  drainActive        = false;
  showerActive       = false;
  currentMotor1      = 0;
  digitalWrite(pin_Relay_Pump, RELAY_OFF);
  lastState_Shower   = HIGH;
  detectStart_Shower = 0;
}

bool isPwmSafetyBlocked() {
  return bufferReady && (lastWaterLevel >= SAFE_MAX_CM);
}

bool isMiniSafetyBlocked() {
  return bufferReady && (lastWaterLevel <= SAFE_MIN_CM);
}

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

// Đo HC-SR04 trong cửa sổ im lặng: tạm ngắt PWM ~2ms để chặn nhiễu chuyển mạch MOSFET
float readRawDistanceCm() {
  bool wasPumping = (lastPwmOut > 0);
  if (wasPumping) {
    pwmPump.write(0);
    delayMicroseconds(600);
  }

  digitalWrite(pin_Trig, LOW);
  delayMicroseconds(2);
  digitalWrite(pin_Trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(pin_Trig, LOW);

  long duration = pulseIn(pin_Echo, HIGH, 3500);

  if (wasPumping) {
    pwmPump.write(lastPwmOut);
  }

  if (duration == 0) return -1.0f;
  return (duration * 0.0343f) / 2.0f;
}

float getMedian(float arr[], int n) {
  float temp[MEDIAN_SIZE];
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

// 1. PID thường khi bơm mini KHÔNG chạy (Setpoint > thực tế, toàn dải 0..255 có PWM_DEAD)
int computePidOutput(float targetCm, float currentCm) {
  float error = targetCm - currentCm;
  if (error <= 0.0f) return 0;

  float P = Kp * error;
  float D = pidFirstRun ? 0.0f : (Kd * (error - pidPrevError) / Ts);
  pidFirstRun = false;

  float candidateIntegral = pidIntegral + Ki * error * Ts;
  float uRaw   = P + candidateIntegral + D;
  float uTotal = (uRaw > 0.5f) ? (uRaw + (float)pwmDead) : 0.0f;

  // Giảm tốc êm khi vào gần đích (< 1.0 cm) để hạn chế sóng & bọt khí
  int maxAllowedPwm = (error < 1.0f) ? 130 : 255;

  if ((uTotal >= 0.0f && uTotal <= (float)maxAllowedPwm) || (uTotal > (float)maxAllowedPwm && error < 0.0f)) {
    pidIntegral = constrain(candidateIntegral, -100.0f, 100.0f);
  }

  pidPrevError = error;
  return constrain((int)roundf(uTotal), 0, maxAllowedPwm);
}

// 2. Feedforward + PID khi bơm mini đang chạy theo E18 (nền 150 + PID bù trừ tới 255)
int computeShowerFeedforwardPid(float targetCm, float currentCm) {
  float error = targetCm - currentCm;

  float P = Kp * error;
  float D = pidFirstRun ? 0.0f : (Kd * (error - pidPrevError) / Ts);
  pidFirstRun = false;

  float candidateIntegral = pidIntegral + Ki * error * Ts;
  float uTrim = P + candidateIntegral + D;

  float maxPosTrim = (float)(255 - pwmFeedfwd);
  float maxNegTrim = -(float)pwmFeedfwd;
  float uTotal     = (float)pwmFeedfwd + uTrim;

  if ((uTrim >= maxNegTrim && uTrim <= maxPosTrim) ||
      (uTrim > maxPosTrim && error < 0.0f) ||
      (uTrim < maxNegTrim && error > 0.0f)) {
    pidIntegral = constrain(candidateIntegral, -100.0f, 100.0f);
  }

  pidPrevError = error;
  return constrain((int)roundf(uTotal), 0, 255);
}

// ==========================================
// 7. CHỈNH PID & SETPOINT QUA SERIAL MONITOR VÀ UDP SIMULINK
// ==========================================
void handleSerialCommands() {
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\r') continue;
    if (c != '\n') {
      if (serialLineBuffer.length() < 64) serialLineBuffer += c;
      continue;
    }

    serialLineBuffer.trim();
    serialLineBuffer.toLowerCase();
    if (serialLineBuffer.length() == 0) continue;

    bool changed = false;

    if (serialLineBuffer == "pid") {
      printCurrentPid();
    } else if (serialLineBuffer == "dist") {
      Serial.printf("[HC-SR04] distance_cm = %.2f cm | water_level = %.2f cm (a=%.2f, b=%.3f)\n",
                    lastDistCm, lastWaterLevel, CAL_INTERCEPT, CAL_SLOPE);
    } else if (serialLineBuffer == "ip") {
      Serial.printf("[WIFI] ESP32 IP = %s -> UDP Target = %s:%u\n",
                    WiFi.localIP().toString().c_str(), getUdpTargetIp(), UDP_PORT);
    } else if (serialLineBuffer == "resetpid") {
      Kp         = DEFAULT_KP;
      Ki         = DEFAULT_KI;
      Kd         = DEFAULT_KD;
      pwmDead    = DEFAULT_PWM_DEAD;
      pwmFeedfwd = DEFAULT_PWM_FF;
      changed    = true;
      Serial.println("[SERIAL] Da khoi phuc PID & FF mac dinh!");
    } else if (serialLineBuffer.startsWith("kp=")) {
      Kp = constrain(serialLineBuffer.substring(3).toFloat(), 0.0f, 500.0f);
      changed = true;
    } else if (serialLineBuffer.startsWith("ki=")) {
      Ki = constrain(serialLineBuffer.substring(3).toFloat(), 0.0f, 200.0f);
      changed = true;
    } else if (serialLineBuffer.startsWith("kd=")) {
      Kd = constrain(serialLineBuffer.substring(3).toFloat(), 0.0f, 200.0f);
      changed = true;
    } else if (serialLineBuffer.startsWith("dead=")) {
      pwmDead = constrain(serialLineBuffer.substring(5).toInt(), 0, 200);
      changed = true;
    } else if (serialLineBuffer.startsWith("ff=")) {
      pwmFeedfwd = constrain(serialLineBuffer.substring(3).toInt(), 0, 255);
      changed = true;
    } else if (serialLineBuffer.startsWith("sp=")) {
      float val = serialLineBuffer.substring(3).toFloat();
      if (val >= SETPOINT_MIN_CM && val <= SETPOINT_MAX_CM) {
        setpoint_cm    = val;
        setpointPaused = false;
        resetWaterControl();
        lastCtrlTime         = millis() - 100;
        needImmediatePublish = true;
        needOledRefresh      = true;
        Serial.printf("[SERIAL] Setpoint = %.1f cm\n", setpoint_cm);
      }
    } else if (serialLineBuffer.startsWith("mode=")) {
      manualMode = (serialLineBuffer.substring(5).toInt() == 1);
      resetWaterControl();
      stopBothPumpsNow();
      lastCtrlTime         = millis() - 100;
      needImmediatePublish = true;
      needOledRefresh      = true;
      Serial.println(manualMode ? "[SERIAL] MODE -> MANUAL" : "[SERIAL] MODE -> AUTO");
    } else {
      Serial.println("[SERIAL] Lenh: kp=20 | ki=3.5 | kd=2.5 | dead=75 | ff=150 | sp=10 | pid | resetpid | dist | ip");
    }

    if (changed) {
      resetPidTermsOnly();
      savePidToFlash();
      printCurrentPid();
      needImmediatePublish = true;
    }

    serialLineBuffer = "";
  }
}

void handleUdpCommands() {
  if (!udpInitialized) return;
  int pktSize = udp.parsePacket();
  if (pktSize <= 0) return;

  char buf[64];
  int len = udp.read(buf, sizeof(buf) - 1);
  if (len <= 0) return;
  buf[len] = '\0';

  String cmd = String(buf);
  cmd.trim();
  cmd.toLowerCase();
  if (cmd.length() == 0) return;

  bool changed = false;
  if (cmd.startsWith("kp=")) {
    Kp = constrain(cmd.substring(3).toFloat(), 0.0f, 500.0f);
    changed = true;
  } else if (cmd.startsWith("ki=")) {
    Ki = constrain(cmd.substring(3).toFloat(), 0.0f, 200.0f);
    changed = true;
  } else if (cmd.startsWith("kd=")) {
    Kd = constrain(cmd.substring(3).toFloat(), 0.0f, 200.0f);
    changed = true;
  } else if (cmd.startsWith("dead=")) {
    pwmDead = constrain(cmd.substring(5).toInt(), 0, 200);
    changed = true;
  } else if (cmd.startsWith("ff=")) {
    pwmFeedfwd = constrain(cmd.substring(3).toInt(), 0, 255);
    changed = true;
  } else if (cmd.startsWith("sp=")) {
    float val = cmd.substring(3).toFloat();
    if (val >= SETPOINT_MIN_CM && val <= SETPOINT_MAX_CM) {
      setpoint_cm          = val;
      setpointPaused       = false;
      resetWaterControl();
      lastCtrlTime         = millis() - 100;
      needImmediatePublish = true;
      needOledRefresh      = true;
      Serial.printf("[UDP] Setpoint = %.1f cm\n", setpoint_cm);
    }
  }

  if (changed) {
    resetPidTermsOnly();
    savePidToFlash();
    printCurrentPid();
    needImmediatePublish = true;
    Serial.printf("[UDP] Da cap nhat: %s\n", cmd.c_str());
  }
}

// ==========================================
// 8. XỬ LÝ 4 NÚT NHẤN VẬT LÝ
// ==========================================
void handleButtons(unsigned long now) {
  if (checkButtonPressed(btnMode, now)) {
    manualMode = !manualMode;
    resetWaterControl();
    stopBothPumpsNow();
    lastCtrlTime = now - 100;

    Serial.println(manualMode ? "[BTN] MODE -> MANUAL" : "[BTN] MODE -> AUTO");
    needImmediatePublish = true;
    needOledRefresh      = true;
  }

  if (checkButtonPressed(btnSet, now)) {
    float nextSp = floorf(setpoint_cm) + 1.0f;
    if (nextSp > SETPOINT_MAX_CM || nextSp < SETPOINT_MIN_CM) {
      nextSp = SETPOINT_MIN_CM;
    }
    setpoint_cm = nextSp;

    stopBothPumpsNow();
    resetWaterControl();
    setpointPaused     = true;
    setpointPauseStart = now;

    Serial.printf("[BTN] Setpoint = %.0f cm -> Tam dung 2 bom trong 3s!\n", setpoint_cm);
    needImmediatePublish = true;
    needOledRefresh      = true;
  }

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
        if (isPwmSafetyBlocked()) {
          lastPwmOut = 0;
          pwmPump.write(0);
          Serial.println("[SAFE] Chan bat Bom PWM vi muc nuoc >= 17 cm!");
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

  if (checkButtonPressed(btnMini, now)) {
    if (!manualMode) {
      Serial.println("[BTN] Bo qua nut Bom Mini vi dang o che do AUTO!");
    } else if (setpointPaused) {
      Serial.println("[BTN] Dang cho 3s sau khi chinh Setpoint!");
    } else {
      if (currentMotor1 != 0) {
        currentMotor1 = 0;
        digitalWrite(pin_Relay_Pump, RELAY_OFF);
        Serial.println("[BTN] MANUAL -> TAT Bom mini 5V");
      } else {
        if (isMiniSafetyBlocked()) {
          currentMotor1 = 0;
          digitalWrite(pin_Relay_Pump, RELAY_OFF);
          Serial.println("[SAFE] Chan bat Bom mini vi muc nuoc <= 3 cm!");
        } else {
          currentMotor1 = 1;
          digitalWrite(pin_Relay_Pump, RELAY_ON);
          Serial.println("[BTN] MANUAL -> BAT Bom mini 5V");
        }
      }
      needImmediatePublish = true;
      needOledRefresh      = true;
    }
  }
}

// ==========================================
// 9. HIỂN THỊ & TỰ KHÔI PHỤC MÀN HÌNH OLED
// ==========================================
void wakeUpOledNoFlicker() {
  display.ssd1306_command(SSD1306_CHARGEPUMP);
  display.ssd1306_command(0x14);
  display.ssd1306_command(SSD1306_MEMORYMODE);
  display.ssd1306_command(0x00);
  display.ssd1306_command(SSD1306_SEGREMAP | 0x01);
  display.ssd1306_command(SSD1306_COMSCANDEC);
  display.ssd1306_command(SSD1306_SETCOMPINS);
  display.ssd1306_command(0x12);
  display.ssd1306_command(SSD1306_SETCONTRAST);
  display.ssd1306_command(0xCF);
  display.ssd1306_command(SSD1306_DISPLAYALLON_RESUME);
  display.ssd1306_command(SSD1306_NORMALDISPLAY);
  display.ssd1306_command(SSD1306_DISPLAYON);
}

void updateOled(unsigned long now) {
  Wire.beginTransmission(OLED_ADDR);
  if (Wire.endTransmission() != 0) {
    oledConnected = false;
    return;
  }

  if (!oledConnected || !oledReady) {
    if (display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR, true, false)) {
      oledReady     = true;
      oledConnected = true;
      lastOledWake  = now;
    } else {
      return;
    }
  } else if (now - lastOledWake >= 2000) {
    lastOledWake = now;
    wakeUpOledNoFlicker();
  }

  bool pwmBlocked  = isPwmSafetyBlocked();
  bool miniBlocked = isMiniSafetyBlocked();
  bool isWaiting   = (!manualMode && !setpointPaused && levelState == CTRL_WAIT_CONFIRM);
  bool isFfMode    = (!manualMode && !setpointPaused && levelState == CTRL_SHOWER_FF_PID);

  float remainWaitSec = 0.0f;
  if (isWaiting) {
    unsigned long elapsed = now - waitStartTime;
    if (elapsed < waitDurationMs) {
      remainWaitSec = (float)(waitDurationMs - elapsed) / 1000.0f;
    }
  }

  display.clearDisplay();
  display.setTextSize(1);

  display.fillRect(0, 0, 128, 11, SSD1306_WHITE);
  display.setTextColor(SSD1306_BLACK);
  display.setCursor(2, 2);
  display.print(manualMode ? "MAN" : "AUTO");

  display.setCursor(32, 2);
  display.printf("CUA:%s", getGateStatusText());

  display.setCursor(86, 2);
  if (setpointPaused) {
    unsigned long elapsed = now - setpointPauseStart;
    int remainSec = (elapsed < SETPOINT_PAUSE_MS)
                    ? (int)((SETPOINT_PAUSE_MS - elapsed + 999) / 1000)
                    : 0;
    display.printf("CHO %ds", remainSec);
  } else if (isWaiting) {
    display.printf("D:%.1fs", remainWaitSec);
  } else {
    display.print(mqttClient.connected() ? "MQTT:ON " : "MQTT:OFF");
  }

  display.setTextColor(SSD1306_WHITE);

  display.setCursor(0, 15);
  display.printf("Muc nuoc: %4.1f cm", lastWaterLevel);

  display.setCursor(0, 28);
  if (setpointPaused) {
    display.printf("Set up  : %4.1f cm <", setpoint_cm);
  } else {
    display.printf("Set up  : %4.1f cm", setpoint_cm);
  }

  int pwmPct = map(lastPwmOut, 0, 255, 0, 100);
  display.setCursor(0, 41);
  if (setpointPaused) {
    display.print("Bom PWM : PAUSE");
  } else if (pwmBlocked) {
    display.print("Bom PWM : OFF (MAX17)");
  } else if (isFfMode) {
    display.printf("PWM(FF) : %3d%% (%d)", pwmPct, lastPwmOut);
  } else if (isWaiting && pendingState == CTRL_FILL_PID) {
    display.printf("Bom PWM : DOI %.1fs", remainWaitSec);
  } else if (lastPwmOut == 0) {
    display.print("Bom PWM : OFF (0%)");
  } else {
    display.printf("Bom PWM : %3d%% (%d)", pwmPct, lastPwmOut);
  }

  display.setCursor(0, 54);
  if (setpointPaused) {
    display.print("Voi sen : PAUSE");
  } else if (miniBlocked) {
    display.print("Voi sen : OFF (MIN3)");
  } else if (currentMotor1) {
    if (!manualMode && drainActive && !showerActive) {
      display.print("Voi sen : ON (XA)");
    } else if (!manualMode && showerActive) {
      display.print("Voi sen : ON (TAM)");
    } else {
      display.print("Voi sen : ON");
    }
  } else if (isWaiting && pendingState == CTRL_DRAIN_MINI) {
    display.printf("Voi sen : DOI %.1fs", remainWaitSec);
  } else {
    display.print("Voi sen : OFF");
  }

  display.display();
}

// ==========================================
// 10. NHẬN & XỬ LÝ LỆNH RPC TỪ THINGSBOARD
// ==========================================

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  String msg = "";
  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];
  StaticJsonDocument<384> doc;
  if (deserializeJson(doc, msg)) return;
  String cmd = doc["cmd"] | "";
  cmd.toLowerCase();
  String state = doc["state"] | "";
  state.toLowerCase();
  if (cmd == "gate") {
    manualMode = true;
    resetWaterControl();
    stopBothPumpsNow();
    currentServoAngle = (state == "open") ? ANGLE_OPEN : ANGLE_CLOSE;
    servoGate.write(currentServoAngle);
    needOledRefresh = true;
    needImmediatePublish = true;
    Serial.printf("[CTRL] Cua ho: %s (MANUAL)\n", state.c_str());
  } else if (cmd == "sprayer") {
    manualMode = true;
    resetPidTermsOnly();
    currentMotor1 = (state == "on") ? 1 : 0;
    digitalWrite(pin_Relay_Pump, currentMotor1 ? RELAY_ON : RELAY_OFF);
    needOledRefresh = true;
    needImmediatePublish = true;
    Serial.printf("[CTRL] Voi sen: %s (MANUAL)\n", state.c_str());
  } else if (cmd == "mode") {
    bool wantManual = (state == "manual");
    if (manualMode != wantManual) {
      manualMode = wantManual;
      resetWaterControl();
      stopBothPumpsNow();
      lastCtrlTime = millis() - 100;
      needOledRefresh = true;
      needImmediatePublish = true;
      Serial.printf("[CTRL] Mode: %s\n", manualMode ? "MANUAL" : "AUTO");
    }
    publishShower(true);            // bao mode moi len web ngay
  }
}

// ==========================================
// 10b. PUBLISH LEN WEB (campus/pool/*) + ESP-NOW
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

String pendQ[6];
uint8_t pendN = 0;
void flushPendingQueue() {
  while (pendN > 0 && mqttClient.connected()) {
    mqttClient.publish(TOPIC_ENTRY, pendQ[0].c_str(), false);
    for (uint8_t i = 1; i < pendN; i++) pendQ[i - 1] = pendQ[i];
    pendN--;
  }
}

bool manualModePublic() { return manualMode; }

void espnow_apply_gate(bool open) {
  manualMode = true;
  resetWaterControl();
  stopBothPumpsNow();
  currentServoAngle = open ? ANGLE_OPEN : ANGLE_CLOSE;
  servoGate.write(currentServoAngle);
  needOledRefresh = true;
  needImmediatePublish = true;
  Serial.printf("[ESPNOW] Cua ho %s (MANUAL)\n", open ? "MO" : "DONG");
}

void espnow_apply_sprayer(bool on) {
  manualMode = true;
  resetPidTermsOnly();
  currentMotor1 = on ? 1 : 0;
  digitalWrite(pin_Relay_Pump, currentMotor1 ? RELAY_ON : RELAY_OFF);
  needOledRefresh = true;
  needImmediatePublish = true;
  Serial.printf("[ESPNOW] Voi sen %s (MANUAL)\n", on ? "BAT" : "TAT");
}

void publishPoolEntry() {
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
  } else if (pendN < 6) {
    pendQ[pendN++] = p;
  }
}

int lastPersonSent = -1, lastSprayerSent = -1, lastModeSent = -1;
unsigned long lastShowerPub = 0;

void publishShower(bool force) {
  if (!mqttClient.connected()) return;
  int person = (digitalRead(pin_E18_Shower) == LOW) ? 1 : 0;
  int sprayer = currentMotor1 ? 1 : 0;
  int mode = manualMode ? 1 : 0;
  bool changed = (person != lastPersonSent) || (sprayer != lastSprayerSent) || (mode != lastModeSent);
  if (!force && !changed && millis() - lastShowerPub < 30000UL) return;
  lastPersonSent = person; lastSprayerSent = sprayer; lastModeSent = mode;
  lastShowerPub = millis();
  StaticJsonDocument<512> d;
  d["node_id"] = NODE_ID;
  d["person_detected"] = person;
  d["sprayer_state"] = currentMotor1 ? "on" : "off";
  d["trigger_mode"] = manualMode ? "manual" : "auto";
  d["gate_status"] = (currentServoAngle == ANGLE_OPEN) ? "open" : "closed";
  d["distance_cm"] = lastDistCm;
  d["water_level"] = lastWaterLevel;
  d["servo_angle"] = getDisplayServoAngle();
  d["motor2_pwm"] = lastPwmOut;
  d["motor2_percent"] = map(lastPwmOut, 0, 255, 0, 100);
  d["setpoint_cm"] = setpoint_cm;
  d["firmware"] = FIRMWARE_VERSION; d["ip"] = WiFi.localIP().toString();
  d["mac"] = WiFi.macAddress(); d["rssi"] = WiFi.RSSI();
  d["uptime"] = millis() / 1000UL;
  String p; serializeJson(d, p);
  mqttClient.publish(TOPIC_SHOWER, p.c_str(), false);
}

// ==========================================
// 11. MẠNG WI-FI, UDP & TELEMETRY THINGSBOARD
// ==========================================
void maintainNetwork(unsigned long now) {
  if (WiFi.status() != WL_CONNECTED) {
    udpInitialized = false;
    if (now - lastReconnectTime >= 5000) {
      lastReconnectTime = now;
      WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    }
    return;
  }

  if (!udpInitialized) {
    udp.begin(UDP_PORT);
    udpInitialized = true;
    Serial.printf("[WIFI] Da ket noi! IP = %s\n", WiFi.localIP().toString().c_str());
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
        lastHeartbeatAt = now;
        lastPersonSent = lastSprayerSent = lastModeSent = -1;
        flushPendingQueue();
        needImmediatePublish = true;
        needOledRefresh = true;
      } else {
        Serial.printf("[MQTT] Ket noi that bai rc=%d\n", mqttClient.state());
      }
    }
  } else {
    mqttClient.loop();
    if (now - lastHeartbeatAt >= HEARTBEAT_MS) {
      lastHeartbeatAt = now;
      publishHeartbeat();
    }
    publishShower(false);
  }
}

void publishTelemetry(int valE3F, int valE18) {
  (void)valE3F; (void)valE18;
  publishShower(false);
}

// ==========================================
// 12. KHỞI TẠO & VÒNG LẶP CHÍNH
// ==========================================
void setup() {
  Serial.begin(115200);
  delay(1000);
  turnOffRgbLed();

  loadPidFromFlash();
  printCurrentPid();

  pinMode(pin_E3F_Gate, INPUT);
  pinMode(pin_E18_Shower, INPUT);
  pinMode(pin_Relay_Pump, OUTPUT);
  digitalWrite(pin_Relay_Pump, RELAY_OFF);

  pinMode(pin_Trig, OUTPUT);
  pinMode(pin_Echo, INPUT);

  pinMode(pin_Btn_Mode, INPUT_PULLUP);
  pinMode(pin_Btn_Pwm,  INPUT_PULLUP);
  pinMode(pin_Btn_Mini, INPUT_PULLUP);
  pinMode(pin_Btn_Set,  INPUT_PULLUP);

  Wire.begin(pin_OLED_SDA, pin_OLED_SCL);
  Wire.beginTransmission(OLED_ADDR);
  if (Wire.endTransmission() == 0 && display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR, true, false)) {
    oledReady     = true;
    oledConnected = true;
    lastOledWake  = millis();
    display.clearDisplay();
    display.setTextSize(1);
    display.setTextColor(SSD1306_WHITE);
    display.setCursor(10, 26);
    display.println("HO BOI THONG MINH");
    display.display();
  }

  ESP32PWM::allocateTimer(0);
  ESP32PWM::allocateTimer(1);

  servoGate.setPeriodHertz(50);
  servoGate.attach(pin_Servo_Gate, 500, 2400);
  currentServoAngle = ANGLE_CLOSE;
  servoGate.write(currentServoAngle);

  pwmPump.attachPin(pin_PWM_R385, 5000, 8);
  pwmPump.write(0);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  espClient.setInsecure();
  mqttClient.setServer(MQTT_HOST, MQTT_PORT);
  mqttClient.setCallback(onMqttMessage);
  mqttClient.setBufferSize(1024);
  mqttClient.setKeepAlive(15);
  mqttClient.setSocketTimeout(3);
  configTime(7 * 3600, 0, "pool.ntp.org", "time.google.com");
  espnow_link_init();

  Serial.println("=== KHOI DONG THANH CONG ===");
}

void loop() {
  unsigned long now = millis();

  // 1. Đọc 4 nút nhấn & lệnh Serial
  handleButtons(now);
  espnow_link_update();
  handleSerialCommands();

  // 2. Hết 3 giây chờ sau lần bấm Setpoint cuối -> đánh giá lại mực nước
  if (setpointPaused && (now - setpointPauseStart >= SETPOINT_PAUSE_MS)) {
    setpointPaused = false;
    resetWaterControl();
    lastCtrlTime    = now - 100;
    needOledRefresh = true;
    Serial.printf("[SETPOINT] Het 3s -> Kiem tra Muc nuoc (%.1f cm) voi Set up (%.1f cm)\n",
                  lastWaterLevel, setpoint_cm);
  }

  // 3. Duy trì Wi-Fi, UDP 2 chiều & ThingsBoard
  maintainNetwork(now);
  handleUdpCommands();

  // 4. Đọc cảm biến E3F, E18 & HC-SR04 (80ms/mẫu)
  int valE3F = digitalRead(pin_E3F_Gate);
  int valE18 = digitalRead(pin_E18_Shower);

  if (now - lastEchoTime >= 80) {
    lastEchoTime = now;
    float d = readRawDistanceCm();
    lastRawDistCm = d;
    if (d > 2.0f && d <= SENSOR_HEIGHT_CM + 3.0f) {
      samples[sampleIdx++] = d;
      if (sampleIdx >= MEDIAN_SIZE) {
        sampleIdx = 0;
        bufferReady = true;
      }
    }
  }

  // 5. Xử lý cảm biến E3F (Cửa) & E18 (Vòi sen) trước vòng điều khiển mực nước
  if (!manualMode) {
    if (valE3F == LOW) {
      if (detectStart_Gate == 0) detectStart_Gate = now;
      if (now - detectStart_Gate >= DEBOUNCE_MS) {
        lastTime_Gate = now;
        if (lastState_Gate == HIGH) {
          currentServoAngle = ANGLE_OPEN;
          servoGate.write(currentServoAngle);
          lastState_Gate = LOW;
          needImmediatePublish = true;
          publishPoolEntry();
          needOledRefresh      = true;
        }
      }
    } else {
      detectStart_Gate = 0;
      if ((lastState_Gate == LOW) && (now - lastTime_Gate >= hold_Delay)) {
        currentServoAngle = ANGLE_CLOSE;
        servoGate.write(currentServoAngle);
        lastState_Gate = HIGH;
        needImmediatePublish = true;
        needOledRefresh      = true;
      }
    }

    if (!setpointPaused) {
      if (valE18 == LOW) {
        if (detectStart_Shower == 0) detectStart_Shower = now;
        if (now - detectStart_Shower >= DEBOUNCE_MS) {
          lastTime_Shower = now;
          if (lastState_Shower == HIGH) {
            showerActive     = true;
            lastState_Shower = LOW;
            if (bufferReady) lastCtrlTime = now - 100;
            needOledRefresh  = true;
          }
        }
      } else {
        detectStart_Shower = 0;
        if ((lastState_Shower == LOW) && (now - lastTime_Shower >= hold_Delay)) {
          showerActive     = false;
          lastState_Shower = HIGH;
          if (bufferReady) lastCtrlTime = now - 100;
          needOledRefresh  = true;
        }
      }
    } else {
      showerActive       = false;
      detectStart_Shower = 0;
      lastState_Shower   = HIGH;
    }
  } else {
    detectStart_Gate   = 0;
    detectStart_Shower = 0;
    showerActive       = false;
  }

  // 6. Hiệu chuẩn, lọc 3 tầng, Feedforward+PID & Hysteresis 2 lớp (100ms)
  if (bufferReady && (now - lastCtrlTime >= 100)) {
    lastCtrlTime = now;

    lastDistCm = getMedian(samples, MEDIAN_SIZE);
    float measuredLevel = constrain(CAL_INTERCEPT - CAL_SLOPE * lastDistCm, 0.0f, SENSOR_HEIGHT_CM);

    if (!filterInit) {
      filteredWaterLevel = measuredLevel;
      filterInit = true;
    } else {
      float delta = measuredLevel - filteredWaterLevel;
      if (delta > MAX_STEP_CM)       measuredLevel = filteredWaterLevel + MAX_STEP_CM;
      else if (delta < -MAX_STEP_CM) measuredLevel = filteredWaterLevel - MAX_STEP_CM;

      filteredWaterLevel = EMA_ALPHA * measuredLevel + (1.0f - EMA_ALPHA) * filteredWaterLevel;
    }

    lastWaterLevel = filteredWaterLevel;

    if (holdLockActive && (now - holdLockStart >= POST_STOP_LOCK_MS)) {
      holdLockActive = false;
    }

    bool pwmBlocked  = isPwmSafetyBlocked();
    bool miniBlocked = isMiniSafetyBlocked();

    if (setpointPaused) {
      if (lastPwmOut > 0 || currentMotor1 != 0) {
        stopBothPumpsNow();
      }
    }
    else if (!manualMode) {
      float diff    = lastWaterLevel - setpoint_cm;
      float absDiff = fabsf(diff);

      bool showerRunning = (showerActive && !miniBlocked);

      if (showerRunning) {
        drainActive = false;

        if (pwmBlocked) {
          lastPwmOut = 0;
          pwmPump.write(0);
          if (levelState != CTRL_HOLD) {
            levelState      = CTRL_HOLD;
            pendingState    = CTRL_HOLD;
            resetPidTermsOnly();
            needOledRefresh = true;
          }
        }
        else if (levelState != CTRL_SHOWER_FF_PID) {
          if (diff <= WAKE_HIGH_OFFSET) {
            levelState      = CTRL_SHOWER_FF_PID;
            pendingState    = CTRL_HOLD;
            holdLockActive  = false;
            resetPidTermsOnly();
            needOledRefresh = true;
            Serial.printf("[SHOWER FF] E18 bat -> Chay PWM = %d + PID bu tru!\n", pwmFeedfwd);
          } else {
            lastPwmOut = 0;
            pwmPump.write(0);
          }
        }

        if (levelState == CTRL_SHOWER_FF_PID && !pwmBlocked) {
          lastPwmOut = computeShowerFeedforwardPid(setpoint_cm, lastWaterLevel);
          pwmPump.write(lastPwmOut);
        }
      }
      else {
        if (levelState == CTRL_SHOWER_FF_PID) {
          levelState      = CTRL_HOLD;
          pendingState    = CTRL_HOLD;
          holdLockActive  = true;
          holdLockStart   = now;
          resetPidTermsOnly();
          lastPwmOut      = 0;
          pwmPump.write(0);
          needOledRefresh = true;
          Serial.printf("[SHOWER FF] Tat voi sen -> Ngung FF, nghi 2.5s (Muc %.2f cm)\n", lastWaterLevel);
        }

        if (levelState == CTRL_FILL_PID) {
          if (diff >= STOP_FILL_OFFSET || pwmBlocked) {
            levelState      = CTRL_HOLD;
            pendingState    = CTRL_HOLD;
            holdLockActive  = true;
            holdLockStart   = now;
            resetPidTermsOnly();
            needOledRefresh = true;
            Serial.printf("[STOP FILL] Muc %.2f cm -> Ngung PWM, khoa nghi 2.5s!\n", lastWaterLevel);
          }
        }
        else if (levelState == CTRL_DRAIN_MINI) {
          if (diff <= STOP_DRAIN_OFFSET || miniBlocked) {
            levelState      = CTRL_HOLD;
            pendingState    = CTRL_HOLD;
            holdLockActive  = true;
            holdLockStart   = now;
            resetPidTermsOnly();
            needOledRefresh = true;
            Serial.printf("[STOP DRAIN] Muc %.2f cm -> Ngung xa, khoa nghi 2.5s!\n", lastWaterLevel);
          }
        }
        else {
          LevelCtrlState desiredDir = CTRL_HOLD;
          if (diff < WAKE_LOW_OFFSET && !pwmBlocked) {
            desiredDir = CTRL_FILL_PID;
          } else if (diff > WAKE_HIGH_OFFSET && !miniBlocked) {
            desiredDir = CTRL_DRAIN_MINI;
          }

          if (desiredDir == CTRL_HOLD || holdLockActive) {
            if (levelState != CTRL_HOLD) {
              levelState      = CTRL_HOLD;
              pendingState    = CTRL_HOLD;
              needOledRefresh = true;
            }
          }
          else if (levelState == CTRL_HOLD) {
            levelState     = CTRL_WAIT_CONFIRM;
            pendingState   = desiredDir;
            waitStartTime  = now;
            waitDurationMs = getRequiredWaitMs(absDiff);
            resetPidTermsOnly();
            needOledRefresh = true;
            Serial.printf("[WAIT] Lech %.2f cm -> Doi %.1fs xac nhan...\n",
                          diff, waitDurationMs / 1000.0f);
          }
          else if (levelState == CTRL_WAIT_CONFIRM) {
            if (desiredDir != pendingState) {
              pendingState   = desiredDir;
              waitStartTime  = now;
              waitDurationMs = getRequiredWaitMs(absDiff);
              needOledRefresh = true;
            } else {
              if (absDiff > FAR_NOISE_BAND_CM && waitDurationMs < WAIT_FAR_MS) {
                waitDurationMs = WAIT_FAR_MS;
              }
              if (now - waitStartTime >= waitDurationMs) {
                levelState   = pendingState;
                pendingState = CTRL_HOLD;
                resetPidTermsOnly();
                needOledRefresh = true;
                Serial.println(levelState == CTRL_FILL_PID
                               ? "[RUN] Xac nhan xong -> Chay PID bom PWM (0-255)!"
                               : "[RUN] Xac nhan xong -> Bat bom mini xa!");
              }
            }
          }
        }

        // Xuất tín hiệu thực tế cho chế độ bình thường
        if (levelState == CTRL_FILL_PID && !pwmBlocked) {
          drainActive = false;
          float fillTarget = min(setpoint_cm + FILL_LEAD_CM, SAFE_MAX_CM);
          lastPwmOut  = computePidOutput(fillTarget, lastWaterLevel);
          pwmPump.write(lastPwmOut);
        } else if (levelState == CTRL_DRAIN_MINI && !miniBlocked) {
          lastPwmOut = 0;
          pwmPump.write(0);
          drainActive = true;
        } else {
          lastPwmOut = 0;
          pwmPump.write(0);
          drainActive = false;
        }
      }
    }
    else {
      // Chế độ MANUAL: áp dụng ngưỡng an toàn 3 cm - 17 cm
      drainActive  = false;
      showerActive = false;

      if (pwmBlocked && lastPwmOut > 0) {
        lastPwmOut = 0;
        pwmPump.write(0);
        needImmediatePublish = true;
        needOledRefresh      = true;
      }
      if (miniBlocked && currentMotor1 != 0) {
        currentMotor1 = 0;
        digitalWrite(pin_Relay_Pump, RELAY_OFF);
        needImmediatePublish = true;
        needOledRefresh      = true;
      }
    }

    // Đẩy gói dữ liệu 10Hz không dây qua Wi-Fi UDP về Simulink Scope
    if (WiFi.status() == WL_CONNECTED) {
      char udpBuf[128];
      snprintf(udpBuf, sizeof(udpBuf),
               "DATA,%.2f,%.2f,%.2f,%d,%d,%.2f,%.2f,%.2f,%d",
               now / 1000.0f, setpoint_cm, lastWaterLevel,
               lastPwmOut, currentMotor1, Kp, Ki, Kd, pwmDead);
      udp.beginPacket(getUdpTargetIp(), UDP_PORT);
      udp.print(udpBuf);
      udp.endPacket();
    }
  }

  // 7. Xuất Relay bơm mini 5V hợp nhất ở chế độ AUTO
  if (!manualMode) {
    int desiredMotor1 = (!setpointPaused && !isMiniSafetyBlocked() && (drainActive || showerActive)) ? 1 : 0;
    if (desiredMotor1 != currentMotor1) {
      currentMotor1 = desiredMotor1;
      digitalWrite(pin_Relay_Pump, currentMotor1 ? RELAY_ON : RELAY_OFF);
      needImmediatePublish = true;
      needOledRefresh      = true;
    }
  }

  // 8. Cập nhật màn hình OLED
  if (needOledRefresh || (now - lastOledTime >= 250)) {
    needOledRefresh = false;
    lastOledTime    = now;
    updateOled(now);
  }

  // 9. Đẩy Telemetry lên ThingsBoard
  if (needImmediatePublish && (now - lastTelemetryTime >= 300)) {
    needImmediatePublish = false;
    lastTelemetryTime    = now;
    publishTelemetry(valE3F, valE18);
  } else if (now - lastTelemetryTime >= 2000) {
    lastTelemetryTime = now;
    turnOffRgbLed();
    publishTelemetry(valE3F, valE18);
  }
}
