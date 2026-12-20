# KIEN TRUC HE THONG - Smart Campus AIoT

> Mo ta **dung nhung gi dang co trong repo va dang chay** (khong liet ke phan da bo).
> Cau hoi thuong gap (master/ESP, ESP-NOW, node + master): [`KIEN_TRUC_KET_NOI.md`](KIEN_TRUC_KET_NOI.md).
> Hop dong MQTT: [`MQTT_TOPICS.md`](MQTT_TOPICS.md). REST: [`API.md`](API.md).

---

## 1. So do tong the

```
┌──────────────── NHOM THIET BI (ESP32, WiFi 2.4GHz) ────────────────┐
│  classroom_a101 (node + heartbeat "master")                        │
│  garden-01 (node)                                                  │
│  parking-01, pool-01: chua co firmware trong repo                  │
└───────────────────────────────┬────────────────────────────────────┘
                                │ MQTT 3.1.1 / TLS 8883, JSON, QoS 1
                                ▼
                     ┌─────────────────────┐
                     │   EMQX Cloud        │  broker, topic campus/#
                     └───┬─────────────▲───┘
              subscribe  │             │ publish control/display
                         ▼             │
┌──────────────── RENDER (Docker, FastAPI) ───────────────────────────┐
│ main.py lifespan: init_db -> warm_pool(6) -> MQTT connect ->        │
│                   register_handlers -> watchdog offline (15s)        │
│ mqtt_bus.py ──► dispatch.py ──► handlers/ (parking pool garden       │
│                                   classroom system)                  │
│                   handlers ──► DB + rules.send_command + ctx.push   │
│ rules.py (tu dong hoa, tinh phi, check offline, send_command)       │
│ api/ (auth users settings parking pool garden classroom system      │
│       dashboard assistant)  +  ws_manager (/ws)                     │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ SQLAlchemy 2.0 sync, TLS :4000
                                ▼
                     ┌─────────────────────┐
                     │  TiDB Cloud         │  12 bang + 2 view
                     └─────────────────────┘
                                ▲
                                │ REST + Bearer JWT, WebSocket /ws
┌──────────────── VERCEL (smart_campus/, Next.js 15) ─────────────────┐
│ 1 route "/" : UnifiedAuth -> Workspace (9 module doi bang state)    │
│ TanStack Query · WebSocket hook · Web Speech API (voice)            │
│ AI tro ly (AIAssistantPanel) -> backend /api/assistant/chat         │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 2. Thanh phan hien tai

| Thanh phan | Cong nghe | Vai tro |
|---|---|---|
| Node ESP32 | `firmware/classroom_a101` (v2.2.0), `firmware/garden_01` (v1.2.x), **`firmware/master_01` (gateway moi)** | Doc cam bien, dieu khien relay/servo/OLED, publish telemetry + ACK, subscribe lenh; gateway MQTT online + **ESP-NOW offline theo MAC** (xem `KIEN_TRUC_KET_NOI.md` muc 4.5) |
| Broker | EMQX Cloud Serverless, TLS 8883 | Trung chuyen MQTT; backend subscribe `campus/#` |
| Backend Master | FastAPI + Uvicorn (Render, `Dockerfile` python:3.11-slim) | Nhan MQTT → ghi DB → rule → canh bao → WebSocket; phuc vu REST |
| CSDL | TiDB Cloud Serverless (MySQL protocol, TLS :4000) | 12 bang + 2 view (`v_parking_occupied`, `v_garden_latest`) |
| Frontend | `smart_campus/` Next.js 15 · React 19 · TanStack Query · Tailwind 4 | SPA 1 route, 9 module, REST + WebSocket, voice, AI |
| AI tro ly | Gemini qua `backend/api/assistant.py` | Dung context tu DB, goi Gemini, co the thuc thi lenh dieu khien |
| Voice | Web Speech API (`useVoiceRecognition.ts`) + `lib/voice.ts` | Nhan lenh tieng Viet → POST lenh → cho WS `classroom.voice` 8s |
| Trang tinh backend | `dashboard/` (index.html + assets) | Trang HTML don gian phuc vu tai `/` cua backend, khong phai frontend chinh |
| CI/CD | GitHub `main` → Vercel + Render; `.github/workflows/keep-alive.yml` | Tu deploy; cron ping `/api/health` moi 10 phut |

Khong con simulator; khong con phan he xac thuc vang lai (da bo).

---

## 3. Cac luong du lieu

1. **Telemetry**: ESP → `campus/...` → `dispatch.py` → `handlers/*` (ghi bang log/state, `upsert_node`, `raise_alert` neu co) → `ctx.push(type, data)` → WS → React Query invalidate module lien quan (gop 1.5s) → refetch.
2. **Dieu khien**: Dashboard / voice / AI → REST (`/api/classroom/{room}/device`, `/api/nodes/{id}/command`, `/api/pool/control`, `/api/garden/control`, `/api/parking/control`) → `rules.send_command()` ghi `control_commands` + publish `campus/control/<node_id>` → ESP thuc thi → publish ACK → WS xac nhan.
3. **Canh bao**: handler goi `raise_alert()` (chong trung) → bang `alerts` → WS `alert.new` → Alert Center; nguong doc tu `system_settings` (fallback `.env`).

**Rule tu dong trong backend** (`backend/rules.py`): garden tuoi theo do am + cooldown; pool kiem chieu cao 120/160 cm → mo cong / voi phun; parking tinh phi; `check_offline_nodes` moi 15s (node qua 90s khong heartbeat → offline + alert `SYSTEM_NODE_OFFLINE`). Logic den/quat/cua theo cam bien nam trong firmware classroom.

---

## 4. Backend (`backend/`)

| File | Vai tro |
|---|---|
| `main.py` | App FastAPI, lifespan (DB, warm pool, MQTT, watchdog), CORS, router, `/ws` |
| `config.py` | pydantic-settings doc `.env` (DB, MQTT, JWT, nguong, Gemini...) |
| `context.py` | `AppContext(settings, mqtt, ws, loop, started_at)` |
| `database.py` | SQLAlchemy engine/session, `init_db`, `_migrate_schema`, `warm_pool`, `ping_db` |
| `models.py` | 12 model ORM |
| `mqtt_bus.py` | paho-mqtt: connect TLS, publish (retain tuy chon), subscribe, `stats()` |
| `topics.py` | Hang so topic + `SUBSCRIBE_ALL = "campus/#"` |
| `dispatch.py` | Gan handler cho tung topic; moi handler 1 `session_scope()` |
| `handlers/` | `parking.py`, `pool.py`, `garden.py`, `classroom.py`, `system.py`, `common.py` (`upsert_node`, `iso`, `now`, `day_start`) |
| `rules.py` | Rule tu dong, `raise_alert`, `send_command`, `get_garden_config`, `check_offline_nodes` |
| `security.py` | JWT HS256, bcrypt, `require_controller` |
| `settings_store.py` | Doc/ghi `system_settings`; `get_settings_map()` doc nhieu key 1 query |
| `ws_manager.py` | `ConnectionManager` (danh sach WS, broadcast, `count`) |
| `api/` | `auth`, `users`, `settings`, `parking`, `pool`, `garden`, `classroom`, `system`, `dashboard`, `assistant`, `deps` |

**Nhom API**: `/api/auth/*` (login/register/me) · `/api/users` · `/api/settings` · `/api/parking/summary|logs|occupied|control` · `/api/pool/summary|logs|control` · `/api/garden/summary|history|logs|control` · `/api/classroom` + `/{room}` + `/{room}/control|display|device` · `/api/alerts` (+ack, ack-all, delete) · `/api/system/status` · `/api/nodes` · `/api/nodes/{id}/command` · `/api/control/log` · `/api/health` · `/api/dashboard` (+`/api/dashboard/garden`) · `/api/assistant/chat`.

**WebSocket `/ws?token=<jwt>`**: day `classroom.update`, `classroom.voice`, `pool.entry`, `pool.shower`, `alert.new`, `control.sent`, `node.*`, `system.status`... Token sai → dong ma 4401.

**Mo hinh chay**: 1 Uvicorn worker, endpoint sync chay trong threadpool; MQTT thread rieng; WS async. Dashboard: `GET /api/dashboard` chay 6 khoi song song (6 session, 1 thread/khoi) + cache 2s. Query da gop: status 8→1, pool 10→2, parking 5→2, garden N+1→1, alerts 5→2, classroom 2→1.

---

## 5. CSDL

12 bang: `auth_accounts`, `users`, `parking_logs`, `swimming_pool_logs`, `shower_system_logs`, `garden_logs`, `garden_nodes`, `alerts`, `nodes`, `classroom_states`, `system_settings`, `control_commands`.
2 view: `v_parking_occupied`, `v_garden_latest`.
Schema chuan: `db/schema.sql`; du lieu mau: `db/seed.sql` (7 node gom `master`); tao lai: `python tools/init_db.py --drop`.
`_migrate_schema()` tu them cot moi khi khoi dong (idempotent).

---

## 6. Frontend (`smart_campus/`)

- **Mot route `/`** (`src/app/page.tsx`): chua dang nhap → `UnifiedAuth`; xong → `Workspace` doi module bang state.
- **Module** (`src/lib/workspace.ts`): dashboard, parking, swimming-pool, garden, classroom, master-control, alerts, users, settings.
- **Provider**: `AuthProvider` (JWT + user trong `localStorage`), `QueryProvider` (staleTime 30s, retry 1, khong refetch khi focus), `ThemeProvider`.
- **Hooks**: `useCampusWebSocket` (backoff toi 30s, chỉ invalidate module cua event, gop event 1.5s), `useVoiceRecognition`.
- **API client** `src/lib/api.ts`: `API_BASE_URL = NEXT_PUBLIC_API_URL || http://127.0.0.1:8000`; gan Bearer token; `ApiError`; `clearToken`.
- **Dashboard** goi duy nhat `GET /api/dashboard`.

---

## 7. Firmware va hop dong MQTT

| Topic | Chieu | Retain |
|---|---|---|
| `campus/parking/register`, `campus/pool/register`, `campus/garden/register`, `campus/expansion/register` | node → master | co |
| `campus/nodes/<node_id>/status` (heartbeat 6s) | node → master | co |
| `campus/classroom/<room>/data`, `campus/classroom/<room>/ack`, `campus/garden/data`, `campus/garden/ack`, `campus/parking/entry`, `campus/parking/exit`, `campus/pool/entry`, `campus/pool/shower`, `campus/system/alert` | node → master | khong |
| `campus/control/<node_id>` | master → node | khong |
| `campus/classroom/<room>/display` (OLED) | master → node | **co** |
| `campus/system/status` | node (classroom, `SHARED_MASTER=1`) → master | co |

Tong 19 topic; format JSON UTF-8 (`MQTT_TOPICS.md`).
`node_id` la danh tinh (khong phai MAC); `client_id = NODE_ID + efuse MAC` tu sinh; MAC/IP/RSSI chi la metadata.

---

## 8. Dang trien khai

| Thanh phan | Gia tri |
|---|---|
| Frontend | Vercel: `https://smartcampus-orpin-two.vercel.app` (root `smart_campus`) |
| Backend | Render: `https://smart-campus-aiot-4p8v.onrender.com` (Docker, plan free) |
| DB | TiDB Cloud Serverless `gateway01.ap-southeast-1.prod.aws.tidbcloud.com` (ap-southeast-1), DB `campus_iot` |
| Broker | EMQX Cloud Serverless `o0057f6f.ala.us-east-1.emqxsl.com:8883` (TLS) |
| Keep-alive | GitHub Actions `keep-alive.yml`, cron `*/10 * * * *` ping `/api/health` (bien `BACKEND_URL`, mac dinh URL Render) |
| Env quan trong (Render) | `DB_*` (TLS), `MQTT_*` (TLS), `AUTH_JWT_SECRET`, `CORS_ORIGINS`, `GEMINI_API_KEY`, `NODE_OFFLINE_SECONDS=90` |
| Env quan trong (Vercel) | `NEXT_PUBLIC_API_URL` |

Tai khoan admin seed: `admin@campus.edu.vn` / `admin123` (doi khi trien khai that).
`render.yaml` dat `region: singapore` nhung service dang chay khong cho doi region (phai tao service moi).

---

## 9. Huong dan nap firmware va ket noi ESP

### 9.1 Chuan bi chung

1. **Arduino IDE 2.x** + board package **esp32 by Espressif** (Boards Manager).
2. Board: **ESP32 Dev Module** · Upload speed **921600** · Flash **4MB**.
3. Thu vien (Library Manager):

| Firmware | Thu vien |
|---|---|
| classroom_a101 | Adafruit GFX Library, Adafruit SSD1306, PubSubClient, ArduinoJson (v6 hoac v7) |
| garden_01 | Adafruit DHT sensor library, Adafruit Unified Sensor, BH1750 (by claws), PubSubClient, ArduinoJson (v6 hoac v7) |

4. Tao file cau hinh rieng (khong commit): copy `config.local.h.example` → `config.local.h` trong thu muc firmware, dien:

```c
#define WIFI_SSID "ten_wifi_2.4ghz"
#define WIFI_PASSWORD "mat_khau_wifi"
#define MQTT_HOST "o0057f6f.ala.us-east-1.emqxsl.com"
#define MQTT_PORT 8883
#define MQTT_USE_TLS 1
#define MQTT_USER "campus-master"
#define MQTT_PASS "mat_khau_emqx"
#define MQTT_ROOT_CA ""          // rong = setInsecure(); dan PEM cua EMQX de xac thuc
#define SHARED_MASTER 1          // chi 1 board duy nhat duoc dat 1
```

### 9.2 classroom_a101 (`firmware/classroom_a101/classroom_a101.ino`)

- Mo sketch → Verify → Upload; mo Serial Monitor **115200** de xem log WiFi/MQTT.
- Dau day: xem `docs/DAU_DAY.md`. Tom tat chan (`config.h`): PIR 13, MQ135 34 (chi input),
  lua 27, HC-SR04 TRIG 14 / ECHO 5, servo cua 15 (LEDC 50Hz), relay den 25, relay quat 33,
  nut den 19, nut quat 23, buzzer 32, LED canh bao 2, OLED I2C SDA 21 / SCL 22 (0x3C).
- Sau khi nap board tu:
  - publish retained `campus/expansion/register` + `campus/nodes/classroom_a101/status` moi 6s
    → backend `upsert_node` tao dong `nodes` (tu hien tren Dashboard);
  - publish retained `campus/system/status` (`node_id: "master"`) moi 6s neu `SHARED_MASTER=1`;
  - subscribe `campus/control/classroom_a101` va `campus/classroom/a101/display`.
- Kiem tra nhanh: tren Dashboard → Smart Classroom (trang thai + OLED); hoac
  `mosquitto_sub -h <broker> -p 8883 --cafile <ca.pem> -u <user> -P <pass> -t 'campus/classroom/a101/#' -v`.

### 9.3 garden-01 (`firmware/garden_01/garden_01.ino`)

- Dau day: `firmware/garden_01/WIRING.md`. Chan (`config.h`): DHT22 4, BH1750 I2C 21/22 (0x23),
  am dat 34 (ADC1), muc nuoc 35 (ADC1), relay bom 26 (active-low), nut 27 (INPUT_PULLUP),
  buzzer 32, LED 2.
- Hieu chuan analog trong `config.h`: `SOIL_RAW_DRY/WET`, `WATER_RAW_EMPTY/FULL`; xem gia tri tho
  bang Serial 115200 lenh `status`.
- `NODE_ID` la `garden-01`; topic: register `campus/garden/register`, status
  `campus/nodes/garden-01/status`, data `campus/garden/data`, ack `campus/garden/ack`,
  lenh `campus/control/garden-01`.

### 9.4 Kiem tra tren broker/backend

```bash
# Xem heartbeat cac node (retained)
mosquitto_sub -h o0057f6f.ala.us-east-1.emqxsl.com -p 8883 --cafile <ca.pem> \
  -u <user> -P <pass> -t 'campus/nodes/+/status' -v

# Backend co thay node khong (chay local hoac tren may co mang toi backend)
curl -s http://127.0.0.1:8000/api/nodes
curl -s http://127.0.0.1:8000/api/health
```

### 9.5 Them node moi (parking-01, pool-01 hoac node tu viet)

1. `config.h`: `NODE_ID` duy nhat + topic dung theo `docs/MQTT_TOPICS.md` (19 topic hop dong).
2. `config.local.h`: WiFi 2.4GHz + MQTT user/pass; **`SHARED_MASTER 0`**.
3. Publish retained `campus/<he>/register` (hoac `campus/expansion/register`) + heartbeat
   `campus/nodes/<node_id>/status` → backend tu tao dong `nodes`.
4. Neu nghiep vu moi: them topic vao `backend/topics.py` + handler trong `backend/dispatch.py`.
5. Khong can MAC, khong can IP tinh, khong can xu ly dang ky thu cong tren EMQX.

---

## 10. Luu y de thuc hien he thong

### 10.1 Phan cung / dien

- ESP32 chi 3.3V logic: HC-SR04 ECHO ra 5V → chia ap (vd 1k + 2k) truoc khi vao GPIO5.
- MG996R (va relay/bom/den) dung **nguon ngoai 5V/2A**, chung GND voi ESP32; khong lay tu 3V3 ESP32.
- GPIO 34/35 (va 36-39) la **input-only** (ADC1); tranh ADC2 (GPIO 0/2/15/25-27...) khi bat WiFi.
- Relay kich **LOW** (`RELAY_ACTIVE_LOW=true`).
- MQ135 chi thi tuong doi 0-100 (chua phai ppm) - can hieu chuan R0 neu muon co so.
- HC-SR04 dat tranh vat can co dinh truoc cua (se lam `person_near` luon true).

### 10.2 WiFi / MQTT / EMQX

- ESP32 chi WiFi **2.4GHz** (khong vao mang 5GHz / captive portal); retry moi 10s.
- EMQX Cloud bat **TLS 8883**, user/pass dung chung (`campus-master`). `MQTT_ROOT_CA=""` = `setInsecure()`
  (khong kiem chung thu) - chi hop ly cho demo, nen dan CA cho ban that.
- `client_id` tu sinh `NODE_ID + mac`; **khong trung `NODE_ID`** giua 2 board (du lieu se ghi de nhau).
- `SHARED_MASTER=1` **chi tren dung 1 board** (mac dinh la classroom); neu nhieu board bat → heartbeat
  `master` tranh nhau.
- Message **retained**: node bo di van co the hien online cu tren broker; xoa bang
  `mosquitto_pub ... -t campus/nodes/<id>/status -r -n`, hoac khoi dong lai gateway.
- Dong ho: firmware `configTime(7*3600, ...)` NTP; neu chua co gio, timestamp se la millis →
  backend coi la cu → node bi danh `offline` sau 90s.
- Lenh `campus/control/<node_id>` la `retain=False`: node offline la mat lenh; ACK cua node moi xac nhan.
  API dieu khien tra `delivered` = broker da nhan, **khong** chung minh node da nhan.

### 10.3 Backend / DB / deploy

- `.env` local va Render env: `DB_HOST/DB_PORT=4000/DB_SSL=true`, `MQTT_HOST/PORT=8883/TLS=true`,
  `AUTH_JWT_SECRET` (doi), `CORS_ORIGINS` (gan dung domain Vercel), `GEMINI_API_KEY`.
- Tao DB: `python tools/init_db.py --drop` (local) hoac de `AUTO_CREATE_TABLES=true` + `_migrate_schema()`.
- Vercel: `NEXT_PUBLIC_API_URL` tro dung URL backend (khong embed localhost).
- Render free: ngu sau ~15 phut → cron keep-alive trong `.github/workflows`; doi region sang Singapore
  phai tao service moi roi cap nhat `NEXT_PUBLIC_API_URL`, `CORS_ORIGINS`, `BACKEND_URL`.
- Backend va DB khac region (Oregon ↔ Singapore) → moi query ~0.2-0.8s; cac endpoint da gop query,
  dashboard co cache 2s; tranh them nhieu query tuan tu vao endpoint.
- Moi endpoint nang (vd lay nhieu so lieu dem) nen gop 1 cau SQL; `pool_pre_ping` ton 1 round-trip.

### 10.4 Van hanh / su co thuong gap

| Trieu chung | Nguyen nhan thuong gap |
|---|---|
| Node khong hien tren Dashboard | Sai `NODE_ID`, sai WiFi 2.4GHz, chua nap `config.local.h`, sai user/pass EMQX, chua publish register/heartbeat |
| Node `offline` du van do | NTP chua dong bo (timestamp cu), khong co heartbeat 6s, `NODE_OFFLINE_SECONDS=90` |
| Dong `master` offline | ESP classroom mat dien (heartbeat `master` phat tu do) - backend van song |
| Bam nut dieu khien "thanh cong" ma thiet bi khong chay | `delivered` chi la broker da nhan; kiem tra `campus/control/<node_id>` va ACK; node dang offline |
| Web cham / quay | Backend ngu (Render free) → cho 30-60s hoac cron keep-alive; DB cung region |
| Voice khong phan hoi | Chua cap quyen mic, HTTPS (Vercel) ok, node khong ACK trong 8s → bao loi |
