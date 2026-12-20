#ifndef GATEWAY_LOGIC_H
#define GATEWAY_LOGIC_H

#include <Arduino.h>

// Nhiet doi dieu phoi cua master_01.
// ONLINE : heartbeat + quan sat telemetry (backend quyet dinh nhu cu).
// OFFLINE: ESP-NOW poll state cac node + rules engine tu tuoi garden.

void gateway_init();
void gateway_on_mqtt_connected();
void gateway_update();

bool gateway_offline_mode();
int  gateway_online_peers();          // so node tra loi ESP-NOW gan nhat
const char* gateway_last_action();    // hanh dong offline gan nhat (log web/serial)

#endif  // GATEWAY_LOGIC_H
