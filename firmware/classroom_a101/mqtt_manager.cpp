#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include "config.h"
#include "mqtt_manager.h"

#if MQTT_USE_TLS
static WiFiClientSecure wifiClient;
#else
static WiFiClient wifiClient;
#endif
static PubSubClient mqtt(wifiClient);
static unsigned long lastMqttAttempt = 0;

static void (*message_handler)(const String&, const String&) = nullptr;
static void (*on_connect_cb)() = nullptr;

static const char* mqttStateText(int rc) {
  switch (rc) {
    case -4: return "TIMEOUT (mang chan 8883 hoac TLS cham)";
    case -3: return "CONNECTION_LOST";
    case -2: return "CONNECT_FAILED (sai host/port hoac khong ra duoc mang)";
    case -1: return "DISCONNECTED";
    case 1: return "BAD_PROTOCOL";
    case 2: return "BAD_CLIENT_ID";
    case 3: return "SERVER_UNAVAILABLE";
    case 4: return "BAD_USERNAME_PASSWORD";
    case 5: return "NOT_AUTHORIZED (sai user/pass EMQX)";
    default: return "UNKNOWN";
  }
}

static void mqtt_callback(char* topic, byte* payload, unsigned int length) {
  String t(topic);
  String p;
  p.reserve(length);
  for (unsigned int i = 0; i < length; i++) p += (char)payload[i];

  if (message_handler) message_handler(t, p);
}

void mqtt_init() {
#if MQTT_USE_TLS
  if (String(MQTT_ROOT_CA).length() > 0) {
    wifiClient.setCACert(MQTT_ROOT_CA);
  } else {
    wifiClient.setInsecure();
  }
#endif
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(mqtt_callback);
  mqtt.setBufferSize(MQTT_BUFFER_SIZE);
  mqtt.setKeepAlive(MQTT_KEEPALIVE_S);
  mqtt.setSocketTimeout(2);
}

void mqtt_ensure() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (mqtt.connected()) return;
  unsigned long now = millis();
  if (now - lastMqttAttempt < MQTT_RETRY_MS) return;

  lastMqttAttempt = now;
  String clientId = String(NODE_ID) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);

  Serial.print(F("[MQTT] Ket noi "));
  Serial.print(MQTT_HOST);
  Serial.print(':');
  Serial.print(MQTT_PORT);
  Serial.print(F(" clientId="));
  Serial.println(clientId);

  bool connected = false;
  if (String(MQTT_USER).length() > 0) {
    connected = mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS);
  } else {
    connected = mqtt.connect(clientId.c_str());
  }

  if (connected) {
    mqtt.subscribe(TOPIC_DISPLAY, 1);
    mqtt.subscribe(TOPIC_CONTROL, 1);
    Serial.println(F("[MQTT] Da ket noi broker"));
    if (on_connect_cb) on_connect_cb();
  } else {
    Serial.print(F("[MQTT] That bai, rc="));
    Serial.print(mqtt.state());
    Serial.print(F(" ("));
    Serial.print(mqttStateText(mqtt.state()));
    Serial.println(')');
  }
}

void mqtt_loop() {
  mqtt.loop();
}

bool mqtt_connected() {
  return mqtt.connected();
}

void mqtt_set_handler(void (*handler)(const String&, const String&)) {
  message_handler = handler;
}

void mqtt_set_on_connect(void (*on_connect)()) {
  on_connect_cb = on_connect;
}

bool mqtt_publish(const char* topic, const String& payload, bool retain) {
  if (!mqtt.connected()) return false;
  return mqtt.publish(topic, payload.c_str(), retain);
}
