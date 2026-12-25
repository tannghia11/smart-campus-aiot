# Đấu dây `parking-02` (cảnh báo cháy/khí) — GIỮ NGUYÊN 100% như bản gốc `team/parking_esp_1`

> Không thay đổi bất kỳ dây nào so với bản gốc. Bảng chân đọc từ `#define` trong
> `parking_02.ino`.

| Thiết bị | Chân → ESP32 | Ghi chú |
|---|---|---|
| TFT ILI9341 2.4" | CS 17 · RST 22 · DC 21 · MOSI 13 · SCK 15 | SPI VSPI (`SPIClass(VSPI)`); VCC 3.3–5V theo module, LED backlight |
| DHT11 | DATA 14 | điện trở kéo lên 10k lên 3.3V |
| MQ-2 (cảm biến khí) | AO 34 (chỉ INPUT, ADC) | ngưỡng `GAS_THRESHOLD 600` |
| Cảm biến lửa | DO 35 (chỉ INPUT) | kích LOW khi có lửa (`FLAME_ACTIVE_LEVEL LOW`) |
| Còi buzzer | GPIO25 | `BUZZER_ON LOW` (giữ đúng logic bản gốc) |

Nguồn: ESP32 5V/USB; GND chung. GPIO34/35 là input-only (đúng thiết kế bản gốc).


## LED trạng thái (thêm theo DOI.ino)
| LED | GPIO | Trạng thái |
|---|---|---|
| LED xanh (LED_GREEN) | 26 | Sáng khi AN TOÀN (không cháy, không khí gas) |
| LED đỏ (LED_RED) | 27 | Sáng khi CẢNH BÁO (lửa hoặc gas > ngưỡng) |

Nối: GPIO26 → trở 220Ω → LED xanh (+) → GND; GPIO27 → trở 220Ω → LED đỏ (+) → GND.
