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
 *   - Cam bien: do am dat, DHT (nhiet do/do am KK), muc nuoc bon (BH1750 da bo v1.2.0)
 *   - Output: relay may bom tuoi + relay quat thong gio (tu dong theo T/H, lenh thu cong MQTT)
 *   - Telemetry moi 10s -> campus/garden/data (web hien thi 4 cam bien + bom + quat)
 *   - Heartbeat moi 6s (retained) -> campus/nodes/garden-01/status
 *   - Dang ky retained -> campus/garden/register
 *   - Nhan lenh web/backend -> campus/control/garden-01:
 *       pump {state,on/off,duration,mode} | config {mode,soil_threshold} | reboot
 *   - ACK sau moi lenh -> campus/garden/ack (backend dong bo trang thai bom)
 *   - An toan: tu tat bom het timer, ngat khan cap khi het nuoc, canh bao alert
 *
 *  Kenh dieu khien: MQTT (EMQX Cloud) + ESP-NOW tu master_01 khi mat Internet
 *  Serial menu (115200): help | status
 *  Thu vien: DHT sensor library, PubSubClient, ArduinoJson v6/v7 (ESP-NOW la API espressif san co)
 *  Hop dong topic: docs/MQTT_TOPICS.md muc 6 + 7
 * =====================================================================
 */

#include <time.h>
#include <WiFi.h>
#include "config.h"
#include "log_port.h"

#if !defined(CONFIG_IDF_TARGET_ESP32S3)
#warning "garden_01: firmware viet cho ESP32-S3 (N16R8). Hay chon board ESP32S3 Dev Module (esp32:esp32:esp32s3)."
#endif
#include "wifi_manager.h"
#include "mqtt_manager.h"
#include "sensor_manager.h"
#include "pump_manager.h"
#include "fan_manager.h"
#include "espnow_link.h"
#include "lcd_manager.h"
#include "garden_logic.h"

static void on_message(const String& topic, const String& payload) {
  logic_handle_message(topic, payload);
}

static void on_connected() {
  logic_on_mqtt_connected();
}

static void serial_menu() {
  if (!Log.available()) return;
  String line = Log.readStringUntil('\n');
  line.trim();
  if (line.length() == 0) return;

  if (line == "help" || line == "?") {
    Log.println(F("Lenh: help | status"));
  } else if (line == "status") {
    GardenData s = sensors_get();
    Log.print(F("soil="));
    Log.print(s.soilMoisture, 1);
    Log.print(F("%("));
    Log.print(s.soilRaw);
    Log.print(F(") water="));
    Log.print(s.waterLevel, 1);
    Log.print(F("%("));
    Log.print(s.waterRaw);
    Log.print(F(") T="));
    Log.print(s.temperature, 1);
    Log.print(F("C H="));
    Log.print(s.humidity, 1);
    Log.print(F("% pump="));
    Log.print(pump_is_on() ? F("on") : F("off"));
    Log.print(F(" fan="));
    Log.print(fan_is_on() ? F("on") : F("off"));
    Log.print(F(" espnow="));
    Log.print(espnow_link_ok() ? F("ok") : F("--"));
    Log.print(F(" ir="));
    Log.println(s.irDetected ? F("1") : F("0"));
  } else {
    Log.println(F("Lenh khong ro. Go: help"));
  }
}

void setup() {
  Log.begin(115200);
  delay(100);
  Log.println();
  Log.println(F("===== SMART GARDEN NODE v" FIRMWARE_VERSION " ====="));

  pump_init();       // tat bom truoc tien (an toan)
  fan_init();        // tat quat truoc tien (an toan)
  sensors_init();    // mo I2C (GPIO41/42) + doc cam bien
  lcd_init();        // LCD 16x2 I2C tren cung bus I2C
  wifi_init();
  espnow_link_init();  // lang nghe lenh ESP-NOW tu master_01

  mqtt_init();
  mqtt_set_handler(on_message);
  mqtt_set_on_connect(on_connected);

  logic_init();

  configTime(7 * 3600, 0, "pool.ntp.org", "time.google.com");

  Log.println(F("Khoi dong xong. Serial: help | status"));
}

static unsigned long lastSerialStatus = 0;

static void serial_status_tick() {
  if (SERIAL_STATUS_MS == 0) return;
  unsigned long now = millis();
  if (now - lastSerialStatus < SERIAL_STATUS_MS) return;
  lastSerialStatus = now;
  GardenData s = sensors_get();
  Log.print(F("[SYS] up="));
  Log.print(now / 1000UL);
  Log.print(F("s wifi="));
  Log.print(wifi_connected() ? 1 : 0);
  Log.print(F(" mqtt="));
  Log.print(mqtt_connected() ? 1 : 0);
  Log.print(F(" ip="));
  Log.print(WiFi.localIP());
  Log.print(F(" heap="));
  Log.print(ESP.getFreeHeap());
  Log.print(F(" lcd="));
  Log.print(lcd_ok() ? 1 : 0);
  Log.print(F(" pump="));
  Log.print(pump_is_on() ? 1 : 0);
  Log.print(F(" fan="));
  Log.print(fan_is_on() ? 1 : 0);
  Log.print(F(" espnow="));
  Log.print(espnow_link_ok() ? F("ok") : F("--"));
  Log.print(F(" mac="));
  Log.print(WiFi.macAddress());
  Log.print(F(" ir="));
  Log.println(s.irDetected ? 1 : 0);
}

void loop() {
  serial_status_tick();
  wifi_ensure();
  mqtt_ensure();
  mqtt_loop();

  sensors_update();
  espnow_link_update();
  lcd_update();
  logic_update();

  serial_menu();

  delay(2);
}
