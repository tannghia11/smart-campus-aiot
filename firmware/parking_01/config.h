#ifndef CAMPUS_NODE_CONFIG_H
#define CAMPUS_NODE_CONFIG_H

// Config chung - doc config.local.h (khong commit) de lay WiFi/MQTT that.
#if __has_include("config.local.h")
#include "config.local.h"
#endif

#define FIRMWARE_VERSION   "2.2.0"

#ifndef WIFI_SSID
#define WIFI_SSID          "YOUR_WIFI_SSID"
#endif
#ifndef WIFI_PASSWORD
#define WIFI_PASSWORD      "YOUR_WIFI_PASSWORD"
#endif
#ifndef MQTT_HOST
#define MQTT_HOST          "o0057f6f.ala.us-east-1.emqxsl.com"
#endif
#ifndef MQTT_PORT
#define MQTT_PORT          8883
#endif
#ifndef MQTT_USE_TLS
#define MQTT_USE_TLS       1
#endif
#ifndef MQTT_USER
#define MQTT_USER          ""
#endif
#ifndef MQTT_PASS
#define MQTT_PASS          ""
#endif
#define MQTT_RETRY_MS      5000UL
#define HEARTBEAT_MS       10000UL

#endif  // CAMPUS_NODE_CONFIG_H
