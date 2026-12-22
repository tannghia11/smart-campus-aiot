# Pool Node (`pool-01`) — Hồ bơi PID

Firmware tích hợp từ `team/code_swimming_pool/` — **giữ nguyên 100% chân & kịch bản gốc**
(4 nút nhấn, PID bám setpoint, tạm dừng 3s khi chỉnh mực nước, OLED 0.96", servo cổng,
vòi sen E18/relay, HC-SR04 + lọc trung vị, RGB) — **thay ThingsBoard → MQTT EMQX Cloud**
và thêm publish/subscribe đúng hợp đồng web.

- **Node ID**: `pool-01` · **MAC nguồn**: `68:9D:D2:C1:58:4C`
- **Firmware**: v2.1.0 · Board: **ESP32-S3** · Serial 115200

## Mạng & MQTT (config.local.h)

| Mục | Giá trị |
|---|---|
| WiFi/MQTT | `WIFI_SSID`, `WIFI_PASSWORD`, `MQTT_HOST`, `MQTT_PORT 8883`, `MQTT_USER`, `MQTT_PASS` |
| Quy ước chiều cao | `POOL_HEIGHT_SCALE 10.0f` — web nhận `height_cm = mực nước bình (cm) × 10` (ghi rõ trong `note`); `POOL_TYPE_SENT "small"` |
| Register | `campus/pool/register` (retained) |
| Heartbeat 10s | `campus/nodes/pool-01/status` (retained) |
| Vào hồ | `campus/pool/entry` — khi servo **mở cửa** (cảm biến E3F): `{node_id:"pool-01", pool_type, height_cm, gate_status:"open", note:"Do muc nuoc binh x cm (he so x10)", firmware, ip, mac, rssi, uptime, free_heap}` |
| Tắm tráng | `campus/pool/shower` — khi trạng thái đổi hoặc mỗi 30s: `{person_detected: E18, sprayer_state:"on|off", trigger_mode:"auto|manual"}` |
| Lệnh web | subscribe `campus/control/pool-01`: `{"cmd":"gate","state":"open|closed"}` → servo + tự chuyển **MANUAL**; `{"cmd":"sprayer","state":"on|off"}` → relay vòi sen + **MANUAL** |

## Kịch bản giữ nguyên (không mất)

1. **4 nút nhấn** (10–13): Mode AUTO/MANUAL, bơm PWM 12V (chỉ MANUAL), bơm mini 5V vòi sen
   (chỉ MANUAL), tăng Setpoint xoay vòng (3–17 cm) → **tạm dừng cả 2 bơm 3s**.
2. **AUTO PID** bơm R385 bám mực nước setpoint (Kp/Ki/Kd, dead-band 55, hysteresis 0.2cm),
   tự ngắt khi đủ; **MANUAL** chống tràn khi nước ≥ setpoint.
3. **Servo cổng** tự mở khi E3F (che 60ms) và tự đóng sau `hold_Delay` 3s khi không còn vật.
4. **Vòi sen E18** tự bật/tắt relay mini 5V (giữ 3s, chống dội, không chạy khi đang tạm
   dừng setpoint).
5. **HC-SR04** đo 60ms/mẫu + lọc trung vị 5 mẫu → mực nước; **OLED** 4 dòng + header trạng
   thái (MODE, TB→nay hiển thị trạng thái MQTT, đếm ngược 3s); RGB tắt định kỳ.
6. Buzzer/không có — giữ nguyên phần cứng cũ (không thêm chân mới).

## Thư viện Arduino

ESP32Servo · Adafruit GFX + Adafruit SSD1306 · PubSubClient · ArduinoJson · WiFi/WiFiClientSecure (core).

## Nạp & kiểm

1. Copy `config.local.h.example` → `config.local.h`, điền WiFi/MQTT (+ có thể sửa
   `POOL_HEIGHT_SCALE`, `POOL_TYPE_SENT`).
2. Board **ESP32S3 Dev Module** (theo MAC ghi trong nguồn) hoặc đúng board thực tế.
   Nạp, Serial 115200: `=== KHOI DONG THANH CONG ===`, `[MQTT] Da ket noi EMQX broker`.
3. Web: Master thấy `pool-01` online; che E3F (người tới cửa) → servo mở + Swimming Pool có
   dòng **Lịch sử vào hồ** mới (chiều cao = mực nước × 10, Được phép/Từ chối theo ngưỡng hồ
   nhỏ trên web); E18/nút → **Lịch sử tắm tráng**; web bấm Mở/Đóng cửa hồ, Bật/Tắt vòi phun →
   board thi hành (vào MANUAL).

## Kênh dự phòng ESP-NOW (khi mất Internet, router còn sống)

Node nhận lệnh từ gateway `master_01` theo MAC (GET_STATE/PING/PUMP/FAN/BUZZER/REBOOT)
và trả trạng thái về MAC người gửi; hàng đợi RAM tự gửi bù sự kiện khi MQTT trở lại.
Chi tiết giao thức + bảng ý nghĩa state: `docs/MQTT_TOPICS.md` mục 11 và
`PROMPT_DONG_BO_OFFLINE_6_BOARD.md`.
