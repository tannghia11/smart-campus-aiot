# Đấu dây Garden Node (`garden-01`, ESP32-S3-WROOM-1 N16R8) — v1.2.0

Nguồn chân theo `config.h`. Chung GND cho ESP32, cảm biến, relay/module.
**Không cấp nguồn relay/bơm/quạt từ chân 3V3 ESP32.**

> Board ESP32-S3 N16R8: **không dùng** GPIO0/3/45/46 (strapping), 19/20 (USB),
> 26–32 (flash/PSRAM), 35–37 (PSRAM octal), 43/44 (UART0).

## 1. Bảng nối chân đầy đủ

### 1.1 Cảm biến

| Thiết bị | Chân module | ESP32-S3 GPIO | Nguồn / Ghi chú |
|---|---|---:|---|
| DHT11 hoặc DHT22 (nhiệt độ/độ ẩm KK) | DATA | GPIO14 (`PIN_DHT`) | VCC 3.3V, GND; điện trở kéo lên 10k DATA↔3.3V |
| Cảm biến độ ẩm đất (analog) | AO / OUT | GPIO1 (`PIN_SOIL`) | **ADC1_CH0** — đọc được khi WiFi bật; VCC 3.3–5V theo module |
| Cảm biến mực nước bồn (analog) | AO / SIG | GPIO2 (`PIN_WATER_LEVEL`) | **ADC1_CH1** — đọc được khi WiFi bật |
| Cảm biến hồng ngoại LM393 (FC-51) | DO / OUT | GPIO38 (`PIN_IR`) | `IR_ACTIVE_LOW=true` → LOW = có vật/người; VCC 3.3–5V, GND chung; chân **AO để trống** |

### 1.2 Relay và thiết bị công suất (2 kênh)

Dùng 1 module **relay 2 kênh 5V** (opto cách ly, kích mức LOW): kênh 1 = bơm, kênh 2 = quạt.

| Thiết bị | Chân module | ESP32-S3 GPIO | Nguồn / Ghi chú |
|---|---|---:|---|
| **Relay kênh 1 — máy bơm** | IN1 | GPIO21 (`PIN_RELAY_PUMP`) | `RELAY_ACTIVE_LOW=true` → **LOW = BẬT bơm** |
| **Relay kênh 2 — quạt thông gió** (mới v1.2.0) | IN2 | GPIO11 (`PIN_RELAY_FAN`) | `RELAY_FAN_ACTIVE_LOW=true` → **LOW = BẬT quạt** |
| Module relay 2 kênh | VCC | — | **5V nguồn rời** (không lấy 3V3 ESP32) |
| Module relay 2 kênh | GND | — | GND chung với ESP32 (bắt buộc) |
| Máy bơm | COM / NO kênh 1 | — | Nguồn bơm đi **qua tiếp điểm**: (+) nguồn bơm → COM, NO → (+) bơm; (–) bơm về nguồn (–) |
| Quạt 5V/12V | COM / NO kênh 2 | — | Như bơm: (+) nguồn quạt → COM, NO → (+) quạt |

```
  Nguồn 5V relay ──► VCC relay module          (+) nguồn bơm ──► COM kênh 1
  GND chung     ──► GND relay module                            NO ──► (+) máy bơm
  GPIO21        ──► IN1 (bơm)                   (–) máy bơm ────► (–) nguồn bơm
  GPIO11        ──► IN2 (quạt)

  (Tương tự kênh 2 cho quạt: (+) nguồn quạt → COM, NO → (+) quạt)
```

**Quy tắc an toàn:**
- Dòng bơm/quạt **không bao giờ** đi qua ESP32 — chỉ đi qua tiếp điểm COM/NO của relay.
- ESP32 và relay chỉ **chung GND**, nguồn là hai đường riêng.
- Nếu relay module là loại kích mức HIGH (kế hiếm), đổi `RELAY_ACTIVE_LOW` /
  `RELAY_FAN_ACTIVE_LOW` thành `false` trong `config.h`.

### 1.3 Nút nhấn (INPUT_PULLUP — không cần điện trở ngoài)

| Thiết bị | Chân module | ESP32-S3 GPIO | Ghi chú |
|---|---|---:|---|
| Nút bơm tại chỗ | 1 chân | GPIO40 (`PIN_BTN_PUMP`) | `INPUT_PULLUP`, nhấn = LOW; nhấn = đảo bơm + chuyển `manual` |
| Nút bơm | chân còn lại | GND |  |
| Nút chuyển trang LCD | 1 chân | GPIO39 (`PIN_BTN_LCD`) | `INPUT_PULLUP`, nhấn = LOW; nhấn ngắn = đổi trang, giữ ≥1.2s = bật/tắt auto xoay |
| Nút LCD | chân còn lại | GND |  |

> Mỗi nút 1 cặp chân riêng, không phân biệt cực. **KHÔNG nối chân GPIO lên 3.3V/5V** —
> nhấn nút sẽ nối GND, sẽ đoạn mạch đường nguồn.

### 1.4 Hiển thị và âm thanh

| Thiết bị | Chân module | ESP32-S3 GPIO | Nguồn / Ghi chú |
|---|---|---:|---|
| LCD 16x2 + module I2C PCF8574 | SDA | GPIO41 (`I2C_SDA`) | bus I2C dành riêng cho LCD (BH1750 đã gỡ từ v1.2.0); địa chỉ 0x27 hoặc 0x3F |
| LCD 16x2 + I2C | SCL | GPIO42 (`I2C_SCL`) |  |
| LCD 16x2 + I2C | VCC / GND | — | VCC 5V (đèn nền sáng đủ) hoặc 3.3V nếu module chạy được; GND chung ESP32 |
| **Buzzer thụ động** (passive) | + | GPIO47 (`PIN_BUZZER`) | Firmware phát sóng LEDC 2–2.6 kHz: bíp 1 tiếng khi IR thấy người, bíp 2 tiếng khi quạt tự bật do nóng; còi nhỏ cắm thẳng, dòng lớn thì qua transistor |
| **LED báo quạt** (LED thường) | + qua trở 220–330Ω | GPIO48 (`PIN_LED_ALERT`) | **Sáng khi quạt đang chạy**, tắt khi quạt dừng; (–) LED về GND chung |

## 2. Sơ đồ tổng hợp nhanh

| GPIO | Thiết bị | Kiểu |
|---:|---|---|
| 1 | Cảm biến đất (AO) | ADC in |
| 2 | Cảm biến mực nước (AO) | ADC in |
| 11 | Relay quạt (IN2) | Digital out, LOW = bật |
| 14 | DHT (DATA) | Digital in/out |
| 21 | Relay bơm (IN1) | Digital out, LOW = bật |
| 38 | IR LM393 (DO) | Digital in |
| 39 | Nút LCD | Digital in, pull-up |
| 40 | Nút bơm | Digital in, pull-up |
| 41 | LCD SDA | I2C |
| 42 | LCD SCL | I2C |
| 47 | Buzzer thụ động (+) | LEDC PWM out |
| 48 | LED báo quạt (+, qua trở) | Digital out |

**Chân còn để dành cho camera (dùng sau)**: GPIO4–13 (trừ 11 đã dùng cho relay quạt),
15–18. Các chân 14/21/38/39 là chân thẻ SD trên board S3-CAM — cắm thẻ SD thì phải dời
DHT/relay bơm/IR/nút LCD; GPIO11 (relay quạt) cũng nằm trong dải camera, nếu bật camera
thì dời sang GPIO17/18 hoặc dùng lại chân 47/48.

## 3. Nạp code

- Board: **ESP32S3 Dev Module** (`esp32:esp32:esp32s3`) — không phải classic ESP32.
- Flash Size **16MB**, PSRAM **OPI PSRAM**, Flash Mode **QIO 80MHz**.
- Board 1 cổng USB-C: bật **USB CDC On Boot = Enabled** để Serial Monitor 115200 hiện log.
- Board 2 cổng USB-C: cắm cổng **UART** (có chip USB-UART), để CDC = Disabled.

## 4. Lưu ý

- **Analog**: trên S3 **chỉ GPIO1–10 là ADC1** (đọc được khi WiFi bật); GPIO11–20 là ADC2
  (hỏng khi WiFi bật). GPIO11 (relay quạt) là **output digital** nên không bị ảnh hưởng.
- Bốn số hiệu chuẩn `SOIL_RAW_*` / `WATER_RAW_*` trong `config.h` phải đo lại trên board
  S3 này (lệnh Serial `status` in giá trị thô).
- LM393 có biến trở chỉnh ngưỡng: vặn cho LED báo trên module tắt khi không có vật, bật
  khi đưa tay lại gần ~2–10cm. Kiểm tra bằng Serial: lệnh `status` in `ir=0/1`.
- Buzzer **thụ động** không kêu với `digitalWrite` — firmware đã phát bằng LEDC PWM; nếu
  bạn thay bằng còi **chủ động** (active) thì chỉ kêu đúng 1 tần số cố định, vẫn dùng được.
- Hiệu chuẩn trong `config.h`: `SOIL_RAW_DRY`, `SOIL_RAW_WET`, `WATER_RAW_EMPTY`,
  `WATER_RAW_FULL`. Xem giá trị thô bằng Serial 115200 lệnh `status`.
- An toàn bơm: tự tắt sau `PUMP_MAX_SECONDS` (60s), ngắt khẩn cấp khi
  `water_level <= WATER_CUTOFF_PERCENT` (25%).
- An toàn quạt: tự bật/tắt theo `FAN_TEMP_ON/OFF`, `FAN_HUM_ON/OFF`; lệnh tay tối đa
  `FAN_MANUAL_MAX_S` (600s).
- Mặc định `LOCAL_AUTO_ENABLED=0` (Master điều khiển). Bật `1` nếu muốn node tự tưới khi
  mất kết nối.
