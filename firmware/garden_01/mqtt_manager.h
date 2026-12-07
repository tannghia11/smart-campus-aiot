#ifndef GARDEN_MQTT_H
#define GARDEN_MQTT_H

#include <Arduino.h>

// Quan ly ket noi MQTT va gui message.
// Message den duoc chuyen tiep cho handler do logic dang ky.

void mqtt_init();
void mqtt_ensure();
void mqtt_loop();
bool mqtt_connected();
bool mqtt_publish(const char* topic, const String& payload, bool retain = false);

void mqtt_set_handler(void (*handler)(const String& topic, const String& payload));
void mqtt_set_on_connect(void (*on_connect)());

#endif  // GARDEN_MQTT_H
