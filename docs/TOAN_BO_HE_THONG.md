# TOÀN BỘ HỆ THỐNG SMART CAMPUS AIoT — Dịch vụ, quy trình xây dựng & chức năng web hiện có

> Tài liệu tổng hợp **duy nhất** về toàn bộ hệ thống đang chạy: kiến trúc, mọi dịch vụ
> (Vercel, Render, TiDB Cloud, EMQX Cloud, Gemini, GitHub…), quy trình dựng từ số 0,
> quy trình cập nhật, phần cứng – firmware, dữ liệu, API và **mọi thứ web hiện có**.
> Cập nhật: 2026-12-21.

---

## 1. Kiến trúc tổng thể

```
   [CẢM BIẾN / THIẾT BỊ]                 [CLOUD]                                [NGƯỜI DÙNG]

 ┌──────────────────────┐        ┌──────────────────────────┐
 │ garden-01 (ESP32-S3) │  MQTT  │  EMQX Cloud              │        ┌────────────────────────────┐
 │  đất, DHT, nước, IR  │◄──────►│  o0057f6f.ala.us-east-1. │◄──────►│  WEB VERCEL (Next.js 15)   │
 │  bơm, quạt, LCD, còi │  TLS   │  emqxsl.com:8883         │        │  smartcampus-orpin-two.    │
 ├──────────────────────┤  8883  │  (broker, retained, QoS) │        │  vercel.app                │
 │ classroom_a101       │        └────────────┬─────────────┘        └─────────────┬──────────────┘
 │  phòng A101 (OLED,   │                     │                                    │ REST /api/* + WS /ws
 │  đèn, quạt, cửa,     │                     │ subscribe campus/#                 │ (Bearer JWT)
 │  cảm biến)           │        ┌────────────▼─────────────┐                      │
 ├──────────────────────┤        │  BACKEND RENDER (FastAPI)│◄─────────────────────┘
 │ master_01 (gateway)  │        │  smart-campus-aiot-4p8v. │
 │  MQTT online /       │        │  onrender.com            │───► COM: Route 53…
 │  ESP-NOW offline     │        │  - rules engine tự tưới  │
 ├──────────────────────┤        │  - alert + ACK + lịch sử │───► TiDB CLOUD (MySQL): campus_iot
 │ parking-01/02, pool- │        │  - REST API + WebSocket  │───► Google Gemini (Trợ lý AI)
 │ 01 (chờ firmware)    │        │  - dashboard tĩnh /      │
 └──────────────────────┘        └──────────────────────────┘
          │ ESP-NOW (khi mất Internet, router còn sống, cùng kênh WiFi)
          └──────────────► master_01 điều khiển garden-01 theo MAC
```

- **Nguồn sự thật**: backend Render (FastAPI) + TiDB. Mọi node ESP32 nói chuyện qua MQTT
  (EMQX Cloud, TLS 8883, **node_id** là định danh — không phải MAC).
- **Web chính**: Next.js 15 ở **Vercel** (đăng nhập JWT, REST + WebSocket).
- **Web phụ**: dashboard tĩnh do chính backend Render phục vụ tại `/` (dùng chung CSS
  tối giản, không cần build).
- **Dự phòng mất Internet**: gateway ESP `master_01` điều phối node garden qua **ESP-NOW
  theo MAC** (xem mục 4.4); tầng 2 là `LOCAL_AUTO_ENABLED` ngay tại node.

---

## 2. Danh mục dịch vụ và nơi đang triển khai

| # | Dịch vụ | Vai trò | Định danh / URL | Ghi chú |
|---|---|---|---|---|
| 1 | **Vercel** (free) | Host web Next.js (`smart_campus/`) | https://smartcampus-orpin-two.vercel.app | Auto deploy khi push `main`; framework Next.js, `buildCommand: npm run build` (`smart_campus/vercel.json`) |
| 2 | **Render** (free, Docker) | Host backend FastAPI (`backend/`) + static dashboard (`dashboard/`) | https://smart-campus-aiot-4p8v.onrender.com | Auto deploy khi push; blueprint `render.yaml`; health check `/api/health`; free plan ngủ sau ~15′ → giữ thức bằng workflow GitHub |
| 3 | **TiDB Cloud** (MySQL Serverless) | CSDL `campus_iot` | host `gateway01.ap-southeast-1.prod.aws.tidbcloud.com`, port **4000**, SSL bắt buộc | 12 bảng + 2 view; IP allowlist (máy local thường bị chặn → dùng endpoint/CLI từ Render) |
| 4 | **EMQX Cloud** (Serverless) | MQTT broker TLS | `o0057f6f.ala.us-east-1.emqxsl.com:8883` | user/pass đặt trong `.env.cloud` + `config.local.h` các board; QoS 1; retained cho register/heartbeat/display |
| 5 | **Google Gemini API** | Trợ lý AI Campus | model chính `gemini-3.5-flash`, dự phòng `gemini-3.5-flash-lite`, tự học tên model mới từ lỗi 404 | key + model đặt ở env Render (`GEMINI_API_KEY`, `GEMINI_MODEL`); retry + fallback + trả lời tạm khi bận |
| 6 | **GitHub** | Mã nguồn + CI nhẹ | `github.com/tannghia11/smart-campus-aiot`, nhánh `main` | Workflow `.github/workflows/keep-alive.yml`: cron `*/10 * * * *` ping `/api/health` giữ Render thức; có `workflow_dispatch` |
| 7 | **Máy phát triển (local)** | Arduino IDE nạp firmware, chạy backend/frontend khi cần, tools | `D:/me/study/NAM4/hk2/iot_campus/master_1` | `python run.py` (backend 8000) · `cd smart_campus && npm run dev` (3000) |

### 2.1 Cấu hình Vercel (web)

| Mục | Giá trị |
|---|---|
| Root directory | `smart_campus` |
| Framework | Next.js (App Router, React 19, Tailwind v4, TanStack Query, next-themes, lucide-react, recharts) |
| Build | `npm run build` · output `.next` |
| Env bắt buộc | `NEXT_PUBLIC_API_URL=https://smart-campus-aiot-4p8v.onrender.com` |
| Env tùy chọn | `NEXT_PUBLIC_DEMO_MODE=1` → hiện nút tài khoản demo ở trang đăng nhập (mặc định **ẩn**) |
| Không upload | `.env*`, `node_modules`, `.next` (`smart_campus/.vercelignore`) |
| Tài nguyên tĩnh | `public/fonts/Nunito-*.ttf` (variable font), `src/app/icon.svg` (favicon) |

### 2.2 Cấu hình Render (backend)

- **Blueprint**: `render.yaml` — service `smart-campus-backend`, runtime **docker**
  (`Dockerfile`: python:3.11-slim, cài `requirements.txt`, copy `backend/ dashboard/ db/ tools/ run.py`,
  CMD `uvicorn backend.main:app --host 0.0.0.0 --port $PORT`), `region: singapore` (gần TiDB
  `ap-southeast-1`), `healthCheckPath: /api/health`, plan free.
- **Biến môi trường** (đặt trong Render → Environment; các biến `sync: false` phải nhập tay):

| Nhóm | Biến | Giá trị/ghi chú |
|---|---|---|
| App | `APP_NAME`, `APP_HOST`, `APP_PORT`, `DEBUG=false`, `AUTO_CREATE_TABLES=true` | — |
| CORS/WS | `CORS_ORIGINS` (gồm domain Vercel), `WS_REQUIRE_AUTH=true` | thêm domain mới thì cập nhật |
| DB | `DB_HOST`, `DB_PORT=4000`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=campus_iot`, `DB_CHARSET=utf8mb4`, `DB_SSL=true` | bí mật: `DB_USER/PASSWORD` |
| MQTT | `MQTT_HOST`, `MQTT_PORT=8883`, `MQTT_TLS=true`, `MQTT_USERNAME`, `MQTT_PASSWORD`, `MQTT_CLIENT_ID=smart-campus-master-render`, `MQTT_KEEPALIVE=60`, `MQTT_QOS=1` | `MQTT_USERNAME/PASSWORD` bí mật |
| Auth | `AUTH_JWT_SECRET`, `AUTH_TOKEN_MINUTES=1440` | `AUTH_JWT_SECRET` bí mật |
| AI | `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash` (tuỳ chọn `GEMINI_FALLBACK_MODELS`) | key bí mật |
| Giám sát | `NODE_OFFLINE_SECONDS=90` | ngưỡng offline |
| Ngưỡng mặc định (fallback khi DB chưa có) | `GARDEN_SOIL_MIN/MAX`, `GARDEN_PUMP_MAX_SECONDS`, `GARDEN_PUMP_COOLDOWN`, `GARDEN_WATER_LOW/HIGH`, `GARDEN_TEMP_HIGH`, `POOL_SMALL_MIN_CM`, `POOL_LARGE_MIN_CM`, `PARKING_CAPACITY`, `PARKING_WARN_OCCUPANCY_PCT`, `CLASSROOM_TOTAL_STUDENTS` | có thể chỉnh từ web (ghi đè DB) |

- **Static dashboard**: Render phục vụ luôn `dashboard/` tại `/` (`/assets` CSS/JS,
  `/fonts` Nunito) — không cần build.
- **Start command local**: `python run.py` (đọc `.env`) hoặc `uvicorn backend.main:app --reload`.
- **File env**: `.env` (local, DB 127.0.0.1) · `.env.cloud` (bản cloud đầy đủ — dùng khi
  chạy local với hạ tầng thật, `DB_HOST=gateway01...`) · `.env.example` / `.env.cloud.example`.

### 2.3 TiDB Cloud — quản trị

- Kết nối bằng `backend/database.py` (SQLAlchemy + PyMySQL, TLS).
- Khởi tạo/seed: `python tools/init_db.py --drop` (đọc `db/schema.sql`, `db/seed.sql`).
- **Vì IP allowlist chặn local**, các thao tác DB từ xa thực hiện qua endpoint admin trên
  Render (xem mục 7.2) hoặc thêm IP máy vào allowlist TiDB.

### 2.4 EMQX Cloud — quản trị

- Dùng chung 1 tài khoản MQTT cho backend + cả 3 firmware (đặt trong `config.local.h`).
- Cần CA/TLS: firmware đang `setInsecure()` nếu `MQTT_ROOT_CA` rỗng (có thể dán CA EMQX vào để bảo mật hơn).
- Retained quan trọng: `campus/nodes/<id>/status`, `campus/garden/register`,
  `campus/classroom/a101/display`, `campus/system/status`.
- Xoá node khỏi hệ thống: xoá retained tương ứng (`mosquitto_pub -r -n`).

### 2.5 Google Gemini

- Gọi REST `v1beta/models/<model>:generateContent`, yêu cầu JSON `{reply, actions}`.
- Gặp 429/5xx/"high demand" → thử lại 1 lần (nghỉ 0.8–1s) → thử model dự phòng
  (`gemini-3.5-flash-lite`) → lỗi 404 kèm "use models/<mới>" thì tự thêm model mới → nếu
  vẫn bận trả lời tạm từ dữ liệu hệ thống (`fallback: true`, `fallback_reason`).
- Ngữ cảnh gửi kèm có `local_time` giờ Việt Nam (UTC+7) — AI trả lời giờ/ngày đúng VN.

### 2.6 GitHub Actions

- `.github/workflows/keep-alive.yml`: cron 10 phút/lần, gọi `${BACKEND_URL}/api/health`
  (biến repo `BACKEND_URL`, mặc định URL Render), thử 3 lần × 90s → giữ Render free không ngủ.

---

## 3. Phần cứng & firmware

| Board | Firmware | Vai trò | Phần cứng nhớ nhanh |
|---|---|---|---|
| **garden-01** (ESP32-S3-WROOM-1 N16R8) | `firmware/garden_01/` **v1.2.1** | Node vườn: MQTT + **ESP-NOW nhận lệnh gateway** | Đất GPIO1, nước GPIO2, DHT(11/22) GPIO14, relay bơm 21, **relay quạt 11**, IR 38, nút LCD 39, nút bơm 40, LCD I2C 41/42, buzzer thụ động 47 (LEDC), LED báo quạt 48. Bỏ cảm biến ánh sáng BH1750 |
| **classroom_a101** (ESP32 DevKit) | `firmware/classroom_a101/` **v2.2.0+gw** | **Node phòng A101 + GATEWAY MASTER gộp chung** (`GATEWAY_ON_BOARD 1`): OLED, cảm biến, đèn/quạt/cửa, voice; **đồng thời** phát heartbeat `master` + điều phối ESP-NOW offline (`PEERS` = 4 node, không gồm classroom) | Giữ nguyên toàn bộ chân classroom; không thêm chân nào. Trên web vẫn hiện 2 node: `classroom_a101` và `master` (cùng IP/MAC) |
| **master_01** (ESP32 hoặc S3) | `firmware/master_01/` **v1.0.0** | *Tùy chọn dự phòng* — gateway tách riêng (nếu dùng: đặt `GATEWAY_ON_BOARD 0` trong classroom). Online = heartbeat `master` + quan sát; offline = điều phối ESP-NOW | Không cảm biến; cấu hình WiFi/MQTT + MAC node trong `config.local.h` |
| **parking-01** (ESP32) | `firmware/parking_01/` **v2.1.0** | Node bãi xe RFID: MFRC522, LCD 20x4 3 màn, IR vào/ra 34/35, LDR 32, LED đỏ 16/xanh 15, còi 4, nút 21, NVS, giờ VN | MQTT EMQX: `campus/parking/entry|exit|alert`, `campus/control/parking-01` (`cmd:gate`). MAC 30:76:f5:90:c9:4c |
| **parking-02** (ESP32) | `firmware/parking_02/` **v2.1.0** | Node cảnh báo cháy/khí: TFT ILI9341, DHT11 14, MQ-2 34, cảm biến lửa 35, còi 25 | MQTT EMQX: heartbeat + `campus/parking/alert` (`PARKING_FLAME`, `PARKING_GAS_LEAK`, `PARKING_SAFE`). MAC 30:76:f5:92:7e:00 |
| **pool-01** (ESP32-S3) | `firmware/pool_01/` **v2.1.0** | Node hồ bơi PID: servo cổng 7, E3F 4, E18 5, relay vòi sen 6, HC-SR04 15/16, PWM R385 17, OLED 8/9, 4 nút 10–13 | MQTT EMQX: `campus/pool/entry` (chiều cao = mực nước × 10), `campus/pool/shower`, `campus/control/pool-01` (`gate`, `sprayer`), register/heartbeat. MAC 68:9D:D2:C1:58:4C |
| garden-02, expansion-01 | placeholder (chưa có thiết bị) | — | — |

**Thông số thực tế đang chạy (21/12/2026)**

- garden-01: MAC `14:C1:9F:2B:38:E8`, firmware 1.2.1, `espnow=ok`; WiFi `HCMUS-STUDENT` (RSSI yếu ~ -81…-94 dBm → dễ rớt).
- master_01: MAC `9C:96:D5:E9:0B:A4`, firmware 1.0.0, IP 10.124.4.156, `PEERS = { garden-01: 14:C1:9F:2B:38:E8 }`.
- Cách nạp: Arduino IDE, board **ESP32S3 Dev Module** (classic cho master_01), Flash 16MB, PSRAM **OPI PSRAM**, Flash Mode QIO 80MHz, **USB CDC On Boot = Enabled**; thư viện: DHT sensor library (+Adafruit Unified Sensor), PubSubClient, ArduinoJson. Mỗi board tạo `config.local.h` từ `.example` (WiFi + MQTT; master_01 khai thêm `PEERS`). Chi tiết chân: `firmware/garden_01/WIRING.md`, `firmware/master_01/WIRING.md`.

**Chức năng firmware garden v1.2.1**

- Đọc đất/nước (ADC1) + lọc EMA, DHT (2s/lần), IR debounce; telemetry MQTT 10s (`campus/garden/data`), heartbeat 6s (`campus/nodes/garden-01/status`), register retained.
- Bơm: lệnh MQTT `cmd:pump`; an toàn: cắt khi `water ≤ 25%`, tự tắt hết giờ (60s, trần 300s).
- **Quạt thông gió** (relay kênh 2): tự bật khi T ≥ 32°C **hoặc** H ≥ 80%, tắt khi T ≤ 30°C **và** H ≤ 76% (hysteresis, giữ tối thiểu 30s); lệnh tay `cmd:fan` (hen giờ, tự về auto); telemetry thêm `fan_state`, `fan_reason`; bíp 2 tiếng + LED GPIO48 khi tự bật.
- LCD 4 trang + nút trang + IR peek; buzzer thụ động LEDC (bíp IR 1 tiếng, nóng 2 tiếng).
- ACK/alert tiếng Việt có dấu; `ZONE_NAME = "Vườn trường"`.
- **ESP-NOW** (`espnow_link.cpp`): nhận `GET_STATE / PUMP / FAN / PING / REBOOT` từ master, an toàn cắt nước vẫn áp dụng, trả state về MAC người gửi.

**Chức năng firmware master_01**

- ONLINE: heartbeat `role:master` lên `campus/system/status` (retained, 6s), subscribe `campus/#` quan sát — **không gửi lệnh** (backend quyết).
- OFFLINE (mất MQTT ≥ 30s): poll `GET_STATE` mỗi 10s qua ESP-NOW theo MAC; rules: đất < 30% + nước đủ + hết cooldown 5′ → `PUMP ON 60s`; đất ≥ 60% → OFF; nước ≤ 25% → OFF khẩn; log Serial `[GW-OFFLINE] …`; MQTT trở lại → `TRA QUYEN dieu phoi cho backend`.
- Serial lệnh: `help | status | peers`.

---

## 4. Luồng dữ liệu, hợp đồng MQTT & API

### 4.1 MQTT topics (broker EMQX)

| Topic | Chiều | Retain | Nội dung chính |
|---|---|---|---|
| `campus/garden/register` | node → BE | có | `{node_id,name,role,zone,ip,mac,firmware,sensors,devices}` |
| `campus/nodes/<node_id>/status` | node → BE | có | heartbeat 6s: `status, ip, firmware, uptime, free_heap` + field node |
| `campus/garden/data` | node → BE | không | telemetry 10s: `soil_moisture, temperature, humidity, water_level, ir_detected, pump_state, pump_mode, soil_threshold, fan_state, fan_reason, lcd_line1/2, lcd_page, timestamp` |
| `campus/garden/ack` | node → BE | không | `{node_id, pump_state, message, timestamp}` |
| `campus/garden/alert` | node → BE | không | `{level, code, message, timestamp}` (`GARDEN_LOW_WATER`, `GARDEN_WATER_OVERFLOW`, `GARDEN_SENSOR_FAULT`, `GARDEN_HIGH_TEMP`) |
| `campus/control/garden-01` (và `<node_id>`) | BE → node | không | `cmd: pump{state,duration,mode} / fan{state,duration} / config{mode,soil_threshold} / mode / reboot` |
| `campus/classroom/a101/*` (`data`, `ack`, `display`) | hai chiều | display retain | dữ liệu phòng học, lệnh đèn/quạt/cửa/mode, OLED |
| `campus/parking/entry|exit|alert`, `campus/pool/*` | node → BE | — | hợp đồng các node chưa có firmware (xem `docs/MQTT_TOPICS.md`) |
| `campus/system/status` | gateway/BE → BE | có | heartbeat `master` (backend tự publish khi connect/disconnect + gateway mỗi 6s) |
| `campus/system/alert` | node → BE | không | cảnh báo chung |

### 4.2 WebSocket (BE → web)

`wss://<backend>/ws?token=<JWT>` (bắt buộc token — `WS_REQUIRE_AUTH=true`). Event đẩy xuống:
`alert.new`, `alert.update`, `alert.delete`, `node.status`, `control.sent`, `control.request`,
`classroom.update`, `classroom.voice`, `mqtt.status`, `system.status`, `garden.*` / `parking.*` / `pool.*`.
Frontend nhận → invalidate query liên quan (gộp 1.5s) + toast cảnh báo (`alert.new`).

### 4.3 REST API (FastAPI, prefix `/api`)

| Nhóm | Endpoint tiêu biểu |
|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me` |
| Dashboard | `GET /api/dashboard` (7 khối song song: status, nodes, parking, pool, classroom, **garden**, alerts + cache 2s), `GET /api/dashboard/garden` |
| Garden | `GET /api/garden/summary` (zones + latest + thresholds), `GET /api/garden/history?hours=24`, `GET /api/garden/logs`, `POST /api/garden/control` (auto_mode, pump{on/off/toggle, duration}, **fan**, soil_threshold), `GET /api/garden/nodes` |
| Parking | `GET/POST /api/parking/summary|logs|occupied|control|users` |
| Pool | `GET /api/pool/summary|logs`, `POST /api/pool/control` |
| Classroom | `GET /api/classroom`, `GET /api/classroom/{room}`, `POST /api/classroom/{room}/control|display|device` |
| Master & hệ thống | `GET /api/system/status`, `GET /api/nodes`, `POST /api/nodes/{node_id}/command`, `GET/DELETE /api/control/log`, `GET /api/health` |
| Cảnh báo | `GET /api/alerts` (lọc level/subsystem/acknowledged, `limit/offset`, trả `counts`+`filtered`+`items`), `POST /api/alerts/{id}/ack`, `POST /api/alerts/ack-all`, `DELETE /api/alerts/{id}`, **`DELETE /api/alerts`** (xóa tất cả), **`POST /api/alerts/normalize-text`** (chuẩn hoá chữ có dấu) |
| Bảo trì | **`POST /api/system/migrate`** (idempotent: thêm cột `garden_logs.fan_state/fan_reason`, chuẩn hoá `zone_name`) |
| Settings | `GET/PUT /api/settings` (10 ngưỡng — mục 6) |
| Users | `GET /api/users`, `POST /api/users` (hồ sơ RFID/khuôn mặt/biển số) |
| AI | `POST /api/assistant/chat` → `{reply, actions[], can_control, model, fallback, fallback_reason}` |
| WS | `GET /ws` (WebSocket, token qua query) · Static: `/` (dashboard), `/assets/*`, `/fonts/*`, `/docs` (Swagger) |

### 4.4 Kiến trúc lai — ESP-NOW fallback (khi mất Internet) — **đã đồng bộ cả 6 board**

| Board | Local khi mất mạng | Gateway ESP-NOW | Gửi bù khi có mạng lại |
|---|---|---|---|
| garden-01 | bom/quat an toàn + tuới nếu bật LOCAL_AUTO | ✅ GET_STATE + bơm/quạt (rules tưới) | — (telemetry định kỳ) |
| master_01 | vào OFFLINE (30s) poll 5 peer | — | ✅ alert nhận qua ESP-NOW → `campus/parking/alert` |
| parking-01 | RFID/LCD 3 màn/LDR/NVS chạy bình thường | ✅ GET_STATE + barie (PUMP) + BUZZER | ✅ entry/exit/alert lưu RAM 16, flush khi online |
| parking-02 | TFT + còi báo cháy chạy bình thường | ✅ GET_STATE; **broadcast alert** khi offline | ✅ alert lưu RAM 8 + broadcast → gateway bù |
| pool-01 | PID/setpoint/4 nút/OLED/servo/vòi sen | ✅ GET_STATE + cửa hồ (PUMP) + vòi sen (FAN) | ✅ pool/entry lưu RAM 6, flush khi online |
| classroom_a101 | local như cũ | ✅ GET_STATE + đèn (PUMP) + quạt (FAN) | — |


- Mất MQTT ≥ 30s **nhưng router còn sống**: gateway `master_01` chuyển OFFLINE → poll ESP-NOW
  theo MAC trong `PEERS`, rules tưới tự động, log Serial; **quạt + an toàn bơm luôn do node tự lo**.
- Router mất luôn: bật `LOCAL_AUTO_ENABLED 1` trong `config.local.h` node → node tự tưới cục bộ.
- Giao thức: gói nhị phân 12/28 byte (`espnow_protocol.h`), chi tiết `docs/MQTT_TOPICS.md` mục 11.
- Khi chạy gateway phải để classroom `SHARED_MASTER 0` (tránh 2 nguồn `node_id "master"`).
---

## 5. Cơ sở dữ liệu (TiDB `campus_iot`)

**Bảng (12):** `auth_accounts` (đăng nhập JWT), `users` (hồ sơ RFID/khuôn mặt/biển số),
`parking_logs`, `swimming_pool_logs`, `shower_system_logs`, `garden_logs` (telemetry vườn —
đã thêm cột `fan_state`, `fan_reason`), `alerts`, `nodes` (đăng ký + heartbeat node),
`classroom_states`, `garden_nodes` (cấu hình vườn: zone_name, mode, pump_state, soil_threshold,
last_watered_at), `system_settings` (key/value — các ngưỡng chỉnh từ web), `control_commands`
(lịch sử lệnh điều khiển).
**View (2):** `v_parking_occupied`, `v_garden_latest`.
Schema gốc: `db/schema.sql`; dữ liệu mẫu: `db/seed.sql` (12 user, 7 node, log mẫu hồ bơi/vườn…).

## 6. Settings (`system_settings` — GET/PUT `/api/settings`)

| Nhóm | Khoá | Mặc định | Ý nghĩa |
|---|---|---|---|
| Hồ bơi | `pool_small_min_cm` / `pool_large_min_cm` | 120 / 160 | chiều cao tối thiểu (cm) |
| Vườn — tưới | `garden_soil_min` / `garden_soil_max` | 30 / 60 | % đất bắt đầu tưới / dừng tưới |
| Vườn — tưới | `garden_pump_max_seconds` / `garden_pump_cooldown` | 60 / 300 | thời gian mỗi lần tưới / nghỉ giữa 2 lần (giây) |
| Vườn — cảnh báo | `garden_water_low` / `garden_water_high` / `garden_temp_high` | 25% / 85% / 38°C | ngắt bơm / nguy cơ tràn / cảnh báo nhiệt |
| Bãi xe | `parking_warn_occupancy_pct` | 90 | % cảnh báo sắp đầy |

Rules engine (`backend/rules.py`) đọc các giá trị này từ DB mỗi lần quyết định (fallback .env
nếu chưa có) → **đổi trên web có hiệu lực ngay, không cần restart**.

## 7. Quy trình

### 7.1 Dựng hệ thống từ số 0 (bootstrap)

1. **Chuẩn bị**: clone repo `https://github.com/tannghia11/smart-campus-aiot`; cài Python 3.11+, Node 20+, Arduino IDE + core ESP32 (3.x) + thư viện (DHT, PubSubClient, ArduinoJson); tài khoản Vercel/Render/TiDB Cloud/EMQX Cloud/GitHub; API key Google AI Studio.
2. **TiDB Cloud**: tạo cluster (region `ap-southeast-1`), DB `campus_iot`, user, bật SSL (port 4000), thêm IP allowlist (để trống bước này → dùng endpoint migrate từ Render).
3. **EMQX Cloud**: tạo deployment, thêm user/pass MQTT; (tuỳ chọn) bật authorization cho user đó.
4. **ENV local**: copy `.env.example → .env` (DB local hoặc TiDB + MQTT + `AUTH_JWT_SECRET` + `GEMINI_API_KEY`); copy `.env.cloud.example → .env.cloud` (giá trị cloud thật).
5. **Khởi tạo DB**: `python tools/init_db.py --drop` → tạo 12 bảng + 2 view + seed.
6. **Chạy local (kiểm)**: `python run.py` → http://127.0.0.1:8000 (docs `/docs`); `cd smart_campus && npm install && NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 npm run dev` → http://localhost:3000.
7. **Deploy Render**: New → Blueprint → chọn repo (đọc `render.yaml`) hoặc Web Service Docker thủ công (`Dockerfile`); nhập các biến `sync:false` (DB_USER/PASSWORD, MQTT_USERNAME/PASSWORD, MQTT_HOST, AUTH_JWT_SECRET, GEMINI_API_KEY); sau deploy kiểm `https://<render>/api/health`.
8. **Deploy Vercel**: Import repo → Root Directory `smart_campus` → khung Next.js → env `NEXT_PUBLIC_API_URL=https://<render>` (và `NEXT_PUBLIC_DEMO_MODE=1` nếu muốn nút đăng nhập demo) → Deploy. Cập nhật `CORS_ORIGINS` trên Render = domain Vercel (+ localhost nếu dev).
9. **GitHub Actions**: file keep-alive đã có; nếu URL backend đổi → Settings → Variables → `BACKEND_URL` = URL Render mới.
10. **Firmware**: mỗi board `config.local.h` (WiFi 2.4GHz + MQTT host/user/pass; master_01 thêm `PEERS` = MAC garden); nạp đúng board; board 1 cổng USB bật *USB CDC On Boot = Enabled*.
    - garden-01 → Serial thấy `v1.2.1`, `[ESPNOW] San sang`, `[SYS] … espnow=ok mac=…` → ghi MAC.
    - master_01 → khai `PEERS` bằng MAC đó, nạp; classroom nạp lại với `SHARED_MASTER 0`.
11. **Nghiệm thu sau deploy** (A1–A6, `docs/VIEC_SAU_KHI_PUSH.md`): `GET /api/dashboard?timing=1` HTTP 200, đủ 7 khối; web chỉ gọi 1 request `GET /api/dashboard`; workflow keep-alive xanh; độ trễ 0.3–1.5s; đăng nhập admin đi đủ 9 module, console sạch.
12. **Dữ liệu ban đầu cần có** (seed): 7 node, 12 user; tài khoản admin `admin@campus.edu.vn / admin123` (nên đổi mật khẩu khi dùng thật); hồ sơ RFID, biển số; cảnh báo mẫu (có thể bấm "Xóa tất cả").

### 7.2 Quy trình cập nhật code & vận hành

- **Đẩy code**: `git add -A && git commit -m "…" && git push origin main` → Vercel + Render **tự build/deploy** (~1–2 phút). Luôn cập nhật file `.md` liên quan **cùng commit** (quy ước repo).
- **Kiểm tra sau push**: `/api/dashboard?timing=1` (200, có `_timing_ms`, 7 khối), xem Actions keep-alive, mở web kiểm module bị ảnh hưởng, console 0 lỗi.
- **Endpoint bảo trì (admin, gọi bằng token `POST /api/auth/login`)**:

| Endpoint | Việc | Ghi chú |
|---|---|---|
| `POST /api/system/migrate` | thêm cột `garden_logs.fan_state/fan_reason`, chuẩn hoá `zone_name` | idempotent, chạy 1 lần sau nâng cấp |
| `POST /api/alerts/normalize-text` | chuẩn hoá message cảnh báo cũ sang tiếng Việt có dấu | idempotent |
| `POST /api/alerts/ack-all` | xác nhận tất cả cảnh báo | có ConfirmDialog trên UI |
| `DELETE /api/alerts` · `DELETE /api/control/log` | xoá tất cả cảnh báo / lịch sử lệnh | có nút trên UI + ConfirmDialog |
| `POST /api/nodes/{id}/command` | gửi lệnh nhanh (vd `{"cmd":"reboot"}`) | dùng trong drawer chi tiết node |

- **Script**: `tools/init_db.py` (tạo DB + seed) · `tools/backfill_alert_diacritics.py --env-file .env.cloud [--dry-run]` (máy có quyền vào DB) · `tools/voice_assistant.py` (client giọng nói PC, tuỳ chọn).
- **Xử lý sự cố thường gặp**: Render free ngủ → workflow keep-alive; IP local bị TiDB chặn → dùng endpoint bảo trì/CLI trên server hoặc thêm IP vào allowlist; node offline → `NODE_OFFLINE_SECONDS=90`, kiểm RSSI WiFi; nạp nhầm board → rút còn 1 board/lần và đọc banner Serial; "master online" luôn xanh = do backend tự heartbeat (không phải board); Gemini bận → fallback (`fallback_reason` hiện trong tooltip chip).

---

## 8. Trên web hiện có gì (đầy đủ)

### 8.1 Chung toàn web (Vercel – Next.js)

- **Thương hiệu/giao diện**: font **Nunito** toàn app; palette tối giản **kem–trắng–đen** + 1 màu gạch `#8A2B1B` cho cảnh báo; nền kem `#F2ECDC`, card trắng bo 16px viền mảnh; dark mode đã tắt; favicon `SC`; skeleton shimmer; focus-visible; `prefers-reduced-motion`; hiệu ứng nhấn (scale + icon pop + select-pop).
- **Đăng nhập/Đăng ký** (`/`): email + mật khẩu có **nút ẩn/hiện mật khẩu**; tab Đăng nhập / Tạo tài khoản (đăng ký tạo tài khoản sinh viên chỉ-xem); nút tài khoản demo **ẩn mặc định** (bật bằng env `NEXT_PUBLIC_DEMO_MODE=1`); JWT lưu `localStorage`, hết hạn 24h.
- **Khung ứng dụng**: Sidebar chia 3 nhóm — **Giám sát** (Tổng quan, Parking, Pool, Garden, Classroom), **Điều khiển** (Master & Thiết bị, Cảnh báo), **Hệ thống** (Hồ sơ, Cấu hình); mục active nền đen + vạch dọc; chip "MQTT Realtime Active" có chấm ping; Sidebar mobile dạng ngăn kéo.
- **Header**: ô tìm kiếm module (phím tắt **`/`** để focus), đồng hồ server (giờ VN), avatar chữ cái + tên/email, nút Đăng xuất (tooltip) — **đã bỏ nút đổi chủ đề** (dark mode tắt).
- **Bong bóng trợ lý AI nổi** góc phải dưới trên **mọi trang** → mở panel chat (xem 8.2 mục Ọ).
- **Toast cảnh báo realtime** góc trái dưới khi WS báo `alert.new` (viền gạch cho critical/warning, tự ẩn 7s, tối đa 3).
- **RBAC**: `admin`/`staff` điều khiển; `student` chỉ xem (badge "Chỉ xem", nút điều khiển bị disable).
- **Bảng dữ liệu** dùng chung `.data-table` (header sticky, hover hàng); **CSV** xuất được ở Cảnh báo / Lịch sử lệnh / Hồ sơ; **ConfirmDialog** cho mọi hành động gộp/xoá/reboot; trạng thái rỗng/đang tải/lỗi đều có.
- **Định dạng**: mọi thời gian hiển thị **giờ Việt Nam kèm năm** (`HH:mm:ss dd/MM/yyyy`); thời lượng `x phút y giây` / `x giờ`; dung lượng `KB/MB`; số theo vi-VN.
- **Responsive**: 390 / 768 / 1440px không tràn ngang (đã kiểm 9 module); bảng cuộn ngang trong khung.

### 8.2 Chín module

**A. Tổng quan Campus** (`/api/dashboard`)
- 6 thẻ KPI bấm được (đi tới module): **ESP32 Online** (x/y + MQTT đang kết nối/mất kết nối + progress), **Xe trong bãi** (sức chứa), **Lượt vào hồ hôm nay** (hồ nhỏ/lớn), **Lớp học A101** (trạng thái + môn • sĩ số), **Vườn thông minh** (độ ẩm đất % + nước • bơm • chế độ), **Cảnh báo chưa xác nhận** (critical/warning).
- Danh sách **Trạng thái 5 thiết bị ESP32** (tên, vị trí, RSSI, badge Trực tuyến/Ngoại tuyến) + **Cảnh báo gần đây** + **Truy cập nhanh** (5 nút module).
- Card Trợ lý AI trực tiếp đã gộp vào bong bóng nổi; banner WebSocket kết nối/chưa.

**B. Smart Parking** (`/api/parking/*`)
- Thẻ: Xe trong bãi /200, Vào–Ra hôm nay, Lượt từ chối, Doanh thu hôm nay; vòng **Occupancy %**; nút **Mở barie / Đóng barie / Từ chối**; công suất sử dụng; **Xe đang trong bãi** (empty state); **Lịch sử xe ra vào** (bảng); **Danh sách người dùng nhanh** (hồ sơ RFID).

**C. Smart Swimming Pool** (`/api/pool/*`)
- Thẻ chiều cao đo được + chọn **Hồ nhỏ/Hồ lớn** (ngưỡng 120/160 cm, đạt/không đạt); trạng thái thiết bị (Cửa hồ Đang mở/đóng, Có người, Vòi phun Đang phun/Tắt); nút **Mở cửa hồ / Đóng cửa hồ / Bật–Tắt vòi phun**; 4 thẻ đếm (Lượt vào, Được phép, Từ chối, Hồ nhỏ/lớn); bảng **Lịch sử vào hồ** (thời gian, họ tên, chiều cao, loại hồ, kết quả Được phép/Từ chối) & **Lịch sử tắm tráng** (có người, vòi phun, chế độ Tự động/Thủ công).

**D. Smart Garden** (`/api/garden/*`)
- **4 thẻ cảm biến**: Độ ẩm đất, Nhiệt độ, Độ ẩm không khí, Mực nước bồn (giá trị + đơn vị, nhãn "Chưa có dữ liệu từ node" khi trống).
- **LCD 16x2 mô phỏng** (trang x/4, 2 dòng như trên thiết bị, thời điểm cập nhật `HH:mm:ss`) + thẻ **IR LM393** (Có người/Không, hướng dẫn vẫy tay, telemetry `ir_detected`).
- **Biểu đồ 24h** (Độ ẩm đất + Nhiệt độ, trục giờ VN `HH:mm`, tooltip).
- **Điều khiển máy bơm • Vườn trường**: chế độ Auto/Manual, badge **Máy bơm BẬT/TẮT**, badge **Quạt BẬT/TẮT (Tự động/Thủ công)**, nút **Bật/Tắt máy bơm** (cho phép tắt cả khi Auto), nút **Bật/Tắt quạt** (gửi `cmd:fan` 60s), ô ngưỡng độ ẩm đất + Lưu.

**E. Smart Classroom** (`/api/classroom/*`)
- Khung **OLED mô phỏng** nền đen chữ kem (trạng thái, môn học, giảng viên, sĩ số, có người, báo cháy, cập nhật lúc) + badge node.
- 4 thẻ cảm biến: Phát hiện có người, Phát hiện cháy (đỏ gạch khi có cháy), Chất lượng không khí, Khoảng cách trước cửa (cm).
- Hàng badge trạng thái: Chế độ Auto/Manual, Đèn Bật/Tắt, Quạt Bật/Tắt, Cửa Mở/Đóng, Có người ở cửa; nút **Auto / Manual / Bật–Tắt đèn / Bật–Tắt quạt / Mở–Đóng cửa**; **Chuyển cảnh OLED** (Đang học, Giải lao, Phòng trống, Chờ lớp, Bảo trì); **Cập nhật nội dung bài học** (môn/giáo viên/sĩ số → nút Đẩy lên OLED); panel **Trợ lý giọng nói trên web** (nói lệnh, nghe kết quả, gõ tay, phản hồi tiếng nói; lệnh vừa nói; ghi chú kỹ thuật).

**F. Master & Thiết bị** (`/api/system/status`, `/api/nodes`, `/api/control/log`)
- 4 thẻ hạ tầng: **MQTT Broker** (đã che `o005••••••m:8883`, nút "Hiện thông tin kỹ thuật" để xem đầy đủ), **Database** (tên DB + host đã che user), **Uptime server** (`x phút y giây`), **Dashboard đang mở** (số phiên WS).
- **Bảng danh sách node (8)**: node, vai trò Việt hoá (Gateway/Mở rộng/Vườn/Bãi xe/Hồ bơi), vị trí, RSSI, Uptime, Free Heap, IP, trạng thái; node chưa từng kết nối có nhãn **"chưa kết nối"**; **bấm vào dòng → drawer chi tiết node** (firmware, IP, MAC, RSSI, uptime, heap, cập nhật lúc, 8 lệnh gần nhất của node, nút **Khởi động lại node** có xác nhận).
- **Bảng lịch sử lệnh điều khiển** (30 mục gần nhất): thời gian VN, node, tên lệnh Việt hoá, payload rút gọn (tooltip đầy đủ), nguồn (Giao diện/Giọng nói/Tưới tự động/Trợ lý AI), kết quả (Thành công/Đã gửi/Thất bại); nút **Xuất CSV**, **Xóa tất cả** (ConfirmDialog).

**G. Trung tâm Cảnh báo** (`/api/alerts`)
- 4 thẻ KPI: Tổng cảnh báo, Chưa xác nhận, Critical, Warning.
- Bộ lọc: mức độ, phân hệ (Parking/Pool/Garden/System), trạng thái; dòng "Hiển thị 100 / N cảnh báo khớp bộ lọc"; nút **Tải thêm 100** (tối đa 500); **Xuất CSV**; **Xác nhận tất cả** + **Xóa tất cả** (cả hai có ConfirmDialog).
- Mỗi cảnh báo: viền trái 3px theo mức độ, badge mức độ + trạng thái (có dot), thời gian VN, nội dung tiếng Việt có dấu, phân hệ • node, nút **Xác nhận**.

**H. Hồ sơ Sinh viên & Nhân sự** (`/api/users`)
- Nút **Xuất CSV**, **Thêm hồ sơ** (modal: mã, họ tên, khoa, RFID, biển số, ảnh khuôn mặt…); ô tìm kiếm; bảng hồ sơ: MSSV/Mã NV, họ tên, khoa/bộ môn, RFID, biển số, khuôn mặt (Có/Chưa có), trạng thái (Đang hoạt động/Đã khoá).

**I. Cấu hình Hệ thống** (`/api/settings`)
- 4 nhóm ngưỡng (10 ô số): Hồ bơi; Vườn–tưới tự động (đất tưới/dừng, thời gian bơm, nghỉ giữa 2 lần); Vườn–cảnh báo (nước thấp/cao, nhiệt độ cao); Bãi xe (ngưỡng sắp đầy); nút **Lưu cấu hình**, **Khôi phục mặc định** + ghi chú hiệu lực ngay.
- Cột **Tài khoản hiện tại**: họ tên, email, trạng thái, vai trò (Quản trị viên/Nhân viên/Sinh viên) + nút Đăng xuất.

**J. Trợ lý AI Campus (bong bóng nổi mọi trang)** — `POST /api/assistant/chat`
- Chat bong bóng (user đen–kem / bot trắng viền), ô nhập + nút **Nói** (Web Speech STT) + nút **Gửi**, nút bật/tắt **đọc phản hồi** (chọn giọng tiếng Việt, đọc sạch markdown; máy thiếu giọng vi → cảnh báo cài đặt thay vì đọc sai).
- Trả lời dựa trên dữ liệu thật (node, vườn, phòng, bãi xe, hồ bơi, cảnh báo), **giờ Việt Nam đúng**, có thể đề xuất **action điều khiển** (bật/tắt thiết bị, pump/gate/pool/garden…) nếu tài khoản có quyền; hiển thị kết quả từng action.
- Khi Gemini bận: tự trả lời tạm từ dữ liệu hệ thống + chip "Trả lời tạm — AI đang bận" (tooltip `fallback_reason`).

### 8.3 Dashboard tĩnh phụ (Render `/`)

Trang HTML một file do backend phục vụ (`dashboard/`): cùng palette kem–đen, font Nunito;
KPI strip, 5 khối Parking/Pool/Garden/Classroom/Nodes, bảng lịch sử, thẻ trạng thái; dùng
`/api/dashboard` + WS; phục vụ khi cần xem nhanh không qua Vercel.

---

## 9. Bản đồ tài liệu

| Tài liệu | Nội dung |
|---|---|
| `docs/TOAN_BO_HE_THONG.md` | **File này** — toàn bộ hệ thống, dịch vụ, quy trình, chức năng web |
| `docs/HUONG_DAN_CAI_DAT.md` · `HUONG_DAN_CHAY_THU.md` · `HUONG_DAN_DEPLOY_CLOUD.md` | Cài đặt, chạy thử local, deploy cloud từng bước |
| `docs/KIEN_TRUC_HE_THONG.md` · `KIEN_TRUC_KET_NOI.md` | Kiến trúc, luồng dữ liệu, master/ESP-NOW |
| `docs/MQTT_TOPICS.md` | Hợp đồng 19 topic + mục 11 ESP-NOW fallback |
| `docs/API.md` | REST API cho dashboard |
| `docs/KICH_BAN_DEMO_6_BOARD.md` | **Kịch bản demo 6 board** (online + offline ESP-NOW) |
| `docs/HUONG_DAN_VAN_HANH_GARDEN.md` · `KICH_BAN_DEMO_MASTER_GARDEN.md` · `KICH_BAN_DEMO_GARDEN.md` | Vận hành vườn & kịch bản demo theo thứ tự |
| `PROMPT_MASTER_ESPNOW_HYBRID.md` · `PROMPT_DEMO_THEO_TU_TU.md` · `PROMPT_UI_PRO_VERCEL.md` | Prompt từng bước (triển khai lai, demo, nâng cấp UI) |
| `docs/DANH_GIA_WEB_VERCEL.md` · `VIEC_SAU_KHI_PUSH.md` · `CHANGELOG.md` · `PROGRESS.md` | Đánh giá web, checklist sau push (A1–A6), nhật ký thay đổi, tiến độ |
| `firmware/*/README.md` + `WIRING.md` | Firmware & đấu dây từng board |

## 10. Giới hạn hiện tại & việc còn lại

- Node parking-01/02, pool-01 **đã có firmware tích hợp** (`firmware/parking_01|02`, `firmware/pool_01`) — cần nạp + đăng ký RFID thẻ thật trong web Hồ sơ; ghi chú quy ước chiều cao hồ = mực nước HC-SR04 × 10 (cấu hình `POOL_HEIGHT_SCALE`).
- **Dữ liệu cũ trong DB** còn một số tên/khoa người không dấu, môn học A101 = "ntn", node placeholder; có thể chuẩn hoá thêm.
- **Garden**: cần nạp firmware v1.2.1 + node online để web có `fan_state` (quạt) thật; WiFi hiện yếu (RSSI ~ -81…-94) nên hay rớt → đặt gần router hơn.
- **Bảo mật production**: đổi mật khẩu admin/EMQX, dán CA EMQX vào `MQTT_ROOT_CA` (thay `setInsecure()`), đặt `NEXT_PUBLIC_DEMO_MODE` không bật, xoay `AUTH_JWT_SECRET`, giới hạn IP allowlist TiDB.
- **Tính năng có thể thêm**: bộ lọc/sắp xếp cho bảng lệnh & users, thông báo trình duyệt (Web Notification), lịch sử biểu đồ nhiều cảm biến, xuất PDF báo cáo.
