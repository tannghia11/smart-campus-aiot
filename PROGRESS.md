# PROGRESS - Smart Campus AIoT (Master + Smart Swimming Pool)

> Trang thai tien do tong the. Cap nhat file nay sau moi moc lon.
> Nhat ky chi tiet tung thay doi: [`docs/CHANGELOG.md`](docs/CHANGELOG.md).

---

## 1. Tong quan

| Hang muc | Trang thai |
|---|---|
| Backend Master (parking/pool/garden + mo rong classroom) | Hoan thanh |
| Auth JWT/Bcrypt + users/settings | Hoan thanh |
| Database schema + seed | Hoan thanh (12 bang + 2 view) |
| Smart Swimming Pool (entry/shower/control) | Hoan thanh |
| Frontend `smart_campus/` (Next.js, JWT login) | Hoan thanh |
| Deploy Cloud: Vercel + Render + TiDB + EMQX TLS | Hoan thanh |
| Frontend Smart Classroom (OLED/cam bien/den-quat/voice web) | Hoan thanh |
| Firmware classroom v2.2.0 (cloud TLS + master dung chung + HC-SR04/MG996R) | Hoan thanh (da nap that, da verify cloud); chua kiem thu thuc dia cua |
| Tro ly giong noi tren web (voice loop) | Hoan thanh (deploy Vercel, da verify bundle); PC client giu la tuy chon |
| Firmware that `garden_01` | Hoan thanh v1.2.x: bo BH1750, them quat (GPIO11), LED bao quat (48), coi thu dong (47), ESP-NOW link cho master gateway |
| Tai lieu (MQTT/API/KIEM_THU/CHAY_THU) | Hoan thanh (da bo simulator, huong dan theo mach that) |
| **Kien truc lai: ESP master gateway (`master_01`) + ESP-NOW fallback** | Firmware trong repo; **Buoc 2 HOAN THANH 20/12**: garden v1.2.1 da nap that — MQTT OK, `espnow=ok`, MAC `14:C1:9F:2B:38:E8`, telemetry co `fan_state`. **B3 HOAN THANH 21/12**: master_01 v1.0.0 da nap that (mac `9C:96:D5:E9:0B:A4`, ip 10.124.4.156, RSSI -66), PEERS co garden-01, backend thay `master fw 1.0.0` online; classroom `SHARED_MASTER 0`. Con lai: B4 test online, B5 test offline ESP-NOW |
| **Dong bo offline ca 6 board** | ESP-NOW v2 (alert broadcast + BUZZER), gateway 5 peer + mirror coi chay, hang doi gui bu MQTT cho parking-01/02 & pool-01, classroom doc/dieu khien duoc qua ESP-NOW; cho nap kiem thuc dia |
| **Tich hop firmware team: parking-01/02 + pool-01** | Da viet `firmware/parking_01|02`, `firmware/pool_01` v2.1.0 (giu nguyen chan & kich ban, them MQTT EMQX + hop dong web); cho nap mach that + dang ky the RFID |
| Kiem thu end-to-end voi phan cung that | Da test classroom + master (online, OLED nhan lenh); con parking/pool/garden |

---

## 2. Da hoan thanh

### 2.1 Backend

- 19 topic MQTT, dispatch day du (gom pool entry/shower/alert va classroom
  data/ack cho phan he mo rong); backend subscribe wildcard `campus/#`.
- Smart Parking: ghi log, nhan dien khuon mat (`face_recognized`), tinh phi,
  canh bao; API `/api/parking/control`.
- Smart Swimming Pool: kiem tra chieu cao (nho >= 120cm, lon >= 160cm), luu
  `swimming_pool_logs`, tu dong bat/tat voi phun theo `person_detected`, luu
  `shower_system_logs`, canh bao `POOL_DENIED_HEIGHT` / `POOL_ALERT`, API
  `/api/pool/summary|logs|control`.
- Smart Garden: decision engine tuoi tuong + manual + cooldown.
- Smart Classroom (mo rong): telemetry (gồm `distance_cm`/`person_near`/`door_state`),
  OLED retained, ACK voice, API device (den/quat/cua), voice web qua
  `/api/nodes/<node>/command`.
- Alert Center 3 muc do + chong spam; WebSocket `/ws` (co `pool.entry`,
  `pool.shower`, `alert.new`).

### 2.2 Database

- 12 bang: `auth_accounts`, `users`, `parking_logs`, `swimming_pool_logs`,
  `shower_system_logs`, `system_settings`, `garden_logs`, `garden_nodes`,
  `nodes`, `alerts`, `control_commands`, `classroom_states`;
  2 view `v_parking_occupied`, `v_garden_latest`.
- `users` co `department` va `face_image`; `parking_logs` co `face_recognized`.
- Seed: 7 node (`master`, `parking-01`, `pool-01`, `garden-01`, `garden-02`,
  `classroom_a101`, `expansion-01`), 1 classroom A101 (mo rong).
- Khong con cac bang cu: products, carts, cart_items, bang giao dich va view
  doanh thu cu.

> Nang cap DB cu: tu dong khi khoi dong (`_migrate_schema()` chi them cot con
> thieu). Van co the chay `python tools/init_db.py --drop` neu muon lam sach.

### 2.3 Auth va frontend

- `POST /api/auth/login|register`, `GET /api/auth/me`: JWT + bcrypt.
- Admin mac dinh: `admin@campus.edu.vn` / `admin123`.
- Frontend Next.js trong `smart_campus/`: `cd smart_campus && npm run dev`;
  API van `python run.py`.

### 2.4 Firmware classroom v2.2.0 (mo rong)

- Module: `config`, `wifi_manager`, `mqtt_manager`, `sensor_manager`,
  `relay_manager`, `door_manager`, `oled_manager`, `classroom_logic`.
- Cam bien: MQ135, PIR HC-SR501, HC-SR04 (khoang cach/nguoi truoc cua), flame.
  Node khong con DHT22/BH1750/SW-520; nhiet do/do am do Master gui qua `display`.
- Auto: den theo PIR; quat theo chi so khong khi (60/50); cua servo MG996R mo
  khi `person_near` (<=120cm), tu dong dong sau 8s; manual 1800s.
- Canh bao: `CLASSROOM_FIRE`, `CLASSROOM_AIR_QUALITY`.
- ACK moi lenh `control` (ke ca `door` -> `SET_DOOR`) + OLED popup.
  Xem `docs/DAU_DAY.md`.

### 2.5 Voice loop (web truoc, PC tuy chon)

- Web: `src/hooks/useVoiceRecognition.ts` (Web Speech API `vi-VN`) ->
  `src/lib/voice.ts` parse intent -> `POST /api/nodes/<node>/command` voi
  `source: "voice_assistant"` + `request_id` -> doi `classroom.voice` qua WS 8s
  -> hien ket qua + `speechSynthesis`.
- Mobile: tu nghe lai khi `no-speech`, co nut "Gui loi noi" va o "Gui chu".
- PC client `tools/voice_assistant.py` van co Vosk STT + pyttsx3, che do
  `--text` de test khong mic.
- Chi bao thanh cong khi co ACK that; timeout bao ro rang.

### 2.6 Tai lieu

- `docs/MQTT_TOPICS.md`: hop dong 19 topic (pool register/entry/shower/alert).
- `docs/API.md`: REST + JWT + WS events (`pool.entry`, `pool.shower`).
- `docs/KIEM_THU.md`: test case ho boi (120/160cm, tu choi, voi phun tu dong).
- `docs/HUONG_DAN_CHAY_THU.md`: kich ban demo + xu ly loi.
- `docs/CHANGELOG.md`: nhat ky thay doi (muc cu danh dau la legacy).

---

## 3. Cach chay nhanh

```bash
pip install -r requirements.txt
copy .env.example .env
python tools/init_db.py --drop
python run.py
```

Terminal khac (frontend):

```bash
cd smart_campus && npm run dev
```

He thong **khong con simulator**: nap firmware cho ESP32 that
(`firmware/classroom_a101`, `firmware/garden_01`, `firmware/master_01`) va
cap nguon de node publish MQTT. Xem `docs/HUONG_DAN_CAI_DAT.md` muc 8.

Voice web: mo `http://127.0.0.1:3000` (hoac HTTPS tren Vercel) -> Smart
Classroom -> **Noi lenh**. PC client con la tuy chon:
`python tools/voice_assistant.py --text` hoac
`python tools/voice_assistant.py --env-file .env.cloud --text --no-tts`.

Backend: <http://127.0.0.1:8000> · Frontend: <http://127.0.0.1:3000>

---

## 4. Con lai / viec tiep theo

0. **Cloud da chay that**: Vercel `https://smartcampus-ntn10.vercel.app`,
   Render `https://smart-campus-aiot-4p8v.onrender.com`, TiDB `campus_iot`,
   EMQX `o0057f6f.ala.us-east-1.emqxsl.com:8883`. Backend da chuyen tu Railway
   sang Render.

   **Do tre (da sua 2026-12-17)**: moi round-trip toi TiDB (Singapore) ton
   ~200-330ms; API cu chay 5-10 query tuan tu nen `/api/system/status` 1.7s,
   `/api/pool/summary` 2.0s, trang Tong quan goi 6 request (~29 round-trip).
   Da gop query (status 8->1, pool 10->2, parking 5->2, garden N+1->1,
   alerts 5->2) va them `GET /api/dashboard` tra 6 khoi trong 1 request chay
   song song; WS chi invalidate dung module va gop event 1.5s; them
   `.github/workflows/keep-alive.yml` de Render free khong spin down.
   **Con phai lam khi deploy**: `render.yaml` da dat `region: singapore` nhung
   Render khong cho doi region service da tao - phai tao service moi (URL moi)
   roi cap nhat `NEXT_PUBLIC_API_URL` tren Vercel, `CORS_ORIGINS` va bien
   `BACKEND_URL` cua workflow keep-alive.
1. **Nap firmware that** theo thu tu demo (xem `docs/KICH_BAN_DEMO_MASTER_GARDEN.md`
   + `PROMPT_DEMO_THEO_TU_TU.md`): (a) **master_01 + garden_01** — da nap 21/12,
   con test B4 online + B5 offline ESP-NOW; (b) **classroom_a101** (`SHARED_MASTER 0`)
   — cho co board; (c) **parking-01/02 (2 ESP) + pool-01 (1 ESP)** — lam sau, can
   source firmware tu doi phan cung / viet moi theo `docs/MQTT_TOPICS.md` muc 5-6.
2. **Kiem thu end-to-end** that: ESP32 -> EMQX cloud -> Master -> Frontend +
   mic web (HTTPS/WSS); PC client van co the dung `--env-file` de noi TLS.
   Kiem tra OLED doi ngay khi bam nut hoac noi lenh tren web, xoa/noi dung se
   hien `--`.
3. **Hieu chinh cam bien**: MQ135 can hieu chuan R0; HC-SR04 can chinh vi tri
   tranh vat can co dinh truoc cua.
4. **Bao cao**: bo sung hinh anh dau day + ket qua do vao `docs/BAO_CAO.md`.

---

## 5. Rui ro da biet

| Rui ro | Xu ly |
|---|---|
| `create_all` khong ALTER bang cu | Da co `_migrate_schema()` tu them cot khi khoi dong |
| Nguoi di boi khong dat nguong | Gui `denied_height`, cua dong, canh bao `POOL_DENIED_HEIGHT` |
| Nhan dien khuon mat sai | Van luu `face_recognized` de doi chieu, khong tu mo cua |
| Voice bao thanh cong gia | Web/PC chi tin ACK that trong 8s, timeout bao loi |
| `đ` trong STT | `parseVoiceIntent` va `parse_intent` chuan hoa `đ` -> `d` |
| Mic mobile khong nghe | Chrome co the doi `no-speech`; web tu nghe lai + co go tay |

### 2026-12-22 — Gộp gateway master vào board classroom (5 ESP vật lý / 6 node web)
- [x] `firmware/classroom_a101/gateway_master.cpp/.h` + `GATEWAY_ON_BOARD 1`
- [x] `config.h` khối PEERS/GW_*; `config.local.h(.example)` thêm PEERS 4 node
- [x] `.ino` gọi gw_master_init/update/on_mqtt_connected, tắt espnow_link node-side khi gộp
- [x] `PROMPT_GOP_MASTER_CLASSROOM.md`, cập nhật TOAN_BO_HE_THONG / KICH_BAN_DEMO_6_BOARD / README / CHANGELOG
- [ ] Người dùng nạp `firmware/classroom_a101` (bản gộp), **không nạp master_01**; kiểm 6/6 node online trên web

### 2026-12-22 — Web cập nhật trạng thái realtime
- [x] Debounce WS 1500ms → 250ms; vá trực tiếp cache `node.status` (online/offline đổi liền);
  map `system.*`; invalidate toàn bộ khi WS reconnect; polling an toàn 15s
- [x] `tsc --noEmit` + `npm run build` OK

### 2026-12-24 — UI/UX Redesign theo writing-block.md (Đợt 1+2)
- [x] Design tokens + sidebar 5 nhóm (thu gọn) + header breadcrumb/MQTT/bell + Dashboard System Overview
- [x] 5 trang mới: Device Registry, Live Telemetry, MQTT & Network, Automation Rules (read-only), Analytics
- [x] Smart Swimming Pool redesign (4 card live, control panel, E3F/E18, OLED panel, history filter)
- [x] `docs/REPORT_UI_REDESIGN.md`; tsc + next build OK
- [ ] Đợt 3+: Garden Decision Engine visualization, Classroom/Parking/Alert polish (khi cần)
- [x] Đợt 3: bộ Sticker 3D động (18 icon SVG animation) gắn nút/tile + Garden Decision Engine visualization
- [x] Đợt 4: Smart Parking 6 KPI + occupancy progress + history search/filter/pagination/CSV; Alert Center sticker polish
- [x] Đợt 5: polish Master & Thiết bị / Hồ sơ / Cấu hình với sticker 3D + đồng bộ style
- [x] Đợt 6: AI Assistant (chip gợi ý + sticker) và Classroom voice (thanh 4 bước + sticker), giữ nguyên logic

### 2026-12-24 — Industrial UI Redesign (SMART_CAMPUS_AIOT_COMPLETE_UI_REDESIGN_PROMPT)
- Xem chi tiết: `docs/PROGRESS_INDUSTRIAL_REDESIGN.md`
- [x] Đợt A: thư viện viz SVG + module hero/background pattern
- [x] Đợt B (Dashboard): Radial/Semi gauge, Donut, Topology, EventTimeline
- [x] Đợt C: Pool + Garden visualization (Tank, gauge, thermometer, equipment, AutomationFlow, Donut, OLED); Đợt D: Classroom/Devices/Telemetry/Network/Alerts/Analytics; Đợt E: AI/Admin/QA + báo cáo ThingsBoard

- [x] Đợt D (Parking + LCD/OLED): Parking gauges/donut/bar/timeline + sticker node; LcdPanel Garden, OledPanel Classroom (chi tiết: docs/PROGRESS_INDUSTRIAL_REDESIGN.md)
- [x] Parking: thêm card LCD 20×4 (parking-01) + TFT ILI9341 (parking-02) preview từ dữ liệu thật
- [x] Đợt D (tiếp): Devices overview + Telemetry gauges + Network topology/donut + Rules flow + Alerts donut/sparkline
- [x] Đợt E: background mọi module (page layer + hero), Analytics donut, AI voice waveform, báo cáo ThingsBoard 3 repo
- [x] Đợt F: background 3D động 6 cảnh + người dùng tự đổi (Header Palette), tinh gọn Card/Hero/metric, gauge/tank chi tiết hơn
- [x] Đợt G: 5 ảnh nền 3D AI (campus/ocean/garden/tech/aurora) + Ken Burns, chọn ở Palette
- [x] Đợt H: nâng visualization lên 3D chi tiết (gauge kim 3D/bezel, bồn nước hình trụ 3D, nhiệt kế thuỷ tinh, donut 3D)
- [x] Fix: SemiCircularGauge không còn đè chữ %/nhãn lên kim
- [x] Fix: Smart Pool chỉ 1 hồ bơi (bỏ chọn hồ nhỏ/lớn, 1 ngưỡng 120cm, gọn bảng lịch sử)
- [x] Fix UI: thu gọn khoảng cách toàn trang + đưa LCD/OLED/TFT lên đầu trang (Parking/Pool/Garden)
- [x] Đợt I: compact density toàn module theo PROMPT_TOI_UU_BO_CUC_CARD.md + OLED pool max 340px
- [x] Đợt J: audit 14 module (docs/COMPACT_UI_AUDIT.md) + bỏ card trùng Dashboard/Parking/Pool/Devices, OLED pool gọn 3 dòng
- [x] Đợt K (writing-block 2): bỏ Truy cập nhanh trùng, System Overview có updated time, Garden AreaChart gradient
- [x] QA: Pool OLED chuyển vào cột phải, hết khoảng trống hàng riêng
- [x] Feature: đăng ký tài khoản có xác nhận email OTP 6 số (bảng email_verifications, verify/resend, UI nhập mã, dev_code khi chưa có SMTP)
- [x] Feature: quản lý tài khoản đăng ký/đăng nhập (chỉ admin) — list, khoá/mở khoá, xoá; ẩn với user thường
- [x] Đối chiếu web ↔ firmware (docs/DOI_CHIEU_WEB_FIRMWARE.md) — tất cả lệnh/topic khớp; Pool lấy ngưỡng từ settings
- [x] Garden: gộp Lịch sử cảm biến 24h + Điều khiển máy bơm cùng 1 hàng (2 cột)
- [x] Pool_01: nạp logic 3in-3out (PID/FF/Servo/OLED) vào firmware + giữ MQTT campus/ESP-NOW/web contract
- [x] Parking: LCD 20×4 web luân phiên 3 màn (Chào/Bãi xe/Ánh sáng) mỗi 4s giống firmware + nút chọn màn
- [x] Parking LCD sync firmware: topic campus/parking/lcd, backend luu + API lcd, web hiện màn thật + ánh sáng LDR
- [x] parking_02: thêm 2 LED xanh GPIO26 / đỏ GPIO27 giống DOI.ino (đỏ khi cảnh báo, xanh khi an toàn)
- [x] Parking LCD realtime: fast-push WS + vá cache trực tiếp (hết trễ); màn 3 hiển thị đúng khi firmware chuyển
- [x] Smart Parking 1: đăng ký/xóa/list thẻ, nút đổi màn LCD, sửa lịch sử 4 cột + giờ VN, sức chứa từ mạch, bỏ barie
- [x] Smart Parking: form cấu hình 5 thông số (ngưỡng sáng/đổi, tg hiện/giữ, còi đêm) + firmware guiCauHinh
- [x] parking-02: telemetry nhiệt độ/độ ẩm/gas/lửa/LED/còi + 4 card KPI trên web (cần nạp lại parking_02)
- [x] Parking-02 visualization: LED đỏ/xanh 3D phát sáng, còi lan sóng, gauge gas có vạch ngưỡng
- [x] Visualization parking-01 (LED/còi/IR/ánh sáng), Garden (IR + LED quạt), Classroom (gauge khí, khoảng cách, lửa, đèn/quạt/cửa)
