/*
 * =====================================================================
 *  SMART CAMPUS AIoT - SMART CLASSROOM A101 (Node ESP32)
 *  Firmware 2.2.0
 *
 *  Chuc nang:
 *   - Cam bien: MQ135, PIR, HC-SR04, flame
 *   - Relay 4 kenh (den + quat) + servo MG996R (cua) + 2 nut nhan tai cho
 *   - OLED SSD1306: trang thai phong + popup lenh giong noi
 *   - MQTT: telemetry 5s, heartbeat 6s, ACK lenh voice
 *   - Nhan noi dung OLED (status/mon/GV/si so/nhiet do/do am) tu Master
 *
 *  Vong lam giọng noi (voice loop):
 *   PC voice_assistant --campus/control/classroom_a101--> node nay
 *   node xu ly -> ACK --campus/classroom/a101/ack--> PC + Master
 *   PC doc ACK -> phat loa phan hoi ket qua.
 *
 *  Serial menu (115200):
 *   help    : danh sach lenh
 *
 *  Thu vien can (Arduino IDE Library Manager):
 *   Adafruit GFX, Adafruit SSD1306,
 *   PubSubClient, ArduinoJson (v6 hoac v7).
 *
 *  So do day: xem docs/DAU_DAY.md
 *  Hop dong topic: xem docs/MQTT_TOPICS.md muc 6, 7
 * =====================================================================
 */

#include <time.h>
#include "config.h"
#include "wifi_manager.h"
#include "mqtt_manager.h"
#include "oled_manager.h"
#include "sensor_manager.h"
#include "relay_manager.h"
#include "door_manager.h"
#include "classroom_logic.h"
#include "espnow_link.h"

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
    Serial.println(F("Lenh: help (xem trang thai tren OLED)"));
  } else {
    Serial.println(F("Lenh khong ro. Go: help"));
  }
}

void setup() {
  Serial.begin(115200);
  delay(100);
  Serial.println();
  Serial.println(F("===== SMART CLASSROOM A101 v" FIRMWARE_VERSION " ====="));

  relays_init();     // tat het relay truoc khi lam gi khac (an toan)
  door_init();
  sensors_init();
  oled_init();
  wifi_init();

  mqtt_init();
  mqtt_set_handler(on_message);
  mqtt_set_on_connect(on_connected);
  espnow_link_init();   // kênh dự phòng ESP-NOW (master đọc state + bật/tắt đèn/quạt khi mất mạng)

  logic_init();

  configTime(7 * 3600, 0, "pool.ntp.org", "time.google.com");

  Serial.println(F("Khoi dong xong. Serial: help"));
}

void loop() {
  wifi_ensure();
  mqtt_ensure();
  mqtt_loop();
  espnow_link_update();

  sensors_update();
  buttons_update();
  logic_update();
  oled_update();

  serial_menu();

  delay(2);
}
