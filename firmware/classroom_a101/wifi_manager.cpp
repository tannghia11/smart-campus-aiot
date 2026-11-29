#include <WiFi.h>
#include "config.h"
#include "wifi_manager.h"

static unsigned long lastAttempt = 0;

void wifi_init() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  lastAttempt = millis();
}

void wifi_ensure() {
  if (WiFi.status() == WL_CONNECTED) return;
  unsigned long now = millis();
  if (now - lastAttempt < WIFI_RETRY_MS) return;

  lastAttempt = now;
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
}

bool wifi_connected() {
  return WiFi.status() == WL_CONNECTED;
}
