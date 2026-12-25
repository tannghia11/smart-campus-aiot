# CHANGELOG - Smart Campus AIoT Master

> Nhat ky thay doi. Cap nhat moi khi sua code hoac tai lieu.
> Quy uoc: `[Them]` `[Sua]` `[Sua loi]` `[Xoa]`.

---

## [2026-12-24] - Live Telemetry: tat ca dung bieu do duong + classroom/parking-02 visual day du

- Doi MiniBarChart thanh **LineChart (bieu do duong)**; parking-01 VÀO/RA theo gio cung chuyen sang
  2 duong Line (VÀO xanh, RA xanh duong).
- Classroom: tach ro card **Khoang cach HC-SR04** (SemiCircularGauge + LinearGauge) va card
  **Hien dien & bao chay** (BinarySensor PIR co hint + BinarySensor lua do) — grid 5 cot.
- Parking-02: them day du visual: Thermometer nhiet do, RadialGauge do am, BinarySensor lua,
  SemiCircularGauge gas + nguong, LED do/xanh + coi, canh bao moi nhat + LineChart.
- tsc + build OK.

---

## [2026-12-24] - Live Telemetry: day du visualization + bieu do cho ca 5 module (kieu Garden)

- Viet lai LiveTelemetryClient cho tung node co day du visualization va bieu do:
  - Garden: 4 gauge/tank + LineChart 1/6/24/72h + bang ban ghi (nhu cu).
  - Classroom: SemiCircularGauge khi, Radial nhiet/do am, Linear khoang cach, Binary co nguoi/lua,
    Light/Fan/Door indicator + BarChart chi so hien tai.
  - Pool (bon nuoc cap): VerticalWaterTank, Binary E18 + trang thai voi sen, Donut ket qua,
    thong so bon 20cm/nguong 10cm, BarChart muc nuoc (cm thuc) + bang lich su.
  - Parking-01: LCD 20x4 that, LED do/xanh, coi, Radial anh sang, Binary IR vao/ra,
    BarChart VÀO/RA theo gio + bang lich su (event_time +07:00).
  - Parking-02: 4 KPI cam bien, SemiCircularGauge gas + nguong, LED/coi, canh bao moi nhat,
    BarChart cam bien hien tai.
- tsc + build OK.

---

## [2026-12-24] - Live Telemetry dung cho parking-01, parking-02, classroom

- LiveTelemetryClient: gio parking lay event_time (+07:00 tu backend) thay recorded_at;
  them node **parking-02** (nhiet do, do am, gas + gauge nguong, lua, LED/coi, canh bao moi nhat);
  classroom chuyen sang visualization: SemiCircularGauge khi MQ135, LinearGauge khoang cach,
  BinarySensor co nguoi/lua, RadialGauge nhiet do, Light/Fan/Door indicator.
- useCampusWebSocket: su kien parking./pool./garden./classroom. invalidate them module 'telemetry'
  -> trang Live Telemetry cap nhat realtime.
- tsc + build OK.

---

## [2026-12-24] - Pool la BON NUOC CAP (sau 20 cm, HC-SR04 tren mieng) - nguong 10 cm

- Pool page: doi nhan "Hồ bơi" -> "Bồn nước cấp"; hien thi muc nuoc thuc = gia tri HC-SR04/10
  (firmware gui x10); thang % theo bon sau 20 cm; nguong cua E3F + servo MG90S = 10 cm;
  lich su doi ten "cap nuoc", cot "Muc nuoc (cm)".
- Backend: settings pool_small_min_cm/pool_large_min_cm = 100 (= 10 cm thuc x10) ca trong DB
  va default config.py.
- tsc + build OK.

---

## [2026-12-24] - Fix LED do/xanh + coi parking-01 tren web bi mat trang thai (nhay roi tat)

- `patchParkingLcd` (useCampusWebSocket): bo sung led_xanh, led_do, coi, ir_vao, ir_ra,
  registered_cards khi va cache tu WS fast-push (truoc do bi xoa -> LED ve "unknown" moi su kien).
- tsc + build OK.

---

## [2026-12-24] - Fix classroom luon bao co nguoi (PIR floating HIGH)

- `sensor_manager.cpp`: `pinMode(PIN_PIR, INPUT_PULLDOWN)` chong GPIO13 floating HIGH khi chua
  cam / day PIR long -> presence luon true (live: presence=true, person_near=false, distance=9cm).
- Phan cung HC-SR501: cap 5V (khong 3.3V), OUT -> GPIO13, GND chung, cho 30-60s lam nong,
  van do nhay nho lai, thoi gian giu ~5-10s.

---

## [2026-12-24] - Fix chu bi de/tran o cac o visualization moi

- BinarySensor: nhan truncate + hint 2 dong; LedIndicator/BuzzerIndicator nhan truncate.
- LinearGauge/Radial/SemiGauge: nhan truncate, gia tri nowrap khong de len nhau.
- Parking-02 KPI: gia tri wrap + co 20px; luoi viz parking-01 responsive (3->5 cot).
- Classroom/Garden grid min-w-0 tranh day tran o.
- tsc + build OK.

---

## [2026-12-24] - Visualization parking-01, Garden, Classroom

### Backend
- parking_lcd_state them cot `extras` JSON (migration add column): luu ledXanh, ledDo, coi, irVao, irRa,
  registeredCards tu telemetry LCD; API summary tra kem cac truong nay.

### Web
- **Parking-01**: duoi LCD them 5 visualization: LED do, LED xanh, Coi bao, IR cong VAO/RA (BinarySensor),
  RadialGauge cuong do anh sang LDR.
- **Garden**: cum thiet bi mo rong 4 o: Pump, Fan, BinarySensor cam bien hong ngoai LM393,
  LED bao quat (LedIndicator).
- **Classroom**: thay 4 o cam bien chu bang visualization: SemiCircularGauge khi MQ135 (0-100),
  LinearGauge khoang cach HC-SR04 + BinarySensor co nguoi, BinarySensor lua (do),
  cum Light/Fan/Door Indicator.
- tsc + build OK; backend parse OK.

---

## [2026-12-24] - Visualization LED do/xanh, coi, gauge gas cho parking-02

- Them `LedIndicator` (den LED 3D phat sang + ping khi ON, mo khi TAT) va `BuzzerIndicator`
  (song am thanh lan toa khi coi ON) trong `viz/Panels.tsx` + CSS `viz-buzzer-ring`.
- Parking-02 card: 4 o visualization (LED do, LED xanh, Coi bao, SemiCircularGauge gas 0-1023
  voi vach nguong 600) + badge AN TOAN/CANH BAO + so gas/nguong + gio cap nhat.
- tsc + build OK.

---

## [2026-12-24] - Parking-02: gui telemetry cam bien + 4 card gia tri + LED/coi tren web

- Firmware parking_02: publish retained `campus/parking/telemetry` (temp, hum, gas, nguong,
  gas_detected, flame, alarm, led_red, led_green, buzzer) moi 2s.
- Backend: topic + bang `parking02_state` + handler/fast-push `parking.telemetry`;
  `/api/parking/summary` tra them `parking02`.
- Web Parking: 4 card KPI rieng (Nhiệt độ DHT11, Độ ẩm, Khí gas MQ-2 + ngưỡng, Cảm biến lửa)
  dat ngay tren khoi parking-02; trong card cảnh báo có badge trạng thái + LED đỏ/xanh + còi + giờ cập nhật.
- tsc + build OK; backend parse OK.

---

## [2026-12-24] - Smart Parking: dua parking-02 (chay/khi + TFT) len dau trang

- Khoi 2 card "Trang thai node bai xe" va "Canh bao chay & khi — parking-02" (TFT ILI9341 +
  ghi chu coi/LED do-xanh/ESP-NOW) chuyen tu cuoi trang len ngay duoi 4 KPI.
- tsc + build OK.

---

## [2026-12-24] - Smart Parking 1 (tiep): form cau hinh 5 thong so tu web

- Firmware parking_01: `guiCauHinh()` phat retained `campus/parking/config`
  (nguong_sang, nguong_doi, tg_hien_sang, tg_giu_bai, coi_dem) khi ket noi + sau khi luu.
- Backend: topic + `ParkingConfigState` + handler/fast-push `parking.config`,
  `/api/parking/summary` tra them `config`.
- Web Parking: card "Cau hinh mach" (4 so co gioi han 5-95 / 2-50 / 1-60 / 1-60 + checkbox coi dem),
  validate client, gui cmd `config` qua `/api/nodes/parking-01/command`.
- tsc + build OK; backend parse OK.

---

## [2026-12-24] - Smart Parking 1: dang ky/xoa the, danh sach the, doi man LCD, sua lich su/suc chua

### Firmware parking_01
- Topics moi: `campus/parking/cards` (retained) + `campus/parking/ack`; `guiDanhSachThe()`, `guiAck()`;
  gui danh sach the khi ket noi MQTT + sau moi su kien.
- onMqttMessage xu ly: register_card, delete_card, screen (1/2/3/next), config, buzzer, reboot
  (bo lenh gate/barie); chan xoa the khi xe dang trong bai; xemManHinh dung chung nut/ web.
- Bo early-return trong publishAlert/publishEntryExit -> hang doi gui bu hoat dong that.
- Bo truong barrier khoi payload; LCD doi [TB:..] -> [MQ:..], "Nhap bien so o Web";
  mqtt.setBufferSize(6144).

### Backend
- Bang `parking_cards_state` + handler cards/ack (fast-push WS parking.cards/parking.ack).
- GET /api/parking/cards; summary lay capacity/inside tu lcd (mach), denied_today = so alert
  PARKING_UNKNOWN_CARD + PARKING_FULL hom nay; gio event/entry/exit tra kem +07:00.

### Web Parking (viet lai theo dac ta)
- KPI 4 o (xe trong bai / con trong / vao / ra), LCD 20x4 that + nut Doi man / Xin chao / Bai xe /
  Anh sang / Bat coi + % anh sang.
- Dang ky the (tu dien ma RFID khi the cho), danh sach the + xoa (ConfirmDialog, khoa khi xe trong bai).
- Lich su 4 cot: Gio vao | Gio ra | Bien so | Ma RFID (ghep entry/exit, "Dang gui"), loc tim + ngay + CSV.
- Bo barie/doanh thu/khuon mat/ho ten/MSSV/khoi su kien trung; giu card 2 node + TFT parking-02.

---

## [2026-12-24] - parking_02: doi setBufferSize(1024) -> setBufferSize(1024, 1024)

- Theo yeu cau: `mqtt.setBufferSize(1024, 1024);` (buffer gui + doc 1024 byte) trong parking_02.

---

## [2026-12-24] - Parking LCD realtime khong do tre (fast-push + va cache)

- Backend: `fast_parking_lcd` chay ngay trong luong MQTT (truoc khi ghi DB) -> day WS
  `parking.lcd` tuc thi; handler DB bo push trung.
- Frontend `useCampusWebSocket`: nhan `parking.lcd` -> **va thang cache** `['campus','parking'].summary.lcd`
  (page, lines, light_pct, light_level, occupied/available) khong cho refetch API.
  Nhan nut/co xe/anh sang tren parking-01 -> web doi man trong ~0.0x giay.
- Man 3 (ANH SANG) hien khi firmware chuyen sang MH_ANH_SANG (bam nut lan 2 hoac anh sang thay doi);
  web hien dung 4 dong + % LDR.
- tsc + build OK; backend parse OK.

---

## [2026-12-24] - Parking_02: them 2 LED xanh/do theo DOI.ino

- Them LED_GREEN GPIO26, LED_RED GPIO27 (theo DOI.ino): canh bao (lua/gas) -> LED do sang,
  LED xanh tat; an toan -> LED xanh sang, LED do tat; tat ca khi khoi dong.
- Giu nguyen TFT, DHT11, MQ-2, flame, buzzer, MQTT/ESP-NOW/alert.
- Chuyen DOI.ino -> reference/DOI.txt (tranh Arduino gop trung setup/loop); cap nhat WIRING/README.
- Parse/brace OK.

---

## [2026-12-24] - Fix Parking LCD khong hien: tao bang parking_lcd_state

- Nguyen nhan: luu JSON LCD vao system_settings.setting_value (VARCHAR 64) -> khong luu duoc,
  /api/parking/summary tra lcd=null -> web roi ve preview.
- Tao bang rieng `parking_lcd_state` (node_id PK, page, lines JSON, light_pct, light_ok,
  light_level, occupied, available, updated_at); handler upsert; API doc tu bang nay.
- tsc/build/parse OK.

---

## [2026-12-24] - Parking LCD dong bo that voi firmware + cuong do anh sang LDR

- Firmware parking_01: publish telemetry LCD (`manHinh`, `lcd1..lcd4`, `anhSang` LDR, occupied/available)
  len topic moi `campus/parking/lcd` (retained) moi khi man hinh/du lieu doi (nut nhan, co xe, anh sang).
- Backend: them topic + handler `handle_parking_lcd` luu vao settings `parking_lcd_state`,
  push WS `parking.lcd`; `/api/parking/summary` tra them `lcd` (page, lines, light_pct, light_level, updated_at).
- Web Parking: LCD 20x4 hien dung man hinh that (4 dong tu firmware) + trang thai "Dong bo firmware - man x/3"
  + hien cuong do anh sang LDR (% + muc Sang/Toi). Moi lan firmware doi man (nut/co xe) web cap nhat ngay
  qua WebSocket. Neu chua nap firmware moi -> fallback preview nhu cu (co ghi chu).
- tsc + build OK; backend parse OK.

---

## [2026-12-24] - Parking: LCD 20x4 tren web luan phien 3 man nhu firmware

- Web Parking hien thi LCD 20x4 tu dong chuyen 3 man moi 4s giong firmware parking-01:
  1/3 XIN CHAO (gio VN, node online, IP, firmware), 2/3 BAI XE (so xe/cho, luot gan nhat,
  ket qua), 3/3 ANH SANG (API chua co -> N/A, kem luot vao/tu choi hom nay).
- Them nut chon Man 1/2/3 thu cong + nhan "Tu chuyen moi 4s". Du lieu that tu API hien co.
- TFT ILI9341 firmware chi 1 man -> giu nguyen 1 man preview theo summary.fire.
- tsc + build OK.

---

## [2026-12-24] - Pool_01: tich hop logic 3in-3out (E3F/E18/HC-SR04 + servo/relay/PWM PID) vao web

- Thay `firmware/pool_01/pool_01.ino` bang ban gop: giu nguyen logic dieu khien 3in-3out
  (PID + Feedforward + loc 3 tang HC-SR04 + hysteresis + setpoint 6-14cm + 4 nut + OLED + UDP Simulink),
  them lai ha tang Smart Campus: WiFi tu config.local.h, EMQX TLS 8883, topic campus/pool/*,
  control campus/control/pool-01 (gate/sprayer), ESP-NOW node (espnow_link), heartbeat 10s,
  pool/entry khi E3F mo cua, pool/shower (kem distance/water/servo/PWM/setpoint), queue gui bu entry.
- File tham chieu chuyen vao `firmware/pool_01/reference/*.txt` (tranh Arduino gop .ino trung).
- Chan GPIO giu nguyen: E3F 4, E18 5, relay 6, servo 7, OLED 8/9, nut 10-13, TRIG 15, ECHO 16, PWM 17.
- Khong doi backend/web.

---

## [2026-12-24] - Garden: thu nho o Dieu khien may bom, sat ben phai

- Luoi 3 cot: bieu do 24h chiem 2 cot (xl:col-span-2), Dieu khien may bom chiem 1 cot ben phai,
  tieu de gon hon.
- tsc + build OK.

---

## [2026-12-24] - Garden: Lich su cam bien + Dieu khien may bom cung 1 hang

- Dat 2 card "Lich su cam bien 24 gio" (AreaChart) va "Dieu khien may bom" canh nhau trong
  grid 2 cot (xl:grid-cols-2), card full height; khong doi handler/API.
- tsc + build OK.

---

## [2026-12-24] - Doi chieu web <-> firmware 5 board + sua nguong pool

- Them `docs/DOI_CHIEU_WEB_FIRMWARE.md`: kiem tra topic/payload/lenh dieu khien tung node
  (garden, classroom+gateway, parking-01, parking-02, pool-01) -> tat ca khop voi firmware.
- Sua Pool doc nguong vao ho tu `/api/settings.pool_small_min_cm` thay vi hardcode 120 cm.
- tsc + build OK.

---

## [2026-12-24] - Ho tro gui OTP qua Resend API + endpoint mail-status

- `email_otp.py`: dung RESEND_API_KEY (chon Resend neu co, sau do SMTP, neu khong co -> dev_code).
  Dinh nghia `mail_configured()`, `mail_provider()`; sua loi chuoi body.
- `api/auth.py`: dung `mail_configured()`; them `GET /api/auth/mail-status` tra
  {configured, provider} de kiem tra da cau hinh mail chua (khong lo credential).
- `.env.example`: them RESEND_API_KEY / RESEND_FROM.

---

## [2026-12-24] - Fix Not Found: EmailVerification bi khai bao lap 4 lan

- `backend/models.py` bi append lap class `EmailVerification` 4 lan -> SQLAlchemy bao
  "Table 'email_verifications' is already defined" -> Render khong khoi dong duoc ban moi
  -> cac route moi (xac nhan email, quan ly tai khoan) tra 404 Not Found.
- Da xoa trung, chi con 1 class; da kiem chung live API `/api/auth/accounts` tra ve danh sach
  (admin 200) va `/api/auth/verify` hoat dong.

---

## [2026-12-24] - Module Quan ly tai khoan (chi admin) + xoa/khoa tai khoan

### [Backend] `api/auth.py`
- `GET /api/auth/accounts` (admin): danh sach tai khoan + total/admins/pending/blocked.
- `PATCH /api/auth/accounts/{id}` (admin): doi role/status (khoa/mo khoa).
- `DELETE /api/auth/accounts/{id}` (admin): xoa tai khoan.
- Chan: khong tu xoa/khoa/ha quyen chinh minh; phai con it nhat 1 admin active.
  Khong phai admin -> 403.

### [Frontend]
- Module moi `accounts` ("Quan ly tai khoan") trong nhom Administration — chi hien voi role admin
  (Sidebar loc theo role), trang co guard + backend kiem tra 403.
- AccountsClient: 4 the thong ke, tim kiem, loc vai tro/trang thai, bang tai khoan,
  nut Khoa/Mo khoa + Xoa (ConfirmDialog), danh dau "(ban)" cho chinh minh.
- api.ts: them `api.patch`.

### [Kiem chung]
- backend parse OK; `tsc --noEmit` + `npm run build` OK.

---

## [2026-12-24] - Xac nhan email khi dang ky (OTP 6 so)

### [Backend]
- Bang moi `email_verifications` (email, code_hash sha256, expires_at, attempts, consumed) —
  tu tao qua `Base.metadata.create_all` khi backend khoi dong.
- `api/auth.py`: register tao account status `pending` + OTP 6 so (TTL 10 phut, toi da 5 lan thu),
  tra `{verification_required, email, email_sent, dev_code?}` (khong tra token khi chua xac nhan).
  Them `POST /api/auth/verify` (kich hoat + tra JWT) va `POST /api/auth/resend`.
  Login account pending -> 403 kem thong bao chua xac nhan.
- `email_otp.py`: gui OTP qua SMTP (env SMTP_HOST/PORT/USER/PASS/FROM/TLS, OTP_TTL_MINUTES).
  Chua cau hinh SMTP -> tra `dev_code` trong response de test va hien thi tren UI.
- `.env.example`: bo sung cac bien SMTP.

### [Frontend]
- AuthProvider: `register` tra ket qua xac thuc, them `verifyEmail`, `resendOtp`.
- UnifiedAuth RegisterPanel: 2 buoc — form dang ky -> nhap OTP 6 so (o giua man hinh, chi nhan so),
  nut Xac nhan, Gui lai ma, Quay lai; hien ma demo neu chua co SMTP.
- api.ts: giu nguyen message detail tu backend cho loi 401/403 thay vi ghi de chung chung.
- `tsc --noEmit` + `npm run build` OK; backend parse OK.

---

## [2026-12-24] - QA fix: Pool OLED vao cot phai, het khoang trong

- Chuyen card OLED tu hang rieng (max-w 340) vao cot phai Remote Control Panel (tren Sensor Monitoring)
  -> hang 3 cot lap kin, khong con khoang trang ben phai.
- tsc + build OK.

---

## [2026-12-24] - Dot K: theo writing-block (2) - clean dashboard + AreaChart + updated time

- Dashboard: bo khoi Truy cap nhanh trung sidebar; System Overview them thoi diem cap nhat + MQTT/WS.
- Garden: LineChart -> AreaChart gradient (do am dat + nhiet do).
- Kiem tra khong con card long card; responsive grid giu nguyen chuan.
- tsc + build OK.

---

## [2026-12-24] - Dot J: compact industrial theo writing-block (1).md

- Audit 14 module -> `docs/COMPACT_UI_AUDIT.md`.
- Bo card trung lap: Dashboard (Tinh trang thiet bi), Parking (SemiGauge cong suat),
  Pool (RadialGauge thang 200), Device Registry (RadialGauge).
- Pool OLED rut gon con 3 dong thiet yeu (Water/Gate/Shower), max-w 340px.
- Grid dieu chinh 2-3 cot cho khop so card; tsc + build OK.

---

## [2026-12-24] - Dot I: compact density (PROMPT_TOI_UU_BO_CUC_CARD.md)

- Them prompt chuan `PROMPT_TOI_UU_BO_CUC_CARD.md`.
- Giam gap/margin/space-y con 10px, card p-3.5, tieu de 13px, metric 22px, bang padding 8px,
  main padding gon; Pool OLED max-w 340px + bo card long nhau.
- tsc + build OK.

---

## [2026-12-24] - Thu gon khoang cach + dua man hinh len dau trang

- Toan bo module: gap giua cac the giam con 12px, margin tren 12px, space-y 12px.
- Parking: LCD 20x4 + TFT ILI9341 chuyen len ngay sau thanh cong suat.
- Pool: OLED chuyen len truoc Remote Control Panel.
- Garden: LCD 16x2 + IR chuyen len ngay sau 4 card cam bien.
- Khong doi API/logic; tsc + build OK.

---

## [2026-12-24] - Smart Swimming Pool chi con 1 ho boi

- Bo chon ho nho/lon, 1 nguong vao ho 120 cm; bo cot Loai ho trong lich su; thong ke doi sang
  "Dat chuan"; Dashboard bo chi tiet ho nho/lon.
- Khong doi API/backend/firmware; tsc + build OK.

---

## [2026-12-24] - Fix layout SemiCircularGauge: gia tri % khong de len kim

- Bo margin am (-mt-8), dat khoi gia tri/nhan ben duoi SVG thanh flex-col rieng (mt-1.5, z-10),
  nhan truncate 1 dong -> khong chong len kim, tick hay truc.
- tsc + build OK.

---

## [2026-12-24] - Dot H: visualization 3D chi tiet

- Gauge: bezel kim loai, ranh khum, tick, cung gradient + glow, kim 3D co bong, truc cau 3D.
- RadialGauge: vong dau cham, tam cau noi 3D, gloss highlight.
- Thermometer: ong thuy tinh + cot thuy ngan gradient + bong den 3D.
- VerticalWaterTank: hinh tru thuy tinh 3D, nuoc gradient 3D 2 lop, song, bong bong, vet kinh, chan de bong.
- DonutChart: mieng 3D co gloss + shadow, tam cau noi, legend cham mau 3D.
- tsc + build OK.

---

## [2026-12-24] - Fix: bo hero banner trung lap (moi module chi con 1 thanh tieu de)

- AppShell khong render `ModuleHero` nua -> chi con `PageHeader` (tieu de + mo ta + nut thao tac)
  duy nhat cho moi module. Background 3D dong van hoat dong.
- tsc + build OK.

---

## [2026-12-24] - Dot G: anh nen 3D raster (AI) + Ken Burns cho 5 canh background

- Them `smart_campus/public/images/backgrounds/{campus,ocean,garden,tech,aurora}.jpg`
  (anh 3D render sinh bang AI, 16:9, khong chu/logo).
- BackgroundLayer: anh nen 3D + Ken Burns cham + veil sang de doc so lieu; accent 3D dong
  (bong bong, la roi, hat sang, orb). Nguoi dung doi canh o nut Palette (localStorage).
- tsc + build OK.

---

## [2026-12-24] - Industrial redesign Dot F: background 3D dong chon duoc + bo cuc gon + viz chi tiet

- BackgroundLayer 3D dong (campus skyline, ocean waves+bubbles, garden leaves+sun, tech cubes+particles,
  aurora) + preset "Tự động theo module"; nút Palette trên Header cho người dùng đổi nền
  (lưu localStorage, đổi tức thì, đồng bộ nhiều tab).
- Card/PageHeader/ModuleHero tinh gọn; metric size giảm để trang đỡ rối mắt.
- SemiCircularGauge thêm tick chia độ + glow; RadialGauge thêm vòng dấu chấm; VerticalWaterTank
  thêm bong bóng nước + vệt sáng kính.
- tsc + build OK; giu nguyen API/handler/firmware.

---

## [2026-12-24] - Industrial redesign Dot E: background moi module + AI waveform + Analytics donut

- `AppShell`: lop `module-page-bg[data-module]` cho TAT CA 14 module (pattern SVG/CSS rieng,
  khong tai anh), main `z-10`; ket hop hero -> 2 lop nen moi trang.
- Analytics: DonutChart ket qua vao ho boi (granted / denied_height / khac).
- AI Assistant: voice waveform animation khi dang nghe.
- Them `docs/THINGSBOARD_REFERENCE_RESEARCH.md` (3 repo, license, ma tran quyet dinh).
- tsc + build OK; khong doi API/handler/firmware.

---

## [2026-12-24] - Industrial redesign Dot D (tiep): Devices/Telemetry/Network/Rules/Alerts

- Device Registry: RadialGauge online + DonutChart + TopologyDiagram.
- Live Telemetry: SemiCircularGauge (độ ẩm đất), ThermometerGauge, RadialGauge (độ ẩm KK),
  VerticalWaterTank (mực nước) cho snapshot Garden.
- MQTT & Network: TopologyDiagram + DonutChart online/offline.
- Automation Rules: card Rule Flow tổng quát (AutomationFlow 5 bước).
- Alert Center: DonutChart theo mức độ + Sparkline xu hướng 12 giờ.
- Giu nguyen toan bo API/handler/filter/CSV/loc/tim kiem; tsc + build OK.

---

## [2026-12-24] - Parking displays: LCD 20x4 (parking-01) + TFT ILI9341 (parking-02)

- `viz/Displays.tsx`: Lcd20x4Panel (20 cot x 4 dong) + TftPanel (ILI9341 320x240, doi mau theo
  trang thai chay/an toan/chua co du lieu).
- ParkingClient: them 2 card man hinh thiet bi, du lieu dung tu /api/parking/summary,
  /api/parking/logs, /api/nodes hien co; footnote ghi ro la preview (API chua tra noi dung man hinh that).
- Khong doi API/handler/firmware; tsc + build OK.

---

## [2026-12-24] - Industrial redesign Dot D (Parking + LCD/OLED)

### [Smart Parking]
- Thay 6 ô KPI đơn giản bằng 4 card visualization có icon: RadialGauge tỉ lệ lấp đầy,
  SemiCircularGauge công suất (ngưỡng 70/90%), DonutChart chỗ đỗ, cụm VÀO/RA/TỪ CHỐI.
- Thêm BarChart VÀO/RA theo giờ (từ /api/parking/logs hiện có) + EventTimeline sự kiện bãi xe.
- Thêm sticker cho 2 card node và card cảnh báo cháy (hết ô vuông không icon).

### [LCD & OLED]
- `viz/Displays.tsx`: LcdPanel (LCD 16x2 nền vàng-xanh, scanline) dùng cho Smart Garden.
- Smart Classroom: OLED chuyển sang OledPanel chuẩn + bổ sung không khí/khoảng cách/đèn-quạt-cửa/chế độ.
- Smart Pool: OledPanel (từ Đợt C).

### [Kiem chung]
- `tsc --noEmit` OK; `npm run build` OK; không đổi API/handler/MQTT/firmware.

---

## [2026-12-24] - Industrial redesign Dot C: Pool + Garden visualization

### [Smart Swimming Pool]
- Water Level -> VerticalWaterTank (song animation, marker nguong) + RadialGauge thang 200cm.
- Motor 2 PWM -> SemiCircularGauge voi value=null => N/A, khong ve kim gia.
- Entry Gate -> DoorIndicator + BinarySensor E3F; Shower -> ShowerIndicator (gio nuoc khi ON) + E18.
- OLED -> OledPanel chuan; lich su -> DonutChart accepted/rejected + chip hoat dong voi sen.
- Giu nguyen Remote Control Panel (handler/payload/state).

### [Smart Garden]
- Do am dat -> SemiCircularGauge co threshold marker tu /api/settings; Nhiet do -> ThermometerGauge;
  Do am KK -> RadialGauge; Muc nuoc -> VerticalWaterTank co low/high marker.
- Them PumpIndicator + FanIndicator (animation chi khi ON that) va AutomationFlow trong Decision Engine.

### [Kiem chung]
- `tsc --noEmit` OK; `npm run build` OK; cap nhat `docs/PROGRESS_INDUSTRIAL_REDESIGN.md`.

---

## [2026-12-24] - Industrial redesign Dot A+B(Dashboard): viz library + hero/background + Dashboard gauges

### [Moi — frontend only]
- Thu vien visualization SVG: `components/viz/Gauge.tsx` (SemiCircularGauge, RadialGauge,
  ThermometerGauge, LinearGauge), `viz/Tank.tsx` (VerticalWaterTank co song), `viz/Panels.tsx`
  (DonutChart, Sparkline, Pump/Fan/Light/Door/Shower indicators co animation, BinarySensor,
  OledPanel, AutomationFlow, EventTimeline, TopologyDiagram).
- Hero banner rieng tung module (`ModuleHero` + `lib/moduleTheme.ts`) voi pattern SVG/CSS theo
  chu de (dots, waves, la cay, grid, chip, waveform...) — khong tai anh nang, khong doi API.
- Dashboard: RadialGauge ti le online, SemiCircularGauge cong suat bai xe (nguong 70/90),
  DonutChart phan bo thiet bi theo khu vuc, TopologyDiagram trong System Overview,
  EventTimeline cho canh bao gan day.
- Animation nhe, tat khi `prefers-reduced-motion`.
- File theo doi tien trinh: `docs/PROGRESS_INDUSTRIAL_REDESIGN.md`.

### [Kiem chung]
- `tsc --noEmit` OK; `npm run build` OK; khong sua backend/API/MQTT/firmware.

---

## [2026-12-24] - Dot 6: AI Campus Assistant + tro ly giong noi Classroom (UI sinh dong, giu nguyen logic)

### [AI Assistant]
- Sticker robot dong o tieu de; 4 chip goi y nhanh (Tinh trang he thong, Vuon thong minh,
  Canh bao chua xu ly, Bat den phong A101) — bam la goi dung `sendMessage` hien co.
- Nut mic/nhan gui dung sticker 3D; giu nguyen Voice AI, TTS, fallback, quyen dieu khien.

### [Smart Classroom — Voice Assistant]
- Thanh **4 buoc truc quan**: Nghe lenh → Gui lenh → Cho ACK node → Ket qua (mau teal khi dang
  chay, xanh khi xong, gach khi loi) — chi hien thi tu cac state `listening/voiceStatus/
  voiceError/transcript` san co, KHONG doi logic ACK/timeout 8 giay/Web Speech API.
- Sticker 3D cho nut Noi lenh / Dung / Tat phan hoi tieng noi / Gui chu.

### [Kiem chung]
- `npx tsc --noEmit` OK; `npm run build` OK; khong sua backend/API/handler.

---

## [2026-12-24] - Dot 5: polish Master & Thiet bi / Ho so / Cau hinh (sticker + style dong bo)

### [Frontend-only]
- **Master & Thiết bị**: 4 card trạng thái (MQTT Broker, Database, Uptime, Dashboard đang mở) có sticker
  3D động; tiêu đề Danh sách node, Lịch sử lệnh điều khiển, nút Khởi động lại node dùng sticker.
- **Hồ sơ Sinh viên & Nhân sự**: sticker cho tiêu đề Danh sách hồ sơ, nút Thêm hồ sơ, Xuất CSV.
- **Cấu hình Hệ thống**: tiêu đề nhóm cài đặt, nút Lưu cấu hình, card Tài khoản hiện tại dùng sticker.
- Không đổi API/handler/logic/payload; `tsc --noEmit` + `npm run build` OK.

---

## [2026-12-24] - Dot 4: Smart Parking KPI/occupancy + Alert Center polish (frontend-only)

### [Smart Parking]
- 6 KPI card theo prompt (Tổng sức chứa, Xe hiện tại, Vị trí trống, Xe vào hôm nay, Xe ra hôm nay,
  Lượt từ chối) kèm sticker 3D động.
- Thanh **Tỷ lệ sử dụng bãi xe** riêng, đổi màu theo ngưỡng (teal < 70%, amber >= 70%,
  brick >= 90% + nhắc cảnh báo PARKING_NEARLY_FULL), hiển thị doanh thu hôm nay từ API hiện có.
- Lịch sử xe ra vào: tìm kiếm (biển số/tên/MSSV/RFID), lọc chiều VÀO/RA, lọc kết quả,
  cột Chiều, phân trang 10 dòng/trang (lấy tối đa 100 bản ghi gần nhất), xuất CSV — giữ
  nguyên API `/api/parking/logs`.
- Giữ nguyên toàn bộ nút điều khiển barie (`/api/parking/control` payload gate) và cảnh báo cháy.

### [Alert Center]
- Sticker 3D cho tiêu đề/danh sách, nút Xuất CSV, Xác nhận tất cả; giữ nguyên filter/ack/delete/CSV.

### [Kiem chung]
- `npx tsc --noEmit` OK; `npm run build` OK; không đổi backend/API/handler.

---

## [2026-12-24] - Dot 3: sticker 3D dong + Decision Engine Garden + nut bam sinh dong

### [Moi]
- `components/shared/Sticker.tsx`: bộ **18 sticker SVG 3D động** (leaf, drop, car, grade,
  robot, bell, chart, wifi, cpu, gear, gate, shower, fan, bulb, pump, flame, shield, sun):
  gradient bóng khối + highlight + drop-shadow; hover/nhấn nút cha thì **nảy lên, nghiêng
  nhẹ**; `idle` lơ lửng; quạt xoay `sticker-spin`; tự tắt khi `prefers-reduced-motion`.
- `globals.css`: thêm CSS animation `.sticker`, `.sticker-idle`, `.sticker-spin`.
- **Smart Garden**: thêm card **Decision Engine** (IF đất khô → bật bơm; đủ ẩm → tắt bơm;
  hết nước → dừng bơm) đánh giá theo ngưỡng `/api/settings` + giá trị hiện tại, chỉ hiển thị.
- Sticker được gắn vào: 4 card cảm biến Garden, nút Auto/Manual/Bơm/Quạt, 4 card + nút điều
  khiển Pool, nút Auto/Manual/Đèn/Quạt/Cửa + Trợ lý giọng nói Classroom, nút barie Parking,
  và 5 tile **Truy cập nhanh** ở Dashboard (tile sticker 3D có hiệu ứng hover/nhấn).
- Chỉ frontend, không đổi API/handler/logic; `tsc --noEmit` + `npm run build` OK.

---

## [2026-12-24] - UI/UX Redesign theo writing-block.md (Dot 1+2: khung platform + trang IoT Core + Smart Pool)

### [Moi] Frontend-only (khong sua backend/firmware/MQTT)
- Design tokens moi: `--app-teal #0F6E6E`, `--app-success #1F7A4D`, `--app-warning-amber`,
  `--app-info #2563A8`, `--app-unknown`; giu palette kem–trang–den + gach `#8A2B1B`.
- Sidebar 5 nhom: **Tong quan · Campus Modules · IoT Core · Monitoring · Administration**,
  them nut thu gon/mo rong (luu localStorage), active teal.
- Header: breadcrumb Nhóm/Trang, pill trang thai MQTT Online/Offline (tu /api/system/status),
  chuong canh bao kem so chua xac nhan.
- Dashboard: them khoi **System Overview** (Backend, MQTT, Database, WebSocket, Gateway).
- 5 trang moi chi doc (chi dung API hien co):
  `IoTDevicesClient` (Device Registry + filter/nhom/drawer), `LiveTelemetryClient`
  (garden history chart 1–72h + snapshot classroom/pool/parking), `NetworkMonitorClient`
  (MQTT metrics, worker/queue/lag, node connectivity, ESP-NOW N/A),
  `AutomationRulesClient` (IF/THEN read-only tu settings + rules.py),
  `AnalyticsClient` (bieu do theo gio + CSV xuat tu API hien co).
- **Smart Swimming Pool** viet lai giao dien theo prompt: 4 card live (Water Level,
  Motor 2 Pump 385 PWM N/A, Entry Gate MG90S + E3F, Shower Motor 1 + E18), Remote Control
  Panel (mode hien thi, gate, shower — giu nguyen handler/payload), Sensor Monitoring E3F/E18,
  OLED panel mo phong, lich su vao ho co tim kiem + loc ket qua.

### [Bao toan]
- Khong doi REST API, WebSocket, MQTT, JWT, DB schema, firmware, GPIO, PWM/servo/relay logic.
- Giu nguyen debounce WS 250ms, cache patch node.status, polling an toan 15s, timeout voice 8s.
- Report chi tiet: `docs/REPORT_UI_REDESIGN.md`.

### [Kiem chung]
- `npx tsc --noEmit` OK; `npm run build` OK (Next.js 216 kB page, static export OK).

---

## [2026-12-22] - Fast-push chay ngay trong luong paho (lag MQTT->WS < 0.1s)

### [Sua]
- `backend/mqtt_bus.py`: them hook `bus.fast_forward` duoc goi ngay trong `_on_message`
  (luong paho, TRUOC khi xep hang doi worker) — truoc do fast-push nam trong handler nen
  van phai cho hang doi bucket ~0.5s.
- `backend/dispatch.py`: `_fast_forward` dieu phoi theo topic ->
  `system.fast_node_status`, `garden.fast_garden_reading`, `pool.fast_pool_shower`,
  `classroom.fast_classroom_update`.
- `handlers/classroom.py`: tach `_parse_classroom_telemetry()` dung chung cho fast-push
  va handler DB; bo khoi fast-push trung trong handler.
- `mqtt_bus.stats()` giu cac so do `handler_ms_avg/max`, `lag_ms_avg/max`, `queue_backlog`.
  Do duoc sau khi tach worker pool: hang doi 0, handler van ~1s (DB TiDB xa), nen fast-push
  o luong paho la can thiet de web doi trang thai tuc thi.

---

## [2026-12-22] - Fast-push truc tiep tu payload tho: web doi trang thai < 0.3s

### [Backend] (push WS NGAY truoc khi ghi DB)
- `handlers/system.py` `handle_node_status`: push `node.status` (fast=True) truoc `upsert_node`;
  bo push trung sau commit.
- `handlers/garden.py` `handle_garden_data`: push `garden.reading` fast ngay sau khi parse
  payload (truoc `get_garden_config`/DB); ban day du sau commit vẫn giữ để đồng bộ lịch sử.
- `handlers/classroom.py` `handle_classroom_data`: push `classroom.update` fast với các
  trường telemetry (light/fan/door/presence/flame/air…) trước khi ghi DB.
- `handlers/pool.py` `handle_pool_shower`: push `pool.shower` fast trước khi ghi DB.

### [Web] `useCampusWebSocket.ts`
- Thêm patcher cache trực tiếp: `patchClassroomCache` (merge field vào dashboard.classroom
  + classroom.state), `patchGardenCache` (cập nhật `latest` của zone + pump/mode trong
  dashboard.garden + garden.summary), `patchPoolCache` (sprayer_state/person_detected).
- Quy tắc: event **fast** → chỉ vá cache (hiện ngay); event **đầy đủ sau DB** → vá + refetch
  để đồng bộ bảng/lịch sử (debounce 250ms).

### [Firmware]
- `garden_01/garden_logic.cpp` + `classroom_a101/classroom_logic.cpp`: publish telemetry ngay
  khi trạng thái đổi (IR/presence/flame/relay/cửa/bơm/quạt) — chống trùng 500ms.

---

## [2026-12-22] - Fix do tre 5-10s: tach luong xu ly MQTT + firmware gui telemetry ngay khi doi

### [Chan doan do truc tiep MQTT vs WebSocket 40s]
- Message MQTT den broker luc t=6/16/26/36s nhưng WS `garden.reading` chi phat luc
  11.6/24.3/36.1s **=> tre 5.6-10.1s**; `classroom.update` tre 0.4-5.4s.
- Nguyen nhan: `mqtt_bus._on_message` goi handler **tuan tu ngay trong luong paho**;
  moi handler mo session DB TiDB (remote) + commit ~0.3-0.6s => hang doi don dan,
  message moi phai cho 5-10s moi duoc xu ly va push WS.
- Cong them firmware: garden chi publish telemetry **10s/lan**, classroom **5s/lan**
  => vay tay truoc IR phai cho toi nhip ke tiep moi co du lieu len web.

### [Sua backend]
- `backend/mqtt_bus.py`: **worker pool 6 luong** + 6 hang doi; paho chi nhan message
  va `put_nowait` (khong ghi DB) -> het block luong nhan. Cung topic -> cung worker
  (giu dung thu tu), cac topic khac chay song song. Co bao ve `queue.Full` (drop +
  dem `dropped`), them so do `handler_ms_avg/max`, `lag_ms_avg/max`, `queue_backlog`,
  `workers` trong `/api/system/status` (muc `mqtt`). Canh bao log neu tre > 2000ms.

### [Sua firmware]
- `firmware/garden_01/garden_logic.cpp`: gui telemetry NGAY khi `ir_detected`, trạng thái
  bơm, quạt hoặc mode đổi (chong trung 500ms) — không chờ nhịp 10s.
- `firmware/classroom_a101/classroom_logic.cpp`: gui telemetry NGAY khi presence/PIR,
  lửa, đèn, quạt, cửa đổi (chong trung 500ms) — không chờ nhịp 5s.
- parking-01/02, pool-01 vốn đã publish ngay khi có sự kiện (quẹt thẻ, cháy, vòi sen).

### [Kiem chung]
- `python -m py_compile` / ast parse OK; do lai lag sau deploy (xem PROGRESS).

---

## [2026-12-22] - Web cap nhat trang thai REALTIME (het tre ~2s)

### [Sua] `smart_campus/src/hooks/useCampusWebSocket.ts`
- Giam debounce invalidate **1500ms -> 250ms** (truoc day moi event node.status phai cho
  1.5s roi moi refetch toan bo dashboard ~0.3-1.5s => tre ~2s).
- **Va truc tiep cache** khi nhan event `node.status`: cap nhat ngay `status`, `last_seen`,
  `rssi`, `ip_address`, `uptime_seconds`, `free_heap`, `name`, `role` cho node trong cache
  `['campus','dashboard']` va `['campus','master']`, dong thoi tinh lai
  `status.nodes_online/nodes_total` => trang thai online/offline doi **ngay lap tuc**
  khong cho round-trip API. Chi refetch khi node moi chua co trong cache.
- Map them su kien `system.*` -> `dashboard/master`.
- Khi WebSocket **ket noi lai** (rot mang) tu dong invalidate toan bo `['campus']` de dong bo.
- `GardenClient/Classroom/Parking/Pool/Alerts`: nho debounce 250ms ma cac module cap nhat
  gan nhu tuc thi sau khi board gui telemetry.

### [Sua] Luoi an toan polling
- `shared.tsx` `useCampusQuery` + `DashboardClient`: them `refetchInterval: 15_000`
  (React Query tu tam khi tab an) — neu WS bi chan/mat ket noi van cap nhat <= 15s.

### [Kiem chung]
- `npx tsc --noEmit` OK; `npm run build` OK (Next 14 build thanh cong).
- API `/api/dashboard` do duoc 0.30-0.36s (lan dau 1.46s khi Render thuc giay).

---

## [2026-12-22] - GOP GATEWAY MASTER VAO BOARD CLASSROOM (5 ESP vat ly / 6 node web)

### [Moi]
- `firmware/classroom_a101/gateway_master.cpp/.h`: port toàn bộ `master_01/gateway_logic`
  vào board classroom — heartbeat `master` 6s (fw `2.2.0+gw`), nhận state/alert ESP-NOW,
  hàng đợi alert + flush `source: espnow-gateway` khi có mạng lại, mirror còi cháy →
  parking-01, rules tưới garden khi offline (bơm 60s/cooldown 5 phút).
- `config.h`: `#include "espnow_protocol.h"` trước `config.local.h`; khối cấu hình
  `GATEWAY_ON_BOARD` (mặc định `1`), `PEER_COUNT/PEERS` (fallback + `#warning` nếu thiếu),
  các hằng `OFFLINE_AFTER_MS`, `ESPNOW_POLL_MS`, `GATEWAY_AUTO_IRRIGATION`, `GW_SOIL_*`,
  `GW_WATER_MIN`, `GW_PUMP_DURATION_S`, `GW_PUMP_COOLDOWN_MS`.
- `classroom_a101.ino`: gọi `gw_master_init()/gw_master_update()/gw_master_on_mqtt_connected()`;
  khi `GATEWAY_ON_BOARD 1` thì `#if` tắt `espnow_link_*` (tránh gọi `esp_now_init()` 2 lần).
- `config.local.h` + `.example`: thêm `PEERS` 4 node (garden-01, parking-01, parking-02,
  pool-01 — không gồm classroom vì nó là master).
- `PROMPT_GOP_MASTER_CLASSROOM.md`: prompt từng bước + bảng kiểm chứng; cập nhật
  `docs/TOAN_BO_HE_THONG.md`, `docs/KICH_BAN_DEMO_6_BOARD.md` (5 board vật lý / 6 node web),
  README classroom + master_01 (phương án dự phòng).

### [Luu y]
- Không nạp `firmware/master_01` khi đã gộp (tránh 2 nguồn heartbeat `master` ghi đè nhau).
- Trên web node `master` và `classroom_a101` cùng IP/MAC (cùng 1 chip) — bình thường.
- Mất điện phòng A101 = mất cả gateway → muốn an toàn dùng `GATEWAY_ON_BOARD 0` + master_01 riêng.

---

## [2026-12-22] - Sua pool-01 spam MQTT (154 ban tin/20s) lam nghen broker/backend

### [Sua]
- `firmware/pool_01/pool_01.ino` `publishShower()`: điều kiện throttle cũ so
  `currentMotor1 == (lastPwmOut > 0)` và `lastShowerSent` → khi vòi sen bật tay (motor1=1
  trong khi PWM=0) điều kiện luôn sai → gửi `campus/pool/shower` **mỗi vòng loop**
  (đo được 154 tin/20 giây) làm nghẽn EMQX/Render, ảnh hưởng heartbeat các node khác.
  Nay lưu riêng `lastPersonSent / lastSprayerSent / lastModeSent`: chỉ gửi khi **có thay
  đổi thật** hoặc định kỳ 30s (và khi `force`). Các chỗ reset cờ cũng đặt lại 3 biến này.

### [Chan doan them (bắt MQTT 20s)]
- Bản tin sống hiện tại: gateway heartbeat 6s ✓, garden-01 heartbeat 6s + data 10s ✓,
  pool-01 heartbeat + (trước khi sửa) shower spam ✗ → sau khi nạp lại pool_01 hết spam.
- **parking-01, parking-02, classroom_a101 không gửi bản tin sống nào trong lúc đo**
  (board đang tắt/mất WiFi/đang nạp) → cần kiểm tra nguồn & Serial các board này.

---

## [2026-12-22] - Het nhay loan online/offline: bo retained replay + dung gio backend nhan

### [Sua] (goc re cua "online nhay ngau nhien")
- `mqtt_bus._on_message`: đánh dấu `_retained=True` cho message retained mà broker phát
  lại lúc backend subscribe lại (restart/deploy) trên `campus/nodes/*/status` và
  `campus/system/status`.
- `handle_node_status` + `handle_master_status`: **bỏ qua** bản retained replay (trước đây
  chúng ghi đè last_seen bằng timestamp cũ → node vừa live thành offline, hoặc ngược lại
  → trạng thái nhảy loạn mỗi lần backend restart / broker gửi lại retained).
- `handle_node_status`: online/offline tính theo **giờ backend nhận được heartbeat**
  (`now()`), không tin `timestamp` trong payload nữa — đồng hồ board chưa đồng bộ NTP
  hoặc bị trôi (vd classroom gửi timestamp trễ ~10 phút) trước đây làm node offline giả
  dù vẫn đang gửi tin đều.

### [Chan doan thuc te (bắt trực tiếp MQTT 25s)]
- Live: `garden-01` heartbeat 6s + data 10s ✓, gateway `campus/system/status` 6s ✓,
  `pool-01` gửi đều ✓.
- Các message `parking-01/02`, `pool-01` chỉ nhận **retained cũ** (không có timestamp) và
  `classroom` 1 bản timestamp trễ ~10 phút → xác nhận nguyên nhân replay + lệch giờ.
- Board cần nạp lại bản firmware mới (có `timestamp` trong heartbeat) vẫn nên nạp để dữ liệu
  đồng bộ đẹp, nhưng **không còn cần cho tính online nữa**.

---

## [2026-12-22] - Sua trang thai online sai tren web (master online ao + timestamp heartbeat)

### [Sua]
- **`master` online ảo**: backend tự publish `campus/system/status` lúc connect MQTT
  (`node_id:"master", status:"online"`) → bị chính handler `handle_master_status` ghi
  đè node master thành online mãi, còn watchdog lại **bỏ qua role master**.
  Nay: heartbeat backend có `source:"backend"` và `handle_master_status` **bỏ qua** message
  đó → node `master` chỉ online theo heartbeat thật của board gateway `master_01`;
  `check_offline_nodes` **bao gồm cả master** → gateway mất điện/offline sau 90s sẽ
  chuyển Ngoại tuyến + alert. `name` node lấy từ payload gateway ("Smart Campus Master Gateway").
- **Heartbeat parking-01, parking-02, pool-01** thêm trường `timestamp` (epoch) → khi
  broker replay retained heartbeat cũ sau khi backend restart, backend tính đúng tuổi
  (không "online giả" 90s). garden/classroom/gateway đã có sẵn.
- **Web**: `formatAgo()` mới — Trang Tổng quan (danh sách 6 thiết bị) và card node ở
  Smart Parking hiện thêm "vừa xong / 3 phút trước / 2 giờ trước" để thấy ngay lần
  cập nhật cuối, dễ phân biệt board đang tắt thật hay chỉ chậm heartbeat.

### [Ghi chu]
- Lúc kiểm tra: chỉ `pool-01` đang gửi heartbeat thật (online); garden-01 (last 06:22),
  classroom (09:44), parking-01/02 (09:39) ngừng gửi 20 phút–3 giờ trước → offline thật
  (WiFi các board yếu −74…−90 dBm). Cần nạp firmware mới (timestamp) + bật lại các board.

---

## [2026-12-22] - Kich ban demo 6 board

### [Them]
- `docs/KICH_BAN_DEMO_6_BOARD.md`: kịch bản demo ~20 phút cho **6 board** — Phần A có
  Internet (13 màn: Tổng quan 6/6 · Garden cảm biến/quạt/bơm · Classroom OLED/voice ·
  Parking 2 node RFID + barie · Parking-02 cháy/khí · Pool PID + điều khiển web ·
  AI bong bóng · Cảnh báo/Cấu hình/Master) và Phần B mất Internet (gateway ESP-NOW
  5 peer: tưới garden, báo cháy mirror, lưu sự kiện, gửi bù khi có mạng); checklist
  bằng chứng + bảng xử lý nhanh sự cố.

---

## [2026-12-22] - Tong quan: dung 6 thiet bi ESP32 (bo node placeholder garden-02/expansion-01)

### [Sua]
- `db/seed.sql`: bỏ 2 node placeholder `garden-02`, `expansion-01` (cùng garden_nodes/alerts mẫu của chúng) → seed chỉ còn đúng **6 node thật**: master, classroom_a101, garden-01, parking-01, parking-02, pool-01.
- `POST /api/system/migrate`: thêm 4 bước dọn placeholder trên DB đang chạy (alerts, garden_logs, garden_nodes, nodes).
- `DashboardClient`: `NODE_IDS` thêm **parking-02** (đủ 6) + tiêu đề tự động **"Trạng thái 6 thiết bị ESP32"**; thẻ KPI "ESP32 Online" dùng `nodes_total` từ DB nên hiện **x/6** sau khi dọn.

---

## [2026-12-22] - Web Vercel: Parking hien du 2 node (giu xe + bao chay), Pool hien trang thai node

### [Them]
- Backend `GET /api/parking/summary`: trả thêm `nodes` (mọi node role=parking:
  trạng thái, firmware, IP, MAC, RSSI, last_seen) và `fire` (trạng thái cháy/khí suy từ
  cảnh báo mới nhất của parking-02: `alarm` khi PARKING_FLAME/PARKING_GAS_LEAK, `safe`
  khi PARKING_SAFE, `unknown` nếu chưa có).
- **Trang Smart Parking (Vercel)** thêm 2 khối:
  1. **"Hai node bãi xe"** — card cho `parking-01 · Giữ xe (RFID)` (MFRC522, LCD 20x4 3 màn,
     IR vào/ra, cảm biến ánh sáng, LED đỏ/xanh, còi, lưu NVS) và `parking-02 · Cảnh báo
     cháy & khí` (TFT ILI9341, DHT11, MQ-2, cảm biến lửa, còi): badge Trực tuyến/Ngoại
     tuyến, IP, firmware, RSSI, cập nhật lúc.
  2. **"Cảnh báo cháy & khí — parking-02"**: banner AN TOÀN / CẢNH BÁO CHÁY-KHÍ (đỏ gạch)
     / chưa có dữ liệu, kèm nội dung + thời điểm cảnh báo mới nhất và ghi chú TFT+còi
     chạy độc lập, bù qua ESP-NOW khi mất mạng.
  - Thẻ Barie hiện cảnh báo nhỏ khi `parking-01` ngoại tuyến (lệnh có thể không tới).
- **Trang Smart Swimming Pool** thêm dải trạng thái node `pool-01` (online/offline, phần
  cứng, IP, firmware, cập nhật lúc).
- Types: `ParkingSummary.nodes/fire` (`ParkingNodeInfo`, `ParkingFireStatus`).

---

## [2026-12-22] - Dong bo kich ban mat Internet cho ca 6 board (ESP-NOW v2 + gui bu)

### [Them]
- `PROMPT_DONG_BO_OFFLINE_6_BOARD.md`: prompt + biên bản 6 bước đồng bộ offline.
- `espnow_protocol.h` **v2** (copy 6 firmware): thêm `ECMD_BUZZER (0x06)` và
  `espnow_alert_t` (86 byte, type `0x82`, broadcast) + static_assert.
- `espnow_link.cpp/.h` cho **parking-01, parking-02, pool-01, classroom_a101**
  (state mapping riêng từng board theo bảng trong prompt; nhận PUMP/FAN/BUZZER/REBOOT).
- **Hàng đợi gửi bù (RAM)** khi mất MQTT: parking-01 (entry/exit/alert, 16), parking-02
  (alert 8 + broadcast ESP-NOW), pool-01 (pool/entry 6); tự flush khi MQTT kết nối lại.
- `master_01`: `PEERS` 5 node (garden, classroom, parking-01/02, pool-01); nhận cả gói
  state `0x81` & alert `0x82`; mirror còi báo cháy → parking-01 khi nhận PARKING_FLAME;
  lưu alert nhận qua ESP-NOW (10) và đẩy lùi lên `campus/parking/alert` (source
  `espnow-gateway`) khi mạng trở lại; rules tưới chỉ áp cho node `garden*`.

### [Sua]
- `garden_01/espnow_link.cpp`: **ensurePeer trước khi trả state** (bug: trước chưa
  esp_now_add_peer → node không trả lời được gateway) + nhánh ECMD_BUZZER.
- `docs/MQTT_TOPICS.md` mục 11.0 (v2), `docs/TOAN_BO_HE_THONG.md` mục 4.4 (ma trận
  offline 6 board), `PROGRESS.md`, README các firmware mới.

---

## [2026-12-22] - Tich hop firmware team: parking-01 (RFID), parking-02 (chay/khi), pool-01 (PID)

### [Them]
- `firmware/parking_01/` — từ `team/parking_esp_2` (**giữ nguyên chân + toàn bộ kịch bản**:
  LCD 20x4 3 màn, MFRC522, IR vào/ra, LDR 5 mức, LED đỏ/xanh, còi, nút ngắt, NVS, giờ VN).
  Thay ThingsBoard → **MQTT EMQX TLS 8883**; publish `campus/parking/register`,
  `campus/nodes/parking-01/status` (heartbeat 10s retained), `campus/parking/entry|exit`
  đúng payload backend (`rfid_uid, plate_number, event_time ISO giờ VN, barrier,
  auth_result, match_type, note`), alert `PARKING_UNKNOWN_CARD` / `PARKING_FULL` /
  `PARKING_LIGHT`; subscribe `campus/control/parking-01` (`cmd:gate open|closed|deny` →
  LED + còi 3s). Kèm README + WIRING.
- `firmware/parking_02/` — từ `team/parking_esp_1` (cảnh báo cháy/khí: TFT ILI9341, DHT11,
  MQ-2, lửa, còi — giữ nguyên). Thêm WiFi/MQTT EMQX: register, heartbeat 10s retained,
  alert khi trạng thái **đổi**: `PARKING_FLAME`, `PARKING_GAS_LEAK`, `PARKING_SAFE`.
  Kèm README + WIRING.
- `firmware/pool_01/` — từ `team/code_swimming_pool` (giữ nguyên servo/E3F/E18/relay/
  HC-SR04/PID/setpoint+nghỉ 3s/4 nút/OLED/RGB). Thay ThingsBoard → EMQX: register,
  heartbeat 10s retained, `campus/pool/entry` khi servo mở cửa (chiều cao =
  **mực nước × `POOL_HEIGHT_SCALE`(10)**, `pool_type` `POOL_TYPE_SENT`), `campus/pool/shower`
  theo trạng thái đổi + 30s, subscribe `campus/control/pool-01` (`gate open|closed`,
  `sprayer on|off` → tự chuyển MANUAL). Kèm README + WIRING.
- `config.h` + `config.local.h.example` cho cả 3 board (WiFi/MQTT EMQX, không hardcode
  trong .ino nữa — thay mật khẩu ThingsBoard cũ bằng `config.local.h`, đã gitignore).
- Web (Vercel): trang Smart Parking thêm nút **Làm mới** + ghi chú "gửi tới node parking-01
  qua MQTT"; trang Smart Swimming Pool thêm nút **Làm mới** + ghi chú quy ước chiều cao
  HC-SR04 × 10 của firmware pool-01; mô tả trang nhắc node parking-01/02, pool-01.

### [Sua]
- `docs/TOAN_BO_HE_THONG.md`, `README.md`, `PROGRESS.md`, `DANH_GIA_WEB_VERCEL.md`,
  `KICH_BAN_DEMO_MASTER_GARDEN.md`: 3 node parking/pool có firmware thật trong repo.
- Sẵn sàng nạp: `parking-01` (MAC 30:76:f5:90:c9:4c), `parking-02` (30:76:f5:92:7e:00),
  `pool-01` (68:9D:D2:C1:58:4C).

---

## [2026-12-22] - Prompt tich hop firmware team (parking x2 + pool)

### [Them]
- `PROMPT_TICH_HOP_TEAM_FIRMWARE.md`: prompt 8 bước tích hợp 3 firmware nhóm
  (`team/parking_esp_1` = cảnh báo cháy → **parking-02**, `team/parking_esp_2` = RFID
  bãi xe → **parking-01**, `team/code_swimming_pool` = hồ bơi PID → **pool-01**) vào
  hệ thống: giữ 100% chân & kịch bản gốc, chỉ thêm MQTT EMQX Cloud + đúng hợp đồng
  web (entry/exit/alert/heartbeat/control), quy ước chiều cao hồ = mực nước × 10,
  checklist nghiệm thu từng kịch bản + tài liệu.

---

## [2026-12-21] - Tai lieu tong hop toan bo he thong

### [Them]
- `docs/TOAN_BO_HE_THONG.md` (360 dòng): kiến trúc tổng thể + sơ đồ; danh mục **7 dịch vụ**
  (Vercel, Render, TiDB Cloud, EMQX Cloud, Gemini, GitHub Actions, local) kèm cấu hình/env/
  quy trình build; phần cứng & firmware 3 board (chân, chức năng, MAC thực tế, ESP-NOW);
  hợp đồng MQTT + WebSocket + toàn bộ REST API; 12 bảng + 2 view DB; 10 khoá Settings;
  **quy trình dựng từ số 0 (12 bước)** + quy trình cập nhật/vận hành + endpoint bảo trì;
  **mô tả đầy đủ mọi thứ web hiện có** (chung toàn web + 9 module + dashboard Render);
  bản đồ tài liệu; giới hạn & việc còn lại.

---

## [2026-12-21] - Cau hinh He thong: mo rong nguong canh bao (DB-driven)

### [Them]
- `settings_store`: them 6 khoa nguong vao `_PUBLIC_KEYS`/`config_defaults`:
  `garden_water_low`, `garden_water_high`, `garden_temp_high`,
  `garden_pump_max_seconds`, `garden_pump_cooldown`, `parking_warn_occupancy_pct`.
- `api/settings.py`: nhận + validate 6 trường mới (PUT /api/settings); GET trả đủ 10 ngưỡng.
- **Rules engine đọc ngưỡng từ DB** (fallback .env): `decide_irrigation()`
  (đất tưới/dừng, nước thấp, thời gian bơm, cooldown), `build_environment_alerts()`
  (nhiệt độ cao, nước cao — thêm tham số `db`), parking nearly-full theo
  `parking_warn_occupancy_pct`.
- **SettingsClient**: 4 nhóm thẻ — Hồ bơi / Vườn–tưới tự động / Vườn–cảnh báo /
  Bãi xe (10 ô số kèm đơn vị), nút **Khôi phục mặc định**, ghi chú thay đổi có hiệu
  lực ngay; cột tài khoản giữ nguyên.

---

## [2026-12-21] - Dot 3 (P2): quat Garden tren web, chi tiet node, toast realtime, CSV

### [Them]
- **Quạt thông gió trên web**: `garden_logs` thêm cột `fan_state`/`fan_reason`
  (model + schema + migration), handler lưu từ telemetry, API trả `fan_state/fan_reason`;
  `POST /api/garden/control` nhận `fan: on|off|toggle` + `fan_duration`; trang Garden
  hiện badge **"Quạt: BẬT/TẮT (Tự động/Thủ công)"** + nút **Bật/Tắt quạt**; nút bơm
  cho phép **Tắt bơm cả khi đang Auto**.
- **Endpoint migration** `POST /api/system/migrate` (admin, idempotent): thêm cột
  `garden_logs.fan_state/fan_reason` + chuẩn hoá `zone_name` ("Vườn trường",
  "Vườn sau trường").
- **Drawer chi tiết node** (Master & Thiết bị): bấm vào dòng node → panel phải hiện
  đủ firmware, IP, MAC, RSSI, uptime, heap, cập nhật lúc, 8 lệnh gần nhất của node +
  nút **Khởi động lại node** (có ConfirmDialog, gọi `POST /api/nodes/{id}/command`).
  Node chưa từng kết nối có nhãn "chưa kết nối".
- **Toast cảnh báo realtime** (`AlertToaster`): nghe WS event `alert.new` → toast góc
  trái dưới (viền trái gạch cho critical/warning, tự ẩn 7s, tối đa 3 toast).
- **Xuất CSV** (`lib/csv.ts`, có BOM cho Excel): Cảnh báo, Lịch sử lệnh, Hồ sơ.

---

## [2026-12-21] - Dot 2 (P1) + nut "Xoa tat ca" canh bao & lich su lenh

### [Them]
- **Backend**: `DELETE /api/alerts` (xóa TẤT CẢ cảnh báo) và `DELETE /api/control/log`
  (xóa TẤT CẢ lịch sử lệnh điều khiển) — chỉ admin/staff (`require_controller`), có log
  người thực hiện; `api.delete()` trong `smart_campus/src/lib/api.ts`.
- **UI**: nút **"Xóa tất cả"** (viền đỏ gạch) ở Trung tâm Cảnh báo và thẻ "Lịch sử lệnh
  điều khiển" (Master) — đều bọc `ConfirmDialog` cảnh báo không thể hoàn tác.
- **Favicon** `smart_campus/src/app/icon.svg` (ô đen chữ SC kem) — hết 404 favicon.
- Helper `formatTime`, `formatTimeHM`, `formatBytes` trong `campus/shared.tsx`.

### [Sua]
- **Múi giờ hiển thị**: `formatDate` trước đây parse ISO naive (UTC) như giờ địa
  phương → lệch 7 tiếng; nay thêm `Z` khi thiếu timezone và format theo
  `Asia/Ho_Chi_Minh`, kèm **năm** (bảng, cảnh báo, lệnh…).
- **Việt hoá enum**: Pool (`Hồ nhỏ/lớn`, `Đang mở/đóng`, `Đang phun/Tắt`, `Tự động/Thủ
  công`, `Được phép/Từ chối (chiều cao)`); Users (`Đang hoạt động/Đã khoá`); Settings
  (trạng thái + `Quản trị viên`); Master (vai trò `Gateway/Bãi xe/Hồ bơi/Vườn`; kết quả
  `Thành công/Đã gửi/Thất bại`; nguồn `Giao diện/Giọng nói/Tưới tự động/Trợ lý AI`;
  lệnh `Máy bơm/Quạt/Đèn/Cửa/Chế độ...`); Classroom (Đèn/Quạt/Cửa `Bật/Tắt/Mở/Đóng`,
  OLED `Có người/Không`, `CÓ CHÁY!/An toàn`); Garden (`Máy bơm: BẬT/TẮT`).
- **Định dạng**: Master node table dùng `formatDuration` ("5 phút 29 giây") +
  `formatBytes` ("175 KB") thay `1.104 s`/`175.184 B`; payload JSON rút gọn 90 ký tự
  (tooltip xem đầy đủ); Garden caption/trục X dùng `formatTime`/`formatTimeHM` (hết
  nhãn "22 21-12" lặp).
- **Chuỗi lỗi**: "Day len OLED" → "Đẩy lên OLED"; "Lan cuoi" → "Lần cuối:";
  "gửiir_detected" thêm khoảng trắng; placeholder tìm kiếm → "Tìm module… (nhấn /)".
- **Tương phản**: chữ phụ đậm hơn (`--app-text-soft` #8A8371 → #6B6455; slate-400/500
  chỉnh theo) — đạt ~4.6:1; nhãn OLED nền đen giữ màu sáng #A79F8B.

---

## [2026-12-21] - Dot 1 (P0) sau danh gia web: bao mat + canh bao + phan trang

### [Sua]
- **Master & Thiết bị**: che broker/DB host (chỉ hiện `o005••••••:8883`,
  `gate••••••dcloud.com`, ẩn user) — có nút **"Hiện/Ẩn thông tin kỹ thuật"** cho admin;
  bỏ chữ "Master/ Slave" → "gateway trung tâm"; "Da ket noi" → "Đã kết nối";
  uptime dùng `formatDuration()` ("18 phút 24 giây"), thẻ "Dashboard đang mở (phiên WS)".
- **Đăng nhập**: nút demo credentials **ẩn mặc định** (chỉ hiện khi đặt env
  `NEXT_PUBLIC_DEMO_MODE=1` trên Vercel); thêm nút ẩn/hiện mật khẩu (con mắt).
- **Dedupe cảnh báo backend** (`recent_duplicate_alert`): lọc theo **node_id** (trước
  đây node A offline làm mất cảnh báo node B); nới cửa sổ: offline 600s, môi trường
  vườn 1200s, parking denied 300s / unknown RFID 900s / nearly-full 900s, pool
  denied-height 600s → giảm spam mạnh.
- **Auto-resolve**: node gửi heartbeat online trở lại → tự động `acknowledged` các
  cảnh báo `SYSTEM_NODE_OFFLINE` cũ của node đó.
- **`/api/alerts`** trả thêm `filtered` (tổng số khớp bộ lọc) → AlertsClient hiện
  "Hiển thị 100 / N" + nút **"Tải thêm 100 cảnh báo"** (tối đa 500); đổi bộ lọc thì
  reset về 100.
- **"Xác nhận tất cả"** giờ bọc **ConfirmDialog** (không bấm nhầm).
- **Backfill cảnh báo cũ**: module `backend/alert_text.py` (dùng chung) +
  `tools/backfill_alert_diacritics.py` (CLI, `--env-file`, `--dry-run`) +
  **`POST /api/alerts/normalize-text`** (admin, idempotent — chạy từ server khi máy
  local bị TiDB chặn IP). Đã chuẩn hoá **toàn bộ 661 cảnh báo** trên DB cloud
  (garden, pool, parking, offline, classroom `A101:`); kiểm lại = **0 cảnh báo chưa có dấu**.

---

## [2026-12-21] - Danh gia toan dien web Vercel (tai lieu)

### [Them]
- `docs/DANH_GIA_WEB_VERCEL.md`: rà soát 9 module (1440px + 390px, console/network),
  liệt kê tất cả chỗ cần chỉnh sửa theo P0/P1/P2: lộ DB credential trên UI, nút demo
  credentials, cảnh báo spam 661 + phân trang, trộn Việt–Anh/enum thô (Pool/Users/
  Master/Classroom/Settings), lỗi format thời gian (`22 21-12`, `1.104 s`), chuỗi
  thiếu dấu ("Day len OLED", "Lan cuoi", "Da ket noi"), lỗi "gửiir_detected", tương
  phản chữ phụ thấp, favicon 404, search chỉ tìm module, thiếu quạt Garden trên web,
  thiếu lọc/sort/CSV/toast, trang chi tiết node, nhãn dữ liệu mẫu… kèm thứ tự ưu tiên.

---

## [2026-12-21] - Web Vercel: them bong bong tro ly AI noi (moi trang)

### [Them]
- `smart_campus/src/components/campus/FloatingAssistant.tsx`: nút tròn nổi góc phải
  dưới (nền đen, icon Sparkles — đổi thành X khi mở), bấm mở panel **Trợ lý AI Campus**
  dạng cửa sổ nổi (desktop 420px, mobile full chiều ngang; max-height cuộn được).
  Gắn vào `AppShell` → hiện trên **cả 9 module**, có `aria-expanded`/`aria-label`.
- Trang Tổng quan bỏ card Trợ lý AI trực tiếp (tránh trùng lặp) — dùng bong bóng nổi.

---

## [2026-12-21] - Tro ly AI tra loi dung gio Viet Nam (sua lech 7 tieng)

### [Sua]
- `backend/api/assistant.py`: context gửi Gemini bổ sung `local_time` /
  `local_time_iso` / `timezone` (giờ Việt Nam UTC+7 — server Render chạy UTC nên
  trước đây AI đọc `server_time` ra giờ UTC, lệch 7 tiếng); `last_seen` node và
  `created_at` cảnh báo đổi sang ISO kèm offset `+07:00` (`_vn_iso`).
- System prompt thêm quy tắc: hỏi giờ/ngày → **chỉ dùng `local_time`**, không dùng
  `server_time` (UTC).
- Câu trả lời tạm `_offline_reply` in thêm dòng "Thời gian hiện tại (giờ Việt Nam)".

---

## [2026-12-21] - Tro ly AI: doc tieng Viet chuan + bao ly do khi Gemini ban

### [Sua]
- **`AIAssistantPanel.tsx` TTS**: chọn giọng **tiếng Việt** (`vi-VN` → `vi*` → tên có
  "vietnam"), nạp danh sách giọng async + `voiceschanged`; làm sạch markdown/emoji
  trước khi đọc; **nếu máy không có giọng vi thì không đọc** (tránh đọc "lớ lớ") mà
  hiện cảnh báo cài giọng (Windows Settings → Speech hoặc Chrome/Edge mới); nút loa
  giờ có `aria-pressed` và tắt thì `speechSynthesis.cancel()` ngay.
- **`backend/api/assistant.py`**: `_offline_reply()` viết lại **tiếng Việt có dấu**
  (trước đây không dấu → TTS đọc sai/garbled) + trả thêm trường `fallback_reason`
  (HTTP code + message Gemini rút gọn) để biết vì sao phải trả lời tạm.
- Chip "Trả lời tạm — AI đang bận" có tooltip hiện `fallback_reason` (kèm HTTP code +
  message Gemini để chẩn đoán).
- **Sửa nguyên nhân AI luôn "đang bận"**: Gemini đã gỡ các model cũ
  (`gemini-2.5-flash`, `gemini-2.0-flash`, `gemini-2.0-flash-lite` → 404 "no longer
  available"); danh sách dự phòng đổi sang **`gemini-3.5-flash-lite`** và code tự
  động đọc gợi ý "use models/<ten>" trong lỗi 404 để thử tiếp model mới.

---

## [2026-12-21] - Tiep giao dien (bang + Classroom) & canh bao co dau tieng Viet

### [Them]
- `globals.css`: `.table-shell` (khung bo tron + scroll) và `.data-table` (header
  sticky nền kem, hàng 11px padding, hover hàng, không viền thừa).

### [Sua]
- Áp `.data-table` cho 6 bảng: Master & Thiết bị (node + lệnh), Parking, Pool (2),
  Users — thống nhất style, không còn `py-2 pr-3` rời rạc.
- **Classroom**: nhãn UI có dấu (Môn học, Giảng viên, Sĩ số, Có người, Báo cháy,
  Cảm biến & thiết bị, Chế độ Auto/Manual, Đèn/Quạt/Cửa, Chuyển cảnh OLED…),
  card cảm biến style mới (nền kem nhạt, giá trị 22–19px, `metric-label`), badge
  có dot, khung OLED thuần đen–kem bo 14px.
- **Cảnh báo có dấu tiếng Việt** (nguồn phát):
  - `backend/rules.py`: toàn bộ message cảnh báo + reason tự động (nhiệt độ cao,
    mực nước cao/thấp, độ ẩm đất, mất kết nối thiết bị, các lý do tưới).
  - `backend/handlers/parking.py`, `pool.py`, `garden.py`, `system.py`: message
    cảnh báo + message mặc định.
  - `firmware/garden_01/garden_logic.cpp`: toàn bộ `publish_ack` / `publish_alert`
    (tiếng Việt có dấu) + `ZONE_NAME = "Vườn trường"`.

### [Kiem thu]
- Đơn vị: gọi `build_environment_alerts()` → message có dấu đúng.
- `npx tsc --noEmit` + `npm run build` xanh; `.md` cập nhật cùng commit.

---

## [2026-12-21] - Web Vercel: nang cap giao dien chuyen nghiep (theo PROMPT_UI_PRO_VERCEL.md)

### [Sua]
- **Design system (`globals.css`)**: thêm token `--dur-fast/--dur/--ease-pop`,
  `--r-card/--r-ctl`; focus-visible toàn cục (viền đen 2px, input bỏ outline
  mặc định); scrollbar mảnh màu ấm; `prefers-reduced-motion`; keyframes `shimmer`;
  utility `.page-title/.page-desc/.section-title/.metric-value/.metric-label`.
- **UI nguyên thuỷ**: `button` thêm variant `soft`, size `lg`, prop `loading`
  (spinner), focus ring kem-đen, active nhấc 1px; `input/select/textarea` cao
  44px, viền ấm, hover/focus theo token, `aria-invalid` viền gạch; `badge`
  monochrome (ok = đen nền kem chữ, danger = gạch) + prop `dot`; `card` bo 16px,
  viền + bóng nhẹ hover; `skeleton` shimmer kem.
- **Layout**: Sidebar chia nhóm **Giám sát / Điều khiển / Hệ thống**, item active
  nền đen + vạch dọc, MQTT chip phẳng có chấm ping; Header có search cao 40px
  + gợi ý phím `/` (bấm `/` focus ô tìm), avatar chữ cái đen–kem, nút logout
  tooltip; AppShell bọc `max-w-[1440px]`.
- **PageHeader** viền dưới + `.page-title`; **StatCard** mới: icon trong ô vuông
  kem, giá trị tabular 30px, hover nhấc nhẹ, progress 6px có animation; giá trị
  rỗng hiển thị `—`.
- **Feedback**: SuccessBanner nền đen chữ kem, ErrorBanner trắng viền gạch,
  EmptyState có vòng icon; ModuleError/Loading skeleton theo bố cục thật.
- **Trợ lý AI**: bubble chat (user đen–kem góc phải, bot trắng viền góc trái),
  nút mic/gửi tròn 44px, chip **"Trả lời tạm — AI đang bận"** khi `fallback=true`.
- **Cảnh báo**: 4 thẻ KPI mới (Tổng/Chưa xác nhận/Critical/Warning) + dòng đếm
  "Hiển thị N cảnh báo khớp bộ lọc"; mỗi cảnh báo có viền trái 3px theo mức độ.
- **Garden**: thẻ cảm biến style mới (icon ô vuông, giá trị 26px), cảnh báo
  "chưa có dữ liệu từ node"; khung LCD mô phỏng nền đen chữ kem thuần; chart
  tooltip/legend font 12; badge pump/mode có dot.
- **Tổng quan**: thẻ ESP32 bỏ chuỗi broker thô, hiển thị "MQTT đang kết nối/mất
  kết nối".

### [Kiem thu]
- `npx tsc --noEmit` + `npm run build` xanh; live Vercel: 1440px & 390px không
  tràn ngang (`scrollWidth == innerWidth`), 0 lỗi console; ảnh `.freepi/ui-*.png`
  (before/after overview, alerts, mobile).

---

## [2026-12-21] - Prompt nang cap giao dien web Vercel chuyen nghiep

### [Them]
- `PROMPT_UI_PRO_VERCEL.md`: prompt chuẩn **9 bước** (B0 audit → B1 design system
  `globals.css` → B2 UI nguyên thuỷ → B3 Sidebar/Header/AppShell → B4 StatCard/KPI
  → B5 bảng/form/empty/skeleton → B6 9 module → B7 responsive & a11y → B8
  test/build/push/docs), kèm "luật bất biến" (palette đen-trắng-kem + 1 màu gạch,
  font Nunito, dark mode tắt, giữ hiệu ứng nhấn, không đổi API) và bảng tiêu chí
  thẩm mỹ tự chấm.

---

## [2026-12-21] - Trang Tong quan web Vercel: them o "Vườn thông minh"

### [Sua]
- `backend/api/dashboard.py`: bổ sung khối `garden` (`garden_summary`) vào `/api/dashboard`
  — trước đó endpoint gộp chỉ có 6 khối (status/nodes/parking/pool/classroom/alerts),
  thiếu vườn nên trang Tổng quan không có ô Garden (phải gọi riêng
  `/api/dashboard/garden`). Giờ 7 khối chạy song song, có mặt trong `_timing_ms`.
- `smart_campus/.../DashboardClient.tsx`: thêm thẻ **"Vườn thông minh"** (icon Leaf,
  giá trị = độ ẩm đất %, phụ đề = mực nước • bơm ON/OFF • chế độ, thanh tiến trình,
  bấm → mở module Garden); lưới 5 → 6 thẻ (`sm:2 / lg:3 / 2xl:6`).

---

## [2026-12-21] - Tro ly AI: chiu duoc Gemini qua tai (retry + model du phong + tra loi tam)

### [Sua]
- `backend/api/assistant.py`: `_call_gemini` khi Gemini tra 429/5xx hoặc thông báo
  "high demand/overloaded" → **thử lại 1 lần** (nghỉ 0.8-1s), nếu vẫn bận thì
  **đổi sang model du phong** `gemini-2.5-flash` → `gemini-2.0-flash` →
  `gemini-2.0-flash-lite` (ghi đè được bằng env `GEMINI_FALLBACK_MODELS`).
- Nếu tất cả model đều bận: `/api/assistant/chat` **không trả lỗi 502/503 nữa**
  mà trả lời tạm `_offline_reply(context)` — tóm tắt từ dữ liệu hệ thống thật
  (thiết bị online, vườn, phòng học, bãi xe, cảnh báo) kèm hướng dẫn thử lại;
  response có thêm `fallback: true`, `model: "local-fallback"`, actions rỗng
  (an toàn: không điều khiển thiết bị khi Gemini không phân tích được).

---

## [2026-12-21] - Dong bo 2 web theo firmware v1.2.1: bo the Anh sang, het 'undefined'

### [Sua]
- **Web Vercel** (`smart_campus`): trang Smart Garden bo the cam biên **Ánh sáng** (BH1750
  ñã gỡ khỏi firmware — tránh ô '— lux' mãi mãi), lưới 5→4 thẻ, sửa mô tả
  "Giám sát 4 cảm biến..."; sửa thẻ `<code>ir_detected` bị nền tối chữ tối trên trang Garden.
- **Dashboard Render** (`dashboard/`): bỏ thẻ cảm biến Ánh sáng (SENSORS); sửa lỗi
  hiện `undefined%` ở vòng Occupancy và `undefined lượt / undefined được phép`
  ở chip Swimming Pool (guard null → 0); màu trạng thái đèn lớp dùng màu đen chuẩn.

---

## [2026-12-21] - Web Vercel (smart_campus) doi giao dien toi gian: Nunito + kem-trang-den

### [Them]
- Font **Nunito** vao web Next.js: `smart_campus/public/fonts/` + `@font-face` trong
  `globals.css`, body font-family = Nunito (thay Inter).
- **Hieu ung khi nhan chon** trong `@layer base`: nut/nut bieu tuong thu nhỏ nảy
  (`:active scale(.95)` + hint ánh nền), icon lucide bên trong "pop" xoay nhé
  (`@keyframes icon-pop`), tab/muc active có `select-pop`.

### [Sua]
- Palette toi gian **kem-trắng-đen**: `:root` mới (nền `#F2ECDC`, card trắng, chữ
  `#111111`, 1 màu gạch `#8A2B1B` cho cảnh báo) + `@theme` ghi đè thang `slate`
  sang tông ấm và các màu `emerald/amber/rose/red` về đen/gạch.
- Thay toàn bộ mảng màu rực trong 25 file component (indigo/tím/xanh/…) về palette
  kem-đen (map hex thống nhất, giữ panel OLED/LCD nền đen chữ kem).
- Tắt chế độ tối (dark variant -> `.dark-never`) và bỏ nút "Đổi chủ đề" trên header
  để giao diện luôn nhất quán kem-trắng-đen.

---

## [2026-12-21] - Dashboard (backend /) doi giao dien toi gian: font Nunito + den-trang-kem

### [Them]
- Font **Nunito** (variable, `dashboard/Nunito/`) phục vụ qua mount mới `/fonts`
  trong `backend/main.py`; `@font-face` khai trong `dashboard/assets/css/app.css`
  (variable weight 200-1000, italic).
- Palette toi gian **den-trang-kem**: nen kem `#F2ECDC`, card trang `#FFFFFF`,
  chu den `#111111`, hai mau am `#4A4638`/`#8A8371`; ngoai den/trang/kem chi con
  **1 mau gach nhat `#8A2B1B`** cho danger/alert. Bo toan bo gradient + do bong
  + glow; vien mong den; nut/btn/tab/badge/tag dung trang thai dang dao (invert).
- Cap nhat mau chart (`charts.js`: grid/axis/legend theo palette), mau KPI, role
  node (`app.js`), icon cam bien doi emoji mau → ky tu don sac (◔ △ ◇ ☀ ▽),
  sua loi hien "FE0F" cua emoji nhiet do.

### [Sua]
- `.gitignore`: bo qua ban copy `/Nunito/` ill goc va `dashboard/Nunito/static/` (khong can,
  dung variable font).

---

## [2026-12-21] - Kich ban demo theo thu tu + master_01 nap that

### [Them]
- `docs/KICH_BAN_DEMO_MASTER_GARDEN.md`: kich ban demo 3 giai doan — **G1 master_01 +
  garden_01** (online + offline ESP-NOW, kem hieu chuan cam bien truoc demo),
  **G2 them classroom_a101**, **G3 parking (2 ESP) + pool (1 ESP) lam sau** (checklist
  them node, khong cam nhieu board khi nap).
- `PROMPT_DEMO_THEO_TU_TU.md`: prompt tung buoc cho agent/doi nhom theo kich ban tren.

### [Sua]
- `firmware/master_01/config.h`: sua loi compile redefinition PEERS (`#ifndef PEERS`
  khong dung duoc voi mang C++ → thay bang `#if PEER_COUNT == 0`).
- `firmware/classroom_a101/config.h`: `SHARED_MASTER 0` (tra vai heartbeat master
  cho gateway).
- `firmware/garden_01`: bump "1.2.1"; `[SYS]` in them `espnow=` + `mac=`.

### [Kiem thu thuc dia]
- 21/12: garden v1.2.1 nap that (espnow=ok, MAC 14:C1:9F:2B:38:E8); master_01
  v1.0.0 nap that (MAC 9C:96:D5:E9:0B:A4, ip 10.124.4.156, 1 peer garden-01);
  backend xac nhan `master fw 1.0.0 online` + `garden-01 fw 1.2.1 online`.

---

## [2026-12-17] - KIEN TRUC LAI: master gateway ESP (master_01) + ESP-NOW fallback

### [Them]
- **Firmware moi `firmware/master_01/`** — 1 con ESP32 lam master gateway:
  - ONLINE (MQTT ok): heartbeat role `master` len `campus/system/status`, quan
    sat telemetry — backend van la nguoi dieu phoi duy nhat (khong doi gi).
  - OFFLINE (mat MQTT >= 30s): tu dieu phoi bang **ESP-NOW theo MAC** — poll
    `GET_STATE` moi node moi 10s, rules engine tu tuoi garden (dat < 30% + du
    nuoc → bom 60s, cooldown 5 phut), tat bom khan cap khi het nuoc. MQTT
    tro lai → tra quyen cho backend ngay.
  - Bang node khai theo MAC trong `config.local.h` (`PEERS`, xem `.example`).
- **ESP-NOW link cho node garden**: `espnow_link.cpp/.h` + giao thuc chung
  `espnow_protocol.h` — node nhan lenh PUMP/FAN/GET_STATE/PING/REBOOT tu
  master (tra loi ve MAC nguoi gui, khong can khai MAC master). Lenh PUMP van
  bi chan khi muc nuoc <= 25%.
- Giao thuc ESP-NOW van ban: `docs/MQTT_TOPICS.md` muc 8.
- Prompt lam viec tung buoc: `PROMPT_MASTER_ESPNOW_HYBRID.md`.
- Firmware master README + WIRING rieng trong `firmware/master_01/`.

### [Sua]
- `garden_01.ino`: init/update ESP-NOW song song MQTT; `[SYS]` in `espnow=`.
- Yeu cau kenh: ESP-NOW chi chay khi ca mang con cung 1 router (mat Internet
  nhung WiFi con); router mat luon thi node tu chay `LOCAL_AUTO_ENABLED` nhu cu.

---

## [2026-12-17] - Garden v1.2.0: bo BH1750, them quat thong gio (output thu 2)

### [Xoa]
- Firmware `garden_01`: gỡ hoàn toàn cảm biến ánh sáng **BH1750** (thư viện, I2C
  driver, field `light_intensity` trong telemetry, trang LCD "ÁNH SÁNG"). Backend
  vẫn chạy bình thường vì `light_intensity` là nullable.

### [Them]
- **Quạt thông gió qua relay kênh 2 (GPIO11)** — output mới điều khiển từ cảm biến:
  tự BẬT khi T ≥ `FAN_TEMP_ON` (32°C) hoặc H ≥ `FAN_HUM_ON` (80%), tự TẮT khi
  T ≤ `FAN_TEMP_OFF` (30°C) và H ≤ `FAN_HUM_OFF` (76%) — hysteresis + giữ trạng
  thái tối thiểu 30s; DHT lỗi thì không tự quyết.
- Lệnh MQTT `campus/control/garden-01` mới: `{"cmd":"fan","state":"on|off","duration":60}`
  (chế độ thủ công có hen giờ, hết giờ trả về auto).
- Telemetry mới: `fan_state` (`on/off`), `fan_reason` (`auto/manual`) trong
  `campus/garden/data` + `campus/nodes/garden-01/status`.
- Alert mới: `GARDEN_HIGH_TEMP` (warning, dedupe 60s).
- **Buzzer thụ động (GPIO47)** phát tiếng bằng LEDC PWM (file mới `buzzer.cpp/.h`):
  bíp 1 tiếng khi IR thấy người, bíp 2 tiếng khi quạt tự bật do nóng.
- **LED GPIO48 = đèn báo quạt** (LED thường): sáng khi quạt chạy, tắt khi quạt dừng;
  quạt hết giờ thủ công gửi ACK `Quat tu tat (het gio thu cong)`.
- File mới: `firmware/garden_01/fan_manager.cpp/.h`, `buzzer.cpp/.h`; tài liệu
  `docs/HUONG_DAN_VAN_HANH_GARDEN.md` (vận hành toàn hệ thống garden).

### [Sua]
- LCD trang 3: "ÁNH SÁNG + CHẾ ĐỘ" → "CHẾ ĐỘ + QUẠT" (`M:AUTO QUAT:AUTO/OFF/MAN`).
- Serial `status` + `[SYS]`: bỏ lux, thêm `fan=`; banner v1.2.0.
- Cập nhật `firmware/garden_01/README.md`, `WIRING.md`, `docs/MQTT_TOPICS.md` (mục 6.1),
  `docs/KICH_BAN_DEMO_GARDEN.md` (màn 4 đổi sang demo quạt).

---

## [2026-12-17] - Giam do tre Dashboard: gop query + endpoint tong hop

Moi API truoc day chay nhieu query **tuan tu** tren ket noi TLS toi TiDB
(~200-330ms/round-trip) nen `/api/system/status` mat 1.7s, `/api/pool/summary`
2.0s, va trang Tong quan goi 6 endpoint rieng (~29 round-trip/lan tai).

### [Them]
- Tai lieu: `docs/KIEN_TRUC_HE_THONG.md` (kien truc hien tai + huong dan nap
  firmware/ket noi ESP + luu y), `docs/KIEN_TRUC_KET_NOI.md` (hoi dap
  master/ESP, ESP-NOW), `docs/VIEC_SAU_KHI_PUSH.md` (checklist sau khi push).
- `GET /api/dashboard`: tra 6 khoi (status/nodes/parking/pool/classroom/alerts)
  trong **1 request**, chay song song bang thread rieng (moi khoi 1 session DB).
- `GET /api/dashboard/garden`: khoi phu cho trang Garden.
- `settings_store.get_settings_map()`: doc nhieu setting trong 1 query.
- `.github/workflows/keep-alive.yml`: ping `/api/health` moi 10 phut de Render
  free plan khong bi spin down (truoc do request dau tien sau khi ngu mat 30-60s).

### [Sua]
- `system_status`: 8 query COUNT -> **1** cau `UNION ALL` (1.7s -> ~0.4s).
- `pool_summary`: 10 query -> **2** (1 cau gop + 1 lan doc settings) (2.0s -> ~0.5s).
- `parking_summary`: 5 query -> **2** (GROUP BY + 1 cau gop so lieu ngay).
- `garden_summary`: N+1 (1 + 2 x so node) -> **1** query JOIN + `ROW_NUMBER()`.
- `list_alerts`: 5 query dem -> **2** (1 danh sach + 1 cau gop counts).
- `pool_control`: doc 2 setting bang 1 query thay vi 2.
- Frontend `DashboardClient`: 6 `useQuery` -> 1 `useQuery(['campus','dashboard'])`
  goi `/api/dashboard`.
- `useCampusWebSocket`: chi invalidate dung module cua event va **gop event trong
  1.5s** (truoc day moi goi telemetry deu refetch dashboard 1.7-2.2s).
- `render.yaml`: dat `region: singapore` (gan TiDB ap-southeast-1).

---

## [2026-12-07] - Bo simulator, chuyen hoan toan sang phan cung that

### [Xoa]
- Xoa `tools/simulate_nodes.py` va moi tham chieu chay simulator trong
  README/HUONG_DAN_CAI_DAT/HUONG_DAN_CHAY_THU/HUONG_DAN_DEPLOY_CLOUD/KIEM_THU/
  BAO_CAO/PROGRESS.

### [Sua]
- Tai lieu chay he thong huong dan nap firmware ESP32 that:
  `firmware/classroom_a101` va `firmware/garden_01`; `parking-01` / `pool-01`
  can firmware tu nhom phan cung.
- Deploy cloud: bo worker mo phong, ESP32 ket noi truc tiep EMQX Cloud TLS 8883.
- Kiem thu: cac buoc online/offline/voice timeout dung cap/ngat nguon mach that;
  payload bien van co the dung `mosquitto_pub`.

---

## [2026-11-30] - Bo luong xac thuc cu, cap nhat tai lieu phan cung moi

### [Xoa]
- Bo hoan toan luong xac thuc cu va bang nhat ky truy cap phong hoc, kem truong
  du lieu tren `users`, topic `campus/classroom/+/access`, API
  `GET /api/classroom/{room}/access` va cac su kien/WS tuong ung. Bo setting si
  so tu dong khong con duoc su dung.
- Xoa cac de cap phan cung cu khoi mo hinh, seed, firmware/docs va env mau.

### [Sua]
- Cap nhat README/API/MQTT_TOPICS/KIEM_THU/DAU_DAY/BAO_CAO/PROGRESS/kich ban va
  firmware README theo phan cung hien tai: HC-SR04 (GPIO12/5), servo MG996R
  (GPIO15), telemetry `distance_cm`/`person_near`/`door_state`, lenh `door`.
- Tong so: 12 bang + 2 view, 19 topic MQTT, 34 duong REST (38 thao tac).

---

## [2026-11-30] - Cam bien sieu am + servo cua phong hoc (firmware 2.2.0)

### [Them]
- Firmware classroom: HC-SR04 (`TRIG=GPIO12`, `ECHO=GPIO5`) doc khoang cach
  500ms/lan, nguong 120cm; servo MG996R dieu khien bang LEDC 50Hz tren GPIO15
  (`door_manager.cpp/h`), 0° dong / 90° mo, tu dong dong sau 8s.
- Lenh `door` (`state=open/closed`) tu dashboard/voice voi ACK `SET_DOOR`, popup
  OLED va buzzer; telemetry them `door`, `distance_cm`, `person_near`.
- Backend luu 3 truong moi vao `classroom_states` (kem migration tu dong), REST
  `/api/classroom/{room}/device` nhan `door`, ACK cap nhat `door_state` qua WS.
- Voice web/PC hieu "Mo cua/Dong cua/Khoang cach"; simulator, dashboard Next.js,
  MQTT_TOPICS/API/DAU_DAY/README va kich ban smart campus cap nhat theo.

### [Sua]
- OLED dong thiet bi hien `D:... Q:... C:MO|DONG A|M` (bo chi so khong khi khoi
  dong 21 ky tu; chi so van co trong telemetry/API).

---

## [2026-11-30] - Mic tro ly giong noi tren web

### [Them]
- Smart Classroom co nut **Noi lenh** dung Web Speech API (`vi-VN`), parse y
  dinh o `smart_campus/src/lib/voice.ts`, gui qua
  `POST /api/nodes/<node_id>/command` voi `source: "voice_assistant"` va
  `request_id` de firmware van hien popup/buzzer voice.
- `smart_campus/src/hooks/useVoiceRecognition.ts`: mic, transcript, xu ly
  `no-speech` (tu nghe lai 1 lan), error va stop. Web nhan ACK `classroom.voice`
  qua bus su kien moi `subscribeCampusEvent` trong `useCampusWebSocket.ts`, hien
  ket qua, invalidate query va phan hoi bang `speechSynthesis`.
- Fallback dien thoai: nut **Gui loi noi** (gui transcript da nghe duoc) va o
  **Gui chu** de go tay; huong dan cap quyen mic tren HTTPS.

### [Sua]
- README/PROGRESS/MQTT_TOPICS/KIEM_THU/DAU_DAY/BAO_CAO/API va firmware README
  chuyen sang luong voice web truoc; PC client `tools/voice_assistant.py` van
  duoc giu la tuy chon (Vosk + pyttsx3, `--env-file`, `--text`).

---

## [2026-11-29] - Voice assistant cloud va sua xoa OLED

### [Them]
- `tools/voice_assistant.py` them `--env-file` de doc cau hinh MQTT tu
  `.env.cloud` (host/port/TLS/username/password), cho phep chay truc tiep voi
  EMQX cloud ma khong can dath secret len dong lenh.

### [Sua loi]
- Smart Classroom: khi xoa/mon noi dung OLED roi bam "Day len OLED" khong con
  nhay lai chu cu. Nguyen nhan la frontend dung `subject || state.subject` nen
  gia tri rong `''` bi fallback ve du lieu cu; chuyen sang `??` va reset override
  sau khi gui lenh thanh cong. Backend van chuan hoa rong thanh `--` tren OLED.
- Thanh thong bao Smart Classroom khong con bi xoa moi lan bam nut: thong bao
  thanh cong cua lenh truoc duoc giu lai cap nhat tai cho thay vi an roi hien lai.

- Nut Auto/Manual: truoc day nut Auto gui `light/on` kem `mode:auto` nen firmware
  van bat den va khong doi che do. Nay gui lenh `mode` rieng; backend luu
  `device_mode` vao DB truoc khi publish MQTT, dong thoi kho 60s de telemetry
  firmware cu khong ghi de mode. Frontend them override lac quan (optimistic):
  nut Auto/Manual doi mau ngay khi bam, tu xoa override khi query da co du lieu
  moi. Firmware cap nhat mode, chay lai logic auto
  va publish telemetry ngay. Logic auto den khong con bi chan boi thieu DHT.

---

## [2026-12-07] - Chuyen backend sang Render va toi uu do tre dashboard

### [Them]
- Backend production chay tren Render:
  `https://smart-campus-aiot-4p8v.onrender.com`; `render.yaml` la cau hinh
  deploy duy nhat, da bo `railway.json`.
- Vercel project `smart_campus`, env
  `NEXT_PUBLIC_API_URL=https://smart-campus-aiot-4p8v.onrender.com`.

### [Sua]
- `DashboardClient`: tach 6 API thanh query rieng, render dan tung phan thay vi
  cho du ca 6 API.
- `Classroom/Garden/SwimmingPool/Parking`: cap nhat UI lac quan (optimistic) +
  rollback khi loi, invalidate dung module thay vi toan bo `['campus']`.
- `useCampusWebSocket`: invalidate theo loai event (`parking/pool/garden/
  classroom/alert/node`) de giam refetch.
- `backend/api/system.py`: gop query dem node (`count` + `sum(case ...)`) va
  dung `count().select_from(...)` cho tuong thich MySQL/TiDB.

---

## [2026-11-29] - Deploy Cloud chay that va toi uu region

### [Them]
- Backend service `smart-campus-aiot` chay tai region `Southeast Asia` (doi tu
  `iad`); replica `us-east=0`, `iad=0`, domain khong doi:
  `https://smart-campus-aiot-4p8v.onrender.com`.
- Vercel project `ntn10/smart_campus`, alias
  `https://smartcampus-ntn10.vercel.app`, env `NEXT_PUBLIC_API_URL` tro
  Render Production/Preview.
- Seed TiDB Cloud that bang `python tools/init_db.py --env-file .env.cloud`
  (15 bang/views). Health cuoi: `database:true, mqtt:true`.
- Firmware `firmware/classroom_a101` (v2.1.0) nang cap MQTT TLS/EMQX `:8883`,
  credentials dat rieng trong `config.local.h` (da them vao `.gitignore`), va
  publish heartbeat `campus/system/status` cho node master dung chung
  (`SHARED_MASTER=1`).

### [Sua]
- Do latency 6 API dashboard tu ~1-3.3s xuong ~0.17-0.27s sau khi chon region
  gan TiDB `ap-southeast-1` va nguoi dung.
- Ghi nhan 4 node core (master, parking-01, pool-01, garden-01) **khong co
  source firmware trong repo nay**; `firmware/classroom_a101` v2.1.0 da duoc
  nang cap TLS/auth va dam nhan them vai tro master.
- `smart_campus/.gitignore` them `.env*` de Vercel CLI khong commit OIDC token.
- Sua loi backend khong nhan du lieu MQTT tren EMQX Serverless: gop 20
  subscription thanh 1 wildcard `campus/#` do gioi han 10 subscription/client.
  Sau khi nap firmware classroom da test: `received` tang deu, `reconnects` dung,
  `classroom_a101` va `master` online, lenh OLED `delivered:true`.

---

## [2026-11-29] - San sang deploy Cloud va 5 node ESP32

### [Them]
- `tools/init_db.py --env-file .env.cloud`: nap schema/seed vao TiDB Cloud tu may
  local ma khong ghi de `.env` dang dung cho MySQL local.
- `Dockerfile`, `.dockerignore`, `.env.cloud.example`,
  `render.yaml` va `smart_campus/vercel.json` để deploy đúng stack:
  Vercel + Render + TiDB Cloud + EMQX Cloud Serverless.
- `docs/HUONG_DAN_DEPLOY_CLOUD.md`: huong dan TiDB port 4000/SSL, EMQX TLS
  8883, Render, Vercel, seed va worker mo phong. Luong khuyen dung la
  deploy qua GitHub/web UI, khong can cai CLI.
- `.gitignore` root chan `.env`, `.env.*`, `.vercel/` nhung van giu cac file
  `.env.example` va `.env.cloud.example`.
- MQTT TLS tu dong khi `MQTT_PORT=8883` hoac `MQTT_TLS=true` trong backend va
  simulator.
- `DB_SSL`, `CORS_ORIGINS`, `WS_REQUIRE_AUTH`; `/ws` nhan JWT qua `?token=`.
- Node `parking-02`: API dieu khien nhan `node_id`, seed them ESP32 thu 2.

### [Sua]
- `tools/init_db.py` dem va bao loi tung cau lenh SQL that bai thay vi van in
  `[OK]`; huong dan seed cloud cap nhat tai `docs/HUONG_DAN_DEPLOY_CLOUD.md`.
- README cap nhat 5 node ESP32 core va lien ket huong dan deploy cloud.
- HiveMQ Cloud Serverless da EOL 31/12/2026 va khong con nhan cluster moi, nen
  chuyen sang EMQX Cloud Serverless (free quota hang thang); code MQTT giu
  nguyen vi cung TLS port 8883.

---

## [2026-11-29] - Truy access LAN va chuan hoa tai lieu chay

### [Them]
- `smart_campus/set-api-host.mjs` + `npm run set:lan`: tu dong ghi IP LAN vao
  `smart_campus/.env.local` de may khac goi API qua `NEXT_PUBLIC_API_URL`.
- Huong dan mo firewall inbound TCP 3000/8000 trong
  `docs/HUONG_DAN_CHAY_THU.md`.
- Module **Smart Classroom** (mo rong) trong frontend `smart_campus/`: OLED,
  cam bien, den/quat, chuyen canh, goi y voice va API client.
- Simulator phong hoc phat canh bao `CLASSROOM_*`.
- `handle_system_alert` giu `subsystem` tu payload de loc canh bao phong hoc.

### [Sua]
- Viet lai `docs/HUONG_DAN_CHAY_THU.md`: 3 terminal, dang nhap JWT, 8 module chuan,
  curl co token, MQTT, xu ly loi va phan LAN.
- Sua `README.md` va `docs/HUONG_DAN_CAI_DAT.md` muc chay nhanh/frontend.
- Sua `docs/KIEM_THU.md` TC-04 va luong demo: mo frontend `:3000` thay vi
  dashboard API `:8000`.
- Sua `docs/API.md`: them ghi chu base URL theo IP LAN.

---

## [2026-11-29] - Cap nhat tai lieu: ho boi thay the phan he cu

### [Sua]
- Cap nhat toan bo `README.md`: 4 node core (master, parking-01, pool-01,
  garden-01), classroom la mo rong; MQTT 20 topic; REST 35 duong/39 thao tac;
  CSDL 13 bang + 2 view; JWT/Bcrypt; frontend `smart_campus/`.
- Cap nhat `docs/API.md`: them phan Auth/Users/Settings; thay phan he cu bang
  `GET /api/pool/summary`, `GET /api/pool/logs`, `POST /api/pool/control`; WS
  `pool.entry`, `pool.shower`.
- Cap nhat `docs/MQTT_TOPICS.md`: thay cac topic cu bang `campus/pool/register`,
  `/entry`, `/shower`, `/alert`; them payload va rule chieu cao 120/160cm.
- Cap nhat `docs/KIEM_THU.md`, `docs/HUONG_DAN_CHAY_THU.md`,
  `docs/HUONG_DAN_CAI_DAT.md`, `docs/BAO_CAO.md`, `docs/DAU_DAY.md`: nhat quan
  ten goi, so luong va vi du.
- Thong nhat ten nhom frontend thanh `smart_campus/` (Next.js).

### [Xoa]
- Gia tri nghiem thu cua phan he cu khong con duoc chuan hoa trong tai lieu.

---

## [2026-10-15] - Hoan thien xac thuc va frontend

### [Them]
- JWT + Bcrypt: `POST /api/auth/login|register`, `GET /api/auth/me`.
- Tai khoan admin mac dinh `admin@campus.edu.vn` / `admin123`.
- Frontend Next.js tai `smart_campus/`; dang nhap va gui header
  `Authorization: Bearer <token>`.

### [Sua]
- Gioi han thao tac quan tri (`POST /api/pool/control`, `/api/users`,
  `/api/settings`, `/api/nodes/{id}/command`) bang JWT.

---

## [2026-10-14] - Smart Swimming Pool

### [Them]
- Topic `campus/pool/register`, `campus/pool/entry`, `campus/pool/shower`,
  `campus/pool/alert`.
- Bang `swimming_pool_logs`, `shower_system_logs`; cap nhat `system_settings`.
- Rule chieu cao: nho >= 120cm, lon >= 160cm; khong dat -> `denied_height` va
  canh bao `POOL_DENIED_HEIGHT`.
- Voi phun tu bat khi `person_detected=true`, tu tat khi khong con nguoi;
  che do `manual` khong bi rule ghi de.
- API: `GET /api/pool/summary`, `GET /api/pool/logs`,
  `POST /api/pool/control`.
- Simulator: `--only pool`, `--no-pool`, tinh huong nguoi 155cm bi tu choi.

---

## [2026-10-10] - Tong hop MQTT va nhat ky

### [Them]
- 20 topic MQTT (16 du lieu/he thong + 4 register).
- Ghi `control_commands` moi lan Master gui lenh dieu khien.
- Alert Center 3 muc do, chong spam theo ma canh bao (60s - 600s).

### [Sua]
- Heartbeat 6s/retain; watchdog 90s -> `SYSTEM_NODE_OFFLINE`.
- WebSocket `/ws`: su kien `pool.entry`, `pool.shower`, `alert.new`,
  `garden.update`, `parking.entry`, `classroom.update`.

---

## [2026-10-08] - Kien truc tong the

### [Them]
- Backend FastAPI + MQTT + SQLAlchemy + MySQL.
- 13 bang CSDL + 2 view `v_parking_occupied`, `v_garden_latest`.
- Decision engine tuoi tuong: uu tien het nuoc, gioi han 60s, cooldown 300s,
  che do manual.
- Tinh phi gui xe tu dong ghep phien vao/ra theo bien so.

---

## [2026-10-05] - Khoi tao du an

### [Them]
- Cau truc repo `backend/`, `db/`, `tools/`, `docs/`, `dashboard/`.
- `tools/init_db.py`, `tools/simulate_nodes.py`.
- Tai lieu huong dan cai dat, chay thu, ke hoach kiem thu.

---

## Ghi chu ve cac ban ghi cu

Cac ban ghi truoc day co nhac den phan he cong nghiep/thanhtoan da duoc thay
the boi **Smart Swimming Pool**. Khong su dung cac ten goi cu trong code,
topic, CSDL hoac tai lieu hien hanh.
