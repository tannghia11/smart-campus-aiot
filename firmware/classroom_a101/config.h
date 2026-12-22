#ifndef CLASSROOM_CONFIG_H
#define CLASSROOM_CONFIG_H

#include "espnow_protocol.h"   // EspnowPeer cho bang PEERS (phai TRUOC config.local.h)
#if __has_include("config.local.h")
#include "config.local.h"
#endif

// =====================================================================
//  SMART CLASSROOM A101 - CAU HINH CHUNG
//  Node dieu khien phong hoc: cam bien + relay 4 kenh
//  + OLED SSD1306 + xu ly lenh giong noi (voice) tu Master / PC.
//  Moi chan, moi nguong thay doi o day - khong sua cac file khac.
// =====================================================================

// ----------------------- Danh tinh node -----------------------
#define NODE_ID            "classroom_a101"
#define NODE_NAME          "Classroom A101 Control Node"
#define FIRMWARE_VERSION   "2.2.0"
#define DEFAULT_ROOM       "A101"
#define ROOM_LOCATION      "Phong hoc A101"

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
#define MQTT_BUFFER_SIZE   1024
#define MQTT_KEEPALIVE_S   15

// Hop dong topic (xem docs/MQTT_TOPICS.md muc 6 va 7)
#define TOPIC_REGISTER     "campus/expansion/register"        // node -> Master (retained)
#define TOPIC_STATUS       "campus/nodes/classroom_a101/status" // node -> Master (retained)
#define TOPIC_CONTROL      "campus/control/classroom_a101"    // Master/PC -> node (lenh)
#define TOPIC_DISPLAY      "campus/classroom/a101/display"    // Master -> node (OLED)
#define TOPIC_DATA         "campus/classroom/a101/data"       // node -> Master (telemetry)
#define TOPIC_ACK          "campus/classroom/a101/ack"        // node -> Master/PC (xac nhan lenh voice)
#define TOPIC_ALERT        "campus/system/alert"              // node -> Master (canh bao)
#define TOPIC_MASTER_STATUS "campus/system/status"            // node master dung chung -> Master
#define MASTER_NODE_ID     "master"
#ifndef SHARED_MASTER
// Tat 20/12: da co master gateway rieng (firmware/master_01) phat heartbeat
// "master" - neu bat ca 2 se co 2 nguon cung node_id "master" ghi de nhau
// (xem PROMPT_MASTER_ESPNOW_HYBRID.md Buoc 3, docs/KIEN_TRUC_KET_NOI.md 5.1)
#define SHARED_MASTER      0
#endif

// ----------------------- GATEWAY MASTER GOP VAO BOARD NAY -----------------------
// 1 = board classroom vua la node phong hoc vua lam gateway master (thay cho
//     firmware/master_01). Khi do KHONG nap master_01 rieng nua.
// 0 = chi lam node classroom, gateway la board master_01 rieng.
#ifndef GATEWAY_ON_BOARD
#define GATEWAY_ON_BOARD   1
#endif

// Bang node ESP-NOW (MAC) khai trong config.local.h - KHONG gom chinh classroom
// (vi classroom la master). Vi du:
//   #define PEER_COUNT 4
//   static const EspnowPeer PEERS[PEER_COUNT] = {
//     { "garden-01",  {0x14,0xC1,0x9F,0x2B,0x38,0xE8} },
//     { "parking-01", {0x30,0x76,0xF5,0x90,0xC9,0x4C} },
//     { "parking-02", {0x30,0x76,0xF5,0x92,0x7E,0x00} },
//     { "pool-01",    {0x68,0x9D,0xD2,0xC1,0x58,0x4C} },
//   };
#ifndef PEER_COUNT
#define PEER_COUNT         0
#endif
#if PEER_COUNT == 0 && GATEWAY_ON_BOARD
#warning "classroom_a101: chua khai PEERS trong config.local.h - gateway se khong dieu khien duoc node nao khi offline"
#undef PEER_COUNT
#define PEER_COUNT 1
static const EspnowPeer PEERS[PEER_COUNT] = { { "chua-cau-hinh", {0,0,0,0,0,0} } };
#endif

// Chu ky / nguong gateway (giong firmware/master_01)
#ifndef OFFLINE_AFTER_MS
#define OFFLINE_AFTER_MS        30000UL  // mat MQTT >= 30s -> vao che do offline
#endif
#ifndef ESPNOW_POLL_MS
#define ESPNOW_POLL_MS          10000UL  // che do offline: GET_STATE moi node moi 10s
#endif
#ifndef ESPNOW_SEND_TIMEOUT_MS
#define ESPNOW_SEND_TIMEOUT_MS  2000UL
#endif
#ifndef GATEWAY_AUTO_IRRIGATION
#define GATEWAY_AUTO_IRRIGATION 1
#endif
#ifndef GW_SOIL_THRESHOLD
#define GW_SOIL_THRESHOLD       30.0    // % dat toi thieu de tuoi (rules offline)
#endif
#ifndef GW_SOIL_STOP
#define GW_SOIL_STOP            60.0
#endif
#ifndef GW_WATER_MIN
#define GW_WATER_MIN            25.0
#endif
#ifndef GW_PUMP_DURATION_S
#define GW_PUMP_DURATION_S      60
#endif
#ifndef GW_PUMP_COOLDOWN_MS
#define GW_PUMP_COOLDOWN_MS     300000UL
#endif

// ----------------------- Chan cam bien / thiet bi (ESP32 DevKit) -----------------------
// Bus I2C dung cho OLED SSD1306 (0x3C)
#define I2C_SDA            21
#define I2C_SCL            22
#define OLED_ADDRESS       0x3C
#define OLED_WIDTH         128
#define OLED_HEIGHT        64

#define PIN_PIR            13     // PIR HC-SR501: phat hien chuyen dong
#define PIN_MQ135          34     // MQ135: khoi / chat luong khong khi (ADC1, chi input)
#define PIN_FLAME          27     // Cam bien lua (digital out)
#define PIN_US_TRIG        14
#define PIN_US_ECHO        5

#define PIN_DOOR_SERVO     15
#define DOOR_SERVO_FREQ_HZ 50
#define DOOR_SERVO_CHANNEL 3
#define DOOR_SERVO_RESOLUTION 16
#define DOOR_SERVO_CLOSED_ANGLE 0
#define DOOR_SERVO_OPEN_ANGLE 90
#define DOOR_SERVO_PULSE_MIN_US 500
#define DOOR_SERVO_PULSE_MAX_US 2500

// Relay 4 kenh ACTIVE-LOW (muc 0 = BAT)
#define PIN_RELAY_LIGHT    25     // IN1 - DEN phong hoc
#define PIN_RELAY_FAN      33     // IN2 - QUAT phong hoc
#define PIN_RELAY_SPARE1   26     // IN3 - du phong
#define PIN_RELAY_SPARE2   18     // IN4 - du phong
#define RELAY_ACTIVE_LOW   true

// Nut nhan vat ly (INPUT_PULLUP, mot dau nhan xuong GND)
#define PIN_BTN_LIGHT      19     // Bat/tat den tai cho
#define PIN_BTN_FAN        23     // Bat/tat quat tai cho
#define BUTTON_DEBOUNCE_MS 50

#define PIN_BUZZER         32     // Buzzer phan hoi / bao dong
#define PIN_LED_ALERT      2      // LED tren board ESP32 (canh bao lua)

// ----------------------- Chu ky lam viec -----------------------
#define AIR_READ_MS          2000UL   // MQ135 doc moi 2s
#define ULTRASONIC_READ_MS   500UL    // HC-SR04 doc moi 0.5s
#define ULTRASONIC_TIMEOUT_US 30000UL
#define ULTRASONIC_PERSON_CM 120.0
#define DOOR_AUTO_CLOSE_MS   8000UL
#define DATA_PUBLISH_MS      5000UL   // publish telemetry moi 5s
#define HEARTBEAT_MS         6000UL   // heartbeat moi 6s (retained)
#define OLED_REFRESH_MS      1000UL   // ve lai OLED moi 1s
#define VOICE_POPUP_MS       3000UL   // popup voice giu 3s roi tu tat
#define ALERT_BANNER_MS     10000UL   // dong canh bao giu tren OLED

// ----------------------- Nguong logic AUTO -----------------------
#define PRESENCE_TIMEOUT_MS   6000UL  // sau 6s khong co chuyen dong = khong con nguoi
#define FAN_ON_AIR            60       // bat quat khi chi so khong khi >= 60/100
#define FAN_OFF_AIR           50       // tat quat khi chi so khong khi <= 50/100
#define MANUAL_TIMEOUT_MS     1800000UL // dieu khien tay 30 phut roi tu ve AUTO
#define AIR_ALERT_LEVEL       80       // canh bao chat luong khong khi khi >= 80/100

// Chuyen gia tri ADC MQ135 (0..4095) thanh chi so tuong doi 0..100
// CHU Y: day KHONG phai don vi ppm - chi la chi so chat luong tuong doi.
#define MQ135_RAW_MIN         400      // ADC coi nhu khong khi trong isanh
#define MQ135_RAW_MAX         2500    // ADC coi nhu o muc khoi cao

// Muc logic cua chan canh bao (phu thuoc module, kiem tra DAU_DAY.md)
#define FLAME_ACTIVE_LEVEL     LOW     // LOW = phat hien lua (module IR flame thuong)
#define ALERT_DEDUP_MS         60000UL // moi ma canh bao chi gui lai sau 60s

#endif  // CLASSROOM_CONFIG_H
