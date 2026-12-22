//Dia chi MAC ESP32-S3: 68:9D:D2:C1:58:4C
#include <WiFi.h>
#include <PubSubClient.h>
#include <ESP32Servo.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// ==========================================
// 1. CẤU HÌNH WI-FI & THINGSBOARD
// ==========================================
const char* WIFI_SSID   = "Tiem Tra Nha May";
const char* WIFI_PASS   = "tiemtranhamay";

const char* TB_SERVER   = "mqtt.eu.thingsboard.cloud";
const int   TB_PORT     = 1883;
const char* TB_TOKEN    = "EWG5v5z5tgJosyGyjE44";

// ==========================================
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
WiFiClient espClient;
PubSubClient mqttClient(espClient);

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
void sendRpcResponse(String requestId, String valueStr) {
  String respTopic = "v1/devices/me/rpc/response/" + requestId;
  mqttClient.publish(respTopic.c_str(), valueStr.c_str());
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  String topicStr = String(topic);
  String msg = "";
  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];

  Serial.print("[TB RPC NHAN] ");
  Serial.println(msg);

  int lastSlash = topicStr.lastIndexOf('/');
  String reqId = (lastSlash >= 0) ? topicStr.substring(lastSlash + 1) : "1";

  int pIdx = msg.indexOf("\"params\":");
  String paramStr = "";
  if (pIdx >= 0) {
    paramStr = msg.substring(pIdx + 9);
    paramStr.replace("}", "");
    paramStr.replace("\"", "");
    paramStr.trim();
  }
  bool paramBool = (paramStr == "true" || paramStr == "1");

  if (msg.indexOf("\"setManualMode\"") >= 0) {
    manualMode = paramBool;
    resetPidState();
    stopBothPumpsNow();
    sendRpcResponse(reqId, manualMode ? "true" : "false");
    needImmediatePublish = true;
    needOledRefresh      = true;
  }
  else if (msg.indexOf("\"getManualMode\"") >= 0) {
    sendRpcResponse(reqId, manualMode ? "true" : "false");
  }
  else if (msg.indexOf("\"setServo\"") >= 0) {
    if (manualMode) {
      currentServoAngle = paramBool ? ANGLE_OPEN : ANGLE_CLOSE;
      servoGate.write(currentServoAngle);
    }
    sendRpcResponse(reqId, (currentServoAngle == ANGLE_OPEN) ? "true" : "false");
    needImmediatePublish = true;
  }
  else if (msg.indexOf("\"getServo\"") >= 0) {
    sendRpcResponse(reqId, (currentServoAngle == ANGLE_OPEN) ? "true" : "false");
  }
  else if (msg.indexOf("\"setMotor1\"") >= 0) {
    if (manualMode && !setpointPaused) {
      currentMotor1 = paramBool ? 1 : 0;
      digitalWrite(pin_Relay_Pump, paramBool ? RELAY_ON : RELAY_OFF);
    }
    sendRpcResponse(reqId, currentMotor1 ? "true" : "false");
    needImmediatePublish = true;
    needOledRefresh      = true;
  }
  else if (msg.indexOf("\"getMotor1\"") >= 0) {
    sendRpcResponse(reqId, currentMotor1 ? "true" : "false");
  }
  else if (msg.indexOf("\"setMotor2Pwm\"") >= 0) {
    if (manualMode && !setpointPaused) {
      int reqPwm = constrain(paramStr.toInt(), 0, 255);
      if (reqPwm > 0 && lastWaterLevel >= setpoint_cm) {
        lastPwmOut = 0;
        pwmPump.write(0);
      } else {
        lastPwmOut = reqPwm;
        pwmPump.write(lastPwmOut);
      }
    }
    sendRpcResponse(reqId, String(lastPwmOut));
    needImmediatePublish = true;
    needOledRefresh      = true;
  }
  else if (msg.indexOf("\"getMotor2Pwm\"") >= 0) {
    sendRpcResponse(reqId, String(lastPwmOut));
  }
  else if (msg.indexOf("\"setSetpoint\"") >= 0) {
    float val = paramStr.toFloat();
    if (val >= SETPOINT_MIN_CM && val <= SETPOINT_MAX_CM) {
      setpoint_cm = val;
      resetPidState();
    }
    sendRpcResponse(reqId, String(setpoint_cm, 1));
    needImmediatePublish = true;
    needOledRefresh      = true;
  }
  else if (msg.indexOf("\"getSetpoint\"") >= 0) {
    sendRpcResponse(reqId, String(setpoint_cm, 1));
  }
}

// ==========================================
// 9. MẠNG WI-FI & TELEMETRY THINGSBOARD
// ==========================================
void maintainNetwork(unsigned long now) {
  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastReconnectTime >= 5000) {
      lastReconnectTime = now;
      WiFi.begin(WIFI_SSID, WIFI_PASS);
    }
    return;
  }

  if (!mqttClient.connected()) {
    if (now - lastReconnectTime >= 5000) {
      lastReconnectTime = now;
      String clientId = "ESP32S3_Pool_" + String((uint32_t)ESP.getEfuseMac(), HEX);
      if (mqttClient.connect(clientId.c_str(), TB_TOKEN, NULL)) {
        mqttClient.subscribe("v1/devices/me/rpc/request/+");
        needImmediatePublish = true;
        needOledRefresh      = true;
      }
    }
  } else {
    mqttClient.loop();
  }
}

void publishTelemetry(int valE3F, int valE18) {
  if (!mqttClient.connected()) return;

  int e3fActive = (valE3F == LOW) ? 1 : 0;
  int e18Active = (valE18 == LOW) ? 1 : 0;
  int motor2Pct = map(lastPwmOut, 0, 255, 0, 100);

  char payload[320];
  snprintf(
    payload, sizeof(payload),
    "{\"e3f_sensor\":%d,\"e18_sensor\":%d,\"distance_cm\":%.1f,\"water_level\":%.1f,"
    "\"servo_angle\":%d,\"motor1_shower\":%d,\"motor2_pwm\":%d,\"motor2_percent\":%d,"
    "\"manual_mode\":%d,\"setpoint_cm\":%.1f}",
    e3fActive, e18Active, lastDistCm, lastWaterLevel,
    currentServoAngle, currentMotor1, lastPwmOut, motor2Pct,
    manualMode ? 1 : 0, setpoint_cm
  );

  mqttClient.publish("v1/devices/me/telemetry", payload);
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

  // Khởi tạo mạng
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  mqttClient.setServer(TB_SERVER, TB_PORT);
  mqttClient.setCallback(onMqttMessage);
  mqttClient.setBufferSize(512);

  Serial.println("=== KHOI DONG THANH CONG ===");
}

void loop() {
  unsigned long now = millis();

  // 1. Đọc 4 nút nhấn vật lý (ưu tiên phản hồi tức thì)
  handleButtons(now);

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
        }
      }
    } else {
      detectStart_Gate = 0;
      if ((lastState_Gate == LOW) && (now - lastTime_Gate >= hold_Delay)) {
        currentServoAngle = ANGLE_CLOSE;
        servoGate.write(currentServoAngle);
        lastState_Gate = HIGH;
        needImmediatePublish = true;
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

  // 8. Đẩy Telemetry lên ThingsBoard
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
