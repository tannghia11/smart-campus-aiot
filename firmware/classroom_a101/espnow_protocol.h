#ifndef GARDENESPNOW_PROTOCOL_H
#define GARDENESPNOW_PROTOCOL_H

#include <Arduino.h>

// =====================================================================
//  GIAO THUC ESP-NOW CHUNG (master_01 <-> cac node) — v2
//  Van ban day du: docs/MQTT_TOPICS.md muc 11 + PROMPT_DONG_BO_OFFLINE_6_BOARD.md
//
//  - Master -> node : espnow_cmd_t   (GET_STATE / PUMP / FAN / PING / BUZZER / REBOOT)
//  - Node -> Master : espnow_state_t (type 0x81, tra loi GET_STATE / xac nhan lenh)
//  - Node -> gateway (broadcast khi mat MQTT): espnow_alert_t (type 0x82)
//  - Dinh danh bang MAC; node tra loi ve MAC nguoi gui (KHONG can biet MAC master).
//  - Ca 2 ben cung 1 router => cung kenh WiFi => chay khi mat Internet (router song).
// =====================================================================

#define ESPNOW_MAGIC      0xC5
#define ESPNOW_VER        2

// cmd trong espnow_cmd_t
#define ECMD_PING      0x01   // kiem tra node song -> node tra state
#define ECMD_GET_STATE 0x02   // doc cam bien + trang thai
#define ECMD_PUMP      0x03   // state on/off: garden = bom nuoc; parking = barie; pool = cua ho
#define ECMD_FAN       0x04   // state on/off: garden = quat; pool = voi sen; classroom = quat
#define ECMD_REBOOT    0x05   // node khoi dong lai
#define ECMD_BUZZER    0x06   // kich hoat coi/LED canh bao tai cho (vd. mirror bao chay tu parking-02)

// type trong header 3 byte dau
#define ESPNOW_TYPE_STATE 0x81
#define ESPNOW_TYPE_ALERT 0x82

// flags trong espnow_state_t
#define ESFLAG_ALERT    0x01   // dang co canh bao tai cho (lua/khi...)
#define ESFLAG_IR       0x02   // co nguoi / vat can
#define ESFLAG_DHT_OK   0x04
#define ESFLAG_ONLINE   0x08   // node dang co MQTT (chi mang tinh tham khao)

typedef struct __attribute__((packed)) {
  uint8_t magic;        // ESPNOW_MAGIC
  uint8_t ver;          // ESPNOW_VER
  uint8_t cmd;          // ECMD_*
  uint8_t seq;          // tang dan, de log / chong trung
  uint8_t state;        // 0 = off, 1 = on (PUMP/FAN/BUZZER)
  uint8_t reserved;
  uint16_t dur_s;       // hen gio tu tat (0 = mac dinh)
  uint32_t salt;        // nhieu voi, tranh goi rac
} espnow_cmd_t;         // 12 byte

typedef struct __attribute__((packed)) {
  uint8_t magic;        // ESPNOW_MAGIC
  uint8_t ver;          // ESPNOW_VER
  uint8_t type;         // ESPNOW_TYPE_STATE (0x81)
  uint8_t seq;          // seq cua lenh duoc tra loi
  uint8_t pump;         // 0/1  (garden: bom | parking: bai day | pool: voi sen | classroom: den)
  uint8_t fan;          // 0/1  (garden: quat | pool: bom PWM | classroom: quat)
  uint8_t flags;        // ESFLAG_*
  uint8_t reserved;
  float soil;           // % do am dat (garden) | pool: muc nuoc (cm) | parking-02: gia tri khi gas | classroom: chi so khong khi
  float temp;           // do C (NAN -> -1000)
  float hum;            // % (-1 = khong co)
  float water;          // % muc nuoc (garden) | parking-01: so xe trong bai
  uint32_t salt;        // sao chep salt cua lenh
} espnow_state_t;       // 28 byte

typedef struct __attribute__((packed)) {
  uint8_t magic;        // ESPNOW_MAGIC
  uint8_t ver;          // ESPNOW_VER
  uint8_t type;         // ESPNOW_TYPE_ALERT (0x82)
  uint8_t level;        // 0 = critical, 1 = warning, 2 = info
  uint16_t seq;
  char code[16];        // vd. "PARKING_FLAME", "PARKING_GAS_LEAK", "PARKING_SAFE"
  char message[64];     // tieng Viet co dau (UTF-8)
} espnow_alert_t;       // 88 byte

static_assert(sizeof(espnow_cmd_t) == 12, "espnow_cmd_t phai la 12 byte");
static_assert(sizeof(espnow_state_t) == 28, "espnow_state_t phai la 28 byte");
static_assert(sizeof(espnow_alert_t) == 86, "espnow_alert_t phai la 86 byte");

// Doi ten node (cho log/serial) - master su dung
struct EspnowPeer {
  const char* node_id;
  uint8_t mac[6];
};

#endif  // GARDENESPNOW_PROTOCOL_H
