#include <WiFi.h>
#include <esp_wifi.h>
#include <esp_now.h>
#include "config.h"
#include "log_port.h"
#include "sensor_manager.h"
#include "pump_manager.h"
#include "fan_manager.h"
#include "buzzer.h"
#include "espnow_protocol.h"
#include "espnow_link.h"

// ===================== ESP-NOW link cho node garden =====================
// Nhan espnow_cmd_t tu master_01, thuc hien, tra espnow_state_t ve MAC
// nguoi gui. An toan: lenh PUMP van bi chan khi muc nuoc <= cutoff.

static bool linkOk = false;
static uint8_t lastSeqSeen = 0;   // bo qua goi gui lai trung seq
static uint32_t cmdCount = 0;

static float safeTemp(float t) { return isnan(t) ? -1000.0f : t; }

// ESP-NOW yeu cau phai dang ky peer (MAC nguoi nhan) truoc khi gui -> them roi gui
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

static bool sendState(const uint8_t* peerMac, uint8_t seq) {
  espnow_state_t st = {};
  GardenData s = sensors_get();
  st.magic = ESPNOW_MAGIC;
  st.ver = ESPNOW_VER;
  st.type = 0x81;
  st.seq = seq;
  st.pump = pump_is_on() ? 1 : 0;
  st.fan = fan_is_on() ? 1 : 0;
  st.flags = (s.dhtOk ? ESFLAG_DHT_OK : 0) | (s.irDetected ? ESFLAG_IR : 0);
  st.soil = s.soilMoisture;
  st.temp = safeTemp(s.temperature);
  st.hum = s.humidity >= 0 ? s.humidity : -1.0f;
  st.water = s.waterLevel;
  ensurePeer(peerMac);
  esp_now_send(peerMac, (const uint8_t*)&st, sizeof(st));
  return true;
}

static void onEspnowRecv(const esp_now_recv_info_t* info, const uint8_t* data, int len) {
  if (len != (int)sizeof(espnow_cmd_t) || data == nullptr) return;
  const espnow_cmd_t* cmd = (const espnow_cmd_t*)data;
  if (cmd->magic != ESPNOW_MAGIC || cmd->ver != ESPNOW_VER) return;
  if (cmd->seq == lastSeqSeen) return;   // goi trung
  lastSeqSeen = cmd->seq;

  const uint8_t* peer = info->src_addr;
  cmdCount++;

  Log.print(F("[ESPNOW] cmd="));
  Log.print(cmd->cmd);
  Log.print(F(" seq="));
  Log.print(cmd->seq);
  Log.print(F(" tu "));
  for (int i = 0; i < 6; i++) {
    if (i) Log.print(':');
    Log.print(peer[i], HEX);
  }

  switch (cmd->cmd) {
    case ECMD_PING:
    case ECMD_GET_STATE:
      sendState(peer, cmd->seq);
      Log.println(F(" -> tra state"));
      return;

    case ECMD_PUMP: {
      bool on = cmd->state != 0;
      if (on) {
        GardenData s = sensors_get();
        if (s.waterLevel >= 0 && s.waterLevel <= WATER_CUTOFF_PERCENT) {
          sendState(peer, cmd->seq);
          Log.println(F(" -> TU CHOI bom (het nuoc)"));
          return;
        }
        uint16_t dur = cmd->dur_s ? cmd->dur_s : PUMP_MAX_SECONDS;
        pump_on_for(dur);
        Log.print(F(" -> bat bom "));
        Log.print(dur);
        Log.println(F("s (espnow)"));
      } else {
        pump_off();
        Log.println(F(" -> tat bom (espnow)"));
      }
      sendState(peer, cmd->seq);
      return;
    }

    case ECMD_FAN: {
      bool on = cmd->state != 0;
      if (on) {
        uint16_t dur = cmd->dur_s ? cmd->dur_s : FAN_MANUAL_DEFAULT_S;
        fan_on_for(dur);
        Log.print(F(" -> bat quat "));
        Log.print(dur);
        Log.println(F("s (espnow)"));
      } else {
        fan_off();
        Log.println(F(" -> tat quat (espnow)"));
      }
      sendState(peer, cmd->seq);
      return;
    }

    case ECMD_BUZZER: {
      // master coi bao dong tu xa (vd. mirror kich hoat tu board khac)
      if (cmd->state) buzzer_double(120);
      sendState(peer, cmd->seq);
      Log.println(F(" -> buzzer (espnow)"));
      return;
    }

    case ECMD_REBOOT:
      Log.println(F(" -> reboot (espnow)"));
      delay(200);
      ESP.restart();
      return;

    default:
      Log.println(F(" -> lenh khong biet"));
      return;
  }
}

void espnow_link_init() {
  // ESP-NOW chay song song WiFi STA: khi node da ket noi router, kenh = kenh
  // router => master (cung SSID) cung o do, guong tu thoa man.
  if (esp_now_init() != ESP_OK) {
    Log.println(F("[ESPNOW] init THAT BAI - bo qua kenh ESP-NOW"));
    return;
  }
  esp_now_register_recv_cb(onEspnowRecv);
  linkOk = true;
  Log.println(F("[ESPNOW] San sang nhan lenh tu master"));
}

void espnow_link_update() {
  // Hien tai callback da xu ly ngay (goi nho, nhanh). Cho de sau mo rong
  // (hang doi FreeRTOS) neu can xu ly nang hon.
}

bool espnow_link_ok() {
  return linkOk;
}
