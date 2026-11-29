#ifndef CLASSROOM_LOGIC_H
#define CLASSROOM_LOGIC_H

#include <Arduino.h>

// Logic phong hoc: AUTO/MANUAL, canh bao, telemetry, xu ly lenh voice,
// phan hoi buzzer/LED/OLED.

void logic_init();
void logic_update();   // goi moi vong loop
void logic_on_mqtt_connected();
void logic_handle_message(const String& topic, const String& payload);

// Trang thai hien tai (cho OLED / debug)
String logic_scene();
String logic_device_mode();

#endif  // CLASSROOM_LOGIC_H
