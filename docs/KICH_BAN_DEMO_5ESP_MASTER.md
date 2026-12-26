# KỊCH BẢN DEMO — 5 ESP (classroom gộp gateway master) + WEB (≈ 20 phút)

> **Mô hình 5 ESP vật lý** (bỏ `master_01`):
> - `classroom_a101` = **node phòng học + gateway master gộp chung** (`GATEWAY_ON_BOARD 1`)
> - `garden-01`, `parking-01`, `parking-02`, `pool-01`
>
> Web vẫn thấy **6 dòng node**: 5 node vật lý + dòng `master` do chính board
> `classroom_a101` phát heartbeat (không phải board riêng).
>
> - **Có Internet:** cả 5 board nói MQTT → EMQX → backend → web.
> - **Không Internet (router còn sống):** `classroom_a101` tự chuyển
>   `OFFLINE-ESPNOW`, trực tiếp đọc/điều khiển 4 node còn lại qua ESP-NOW.
> - Nếu muốn bản 6 board (master_01 riêng): xem `docs/KICH_BAN_DEMO_6_BOARD.md`
>   và đặt `GATEWAY_ON_BOARD 0` trên classroom.

---

## 0. Mô hình kết nối

```
CÓ INTERNET
  garden-01 ─┐
  parking-01 ─┤
  parking-02 ─┼─ MQTT/TLS 8883 ─► EMQX ─► Backend (Render) ─► TiDB
  pool-01    ─┤                         └─► WebSocket ─► Web (Vercel)
  classroom  ─┘ (node phòng A101 + gateway master gộp)

KHÔNG INTERNET (WiFi router còn, Internet mất)
  garden-01 ◄─┐
  parking-01 ◄┼─ ESP-NOW ─ classroom_a101 (gateway gộp)
  parking-02 ◄┤             · poll state 4 node mỗi 10s
  pool-01    ◄─┘             · rules tưới garden offline
                             · nhận alert cháy, mirror còi parking-01
  Web: mất kết nối (đúng bản chất mất Internet)
```

---

## 1. Chuẩn bị trước giờ demo (10 phút)

| Món | Yêu cầu |
|---|---|
| WiFi 2.4 GHz | Có Internet thật; khi sang Phần B chỉ **rút cáp WAN / tắt 4G**, **không tắt router** |
| 5 ESP | `classroom_a101` với `GATEWAY_ON_BOARD 1` + `PEER_COUNT 4` (garden, parking-01, parking-02, pool-01) · 4 node còn lại vẫn là node thuần |
| **Không nạp** | Không nạp `firmware/master_01` (đã bỏ khỏi mô hình này) |
| Web | `https://smartcampus-orpin-two.vercel.app` — admin: `admin@campus.edu.vn / admin123` |
| Thẻ RFID | 2 thẻ đã đăng ký trong **Hồ sơ** + 1 thẻ lạ |
| Đạo cụ | Bật lửa/khí cho parking-02 · đất khô + cốc nước cho garden · vật che E3F/E18 cho pool · nước nóng cho DHT |
| Tab web mở sẵn | Tổng quan · Garden · Classroom · Parking · Pool · Cảnh báo · Master & Thiết bị |

> Serial cần nhớ: 5 board đều in `[ESPNOW] San sang`; riêng classroom khi offline in
> `CHE DO OFFLINE: dieu phoi bang ESP-NOW`, `peers=4/4`.

---

## PHẦN A — CÓ INTERNET: 5 ESP + WEB (12′)

### Màn 1 — Khởi động & nhận đủ 6 dòng node (1′)

| Thao tác | Kết quả mong đợi |
|---|---|
| Cấp nguồn 5 board, chờ 15–20s | Serial từng board: `Da ket noi EMQX` · `[ESPNOW] San sang` |
| Mở **Tổng quan Campus** | ESP32 Online **6/6**; danh sách có `master` (heartbeat từ classroom), `classroom_a101`, `garden-01`, `parking-01`, `parking-02`, `pool-01` |

### Màn 2 — Smart Garden (2′)

| Thao tác | Kết quả mong đợi |
|---|---|
| Mở **Smart Garden** | 4 thẻ cảm biến + LCD 16×2 mô phỏng + IR |
| Hơ nóng DHT ≥ 32°C | Quạt chạy, buzzer bíp 2 tiếng, LED sáng; web badge **Quạt BẬT (Tự động)** + alert `GARDEN_HIGH_TEMP`; bỏ nóng → tự tắt |
| Web → Manual → **Bật bơm 30s** | Bơm chạy 30s rồi tự tắt; ACK “Đã bật bơm 30s” |
| Web → Auto + làm đất khô < 30% | Backend tự gửi lệnh bơm (`source: Tưới tự động`); đủ ẩm ≥ 60% → bơm tắt |
| Rút cảm biến nước (mực ≤ 25%) rồi bật bơm | **Bơm không bật**; ACK “TỪ CHỐI: mực nước quá thấp”; alert `GARDEN_LOW_WATER` |

### Màn 3 — Smart Classroom (2′)

| Thao tác | Kết quả mong đợi |
|---|---|
| Mở **Smart Classroom** | OLED mô phỏng; card cảm biến (MQ135, HC-SR04, PIR, Lửa) dạng icon; badge Đèn/Quạt/Cửa |
| Bấm **Bật đèn / Bật quạt / Mở cửa** | Thiết bị thật đổi trạng thái; OLED thật đổi; web cập nhật |
| **Chuyển cảnh OLED**: Đang học → Giải lao → Phòng trống | OLED hiển thị đúng cảnh; web đổi `IN_CLASS/BREAK/EMPTY` |
| **Trợ lý giọng nói**: nói “bật quạt” | Thiết bị bật; ACK hiện panel; lịch sử lệnh nguồn “Giọng nói” |

### Màn 4 — Smart Parking-01: RFID & barie (2′)

| Thao tác | Kết quả mong đợi |
|---|---|
| Che IR cổng vào + **quẹt thẻ đã đăng ký** | LCD chuyển màn BÃI XE (biển số, giờ vào); web **Lịch sử xe ra vào** có dòng mới **Được phép** |
| Che IR cổng ra + quẹt lại thẻ | LCD hiện BYE; web có dòng **Ra**; “Xe trong bãi” giảm |
| **Quẹt thẻ lạ** | LCD báo thẻ lạ; web Cảnh báo có `PARKING_UNKNOWN_CARD` |
| Web → **Mở/Đóng barie** | LED xanh + bíp / LED đỏ + bíp; lịch sử lệnh ghi nhận |

### Màn 5 — Parking-02: cảnh báo cháy & khí (1′)

| Thao tác | Kết quả mong đợi |
|---|---|
| Đưa lửa/khí gần cảm biến | TFT hiện `FLAME DETECTED!`, còi kêu; web banner **CẢNH BÁO CHÁY / KHÍ**; alert `PARKING_FLAME` / `PARKING_GAS_LEAK` |
| Dời nguồn lửa/khí ra | TFT về `SYSTEM NORMAL`; web về **AN TOÀN**; alert `PARKING_SAFE` |

### Màn 6 — Pool-01: PID hồ bơi (2′)

| Thao tác | Kết quả mong đợi |
|---|---|
| Che **E3F** | Servo cổng mở; web **Lịch sử vào hồ** có dòng mới (chiều cao = mực nước × 10) |
| Che **E18** | Relay vòi sen bật; web **Lịch sử tắm tráng** có dòng mới |
| Web bấm **Mở cửa hồ / Bật vòi phun** | Board thi hành, tự chuyển MANUAL; OLED ghi `MODE: MANUAL` |

### Màn 7 — Trợ lý AI + Cảnh báo (2′)

| Thao tác | Kết quả mong đợi |
|---|---|
| Hỏi AI “Tình trạng hệ thống?” | Trả lời từ dữ liệu thật: số node online, vườn, phòng, bãi xe, hồ bơi, cảnh báo; giờ VN đúng |
| Yêu cầu AI “Bật quạt phòng A101” | AI đề xuất action → thiết bị bật → hiện kết quả |
| Mở **Trung tâm Cảnh báo** | Lọc theo hệ thống, phân trang, Xuất CSV, Xác nhận/Xóa |

---

## PHẦN B — MẤT INTERNET (router còn sống): classroom gateway điều phối 4 node (5′)

> **Thao tác:** rút cáp WAN khỏi router (hoặc tắt 4G của hotspot) — **giữ nguyên
> nguồn WiFi/router**. Chờ ~30 giây.
> Web sẽ mất kết nối — đó là điều bình thường trong phần này.

### Màn 8 — Classroom gộp gateway tiếp quản

| Quan sát | Kết quả mong đợi |
|---|---|
| Serial **classroom_a101** sau ~30s | `[GW] Mat MQTT >= 30s -> CHE DO OFFLINE: dieu phoi bang ESP-NOW`\n`mode=OFFLINE-ESPNOW peers=4/4` |
| 4 node còn lại | Vẫn chạy local bình thường (cảm biến, relay, LCD/OLED, servo) |
| Chế độ phòng học | Vừa mất MQTT, classroom **tự về AUTO** (đèn/quạt/cửa theo cảm biến tại chỗ) dù trước đó đang MANUAL |

### Màn 9 — Garden tự tưới bằng rules offline của gateway

| Thao tác | Kết quả mong đợi |
|---|---|
| Làm đất khô < 30% | Serial classroom: `[GW-OFFLINE] garden-01: dat x% < 30.0% -> BAT bom 60s (ESP-NOW)`; **bơm chạy thật 60s** rồi tự tắt |
| Đất đủ ẩm ≥ 60% | Serial classroom: `TAT bom`; bơm dừng |

### Màn 10 — Báo cháy khi mất mạng (parking-02 → classroom → parking-01)

| Thao tác | Kết quả mong đợi |
|---|---|
| Đưa lửa vào **parking-02** | TFT + còi parking-02 kêu (local); Serial classroom: `[GW-OFFLINE] ALERT parking-02 [PARKING_FLAME]: …` |
| Quan sát **parking-01** | Còi + LED đỏ kêu (gateway mirror cảnh báo qua ESP-NOW) |
| Dời lửa ra | Gateway nhận `PARKING_SAFE`; parking-01 im |

### Màn 11 — Các node khác vẫn chạy local + lưu sự kiện chờ gửi bù

| Thao tác | Kết quả mong đợi |
|---|---|
| Quẹt thẻ + che IR ở **parking-01** | LCD 20×4 chạy bình thường; Serial parking-01: `[OFFLINE] Da luu su kien cho gui bu (1/16)` |
| Che E3F/E18 ở **pool-01** | Servo/vòi sen/PID/OLED chạy bình thường; Serial pool: `[OFFLINE] Da luu pool/entry…` |
| Bấm đèn/quạt tại **classroom** | Hoạt động local như thường; gateway poll state 4 node còn lại mỗi 10s |
| Serial classroom | `peers=4/4` — thấy đủ garden, parking-01, parking-02, pool-01 |

> **Điểm nhấn khi thuyết trình:** mất Internet chỉ mất phần *web/cloud*; hệ vật lý
> vẫn tự động nhờ local + ESP-NOW. Các sự kiện quan trọng (quẹt xe, cảnh báo cháy,
> lượt vào hồ) không bị mất mà được lưu hàng đợi trong RAM.

---

## PHẦN C — CẮM MẠNG TRỞ LẠI: gửi bù sự kiện (3′)

| Quan sát | Kết quả mong đợi |
|---|---|
| Serial **classroom_a101** | `[GW] MQTT tro lai -> TRA QUYEN dieu phoi cho backend` → `mode=ONLINE` |
| Serial các node | `Da ket noi EMQX` lần nữa; hàng đợi được flush |
| Web — Smart Parking | Xuất hiện **dòng vào/ra đã quẹt lúc mất mạng**, **đúng giờ gốc** (event_time ghi lúc quẹt) |
| Web — Trung tâm Cảnh báo | Có alert `PARKING_FLAME` / `PARKING_SAFE` phát sinh lúc offline (nguồn `espnow-gateway`) |
| Web — Smart Swimming Pool | Có dòng lịch sử vào hồ tạo lúc offline |
| Web — Tổng quan | 6/6 dòng node xanh lại |

---

## Checklist bằng chứng cần chụp

- [ ] Tổng quan **6/6 node online** (master heartbeat từ classroom + 5 node vật lý)
- [ ] Garden: quạt tự bật, bơm web 30s, alert nhiệt độ/mực nước thấp
- [ ] Classroom: OLED realtime, đèn/quạt/cửa, giọng nói, cảm biến dạng icon
- [ ] Parking-01: LCD, lịch sử vào/ra đúng tên, thẻ lạ, LED/còi barie
- [ ] Parking-02: TFT/còi + banner CẢNH BÁO CHÁY/KHÍ
- [ ] Pool-01: servo, lịch sử vào hồ, vòi sen, điều khiển web
- [ ] AI: trả lời tình trạng + điều khiển thiết bị
- [ ] Offline: Serial classroom `CHE DO OFFLINE`, `OFFLINE-ESPNOW peers=4/4`
- [ ] Offline: `[GW-OFFLINE] … BAT bom 60s (ESP-NOW)`
- [ ] Offline: `[GW-OFFLINE] ALERT parking-02 [PARKING_FLAME]` + parking-01 kêu
- [ ] Offline: Serial parking/pool có `[OFFLINE] Da luu su kien cho gui bu`
- [ ] Online lại: `[GW] MQTT tro lai -> TRA QUYEN` + lịch sử gửi bù đúng giờ gốc

---

## Xử lý nhanh khi có sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Node không online | Kiểm Serial (WiFi 2.4GHz, `Da ket noi EMQX`), để gần router nếu RSSI < -80 |
| Gateway không thấy đủ peer | Đối chiếu MAC 4 node trong `classroom_a101/config.local.h` (biến `PEERS`) với Serial từng board; đảm bảo cùng router/kênh 2.4GHz |
| Lỡ nạp `master_01` | Không dùng nữa; chỉ dùng 5 board, classroom đã bật gateway |
| Quẹt thẻ không vào bãi | Phải che IR cổng vào; UID thẻ khớp bảng Hồ sơ trên web (in hoa) |
| Pool luôn “Từ chối” | Mực nước bình thấp → đổ thêm nước hoặc giảm ngưỡng hồ nhỏ trong Cấu hình |
| Sau khi cắm mạng lại chưa thấy gửi bù | Chờ classroom ~10–30s để reconnect MQTT, kiểm Serial `MQTT tro lai` |
