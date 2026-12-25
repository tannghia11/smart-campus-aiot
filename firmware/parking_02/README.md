# Parking Node 2 — Cảnh báo cháy & khí (`parking-02`)

Firmware tích hợp từ `team/parking_esp_1/` — **giữ nguyên 100% chân & kịch bản gốc**
(TFT ILI9341 "FIRE WARNING SYSTEM", DHT11, MQ-2, cảm biến lửa, còi báo động).
**Chỉ thêm** WiFi + MQTT EMQX Cloud để báo trạng thái & cảnh báo lên web.

- **Node ID**: `parking-02` · **MAC nguồn**: `30:76:f5:92:7e:00`
- **Firmware**: v2.1.0 · Board: ESP32 (DevKit) · Serial 115200 (giữ như bản gốc)

## Mạng & MQTT (config.local.h)

| Mục | Giá trị |
|---|---|
| WiFi/MQTT | `WIFI_SSID`, `WIFI_PASSWORD`, `MQTT_HOST`, `MQTT_PORT 8883`, `MQTT_USER`, `MQTT_PASS` |
| Register | `campus/parking/register` (retained): `{node_id:"parking-02", name:"Parking Fire Warning Node", role:"parking", firmware, ip, mac}` |
| Heartbeat 10s | `campus/nodes/parking-02/status` (retained): `status, ip, mac, rssi, uptime, free_heap` |
| Cảnh báo | `campus/parking/alert`: khi **trạng thái khí/lửa đổi** — `PARKING_FLAME` (critical, "Phát hiện lửa tại bãi xe! Kiểm tra ngay"), `PARKING_GAS_LEAK` (critical, kèm giá trị khí/ngưỡng), `PARKING_SAFE` (info, khi trở về an toàn) |

> Alert chỉ gửi **khi trạng thái đổi** (không lặp mỗi 2 giây) — `lastGasAlert`, `lastFlameAlert`.

## Kịch bản giữ nguyên (không mất)

1. **TFT ILI9341 2.4"** vẽ mỗi 2s: tiêu đề "FIRE WARNING SYSTEM", Temp, Hum, Gas, Flame
   (DETECTED!/SAFE), thanh trạng thái ALERT/SYSTEM NORMAL (đỏ/xanh).
2. **DHT11** nhiệt độ/độ ẩm (ERROR nếu lỗi đọc).
3. **MQ-2 gas** (analog 12-bit, ngưỡng `GAS_THRESHOLD 600`), **cảm biến lửa** mức thấp.
4. **Còi** kêu khi khí hoặc lửa (mức LOW bật), tắt khi an toàn.
5. In Serial chi tiết từng thông số (giữ nguyên).

## Thư viện Arduino

Adafruit GFX Library · Adafruit ILI9341 · DHT sensor library (+Adafruit Unified Sensor) ·
PubSubClient · WiFi/WiFiClientSecure (core).

## Nạp & kiểm

1. Copy `config.local.h.example` → `config.local.h`, điền WiFi/MQTT.
2. Board **ESP32 Dev Module** (hoặc ESP32S3 nếu đúng board — đọc MAC Serial để chắc).
   Nạp, Serial 115200: `ESP32 FIRE WARNING SYSTEM STARTED`, `[MQTT] Da ket noi EMQX broker`.
3. Web: Master thấy `parking-02` online; đưa lửa/khí gần cảm biến → TFT ALERT + còi kêu +
   Trung tâm Cảnh báo có alert `PARKING_FLAME`/`PARKING_GAS_LEAK`; hết → `PARKING_SAFE`.

## Kênh dự phòng ESP-NOW (khi mất Internet, router còn sống)

Node nhận lệnh từ gateway `master_01` theo MAC (GET_STATE/PING/PUMP/FAN/BUZZER/REBOOT)
và trả trạng thái về MAC người gửi; hàng đợi RAM tự gửi bù sự kiện khi MQTT trở lại.
Chi tiết giao thức + bảng ý nghĩa state: `docs/MQTT_TOPICS.md` mục 11 và
`PROMPT_DONG_BO_OFFLINE_6_BOARD.md`.


## LED trạng thái (thêm theo DOI.ino)
| LED | GPIO | Trạng thái |
|---|---|---|
| LED xanh (LED_GREEN) | 26 | Sáng khi AN TOÀN (không cháy, không khí gas) |
| LED đỏ (LED_RED) | 27 | Sáng khi CẢNH BÁO (lửa hoặc gas > ngưỡng) |

Nối: GPIO26 → trở 220Ω → LED xanh (+) → GND; GPIO27 → trở 220Ω → LED đỏ (+) → GND.
