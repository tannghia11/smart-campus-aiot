/*
 * =====================================================================
 *  SMART CAMPUS - MASTER GATEWAY (firmware master_01, ESP32-S3 N16R8)
 *  Firmware 1.0.0 - Kien truc lai: 1 ESP lam master dieu phoi cac node
 *
 *  ONLINE  (MQTT ok)  : heartbeat role "master" len campus/system/status,
 *                       quan sat telemetry - BACKEND moi la nguoi quyet
 *                       dieu khien (khong doi quy trinh gi ca).
 *  OFFLINE (mat MQTT) : sau 30s khong ket noi duoc broker -> gateway TU
 *                       DIEU PHOI qua ESP-NOW theo MAC:
 *                         - GET_STATE moi node moi 10s
 *                         - rules engine tu tuoi garden (dat kho + du nuoc)
 *                         - ep quat khi nong, tat bom khan cap khi het nuoc
 *                       Khi MQTT tro lai -> tra quyen cho backend ngay.
 *
 *  Board nap: "ESP32S3 Dev Module" (esp32:esp32:esp32s3) hoac board
 *  ESP32 classic deu duoc (firmware khong dung S3 dac biet nao).
 *  Serial 115200: help | status | peers
 *  Cau hinh: config.local.h (WiFi/MQTT + bang MAC PEERS - xem .example)
 *  Giao thuc ESP-NOW: docs/MQTT_TOPICS.md muc 8
 * =====================================================================
 */

#include <time.h>
#include <WiFi.h>
#include "config.h"
#include "log_port.h"
#include "wifi_manager.h"
#include "mqtt_manager.h"
#include "gateway_logic.h"

static void on_message(const String& topic, const String& payload) {
  // Gateway khong dieu khien gi khi MQTT online (backend lam viec do).
  // Chi nghe de biet node nao dang publish (dem ngu, khong luu).
  (void)topic;
  (void)payload;
}

static void on_connected() {
  gateway_on_mqtt_connected();
}

static void serial_menu() {
  if (!Log.available()) return;
  String line = Log.readStringUntil('\n');
  line.trim();
  if (line.length() == 0) return;

  if (line == "help" || line == "?") {
    Log.println(F("Lenh: help | status | peers"));
  } else if (line == "status") {
    Log.print(F("mode="));
    Log.print(gateway_offline_mode() ? F("OFFLINE(ESP-NOW)") : F("ONLINE(MQTT)"));
    Log.print(F(" espnow_peers_online="));
    Log.print(gateway_online_peers());
    Log.print(F("/"));
    Log.print(PEER_COUNT);
    Log.print(F(" hanh_dong_cuoi="));
    Log.print(gateway_last_action());
    Log.print(F(" wifi="));
    Log.print(wifi_connected() ? 1 : 0);
    Log.print(F(" mqtt="));
    Log.println(mqtt_connected() ? 1 : 0);
  } else if (line == "peers") {
    Log.print(F("Bang PEERS ("));
    Log.print(PEER_COUNT);
    Log.println(F(" node) - chi tiet trong config.local.h"));
    for (int i = 0; i < PEER_COUNT; i++) {
      Log.print(F("  "));
      Log.print(PEERS[i].node_id);
      Log.print(F("  MAC "));
      for (int j = 0; j < 6; j++) {
        if (j) Log.print(':');
        if (PEERS[i].mac[j] < 0x10) Log.print('0');
        Log.print(PEERS[i].mac[j], HEX);
      }
      Log.println();
    }
  } else {
    Log.println(F("Lenh khong ro. Go: help"));
  }
}

void setup() {
  Log.begin(115200);
  delay(100);
  Log.println();
  Log.println(F("===== SMART CAMPUS MASTER GATEWAY v" FIRMWARE_VERSION " ====="));

  wifi_init();      // WiFi truoc: ESP-NOW lay kenh theo router (2 ben cung SSID)
  gateway_init();   // sau do moi init ESP-NOW + bang node

  mqtt_init();
  mqtt_set_handler(on_message);
  mqtt_set_on_connect(on_connected);
  // (gateway_init da goi sau wifi_init o tren)

  configTime(7 * 3600, 0, "pool.ntp.org", "time.google.com");

  Log.println(F("Khoi dong xong. Serial: help | status | peers"));
}

static unsigned long lastSerialStatus = 0;

static void serial_status_tick() {
  if (SERIAL_STATUS_MS == 0) return;
  unsigned long now = millis();
  if (now - lastSerialStatus < SERIAL_STATUS_MS) return;
  lastSerialStatus = now;
  Log.print(F("[SYS] up="));
  Log.print(now / 1000UL);
  Log.print(F("s mode="));
  Log.print(gateway_offline_mode() ? F("OFFLINE-ESPNOW") : F("ONLINE"));
  Log.print(F(" wifi="));
  Log.print(wifi_connected() ? 1 : 0);
  Log.print(F(" mqtt="));
  Log.print(mqtt_connected() ? 1 : 0);
  Log.print(F(" peers="));
  Log.print(gateway_online_peers());
  Log.print('/');  Log.print(PEER_COUNT);
  Log.print(F(" mac="));
  Log.print(WiFi.macAddress());
  Log.print(F(" heap="));
  Log.println(ESP.getFreeHeap());
}

void loop() {
  serial_status_tick();
  wifi_ensure();
  mqtt_ensure();
  mqtt_loop();

  gateway_update();

  serial_menu();

  delay(2);
}
