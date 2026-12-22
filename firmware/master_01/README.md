> **Tùy chọn dự phòng (22/12):** khi chỉ dùng 5 ESP, gateway master đã được gộp vào
> board `classroom_a101` (`GATEWAY_ON_BOARD 1`, xem `PROMPT_GOP_MASTER_CLASSROOM.md`).
> Chỉ nạp firmware này khi muốn tách 2 board riêng (và đặt `GATEWAY_ON_BOARD 0` trong
> `classroom_a101/config.local.h`). Trong `PEERS` của master_01 thì gồm cả classroom_a101.

# Master Gateway (`master_01`) — ESP làm master, kiến trúc lai MQTT + ESP-NOW

Firmware cho **1 con ESP32 làm master gateway**: bình thường quan sát + heartbeat
(backend cloud vẫn là người điều phối), **mất MQTT ≥ 30s thì tự điều phối các node
qua ESP-NOW theo MAC** cho tới khi MQTT quay lại.

```
                    ┌── có Internet ──► EMQX/Backend/Web (như cũ, gateway chỉ quan sát)
ESP master gateway ─┤
                    └── mất Internet ─► ESP-NOW theo MAC: GET_STATE + rules tự tưới
```

## 1. Chế độ hoạt động

| Chế độ | Điều kiện | Gateway làm gì |
|---|---|---|
| **ONLINE** | MQTT kết nối bình thường | Heartbeat `role:master` lên `campus/system/status` (retained, 6s); subscribe `campus/#` quan sát. **Không can thiệp điều khiển** — backend quyết như cũ |
| **OFFLINE** | Mất MQTT ≥ `OFFLINE_AFTER_MS` (30s) nhưng WiFi/router còn sống | Mỗi `ESPNOW_POLL_MS` (10s) gửi `GET_STATE` qua ESP-NOW đến từng node trong bảng `PEERS`; chạy rules engine: đất < `GW_SOIL_THRESHOLD` (30%) + nước đủ → **bơm 60s** (cooldown 5 phút); đất ≥ `GW_SOIL_STOP` (60%) → tắt bơm; nước ≤ `GW_WATER_MIN` (25%) → tắt bơm khẩn cấp; T ≥ `GW_FAN_TEMP_ON` → ép quạt |
| Trở lại ONLINE | MQTT kết nối lại | **Trả quyền ngay cho backend**, ngừng ESP-NOW |

> Giới hạn đã ghi rõ trong `docs/MQTT_TOPICS.md` mục 11: chế độ offline cần
> **router còn sống** (các board cùng SSID ⇒ cùng kênh WiFi ⇒ ESP-NOW chạy).
> Router mất hẳn thì mỗi node tự chạy `LOCAL_AUTO_ENABLED` như cũ.

## 2. Cấu hình

1. Copy `config.local.h.example` → `config.local.h` (WiFi/MQTT giống garden).
2. **Khai bảng MAC các node** — bắt buộc cho chế độ offline:

```c
#define PEER_COUNT 1
static const EspnowPeer PEERS[PEER_COUNT] = {
  { "garden-01", {0x30,0xAE,0xA4,0x07,0x9B,0x1C} },  // thay MAC that
};
```

Lấy MAC: nạp firmware node, mở Serial 115200 — dòng `[SYS]` của gateway cũng in
`mac=` cho chính gateway.

3. **Tắt `SHARED_MASTER` ở classroom** (`firmware/classroom_a101/config.h` đặt 0) nếu
   dùng gateway này — tránh 2 publisher cùng `node_id "master"` ghi đè nhau.

## 3. Nạp code

- Board: **ESP32S3 Dev Module** hoặc ESP32 classic đều chạy được (không dùng S3-specific).
- USB CDC On Boot = Enabled với board 1 cổng USB-C. Serial **115200**.
- Thư viện: PubSubClient, ArduinoJson (ESP-NOW là API có sẵn của core).

## 4. Serial 115200

| Lệnh | Kết quả |
|---|---|
| `help` | danh sách lệnh |
| `status` | `mode=ONLINE(MQTT)/OFFLINE(ESP-NOW)`, số peer online, hành động cuối |
| `peers` | in bảng MAC đã khai |
| `[SYS]` 5s/lần | `mode= peers=x/y mac=... heap=...` |

Log đáng chú ý:

```
[GW] Mat MQTT >= 30s -> CHE DO OFFLINE: dieu phoi bang ESP-NOW
[ESPNOW] cmd=2 seq=7 tu 30:AE:A4:7:9B:1C -> tra state
[GW-OFFLINE] garden-01: dat 24.4% < 30.0% -> BAT bom 60s (ESP-NOW)
[GW] MQTT tro lai -> TRA QUYEN dieu phoi cho backend
```

## 5. Hợp đồng MQTT

| Topic | Chiều | Nội dung |
|---|---|---|
| `campus/system/status` (retained) | gateway → backend | heartbeat `{node_id:"master", role:"master", status:"online|offline-mode", espnow_peers, espnow_online, ...}` |
| `campus/#` | backend/node → gateway | quan sát toàn bộ telemetry (không can thiệp) |

Backend `handle_master_status()` đã sẵn sàng nhận heartbeat dạng này (đang dùng cho
heartbeat "master giả" của classroom) — **không cần sửa backend**.

## 6. Giao thức ESP-NOW

Gói nhị phân `espnow_cmd_t` (12 byte) / `espnow_state_t` (28 byte), bảng lệnh và
trường dữ liệu: xem `docs/MQTT_TOPICS.md` mục 11. Code chung nằm trong
`espnow_protocol.h` (cả master và node giữ 1 bản giống hệt nhau).

## 7. Kiểm tra nhanh chế độ offline

1. Nạp gateway + khai MAC garden-01 đúng. Nạp garden v1.2.1 (có ESP-NOW).
2. Mở Serial cả 2 board.
3. **Ngắt Internet** (rút cáp WAN / tắt hotspot uplink — giữ router sống).
4. Sau ~30s gateway in `CHE DO OFFLINE`; mỗi 10s in `GET_STATE` + `tra state`.
5. Làm khô cảm biến đất → gateway tự gửi `BAT bom 60s (ESP-NOW)`, bơm chạy.
6. Bật lại Internet → gateway in `TRA QUYEN`, dashboard thấy node online trở lại.
