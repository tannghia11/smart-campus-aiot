#ifndef CLASSROOM_GATEWAY_MASTER_H
#define CLASSROOM_GATEWAY_MASTER_H

#include <Arduino.h>

// Gateway master GOP VAO board classroom (xem firmware/classroom_a101/README.md).
// ONLINE : heartbeat "master" + quan sat (backend quyet dinh dieu khien).
// OFFLINE (mat MQTT >= 30s): dieu phoi cac peer trong PEERS qua ESP-NOW.
void gw_master_init();      // goi SAU wifi_init() + mqtt_init()
void gw_master_update();    // goi moi vong loop
void gw_master_on_mqtt_connected();  // goi trong callback on_connected cua mqtt
bool gw_master_offline_mode();
int  gw_master_online_peers();
const char* gw_master_last_action();

#endif
