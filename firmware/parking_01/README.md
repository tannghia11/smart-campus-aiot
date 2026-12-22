# Parking Node 1 — Bãi xe RFID (`parking-01`)

Firmware tích hợp từ `team/parking_esp_2/` — **giữ nguyên 100% chân & kịch bản gốc**
(TFT… không có; LCD 20x4 3 màn, RFID MFRC522, IR vào/ra, LDR ánh sáng, LED đỏ/xanh,
còi, nút nhấn ngắt, lưu NVS, đồng bộ giờ VN). Chỉ **thay ThingsBoard → MQTT EMQX Cloud**
và thêm publish/subscribe đúng hợp đồng web Smart Campus.

- **Node ID**: `parking-01` · **MAC nguồn ghi trong file**: `30:76:f5:90:c9:4c`
- **Firmware**: v2.1.0 · Board: ESP32 (DevKit) · Serial 9600 (giữ như bản gốc)

## Mạng & MQTT (config.local.h)

| Mục | Giá trị |
|---|---|
| WiFi/MQTT | `WIFI_SSID`, `WIFI_PASSWORD`, `MQTT_HOST`, `MQTT_PORT 8883`, `MQTT_USER`, `MQTT_PASS` (EMQX Cloud, TLS 8883) |
| Register | `campus/parking/register` (retained) — `{node_id,name,role:"parking",firmware,ip,mac}` |
| Heartbeat 10s | `campus/nodes/parking-01/status` (retained) — `status,ip,mac,rssi,uptime,free_heap` |
| Vào bãi | `campus/parking/entry` — `{node_id, rfid_uid, plate_number, event_time (giờ VN ISO), barrier:"open", auth_result:"granted", match_type:"rfid_only", note, firmware, ip, mac, rssi, uptime, free_heap}` |
| Ra bãi | `campus/parking/exit` — tương tự, `note` kèm thời gian gửi xe |
| Cảnh báo | `campus/parking/alert` — `PARKING_UNKNOWN_CARD` (thẻ lạ), `PARKING_FULL` (hết chỗ), `PARKING_LIGHT` (trời sáng/tối) |
| Lệnh web | subscribe `campus/control/parking-01`: `{"cmd":"gate","state":"open"}` → LED xanh + bíp; `"closed"|"deny"` → LED đỏ + bíp (3 giây) |

## Kịch bản giữ nguyên (không mất)

1. **LCD 20x4 3 màn** tự chuyển: XIN CHÀO / BÃI XE (khi có xe ở IR hoặc quẹt thẻ, giữ
   `tg_giu_bai` giây) / ÁNH SÁNG (khi cường độ đổi ≥ `nguong_doi`% hoặc chuyển SÁNG/TỐI).
2. **4 nút nhấn** (ngắt, chống dội 150ms): nút xem tay 3 màn (giữ 30s rồi về XIN CHÀO,
   có bíp `tic`).
3. **RFID MFRC522**: quẹt thẻ đã đăng ký + che IR vào → HELLO, ghi giờ vào, LED/NVS; quẹt
   lần nữa khi ra → BYE + thời gian gửi; thẻ lạ → thông báo + chờ đăng ký (nay đăng ký
   trên web Hồ sơ); bãi đầy → cảnh báo.
4. **LDR 5 mức sáng** + lọc ADC + sự kiện SÁNG/TỐI ổn định 3s (ghi lịch sử + alert web).
5. **Lưu NVS** danh sách thẻ/phiên gửi + cấu hình (namespace `parking`, `cauhinh`).
6. **Đồng bộ giờ VN** NTP + fallback HTTP; `BAT_BUOC_CHE_IR` (phải che IR mới quẹt được).
7. Còi (ngưỡng/khoá học), LED đỏ/xanh theo bãi đầy/trống, chế độ đêm `coiDem`.

## Thư viện Arduino

MFRC522 · LiquidCrystal · PubSubClient · ArduinoJson (v6/v7) · WiFi/WiFiClientSecure (core).
(Preferences, time: sẵn trong core.)

## Nạp & kiểm

1. Copy `config.local.h.example` → `config.local.h`, điền WiFi/MQTT EMQX.
2. Board **ESP32 Dev Module**. Nạp, mở Serial **9600** → `WiFi OK`, `Ket noi EMQX... OK`.
3. Web: Master thấy `parking-01` online; quẹt thẻ đã đăng ký (web Hồ sơ có RFID trùng UID
   in hoa) → Parking có lịch sử; thẻ lạ → Cảnh báo; web bấm Mở/Đóng barie → LED/còi đổi.

## Kênh dự phòng ESP-NOW (khi mất Internet, router còn sống)

Node nhận lệnh từ gateway `master_01` theo MAC (GET_STATE/PING/PUMP/FAN/BUZZER/REBOOT)
và trả trạng thái về MAC người gửi; hàng đợi RAM tự gửi bù sự kiện khi MQTT trở lại.
Chi tiết giao thức + bảng ý nghĩa state: `docs/MQTT_TOPICS.md` mục 11 và
`PROMPT_DONG_BO_OFFLINE_6_BOARD.md`.
