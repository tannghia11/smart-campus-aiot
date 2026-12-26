# Đấu dây `parking-01` (bãi xe RFID) — GIỮ NGUYÊN 100% như bản gốc `team/parking_esp_2`

> Không thay đổi bất kỳ dây nào so với bản gốc. Bảng chân đọc trực tiếp từ `#define`/constructor
> trong `parking_01.ino`.

| Thiết bị | Chân → ESP32 | Ghi chú |
|---|---|---|
| MFRC522 (RFID) | SS 5 · RST 22 · SCK 18 · MISO 19 · MOSI 23 | SPI mặc định của ESP32 + SS/RST riêng; 3.3V |
| LCD 20x4 (LiquidCrystal 4-bit) | RS 13 · EN 14 · D4 27 · D5 26 · D6 25 · D7 33 | RW → GND; V0 qua biến trở; 5V |
| IR cảm biến cổng VÀO | GPIO34 (chỉ INPUT) | kích LEVEL thấp |
| IR cảm biến cổng RA | GPIO35 (chỉ INPUT) | kích LEVEL thấp |
| Còi buzzer | GPIO4 | (tone() — buzzer thụ động) |
| LED đỏ (bãi đầy) | GPIO16 | qua trở |
| LED xanh (còn chỗ) | GPIO15 | qua trở |
| LED đèn sân (tự bật khi tối) | GPIO2 | qua trở 220–330Ω xuống GND; bật khi cường độ sáng < 50% | |
| Cảm biến ánh sáng LDR | AO → GPIO32 (ADC1) | `DO` (GPIO17) chỉ dùng khi `DUNG_LDR_DO=true` |
| Nút nhấn | GPIO21 → GND | `INPUT_PULLUP` + ngắt |

Nguồn: ESP32 5V/USB; GND chung. Không nối 5V vào chân GPIO.
