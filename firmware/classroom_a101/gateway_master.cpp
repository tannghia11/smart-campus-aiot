// =====================================================================
//  GATEWAY MASTER GOP VAO BOARD CLASSROOM (1 ESP vua node phong hoc vua gateway)
//  - Port tu firmware/master_01/gateway_logic.cpp (giu nguyen logic ESP-NOW,
//    alert broadcast, mirror coi chay, rules tuoi garden, flush alert khi co mang).
//  - ONLINE : heartbeat "master" len campus/system/status + quan sat
//  - OFFLINE: mat MQTT >= 30s -> dieu phoi cac peer trong PEERS qua ESP-NOW
// =====================================================================
#include <WiFi.h>
#include <esp_wifi.h>
#include <esp_now.h>
#include <esp_system.h>
#include <ArduinoJson.h>
#include <time.h>
#include "config.h"
#include "gateway_master.h"
#include "mqtt_manager.h"
#include "wifi_manager.h"

#define NODE_NAME_GW "Smart Campus Master Gateway"
#define NODE_ID_GW   MASTER_NODE_ID   // "master"

// ===================== Gateway: quan sat MQTT + dieu phoi ESP-NOW =====================
//
// ONLINE  : backend (Render) la master that - gateway chi heartbeat "master"
//           + nghe telemetry de biet node nao con song (khong canh thi).
// OFFLINE : mat MQTT >= OFFLINE_AFTER_MS -> gateway tu dieu phoi:
//           moi ESPNOW_POLL_MS gui GET_STATE den tung node trong PEERS,
//           luu state, chay rules tuoi garden (mirror auto-irrigation).

struct NodeState {
  bool alive;                // tra loi ESP-NOW trong chu ky gan nhat
  unsigned long lastSeen;    // millis lan tra loi cuoi
  float soil, temp, hum, water;
  bool pump, fan;
};

static NodeState nodes[PEER_COUNT];
static uint8_t seqNext = 1;
static bool offlineMode = false;
static unsigned long mqttLostAt = 0;
static unsigned long lastHeartbeat = 0;
static unsigned long lastPoll = 0;
static unsigned long lastIrrigation = 0;
static int onlinePeers = 0;
static char lastAction[48] = "boot";

// ===================== Hang doi alert nhan qua ESP-NOW (gui bu khi MQTT tro lai) =====================
struct PendingAlert {
  int peerIdx;        // -1 = khong ro node
  uint8_t level;      // 0 critical, 1 warning, 2 info
  char code[16];
  char message[64];
};
static PendingAlert pendAlerts[10];
static uint8_t pendAlertN = 0;

static bool sendCmd(const EspnowPeer& p, uint8_t cmd, uint8_t state, uint16_t dur);

static const char* levelText(uint8_t lv) {
  return lv == 0 ? "critical" : (lv == 1 ? "warning" : "info");
}

static int peerIndexByMac(const uint8_t* mac) {
  for (int i = 0; i < PEER_COUNT; i++) {
    if (memcmp(mac, PEERS[i].mac, 6) == 0) return i;
  }
  return -1;
}

static int peerIndexById(const char* nodeId) {
  for (int i = 0; i < PEER_COUNT; i++) {
    if (strcmp(PEERS[i].node_id, nodeId) == 0) return i;
  }
  return -1;
}

// ===================== ESP-NOW =====================
static volatile bool replyReady = false;

static espnow_state_t lastReply;

static void onEspnowRecv(const esp_now_recv_info_t* info, const uint8_t* data, int len) {
  if (data == nullptr) return;

  // --- Goi canh bao tu node (type 0x82, vd. parking-02 bao chay/khi khi mat MQTT) ---
  if (len == (int)sizeof(espnow_alert_t)) {
    const espnow_alert_t* al = (const espnow_alert_t*)data;
    if (al->magic != ESPNOW_MAGIC || al->ver != ESPNOW_VER || al->type != ESPNOW_TYPE_ALERT) return;
    int idx = peerIndexByMac(info->src_addr);
    const char* who = idx >= 0 ? PEERS[idx].node_id : "?";
    Serial.print("[GW-OFFLINE] ALERT ");
    Serial.print(who);
    Serial.print(" [");
    Serial.print(al->code);
    Serial.print("]: ");
    Serial.println(al->message);
    if (pendAlertN < 10) {
      pendAlerts[pendAlertN].peerIdx = idx;
      pendAlerts[pendAlertN].level = al->level;
      strncpy(pendAlerts[pendAlertN].code, al->code, sizeof(pendAlerts[pendAlertN].code) - 1);
      strncpy(pendAlerts[pendAlertN].message, al->message, sizeof(pendAlerts[pendAlertN].message) - 1);
      pendAlertN++;
    }
    // Mirror bao dong: kich hoat coi/LED tai parking-01 neu co trong bang PEERS
    int p1 = peerIndexById("parking-01");
    if (p1 >= 0 && strstr(al->code, "FLAME") != nullptr) {
      sendCmd(PEERS[p1], ECMD_BUZZER, 1, 2);
    }
    return;
  }

  // --- Goi trang thai tra loi GET_STATE / lenh (type 0x81) ---
  if (len != (int)sizeof(espnow_state_t)) return;
  const espnow_state_t* st = (const espnow_state_t*)data;
  if (st->magic != ESPNOW_MAGIC || st->ver != ESPNOW_VER || st->type != ESPNOW_TYPE_STATE) return;

  // Tim node theo MAC nguoi gui
  for (int i = 0; i < PEER_COUNT; i++) {
    if (memcmp(info->src_addr, PEERS[i].mac, 6) != 0) continue;
    nodes[i].alive = true;
    nodes[i].lastSeen = millis();
    nodes[i].soil = st->soil;
    nodes[i].temp = st->temp;
    nodes[i].hum = st->hum;
    nodes[i].water = st->water;
    nodes[i].pump = st->pump != 0;
    nodes[i].fan = st->fan != 0;
    lastReply = *st;
    replyReady = true;   // xu ly trong loop, khong trong callback
    return;
  }
}

static void espnow_init() {
  if (esp_now_init() != ESP_OK) {
    Serial.println("[ESPNOW] init THAT BAI");
    return;
  }
  esp_now_register_recv_cb(onEspnowRecv);

  // Them peer broadcast de gui duoc ca broadcast lẫn unicast (node tra loi
  // ve MAC nguoi gui nen khong can khai MAC node o phia node).
  static const uint8_t broadcastMac[6] = {0xFF,0xFF,0xFF,0xFF,0xFF,0xFF};
  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, broadcastMac, 6);
  peer.channel = 0;
  peer.ifidx = WIFI_IF_STA;
  peer.encrypt = false;
  esp_now_add_peer(&peer);

  Serial.println("[ESPNOW] San sang (danh sach PEERS xem config.local.h)");
}

static bool sendCmd(const EspnowPeer& p, uint8_t cmd, uint8_t state, uint16_t dur) {
  espnow_cmd_t c = {};
  c.magic = ESPNOW_MAGIC;
  c.ver = ESPNOW_VER;
  c.cmd = cmd;
  c.seq = seqNext++;
  c.state = state;
  c.dur_s = dur;
  c.salt = (uint32_t)esp_random();

  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, p.mac, 6);
  peer.channel = 0;
  peer.ifidx = WIFI_IF_STA;
  peer.encrypt = false;
  if (esp_now_add_peer(&peer) != ESP_OK && esp_now_mod_peer(&peer) != ESP_OK) {
    return false;
  }
  bool ok = esp_now_send(p.mac, (const uint8_t*)&c, sizeof(c)) == ESP_OK;
  esp_now_del_peer(p.mac);   // giu ban peer it, chi them luc gui
  return ok;
}

static void noteAction(const char* text) {
  strncpy(lastAction, text, sizeof(lastAction) - 1);
  lastAction[sizeof(lastAction) - 1] = '\0';
}

// ===================== Rules engine offline (garden) =====================
static void offline_rules() {
#if GATEWAY_AUTO_IRRIGATION
  unsigned long now = millis();

  for (int i = 0; i < PEER_COUNT; i++) {
    NodeState& n = nodes[i];
    if (!n.alive) continue;
    // Chi ap dung rules tuoi cho node vuon (cac node parking/pool/classroom chi doc state)
    if (strncmp(PEERS[i].node_id, "garden", 6) != 0) continue;
    if (n.soil < 0 || n.water < 0) continue;   // node chua co du lieu

    // Het nuoc -> khong tuoi, in canh bao
    if (n.water <= GW_WATER_MIN) {
      if (n.pump) {
        sendCmd(PEERS[i], ECMD_PUMP, 0, 0);
        Serial.print("[GW-OFFLINE] ");
        Serial.print(PEERS[i].node_id);
        Serial.println(": muc nuoc thap -> TAT bom khan cap");
        noteAction("off bom: het nuoc");
      }
      continue;
    }

    // Dat kho -> tuoi (co cooldown)
    if (!n.pump && n.soil < GW_SOIL_THRESHOLD &&
        (lastIrrigation == 0 || now - lastIrrigation >= GW_PUMP_COOLDOWN_MS)) {
      sendCmd(PEERS[i], ECMD_PUMP, 1, GW_PUMP_DURATION_S);
      lastIrrigation = now;
      Serial.print("[GW-OFFLINE] ");
      Serial.print(PEERS[i].node_id);
      Serial.print(": dat ");
      Serial.print(n.soil, 1);
      Serial.print("% < ");
      Serial.print(GW_SOIL_THRESHOLD, 1);
      Serial.print("% -> BAT bom ");
      Serial.print(GW_PUMP_DURATION_S);
      Serial.println("s (ESP-NOW)");
      noteAction("bat bom tu tuoi");
    } else if (n.pump && n.soil >= GW_SOIL_STOP) {
      sendCmd(PEERS[i], ECMD_PUMP, 0, 0);
      Serial.print("[GW-OFFLINE] ");
      Serial.print(PEERS[i].node_id);
      Serial.println(": dat da am -> TAT bom");
      noteAction("tat bom: du am");
    }
  }
#endif
}

// ===================== Poll + heartbeat =====================
static void poll_nodes() {
  unsigned long now = millis();
  if (now - lastPoll < ESPNOW_POLL_MS) return;
  lastPoll = now;

  int alive = 0;
  for (int i = 0; i < PEER_COUNT; i++) {
    if (nodes[i].lastSeen != 0 && now - nodes[i].lastSeen > ESPNOW_SEND_TIMEOUT_MS + ESPNOW_POLL_MS) {
      if (nodes[i].alive) {
        Serial.print("[GW-OFFLINE] Mat phan hoi tu ");
        Serial.println(PEERS[i].node_id);
        noteAction("mat node");
      }
      nodes[i].alive = false;
    }
    sendCmd(PEERS[i], ECMD_GET_STATE, 0, 0);
    if (nodes[i].alive) alive++;
  }
  onlinePeers = alive;
}

// Gui bu cac alert da nhan qua ESP-NOW khi con offline (goi khi MQTT da ket noi)
static void flushPendingAlerts() {
  if (!mqtt_connected()) return;
  while (pendAlertN > 0) {
    PendingAlert& a = pendAlerts[0];
    DynamicJsonDocument doc(512);
    doc["node_id"] = (a.peerIdx >= 0) ? PEERS[a.peerIdx].node_id : "unknown";
    doc["level"] = levelText(a.level);
    doc["code"] = a.code;
    doc["message"] = a.message;
    doc["source"] = "espnow-gateway";
    doc["timestamp"] = (uint32_t)time(nullptr);
    String out;
    serializeJson(doc, out);
    mqtt_publish("campus/parking/alert", out, false);
    for (uint8_t i = 1; i < pendAlertN; i++) pendAlerts[i - 1] = pendAlerts[i];
    pendAlertN--;
  }
}

static void publish_heartbeat() {
  unsigned long now = millis();
  if (lastHeartbeat != 0 && now - lastHeartbeat < HEARTBEAT_MS) return;
  if (!mqtt_connected()) return;
  lastHeartbeat = now;

  DynamicJsonDocument doc(512);
  doc["node_id"] = NODE_ID_GW;
  doc["name"] = NODE_NAME_GW;
  doc["role"] = "master";
  doc["status"] = offlineMode ? "offline-mode" : "online";
  doc["firmware"] = String(FIRMWARE_VERSION) + "+gw";
  doc["ip"] = WiFi.localIP().toString();
  doc["mac"] = WiFi.macAddress();
  doc["rssi"] = WiFi.RSSI();
  doc["uptime"] = now / 1000UL;
  doc["free_heap"] = ESP.getFreeHeap();
  doc["espnow_peers"] = PEER_COUNT;
  doc["espnow_online"] = onlinePeers;
  doc["timestamp"] = (uint32_t)time(nullptr);

  String out;
  serializeJson(doc, out);
  mqtt_publish(TOPIC_MASTER_STATUS, out, true);
}

// ===================== API =====================
bool gw_master_offline_mode() { return offlineMode; }
int gw_master_online_peers() { return onlinePeers; }
const char* gw_master_last_action() { return lastAction; }

void gw_master_init() {
  for (int i = 0; i < PEER_COUNT; i++) {
    nodes[i] = NodeState{false, 0, -1, -1000, -1, -1, false, false};
  }
  espnow_init();
  Serial.print("Gateway ready. ");
  Serial.print(PEER_COUNT);
  Serial.println(" peer ESP-NOW trong bang PEERS.");
}

void gw_master_on_mqtt_connected() {
  // Khi MQTT online lai: khong can lam gi them - heartbeat tu gui o
  // gateway_update() va backend tro lai nguoi dieu phoi duy nhat.
}

void gw_master_update() {
  unsigned long now = millis();

  // Chuyen doi ONLINE <-> OFFLINE dua tren trang thai MQTT
  if (mqtt_connected()) {
    if (offlineMode) {
      offlineMode = false;
      mqttLostAt = 0;
      Serial.println("[GW] MQTT tro lai -> TRA QUYEN dieu phoi cho backend");
      noteAction("online: tra quyen backend");
    }
    flushPendingAlerts();
    publish_heartbeat();
  } else {
    if (mqttLostAt == 0) mqttLostAt = now;
    if (!offlineMode && now - mqttLostAt >= OFFLINE_AFTER_MS) {
      offlineMode = true;
      lastPoll = 0;
      Serial.println("[GW] Mat MQTT >= 30s -> CHE DO OFFLINE: dieu phoi bang ESP-NOW");
      noteAction("offline mode: ESP-NOW");
    }
  }

  if (offlineMode) {
    poll_nodes();

    // Xu ly reply den tu hang doi callback (khong lam viec trong ISR context)
    if (replyReady) {
      replyReady = false;
      // state da duoc ghi vao nodes[] trong callback; chi log ngan
    }

    offline_rules();
  }
}
