# Smart Campus AIoT - Master Control Center

> He sinh thai Smart Campus AIoT su dung mang ESP32 phan tan.
> Phan **Master**: thu thap du lieu qua MQTT, luu MySQL, tu dong hoa,
> giam sat canh bao va hien thi giao dien thoi gian thuc.
> Frontend chinh la `smart_campus/` (Next.js), ket noi REST + WebSocket.

Master la **node trung tam** cua he thong. No khong truc tiep doc cam bien ma
lam viec theo mo hinh *publish/subscribe*: ESP32 node (firmware tai khu vuc)
gui du lieu len broker MQTT, Master nhan, phan tich, luu vao CSDL va day
nguoc lai Frontend qua WebSocket.

---

## 1. Tong quan he thong

He thong co **5 thiet bi ESP32** core: `master` (gateway), `parking-01`,
`parking-02`, `pool-01`, `garden-01`. Phong hoc (`classroom_a101`) va node moi
khac chi la **phan he mo rong**, khong phai node core.

```
   ┌──────────────┐  campus/parking/entry|exit|alert   ┌────────────────┐
   │ ESP32        │ ─────────────────────────────────> │  Mosquitto     │
   │ parking-01   │ <───────────────────────────────── │  MQTT Broker   │
   │ (RFID+Camera)│   campus/control/parking-01        │  :1883         │
   └──────────────┘                                    │                │
   ┌──────────────┐  campus/pool/register|entry|       │                │
   │ ESP32        │  shower|alert ────────────────────> │                │
   │ pool-01      │ <───────────────────────────────── │                │
   │ (RFID+Cam+   │   campus/control/pool-01           │                │
   │  do cao/Phun)│                                    │                │
   └──────────────┘                                    │                │
   ┌──────────────┐  campus/garden/data|alert|ack      │                │
   │ ESP32        │ ─────────────────────────────────> │                │
   │ garden-01    │ <───────────────────────────────── │                │
   │ (do am/bom)  │   campus/control/garden-01         │                │
   └──────────────┘                                    └───────┬────────┘
                                                         subscribe
   ┌──────────────┐  campus/nodes/<id>/status (retain)          │
   │ ESP32 master │ ─────────────────────────────────────────────┤
   │ (gateway)    │  campus/system/status (retain)             │
   └──────────────┘                                            v
                                                    ┌───────────────────┐
                                                    │ MASTER (repo nay) │
                                                    │ FastAPI + MQTT    │
                                                    └──┬────────────┬───┘
                                  REST /api/*          │            │ WebSocket /ws
                                                   ┌───v───┐    ┌───v────────────┐
                                                   │ MySQL │    │ smart_campus/   │
                                                   │campus │    │ Next.js frontend│
                                                   │_iot   │    └────────────────┘
                                                   └───────┘
```

### Vai tro cua Master

| Vai tro | Mo ta |
|---|---|
| **MQTT subscriber** | Lang nghe 19 topic, phan loai va chuyen den handler phu hop |
| **Data hub** | Ghi 12 bang du lieu (giao dich + mo rong), 2 view tien ich |
| **Decision engine** | Kiem tra chieu cao nguoi di boi, dieu khien voi phun tu dong, tuoi tuong, tinh phi gui xe, canh bao |
| **Control plane** | Gui lenh xuong node qua `campus/control/<node_id>` |
| **Monitoring** | Heartbeat 6s, watchdog 90s, Alert Center 3 muc do |
| **API server** | 34 duong REST (38 thao tac) + 1 WebSocket, JWT/Bcrypt cho thao tac quan tri |

---

## 2. Cac phan he chinh

### 2.1 Smart Parking - Nha xe thong minh

ESP32 doc the RFID (RC522) va nhan dien bien so (co kem nhan dien khuon mat),
tu quyet dinh mo/ban barrier roi bao ve Master.

* Luu lich su `entry` / `exit` vao bang `parking_logs` (co `face_recognized`).
* Khi xe ra, Master **tu dong gan phien giu xe** da mo truoc do, tinh thoi
  luong giu xe va phi theo `PARKING_FEE_PER_HOUR` (mac dinh 5.000 d/h).
* Canh bao: `PARKING_DENIED` (the/bien so khong hop le), `PARKING_UNKNOWN_RFID`
  (the chua dang ky trong CSDL), `PARKING_NEARLY_FULL` (bai xe >= 90%).
* API: `/api/parking/summary|logs|occupied|users|control`.

### 2.2 Smart Swimming Pool - Ho boi thong minh

Node `pool-01` ket hop RFID/khuon mat, cam bien chieu cao va voi phun ho boi.
Master la noi luu lich su va dieu khien.

* Dang ky qua `campus/pool/register` (retain), su kien qua
  `campus/pool/entry` va trang thai voi phun qua `campus/pool/shower`.
* Kiem tra chieu cao: **ho nho >= 120cm**, **ho lon >= 160cm**. Khong dat
  -> tu choi (`denied_height`), cua dong va sinh canh bao
  `POOL_DENIED_HEIGHT` (code tong hop `POOL_ALERT`).
* Luu vao `swimming_pool_logs` va `shower_system_logs`.
* Voi phun tu dong **bat khi co nguoi**, **tat khi khong con nguoi**
  (`person_detected` trong payload `campus/pool/shower`). Co che do
  `auto` / `manual`; lenh tu Master qua `campus/control/pool-01`.
* API: `GET /api/pool/summary`, `GET /api/pool/logs`,
  `POST /api/pool/control` (admin/staff, JWT).
* He thong chi gom 4 node: `master`, `parking-01`, `pool-01`, `garden-01`.

### 2.3 Smart Garden - Vuon thong minh

Cam bien do am dat, nhiet do, do am khong khi, anh sang, muc nuoc + bom tuoi.

* **Decision engine tuoi tuong** (`backend/rules.py`) quyet dinh theo chuoi
  uu tien: het nuoc -> dung bom; dat du toi da / het gioi han -> tat bom;
  dat thap + het cooldown -> bat bom.
* Ho tro **che do Manual**: Master chi bao loi, khong tu dieu khien.
* Canh bao: `GARDEN_LOW_WATER`, `GARDEN_TEMP_HIGH`, `GARDEN_WATER_OVERFLOW`,
  `GARDEN_SOIL_CRITICAL`.
* API: `/api/garden/summary|history|logs|nodes|control`.

### 2.4 Smart Classroom - Phong hoc (mo rong, khong bat buoc)

ESP32 + OLED SSD1306 hien thi trang thai phong hoc; Master la nguon su that
cho noi dung hien thi tren OLED. Firmware 2.2.0 (`firmware/classroom_a101`)
dieu khien den/quat/cua, doc MQ135, PIR, HC-SR04 va cam bien lua.

* Node gui `campus/classroom/<room>/data` (trang thai den/quat/cua, che do,
  chi so khong khi, khoang cach va nguoi truoc cua). Nhiet do/do am va noi dung
  mon/GV/si so do Master lam nguon su that qua topic `display`.
* Master cap nhat bang `classroom_states`, publish retained
  `campus/classroom/<room>/display` de node hien thi.
* Tu dong hoa: den bat khi co nguoi (PIR); quat bat khi chi so khong khi kem
  (hysteresis 60/50); HC-SR04 (<120cm) mo cua servo MG996R, tu dong dong sau 8s;
  che do `manual` duoc node ghi de 30 phut roi ve `auto`.
* **Voice loop**: mic tren web (hoac PC client `tools/voice_assistant.py`) ->
  parse y dinh -> publish lenh -> node thuc hien -> ACK
  `campus/classroom/<room>/ack` -> phan hoi tren web/loa. Xem muc 2.6.
* API: `/api/classroom`, `/api/classroom/{room_id}/control|display|device`,
  `/api/nodes/<node_id>/command` (dung cho voice web).
* Frontend: module **Smart Classroom** hien OLED, cam bien, den/quat, chuyen
  canh, nut **Noi lenh**, transcript va ACK realtime; co o go tay khi mic mobile
  khong tra ket qua.

### 2.5 Master Control (core)

* Tu dong dang ky node moi tu 4 topic `campus/*/register`
  (`parking`, `pool`, `garden`, `expansion`).
* Heartbeat moi 6s tren `campus/nodes/<id>/status` (retain).
* Watchdog 15s quet node mat ket noi > `NODE_OFFLINE_SECONDS` (mac dinh 90s).
* Ghi nhat ky moi lenh vao `control_commands` de truy vet.

### 2.6 Tro ly giong noi (web truoc, PC client tuy chon)

Mac dinh dung mic ngay tren web (HTTPS, dang nhap tai khoan `admin`/`staff`):

```
[Web] mic -> Web Speech API (vi-VN) -> parseVoiceIntent
                                            |
          POST /api/nodes/classroom_a101/command {cmd, source, request_id}
                                            |
[Web] speechSynthesis <- ACK (8s) <- WS classroom.voice <- Master <- campus/classroom/a101/ack
```

* Ho tro: bat/tat den-quat, mo/dong cua, doi kich ban phong (bat dau/nghi/ket
  thuc/trong/bao tri), hoi chi so khong khi/khoang cach, doi che do auto/manual.
* Chi bao "thanh cong" khi nhan **ACK that** tu node; qua 8s -> bao timeout.
* Mobile: tu nghe lai khi Chrome bao `no-speech`; co nut **Gui loi noi** (gui
  text da nghe duoc) va o **Gui chu** de go tay.
* PC client van giu la tuy chon: `tools/voice_assistant.py` chay tren PC
  (khong phai ESP32), dung Vosk STT + pyttsx3. Cai dat
  `pip install -r requirements-voice.txt` + model `vosk-model-small-vi-0.22`;
  che do `--text` de test khong can mic. Xem `docs/MQTT_TOPICS.md` muc 7.1.


---

## 3. Cong nghe su dung

| Lop | Cong nghe | Vai tro |
|---|---|---|
| Backend | FastAPI 0.115+ | REST + WebSocket, tu sinh OpenAPI tai `/docs` |
| Server | Uvicorn | ASGI server |
| Broker | Mosquitto (paho-mqtt 2.1) | MQTT 3.1.1, QoS 1 |
| ORM | SQLAlchemy 2.0 | Pythonic query, `Mapped[]` kieu moi |
| CSDL | MySQL 8 / MariaDB 10.6 | 12 bang + 2 view |
| Auth | JWT + Bcrypt | Dang ky/dang nhap, phan quyen admin/staff |
| Cau hinh | pydantic-settings | Doc `.env` co type safety |
| Frontend | `smart_campus/` (Next.js) | Giao dien quan tri, dang nhap JWT |

Frontend chay offline duoc cac bieu do co ban (Canvas 2D), khong bat buoc CDN.

---

## 4. Chay nhanh

> Yeu cau: MySQL + Mosquitto + Python 3.11+ + Node 18.18+.
> Huong dan day du: [`docs/HUONG_DAN_CHAY_THU.md`](docs/HUONG_DAN_CHAY_THU.md).
> Deploy Cloud: [`docs/HUONG_DAN_DEPLOY_CLOUD.md`](docs/HUONG_DAN_DEPLOY_CLOUD.md).

**Terminal 1 — Backend:**

```bash
pip install -r requirements.txt
copy .env.example .env          # Linux/macOS: cp .env.example .env
python tools/init_db.py --drop  # tao lai DB + du lieu mau
python run.py                   # http://127.0.0.1:8000 (docs: /docs)
```

**Terminal 2 — Nap firmware & chay mach that (bat buoc):**

```bash
copy firmware\classroom_a101\config.local.h.example firmware\classroom_a101\config.local.h
# dien WIFI_SSID / WIFI_PASSWORD / MQTT_PASS, sau do mo bang Arduino IDE
# chon board ESP32 Dev Module -> Upload
```

Firmware co san cho 6 board: `classroom_a101` (phong hoc), `garden_01` (vuon,
v1.2.x co ESP-NOW link), **`master_01` (master gateway: MQTT online +
ESP-NOW offline — kien truc lai, xem `docs/KIEN_TRUC_KET_NOI.md` muc 4.5 va
`PROMPT_MASTER_ESPNOW_HYBRID.md`)**. Node `parking-01` va `pool-01` can
firmware rieng do nhom phan cung cung cap; he thong chi hien du lieu khi
mach that publish MQTT. Khong con simulator.

**Terminal 3 — Frontend:**

```bash
cd smart_campus
npm install
npm run set:lan                 # tu dong tro API toi IP LAN (de may khac vao)
npm run dev                     # http://127.0.0.1:3000
```

May khac trong LAN mo `http://<IP-MAY-HOST>:3000` (mo firewall TCP 3000/8000).
Chi chay `npm run set:lan` khi can truy cap tu may khac; mac dinh la localhost.

Dang nhap: `admin@campus.edu.vn` / `admin123`.
`POST /api/auth/login` tra JWT; gui `Authorization: Bearer <token>` cho cac
route dieu khien (admin/staff). Tai khoan `student` chi xem.

---

## 5. Cau truc thu muc

```
master_1/
|-- run.py                    # Diem khoi dong
|-- requirements.txt
|-- requirements-voice.txt    # Thu vien PC voice client (tuy chon)
|-- .env / .env.example       # Cau hinh
|-- .env.cloud.example        # Env mau cho TiDB + EMQX Cloud + Render
|-- Dockerfile                # Backend container cho Render
|-- render.yaml               # Cau hinh deploy backend (Render)
|
|-- backend/
|   |-- main.py               # FastAPI app + lifespan + watchdog
|   |-- config.py             # Settings (pydantic-settings)
|   |-- context.py            # AppContext (settings + mqtt + ws + loop)
|   |-- database.py           # Engine, Session, session_scope()
|   |-- models.py             # 12 bang ORM
|   |-- mqtt_bus.py           # Wrapper paho: connect/reconnect/handler/publish
|   |-- topics.py             # 19 topic + danh sach subscribe
|   |-- dispatch.py           # Topic -> handler
|   |-- rules.py              # Decision engine + lenh dieu khien
|   |-- security.py           # JWT + bcrypt
|   |-- ws_manager.py         # Quan ly ket noi WebSocket
|   |-- api/                  # router: auth, users, settings, system, parking, pool, garden, classroom
|   `-- handlers/             # Module xu ly MQTT
|
|-- smart_campus/             # Frontend Next.js (npm run dev; co mic web voice)
|-- dashboard/                # Giao dien JSON don gian (khong build)
|-- db/
|   |-- schema.sql            # 12 bang + 2 view
|   `-- seed.sql              # 12 user, 7 node, du lieu mau ho boi/vuon
|
|-- firmware/
|   |-- classroom_a101/       # Firmware ESP32 phong hoc v2.2.0
|   |-- garden_01/            # Firmware ESP32 node vuon v1.2.x (MQTT + ESP-NOW link)
|   |-- master_01/            # Firmware master gateway: MQTT online + ESP-NOW offline
|   |-- parking_01/           # Firmware bai xe RFID (v2.1.0, tu team, MQTT EMQX)
|   |-- parking_02/           # Firmware canh bao chay/khi (v2.1.0, tu team, MQTT EMQX)
|   `-- pool_01/              # Firmware ho boi PID (v2.1.0, tu team, MQTT EMQX)

|-- tools/
|   |-- init_db.py            # Cai DB + nap du lieu mau
|   `-- voice_assistant.py    # PC voice client tuy chon (Vosk + pyttsx3)
|
`-- docs/                     # Tai lieu ky thuat
    |-- HUONG_DAN_CAI_DAT.md
    |-- HUONG_DAN_CHAY_THU.md
    |-- HUONG_DAN_DEPLOY_CLOUD.md
    |-- MQTT_TOPICS.md
    |-- KIEN_TRUC_HE_THONG.md
    |-- KIEN_TRUC_KET_NOI.md
    |-- VIEC_SAU_KHI_PUSH.md
    |-- API.md
    |-- DAU_DAY.md
    |-- CHANGELOG.md
    |-- KIEM_THU.md
    `-- BAO_CAO.md
```

---

## 6. Tai lieu

| Tai lieu | Noi dung |
|---|---|
| [HUONG_DAN_CAI_DAT.md](docs/HUONG_DAN_CAI_DAT.md) | Cai MySQL, Mosquitto, Python, `.env`, khoi tao du lieu |
| [HUONG_DAN_CHAY_THU.md](docs/HUONG_DAN_CHAY_THU.md) | Chay thu 5 phut, tinh huong loi thuong gap |
| [HUONG_DAN_DEPLOY_CLOUD.md](docs/HUONG_DAN_DEPLOY_CLOUD.md) | Deploy qua GitHub/web UI: Vercel + Render + TiDB Cloud + EMQX Cloud |
| [MQTT_TOPICS.md](docs/MQTT_TOPICS.md) | **19 topic, format JSON, mau lenh** — hop dong voi nhom firmware |
| [KIEN_TRUC_HE_THONG.md](docs/KIEN_TRUC_HE_THONG.md) | **Kien truc he thong hien tai** (so do, thanh phan, luong du lieu, backend/DB/frontend), huong dan nap firmware + ket noi ESP, luu y khi thuc hien |
| [KICH_BAN_DEMO_MASTER_GARDEN.md](docs/KICH_BAN_DEMO_MASTER_GARDEN.md) | **Kich ban demo theo thu tu**: master+garden → classroom → parking/pool (sau), kem hieu chuan cam bien, cach test offline ESP-NOW, bang chung can chup; prompt tung buoc: `PROMPT_DEMO_THEO_TU_TU.md` |
| [KICH_BAN_DEMO_6_BOARD.md](docs/KICH_BAN_DEMO_6_BOARD.md) | **Kịch bản demo 6 board** (master, garden, classroom, parking-01/02, pool): online + mất Internet ESP-NOW, checklist bằng chứng, xử lý sự cố |
| [TOAN_BO_HE_THONG.md](docs/TOAN_BO_HE_THONG.md) | **Tổng hợp toàn bộ hệ thống**: kiến trúc, 7 dịch vụ (Vercel/Render/TiDB/EMQX/Gemini/GitHub), quy trình dựng từ số 0 + cập nhật, phần cứng–firmware, API/MQTT/DB và mọi chức năng web hiện có |
| [DANH_GIA_WEB_VERCEL.md](docs/DANH_GIA_WEB_VERCEL.md) | **Đánh giá web Vercel** — tất cả chỗ cần chỉnh sửa (P0/P1/P2): bảo mật hiển thị, ngôn ngữ, định dạng, UX từng module, design system, tính năng thiếu |
| `PROMPT_UI_PRO_VERCEL.md` | Prompt 9 buoc nang cap giao dien web Vercel chuyen nghiep (design system, KPI, bang, module, responsive/a11y) — giu palette den-trang-kem + font Nunito + hieu ung nhan |
| [KIEN_TRUC_KET_NOI.md](docs/KIEN_TRUC_KET_NOI.md) | Master co phai ESP khong, ESP classroom vua node vua master, tat ESP classroom thi sao, cach cac node ket noi (WiFi/MQTT, khong can MAC), ESP-NOW la gi + viec can lam |
| [VIEC_SAU_KHI_PUSH.md](docs/VIEC_SAU_KHI_PUSH.md) | Checklist kiem tra sau moi lan push (Render/Vercel/keep-alive) + cau hoi can quyet dinh |
| [API.md](docs/API.md) | REST API + JWT + WebSocket, vi du curl |
| [DAU_DAY.md](docs/DAU_DAY.md) | So do dau day ESP32 classroom (mo rong) |
| [KIEM_THU.md](docs/KIEM_THU.md) | Ke hoach kiem thu theo phan he, tieu chi dat |
| [CHANGELOG.md](docs/CHANGELOG.md) | Nhat ky thay doi |
| [BAO_CAO.md](docs/BAO_CAO.md) | Nguyen lieu viet bao cao |

---

## 7. CSDL va giao thuc tom tat

### Bang chinh

`auth_accounts`, `users` (co `department`, `face_image`), `parking_logs`
(co `face_recognized`), `swimming_pool_logs`, `shower_system_logs`,
`system_settings`, `garden_logs`, `garden_nodes`, `nodes`, `alerts`,
`control_commands`, `classroom_states`.
View: `v_parking_occupied`, `v_garden_latest`.
Khong con cac bang `products`, `carts`, `cart_items` hay bang giao dich cu.

### MQTT (19 topic, subscribe bang wildcard `campus/#`)

| Nhom | Topic |
|---|---|
| Parking | `campus/parking/entry`, `/exit`, `/alert`, `/register` |
| Pool | `campus/pool/register`, `/entry`, `/shower`, `/alert` |
| Garden | `campus/garden/data`, `/ack`, `/alert`, `/register` |
| Classroom (mo rong) | `campus/classroom/+/data`, `/display`, `/ack` |
| He thong | `campus/control`, `campus/nodes/+/status`, `campus/system/status`, `campus/system/alert`, `campus/expansion/register` |
| Dieu khien | `campus/control/<node_id>` (publish) |

Danh sach tren la toan bo topic cua he thong; moi du lieu deu di qua MQTT.

### REST (chinh)

`/api/auth/login|register|me`, `/api/users`, `/api/settings`,
`/api/system/status`, `/api/health`, `/api/alerts`, `/api/nodes`,
`/api/control/log`, `/api/parking/summary|logs|occupied|users|control`,
`/api/pool/summary|logs|control`, `/api/garden/summary|history|logs|nodes|control`,
`/api/classroom/...` (mo rong), va WebSocket `/ws`.

---

## 8. Mo so truong

Tuy chon, sua `.env` de bat **mo rong** ma khong sua code:

```bash
DEBUG=true                     # Bat log SQLAlchemy
AUTH_JWT_SECRET=...            # Khoa ky JWT (doi khi trien khai that)
PARKING_CAPACITY=200           # Suc chua bai xe
PARKING_FEE_PER_HOUR=5000      # Don gia tinh phi gui xe
POOL_SMALL_MIN_CM=120          # Chieu cao toi thieu ho nho
POOL_LARGE_MIN_CM=160          # Chieu cao toi thieu ho lon
GARDEN_SOIL_MIN=30             # Nguong bat bom tuoi
GARDEN_SOIL_MAX=60             # Nguong tat bom tuoi
GARDEN_PUMP_MAX_SECONDS=60     # Han muc 1 lan tuoi
GARDEN_PUMP_COOLDOWN=300       # Nghi giua 2 lan tuoi
GARDEN_WATER_LOW=25            # Canh bao thieu nuoc
NODE_OFFLINE_SECONDS=90        # Nguong coi node la offline
```

---

## 9. Mo rong he thong

He thong **mo** san cho node moi, khong can sua code Master:

1. Firmware moi publish lenh dang ky retained:
   ```json
   {"node_id": "cam-01", "name": "Camera An ninh", "role": "expansion",
    "ip": "192.168.1.30", "firmware": "1.0.0"}
   ```
   tren `campus/expansion/register`.
2. Master tu them node vao bang `nodes`, gan `role=expansion`.
3. Node publish dinh ky tren `campus/nodes/cam-01/status` de theo doi online.
4. Hien thi ngay tren Dashboard + KPI "Thiet bi online".

Muon rut gon, chi can them bang data moi vao `models.py` va 1 handler trong
`dispatch.py`.

---

## 10. Nhom tac gia

| Vai tro | Nhiem vu |
|---|---|
| **Nhom Master** | Repo nay — backend, CSDL, dashboard, mic voice tren web + PC client tuy chon |
| **Nhom ESP32** | Firmware 4 node core: Master, Parking, Swimming Pool, Garden; classroom la mo rong. Repo moi co san `classroom_a101` + `garden_01` |

Hop dong giao tiep giua 2 nhom: [`docs/MQTT_TOPICS.md`](docs/MQTT_TOPICS.md).

---

*Smoke test: 34 duong REST (38 thao tac), 19 topic MQTT, 12 bang CSDL, 1 WebSocket —*
*tat ca duoc kiem tra load dung tu `backend.main:app`.*
