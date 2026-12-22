#include <WiFi.h>
#include <esp_now.h>
#include "config.h"
#include "espnow_protocol.h"
#include "espnow_link.h"

// ---- pool-01 (ho boi PID): tra state + nhan lenh cua ho / voi sen / reboot
extern float lastWaterLevel;
extern int   currentMotor1;
extern int   lastPwmOut;
extern bool  manualModePublic();
extern void  espnow_apply_gate(bool open);     // cua ho (servo) + MANUAL
extern void  espnow_apply_sprayer(bool on);    // voi sen (relay) + MANUAL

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
  st.pump = currentMotor1 ? 1 : 0;              // pump = voi sen
  st.fan = (lastPwmOut > 0) ? 1 : 0;            // fan  = bom PWM 12V dang chay
  st.flags = manualModePublic() ? ESFLAG_ALERT : 0;
  st.soil = lastWaterLevel;                     // muc nuoc binh (cm)
  st.temp = -1000; st.hum = -1; st.water = lastWaterLevel;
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
      sendState(info->src_addr, cmd->seq); return;
    case ECMD_PUMP:      // cua ho: on = mo, off = dong
      espnow_apply_gate(cmd->state != 0);
      sendState(info->src_addr, cmd->seq); return;
    case ECMD_FAN:       // voi sen: on = bat, off = tat
      espnow_apply_sprayer(cmd->state != 0);
      sendState(info->src_addr, cmd->seq); return;
    case ECMD_REBOOT:
      delay(150); ESP.restart(); return;
    default: return;
  }
}

void espnow_link_init() {
  if (esp_now_init() != ESP_OK) return;
  esp_now_register_recv_cb(onRecv);
  linkOk = true;
  Serial.println("[ESPNOW] San sang (pool-01)");
}
void espnow_link_update() {}
bool espnow_link_ok() { return linkOk; }
void espnow_send_alert(uint8_t, const char*, const char*) {}
