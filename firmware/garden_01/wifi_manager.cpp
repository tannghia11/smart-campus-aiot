#include <WiFi.h>
#include "config.h"
#include "wifi_manager.h"

static unsigned long lastAttempt = 0;
static wl_status_t lastStatus = WL_IDLE_STATUS;

static const char* wifiStatusText(wl_status_t status) {
  switch (status) {
    case WL_NO_SHIELD: return "NO_SHIELD";
    case WL_IDLE_STATUS: return "IDLE";
    case WL_NO_SSID_AVAIL: return "KHONG TIM THAY SSID (sai ten hoac WiFi 5GHz)";
    case WL_SCAN_COMPLETED: return "SCAN_COMPLETED";
    case WL_CONNECTED: return "CONNECTED";
    case WL_CONNECT_FAILED: return "CONNECT_FAILED (sai mat khau?)";
    case WL_CONNECTION_LOST: return "CONNECTION_LOST";
    case WL_DISCONNECTED: return "DISCONNECTED";
    default: return "UNKNOWN";
  }
}

void wifi_init() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.setSleep(false);
  Serial.print(F("[WiFi] Ket noi SSID '"));
  Serial.print(WIFI_SSID);
  Serial.println(F("' ..."));
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  lastAttempt = millis();
  lastStatus = WiFi.status();
}

void wifi_ensure() {
  wl_status_t status = WiFi.status();
  if (status != lastStatus) {
    lastStatus = status;
    if (status == WL_CONNECTED) {
      Serial.print(F("[WiFi] Da ket noi, IP="));
      Serial.print(WiFi.localIP());
      Serial.print(F(" RSSI="));
      Serial.print(WiFi.RSSI());
      Serial.println(F(" dBm"));
    } else {
      Serial.print(F("[WiFi] Trang thai="));
      Serial.print((int)status);
      Serial.print(F(" ("));
      Serial.print(wifiStatusText(status));
      Serial.println(F(")"));
    }
  }
  if (status == WL_CONNECTED) return;

  unsigned long now = millis();
  if (now - lastAttempt < WIFI_RETRY_MS) return;

  lastAttempt = now;
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.println(F("[WiFi] Thu ket noi lai..."));
}

bool wifi_connected() {
  return WiFi.status() == WL_CONNECTED;
}
