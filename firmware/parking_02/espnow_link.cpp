#include <WiFi.h>
#include <esp_now.h>
#include "config.h"
#include "espnow_protocol.h"
#include "espnow_link.h"

// ---- parking-02 (canh bao chay/khi): tra state + nhan BUZZER/REBOOT; phat alert broadcast
extern float g_temp;
extern float g_hum;
extern int   g_gasValue;
extern bool  g_alarm;
extern void  espnow_beep_local(int ms);

static bool linkOk = false;
static uint8_t lastSeq = 0;

static void ensurePeer(const uint8_t* mac) {
  if (!esp_now_is_peer_exist(mac)) {
    esp_now_peer_info_t peer = {};
    memcpy(peer.peer_addr, mac, 6);
    peer.channel = 0;
    peer.ifidx = WIFI_IF_STA;
    peer.encrypt = false;
    esp_now_add_peer(&peer);
  }
}

static void sendState(const uint8_t* peerMac, uint8_t seq) {
  espnow_state_t st = {};
  st.magic = ESPNOW_MAGIC; st.ver = ESPNOW_VER; st.type = ESPNOW_TYPE_STATE;
  st.seq = seq;
  st.pump = 0;
  st.fan = g_alarm ? 1 : 0;
  st.flags = (g_alarm ? ESFLAG_ALERT : 0) | (isnan(g_temp) ? 0 : ESFLAG_DHT_OK);
  st.soil = (float)g_gasValue;
  st.temp = isnan(g_temp) ? -1000.0f : g_temp;
  st.hum = isnan(g_hum) ? -1.0f : g_hum;
  st.water = 0.0f;
  ensurePeer(peerMac);
  esp_now_send(peerMac, (const uint8_t*)&st, sizeof(st));
}

static void onRecv(const esp_now_recv_info_t* info, const uint8_t* data, int len) {
  if (len != (int)sizeof(espnow_cmd_t) || data == nullptr) return;
  const espnow_cmd_t* cmd = (const espnow_cmd_t*)data;
  if (cmd->magic != ESPNOW_MAGIC || cmd->ver != ESPNOW_VER) return;
  if (cmd->seq == lastSeq) return;
  lastSeq = cmd->seq;
  switch (cmd->cmd) {
    case ECMD_PING:
    case ECMD_GET_STATE:
      sendState(info->src_addr, cmd->seq);
      return;
    case ECMD_BUZZER:
      if (cmd->state) espnow_beep_local(150);
      sendState(info->src_addr, cmd->seq);
      return;
    case ECMD_REBOOT:
      delay(150); ESP.restart(); return;
    default:
      return;
  }
}

void espnow_link_init() {
  if (esp_now_init() != ESP_OK) return;
  esp_now_register_recv_cb(onRecv);
  // peer broadcast de phat alert khi mat MQTT
  static const uint8_t bc[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
  ensurePeer(bc);
  linkOk = true;
  Serial.println("[ESPNOW] San sang (parking-02)");
}

void espnow_link_update() {}
bool espnow_link_ok() { return linkOk; }

void espnow_send_alert(uint8_t level, const char* code, const char* message) {
  if (!linkOk) return;
  static const uint8_t bc[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
  static uint16_t seq = 0;
  espnow_alert_t a = {};
  a.magic = ESPNOW_MAGIC; a.ver = ESPNOW_VER; a.type = ESPNOW_TYPE_ALERT;
  a.level = level; a.seq = ++seq;
  strncpy(a.code, code, sizeof(a.code) - 1);
  strncpy(a.message, message, sizeof(a.message) - 1);
  esp_now_send(bc, (const uint8_t*)&a, sizeof(a));
}
