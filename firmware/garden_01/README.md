# Smart Garden Node (`garden-01`)

Firmware ESP32 cho phân hệ **Smart Garden**: đọc cảm biến môi trường, điều khiển
máy bơm tưới theo lệnh Master/Dashboard và có các lớp an toàn tại chỗ.

## 1. Phần cứng

| Thành phần | Chân ESP32 | Ghi chú |
|---|---|---|
| DHT22 (nhiệt độ/độ ẩm) | GPIO4 | pull-up 10k lên 3V3 |
| BH1750 (ánh sáng) | SDA 21 / SCL 22 | I2C, địa chỉ 0x23 |
| Cảm biến độ ẩm đất | GPIO34 | analog, ADC1 |
| Cảm biến mực nước bồn | GPIO35 | analog, ADC1 |
| Relay máy bơm | GPIO26 | mặc định active-low |
| Nút nhấn tại chỗ | GPIO27 | INPUT_PULLUP, nhấn xuống GND |
| Buzzer | GPIO32 | tùy chọn |
| LED cảnh báo | GPIO2 | LED onboard |

> Dùng GPIO34/35 (ADC1) vì ADC2 không đọc được khi WiFi đang bật.
> Không cấp nguồn relay bằng chân 3V3 của ESP32; dùng nguồn rời.

## 2. Thư viện (Arduino IDE Library Manager)

- Adafruit DHT sensor library + Adafruit Unified Sensor
- BH1750 (by claws)
- PubSubClient
- ArduinoJson (v6 hoặc v7)

Board: **ESP32 Dev Module**.

## 3. Cấu hình

1. Copy `config.local.h.example` → `config.local.h`.
2. Điền WiFi, MQTT host/user/pass.
3. Hiệu chuẩn cảm biến analog trong `config.h`:
   - `SOIL_RAW_DRY` / `SOIL_RAW_WET`: giá trị ADC khi đất khô / khi ngập nước.
   - `WATER_RAW_EMPTY` / `WATER_RAW_FULL`: giá trị ADC khi bồn rỗng / đầy.
   - Xem giá trị thô bằng lệnh Serial `status` (hoặc log `soilRaw`, `waterRaw`).

## 4. Chức năng

- Đăng ký node retained tại `campus/garden/register`.
- Heartbeat mỗi 6s tại `campus/nodes/garden-01/status` (retained).
- Telemetry mỗi 10s tại `campus/garden/data`:
  `soil_moisture`, `temperature`, `humidity`, `light_intensity`, `water_level`,
  `pump_state`, `pump_mode`, `timestamp`.
- Nhận lệnh tại `campus/control/garden-01`:
  - `pump` (`state`, `duration`, `mode`) → bật/tắt bơm, trả ACK.
  - `config` (`mode`, `soil_threshold`) → cập nhật cấu hình.
  - `mode` (`auto`/`manual`), `reboot`.
- ACK tại `campus/garden/ack` sau mỗi lệnh (Master đồng bộ trạng thái bơm).
- An toàn:
  - Tự tắt bơm sau `PUMP_MAX_SECONDS` (chặn trên `PUMP_ABSOLUTE_MAX_S`).
  - Ngắt bơm khẩn cấp khi `water_level <= WATER_CUTOFF_PERCENT` + cảnh báo
    `GARDEN_LOW_WATER`.
  - Cảnh báo `GARDEN_WATER_OVERFLOW` khi mực nước cao.
  - Cảnh báo `GARDEN_SENSOR_FAULT` khi không đọc được DHT22.
- Nút nhấn tại chỗ: đảo trạng thái bơm, chuyển sang `manual`.

## 5. Tự tưới cục bộ (tùy chọn)

Mặc định `LOCAL_AUTO_ENABLED = 0` — Master là nguồn sự thật (theo
`docs/MQTT_TOPICS.md` mục 6). Bật `1` nếu muốn node tự tưới khi mất kết nối:
đất < `soil_threshold` → bật bơm, đất ≥ `SOIL_STOP_PERCENT` → tắt, có cooldown
`PUMP_COOLDOWN_MS`.

## 6. Kiểm tra nhanh

```bash
# Xem telemetry
mosquitto_sub -h <broker> -t "campus/garden/data" -v

# Bật bơm 30s
mosquitto_pub -h <broker> -t "campus/control/garden-01" -q 1 \
  -m "{\"node_id\":\"garden-01\",\"cmd\":\"pump\",\"state\":\"on\",\"duration\":30,\"mode\":\"manual\"}"
```

Serial 115200: `help`, `status`.
