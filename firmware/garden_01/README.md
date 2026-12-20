# Smart Garden Node (`garden-01`)

Firmware **ESP32-S3-WROOM-1 N16R8** (board ESP32-S3-CAM) cho phân hệ **Smart Garden**,
khớp hợp đồng MQTT backend và web: `https://smartcampus-orpin-two.vercel.app/`
(trang Smart Garden). **v1.2.0: đã bỏ cảm biến ánh sáng BH1750, thêm quạt thông gió
qua relay kênh 2 (tự bật theo nhiệt độ/độ ẩm + điều khiển thủ công qua MQTT).**
**v1.2.1: thêm ESP-NOW link (`espnow_link.cpp`) — nhận lệnh trực tiếp từ master
gateway `firmware/master_01/` theo MAC khi mất MQTT (kien trúc lai, xem
`docs/MQTT_TOPICS.md` muc 11).**

## 1. Phần cứng

| Thành phần | Chân ESP32-S3 | Ghi chú |
|---|---:|---|
| DHT11 (mặc định) hoặc DHT22 | GPIO14 | pull-up 10k lên 3V3; đổi loại bằng `DHT_TYPE` trong `config.h` (hoặc `config.local.h`) |
| Cảm biến độ ẩm đất | GPIO1 | analog, **ADC1_CH0** |
| Cảm biến mực nước bồn | GPIO2 | analog, **ADC1_CH1** |
| Relay máy bơm | GPIO21 | `RELAY_ACTIVE_LOW=true` (LOW = bật) |
| **Relay quạt thông gió (mới v1.2.0)** | **GPIO11** | `RELAY_FAN_ACTIVE_LOW=true` (LOW = bật); tự ON khi T ≥ `FAN_TEMP_ON` (32°C) hoặc H ≥ `FAN_HUM_ON` (80%) |
| Nút nhấn tại chỗ | GPIO40 | INPUT_PULLUP, nhấn xuống GND |
| **Buzzer thụ động (passive)** | GPIO47 | phát tiếng qua **LEDC PWM** (`buzzer.cpp`); bíp 1 tiếng khi IR thấy người, bíp 2 tiếng khi quạt tự bật do nóng |
| **LED báo quạt (LED thường)** | GPIO48 | sáng khi quạt đang chạy, tắt khi quạt dừng (`digitalWrite` trực tiếp) |
| Cảm biến hồng ngoại LM393 (FC-51) | DO → GPIO38 | `IR_ACTIVE_LOW=true`: LOW = có vật cản/người; chân AO để trống |
| Nút nhấn chuyển trang LCD | GPIO39 → GND | INPUT_PULLUP, nhấn = LOW |
| LCD 16x2 + module I2C PCF8574 | SDA 41 / SCL 42 | chung bus I2C với BH1750; tự dò địa chỉ 0x27 hoặc 0x3F |

> Trên S3 **chỉ GPIO1–10 là ADC1** (chạy được khi WiFi bật); GPIO11–20 là ADC2 (không đọc được khi WiFi bật).
> Đừng dùng GPIO0/3/45/46 (strapping), 19/20 (USB), 26–32 (flash/PSRAM), **35–37 (PSRAM octal của N16R8)**, 43/44 (UART0).
> Cảm biến/bơm nối đất chung với ESP32; không cấp nguồn relay từ 3V3 ESP32.

## 2. Thư viện (Arduino IDE)

- Adafruit DHT sensor library + Adafruit Unified Sensor
- PubSubClient
- ArduinoJson (v6 hoặc v7)

LCD I2C và cảm biến LM393 **không cần thư viện thêm**: driver PCF8574 tự viết trong `lcd_manager.cpp` (4-bit), LM393 đọc bằng `digitalRead`.

### Màn hình LCD 16x2 (4 trang, có nút nhấn chuyển trang)

| Trang | Dòng 1 | Dòng 2 |
|---|---|---|
| 1 CẢM BIẾN | `T:25.0C H:65%` | `S45% W80% P:ON` |
| 2 IR + KẾT NỐI | `IR:CO WIFI:OK` | `MQTT:OK PUMP:OFF` |
| 3 CHẾ ĐỘ + QUẠT | `M:AUTO QUAT:AUTO` | `Nguong:30% P:OFF` |
| 4 MẠNG | `IP:192.168.1.13` | `RSSI:-58 up:3m` |

- **Nút nhấn GPIO39** (nối xuống GND):
  - **nhấn ngắn** → sang trang kế tiếp (xoay vòng 4 trang), Serial in `[LCD] Trang 2/4: IR + KET NOI`.
  - **nhấn giữ ≥1.2s** → bật/tắt tự động xoay trang (mặc định bật, 2.5s/trang; `LCD_AUTO_ROTATE` trong `config.h`).
- **IR phát hiện người**: LCD **tự nhảy sang trang 2 (IR)** trong 4s (`LCD_PEEK_MS`) và buzzer thụ động bíp 1 tiếng ngắn 80ms (LEDC 2 kHz; `LCD_BUZZER_MS`, đặt 0 để tắt) rồi quay lại trang đang xem.
- **LED GPIO48 = đèn báo quạt**: sáng khi quạt đang chạy (auto hoặc manual), tắt khi quạt dừng.
- `IR:CO` / `IR:KHONG` = cảm biến LM393 phát hiện vật cản/người.
- Giá trị chưa đọc được hiển thị `--` (DHT lỗi, analog chưa có).
- Không tìm thấy LCD trên bus I2C thì firmware chỉ in `[LCD] Khong thay module I2C` ra Serial và chạy tiếp bình thường.
- Telemetry `campus/garden/data` và heartbeat có thêm trường `ir_detected` (true/false).

> **Chân để dành cho camera (dùng sau)**: GPIO4–13, 15–18 (DVP + XCLK/SIOD/SIOC/PCLK/VSYNC/HREF). Các chân 14, 21, 38, 39 là chân thẻ SD trên board S3-CAM — nếu sau này cắm thẻ SD thì phải dời DHT(14), relay(21), IR(38), nút LCD(39).

Board: **ESP32S3 Dev Module** (`esp32:esp32:esp32s3`), không phải board classic ESP32.

| Mục Tools | Giá trị |
|---|---|
| Board | ESP32S3 Dev Module |
| Flash Size | 16MB (64MB) |
| PSRAM | **OPI PSRAM** (N16R8 là PSRAM octal) |
| Flash Mode | QIO 80MHz |
| Partition Scheme | Default 4MB (hoặc 16MB) |
| **USB CDC On Boot** | Enabled (khuyên dùng): log in ra **cả** USB CDC (GPIO19/20) **và** UART0 (GPIO43/44, chip CH340/CP2102) nhờ `log_port.cpp` — cắm cổng nào, để Enabled hay Disabled đều thấy log trên Serial Monitor 115200 |

## Gỡ lỗi Serial

- Sau khi nạp, ROM in `ESP-ROM:esp32s3-...` rồi `entry 0x403c88b8` — đó là bootloader (Arduino tắt log bootloader). Phần **app** bắt đầu bằng `===== SMART GARDEN NODE v1.1.0 =====`.
- Mỗi 5s in `[SYS] up=..s wifi=.. mqtt=.. ip=.. heap=.. lcd=.. ir=..` (tắt bằng cách đặt `SERIAL_STATUS_MS 0`). Thấy dòng này = app đang chạy sống; không thấy = sai cổng Serial / board bị reset liên tục.
- Nhấn nút **RST** sau khi mở Serial Monitor 115200 (cổng USB-CDC đôi khi cần host mở sẵn mới nhận).
- `[LCD] Bus I2C bi ket (SDA/SCL = LOW)` = module LCD kéo bus xuống thấp → kiểm tra dây/cấp nguồn LCD; firmware bỏ qua LCD và vẫn chạy.

## 3. Cấu hình

1. Copy `config.local.h.example` → `config.local.h` (điền WiFi/MQTT).
2. Hiệu chuẩn analog trong `config.h`:
   - `SOIL_RAW_DRY` / `SOIL_RAW_WET` (đất khô / ngập nước).
   - `WATER_RAW_EMPTY` / `WATER_RAW_FULL` (bồn rỗng / đầy).
3. Xem giá trị thô qua Serial 115200: `status`.

## 4. Hợp đồng web/backend (đã khớp)

- Register (retained): `campus/garden/register` (`node_id,name,role,zone,ip,mac,firmware`, `devices="pump,fan"`).
- Heartbeat 6s (retained): `campus/nodes/garden-01/status` (có `pump_state`, `pump_mode`, `fan_state`, `soil_moisture`, `water_level`).
- Telemetry 10s: `campus/garden/data` với các field web dùng:
  `soil_moisture`, `temperature`, `humidity`, `water_level`, `pump_state`, `pump_mode`, `fan_state`, `fan_reason` (`auto|manual`), `timestamp` (+ `node_id/zone`).
  - **v1.2.0: không còn field `light_intensity`** (đã bỏ BH1750); backend vẫn chạy bình thường vì field này là tùy chọn (nullable).
- Điều khiển từ web (`/api/garden/control` -> `campus/control/garden-01`):
  - `{"cmd":"pump","state":"on|off","duration":30,"mode":"auto|manual"}` (web gửi khi bơm/toggle)
  - `{"cmd":"fan","state":"on|off","duration":60}` **(mới v1.2.0)** — bật/tắt quạt thủ công trong `duration` giây (mặc định 60s, tối đa `FAN_MANUAL_MAX_S`=600s); hết giờ quạt quay lại chế độ tự động theo DHT
  - `{"cmd":"config","mode":"auto|manual","soil_threshold":30}` (web gửi khi đổi Auto/Manual/ngưỡng)
  - `{"cmd":"reboot"}`
- ACK sau mọi lệnh: `campus/garden/ack` `{node_id,pump_state,message,timestamp}`.
- Cảnh báo: `campus/garden/alert` (`GARDEN_LOW_WATER`, `GARDEN_WATER_OVERFLOW`, `GARDEN_SENSOR_FAULT`, **`GARDEN_HIGH_TEMP` mới v1.2.0** khi T ≥ ngưỡng bật quạt).

## 4b. Quạt thông gió (output thứ 2, mới v1.2.0)

- Relay kênh 2 trên **GPIO11**, cùng nguyên lý với relay bơm (`RELAY_FAN_ACTIVE_LOW=true` → LOW = bật).
- **Tự động (mặc định)**: `T ≥ FAN_TEMP_ON` (32°C) **hoặc** `H ≥ FAN_HUM_ON` (80%) → bật; `T ≤ FAN_TEMP_OFF` (30°C) **và** `H ≤ FAN_HUM_OFF` (76%) → tắt (hysteresis tránh bật/tắt liên tục).
- Giữ mỗi trạng thái tối thiểu `FAN_MIN_TOGGLE_MS` (30s); DHT lỗi thì không tự quyết.
- **Thủ công**: lệnh MQTT `cmd:"fan"` (như trên); khi hết giờ hen, quạt trở về chế độ tự động. Sau khi người dùng tắt tay, auto bị "ngủ" `FAN_MIN_TOGGLE_MS` trước khi được bật lại.
- Bật tắt tự động đều gửi ACK + telemetry để web/backend đồng bộ (`fan_state`, `fan_reason`).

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

# Bật quạt 120s (mới v1.2.0)
mosquitto_pub -h <broker> -p 8883 -t "campus/control/garden-01" \
  -m '{"node_id":"garden-01","cmd":"fan","state":"on","duration":120}'
```
