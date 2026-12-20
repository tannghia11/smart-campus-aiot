#ifndef GARDENESPNOW_PROTOCOL_H
#define GARDENESPNOW_PROTOCOL_H

#include <Arduino.h>

// =====================================================================
//  GIAO THUC ESP-NOW CHUNG (master_01 <-> cac node)
//  Van ban day du: docs/MQTT_TOPICS.md muc 8 (ESP-NOW fallback).
//
//  - Goi nhi phan pack(1), toi da 64 byte (gioi han ESP-NOW la 250).
//  - Master -> node : espnow_cmd_t   (GET_STATE / PUMP / FAN / PING)
//  - Node -> Master : espnow_state_t (tra loi GET_STATE / xac nhan lenh)
//  - Dinh danh bang MAC (khong co topic, khong retain): master giu bang
//    MAC trong config.local.h; node TRA LOI ve MAC nguoi gui (khong can
//    cau hinh MAC master trong node).
//  - Truong hop hoat dong: WiFi/router CON SONG, mat Internet/MQTT
//    (broker chet, wan cut). Ca 2 ben dang ket cung 1 router => cung
//    kenh WiFi => ESP-NOW van chay. Neu router mat luon, node tu chay
//    LOCAL_AUTO (LOCAL_AUTO_ENABLED) nhu cu.
// =====================================================================

#define ESPNOW_MAGIC      0xC5
#define ESPNOW_VER        1

// cmd trong espnow_cmd_t
#define ECMD_PING      0x01   // kiem tra node song -> node tra state
#define ECMD_GET_STATE 0x02   // doc cam bien + trang thai pump/fan
#define ECMD_PUMP      0x03   // arg.state on/off, dur_s hen gio tu tat
#define ECMD_FAN       0x04   // arg.state on/off, dur_s hen gio tu tat
#define ECMD_REBOOT    0x05   // node khoi dong lai

// flags trong espnow_state_t
#define ESFLAG_DHT_OK   0x01
#define ESFLAG_IR       0x02

typedef struct __attribute__((packed)) {
  uint8_t magic;        // ESPNOW_MAGIC
  uint8_t ver;          // ESPNOW_VER
  uint8_t cmd;          // ECMD_*
  uint8_t seq;          // tang dan, de log
  uint8_t state;        // 0 = off, 1 = on (PUMP/FAN)
  uint8_t reserved;
  uint16_t dur_s;       // hen gio tu tat (PUMP/FAN), 0 = mac dinh
  uint32_t salt;        // nhieu voi, tranh goi rac
} espnow_cmd_t;         // 12 byte

typedef struct __attribute__((packed)) {
  uint8_t magic;        // ESPNOW_MAGIC
  uint8_t ver;          // ESPNOW_VER
  uint8_t type;         // 0x81 = state reply
  uint8_t seq;          // seq cua lenh duoc tra loi
  uint8_t pump;         // 0/1
  uint8_t fan;          // 0/1
  uint8_t flags;        // ESFLAG_*
  uint8_t reserved;
  float soil;           // % do am dat (-1 = khong co)
  float temp;           // do C (NAN -> -1000)
  float hum;            // % (-1 = khong co)
  float water;          // % muc nuoc (-1 = khong co)
  uint32_t salt;        // sao chep salt cua lenh
} espnow_state_t;       // 28 byte

static_assert(sizeof(espnow_cmd_t) == 12, "espnow_cmd_t phai la 12 byte");
static_assert(sizeof(espnow_state_t) == 28, "espnow_state_t phai la 28 byte");

// Doi ten node (cho log/serial) - master su dung
struct EspnowPeer {
  const char* node_id;
  uint8_t mac[6];
};

// Ham dung chung: nap MAC tu chuoi "AA:BB:CC:DD:EE:FF" vao mang 6 byte
inline bool espnowParseMac(const char* text, uint8_t out[6]) {
  int vals[6];
  if (sscanf(text, "%x:%x:%x:%x:%x:%x",
             &vals[0], &vals[1], &vals[2], &vals[3], &vals[4], &vals[5]) != 6) {
    return false;
  }
  for (int i = 0; i < 6; i++) out[i] = (uint8_t)vals[i];
  return true;
}

#endif  // GARDENESPNOW_PROTOCOL_H
