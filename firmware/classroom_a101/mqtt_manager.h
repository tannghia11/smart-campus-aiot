#ifndef CLASSROOM_MQTT_H
#define CLASSROOM_MQTT_H

#include <Arduino.h>

// Quan ly ket noi MQTT va day message (QoS 1 cho lenh).
// Message den duoc chuyen tiep cho handler do logic dang ky.

void mqtt_init();
void mqtt_ensure();     // ket noi lai khi mat + dang ky lai subscription
void mqtt_loop();
bool mqtt_connected();
bool mqtt_publish(const char* topic, const String& payload, bool retain = false);

// Hook: xu ly message den (topic + payload dang String)
void mqtt_set_handler(void (*handler)(const String& topic, const String& payload));
// Hook: goi mot lan sau khi (re)connect thanh cong
void mqtt_set_on_connect(void (*on_connect)());

#endif  // CLASSROOM_MQTT_H
