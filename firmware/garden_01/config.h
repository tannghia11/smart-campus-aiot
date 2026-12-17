#ifndef GARDEN_CONFIG_H
#define GARDEN_CONFIG_H

#if __has_include("config.local.h")
#include "config.local.h"
#endif

// =====================================================================
//  SMART GARDEN - CAU HINH CHUNG (Node ESP32)
//  Node garden-01: do am dat, DHT22, BH1750, muc nuoc bon, relay bom tuoi.
//  Hop dong dung voi backend (campus/garden/*) + web Smart Garden.
//  Moi chan / nguong chi chinh o day, khong sua file khac.
// =====================================================================

// ----------------------- Danh tinh node -----------------------
#define NODE_ID            "garden-01"
#define NODE_NAME          "Smart Garden Node"
#define ZONE_NAME          "Vuon truong"
#define FIRMWARE_VERSION   "1.1.0"

// ----------------------- WiFi -----------------------
#ifndef WIFI_SSID
#define WIFI_SSID          "YOUR_WIFI_SSID"
#endif
#ifndef WIFI_PASSWORD
#define WIFI_PASSWORD      "YOUR_WIFI_PASSWORD"
#endif
#define WIFI_RETRY_MS      10000UL

// ----------------------- MQTT -----------------------
#ifndef MQTT_HOST
#define MQTT_HOST          "o0057f6f.ala.us-east-1.emqxsl.com"
#endif
#ifndef MQTT_PORT
#define MQTT_PORT          8883
#endif
#ifndef MQTT_USER
#define MQTT_USER          ""
#endif
#ifndef MQTT_PASS
#define MQTT_PASS          ""
#endif
#ifndef MQTT_USE_TLS
#define MQTT_USE_TLS       1
#endif
#ifndef MQTT_ROOT_CA
#define MQTT_ROOT_CA       ""
#endif
#define MQTT_RETRY_MS      5000UL
#define MQTT_BUFFER_SIZE   1280
#define MQTT_KEEPALIVE_S   15

// Hop dong topic (docs/MQTT_TOPICS.md muc 6 + 7)
#define TOPIC_REGISTER     "campus/garden/register"        // node -> Master (retained)
#define TOPIC_STATUS       "campus/nodes/garden-01/status" // node -> Master (retained, heartbeat 6s)
#define TOPIC_CONTROL      "campus/control/garden-01"      // Master/Dashboard -> node
#define TOPIC_DATA         "campus/garden/data"            // node -> Master (telemetry)
#define TOPIC_ACK          "campus/garden/ack"             // node -> Master (xac nhan lenh)
#define TOPIC_ALERT        "campus/garden/alert"           // node -> Master (canh bao)

// ----------------------- Chan cam bien / thiet bi (ESP32 DevKit) -----------------------
// Bus I2C: BH1750 (0x23)
#define I2C_SDA            21
#define I2C_SCL            22

#define PIN_DHT            4      // DHT22: nhiet do / do am khong khi
#define DHT_TYPE           DHT22

#define PIN_SOIL           34     // Cam bien do am dat (analog, ADC1, input-only)
#define PIN_WATER_LEVEL    35     // Cam bien muc nuoc bon (analog, ADC1, input-only)

#define PIN_RELAY_PUMP     26     // Relay may bom
#define RELAY_ACTIVE_LOW   true   // true: muc LOW = BAT bom (module relay pho bien)

#define PIN_BTN_PUMP       27     // Nut nhan tai cho (INPUT_PULLUP, nhan = LOW)
#define BUTTON_DEBOUNCE_MS 50

#define PIN_BUZZER         32     // Buzzer bao dong / phan hoi (tuy chon)
#define PIN_LED_ALERT      2      // LED trang thai tren board

// ----------------------- Hieu chuan cam bien analog -----------------------
// Do gia tri ADC thuc te roi thay vao day.
// Do am dat: nhung kho trong khong khi -> SOIL_RAW_DRY; nhung trong nuoc -> SOIL_RAW_WET.
#define SOIL_RAW_DRY       3200.0
#define SOIL_RAW_WET       1400.0

// Muc nuoc: bon rong -> WATER_RAW_EMPTY; bon day -> WATER_RAW_FULL.
#define WATER_RAW_EMPTY    500.0
#define WATER_RAW_FULL     3000.0

// ----------------------- Chu ky lam viec -----------------------
#define SENSOR_READ_MS       2000UL   // DHT22 + analog doc moi 2s
#define LUX_READ_MS          1000UL   // BH1750 doc moi 1s
#define DATA_PUBLISH_MS      10000UL  // telemetry moi 10s (web/backend hien thi)
#define HEARTBEAT_MS         6000UL   // heartbeat moi 6s (retained)
#define ALERT_DEDUP_MS       60000UL  // moi ma canh bao chi gui lai sau 60s

// ----------------------- An toan bom tuoi -----------------------
#define PUMP_MAX_SECONDS        60     // thoi gian bom mac dinh / toi da 1 lenh
#define PUMP_ABSOLUTE_MAX_S     300    // chan tren tuyet doi (5 phut)
#define PUMP_COOLDOWN_MS        300000UL // nghi 5 phut sau moi lan tuoi (local auto)
#define WATER_CUTOFF_PERCENT    25.0   // <= nguong nay: ngat bom khan cap
#define WATER_FULL_PERCENT      85.0   // >= nguong nay: canh bao tran
#define DEFAULT_SOIL_THRESHOLD  30.0   // nguong do am dat mac dinh (web/backend dung)
#define SOIL_STOP_PERCENT       60.0   // do am dat >= nguong -> dung bom (local auto)

// Node tu tuoi khi mode=auto va mat ket noi Master?
// Mac dinh 0: Master/web la nguon quyet dinh (khop hop dong MQTT).
#ifndef LOCAL_AUTO_ENABLED
#define LOCAL_AUTO_ENABLED      0
#endif

#endif  // GARDEN_CONFIG_H
