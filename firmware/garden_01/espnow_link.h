#ifndef GARDEN_ESPNOW_LINK_H
#define GARDEN_ESPNOW_LINK_H

#include <Arduino.h>

// Kenh ESP-NOW duoc cap nhat tu master_01 (docs/MQTT_TOPICS.md muc 8).
// Node lắng nghe goi lenh tu master (GET_STATE/PUMP/FAN/PING) va tra loi
// ve MAC nguoi gui. Bat ke MQTT co online hay khong - ESP-NOW song song
// MQTT, khong anh huong luong thong thuong.

void espnow_link_init();   // goi sau wifi_init() (can WiFi da mode STA)
void espnow_link_update(); // goi moi vong loop (xu ly lenh den tu hang doi)
bool espnow_link_ok();

#endif  // GARDEN_ESPNOW_LINK_H
