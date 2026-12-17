# Đấu dây Garden Node (`garden-01`, ESP32 DevKit)

Nguồn chân theo `config.h`. Chung GND cho ESP32, cảm biến, relay/module. **Không cấp relay/bơm từ chân 3V3 ESP32.**

## Sơ đồ nối chân

| Thiết bị | Chân module | ESP32 GPIO | Nguồn / Ghi chú |
|---|---|---:|---|
| DHT22 (nhiệt độ/độ ẩm KK) | DATA | GPIO4 (`PIN_DHT`) | VCC 3.3V, GND; điện trở kéo lên 10k DATA↔3.3V |
| DHT22 | VCC / GND | — | 3.3V / GND |
| BH1750 (ánh sáng, I2C) | SDA | GPIO21 (`I2C_SDA`) | Addr 0x23 |
| BH1750 | SCL | GPIO22 (`I2C_SCL`) |  |
| BH1750 | VCC / GND | — | 3.3V / GND |
| Cảm biến độ ẩm đất (analog) | AO / OUT | GPIO34 (`PIN_SOIL`) | ADC1 (chỉ input), đọc được khi WiFi bật; VCC 3.3–5V theo module |
| Cảm biến độ ẩm đất | VCC / GND | — | theo module / GND chung |
| Cảm biến mực nước bồn (analog) | AO / SIG | GPIO35 (`PIN_WATER_LEVEL`) | ADC1 (chỉ input) |
| Cảm biến mực nước | VCC / GND | — | theo module / GND chung |
| Relay máy bơm | IN | GPIO26 (`PIN_RELAY_PUMP`) | `RELAY_ACTIVE_LOW=true` → LOW = BẬT bơm |
| Relay | VCC / GND | — | VCC 5V nguồn rời, GND chung ESP32 |
| Máy bơm | COM / NO | — | Nối nguồn bơm qua tiếp điểm relay (cách ly ESP32) |
| Nút nhấn tại chỗ | 1 chân | GPIO27 (`PIN_BTN_PUMP`) | `INPUT_PULLUP`, nhấn = LOW |
| Nút nhấn | chân còn lại | GND |  |
| Buzzer (tùy chọn) | + / - | GPIO32 (`PIN_BUZZER`) / GND | Dùng transistor/driver nếu buzzer dòng lớn |
| LED cảnh báo | + (qua trở) / - | GPIO2 (`PIN_LED_ALERT`) / GND | GPIO2 là LED onboard |

## Lưu ý

- GPIO34/35: chỉ đọc analog (input-only), không có pull-up nội.
- Dùng ADC1 (GPIO32-39) để tránh xung đột WiFi với ADC2.
- Hiệu chuẩn trong `config.h`: `SOIL_RAW_DRY`, `SOIL_RAW_WET`, `WATER_RAW_EMPTY`, `WATER_RAW_FULL`. Xem giá trị thô bằng Serial 115200 lệnh `status`.
- An toàn bơm: tự tắt sau `PUMP_MAX_SECONDS` (mặc định 60s), ngắt khẩn cấp khi `water_level <= WATER_CUTOFF_PERCENT`.
- Mặc định `LOCAL_AUTO_ENABLED=0` (Master điều khiển). Bật `1` nếu muốn node tự tưới khi mất kết nối.
