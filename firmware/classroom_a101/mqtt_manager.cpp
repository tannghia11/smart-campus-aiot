#include <WiFi.h>
#include <PubSubClient.h>
#include "config.h"
#include "mqtt_manager.h"

static WiFiClient wifiClient;
static PubSubClient mqtt(wifiClient);
static unsigned long lastMqttAttempt = 0;

static void (*message_handler)(const String&, const String&) = nullptr;
static void (*on_connect_cb)() = nullptr;

static void mqtt_callback(char* topic, byte* payload, unsigned int length) {
  String t(topic);
  String p;
  p.reserve(length);
  for (unsigned int i = 0; i < length; i++) p += (char)payload[i];

  if (message_handler) message_handler(t, p);
}

void mqtt_init() {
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

  if (mqtt.connect(clientId.c_str())) {
    mqtt.subscribe(TOPIC_DISPLAY, 1);
    mqtt.subscribe(TOPIC_CONTROL, 1);
    Serial.println(F("MQTT connected"));
    if (on_connect_cb) on_connect_cb();
  } else {
    Serial.print(F("MQTT failed, rc="));
    Serial.println(mqtt.state());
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
