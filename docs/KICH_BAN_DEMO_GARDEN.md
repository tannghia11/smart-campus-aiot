# Kịch bản demo Garden Node (`garden-01`, ESP32-S3-CAM N16R8)

> **Muốn demo theo thứ tự hệ thống (master → garden → classroom → parking/pool):**
> xem [`KICH_BAN_DEMO_MASTER_GARDEN.md`](KICH_BAN_DEMO_MASTER_GARDEN.md) +
> prompt từng bước `PROMPT_DEMO_THEO_TU_TU.md`. File này là 8 màn chi tiết riêng của node garden.

Mục tiêu: chạy hết 7 màn trong ~15–20 phút, mỗi màn có một thứ "thú vị" để xem và một
bằng chứng (ảnh / dòng Serial / tin nhắn MQTT) để chụp lại làm minh chứng báo cáo.

Chuẩn bị: board đã nạp `firmware/garden_01/garden_01.ino` (ESP32S3 Dev Module, 16MB,
OPI PSRAM, QIO 80MHz), Serial Monitor **115200** mở sẵn, web Smart Garden mở trên
`https://smartcampus-orpin-two.vercel.app/` (trang Smart Garden), cốc nước + thau nước
nhỏ để "làm mưa", tay trần để vẫy trước IR, đèn flash điện thoại.

| # | Màn | Thao tác | Xem gì | Bằng chứng |
|---|---|---|---|---|
| 0 | Khởi động | Cắm nguồn, nhấn RST | Serial: `===== SMART GARDEN NODE v1.2.0 =====` → `[LCD] LCD 16x2 I2C tai dia chi 0x27` → `[WiFi] Da ket noi, IP=...` → `[MQTT] Da ket noi broker` → `REGISTER -> ...` | ảnh Serial + dòng trên LCD |
| 1 | Vườn tự giới thiệu | Bấm nút GPIO39 3 lần (nhấn ngắn) | LCD đổi trang 1 → 2 → 3 → 4; Serial in `[LCD] Trang 2/4: IR + KET NOI` ... | ảnh 4 trang LCD |
| 2 | Khóa trang | Giữ nút GPIO39 ~1.5s | Serial: `[LCD] Tu dong xoay trang: TAT`; LCD đứng yên ở trang đang xem. Giữ lần nữa để bật lại | Serial |
| 3 | "Chào khách" | Đứng cách cảm biến IR 2–10cm, vẫy tay (nếu LED module sáng liên tục, vặn biến trở trên LM393 chậm lại) | Buzzer bíp 1 tiếng, LCD **tự nhảy sang trang 2 (`IR:CO`)** 4s rồi về trang cũ; Serial `[SYS] ... ir=1` | ảnh LCD `IR:CO` + quay video ngắn |
| 4 | Nóng lên → quạt tự chạy | (a) Hơ tay/đưa sát nguồn nhiệt vào DHT (hoặc dùng máy sấy tóc để xa khoảng 30–50cm) cho T vượt 32°C; mở trang 3 LCD (`M:AUTO QUAT:...`) | Quạt relay bật, **buzzer bíp 2 tiếng**, **LED GPIO48 sáng**, Serial in `ACK: Tu dong: bat quat (T=...)`, alert `GARDEN_HIGH_TEMP` trên web; bỏ nguồn nhiệt, T ≤ 30°C → quạt tự tắt + LED tắt | ảnh LCD `QUAT:AUTO/MAN` + video quạt quay + ảnh alert |
| 4b | Bật quạt từ web/MQTT | Gửi `{"cmd":"fan","state":"on","duration":60}` (mosquitto_pub hoặc sau này thêm nút trên web) | Quạt chạy đúng 60s rồi tự tắt, ACK `Da bat quat 60s (thu cong)`, `fan_reason: manual` trong telemetry | ảnh ACK + ảnh telemetry |
| 5 | Hạn hán & cơn mưa | (a) Rút cảm biến đất ra khỏi chậu/để khô → xem trang 1 `S..%`; (b) cắm đầu dò vào cốc nước; (c) trên web bấm bơm 30s | (a) `S` giảm; (b) `S` tăng vọt; (c) trang 1 nhảy `P:ON` → hết 30s `P:OFF`, web nhận `ACK: Bom da tu tat` | ảnh LCD + ảnh web |
| 6 | Cạn nước – an toàn | Nhấc cảm biến mực nước ra khỏi nước (hoặc làm ướt → mực đo ≤ 25%), bấm bơm trên web | Bơm **không bật**, web báo `TU CHOI: muc nuoc qua thap`, có alert `GARDEN_LOW_WATER` | ảnh alert trên web |
| 7 | Nút tại chỗ + rút mạng | (a) Bấm nút GPIO40 (nút bơm); (b) Rút/router tắt WiFi 20s rồi bật lại | (a) Bơm đảo trạng thái, ACK báo `manual`; (b) trang 4: `WIFI:-- MQTT:--` → tự about 10s lại `WIFI:OK`, `MQTT:OK` sau khi có mạng | ảnh trang 4 lúc mất mạng |
| 8 | Mất Internet → master ESP điều khiển bằng ESP-NOW (cần board `master_01`) | Ngắt Internet NHƯNG GIỮ ROUTER SỐNG ~30s; Serial gateway in `CHE DO OFFLINE`; làm khô cảm biến đất | Gateway tự gửi `BAT bom 60s (ESP-NOW)` theo MAC, bơm chạy thật dù web không truy cập được; bật lại Internet → `TRA QUYEN dieu phoi cho backend` | ảnh Serial gateway 2 mốc + video bơm chạy |

## Chơi thêm (không bắt buộc, nếu còn thời gian)

- **Đoán số**: đoán `soilRaw` sau khi tưới — đọc giá trị thô bằng Serial gõ `status`, ai đoán
  gần hơn thì thắng. (Cũng là cách lấy số để hiệu chuẩn `SOIL_RAW_*`, `WATER_RAW_*`.)
- **Nghe broker**: trên máy tính `mosquitto_sub -h <broker> -p 8883 -u <user> -P <pass> -t "campus/garden/#" -v`
  rồi vẫy tay trước IR → thấy `"ir_detected": true` trong gói `campus/garden/data` (10s/lần)
  và `campus/nodes/garden-01/status`.
- **Đèn báo**: `PIN_LED_ALERT` GPIO48 là WS2812 trên đa số board — `digitalWrite` chỉ làm nó
  sáng mờ, không phải lỗi.

## Sau này: bật camera **OV3660** (có sẵn trên board ESP32-S3-CAM N16R8)

- **Cảm biến: OV3660** (3 MP, tối đa 2048x1536, chỉ xuất **JPEG** qua `esp_camera`).
- Chân camera (DVP + XCLK/SIOD/SIOC/PCLK/VSYNC/HREF): **GPIO4–13, 15–18** — firmware hiện
  **không dùng** chân nào trong số này (IR đã dời sang GPIO38, nút LCD sang GPIO39).
  *Lưu ý: map chân này đúng với board S3-CAM kiểu Freenove/Goouuu; trước khi code camera phải
  đối chiếu lại đúng board của bạn (tên in trên silkscreen).*
- Thư viện: core ESP32 3.3.8 **không kèm** `esp_camera` dù có ví dụ `CameraWebServer`
  → cài **esp32-camera (Espressif)** trong Library Manager rồi `#include "esp_camera.h"`.
- Thông số khởi tạo gợi ý cho N16R8 + OV3660:
  `pin_d0..d7, xclk=GPIO15, siod=GPIO4, sioc=GPIO5, pclk=GPIO13, vsync=GPIO6, href=GPIO7`;
  `xclk_freq_hz = 20 MHz` (OV3660 đôi khi phải hạ 16 MHz nếu ảnh nhiễu); `pixel_format = PIXFORMAT_JPEG`;
  `frame_size = FRAMESIZE_SVGA` (hoặc UXGA khi cần); `jpeg_quality = 12`;
  `fb_count = 2`, `fb_location = CAMERA_FB_IN_PSRAM`, `grab_mode = CAMERA_GRAB_LATEST` (OPI PSRAM 8MB dư sức).
- Xung đột cần nhớ: 14 (DHT), 21 (relay), 38 (IR), 39 (nút LCD) là chân **thẻ SD** — nếu
  muốn ghi ảnh vào thẻ SD thì dời các chân này trước.
- Kịch bản nâng cấp: mỗi lần IR phát hiện người → chụp 1 ảnh JPEG, đẩy lên Server/Web
  (hoặc MQTT base64) kèm `ir_detected`; xem ảnh trong trang Smart Garden.

## Checklist tự chấm

- [ ] Serial có banner + `[LCD] ... 0x27` + `[WiFi] Da ket noi` + `[MQTT] Da ket noi broker`
- [ ] Nút GPIO39 đổi đủ 4 trang, giữ 1.5s bật/tắt auto xoay
- [ ] Vẫy tay: bíp + LCD nhảy trang IR 4s
- [ ] Nóng DHT quá 32°C → quạt tự bật + buzzer bíp 2 tiếng + LED GPIO48 sáng + ACK + alert `GARDEN_HIGH_TEMP`; nguội về ≤ 30°C → quạt tự tắt + LED tắt
- [ ] Lệnh `cmd:"fan"` bật quạt đúng duration rồi trả về auto
- [ ] Bơm chạy 30s từ web rồi tự tắt, có ACK
- [ ] Mực nước thấp: chặn bơm + alert `GARDEN_LOW_WATER`
- [ ] Nút GPIO40 đảo bơm + `manual`
- [ ] Mất WiFi → `WIFI:-- MQTT:--` → tự kết nối lại
- [ ] Trên broker có `campus/garden/register` (retained), `campus/nodes/garden-01/status`, `campus/garden/data` với `ir_detected`
