# KỊCH BẢN DEMO THEO THỨ TỰ — Master → Garden → Classroom → (Parking, Pool sau)

> Chạy theo đúng thứ tự 3 giai đoạn. Mỗi giai đoạn có: chuẩn bị → thao tác → xem gì →
> bằng chứng chụp lại → điều kiện mới sang giai đoạn sau. Khớp firmware:
> garden **v1.2.1**, master gateway **v1.0.0**.
>
> Trạng thái hiện tại (21/12): **Giai đoạn 1 đã nạp đủ 2 board** (garden MAC
> `14:C1:9F:2B:38:E8`, gateway MAC `9C:96:D5:E9:0B:A4`, gateway IP `10.124.4.156`),
> Bước 4–5 chưa test. Giai đoạn 2 chờ có board classroom. Giai đoạn 3 chờ firmware
> phần cứng của nhóm parking/pool.

---

## 0. Chuẩn bị chung (làm 1 lần)

| Món | Trạng thái | Ghi chú |
|---|---|---|
| Board `master_01` | đã nạp v1.0.0, `PEERS` có `garden-01` | Serial 115200 mở sẵn |
| Board `garden_01` | đã nạp v1.2.1, `espnow=ok`, MQTT OK | Serial 115200 mở sẵn |
| Tài khoản web admin | `admin@campus.edu.vn / admin123` | trang Smart Garden + Master & Thiết bị + Cảnh báo |
| **Hiệu chuẩn cảm biến** | ⚠️ **BẮT BUỘC làm trước demo** | số hiện tại đang là mặc định: `soil=100%`, `water=0.5%` → bơm sẽ bị từ chối vì "cạn nước" |
| Điện thoại phát hotspot (đã tắt 4G) | cho màn offline chính thức | hoặc dùng cách nhanh (mục 1.5b) |
| Nguồn nhiệt (tay/máy sấy) | cho demo quạt tự chạy | |

### 0.1 Hiệu chuẩn nhanh cảm biến (5 phút, làm 1 lần)

1. Cắm đất khô ngoài không khí → Serial garden gõ `status` → ghi `soil=..%(RAW)`.
2. Nhúng đầu dò đất vào cốc nước → ghi RAW ngập → điền vào `firmware/garden_01/config.h`:
   `SOIL_RAW_DRY` (số khô) / `SOIL_RAW_WET` (số ướt).
3. Cảm biến nước: để cốc nước cao → `WATER_RAW_FULL`; nhấc ra khỏi nước → `WATER_RAW_EMPTY`.
4. `config.local.h` của garden: đặt **`LOCAL_AUTO_ENABLED 0`** (để masterlà người quyết khi offline).
5. Nạp lại garden. Kiểm tra: `status` → soil≈0% khi khô / ≈100% khi ngập; water tương tự.
   **Điều kiện demo:** lúc bắt đầu, `water` phải **> 25%** (cắm cảm biến nước vào nước nếu cần).

---

## GIAI ĐOẠN 1 — MASTER_01 + GARDEN_01 (demo chính, ~15 phút)

### 1.1 Khởi động & xác nhận (2 phút)

| Việc | Xem gì trên Serial | Xem gì trên web |
|---|---|---|
| Cắm nguồn 2 board | Garden: `v1.2.1`, `[ESPNOW] San sang`, `[SYS] ... espnow=ok mac=14:C1:9F:2B:38:E8` | — |
| | Gateway: `MASTER GATEWAY v1.0.0`, `[ESPNOW] San sang ... 1 peer`, `[SYS] mode=ONLINE wifi=1 mqtt=1 peers=0/1` | Master & Thiết bị: `master | 1.0.0 | online` + `garden-01 | 1.2.1 | online` |

> `peers=0/1` khi ONLINE là **bình thường** — gateway chỉ poll ESP-NOW khi mất MQTT.
> Gõ `peers` ở Serial gateway → in MAC garden.

### 1.2 Cảm biến & tự động tại node (3 phút)

1. **IR "chào khách"**: vẫy tay trước LM393 → buzzer thụ động bíp 1 tiếng, (LCD nếu có nhảy trang 2).
2. **Quạt theo nhiệt độ**: hơ nóng/đưa nguồn nhiệt sát DHT → T ≥ 32°C →
   - Serial garden: `ACK: Tu dong: bat quat (T=..C H=..%)`
   - **Buzzer bíp 2 tiếng**, **LED GPIO48 sáng**, quạt chạy.
   - Web: alert `GARDEN_HIGH_TEMP`, telemetry `fan_state: on`.
   - Bỏ nguồn nhiệt → T ≤ 30°C (sau tối thiểu 30s) → quạt tắt, LED tắt, `fan_state: off`.
3. **An toàn nước**: nhấc cảm biến nước ra khỏi nước (water ≤ 25%) → thử bật bơm từ web → **bơm không bật**, ACK `TU CHOI: muc nuoc qua thap`, alert `GARDEN_LOW_WATER`. Cắm lại → bơm bật được.

### 1.3 Điều khiển bơm từ web — ONLINE (2 phút)

1. Web → Smart Garden: chọn **Manual**, bấm **Bật máy bơm** (30s).
2. Xem: relay bơm đóng → bơm chạy; LCD `P:ON` (nếu có); Serial garden `ACK: Da bat bom 30s (mode manual)`; hết 30s tự tắt, ACK `Bom da tu tat`.
3. **Serial gateway phải im lặng** (không in `[GW-OFFLINE]` — nó không tự gửi lệnh khi online).
4. Web → Master & Thiết bị → Lịch sử lệnh: dòng `pump`, `source: dashboard`, kèm ACK.

### 1.4 Tự tưới của backend (auto-irrigation) — ONLINE (2 phút)

1. Web: chọn **Auto**, ngưỡng đất = 30%.
2. Làm cảm biến đất khô (soil < 30% — nếu đã hiệu chuẩn, tháo đầu dò ra ngoài không khí).
3. Backend tự gửi `pump on 60s`, `source: auto-irrigation` trong lịch sử lệnh → bơm chạy → ACK.
4. Nhúng đất vào nước (soil ≥ 60%) → bơm tắt.

### 1.5 MẤT MẠNG → MASTER ĐIỀU KHIỂN GARDEN BẰNG ESP-NOW ⭐ (5 phút)

**1.5a. Cách nhanh (chỉ master mất MQTT — an toàn, không đụng mạng chung):**
1. `firmware/master_01/config.local.h`: đổi dòng `MQTT_HOST` thành `"192.0.2.1"` → nạp lại **chỉ board master**.
2. Chờ ~30s, Serial gateway:
   ```
   [GW] Mat MQTT >= 30s -> CHE DO OFFLINE: dieu phoi bang ESP-NOW
   [SYS] ... mode=OFFLINE-ESPNOW wifi=1 mqtt=0 peers=1/1 ...
   ```
3. Serial garden (mỗi 10s): `[ESPNOW] cmd=2 seq=.. tu 9C:96:D5:E9:0B:A4 -> tra state` ← **bằng chứng master ↔ node**.
4. Làm đất khô (soil < 30%) → Serial gateway:
   ```
   [GW-OFFLINE] garden-01: dat ..% < 30.0% -> BAT bom 60s (ESP-NOW)
   ```
   → **bơm chạy thật 60s** (node nhận lệnh ESP-NOW, relay đóng) → tự tắt hết giờ.
   Làm ướt đất → gateway in `TAT bom (du am)`.
5. Cắm lại `MQTT_HOST` như cũ → nạp lại master → Serial:
   `[GW] MQTT tro lai -> TRA QUYEN dieu phoi cho backend` → `mode=ONLINE`.

**1.5b. Cách chính thức (mất Internet thật, dùng hotspot điện thoại tắt 4G):**
1. Điện thoại bật hotspot, **tắt dữ liệu di động**.
2. Sửa `WIFI_SSID`/`WIFI_PASSWORD` trong `config.local.h` của **cả 2 board** thành hotspot → nạp lại cả 2.
3. Cả 2 nối hotspot, không ra được EMQX → sau 30s gateway vào OFFLINE → ESP-NOW chạy (cùng hotspot = cùng kênh).
4. Web không truy cập được (hoặc xem máy khác qua 4G thấy garden offline), nhưng **vườn vẫn được tưới**.
5. Bật lại 4G → 2 board MQTT lại → gateway `TRA QUYEN`, web cập nhật trạng thái hiện tại.
6. Xong demo: trả `WIFI_SSID` về `HCMUS-STUDENT`, nạp lại 2 board.

### 1.6 Bộ bằng chứng Giai đoạn 1

- [ ] Ảnh web Master & Thiết bị: master 1.0.0 + garden 1.2.1 online
- [ ] Ảnh Serial garden: banner v1.2.1 + `[ESPNOW] San sang` + `[SYS] espnow=ok mac=...`
- [ ] Ảnh Serial gateway: banner v1.0.0 + `[SYS] mode=ONLINE peers=0/1`
- [ ] Ảnh/video quạt tự bật + buzzer + LED khi nóng (1.2)
- [ ] Ảnh web ACK `Da bat bom 30s`
- [ ] Ảnh Serial gateway: `CHE DO OFFLINE` + `[GW-OFFLINE] ... BAT bom 60s (ESP-NOW)`
- [ ] Ảnh Serial garden: `[ESPNOW] cmd=2 ... tra state` + video bơm chạy khi web không điều khiển được
- [ ] Ảnh Serial gateway: `TRA QUYEN dieu phoi cho backend`

**Điều kiện sang Giai đoạn 2:** toàn bộ checklist trên đạt + trả 2 board về mạng trường.

---

## GIAI ĐOẠN 2 — THÊM CLASSROOM_A101 (khi có board, ~10 phút)

### 2.1 Chuẩn bị

1. Kéo code mới nhất (`git pull` — cam kết: `SHARED_MASTER 0` đã nằm trong `firmware/classroom_a101/config.h` commit `5dab674`).
2. Tạo `firmware/classroom_a101/config.local.h` từ `.example`: WiFi/MQTT giống 2 board kia.
3. Cắm **chỉ board classroom** (bài học: rút hết board khác khỏi máy tính để khỏi nạp nhầm COM!).
4. Arduino IDE: mở `firmware/classroom_a101/classroom_a101.ino` → Verify → Upload.
5. Serial 115200 xác nhận banner classroom + không còn dòng heartbeat master giả (vì SHARED_MASTER=0).

### 2.2 Kiểm tra tích hợp

| Việc | Xem gì |
|---|---|
| Web → Master & Thiết bị | thêm dòng `classroom_a101 | 2.2.0 | online`; dòng `master` **vẫn firmware 1.0.0** (của gateway, không bị classroom ghi đè) |
| Web → Smart Classroom | số liệu cảm biến phòng A101; bật/tắt đèn, quạt, đổi mode → ACK |
| Voice: nói "bật quạt phòng A101" | quạt chạy; lịch sử lệnh `source: voice_assistant` |
| Serial gateway lúc này | **vẫn `mode=ONLINE`, im lặng** — gateway không xen vào điều khiển classroom |
| Mất Internet (như 1.5a) | gateway chỉ điều phối **garden** qua ESP-NOW; classroom không có trong `PEERS` nên không bị đụng — ghi rõ giới hạn: ESP-NOW offline hiện chỉ hỗ trợ garden |

### 2.3 Bằng chứng Giai đoạn 2

- [ ] Ảnh web danh sách thiết bị: master (1.0.0) + garden-01 (1.2.1) + classroom_a101 (2.2.0) cùng online
- [ ] Ảnh web Classroom: điều khiển quạt/đèn thành công
- [ ] Ảnh lịch sử lệnh: lệnh voice + dashboard cho classroom
- [ ] Serial gateway chứng minh im lặng khi online (không có dòng `[GW-OFFLINE]`)

---

## GIAI ĐOẠN 3 — PARKING (2 ESP) + POOL (1 ESP) LÀM SAU

Hạ tầng đã sẵn sàng: DB/web/MQTT đã có chỗ cho 3 node này (đang hiện offline placeholder
do **chưa có firmware**): `parking-01`, `parking-02`, `pool-01`.

### 3.1 Khi nào làm

Khi có 1 trong 2 thứ: (a) firmware gốc từ nhóm phần cứng parking/pool, hoặc
(b) viết mới theo hợp đồng `docs/MQTT_TOPICS.md` mục 5 (parking) / mục 6.x (pool):
- Parking: publish `campus/parking/entry` / `entry|exit|alert`, subscribe `campus/control/parking-01`.
- Pool: publish `campus/pool/entry|shower|alert`, subscribe `campus/control/pool-01`.

### 3.2 Checklist thêm 1 node mới vào hệ thống (thứ tự)

1. Nạp firmware node → Serial + web thấy `<node_id>` online, `REGISTER` đúng `node_id` (**không trùng** `node_id` cũ).
2. Điều khiển từ web → có ACK, lịch sử lệnh ghi nguồn.
3. Nếu muốn node tham gia **ESP-NOW offline**: chép `espnow_link.cpp/.h` + `espnow_protocol.h` từ `firmware/garden_01/` vào firmware node, thêm 1 lệnh `espnow_link_init()` sau `wifi_init()` và `espnow_link_update()` trong `loop()`; viết nhánh xử lý lệnh phù hợp thiết bị (vd parking: mở barrier).
4. Lấy MAC node, thêm vào `PEERS` của `firmware/master_01/config.local.h` (`PEER_COUNT` tăng lên).
5. Mở rộng `firmware/master_01/gateway_logic.cpp` → `offline_rules()` thêm rule cho thiết bị mới (hiện chỉ có rules cho irrigation garden — gateway **chưa** có logic offline cho parking/pool, phải viết thêm).
6. Nạp lại master. Kiểm tra `peers` in đủ MAC; test offline từng node như mục 1.5.
7. Cập nhật: `docs/KICH_BAN_DEMO_MASTER_GARDEN.md` (thêm giai đoạn), `PROGRESS.md`, `docs/CHANGELOG.md`.

> ⚠️ **Không cắm nhiều board cùng lúc khi nạp** — đã từng nạp nhầm sang board pool.
> Luôn: rút hết chỉ để 1 board → mở đúng sketch → xem banner Serial sau nạp.

---

## 4. Sự cố thường gặp trong demo (nằm lòng)

| Hiện tượng | Xử lý |
|---|---|
| `peers=0/1` khi ONLINE | Bình thường — chỉ poll khi OFFLINE |
| Gateway không vào OFFLINE dù rút mạng | WiFi cũng mất → phải giữ router/hotspot sống; kiểm `wifi=1` trong `[SYS]` |
| `[GW-OFFLINE]` không thấy node trả lời | 2 board khác kênh (khác SSID), MAC trong `PEERS` sai (đối chiếu lệnh `peers`), khoảng cách xa |
| Bơm bị từ chối "muc nuoc qua thap" | Chưa hiệu chuẩn (water đang 0.5%) → làm mục 0.1 hoặc cắm cảm biến nước vào nước |
| soil luôn 100% / 0% | Chưa hiệu chuẩn `SOIL_RAW_*` (mục 0.1) |
| RSSI garden -94 dBm | Đời board gần router hơn — dưới -90 dễ rớt mạng làm loạn demo |
| Nạp nhầm sketch (banner pool) | Rút hết board, 1 board/lần, kiểm banner sau nạp |
| LCD báo `lcd=0` | Không có LCD vẫn demo được; cắm SDA 41 / SCL 42 nếu muốn hiện LCD |

---

*Liên quan: `PROMPT_DEMO_THEO_TU_TU.md` (prompt từng bước cho agent),
`docs/KICH_BAN_DEMO_GARDEN.md` (8 màn demo chi tiết của node garden),
`docs/HUONG_DAN_VAN_HANH_GARDEN.md` (vận hành toàn hệ thống),
`PROMPT_MASTER_ESPNOW_HYBRID.md` (triển khai kiến trúc lai).*
