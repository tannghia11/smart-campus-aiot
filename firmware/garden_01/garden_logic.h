#ifndef GARDEN_LOGIC_H
#define GARDEN_LOGIC_H

#include <Arduino.h>

// Logic chinh: dang ky, heartbeat, telemetry, xu ly lenh, an toan bom
void logic_init();
void logic_on_mqtt_connected();
void logic_handle_message(const String& topic, const String& payload);
void logic_update();

#endif  // GARDEN_LOGIC_H
