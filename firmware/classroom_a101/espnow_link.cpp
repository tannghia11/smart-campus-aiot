#include <WiFi.h>
#include <esp_now.h>
#include "config.h"
#include "sensor_manager.h"
#include "relay_manager.h"
#include "espnow_protocol.h"
#include "espnow_link.h"

// ---- classroom_a101: master doc duoc trang thai phong + bat/tat den/quat + reboot khi offline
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
  SensorData s = sensors_get();
  espnow_state_t st = {};
  st.magic = ESPNOW_MAGIC; st.ver = ESPNOW_VER; st.type = ESPNOW_TYPE_STATE;
  st.seq = seq;
  st.pump = relay_light_on() ? 1 : 0;           // pump = den
  st.fan = relay_fan_on() ? 1 : 0;              // fan  = quat
  st.flags = (s.flame ? ESFLAG_ALERT : 0) | ((s.motion || s.personNear) ? ESFLAG_IR : 0);
  st.soil = (float)s.airIndex;                  // chi so khong khi
  st.temp = -1000; st.hum = (float)s.distanceCm; st.water = 0;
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
    case ECMD_PUMP:      // den
      relay_set_light(cmd->state != 0);
      sendState(info->src_addr, cmd->seq); return;
    case ECMD_FAN:       // quat
      relay_set_fan(cmd->state != 0);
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
  Serial.println(F("[ESPNOW] San sang (classroom_a101)"));
}
void espnow_link_update() {}
bool espnow_link_ok() { return linkOk; }
void espnow_send_alert(uint8_t, const char*, const char*) {}
