# REST API - Smart Campus AIoT Master

| | |
|---|---|
| **Base URL** | `http://127.0.0.1:8000` |
| **Tai lieu tu dong** | `http://127.0.0.1:8000/docs` (Swagger) · `/redoc` (ReDoc) |
| **Dinh dang** | JSON, UTF-8 |
| **Chuan** | CORS `*`, JWT (bcrypt) cho thao tac quan tri |
| **Endpoint** | 35 duong REST (39 thao tac) + 1 WebSocket |

Khi truy cap tu may khac trong LAN, thay `127.0.0.1` bang IP cua may host
(vi du `http://192.168.1.14:8000`). Cau hinh frontend tuong ung bang
`npm run set:lan` trong `smart_campus/`.

Loi tra ve chuan cua FastAPI:

```json
{"detail": "Khong tim thay canh bao"}
```

---

## Muc luc

- [1. Auth](#1-auth) — `/api/auth/login|register|me` (JWT + bcrypt)
- [2. Users & Settings](#2-users--settings) — `/api/users`, `/api/settings`
- [3. System](#3-system) — `/api/system/status`, `/api/health`
- [4. Alerts](#4-alerts) — `/api/alerts`
- [5. Nodes & Control](#5-nodes--control) — `/api/nodes`
- [6. Smart Parking](#6-smart-parking) — `/api/parking/*`
- [7. Smart Swimming Pool](#7-smart-swimming-pool) — `/api/pool/*`
- [8. Smart Garden](#8-smart-garden) — `/api/garden/*`
- [9. Smart Classroom (mo rong)](#9-smart-classroom-mo-rong) — `/api/classroom/*`
- [10. WebSocket](#10-websocket-ws)

---

## 1. Auth

Xac thuc dung **JWT** (ky bang `AUTH_JWT_SECRET`) va mat khau duoc bang
**bcrypt** trong bang `auth_accounts`. Tai khoan admin mac dinh:
`admin@campus.edu.vn` / `admin123`.

### `POST /api/auth/login`

```bash
curl -X POST http://127.0.0.1:8000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"admin@campus.edu.vn\",\"password\":\"admin123\"}"
```

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer",
  "user": {"id": 1, "email": "admin@campus.edu.vn", "role": "admin", "status": "active"}
}
```

`401` neu email/mat khau sai, `403` neu tai khoan bi khoa.

### `POST /api/auth/register`

Dang ky tai khoan moi (mac dinh `role=student`, `status=active`). Tra `201`,
`409` neu email da ton tai.

```bash
curl -X POST http://127.0.0.1:8000/api/auth/register ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"sv@campus.edu.vn\",\"password\":\"matkhau\",\"full_name\":\"Nguyen Van A\"}"
```

### `GET /api/auth/me`

Tra thong tin tai khoan tu JWT.

```bash
curl http://127.0.0.1:8000/api/auth/me ^
  -H "Authorization: Bearer <access_token>"
```

### Cach dung JWT

Gui header `Authorization: Bearer <access_token>` cho cac route quan tri nhu
`POST /api/pool/control`, `POST /api/users`, `PUT /api/settings`,
`POST /api/alerts/{id}/ack` va `POST /api/nodes/{id}/command`. Cac route doc
(`GET /api/pool/summary`, `/api/pool/logs`, ...) van mo cho Dashboard.

---

## 2. Users & Settings

### `GET /api/users` / `POST /api/users`

Danh sach nguoi dung (bang `users`, co `department`, `face_image`, `rfid_uid`,
`plate_number`, `finger_id`) va them nguoi moi (can JWT).

```bash
curl http://127.0.0.1:8000/api/users
curl -X POST http://127.0.0.1:8000/api/users ^
  -H "Authorization: Bearer <access_token>" -H "Content-Type: application/json" ^
  -d "{\"user_code\":\"SV2001099\",\"full_name\":\"Le Van B\",\"user_type\":\"student\"}"
```

### `GET /api/settings` / `PUT /api/settings`

Doc/ghi cau hinh he thong trong bang `system_settings`
(vd `pool_gate_status`, `pool_sprayer_state`, `pool_person_detected`).
`PUT` can JWT.

```bash
curl http://127.0.0.1:8000/api/settings
curl -X PUT http://127.0.0.1:8000/api/settings ^
  -H "Authorization: Bearer <access_token>" -H "Content-Type: application/json" ^
  -d "{\"setting_key\":\"pool_gate_status\",\"setting_value\":\"closed\"}"
```

---

## 3. System

### `GET /api/system/status`

Trang thai tong hop cua Master. Dashboard goi endpoint nay moi 6 giay.

```bash
curl http://127.0.0.1:8000/api/system/status
```

```json
{
  "app": "Smart Campus AIoT Master",
  "mqtt": {
    "connected": true,
    "broker": "127.0.0.1:1883",
    "client_id": "smart-campus-master",
    "qos": 1,
    "published": 42,
    "received": 318,
    "errors": 0,
    "reconnects": 0,
    "last_error": null
  },
  "database": {"host": "127.0.0.1", "name": "campus_iot", "user": "campus"},
  "uptime_seconds": 3820,
  "started_at": "2026-09-26T10:32:07",
  "counts": {
    "users": 12,
    "parking_logs": 0,
    "swimming_pool_logs": 30,
    "shower_system_logs": 20,
    "garden_logs": 200,
    "classrooms": 1,
    "alerts": 1
  },
  "nodes_online": 0,
  "nodes_total": 7,
  "dashboards_connected": 1,
  "server_time": "2026-09-26T11:35:47"
}
```

### `GET /api/health`

Kiem tra nhanh (dung cho monitoring). Khong can database con.

```bash
curl http://127.0.0.1:8000/api/health
```

```json
{
  "status": "ok",
  "database": true,
  "mqtt": true,
  "time": "2026-09-26T11:35:47"
}
```

`status` = `ok` (ca hai) hoac `degraded` (mat 1 trong hai).

---

## 4. Alerts

### `GET /api/alerts`

| Query | Kieu | Mac dinh | Mo ta |
|---|---|---|---|
| `level` | string | — | `info` / `warning` / `critical` |
| `subsystem` | string | — | `parking` / `pool` / `garden` / `classroom` / `system` |
| `acknowledged` | bool | — | Loc da xu ly |
| `limit` | int 1-500 | `50` | So dong toi da |
| `offset` | int >= 0 | `0` | Bo qua N dong dau |

```bash
curl "http://127.0.0.1:8000/api/alerts?level=critical&limit=10"
```

```json
{
  "counts": {"total": 14, "unacknowledged": 9, "critical": 3, "warning": 4},
  "items": [
    {
      "id": 14,
      "node_id": "garden-01",
      "subsystem": "garden",
      "level": "critical",
      "code": "GARDEN_LOW_WATER",
      "message": "Vuon truong: muc nuoc 18% - can bo sung nuoc",
      "payload": {"node_id": "garden-01", "water_level": 18.0},
      "acknowledged": false,
      "acknowledged_at": null,
      "created_at": "2026-09-26T11:20:03"
    }
  ]
}
```

> `counts` luon tra tong hop **toan bo** bang, khong phu thuoc filter.

### `POST /api/alerts/{alert_id}/ack`

Xac nhan 1 canh bao.

```bash
curl -X POST http://127.0.0.1:8000/api/alerts/14/ack
```

```json
{"id": 14, "acknowledged": true}
```

`404` neu id khong ton tai.

### `POST /api/alerts/ack-all`

Xac nhan tat ca canh bao chua xu ly.

```bash
curl -X POST http://127.0.0.1:8000/api/alerts/ack-all
```

```json
{"acknowledged": 9}
```

### `DELETE /api/alerts/{alert_id}`

Xoa vinh vien 1 canh bao.

```bash
curl -X DELETE http://127.0.0.1:8000/api/alerts/14
```

```json
{"id": 14, "deleted": true}
```

---

## 5. Nodes & Control

### `GET /api/nodes`

Danh sach thiet bi da dang ky + trang thai online/offline.

```bash
curl http://127.0.0.1:8000/api/nodes
```

```json
{
  "items": [
    {
      "node_id": "parking-01",
      "name": "Smart Parking Node",
      "role": "parking",
      "location": "Cong nam xe",
      "firmware": "1.0.0-sim",
      "ip_address": "192.168.1.11",
      "mac_address": "AA:BB:CC:00:00:11",
      "rssi": -55,
      "status": "online",
      "uptime_seconds": 86400,
      "free_heap": 180000,
      "last_seen": "2026-09-26T11:35:40"
    }
  ]
}
```

| `role` | Y nghia |
|---|---|
| `master` | Chinh Master (gateway) |
| `parking` / `pool` / `garden` | 3 phan he chinh |
| `expansion` | Node mo rong (gom classroom) |

### `POST /api/nodes/{node_id}/command`

Gui lenh xuong node. Tu ghi vao `control_commands`.

**Body:**

| Truong | Kieu | Bat buoc | Y nghia |
|---|---|---|---|
| `cmd` | string | co | `pump`, `config`, `reboot`... |
| `reason` | string | khong | Ly do (hien thi tren Dashboard) |
| `params` | object | khong | Them tham so lenh |

```bash
curl -X POST http://127.0.0.1:8000/api/nodes/garden-01/command ^
  -H "Content-Type: application/json" ^
  -d "{\"cmd\":\"pump\",\"reason\":\"Kiem thu\",\"params\":{\"state\":\"on\",\"duration\":30}}"
```

```json
{
  "node_id": "garden-01",
  "topic": "campus/control/garden-01",
  "delivered": true
}
```

> `delivered: false` = MQTT chua ket noi. Master van ghi log `result=failed`
> de biet lai.

### `GET /api/control/log`

Nhat ky lenh Master gui xuong node.

| Query | Mac dinh | Gioi han |
|---|---|---|
| `limit` | 50 | 1-300 |

```bash
curl "http://127.0.0.1:8000/api/control/log?limit=5"
```

```json
{
  "items": [
    {
      "id": 92,
      "node_id": "garden-01",
      "command": "pump",
      "payload": {"node_id": "garden-01", "cmd": "pump", "state": "on", "duration": 60},
      "source": "auto-irrigation",
      "result": "sent",
      "issued_at": "2026-09-26T11:22:10"
    }
  ]
}
```

| `source` | Nghia |
|---|---|
| `dashboard` | Nguoi dieu khien tren giao dien |
| `voice_assistant` | PC voice client (`tools/voice_assistant.py`) |
| `auto-irrigation` | Master tu quyet dinh tuoi tu dong |
| `api` | API/AI cap nhat noi dung OLED |
| `mqtt` | Node gui du lieu len Master |
| `master` | Logic khac cua Master |

---

## 6. Smart Parking

### `GET /api/parking/summary`

```bash
curl http://127.0.0.1:8000/api/parking/summary
```

```json
{
  "inside_now": 3,
  "capacity": 200,
  "occupancy_pct": 1.5,
  "entries_today": 12,
  "exits_today": 9,
  "denied_today": 2,
  "revenue_today": 15000.0,
  "by_user_type": {"student": 2, "teacher": 1}
}
```

### `GET /api/parking/logs`

| Query | Mac dinh | Mo ta |
|---|---|---|
| `limit` | 50 | 1-500 |
| `offset` | 0 | >= 0 |
| `event` | — | `entry` / `exit` |
| `auth_result` | — | `granted` / `denied` |
| `q` | — | Tim theo bien so hoac RFID |

```bash
curl "http://127.0.0.1:8000/api/parking/logs?event=entry&limit=5"
```

```json
{
  "total": 12,
  "limit": 5,
  "offset": 0,
  "items": [
    {
      "id": 45,
      "node_id": "parking-01",
      "event": "exit",
      "event_time": "2026-09-26T11:42:00",
      "rfid_uid": "A1B2C3D4",
      "plate_number": "51A-12345",
      "full_name": "Nguyen Van An",
      "user_type": "student",
      "barrier_status": "open",
      "auth_result": "granted",
      "match_type": "rfid_and_plate",
      "entry_time": "2026-09-26T08:15:00",
      "exit_time": "2026-09-26T11:42:00",
      "duration_minutes": 207,
      "fee": 17250.0,
      "image_path": "/img/51A-12345.jpg",
      "note": null
    }
  ]
}
```

> `total` la **tong so dong sau filter** — dung phan trang phia client.

### `GET /api/parking/occupied`

Danh sach xe **dang trong bai** (co `entry`, chua co `exit`).

```bash
curl http://127.0.0.1:8000/api/parking/occupied
```

```json
{
  "total": 3,
  "items": []
}
```

> Moi phan tu trong `items` cung cau truc voi `GET /api/parking/logs`.

### `GET /api/parking/users`

| Query | Mac dinh | Mo ta |
|---|---|---|
| `q` | — | Tim theo ten, ma, RFID |
| `user_type` | — | `student` / `teacher` / `staff` / `visitor` |
| `limit` | 100 | 1-500 |

```bash
curl http://127.0.0.1:8000/api/parking/users?user_type=student
```

```json
{
  "items": [
    {
      "id": 1,
      "user_code": "SV2001001",
      "full_name": "Nguyen Van An",
      "user_type": "student",
      "rfid_uid": "A1B2C3D4",
      "plate_number": "51A-12345",
      "balance": 250000.0,
      "status": "active"
    }
  ]
}
```

---

## 7. Smart Swimming Pool

Phan he ho boi su dung node `pool-01`, cac topic `campus/pool/*` va bang
`swimming_pool_logs` / `shower_system_logs`. Nguong chieu cao: **ho nho >=
120cm**, **ho lon >= 160cm**. Khong dat -> `denied_height` + canh bao
`POOL_DENIED_HEIGHT`. Voi phun tu bat khi co nguoi, tu tat khi khong con
nguoi (`person_detected`).

### `GET /api/pool/summary`

Trang thai moi nhat + so lieu trong ngay. Dashboard goi dinh ky.

```bash
curl http://127.0.0.1:8000/api/pool/summary
```

```json
{
  "node_id": "pool-01",
  "gate_status": "closed",
  "sprayer_state": "off",
  "person_detected": false,
  "last_height_cm": 165.5,
  "last_pool_type": "large",
  "entries_today": 24,
  "granted_today": 19,
  "denied_today": 5,
  "small_today": 11,
  "large_today": 13
}
```

| Truong | Y nghia |
|---|---|
| `gate_status` | `open` / `closed` (cua ho boi) |
| `sprayer_state` | `on` / `off` (voi phun) |
| `person_detected` | Co nguoi truoc cong/voi phun khong |
| `denied_today` | So luot bi tu choi do chieu cao (`denied_height`) |

### `GET /api/pool/logs`

| Query | Mac dinh | Mo ta |
|---|---|---|
| `limit` | 50 | 1-500 |

```bash
curl "http://127.0.0.1:8000/api/pool/logs?limit=5"
```

```json
{
  "total": 30,
  "limit": 5,
  "entries": [
    {
      "id": 30,
      "node_id": "pool-01",
      "user_id": 1,
      "full_name": "Nguyen Van An",
      "department": "Cong nghe thong tin",
      "height_cm": 165.5,
      "pool_type": "large",
      "min_required_cm": 160.0,
      "access_result": "granted",
      "gate_status": "open",
      "note": null,
      "recorded_at": "2026-09-26T11:30:05"
    }
  ],
  "showers": [
    {
      "id": 20,
      "node_id": "pool-01",
      "person_detected": true,
      "sprayer_state": "on",
      "trigger_mode": "auto",
      "recorded_at": "2026-09-26T11:30:07"
    }
  ]
}
```

> `total` la tong so dong `swimming_pool_logs` (khong phu thuoc `limit`).
> `entries` va `showers` deu sap **moi nhat truoc**. `trigger_mode` la
> `auto` (co nguoi -> bat, het nguoi -> tat) hoac `manual`.

### `POST /api/pool/control` — Dieu khien cua/voi phun

**Yeu cau JWT** (admin/staff). Gui lenh qua `campus/control/pool-01` va ghi
`control_commands`.

**Body:**

| Truong | Kieu | Bat buoc | Gia tri |
|---|---|---|---|
| `gate` | string | khong | `open` / `closed` |
| `sprayer` | string | khong | `on` / `off` |

```bash
curl -X POST http://127.0.0.1:8000/api/pool/control ^
  -H "Authorization: Bearer <access_token>" ^
  -H "Content-Type: application/json" ^
  -d "{\"gate\":\"open\",\"sprayer\":\"on\"}"
```

```json
{
  "node_id": "pool-01",
  "delivered": true,
  "gate_status": "open",
  "sprayer_state": "on"
}
```

`422` neu thieu ca `gate` lan `sprayer`; `delivered: false` = MQTT chua ket noi.
Che do `manual` se khong bi rule tu dong ghi de cho den khi chuyen lai `auto`.

---

## 8. Smart Garden

### `GET /api/garden/summary`

```bash
curl http://127.0.0.1:8000/api/garden/summary
```

```json
{
  "zones": [
    {
      "node_id": "garden-01",
      "zone_name": "Vuon truong",
      "mode": "auto",
      "pump_state": "off",
      "soil_threshold": 30.0,
      "last_watered_at": "2026-09-26T11:22:10",
      "latest": {
        "id": 312,
        "node_id": "garden-01",
        "soil_moisture": 41.2,
        "temperature": 29.3,
        "humidity": 71.0,
        "light_intensity": 17420.0,
        "water_level": 87.4,
        "pump_state": "off",
        "pump_mode": "auto",
        "recorded_at": "2026-09-26T11:35:00"
      }
    }
  ],
  "thresholds": {
    "soil_min": 30.0,
    "soil_max": 60.0,
    "water_low": 25.0,
    "water_high": 85.0,
    "temp_high": 38.0,
    "pump_max_seconds": 60
  }
}
```

> `latest` co the `null` neu zone chua tung gui du lieu.

### `GET /api/garden/history`

| Query | Mac dinh | Gioi han | Mo ta |
|---|---|---|---|
| `node_id` | — | — | Loc 1 zone (bo trong = tat ca) |
| `hours` | 24 | 1-720 | Cua so thoi gian |
| `limit` | 300 | 1-2000 | So dong toi da |

```bash
curl "http://127.0.0.1:8000/api/garden/history?node_id=garden-01&hours=6"
```

```json
{
  "node_id": "garden-01",
  "hours": 6,
  "count": 2,
  "items": [
    {"id": 1, "soil_moisture": 40.1, "temperature": 29.0, "humidity": 70.0,
     "light_intensity": 15000.0, "water_level": 88.0, "pump_state": "off",
     "pump_mode": "auto", "recorded_at": "2026-09-26T05:35:00"}
  ]
}
```

> `items` **tang dan** thoi gian (de ve bieu do). `count` la so dong **tra ve**,
> co the it hon `limit` neu du lieu trong cua so thoi gian it.

### `GET /api/garden/logs`

| Query | Mac dinh | Mo ta |
|---|---|---|
| `limit` | 100 | 1-500 |
| `node_id` | — | Loc 1 zone |

```bash
curl "http://127.0.0.1:8000/api/garden/logs?limit=20"
```

`items` **giam dan** thoi gian (moi nhat truoc).

### `POST /api/garden/control` — Dieu khien tuoi

**Body:**

| Truong | Kieu | Y nghia |
|---|---|---|
| `node_id` | string | Zone can dieu khien (bat buoc) |
| `auto_mode` | bool | `true` = auto, `false` = manual |
| `pump` | `on`/`off`/`toggle` | Dieu khien bom |
| `pump_duration` | int 1-600 | Han muc giay |
| `soil_threshold` | float 0-100 | Nguong bat bom tuoi |

```bash
# Bat bom 30 giay
curl -X POST http://127.0.0.1:8000/api/garden/control ^
  -H "Content-Type: application/json" ^
  -d "{\"node_id\":\"garden-01\",\"pump\":\"on\",\"pump_duration\":30}"

# Chuyen sang che do manual + doi nguong
curl -X POST http://127.0.0.1:8000/api/garden/control ^
  -H "Content-Type: application/json" ^
  -d "{\"node_id\":\"garden-01\",\"auto_mode\":false,\"soil_threshold\":35}"
```

```json
{
  "node_id": "garden-01",
  "mode": "manual",
  "pump_state": "on",
  "soil_threshold": 35.0,
  "commands_sent": 1,
  "delivered": true
}
```

| Truong | Y nghia |
|---|---|
| `commands_sent` | So lenh MQTT da phat |
| `delivered` | `true` neu **tat ca** lenh gui thanh cong |

**Luu y:** dung `pump` se tu chuyen zone sang `manual` (tru khi truyen
`auto_mode: true` cung luc) — dung thuoc tinh nay de bao dam Master khong
tu dong bat bom ngoai y muon.

### `GET /api/garden/nodes`

Danh sach cau hinh tuoi cua tung zone (ngan hon `/summary`).

```bash
curl http://127.0.0.1:8000/api/garden/nodes
```

```json
{
  "items": [
    {
      "node_id": "garden-01",
      "zone_name": "Vuon truong",
      "mode": "auto",
      "pump_state": "off",
      "soil_threshold": 30.0,
      "last_watered_at": "2026-09-26T11:22:10"
    }
  ]
}
```

---

## 9. Smart Classroom (mo rong)

### `GET /api/classroom`

Danh sach phong hoc da co trang thai.

```bash
curl http://127.0.0.1:8000/api/classroom
```

```json
{
  "items": [
    {
      "room_id": "A101",
      "node_id": "classroom_a101",
      "room": "A101",
      "room_name": "Phong A101",
      "status": "IN_CLASS",
      "subject": "IoT Campus",
      "teacher": "TS. Nguyen Van A",
      "students": "35/40",
      "temp": 28.5,
      "humidity": 65.0,
      "light_state": "off",
      "fan_state": "off",
      "device_mode": "auto",
      "air_quality": 42.0,
      "node_status": "online",
      "last_seen": "2026-09-26T11:35:40",
      "updated_at": "2026-09-26T11:35:38"
    }
  ]
}
```

| Truong | Y nghia |
|---|---|
| `light_state` / `fan_state` | Trang thai relay `on` / `off` |
| `device_mode` | `auto` / `manual` |
| `air_quality` | Chi so khong khi tuong doi 0-100 (MQ135, **khong phai ppm**) |

### `GET /api/classroom/{room_id}`

Trang thai hien tai cua 1 phong. Neu chua co, Master tao ban ghi mac dinh
`status = WAITING`.

```bash
curl http://127.0.0.1:8000/api/classroom/A101
```

### `POST /api/classroom/{room_id}/control`

Dashboard cap nhat trang thai phong. Master luu DB, publish retained len
`campus/classroom/<room>/display` va push WebSocket `classroom.update`.

**Body** (tat ca tuy chon):

| Truong | Kieu | Rang buoc |
|---|---|---|
| `status` | string | <= 20 ky tu, vd `IN_CLASS`, `BREAK`, `EMPTY`, `MAINTENANCE` |
| `subject` | string | <= 80 ky tu |
| `teacher` | string | <= 80 ky tu |
| `students` | string | <= 20 ky tu, vd `35/40` |
| `temp` | float | -20 .. 80 |
| `humidity` | float | 0 .. 100 |
| `room_name` | string | <= 80 ky tu |

```bash
curl -X POST http://127.0.0.1:8000/api/classroom/A101/control ^
  -H "Content-Type: application/json" ^
  -d "{\"status\":\"IN_CLASS\",\"subject\":\"IoT Campus\",\"teacher\":\"TS. A\",\"students\":\"35/40\",\"temp\":28.5}"
```

```json
{
  "room_id": "A101",
  "node_id": "classroom_a101",
  "room": "A101",
  "status": "IN_CLASS",
  "subject": "IoT Campus",
  "teacher": "TS. A",
  "students": "35/40",
  "temp": 28.5,
  "humidity": null,
  "node_status": "online",
  "updated_at": "2026-09-26T11:35:38",
  "topic": "campus/classroom/a101/display",
  "delivered": true
}
```

### `POST /api/classroom/{room_id}/display`

Cung body va hanh vi nhu `/control`, danh cho API/AI ben ngoai.
`source` trong `control_commands` la `api`.

```bash
curl -X POST http://127.0.0.1:8000/api/classroom/A101/display ^
  -H "Content-Type: application/json" ^
  -d "{\"status\":\"BREAK\",\"subject\":\"Giai lao\",\"students\":\"0/40\"}"
```

### `POST /api/classroom/{room_id}/device` — Dieu khien thiet bi

Gui lenh bat/tat den, quat hoac doi che do xuong node qua
`campus/control/<node_id>`. Node tra ACK o `campus/classroom/<room>/ack`.

**Body** (dung 1 trong 2 kieu):

| Truong | Kieu | Rang buoc |
|---|---|---|
| `device` | string | `light` / `fan` |
| `state` | string | `on` / `off` |
| `mode` | string | `auto` / `manual` |

```bash
# Bat den
curl -X POST http://127.0.0.1:8000/api/classroom/A101/device ^
  -H "Content-Type: application/json" ^
  -d "{\"device\":\"light\",\"state\":\"on\"}"

# Doi che do tu dong
curl -X POST http://127.0.0.1:8000/api/classroom/A101/device ^
  -H "Content-Type: application/json" ^
  -d "{\"mode\":\"auto\"}"
```

```json
{
  "room_id": "A101",
  "node_id": "classroom_a101",
  "topic": "campus/control/classroom_a101",
  "command": {"cmd": "light", "state": "on"},
  "delivered": true
}
```

`404` neu phong chua co node. `delivered: false` = MQTT chua ket noi.

### `GET /api/classroom/{room_id}/access` — Lich su quet van tay

| Query | Mac dinh | Gioi han |
|---|---|---|
| `limit` | 20 | 1-200 |

```bash
curl "http://127.0.0.1:8000/api/classroom/A101/access?limit=10"
```

```json
{
  "room_id": "A101",
  "count": 2,
  "items": [
    {
      "id": 6,
      "room_id": "A101",
      "node_id": "classroom_a101",
      "finger_id": 6,
      "user_id": 6,
      "user_code": "GV1002001",
      "full_name": "Tran Thi Binh",
      "user_type": "teacher",
      "result": "granted",
      "confidence": 180,
      "created_at": "2026-09-26T11:05:38"
    }
  ]
}
```

`items` sap xep **moi nhat truoc**. `user_id`/`full_name` = `null` neu
`finger_id` khong khop `users.finger_id`.

---

## 10. WebSocket `/ws`

Kenh realtime cho Frontend/Dashboard. Thu muc WebSocket khong phai REST.

```javascript
const ws = new WebSocket(`ws://${location.host}/ws`);
ws.onmessage = (e) => {
  const { type, ts, data } = JSON.parse(e.data);
  console.log(type, data);
};
```

### Frame chuan

```json
{"type": "parking.entry", "ts": "2026-09-26T11:35:12", "data": { }}
```

| Truong | Kieu | Y nghia |
|---|---|---|
| `type` | string | Loai su kien (bang duoi) |
| `ts` | string | Thoi gian sinh su kien |
| `data` | object | Noi dung, dung chung voi REST API |

### Bang su kien

| `type` | Khi nao | `data` chua |
|---|---|---|
| `hello` | Dashboard moi ket noi | `app`, `mqtt_connected`, `dashboards`, `server_time` |
| `pong` | Tra loi `ping` | `t` |
| `mqtt.status` | Broker connect / mat | `connected`, `error` |
| `system.status` | Master bao trang thai (retained) | `node_id`, `status`, `uptime`, `free_heap` |
| `parking.entry` | Xe vao bai | `plate_number`, `full_name`, `barrier_status`, `auth_result` |
| `parking.exit` | Xe ra bai | `plate_number`, `duration_minutes`, `fee` |
| `pool.entry` | Nguoi quet the/kiem do cao vao ho boi | `height_cm`, `pool_type`, `min_required_cm`, `access_result`, `gate_status` |
| `pool.shower` | Trang thai voi phun / phat hien nguoi | `node_id`, `person_detected`, `sprayer_state`, `trigger_mode` |
| `garden.reading` | Doc cam bien moi | `soil_moisture`, `temperature`, `pump_state`, `auto_decision` |
| `garden.ack` | Node xac nhan lenh | `node_id`, `pump_state` |
| `classroom.update` | Trang thai phong hoc thay doi | `room_id`, `status`, `subject`, `teacher`, `students`, `temp` |
| `classroom.voice` | Node tra ACK lenh dieu khien (voice) | `node_id`, `room`, `result`, `cmd`, `message`, `request_id` |
| `classroom.access` | Quet van tay phong hoc | `room_id`, `finger_id`, `full_name`, `result` |
| `alert.new` | Canh bao moi | `id`, `level`, `code`, `message` |
| `alert.update` | Canh bao duoc xac nhan | `id` hoac `ack_all` |
| `alert.delete` | Canh bao bi xoa | `id` |
| `node.status` | Node doi trang thai | `node_id`, `status`, `ip`, `rssi` |
| `control.sent` | Master gui lenh | `node_id`, `topic`, `payload`, `ok` |
| `control.request` | Node yeu cau lenh | `node_id`, `cmd` |

### Keep-alive

Server khong tu dong dong. Client gui chuoi `ping` moi 20 giay:

```javascript
setInterval(() => ws.send("ping"), 20000);
// Server tra: {"type":"pong", ...}
```

> Client **khong** can polling: `app.js` chi poll du phong khi WebSocket
> bi chan (fallback 6 giay).

---

## 11. Vi du dung `curl` de kiem thu nhanh

```bash
# Dang nhap lay JWT (admin)
curl -s -X POST http://127.0.0.1:8000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d '{"email":"admin@campus.edu.vn","password":"admin123"}'

# Trang thai tong hop
curl -s http://127.0.0.1:8000/api/health

# Tong quan ho boi + nhat ky
curl -s http://127.0.0.1:8000/api/pool/summary
curl -s "http://127.0.0.1:8000/api/pool/logs?limit=5"

# Mo cua ho boi (can JWT)
curl -s -X POST http://127.0.0.1:8000/api/pool/control ^
  -H "Authorization: Bearer <access_token>" -H "Content-Type: application/json" ^
  -d '{"gate":"open"}'

# Bat bom tuoi 30s
curl -s -X POST http://127.0.0.1:8000/api/garden/control ^
  -H "Content-Type: application/json" ^
  -d '{"node_id":"garden-01","pump":"on","pump_duration":30}'

# Restart node
curl -s -X POST http://127.0.0.1:8000/api/nodes/garden-01/command ^
  -H "Content-Type: application/json" ^
  -d '{"cmd":"reboot","reason":"Kiem thu"}'

# Xac nhan tat ca canh bao
curl -s -X POST http://127.0.0.1:8000/api/alerts/ack-all
```

Tu sinh file OpenAPI de doc offline:

```bash
curl -s http://127.0.0.1:8000/openapi.json > openapi.json
```
