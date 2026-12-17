# Đấu dây Garden Node (`garden-01`, ESP32-S3-WROOM-1 N16R8)

Nguồn chân theo `config.h`. Chung GND cho ESP32, cảm biến, relay/module. **Không cấp relay/bơm từ chân 3V3 ESP32.**

> Board ESP32-S3 N16R8: **không dùng** GPIO0/3/45/46 (strapping), 19/20 (USB), 26–32 (flash/PSRAM), 35–37 (PSRAM octal), 43/44 (UART0).

## Sơ đồ nối chân

| Thiết bị | Chân module | ESP32-S3 GPIO | Nguồn / Ghi chú |
|---|---|---:|---|
| DHT22 (nhiệt độ/độ ẩm KK) | DATA | GPIO14 (`PIN_DHT`) | VCC 3.3V, GND; điện trở kéo lên 10k DATA↔3.3V |
| DHT22 | VCC / GND | — | 3.3V / GND |
| BH1750 (ánh sáng, I2C) | SDA | GPIO41 (`I2C_SDA`) | Addr 0x23 |
| BH1750 | SCL | GPIO42 (`I2C_SCL`) |  |
| BH1750 | VCC / GND | — | 3.3V / GND |
| Cảm biến độ ẩm đất (analog) | AO / OUT | GPIO1 (`PIN_SOIL`) | ADC1_CH0, đọc được khi WiFi bật; VCC 3.3–5V theo module |
| Cảm biến độ ẩm đất | VCC / GND | — | theo module / GND chung |
| Cảm biến mực nước bồn (analog) | AO / SIG | GPIO2 (`PIN_WATER_LEVEL`) | ADC1_CH1, đọc được khi WiFi bật |
| Cảm biến mực nước | VCC / GND | — | theo module / GND chung |
| Relay máy bơm | IN | GPIO21 (`PIN_RELAY_PUMP`) | `RELAY_ACTIVE_LOW=true` → LOW = BẬT bơm |
| Relay | VCC / GND | — | VCC 5V nguồn rời, GND chung ESP32 |
| Máy bơm | COM / NO | — | Nối nguồn bơm qua tiếp điểm relay (cách ly ESP32) |
| Nút nhấn tại chỗ | 1 chân | GPIO40 (`PIN_BTN_PUMP`) | `INPUT_PULLUP`, nhấn = LOW |
| Nút nhấn | chân còn lại | GND |  |
| Buzzer (tùy chọn) | + / - | GPIO47 (`PIN_BUZZER`) / GND | Dùng transistor/driver nếu buzzer dòng lớn |
| LED cảnh báo | + (qua trở) / - | GPIO48 (`PIN_LED_ALERT`) / GND | LED onboard; board dùng WS2812 thì chỉ sáng mờ |
| Cảm biến hồng ngoại LM393 (FC-51) | DO / OUT | GPIO38 (`PIN_IR`) | `IR_ACTIVE_LOW=true` → LOW = có vật cản; VCC 3.3–5V, GND chung; chân **AO để trống** |
| Nút nhấn chuyển trang LCD | 1 chân | GPIO39 (`PIN_BTN_LCD`) | `INPUT_PULLUP`, nhấn = LOW (chân còn lại xuống GND) |
| LCD 16x2 + module I2C PCF8574 | SDA | GPIO41 (`I2C_SDA`) | chung bus với BH1750; địa chỉ 0x27 hoặc 0x3F |
| LCD 16x2 + I2C | SCL | GPIO42 (`I2C_SCL`) |  |
| LCD 16x2 + I2C | VCC / GND | — | VCC 5V (đèn nền sáng đủ) hoặc 3.3V nếu module chạy được; GND chung ESP32 |

## Nạp code

- Board: **ESP32S3 Dev Module** (`esp32:esp32:esp32s3`) — không phải classic ESP32.
- Flash Size **16MB**, PSRAM **OPI PSRAM**, Flash Mode **QIO 80MHz**.
- Board 1 cổng USB-C: bật **USB CDC On Boot = Enabled** để Serial Monitor 115200 hiện log.
- Board 2 cổng USB-C: cắm cổng **UART** (có chip USB-UART), để CDC = Disabled.

## Lưu ý

- Analog: trên S3 **chỉ GPIO1–10 là ADC1** (đọc được khi WiFi bật); GPIO11–20 là ADC2 (hỏng khi WiFi bật). GPIO34/35 của board classic ESP32 **không phải chân ADC trên S3**.
- Bốn số hiệu chuẩn `SOIL_RAW_*` / `WATER_RAW_*` trong `config.h` phải đo lại trên board S3 này (lệnh Serial `status` in giá trị thô).
- **Chân để dành cho camera (dùng sau)**: GPIO4–13, 15–18. Các chân 14/21/38/39 là chân SD trên board S3-CAM — cắm thẻ SD thì phải dời DHT/relay/IR/nút LCD.
- Bus I2C dùng chung: BH1750 `0x23`, LCD PCF8574 `0x27`/`0x3F` (không trùng). Module LCD thường có điện trở kéo lên 5V trên SDA/SCL - nếu ESP32-S3 không nhận (S3 không chịu được 5V): cấp LCD bằng 3.3V hoặc gỡ/đổi trở kéo lên 3.3V.
- LM393 có biến trở chỉnh ngưỡng: vặn cho LED báo trên module tắt khi không có vật, bật (hoặc OUT xuống LOW) khi đưa tay lại gần ~2–10cm. Kiểm tra bằng Serial 115200: lệnh `status` in `ir=0/1`.
- Hiệu chuẩn trong `config.h`: `SOIL_RAW_DRY`, `SOIL_RAW_WET`, `WATER_RAW_EMPTY`, `WATER_RAW_FULL`. Xem giá trị thô bằng Serial 115200 lệnh `status`.
- An toàn bơm: tự tắt sau `PUMP_MAX_SECONDS` (mặc định 60s), ngắt khẩn cấp khi `water_level <= WATER_CUTOFF_PERCENT`.
- Mặc định `LOCAL_AUTO_ENABLED=0` (Master điều khiển). Bật `1` nếu muốn node tự tưới khi mất kết nối.
