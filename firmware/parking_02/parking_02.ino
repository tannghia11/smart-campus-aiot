//Dia chi MAC cua ESP32 nay la: 30:76:f5:92:7e:00
#include <Arduino.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>
#include <DHT.h>
// --- Tich hop Smart Campus (EMQX Cloud TLS) — THÊM MỚI, không đổi chân/kịch bản ---
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include "config.h"
#include <time.h>
#include "espnow_link.h"

// Bien trang thai dung chung voi espnow_link.cpp (tra state cho gateway)
float g_temp = NAN;
float g_hum = NAN;
int   g_gasValue = 0;
bool  g_alarm = false;

// Hang doi canh bao khi mat MQTT (gui bu khi co mang tro lai, toi da 8)
String qLevel[8], qCode[8], qMsg[8];
uint8_t qN = 0;

#define NODE_ID         "parking-02"
#define NODE_NAME       "Parking Fire Warning Node"
#define TOPIC_REGISTER  "campus/parking/register"
#define TOPIC_STATUS    "campus/nodes/parking-02/status"
#define TOPIC_ALERT     "campus/parking/alert"
#define TOPIC_TELEMETRY "campus/parking/telemetry"

static WiFiClientSecure netClient;
static PubSubClient mqtt(netClient);
static unsigned long lastHbAt = 0, lastMqttTry = 0;
static bool lastGasAlert = false, lastFlameAlert = false;

// ---------------- LCD ILI9341 2.4" ----------------
#define LCD_CS    17
#define LCD_RST   22
#define LCD_DC    21
#define LCD_MOSI  13
#define LCD_SCK   15

SPIClass lcdSPI(VSPI);
Adafruit_ILI9341 tft(&lcdSPI, LCD_DC, LCD_CS, LCD_RST);

// ---------------- DHT11 ----------------
#define DHTPIN   14
#define DHTTYPE  DHT11
DHT dht(DHTPIN, DHTTYPE);

// ---------------- Sensors ----------------
#define GAS_SENSOR    34
#define FLAME_SENSOR  35
#define BUZZER        25

// ---------------- LEDs (giong DOI.ino) ----------------
#define LED_GREEN     26
#define LED_RED       27

// ---------------- Threshold ----------------
#define GAS_THRESHOLD 600

// Flame sensor: LOW means flame detected
#define FLAME_ACTIVE_LEVEL LOW

// Buzzer: same activation logic as the working OLED code
#define BUZZER_ON  LOW
#define BUZZER_OFF HIGH

// ---------------- Screen ----------------
unsigned long lastRead = 0;
const unsigned long READ_INTERVAL = 2000;

// ---------------- Draw TFT Screen ----------------
void drawScreen(float temp, float hum, int gasValue,
                bool flameDetected, bool gasDetected) {

  tft.fillScreen(ILI9341_BLACK);

  // Title
  tft.fillRect(0, 0, 320, 35, ILI9341_NAVY);
  tft.setTextColor(ILI9341_WHITE);
  tft.setTextSize(2);
  tft.setCursor(35, 10);
  tft.print("FIRE WARNING SYSTEM");

  // Temperature
  tft.setTextSize(2);
  tft.setTextColor(ILI9341_YELLOW);
  tft.setCursor(15, 55);
  tft.print("Temp: ");

  if (isnan(temp)) {
    tft.print("ERROR");
  } else {
    tft.print(temp, 1);
    tft.print(" C");
  }

  // Humidity
  tft.setTextColor(ILI9341_CYAN);
  tft.setCursor(15, 85);
  tft.print("Hum: ");

  if (isnan(hum)) {
    tft.print("ERROR");
  } else {
    tft.print(hum, 1);
    tft.print(" %");
  }

  // Gas
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(15, 115);
  tft.print("Gas: ");
  tft.print(gasValue);

  // Flame
  tft.setCursor(15, 145);
  tft.print("Flame: ");

  if (flameDetected) {
    tft.setTextColor(ILI9341_RED);
    tft.print("DETECTED!");
  } else {
    tft.setTextColor(ILI9341_GREEN);
    tft.print("SAFE");
  }

  // Warning status
  bool alert = gasDetected || flameDetected;

  tft.fillRoundRect(10, 190, 300, 40, 8,
                    alert ? ILI9341_RED : ILI9341_DARKGREEN);

  tft.setTextSize(2);
  tft.setTextColor(ILI9341_WHITE);
  tft.setCursor(65, 202);

  if (alert) {
    tft.print("!! ALERT !!");
  } else {
    tft.print("SYSTEM NORMAL");
  }
}

// Helper cho espnow_link (beep ngan khi gateway gui lenh BUZZER)
void espnow_beep_local(int ms) {
  digitalWrite(BUZZER, BUZZER_ON);
  delay(ms);
  digitalWrite(BUZZER, BUZZER_OFF);
}

// ---------------- Smart Campus MQTT ----------------
void publishRegister() {
  if (!mqtt.connected()) return;
  char buf[400];
  snprintf(buf, sizeof(buf),
           "{\"node_id\":\"%s\",\"name\":\"%s\",\"role\":\"parking\",\"firmware\":\"%s\","
           "\"ip\":\"%s\",\"mac\":\"%s\"}",
           NODE_ID, NODE_NAME, FIRMWARE_VERSION,
           WiFi.localIP().toString().c_str(), WiFi.macAddress().c_str());
  mqtt.publish(TOPIC_REGISTER, buf, true);
}

void publishHeartbeat() {
  if (!mqtt.connected()) return;
  char buf[420];
  snprintf(buf, sizeof(buf),
           "{\"node_id\":\"%s\",\"name\":\"%s\",\"role\":\"parking\",\"status\":\"online\","
           "\"firmware\":\"%s\",\"ip\":\"%s\",\"mac\":\"%s\",\"rssi\":%d,"
           "\"uptime\":%lu,\"free_heap\":%lu,\"timestamp\":%lu}",
           NODE_ID, NODE_NAME, FIRMWARE_VERSION,
           WiFi.localIP().toString().c_str(), WiFi.macAddress().c_str(),
           (int)WiFi.RSSI(), (unsigned long)(millis() / 1000UL), (unsigned long)ESP.getFreeHeap(),
           (unsigned long)time(nullptr));
  mqtt.publish(TOPIC_STATUS, buf, true);
}

void publishTelemetry(float temp, float hum, int gasValue, bool flameDetected, bool gasDetected) {
  if (!mqtt.connected()) return;
  bool alarm = gasDetected || flameDetected;
  StaticJsonDocument<384> d;
  d["node_id"] = NODE_ID;
  d["temp"] = isnan(temp) ? 0 : temp;
  d["hum"] = isnan(hum) ? 0 : hum;
  d["temp_ok"] = !isnan(temp);
  d["hum_ok"] = !isnan(hum);
  d["gas"] = gasValue;
  d["gas_threshold"] = GAS_THRESHOLD;
  d["gas_detected"] = gasDetected;
  d["flame"] = flameDetected;
  d["alarm"] = alarm;
  d["led_red"] = alarm;
  d["led_green"] = !alarm;
  d["buzzer"] = alarm;
  String p; serializeJson(d, p);
  mqtt.publish(TOPIC_TELEMETRY, p.c_str(), true);
}

void publishAlertNow(const char* level, const char* code, const char* message) {
  if (!mqtt.connected()) return;
  char buf[520];
  snprintf(buf, sizeof(buf),
           "{\"node_id\":\"%s\",\"level\":\"%s\",\"code\":\"%s\",\"message\":\"%s\","
           "\"firmware\":\"%s\",\"ip\":\"%s\",\"mac\":\"%s\",\"uptime\":%lu}",
           NODE_ID, level, code, message, FIRMWARE_VERSION,
           WiFi.localIP().toString().c_str(), WiFi.macAddress().c_str(),
           (unsigned long)(millis() / 1000UL));
  mqtt.publish(TOPIC_ALERT, buf, false);
  Serial.print("[MQTT] alert -> ");
  Serial.println(message);
}

// Mất MQTT -> phat ESP-NOW den gateway + luu hang doi de gui bu khi co mang
void publishAlert(const char* level, const char* code, const char* message) {
  if (mqtt.connected()) {
    publishAlertNow(level, code, message);
    return;
  }
  uint8_t lv = (strcmp(level, "critical") == 0) ? 0 : (strcmp(level, "warning") == 0 ? 1 : 2);
  espnow_send_alert(lv, code, message);
  if (qN < 8) {
    qLevel[qN] = level; qCode[qN] = code; qMsg[qN] = message; qN++;
  }
  Serial.print("[OFFLINE] ESP-NOW + hang doi alert: ");
  Serial.println(message);
}

void flushAlertQueue() {
  while (qN > 0 && mqtt.connected()) {
    publishAlertNow(qLevel[0].c_str(), qCode[0].c_str(), qMsg[0].c_str());
    for (uint8_t i = 1; i < qN; i++) {
      qLevel[i - 1] = qLevel[i]; qCode[i - 1] = qCode[i]; qMsg[i - 1] = qMsg[i];
    }
    qN--;
  }
}

void mqttEnsure() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (mqtt.connected()) return;
  unsigned long now = millis();
  if (now - lastMqttTry < MQTT_RETRY_MS) return;
  lastMqttTry = now;
  String clientId = String(NODE_ID) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);
  bool ok = strlen(MQTT_USER) > 0
                ? mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS)
                : mqtt.connect(clientId.c_str());
  if (ok) {
    Serial.println("[MQTT] Da ket noi EMQX broker");
    publishRegister();
    publishHeartbeat();
    lastHbAt = millis();
  } else {
    Serial.printf("[MQTT] Ket noi that bai rc=%d\n", mqtt.state());
  }
}

// ---------------- Setup ----------------
void setup() {
  Serial.begin(115200);

  // Sensors
  dht.begin();

  pinMode(FLAME_SENSOR, INPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_RED, OUTPUT);

  // Buzzer OFF + LED tat o khoi dong
  digitalWrite(BUZZER, BUZZER_OFF);
  digitalWrite(LED_GREEN, LOW);
  digitalWrite(LED_RED, LOW);

  // Set ADC resolution
  analogReadResolution(12);

  // LCD
  lcdSPI.begin(LCD_SCK, -1, LCD_MOSI, LCD_CS);
  tft.begin(27000000);
  tft.setRotation(1);
  tft.setTextWrap(false);

  tft.fillScreen(ILI9341_BLACK);

  tft.setTextColor(ILI9341_CYAN);
  tft.setTextSize(2);
  tft.setCursor(45, 100);
  tft.print("SYSTEM START");

  delay(1000);

  Serial.println("ESP32 FIRE WARNING SYSTEM STARTED");
  Serial.println("Waiting for sensor readings...");

  // --- Smart Campus: WiFi + MQTT (khong doi bat ky chan/kich ban nao o tren) ---
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  netClient.setInsecure();               // EMQX Cloud TLS 8883 (sau nay dan CA neu muon)
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(1024, 1024);
  mqtt.setKeepAlive(15);
  mqtt.setSocketTimeout(3);
  espnow_link_init();                    // kênh dự phòng khi mất Internet
}

// ---------------- Main Loop ----------------
void loop() {
  // Smart Campus: duy tri ket noi + heartbeat 10s
  mqttEnsure();
  espnow_link_update();
  if (mqtt.connected()) {
    mqtt.loop();
    flushAlertQueue();
    if (millis() - lastHbAt >= HEARTBEAT_MS) {
      lastHbAt = millis();
      publishHeartbeat();
    }
  }

  unsigned long now = millis();

  if (now - lastRead >= READ_INTERVAL) {
    lastRead = now;

    // Read DHT11
    float temp = dht.readTemperature();
    float hum = dht.readHumidity();

    // Read MQ-2
    int gasValue = analogRead(GAS_SENSOR);

    // Read flame sensor
    int flame = digitalRead(FLAME_SENSOR);

    // ---------------- Detect conditions ----------------
    bool gasDetected = (gasValue > GAS_THRESHOLD);

    bool flameDetected = (flame == FLAME_ACTIVE_LEVEL);

    // chia se trang thai cho espnow_link (master doc duoc khi offline)
    g_temp = temp; g_hum = hum; g_gasValue = gasValue;
    g_alarm = gasDetected || flameDetected;

    publishTelemetry(temp, hum, gasValue, flameDetected, gasDetected);

    // ---------------- Buzzer + LED control (giong DOI.ino) ----------------
    if (gasDetected || flameDetected) {
      digitalWrite(BUZZER, BUZZER_ON);
      digitalWrite(LED_RED, HIGH);
      digitalWrite(LED_GREEN, LOW);
    } else {
      digitalWrite(BUZZER, BUZZER_OFF);
      digitalWrite(LED_RED, LOW);
      digitalWrite(LED_GREEN, HIGH);
    }

    // ---------------- Smart Campus: canh bao khi trang thai DOI (khong lap) ----------------
    if (flameDetected != lastFlameAlert) {
      lastFlameAlert = flameDetected;
      if (flameDetected) {
        publishAlert("critical", "PARKING_FLAME", "Phát hiện lửa tại bãi xe! Kiểm tra ngay");
      } else {
        publishAlert("info", "PARKING_SAFE", "Lửa đã tắt - khu vực bãi xe an toàn trở lại");
      }
    }
    if (gasDetected != lastGasAlert) {
      lastGasAlert = gasDetected;
      char msg[160];
      if (gasDetected) {
        snprintf(msg, sizeof(msg), "Nồng độ khí vượt ngưỡng tại bãi xe (giá trị %d / ngưỡng %d)", gasValue, GAS_THRESHOLD);
        publishAlert("critical", "PARKING_GAS_LEAK", msg);
      } else {
        snprintf(msg, sizeof(msg), "Nồng độ khí đã an toàn trở lại (giá trị %d)", gasValue);
        publishAlert("info", "PARKING_SAFE", msg);
      }
    }

    // ---------------- Serial Monitor ----------------
    Serial.println("------------------------------");

    Serial.print("Temperature: ");
    Serial.print(temp);
    Serial.println(" C");

    Serial.print("Humidity: ");
    Serial.print(hum);
    Serial.println(" %");

    Serial.print("Gas value: ");
    Serial.println(gasValue);

    Serial.print("Flame raw: ");
    Serial.println(flame);

    Serial.print("Gas detected: ");
    Serial.println(gasDetected ? "YES" : "NO");

    Serial.print("Flame detected: ");
    Serial.println(flameDetected ? "YES" : "NO");

    Serial.print("Buzzer: ");
    Serial.println((gasDetected || flameDetected) ? "ON" : "OFF");
    Serial.print("LED do/xanh: ");
    Serial.println((gasDetected || flameDetected) ? "DO (canh bao)" : "XANH (an toan)");

    // ---------------- LCD update ----------------
    drawScreen(temp, hum, gasValue,
               flameDetected, gasDetected);
  }
}
