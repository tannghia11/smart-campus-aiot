# Đấu dây `pool-01` (hồ bơi PID) — GIỮ NGUYÊN 100% như bản gốc `team/code_swimming_pool`

> Không thay đổi bất kỳ dây nào so với bản gốc. Bảng chân đọc từ khai báo `pin_*`/`#define`
> trong `pool_01.ino` (ESP32-S3).

| Thiết bị | Chân ESP32-S3 | Ghi chú |
|---|---:|---|
| Cảm biến cửa E3F | GPIO4 | kích LOW khi có người ở cổng |
| Cảm biến vòi tắm E18 | GPIO5 | kích LOW khi có người tắm |
| Relay bơm mini 5V (vòi sen) | GPIO6 | bật HIGH (`RELAY_ON`) |
| Servo MG90S (cổng) | GPIO7 | 50Hz, 500–2400µs; đóng 0°, mở 90° |
| HC-SR04 Trig | GPIO15 | |
| HC-SR04 Echo | GPIO16 | qua cầu phân áp 1k/2k |
| PWM MOSFET bơm 12V R385 | GPIO17 | LEDC/ESP32PWM 5000Hz, 8-bit |
| OLED SSD1306 0.96" (0x3C) | SDA 8 · SCL 9 | I2C |
| Nút 1 — đổi AUTO/MANUAL | GPIO10 → GND | INPUT_PULLUP |
| Nút 2 — bơm PWM 12V (MANUAL) | GPIO11 → GND | INPUT_PULLUP |
| Nút 3 — bơm mini 5V (MANUAL) | GPIO12 → GND | INPUT_PULLUP |
| Nút 4 — tăng Setpoint | GPIO13 → GND | INPUT_PULLUP |
| LED RGB onboard | GPIO48 & GPIO38 | tắt định kỳ (`neopixelWrite`) |

Nguồn: ESP32-S3 5V/USB; bơm R385 dùng nguồn 12V riêng qua MOSFET (GND chung); không cấp
bơm từ chân 3V3.
