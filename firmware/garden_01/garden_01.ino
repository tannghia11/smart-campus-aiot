/*
 * =====================================================================
 *  SMART CAMPUS AIoT - SMART GARDEN NODE (ESP32-S3-WROOM-1 N16R8)
 *  Firmware 1.1.0
 *
 *  Board khi nap: "ESP32S3 Dev Module" (esp32:esp32:esp32s3)
 *    Flash Size=16MB, PSRAM=OPI PSRAM, Flash Mode=QIO 80MHz,
 *    USB CDC On Boot=Enabled (board 1 cong USB-C).
 *  KHONG phai board classic ESP32 (WROOM-32) nua.
 *
 *  Chuc nang (khop web https://smartcampus-orpin-two.vercel.app/):
 *   - Cam bien: do am dat, DHT22 (nhiet do/do am KK), BH1750 (lux), muc nuoc bon
 *   - Telemetry moi 10s -> campus/garden/data (web hien thi 5 cam bien + bom)
 *   - Heartbeat moi 6s (retained) -> campus/nodes/garden-01/status
 *   - Dang ky retained -> campus/garden/register
 *   - Nhan lenh web/backend -> campus/control/garden-01:
 *       pump {state,on/off,duration,mode} | config {mode,soil_threshold} | reboot
 *   - ACK sau moi lenh -> campus/garden/ack (backend dong bo trang thai bom)
 *   - An toan: tu tat bom het timer, ngat khan cap khi het nuoc, canh bao alert
 *
 *  Serial menu (115200): help | status
 *  Thu vien: DHT sensor library, BH1750 (claws), PubSubClient, ArduinoJson v6/v7
 *  Hop dong topic: docs/MQTT_TOPICS.md muc 6 + 7
 * =====================================================================
 */

#include <time.h>
#include "config.h"

#if !defined(CONFIG_IDF_TARGET_ESP32S3)
#warning "garden_01: firmware viet cho ESP32-S3 (N16R8). Hay chon board ESP32S3 Dev Module (esp32:esp32:esp32s3)."
#endif
#include "wifi_manager.h"
#include "mqtt_manager.h"
#include "sensor_manager.h"
#include "pump_manager.h"
#include "lcd_manager.h"
#include "garden_logic.h"

static void on_message(const String& topic, const String& payload) {
  logic_handle_message(topic, payload);
}

static void on_connected() {
  logic_on_mqtt_connected();
}

static void serial_menu() {
  if (!Serial.available()) return;
  String line = Serial.readStringUntil('\n');
  line.trim();
  if (line.length() == 0) return;

  if (line == "help" || line == "?") {
    Serial.println(F("Lenh: help | status"));
  } else if (line == "status") {
    GardenData s = sensors_get();
    Serial.print(F("soil="));
    Serial.print(s.soilMoisture, 1);
    Serial.print(F("%("));
    Serial.print(s.soilRaw);
    Serial.print(F(") water="));
    Serial.print(s.waterLevel, 1);
    Serial.print(F("%("));
    Serial.print(s.waterRaw);
    Serial.print(F(") T="));
    Serial.print(s.temperature, 1);
    Serial.print(F("C H="));
    Serial.print(s.humidity, 1);
    Serial.print(F("% lux="));
    Serial.print(s.lux, 0);
    Serial.print(F(" pump="));
    Serial.print(pump_is_on() ? F("on") : F("off"));
    Serial.print(F(" ir="));
    Serial.println(s.irDetected ? F("1") : F("0"));
  } else {
    Serial.println(F("Lenh khong ro. Go: help"));
  }
}

void setup() {
  Serial.begin(115200);
  delay(100);
  Serial.println();
  Serial.println(F("===== SMART GARDEN NODE v" FIRMWARE_VERSION " ====="));

  pump_init();       // tat bom truoc tien (an toan)
  sensors_init();    // mo I2C (GPIO41/42) + doc cam bien
  lcd_init();        // LCD 16x2 I2C tren cung bus I2C
  wifi_init();

  mqtt_init();
  mqtt_set_handler(on_message);
  mqtt_set_on_connect(on_connected);

  logic_init();

  configTime(7 * 3600, 0, "pool.ntp.org", "time.google.com");

  Serial.println(F("Khoi dong xong. Serial: help | status"));
}

void loop() {
  wifi_ensure();
  mqtt_ensure();
  mqtt_loop();

  sensors_update();
  lcd_update();
  logic_update();

  serial_menu();

  delay(2);
}
