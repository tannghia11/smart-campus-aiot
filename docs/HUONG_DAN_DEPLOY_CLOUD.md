# HUONG DAN DEPLOY CLOUD - Vercel + Railway/Render + TiDB Cloud + EMQX Cloud

Tai lieu nay mo ta cach chay Smart Campus AIoT khong phu thuoc may ca nhan:

- **Frontend**: Next.js tren Vercel.
- **Backend**: FastAPI dang container tren Railway hoac Render.
- **Database**: TiDB Cloud Serverless Free (MySQL protocol, port 4000, SSL).
- **MQTT**: EMQX Cloud Serverless Free (TLS port 8883).
- **Worker mo phong**: chay tren cloud neu chua co ESP32 that.

---

## 1. Cau truc deploy

```text
ESP32 / Simulator cloud
        | MQTT TLS :8883
        v
EMQX Cloud Serverless
        | subscribe campus/#
        v
Railway/Render Backend (Dockerfile)
   |            |            |
   | REST       | WS /ws     | publish campus/control/<node>
   v            v            v
TiDB Cloud    Vercel Web   EMQX Cloud -> ESP32
```

Luong du lieu giu nguyen nghiep vu:

1. Node gui telemetry len MQTT.
2. Backend subscribe, ghi MySQL va day event qua WebSocket.
3. Frontend fetch REST de lay trang thai cuoi cung.
4. Lenh dieu khien di nguoc lai: Web -> REST -> Backend -> MQTT -> Node -> ACK.

---

## 2. File deploy co san

| File | Muc dich |
|---|---|
| `Dockerfile` | Build va chay backend bang uvicorn, doc `PORT` tu Railway/Render |
| `.dockerignore` | Giam context build, loai `node_modules`, `.next`, `.env` |
| `.env.cloud.example` | Mau env cho Railway/Render + TiDB + EMQX Cloud |
| `railway.json` | Cau hinh Railway build Dockerfile + health check |
| `render.yaml` | Render Blueprint cho web service Docker + env secrets |
| `smart_campus/vercel.json` | Cau hinh Next.js cho Vercel |
| `smart_campus/.env.example` | Mau env frontend, ghi chu cloud |

Khong commit file `.env` that, `.env.local` that hoac secret that; `.gitignore`
da chan `.env`, `.env.*` va `.vercel/`, ngoai tru cac file `.env*.example`.

---

## 2.1 Deploy qua GitHub tren trinh duyet (khuyen dung)

Khong can cai `vercel`, `railway`, `render` hay `docker` tren may.

### Buoc A - Day code len GitHub

- Khoi tao/push toan bo thu muc `master_1` len mot repo GitHub.
- Chi push file mau: `.env.example`, `.env.cloud.example`, `smart_campus/.env.example`.
- Khong push `.env`, `.env.cloud`, `.env.local` hoac secret that.
- Root repo GitHub chinh la root `master_1` (co `Dockerfile`, `railway.json`, `render.yaml`).

### Buoc B - Backend tren Railway hoac Render

Railway:

1. Vao `railway.app` -> **New Project** -> **Deploy from GitHub repo**.
2. Chon repo GitHub vua push.
3. Railway tu doc `railway.json` va build `Dockerfile` o root repo.
4. Tab **Variables**: dien `DB_*`, `MQTT_*`, `AUTH_JWT_SECRET`, `CORS_ORIGINS`.
5. Tab **Settings > Networking**: tao Public Domain.
6. Copy domain dang `https://<service>.up.railway.app`.

Render:

1. Vao `render.com` -> **New** -> **Blueprint** -> chon cung repo GitHub.
2. Render tu doc `render.yaml` va tao service `smart-campus-backend`.
3. Dien cac bien `sync: false` (`DB_*`, `MQTT_*`, `AUTH_JWT_SECRET`).
4. Cap nhat `CORS_ORIGINS` sau khi co domain Vercel.
5. Copy domain dang `https://<service>.onrender.com`.

### Buoc C - Frontend tren Vercel

1. Vao `vercel.com` -> **Add New... > Project** -> chon cung repo GitHub.
2. **Root Directory**: `smart_campus`.
3. Framework: **Next.js**; Build Command: `npm run build`.
4. Environment Variables: `NEXT_PUBLIC_API_URL=https://<backend-domain>`.
5. Bam **Deploy**, doi `https://<your-app>.vercel.app`.
6. Quay lai Railway/Render, cap nhat `CORS_ORIGINS=https://<your-app>.vercel.app` roi redeploy backend.

### Buoc D - Seed 1 lan

Mo tab **Shell** cua service backend tren Railway/Render va chay:

```bash
python tools/init_db.py --seed-only
```

Chi chay mot lan.

---

## 3. Chuan bi TiDB Cloud Serverless Free

1. Dang nhap TiDB Cloud, tao Cluster chon **Serverless**.
2. Bat **Public access** va tao/ghi lai user + password.
3. Chon tab **Connect**, lay thong tin Standard connection:
   - Host: `gateway01.<region>.prod.aws.tidbcloud.com` hoac host do TiDB hien thi.
   - Port: `4000`
   - User, password tu TiDB Cloud.
4. Tao database `campus_iot`:

```sql
CREATE DATABASE campus_iot CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

5. Luu cac gia tri:

```text
DB_HOST, DB_PORT=4000, DB_USER, DB_PASSWORD, DB_NAME=campus_iot
```

Dat `DB_SSL=true`; code se truyen `ssl_mode=REQUIRED` cho SQLAlchemy va PyMySQL.

---

## 4. Chuan bi EMQX Cloud Serverless Free

HiveMQ Cloud Serverless da ngung nhan cluster moi va se bi xoa vao 31/12/2026,
nen dung EMQX Cloud Serverless. Free quota hien tai: 1.000.000 session
minutes/thang + 1 GB traffic/thang + 1.000.000 rule actions/thang.

1. Dang nhap EMQX Cloud Console.
2. Neu chua co project: **+ New Project** → dat ten → **Confirm**.
3. Vao project → **+ New Deployment** → chon **Serverless** → chon region.
4. Dat ten deployment, giu Spend Limit = 0 de khong bi tinh tien, tick usage
   terms → **Deploy**. Doi trang thai **Running**.
5. Mo deployment → tab **Overview**: copy **Address** va port `8883` (mqtts).
6. Vao **Access Control → Authentication** → **Add** username/password. Tao 1
   user cho backend va co the them user rieng cho ESP32.
7. ACL (neu co): backend duoc pub/sub `campus/#`; ESP32 chi pub topic cua node
   va sub `campus/control/<node_id>`.

Env tuong ung:

```env
MQTT_HOST=your-emqx-address
MQTT_PORT=8883
MQTT_TLS=true
MQTT_USERNAME=your-emqx-user
MQTT_PASSWORD=your-emqx-password
```

Code tu dong goi `client.tls_set()` khi `MQTT_PORT=8883` hoac `MQTT_TLS=true`.
EMQX Serverless bat buoc TLS va SNI; paho tu dong gui SNI theo `MQTT_HOST`.
Neu deployment bi stop do khong co client 30 ngay, vao console bam start lai.

---

## 5. Env backend

Copy `.env.cloud.example` va dien vao dashboard cua provider. Cac bien bat buoc:

```env
APP_HOST=0.0.0.0
APP_PORT=8000
CORS_ORIGINS=https://your-app.vercel.app
WS_REQUIRE_AUTH=true

DB_HOST=your-tidb-host
DB_PORT=4000
DB_USER=your-tidb-user
DB_PASSWORD=your-db-password
DB_NAME=campus_iot
DB_SSL=true

MQTT_HOST=your-emqx-cluster-url
MQTT_PORT=8883
MQTT_TLS=true
MQTT_USERNAME=your-emqx-user
MQTT_PASSWORD=your-emqx-password

AUTH_JWT_SECRET=replace-with-long-random-secret
```

Ghi chu:

- `CORS_ORIGINS` co the nhieu domain, cach dau phay.
- `WS_REQUIRE_AUTH=true` bat buoc JWT cho `/ws`.
- `AUTH_JWT_SECRET` phai la secret ngau nhien, khong dung gia tri mac dinh.
- Railway/Render tu set `PORT`; Dockerfile da doc bien nay.

---

## 6. Deploy backend

### 6.1 Test local bang Docker (tuy chon, khong bat buoc de deploy web)

```bash
docker build -t smart-campus-backend .
docker run --env-file .env.cloud -p 8000:8000 smart-campus-backend
```

Kiem tra:

```bash
curl http://127.0.0.1:8000/api/health
```

### 6.2 Railway

- Tao Project moi va Deploy from GitHub repo.
- Railway se doc `railway.json`, build bang `Dockerfile` o root repo.
- Settings > Variables: dien env tu muc 5. `PORT` khong can khai bao.
- Settings > Networking: tao public domain, vi du `https://smart-campus.up.railway.app`.
- Health check duoc cau hinh san tai `/api/health`.

### 6.3 Render

- Tao Blueprint tu `render.yaml` hoac tao Web Service thu cong.
- Runtime: **Docker**, Root Directory: root repo.
- Render se hoi cac bien `sync: false` (DB/MQTT/JWT secrets).
- Cap nhat `CORS_ORIGINS` thanh domain Render hoac domain Vercel.
- Domain Render: `https://smart-campus-backend.onrender.com`.
- Health check: `/api/health`.

### 6.4 Lay backend domain

Sau khi deploy, luu lai domain that:

```text
Railway: https://<service>.up.railway.app
Render:  https://<service>.onrender.com
```

Domain nay se la gia tri `NEXT_PUBLIC_API_URL` ben Vercel.

---

## 7. Seed du lieu 1 lan

Tu may local, coppy file mau va dien thong tin TiDB Cloud. File `.env.cloud`
da duoc `.gitignore` chan, khong push len GitHub:

```bash
copy .env.cloud.example .env.cloud
# Dien DB_HOST, DB_PORT=4000, DB_USER, DB_PASSWORD, DB_NAME=campus_iot, DB_SSL=true
python tools/init_db.py --env-file .env.cloud
```

Lenh tren tao database, nap schema va seed ma khong ghi de `.env` local. Co the
dung `--schema` hoac `--seed-only` neu can chay lai tung buoc. Script bao loi ro
rang neu co cau lenh SQL that bai (thieu quyen, constraint, ...).

Neu khong co may local, mo tab **Shell** cua backend tren web Railway/Render va chay:

```bash
python tools/init_db.py --seed-only
```

Khong bat buoc phai cai CLI. Neu van muon dung CLI/Docker local:

```bash
railway run python tools/init_db.py --seed-only
docker exec <container> python tools/init_db.py --seed-only
```

Chi chay mot lan, vi seed.sql co mot so bang log khong dung `ON DUPLICATE KEY`.

Tai khoan mac dinh sau seed:

```text
admin@campus.edu.vn / admin123
```

Doi password sau khi deploy that.

---

## 8. Worker mo phong ESP32

Neu chua co ESP32 that, trien khai them mot service/worker cung env backend nhung chay lenh:

```bash
python tools/simulate_nodes.py --speed 2
```

Voi Docker:

```bash
docker run --env-file .env.cloud smart-campus-backend \
  python tools/simulate_nodes.py --speed 2
```

Tren Railway/Render, tao them mot Worker/Background service khong public domain,
dung chung env voi backend nhung override Start Command thanh:

```bash
python tools/simulate_nodes.py --speed 2
```

Neu co ESP32 that, tat worker va cap nhat firmware:

- `firmware/classroom_a101/config.h`: `MQTT_HOST`, `MQTT_PORT`, WiFi, TLS/CA.
- Node phai co internet de toi cloud broker.

---

## 9. Deploy frontend len Vercel

Trong Vercel:

- Import repo.
- Framework: **Next.js**.
- Root Directory: `smart_campus`.
- Build Command: `npm run build`.
- Environment Variables:

```env
# Railway
NEXT_PUBLIC_API_URL=https://<service>.up.railway.app

# Hoac Render
NEXT_PUBLIC_API_URL=https://<service>.onrender.com
```

Khong truyen duong dan `/ws`; frontend tu tao:

```text
wss://<backend-domain>/ws?token=<JWT>
```

Sau khi doi `NEXT_PUBLIC_API_URL`, phai **Redeploy** vi bien `NEXT_PUBLIC_*` duoc nhung luc build.

Cap nhat lai backend:

```env
CORS_ORIGINS=https://<your-app>.vercel.app
```

roi restart backend.

---

## 10. Kiem tra sau deploy

```bash
curl https://<backend-domain>/api/health
curl https://<backend-domain>/api/system/status
```

Ky vong:

```json
{"status":"ok","database":true,"mqtt":true}
```

```json
{"mqtt":{"connected":true,"broker":"..."}}
```

Tren web Vercel:

1. Dang nhap `admin@campus.edu.vn`.
2. Dashboard hien **WebSocket da ket noi**.
3. Network tab thay `wss://<backend-domain>/ws?token=...`.
4. Vao **Master & Thiet bi**, thao tac dieu khien.
5. Goi API dieu khien cong 2:

```bash
curl -X POST https://<backend-domain>/api/parking/control \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"gate":"open","node_id":"parking-02"}'
```

---

## 11. Xu ly loi

| Loi | Nguyen nhan | Cach sua |
|---|---|---|
| CORS blocked | `CORS_ORIGINS` chua co domain Vercel | Cap nhat env backend, restart |
| WebSocket 403 | Token het han hoac `WS_REQUIRE_AUTH` bat ma khong co token | Dang nhap lai, kiem tra URL co `?token=` |
| EMQX disconnected | Sai Address, port, credentials, SNI hoac ACL | Dung port `8883`, `MQTT_TLS=true`, kiem tra user/password va trang thai Running |
| TiDB SSL fail | `DB_SSL=false` hoac Public access chua bat | Dat `DB_SSL=true`, bat Public access, restart |
| Web goi `127.0.0.1:8000` | Vercel chua co `NEXT_PUBLIC_API_URL` hoac chua rebuild | Set env, redeploy |
| Render sleep | Free plan tu ngu sau khong hoat dong | Do request nguoc lai hoac nang plan |
| Node offline | Worker/ESP32 khong publish heartbeat | Kiem tra worker, MQTT, `NODE_OFFLINE_SECONDS` |
