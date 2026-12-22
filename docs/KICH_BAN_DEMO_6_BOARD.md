# KỊCH BẢN DEMO 6 BOARD — Smart Campus AIoT (≈ 20 phút)

> **5 ESP vật lý** (mặc định từ 22/12): `classroom_a101` (**vừa node phòng A101 vừa gateway
> master** — `GATEWAY_ON_BOARD 1`) · `garden-01` (vườn) · `parking-01` (bãi xe RFID) ·
> `parking-02` (báo cháy/khí) · `pool-01` (hồ bơi PID). Web vẫn hiển thị **6 node** vì
> board classroom phát heartbeat cho cả node `master`.
> (Nếu muốn 2 board riêng như cũ: đặt `GATEWAY_ON_BOARD 0`, nạp lại classroom và nạp thêm
> `firmware/master_01` — khi đó có 6 ESP.)
> Kịch bản gồm **Phần A: có Internet** và **Phần B: mất Internet (ESP-NOW)**, kèm bằng
> chứng cần chụp sau mỗi màn.

---

## 0. Chuẩn bị (trước giờ demo 10 phút)

| Món | Yêu cầu |
|---|---|
| WiFi 2.4 GHz | Có Internet thật, mở TLS 8883 (router trường/hotspot 4G). **Giữ nguyên router, chỉ rút Internet** khi sang Phần B |
| 5 board | Đã nạp firmware đúng `config.local.h`: garden v1.2.1 · **classroom v2.2.0+gw (`GATEWAY_ON_BOARD 1`, `PEERS` = 4 node)** · parking-01/02 & pool-01 **v2.1.0** (không nạp `master_01` nữa) |
| Đăng nhập web | `https://smartcampus-orpin-two.vercel.app` — admin (demo mode ẩn nút tài khoản; nhập `admin@campus.edu.vn / admin123`) |
| 2–3 thẻ RFID | Ghi UID (in hoa) vào web **Hồ sơ → Thêm hồ sơ** (cột RFID) → đang ký 2 xe (mỗi xe 1 thẻ) để test ra/vào + 1 thẻ lạ chưa đăng ký |
| Đạo cụ | Bật lửa / nguồn khí (parking-02) · đất khô + cốc nước (garden) · vật che E3F/E18 (pool) · máy sấy tóc/ly nước nóng (DHT garden) · điện thoại mở web để chụp |
| Tab web mở sẵn | Tổng quan · Smart Garden · Smart Classroom · Smart Parking · Smart Swimming Pool · Trung tâm Cảnh báo · Master & Thiết bị |

> Mẹo: chụp ảnh Serial từng board ngay khi nạp xong (banner + `[MQTT] Da ket noi broker` +
> `[ESPNOW] San sang`).

---

## PHẦN A — CÓ INTERNET (MQTT → backend → web)

### Màn 1 — Tổng quan 6 thiết bị (2′)

| Thao tác | Xem gì | Bằng chứng |
|---|---|---|
| Cắm nguồn 5 board, chờ 15–20s, mở trang **Tổng quan Campus** | Thẻ **ESP32 Online = 6/6**; thẻ **Vườn thông minh** có số; **Trạng thái 6 thiết bị ESP32** đủ 6 dòng: master, classroom_a101, garden-01, parking-01, **parking-02 (Parking Fire Warning Node)**, pool-01 — tất cả Trực tuyến; WebSocket đã kết nối | Ảnh Tổng quan |

### Màn 2 — Smart Garden: cảm biến, quạt tự động, bơm (3′)

| Thao tác | Xem gì |
|---|---|
| Mở **Smart Garden** | 4 thẻ cảm biến (đất, nhiệt độ, độ ẩm KK, mực nước); **LCD 16x2 mô phỏng** 2 dòng + trang x/4; thẻ IR |
| Vẫy tay trước IR (GPIO38) | Buzzer bíp 1 tiếng; web `ir_detected` đổi; LCD (nếu có) nhảy trang 2 |
| Hơ nóng DHT (T ≥ 32°C) | **Quạt relay GPIO11 quay**, buzzer **bíp 2 tiếng**, **LED GPIO48 sáng**; web: badge **Quạt: BẬT (Tự động)**, alert `GARDEN_HIGH_TEMP`; bỏ nóng → T ≤ 30°C: quạt tắt, LED tắt |
| Web → chọn Manual → **Bật máy bơm** (30s) | Relay bơm đóng → bơm chạy; ACK "Đã bật bơm 30s"; hết 30s tự tắt + ACK "Bơm đã tự tắt"; muốn tắt ngay → bấm **Tắt máy bơm** |
| Web → **Auto**, ngưỡng 30%; làm đất khô | Backend tự gửi bơm (`source: Tưới tự động`), Lịch sử lệnh ở Master; nhúng đất vào nước (≥ 60%) → bơm tắt |
| Web → **Bật quạt** (thủ công 60s) | Quạt chạy 60s rồi tự về tự động; badge ghi **(Thủ công)** ← `fan_reason=manual` |
| Nhấc cảm biến nước (mực ≤ 25%) → thử bật bơm | **Bơm KHÔNG bật**, ACK "TỪ CHỐI: mực nước quá thấp", alert `GARDEN_LOW_WATER` |

### Màn 3 — Smart Classroom: OLED, thiết bị, giọng nói (3′)

| Thao tác | Xem gì |
|---|---|
| Mở **Smart Classroom** | Khung **OLED mô phỏng** đen–kem (trạng thái, môn, GV, sĩ số, có người, báo cháy); 4 thẻ cảm biến (người, cháy, không khí, khoảng cách); badge Đèn/Quạt/Cửa |
| Bấm **Bật đèn / Bật quạt / Mở cửa** | Thiết bị phòng thật đổi trạng thái; OLED thật cập nhật; badge trên web đổi; lịch sử lệnh ở Master (nguồn "Giao diện") |
| **Chuyển cảnh OLED**: Đang học → Giải lao → Phòng trống | OLED hiển thị đúng cảnh; web cập nhật trạng thái `IN_CLASS/BREAK/EMPTY` |
| **Trợ lý giọng nói** (micro web): nói "bật quạt" | Web ghi "Lệnh vừa nói"; thiết bị bật; ACK hiện ở panel; lịch sử lệnh nguồn "Giọng nói" |

### Màn 4 — Smart Parking: **2 node** — parking-01 giữ xe RFID (4′)

| Thao tác | Xem gì |
|---|---|
| Mở **Smart Parking** | Khối **Hai node bãi xe**: **parking-01 · Giữ xe (RFID)** + **parking-02 · Cảnh báo cháy & khí** — đều **Trực tuyến**, FW 2.1.0, IP, RSSI; khối **Cảnh báo cháy & khí — parking-02** (AN TOÀN / chưa có dữ liệu) |
| Xe 1: che IR cổng vào (GPIO34) rồi **quẹt thẻ đã đăng ký** | LCD 20x4 chuyển màn **BÃI XE** (HELLO: biển số, giờ vào); web **Lịch sử xe ra vào** có dòng mới: **Được phép**, đúng tên người, biển số, giờ VN |
| Xe 1 ra: che IR cổng ra (GPIO35) + quẹt lại thẻ | LCD hiện **BYE + thời gian gửi**; web có dòng **Ra** kèm thời gian gửi; "Xe trong bãi" về 0 |
| **Quẹt thẻ lạ** (chưa đăng ký trong web Hồ sơ) | LCD báo "Thẻ lạ… nhập biển số"; web **Trung tâm Cảnh báo** có alert `PARKING_UNKNOWN_CARD` (tiếng Việt) |
| Đưa 3 xe vào (bãi đầy — `MAX_SLOTS=3`) | LCD "BÃI ĐẦY", LED đỏ sáng; alert `PARKING_FULL` |
| Web bấm **Mở barie / Đóng barie / Từ chối** | Board parking-01: **LED xanh + bíp** khi mở, **LED đỏ + bíp** khi đóng/từ chối (3 giây); lịch sử lệnh ghi nhận |
| Che LDR (trời tối) / rọi đèn | LCD nhảy màn **ÁNH SÁNG** (thanh bar + mức 1–5 + ~lux); alert `PARKING_LIGHT` |

### Màn 5 — Parking-02: cảnh báo cháy & khí (2′)

| Thao tác | Xem gì |
|---|---|
| Mở khối **Cảnh báo cháy & khí — parking-02** | Trạng thái hiện tại (AN TOÀN / Chưa có dữ liệu) |
| Đưa bật lửa / khói / hơi gas gần cảm biến lửa (GPIO35) hoặc MQ-2 (GPIO34) | **TFT hiện "FLAME DETECTED!" / ALERT, còi kêu**; web: banner chuyển **CẢNH BÁO CHÁY / KHÍ!** (đỏ gạch) + nội dung + giờ; **Trung tâm Cảnh báo** có `PARKING_FLAME` / `PARKING_GAS_LEAK` (critical) |
| Dời nguồn lửa/khí ra | TFT về SYSTEM NORMAL, còi tắt; web về **AN TOÀN**; alert `PARKING_SAFE` (info) |
| Hỏi nhanh | Cảnh báo chỉ gửi **khi trạng thái đổi** (không spam), đúng chu kỳ 2s đọc cảm biến của firmware gốc |

### Màn 6 — Pool-01: PID hồ bơi + điều khiển web (3′)

| Thao tác | Xem gì |
|---|---|
| Mở **Smart Swimming Pool** | Dải trạng thái **pool-01 Trực tuyến**; Chiều cao đo được; trạng thái Cửa hồ / Có người / Vòi phun |
| **4 nút trên board**: Mode (AUTO↔MANUAL), Setpoint (+1 cm, tạm dừng 2 bơm 3s), Bơm PWM 12V, Bơm mini (vòi sen) | OLED 4 dòng đổi theo (MODE, Muc nuoc, Set up, Bom PWM %, Voi sen ON/OFF, đếm ngược `CHO 3s`); PID bám mực nước setpoint |
| Đưa vật che **E3F (GPIO4)** | Servo cổng mở 90° (giữ ~3s); web **Lịch sử vào hồ** có dòng mới: chiều cao = **mực nước × 10**, Được phép/Từ chối theo ngưỡng hồ nhỏ (Settings), Cửa hồ: Đang mở |
| Che **E18 (GPIO5)** (hoặc bấm nút mini) | Relay vòi sen bật; web **Lịch sử tắm tráng** có dòng mới (Có người, Đang phun, Tự động/Thủ công) |
| Web bấm **Mở cửa hồ / Đóng cửa hồ / Bật–Tắt vòi phun** | Board thi hành thật (servo/relay), tự chuyển sang **MANUAL** (OLED hiện MODE: MANUAL); nội dung mới ghi `Thủ công` |

### Màn 7 — Trợ lý AI + bong bóng nổi (2′)

| Thao tác | Xem gì |
|---|---|
| Bấm **bong bóng AI** góc phải dưới (đang ở trang bất kỳ) | Panel chat mở tại chỗ |
| Hỏi **"Tình trạng hệ thống?"** | Trả lời thật từ dữ liệu: số node online, vườn, phòng, bãi xe, hồ bơi, cảnh báo; **giờ Việt Nam đúng** |
| Yêu cầu **"Bật quạt phòng A101"** (tài khoản admin) | Trợ lý đề xuất action → thiết bị bật → hiện kết quả từng action |
| Bật **nút loa (đọc phản hồi)** | Đọc bằng **giọng tiếng Việt** (máy thiếu giọng vi sẽ hiện cảnh báo cài đặt thay vì đọc sai) |
| Ghi chú Gemini bận | AI vẫn trả lời tạm tóm tắt hệ thống kèm chip "Trả lời tạm — AI đang bận" |

### Màn 8 — Cảnh báo, Cấu hình, Master (2′)

| Thao tác | Xem gì |
|---|---|
| **Trung tâm Cảnh báo**: lọc theo Garden/Parking/Pool/System | Danh sách tiếng Việt có dấu, phân trang "Hiển thị 100/N", **Xuất CSV**, **Xác nhận tất cả** + **Xóa tất cả** (đều có hộp xác nhận) |
| **Cấu hình Hệ thống**: đổi `Nhiệt độ cao cần cảnh báo` → 30°C → Lưu | Ngưỡng có hiệu lực **ngay** (vượt 30°C → sinh cảnh báo) — nhớ trả lại 38°C sau demo |
| **Master & Thiết bị** | Nút "Hiện thông tin kỹ thuật" (broker/DB đã che mặc định); bấm dòng node → **drawer chi tiết** (firmware, IP, MAC, RSSI, uptime, lệnh gần đây, **Khởi động lại**); **Xuất CSV** / **Xóa tất cả** lịch sử lệnh |

---

## PHẦN B — MẤT INTERNET (router còn sống): gateway ESP-NOW điều phối 5 node (4′)

> Cách làm: rút cáp WAN của router (hoặc tắt 4G của hotspot) — **giữ WiFi/router bật**.
> Gateway cần ~30 giây để nhận mất MQTT → chuyển OFFLINE.

### Màn 9 — Gateway tiếp quản

| Quan sát | Kết quả |
|---|---|
| Serial **classroom_a101** (gateway gộp) sau ~30s | `[GW] Mat MQTT >= 30s -> CHE DO OFFLINE: dieu phoi bang ESP-NOW`; `mode=OFFLINE-ESPNOW peers=4/4` |
| Web | Mất kết nối (đã rút Internet) — đó là điểm của phần này: hệ vật lý vẫn tự chạy |

### Màn 10 — Cây vẫn được tưới (garden)

| Thao tác | Xem gì |
|---|---|
| Làm đất khô (< 30%) | Gateway: `[GW-OFFLINE] garden-01: dat x% < 30.0% -> BAT bom 60s (ESP-NOW)`; **bơm chạy thật 60s** rồi tự tắt; đất đủ ẩm → `TAT bom` |
| Quan sát Serial garden | `[ESPNOW] cmd=2 … -> tra state` mỗi 10s; quạt vẫn tự chạy theo DHT |

### Màn 11 — Báo cháy khi mất mạng (parking-02 → gateway → parking-01)

| Thao tác | Xem gì |
|---|---|
| Đưa lửa vào **parking-02** | TFT + còi cháy kêu (như bình thường); gateway Serial: `[GW-OFFLINE] ALERT parking-02 [PARKING_FLAME]: …`; **parking-01 kêu còi + LED đỏ** (mirror báo cháy qua ESP-NOW) |
| Hết lửa | Gateway nhận `PARKING_SAFE`; parking-01 im |

### Màn 12 — Quẹt thẻ khi mất mạng (parking-01) & các node khác

| Thao tác | Xem gì |
|---|---|
| Quẹt thẻ xe + che IR | LCD 20x4 chạy bình thường (local); Serial: `[OFFLINE] Da luu su kien cho gui bu (1/16)` |
| Che E3F / E18 ở **pool-01** | Servo/vòi sen/PID/OLED chạy bình thường; entry được lưu hàng đợi (`[OFFLINE] Da luu pool/entry…`) |
| Bấm đèn/quạt tại **classroom** | Hoạt động local như thường; gateway poll được state đèn/quạt/khí của phòng |
| Serial gateway `peers=5/5` | Gateway thấy cả 5 node: garden, parking-01, parking-02, pool-01, classroom |

### Màn 13 — Cắm mạng trở lại (phục hồi + gửi bù)

| Quan sát | Kết quả |
|---|---|
| Serial **classroom_a101** (gateway gộp) | `[GW] MQTT tro lai -> TRA QUYEN dieu phoi cho backend` → `mode=ONLINE` |
| Các board Serial | `Da ket noi EMQX` lần nữa; event hàng đợi được publish bù |
| Web — Smart Parking | Xuất hiện **dòng vào bãi đã quẹt lúc mất mạng**, **đúng giờ gốc** (event_time ghi lúc quẹt) |
| Web — Trung tâm Cảnh báo | Có alert **PARKING_FLAME / PARKING_SAFE** đã phát sinh khi offline (gateway bù lên với `source: espnow-gateway`) |
| Web — Smart Swimming Pool | Có dòng lịch sử vào hồ tạo lúc offline (pool/entry gửi bù) |
| Web — Tổng quan | 6/6 node xanh lại (heartbeat mới) |

---

## Checklist bằng chứng cần chụp

- [ ] Tổng quan 6/6 online + "Trạng thái 6 thiết bị ESP32"
- [ ] Garden: quạt tự bật (buzzer 2 tiếng + LED) + badge Quạt BẬT; bơm web 30s + ACK
- [ ] Classroom: OLED + bật/tắt quạt web + lệnh giọng nói
- [ ] Parking: khối 2 node online; lịch sử vào/ra có tên; alert thẻ lạ; LED/còi khi bấm barie
- [ ] Parking-02: banner CẢNH BÁO CHÁY/KHÍ đỏ + TFT + còi
- [ ] Pool: servo mở + lịch sử vào hồ (chiều cao ×10) + vòi sen; web điều khiển cửa hồ/vòi phun
- [ ] AI: trả lời tình trạng + giờ đúng + điều khiển thiết bị + đọc tiếng Việt
- [ ] Offline: Serial gateway `CHE DO OFFLINE peers=5/5`, `[GW-OFFLINE] … BAT bom 60s (ESP-NOW)`, `ALERT parking-02 [PARKING_FLAME]`, `[OFFLINE] Da luu su kien`, `TRA QUYEN`
- [ ] Sau khi có mạng: lịch sử gửi bù đúng giờ gốc trên web

## Xử lý nhanh khi có sự cố giữa demo

| Hiện tượng | Cách xử lý |
|---|---|
| Node không online | Kiểm Serial (banner, `Da ket noi EMQX`), WiFi 2.4GHz, RSSI < -80 thì để gần router hơn |
| ESP-NOW `peers=x/5` không đủ | 2 board khác router/kênh hoặc MAC trong `PEERS` của master sai (đối chiếu `peers` Serial) |
| Quẹt thẻ không vào bãi | Phải **che IR cổng vào** (`BAT_BUOC_CHE_IR`), thẻ phải khớp RFID trong web Hồ sơ (in hoa) |
| Pool luôn "Từ chối" | Mực nước bình thấp → `height = nước × 10 < 120cm`: đổ thêm nước vào bình hoặc giảm ngưỡng hồ nhỏ trong Cấu hình |
| Master báo online nhưng không phải board | Bình thường: backend tự heartbeat "master" — xem dòng có `firmware 1.0.0` + IP gateway mới là board |
| Gemini bận | AI trả lời tạm từ dữ liệu + chip "Trả lời tạm — AI đang bận", demo vẫn tiếp tục |
