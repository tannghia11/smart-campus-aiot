#ifndef NODE_ESPNOW_LINK_H
#define NODE_ESPNOW_LINK_H

#include <Arduino.h>

// Kenh ESP-NOW du phong (master_01 <-> node) - chay song song MQTT.
// Node nhan GET_STATE / PUMP / FAN / PING / BUZZER / REBOOT tu gateway (theo MAC)
// va tra state ve MAC nguoi gui. Xem firmware/garden_01/espnow_link.h (ban goc).
void espnow_link_init();     // goi SAU khi WiFi da begin (mode STA)
void espnow_link_update();   // goi moi vong loop
bool espnow_link_ok();

// (chi parking_02) phat canh bao den gateway khi mat MQTT (broadcast)
void espnow_send_alert(uint8_t level, const char* code, const char* message);

#endif
