#ifndef MASTER_CONFIG_H
#define MASTER_CONFIG_H

#include "espnow_protocol.h"   // cau truc EspnowPeer - phai TRUOC config.local.h
#if __has_include("config.local.h")
#include "config.local.h"
#endif

// =====================================================================
//  SMART CAMPUS - MASTER GATEWAY (firmware master_01, ESP32-S3 N16R8)
//  v1.0.0 - Kien truc lai (docs/KIEN_TRUC_KET_NOI.md muc 4 + 6):
//
//   ONLINE  (MQTT ok)  : gateway la node quan sat - heartbeat "master",
//                        backend moi la nguoi dieu phoi (nhu cu).
//   OFFLINE (mat MQTT) : gateway TU DIEU PHOI cac node qua ESP-NOW theo
//                        MAC - tu tuoi garden khi dat kho, doc state
//                        dinh ky, in canh bao ra Serial.
//
//  Che do offline hoat dong khi: WiFi/router CON SONG (ca mang chung 1
//  router => chung kenh WiFi) nhung mat Internet/broker. Neu router mat
//  luon thi node tu chay LOCAL_AUTO (firmware garden_01).
// =====================================================================

// ----------------------- Danh tinh -----------------------
// Luon publish voi node_id "master" - trung voi dong master ma backend
// da biet (SHARED_MASTER cua classroom cung publish dong nay: khi dung
// master_01 thi TAT SHARED_MASTER o classroom de tranh 2 ben ghi de nhau).
#define NODE_ID            "master"
#define NODE_NAME          "Smart Campus Master Gateway"
#define FIRMWARE_VERSION   "1.0.0"

// ----------------------- WiFi / MQTT -----------------------
// Neu khong define trong config.local.h thi lay gia tri mac dinh duoi day
// (giong firmware garden_01).
#ifndef WIFI_SSID
#define WIFI_SSID          "YOUR_WIFI_SSID"
#endif
#ifndef WIFI_PASSWORD
#define WIFI_PASSWORD      "YOUR_WIFI_PASSWORD"
#endif
#define WIFI_RETRY_MS      10000UL

#ifndef MQTT_HOST
#define MQTT_HOST          "o0057f6f.ala.us-east-1.emqxsl.com"
#endif
#ifndef MQTT_PORT
#define MQTT_PORT          8883
#endif
#ifndef MQTT_USER
#define MQTT_USER          ""
#endif
#ifndef MQTT_PASS
#define MQTT_PASS          ""
#endif
#ifndef MQTT_USE_TLS
#define MQTT_USE_TLS       1
#endif
#ifndef MQTT_ROOT_CA
#define MQTT_ROOT_CA       ""
#endif
#define MQTT_RETRY_MS      5000UL
#define MQTT_BUFFER_SIZE   1280
#define MQTT_KEEPALIVE_S   15

// Hop dong topic (docs/MQTT_TOPICS.md)
#define TOPIC_HEARTBEAT    "campus/system/status"     // gateway -> backend (retained, role master)
#define TOPIC_TELE_SUB     "campus/#"                  // quan sat toan bo telemetry cac node

// ----------------------- Bang node ESP-NOW (theo MAC) -----------------------
// Khai trong config.local.h, vi du:
//   #define PEER_COUNT 1
//   static const EspnowPeer PEERS[PEER_COUNT] = {
//     { "garden-01", {0x30,0xAE,0xA4,0x12,0x34,0x56} },
//   };
// MAC lay bang: nap firmware node, mo Serial 115200 -> [SYS] in "mac=..."
// (xem master_01.ino: heartbeat ke mac). Khai MAC sai = khong dieu khien duoc.
#ifndef PEER_COUNT
#define PEER_COUNT         0
#endif

// PEERS la MANG C++ (khong phai macro) nen KHONG the dung #ifndef PEERS.
// Anh xa theo PEER_COUNT: khai PEER_COUNT >= 1 + PEERS trong config.local.h
// thi khoi duoi day khong duoc bien dich.
#if PEER_COUNT == 0
#warning "master_01: chua khai PEERS trong config.local.h - che do offline se khong dieu khien duoc node nao"
static const EspnowPeer PEERS[1] = { { "chua-cau-hinh", {0,0,0,0,0,0} } };
#endif

// ----------------------- Chu ky lam viec -----------------------
#define HEARTBEAT_MS            6000UL   // heartbeat MQTT moi 6s (retained)
#define OFFLINE_AFTER_MS        30000UL  // mat MQTT >= 30s -> vao che do offline (ESP-NOW)
#define ESPNOW_POLL_MS          10000UL  // che do offline: GET_STATE moi node moi 10s
#define ESPNOW_SEND_TIMEOUT_MS  2000UL   // khong nhan loi hoi trong thoi gian nay -> node mat ngu

// ----------------------- Rules engine offline (garden) -----------------------
// Mirror cua auto-irrigation backend (rules.py): dat < nguong -> bat bom
// WATER_CUTOFF... ; dat >= nguong tat -> tat; nghi giua 2 lan tuoi.
#define GATEWAY_AUTO_IRRIGATION 1
#define GW_SOIL_THRESHOLD       30.0    // % dat toi thieu
#define GW_SOIL_STOP            60.0    // % dat du am -> tat bom
#define GW_WATER_MIN            25.0    // % muc nuoc toi thieu de bat bom
#define GW_PUMP_DURATION_S      60      // tuoi moi lan
#define GW_PUMP_COOLDOWN_MS     300000UL // nghi 5 phut sau moi lan tuoi
#define GW_FAN_TEMP_ON          32.0    // ep quat khi node khong tu chay duoc

// In trang thai ra Serial moi chu ky (0 = tat)
#define SERIAL_STATUS_MS        5000UL

#endif  // MASTER_CONFIG_H
