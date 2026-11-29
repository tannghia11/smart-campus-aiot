# CHANGELOG - Smart Campus AIoT Master

> Nhat ky thay doi. Cap nhat moi khi sua code hoac tai lieu.
> Quy uoc: `[Them]` `[Sua]` `[Sua loi]` `[Xoa]`.

---

## [2026-11-29] - Deploy Cloud chay that va toi uu region

### [Them]
- Railway service `smart-campus-aiot` chay tai region `Southeast Asia` (doi tu
  `iad`); replica `us-east=0`, `iad=0`, domain khong doi:
  `https://smart-campus-aiot-production.up.railway.app`.
- Vercel project `ntn10/smart_campus`, alias
  `https://smartcampus-orpin-two.vercel.app`, env `NEXT_PUBLIC_API_URL` tro
  Railway Production/Preview.
- Seed TiDB Cloud that bang `python tools/init_db.py --env-file .env.cloud`
  (15 bang/views). Health cuoi: `database:true, mqtt:true`.

### [Sua]
- Do latency 6 API dashboard tu ~1-3.3s xuong ~0.17-0.27s sau khi doi Railway
  tu Virginia sang Singapore (gan TiDB `ap-southeast-1` va nguoi dung).
- Ghi nhan 4 node core (master, parking-01, pool-01, garden-01) **khong co
  source firmware trong repo nay**; chi co `firmware/classroom_a101` v2.1.0 va
  firmware do van dung MQTT plaintext, can them TLS/auth de noi EMQX `:8883`.
- `smart_campus/.gitignore` them `.env*` de Vercel CLI khong commit OIDC token.

---

## [2026-11-29] - San sang deploy Cloud va 5 node ESP32

### [Them]
- `tools/init_db.py --env-file .env.cloud`: nap schema/seed vao TiDB Cloud tu may
  local ma khong ghi de `.env` dang dung cho MySQL local.
- `Dockerfile`, `.dockerignore`, `.env.cloud.example`, `railway.json`,
  `render.yaml` va `smart_campus/vercel.json` để deploy đúng stack:
  Vercel + Railway/Render + TiDB Cloud + EMQX Cloud Serverless.
- `docs/HUONG_DAN_DEPLOY_CLOUD.md`: huong dan TiDB port 4000/SSL, EMQX TLS
  8883, Railway/Render, Vercel, seed va worker mo phong. Luong khuyen dung la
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
  cam bien, den/quat, chuyen canh, goi y voice va API client (khong hien van tay).
- Simulator phong hoc phat canh bao `CLASSROOM_*` (da bo luong `/access` van tay).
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
