#ifndef GARDEN_CONFIG_H
#define GARDEN_CONFIG_H

#if __has_include("config.local.h")
#include "config.local.h"
#endif

// =====================================================================
//  SMART GARDEN - CAU HINH CHUNG (Node ESP32-S3)
//  Board: ESP32-S3-WROOM-1 N16R8 (ESP32-S3-CAM) - 16MB flash + 8MB OPI PSRAM
//  Node garden-01: do am dat, DHT22, muc nuoc bon, relay bom tuoi + relay quat.
//  Hop dong dung voi backend (campus/garden/*) + web Smart Garden.
//  Moi chan / nguong chi chinh o day, khong sua file khac.
// =====================================================================
//  NAP CODE: chon board "ESP32S3 Dev Module" (FQBN esp32:esp32:esp32s3)
//    Flash Size     : 16MB
//    PSRAM          : OPI PSRAM   (N16R8 = PSRAM octal)
//    Flash Mode     : QIO 80MHz
//    USB CDC On Boot: Enabled     (board 1 cong USB-C, Serial di qua USB)
//  Board classic ESP32 (esp32:esp32:esp32) KHONG chay duoc chip S3.
// =====================================================================

// ----------------------- Danh tinh node -----------------------
#define NODE_ID            "garden-01"
#define NODE_NAME          "Smart Garden Node"
#define ZONE_NAME          "Vườn trường"
#define FIRMWARE_VERSION   "1.2.1"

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

// ----------------------- Chan cam bien / thiet bi (ESP32-S3 N16R8) -----------------------
// KHONG dung tren N16R8:
//   GPIO0/3/45/46  = strapping (boot / JTAG)
//   GPIO19/20      = USB D-/D+
//   GPIO26-32      = SPI flash + PSRAM (module)
//   GPIO33/34      = khong dua ra chan module
//   GPIO35-37      = PSRAM octal (R8) -> LAB CHET
//   GPIO43/44      = UART0 TX/RX (boot log)
//   GPIO1-2, 11, 14, 21, 40-42, 47-48 = chan an toan dung duoc (11 = relay quat).
// Camera/SD tren board CAM khong dung (khong goi esp_camera/SD) nen chan
//  cam bien (4-13,15-18) va 14/21/38/39 van co the dung, nhung ta tranh.
// ADC: tren S3 CHI GPIO1-10 la ADC1 (chay duoc khi WiFi bat);
//      GPIO11-20 la ADC2 (KHONG doc duoc khi WiFi dang bat).
//
// Bus I2C: LCD PCF8574 (0x27/0x3F). BH1750 da bo khoi he thong (v1.2.0).
#define I2C_SDA            41
#define I2C_SCL            42

#define PIN_DHT            14     // DHT11/DHT22: nhiet do / do am khong khi
// Loai cam bien dang cam: DHT11 (mac dinh) hoac DHT22.
//   DHT11: do phan giai 1C, sai so +-2C, am 20-90%, doc 1 lan/1s (code doc 2s/lan)
//   DHT22: +-0.5C, am 0-100%, dat hon
// Co the ghi de trong config.local.h: #define DHT_TYPE DHT22
#ifndef DHT_TYPE
#define DHT_TYPE           DHT11
#endif

#define PIN_SOIL           1      // Cam bien do am dat (analog, ADC1_CH0)
#define PIN_WATER_LEVEL    2      // Cam bien muc nuoc bon (analog, ADC1_CH1)

#define PIN_RELAY_PUMP     21     // Relay may bom tuoi
#define RELAY_ACTIVE_LOW   true   // true: muc LOW = BAT bom (module relay pho bien)

// ----------------------- Quat thong gio (relay kenh 2) -----------------------
// Output thu 2, TU DONG theo cam bien DHT: nhiet do >= FAN_TEMP_ON (hoac do am
// KK >= FAN_HUM_ON) -> BAT quat; ve duoi nguong tat -> TAT. Co hysteresis +
// thoi gian giu toi thieu de quat khong on/off lien tuc.
// GPIO11 nam trong dai chan de danh cho camera (4-13) - output digital thi khong
// anh huong; neu sau nay bat camera thi dOI relay quat sang chan khac (vi du
// GPIO17/18 tren board co dua ra) hoac cham dut buzzer/LED tuy chon (47/48).
#define PIN_RELAY_FAN        11     // Relay quat thong gio (kenh 2 cua module relay)
#define RELAY_FAN_ACTIVE_LOW true   // true: muc LOW = BAT quat (module relay pho bien)
#define FAN_AUTO_ENABLED     1      // 1 = tu dieu khien theo nhiet do/do am; 0 = chi thu cong
#define FAN_TEMP_ON          32.0   // do C  : nhiet do >= gia tri nay -> BAT quat
#define FAN_TEMP_OFF         30.0   // do C  : nhiet do <= gia tri nay -> duoc TAT quat
#define FAN_HUM_ON           80.0   // %     : do am KK >= gia tri nay -> BAT quat
#define FAN_HUM_OFF          76.0   // %     : do am KK <= gia tri nay -> duoc TAT quat
#define FAN_MIN_TOGGLE_MS    30000UL // giu trang thai toi thieu 30s truoc khi doi lai
#define FAN_MANUAL_DEFAULT_S 60     // lenh thu cong khong truyen duration -> 60s
#define FAN_MANUAL_MAX_S     600    // tran tren tuyet doi cua lenh thu cong (10 phut)

#define PIN_BTN_PUMP       40     // Nut nhan tai cho (INPUT_PULLUP, nhan = LOW)
#define BUTTON_DEBOUNCE_MS 50

#define PIN_BUZZER         47     // Buzzer bao dong / phan hoi (tuy chon)
#define PIN_LED_ALERT      48     // LED board (nhieu board la WS2812 - digitalWrite chi sang mo, tuy chon)

// ----------------------- Cam bien hong ngoai LM393 + LCD I2C -----------------------
// Module IR LM393 (FC-51): 3 chan VCC/GND/OUT, OUT = muc THAP khi phat hien vat can.
// Neu module cua ban co ca chan AO thi de trong AO, chi dung OUT (DO).
#define PIN_IR             38     // DO (digital out) cua module LM393 (tranh chan camera 4-13,15-18)
#define IR_ACTIVE_LOW      true   // true: LOW = co vat can / co nguoi
#define IR_DEBOUNCE_MS     80UL

// Nut nhan chuyen trang LCD (INPUT_PULLUP, nhan = LOW)
// Nhan ngan = trang ke tiep; nhan giu >= 1.2s = bat/tat tu dong xoay trang.
#define PIN_BTN_LCD        39
#define LCD_BTN_DEBOUNCE_MS 40UL
#define LCD_BTN_LONG_MS    1200UL
#define LCD_AUTO_ROTATE    1      // 1 = tu xoay trang moi 2.5s, 0 = chi doi khi nhan nut
#define LCD_PEEK_MS        4000UL // IR phat hien nguoi -> LCD tu nhay sang trang IR 4s
#define LCD_BUZZER_MS      80UL   // bip ngan khi IR phat hien nguoi (0 = tat)

// DU PHONG CHO CAMERA (se dung sau): GPIO4-13, 15-18 (DVP + XCLK/SIOD/SIOC/PCLK/VSYNC/HREF).
// Cac chan 14,21,38,39 la chan the SD tren board S3-CAM: neu sau nay cam the SD thi
// phai doi DHT(14), relay(21), IR(38), nut LCD(39) sang chan khac.

// LCD 16x2 + module I2C PCF8574 (bus I2C rieng, khong con BH1750 tu v1.2.0).
// Firmware tu do dia chi 0x27 / 0x3F (khong can cai thu vien LCD nao).
#define LCD_COLS           16
#define LCD_ROWS           2
#define LCD_BACKLIGHT      1      // 1 = bat den nen
#define LCD_UPDATE_MS      500UL  // chu ky ve lai LCD
#define LCD_PAGE_MS        2500UL // doi trang thong tin moi 2.5s

// In dong [SYS] trang thai song ra Serial moi chu ky (0 = tat)
#define SERIAL_STATUS_MS   5000UL

// ----------------------- Hieu chuan cam bien analog -----------------------
// Do gia tri ADC thuc te roi thay vao day (12 bit, 0..4095, attenuation 11dB/~3.1V).
// LUU Y: 4 so duoi day do tren ESP32 classic - phai do lai bang lenh Serial `status`
// tren board S3 nay truoc khi tin % do am dat / muc nuoc.
// Do am dat: nhung kho trong khong khi -> SOIL_RAW_DRY; nhung trong nuoc -> SOIL_RAW_WET.
#define SOIL_RAW_DRY       3200.0
#define SOIL_RAW_WET       1400.0

// Muc nuoc: bon rong -> WATER_RAW_EMPTY; bon day -> WATER_RAW_FULL.
// Da do thuc te tren board S3 (Serial 115200, lenh `status`):
//   kho / ngoai khong khi = 245   -> WATER_RAW_EMPTY
//   ngap full cam bien     = 1243  -> WATER_RAW_FULL
#define WATER_RAW_EMPTY    245.0
#define WATER_RAW_FULL     1243.0

// ----------------------- Chu ky lam viec -----------------------
#define SENSOR_READ_MS       2000UL   // DHT + analog doc moi 2s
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
