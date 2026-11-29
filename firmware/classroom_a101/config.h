#ifndef CLASSROOM_CONFIG_H
#define CLASSROOM_CONFIG_H

// =====================================================================
//  SMART CLASSROOM A101 - CAU HINH CHUNG
//  Node dieu khien phong hoc: cam bien + relay 4 kenh
//  + OLED SSD1306 + xu ly lenh giong noi (voice) tu Master / PC.
//  Moi chan, moi nguong thay doi o day - khong sua cac file khac.
// =====================================================================

// ----------------------- Danh tinh node -----------------------
#define NODE_ID            "classroom_a101"
#define NODE_NAME          "Classroom A101 Control Node"
#define FIRMWARE_VERSION   "2.1.0"
#define DEFAULT_ROOM       "A101"
#define ROOM_LOCATION      "Phong hoc A101"

// ----------------------- WiFi -----------------------
#define WIFI_SSID          "YOUR_WIFI_SSID"
#define WIFI_PASSWORD      "YOUR_WIFI_PASSWORD"
#define WIFI_RETRY_MS      10000UL

// ----------------------- MQTT -----------------------
#define MQTT_HOST          "192.168.1.100"
#define MQTT_PORT          1883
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

// ----------------------- Chan cam bien / thiet bi (ESP32 DevKit) -----------------------
// Bus I2C dung chung: OLED SSD1306 (0x3C) + BH1750 (0x23)
#define I2C_SDA            21
#define I2C_SCL            22
#define OLED_ADDRESS       0x3C
#define OLED_WIDTH         128
#define OLED_HEIGHT        64

#define PIN_DHT            4      // DHT22: nhiet do / do am
#define PIN_PIR            13     // PIR HC-SR501: phat hien chuyen dong
#define PIN_MQ135          34     // MQ135: khoi / chat luong khong khi (ADC1, chi input)
#define PIN_FLAME          27     // Cam bien lua (digital out)
#define PIN_VIBRATION      14     // Cam bien rung SW-520 (digital out)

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
#define SENSOR_READ_MS       2000UL   // DHT22 doc moi 2s
#define LUX_READ_MS          1000UL   // BH1750 doc moi 1s
#define DATA_PUBLISH_MS      5000UL   // publish telemetry moi 5s
#define HEARTBEAT_MS         6000UL   // heartbeat moi 6s (retained)
#define OLED_REFRESH_MS      1000UL   // ve lai OLED moi 1s
#define VOICE_POPUP_MS       3000UL   // popup voice giu 3s roi tu tat
#define ALERT_BANNER_MS     10000UL   // dong canh bao giu tren OLED

// ----------------------- Nguong logic AUTO -----------------------
#define LIGHT_ON_LUX          100.0    // bat den khi co nguoi va lux < 100
#define LIGHT_OFF_LUX         150.0    // tat den khi sang ban ngoai vuot muc nay
#define PRESENCE_TIMEOUT_MS   60000UL  // sau 60s khong co chuyen dong = khong con nguoi
#define FAN_ON_TEMP           30.0     // bat quat khi nhiet do >= 30C
#define FAN_ON_AIR            60       // hoac chi so khong khi >= 60/100
#define FAN_OFF_TEMP          28.5     // tat quat khi nhiet do <= 28.5C
#define FAN_OFF_AIR           50       // VA chi so khong khi <= 50/100
#define MANUAL_TIMEOUT_MS     1800000UL // dieu khien tay 30 phut roi tu ve AUTO
#define AIR_ALERT_LEVEL       80       // canh bao chat luong khong khi khi >= 80/100

// Chuyen gia tri ADC MQ135 (0..4095) thanh chi so tuong doi 0..100
// CHU Y: day KHONG phai don vi ppm - chi la chi so chat luong tuong doi.
#define MQ135_RAW_MIN         400      // ADC coi nhu khong khi trong isanh
#define MQ135_RAW_MAX         2500    // ADC coi nhu o muc khoi cao

// Muc logic cua chan canh bao (phu thuoc module, kiem tra DAU_DAY.md)
#define FLAME_ACTIVE_LEVEL     LOW     // LOW = phat hien lua (module IR flame thuong)
#define VIBRATION_ACTIVE_LEVEL LOW     // LOW = phat hien rung
#define ALERT_DEDUP_MS         60000UL // moi ma canh bao chi gui lai sau 60s

#endif  // CLASSROOM_CONFIG_H
