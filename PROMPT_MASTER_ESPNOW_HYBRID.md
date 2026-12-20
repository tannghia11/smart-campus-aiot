# PROMPT — Kiến trúc lai: ESP master gateway + ESP-NOW fallback (làm theo từng bước)

> File này là **prompt làm việc chuẩn từng bước**: mỗi bước là một prompt độc lập
> đưa cho agent/đồng đội, kèm tiêu chí nghiệm thu (Definition of Done) và lệnh
> kiểm tra. Làm **đúng thứ tự**, xong bước nào tick bước đó và cập nhật các file
> .md liên quan ngay trong bước đó (quy ước chung của repo).
>
> Bối cảnh: hệ thống đã chạy MQTT (EMQX Cloud TLS) + backend Render + web Vercel.
> Mục tiêu: thêm **1 con ESP làm master gateway** — online thì quan sát (backend
> vẫn quyết), mất MQTT ≥ 30s thì **tự điều phối node qua ESP-NOW theo MAC**.

---

## Bước 0 — Đọc hiểu trước khi làm

```
Đọc 3 file sau và tóm tắt lại bằng 5 dòng mỗi file, KHÔNG sửa code:
1. docs/KIEN_TRUC_KET_NOI.md (mục 1, 3, 4, 4.5)
2. docs/MQTT_TOPICS.md (mục 6 Smart Garden + mục 11 ESP-NOW fallback)
3. firmware/master_01/README.md
Nêu rõ: master hiện là ai, node định danh bằng gì (node_id vs MAC),
chế độ offline hoạt động khi nào và bị giới hạn bởi điều gì.
```

**Nghiệm thu:** trả lời đúng 4 câu trên; không tạo file mới.

---

## Bước 1 — Kiểm tra firmware đã có trong repo (không viết code mới)

```
Liệt kê file trong firmware/master_01/ và firmware/garden_01/; chỉ ra:
- giao thức ESP-NOW chung nằm ở file nào (2 bản copy)?
- garden nhận lệnh ESP-NOW ở file nào, xử lý những lệnh nào?
- gateway chạy rules offline nào (ngưỡng bao nhiêu)?
Đối chiếu với bảng trong docs/MQTT_TOPICS.md mục 11.2/11.3: tên trường
có khớp 100% không? Báo chênh lệch (nếu có) — KHÔNG tự sửa.
```

**Nghiệm thu:** bảng so sánh trường giao thức khớp; nếu lệch → dừng, báo lại.

---

## Bước 2 — Nạp firmware node garden (v1.2.x)

```
Nạp firmware/garden_01 cho board ESP32-S3:
- copy config.local.h.example -> config.local.h, điền WiFi/MQTT
- Arduino IDE: ESP32S3 Dev Module, Flash 16MB, OPI PSRAM, QIO 80MHz,
  USB CDC On Boot = Enabled
- Thư viện: DHT sensor library (+Unified Sensor), PubSubClient, ArduinoJson
Mở Serial 115200, ghi lại dòng [SYS] (chú ý mac=...).
```

**Nghiệm thu:**
- Serial: `===== SMART GARDEN NODE v1.2.x =====`, `[ESPNOW] San sang nhan lenh tu master`, `[SYS] ... espnow=ok`
- Ghi lại **MAC của garden-01** để dùng ở Bước 3.

---

## Bước 3 — Nạp firmware master gateway + khai MAC

```
1. copy firmware/master_01/config.local.h.example -> config.local.h
2. Điền WiFi/MQTT (giữ nguyên broker EMQX của hệ thống)
3. Khai bảng PEERS: node_id "garden-01" + MAC vừa ghi ở Bước 2
4. Nạp firmware/master_01 lên 1 board ESP32 (S3 hoặc classic đều được)
5. Đồng thời: firmware/classroom_a101/config.h đặt SHARED_MASTER 0
   (tránh 2 publisher cùng node_id "master") — nạp lại classroom nếu trước
   đó đã bật SHARED_MASTER=1
```

**Nghiệm thu:**
- Serial gateway: `===== SMART CAMPUS MASTER GATEWAY v1.0.0 =====`, `[SYS] ... mode=ONLINE peers=0/1`
- Lệnh `peers` in đúng MAC garden-01
- Web → Master & Thiết bị: thấy node `master` online (không phải từ classroom)

---

## Bước 4 — Kiểm tra luồng ONLINE (không đổi gì so với cũ)

```
Với cả 2 board đang online:
1. mosquitto_sub -t 'campus/#' -v  → thấy heartbeat gateway role master
2. Web Smart Garden: bấm Bơm 30s → ACK về, lịch sử lệnh có dòng source=dashboard
3. Bật auto + ngưỡng: làm khô cảm biến đất → backend auto-irrigation gửi pump
   (source=auto-irrigation) — KHÔNG phải gateway gửi
```

**Nghiệm thu:** mọi lệnh điều khiển vẫn có `source` = dashboard/voice/auto-irrigation;
gateway không tự gửi lệnh nào khi online. Nếu gateway tự gửi → lỗi, dừng lại.

---

## Bước 5 — Kiểm tra luồng OFFLINE (ESP-NOW)

```
1. Mở Serial cả 2 board (gateway + garden)
2. Ngắt Internet NHƯNG GIỮ ROUTER SỐNG (rút cáp WAN / tắt hotspot uplink)
3. Chờ >= 30s: gateway phải in:
     [GW] Mat MQTT >= 30s -> CHE DO OFFLINE: dieu phoi bang ESP-NOW
4. Mỗi 10s: [ESPNOW] cmd=2 ... -> tra state (node trả state)
5. Làm khô cảm biến đất garden (< 30%) → gateway in:
     [GW-OFFLINE] garden-01: dat ..% < 30.0% -> BAT bom 60s (ESP-NOW)
   và relay bơm bật thật; sau 60s bơm tự tắt (an toàn tại node)
6. Nhấc cảm biến nước ra ngoài → gateway in TAT bom khan cap, bơm tắt
7. Bật lại Internet → gateway in:
     [GW] MQTT tro lai -> TRA QUYEN dieu phoi cho backend
   Web cập nhật lại telemetry bình thường
```

**Nghiệm thu:** đủ 7 ý trên. Nếu bước 4 không thấy `tra state`: kiểm tra 2 board
cùng SSID/router (cùng kênh WiFi), MAC trong PEERS đúng chưa.

---

## Bước 6 — Kiểm thử biên

```
1. MAC sai 1 byte trong PEERS → gateway in "mat phan hoi tu garden-01",
   không điều khiển được; sửa lại MAC → hoạt động
2. Tắt nguồn garden trong chế độ offline → gateway báo mất node, không crash
3. Khi offline, gửi cmd fan qua ESP-NOW (đun nóng DHT quá 32°C):
   node TỰ bật quạt (không cần gateway) — gateway GET_STATE thấy fan=1
4. Router tắt luôn (khác với mất Internet) → node tự chạy LOCAL_AUTO
   (LOCAL_AUTO_ENABLED=1 trong garden config.local.h), gateway không điều
   khiển được — ghi nhận đây là giới hạn thiết kế
```

**Nghiệm thu:** 4 tình huống có kết quả đúng như mô tả; chụp Serial làm minh chứng.

---

## Bước 7 — Cập nhật tài liệu (bắt buộc sau mỗi lần xong việc)

```
Sau mỗi bước trên (hoặc khi kết thúc buổi làm), cập nhật:
- docs/CHANGELOG.md: mục [Them]/[Sua] cho thay đổi thực sự xảy ra
- PROGRESS.md: trạng thái "Đã nạp máy thật / chưa" của master_01 + garden
- docs/HUONG_DAN_VAN_HANH_GARDEN.md: mục chế độ offline (nếu có khác biệt)
- docs/KICH_BAN_DEMO_GARDEN.md: thêm màn demo offline nếu đã test được
- firmware/master_01/README.md + WIRING.md: số liệu thực tế (MAC, vị trí)
Quy tắc: xong việc nào cập nhật NGAY file .md của việc đó, không dồn cuối.
```

**Nghiệm thu:** `git diff --stat` cho thấy các file .md trên đổi cùng commit với code.

---

## Bước 8 (tùy chọn nâng cao) — Gateway bridge telemetry khi offline

```
Để lịch sử lệnh offline không chỉ nằm ở Serial: gateway lưu buffer các lệnh
ESP-NOW đã gửi (RAM), khi MQTT hồi phục publish gói bù lên
campus/garden/ack + campus/garden/alert với timestamp gốc.
Chỉ làm sau khi Bước 5–6 ổn định; giữ buffer <= 20 sự kiện (RAM ESP32).
```

**Nghiệm thu:** mất mạng 5 phút → bật lại → web thấy các sự kiện bơm/quạt trong
khoảng offline (trễ nhưng không mất).
