# Smart Garden Node (`garden-01`)

Firmware ESP32 cho phân hệ **Smart Garden**, khớp hợp đồng MQTT backend và web:
`https://smartcampus-orpin-two.vercel.app/` (trang Smart Garden).

## 1. Phần cứng

| Thành phần | Chân ESP32 | Ghi chú |
|---|---:|---|
| DHT22 (nhiệt độ/độ ẩm) | GPIO4 | pull-up 10k lên 3V3 |
| BH1750 (ánh sáng) | SDA 21 / SCL 22 | I2C, địa chỉ 0x23 |
| Cảm biến độ ẩm đất | GPIO34 | analog, ADC1 (input-only) |
| Cảm biến mực nước bồn | GPIO35 | analog, ADC1 (input-only) |
| Relay máy bơm | GPIO26 | `RELAY_ACTIVE_LOW=true` (LOW = bật) |
| Nút nhấn tại chỗ | GPIO27 | INPUT_PULLUP, nhấn xuống GND |
| Buzzer | GPIO32 | tùy chọn |
| LED cảnh báo | GPIO2 | LED onboard |

> Dùng GPIO34/35 (ADC1) vì ADC2 xung đột WiFi. Không cấp nguồn relay từ 3V3 ESP32.

## 2. Thư viện (Arduino IDE)

- Adafruit DHT sensor library + Adafruit Unified Sensor
- BH1750 (by claws)
- PubSubClient
- ArduinoJson (v6 hoặc v7)

Board: **ESP32 Dev Module**.

## 3. Cấu hình

1. Copy `config.local.h.example` → `config.local.h` (điền WiFi/MQTT).
2. Hiệu chuẩn analog trong `config.h`:
   - `SOIL_RAW_DRY` / `SOIL_RAW_WET` (đất khô / ngập nước).
   - `WATER_RAW_EMPTY` / `WATER_RAW_FULL` (bồn rỗng / đầy).
3. Xem giá trị thô qua Serial 115200: `status`.

## 4. Hợp đồng web/backend (đã khớp)

- Register (retained): `campus/garden/register` (`node_id,name,role,zone,ip,mac,firmware`).
- Heartbeat 6s (retained): `campus/nodes/garden-01/status` (có `pump_state`, `pump_mode`, `soil_moisture`, `water_level`).
- Telemetry 10s: `campus/garden/data` với các field web dùng:
  `soil_moisture`, `temperature`, `humidity`, `light_intensity`, `water_level`, `pump_state`, `pump_mode`, `timestamp` (+ `node_id/zone`).
- Điều khiển từ web (`/api/garden/control` -> `campus/control/garden-01`):
  - `{"cmd":"pump","state":"on|off","duration":30,"mode":"auto|manual"}` (web gửi khi bơm/toggle)
  - `{"cmd":"config","mode":"auto|manual","soil_threshold":30}` (web gửi khi đổi Auto/Manual/ngưỡng)
  - `{"cmd":"reboot"}`
- ACK sau mọi lệnh: `campus/garden/ack` `{node_id,pump_state,message,timestamp}` (backend đồng bộ trạng thái bơm).
- Cảnh báo: `campus/garden/alert` (`GARDEN_LOW_WATER`, `GARDEN_WATER_OVERFLOW`, `GARDEN_SENSOR_FAULT`).

## 5. An toàn

- Tự tắt bơm sau `PUMP_MAX_SECONDS` (mặc định 60s), trần `PUMP_ABSOLUTE_MAX_S` (300s).
- Ngắt bơm khẩn cấp khi `water_level <= WATER_CUTOFF_PERCENT` (25%) + alert + ACK.
- Bơm `on` bị từ chối khi mực nước thấp.
- Nút nhấn GPIO27: đảo bơm và chuyển sang `manual` (có kiểm tra hết nước).
- Mọi lần bơm tự tắt/đổi trạng thái cục bộ đều gửi ACK để backend đồng bộ.

## 6. Tự tưới cục bộ (tùy chọn)

Mặc định `LOCAL_AUTO_ENABLED=0` (Master/web là nguồn quyết định). Bật `1` để node tự tưới khi mất kết nối:
đất < `soil_threshold` → bật bơm, đất ≥ `SOIL_STOP_PERCENT` → tắt, cooldown `PUMP_COOLDOWN_MS`.

## 7. Kiểm tra nhanh

```bash
mosquitto_sub -h <broker> -p 8883 -t "campus/garden/#" -v
mosquitto_sub -h <broker> -p 8883 -t "campus/nodes/garden-01/status" -v

# Bật bơm 30s (giống web)
mosquitto_pub -h <broker> -p 8883 -t "campus/control/garden-01" \
  -m '{"node_id":"garden-01","cmd":"pump","state":"on","duration":30,"mode":"manual"}'

# Đổi Auto + ngưỡng (giống web)
mosquitto_pub -h <broker> -p 8883 -t "campus/control/garden-01" \
  -m '{"node_id":"garden-01","cmd":"config","mode":"auto","soil_threshold":35}'
```
