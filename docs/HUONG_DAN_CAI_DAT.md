# Huong dan cai dat Smart Campus AIoT Master

Huong dan nay dua he thong chay tu dau tren may Windows (uoc luong chay duoc
tren Linux/macOS). Thoi gian uoc luong: **20-30 phut**. He thong co **4 node
ESP32 core**: `master`, `parking-01`, `pool-01`, `garden-01`; classroom la mo
rong, khong bat buoc.

---

## Muc luc

0. [Kiem tra moi truong](#0-kiem-tra-moi-truong)
1. [Cai MySQL / MariaDB](#1-cai-mysql--mariadb)
2. [Tao user + database](#2-tao-user--database)
3. [Cai Mosquitto MQTT broker](#3-cai-mosquitto-mqtt-broker)
4. [Cai Python + thu vien](#4-cai-python--thu-vien)
5. [Tao file .env](#5-tao-file-env)
6. [Khoi tao du lieu mau](#6-khoi-tao-du-lieu-mau)
7. [Chay Master](#7-chay-master)
8. [Chay simulator](#8-chay-simulator)
9. [Chay Frontend & dang nhap](#9-chay-frontend--dang-nhap)
10. [Truc suong co loi](#10-truc-suong-co-loi)

---

## 0. Kiem tra moi truong

| Phan mem | Ban toi thieu | Kiem tra |
|---|---|---|
| Python | 3.11 | `python --version` |
| MySQL / MariaDB | 8.0 / 10.6 | `mysql --version` |
| Mosquitto | 2.0 | `mosquitto -h` |
| Trinh duyet | Chrome/Edge/Firefox | — |

Chua co? Xem [muc 1](#1-cai-mysql--mariadb) va [muc 3](#3-cai-mosquitto-mqtt-broker).

---

## 1. Cai MySQL / MariaDB

### Cach A — Docker (khuyen nghi, nhanh nhat)

```bash
docker run -d --name campus-mysql ^
  -e MYSQL_ROOT_PASSWORD=root123 ^
  -e MYSQL_DATABASE=campus_iot ^
  -p 3306:3306 ^
  mysql:8.0 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
```

### Cach B — MySQL Installer (Windows)

1. Tai [dev.mysql.com/downloads/installer](https://dev.mysql.com/downloads/installer/).
2. Chon **Developer Default** hoac **Server only** (MySQL Server 8.0).
3. Dat mat khau root, nho ghi lai.
4. Nho bat checkbox "Configure MySQL Server now" **khong** bat — hay bat de
   cau hinh port 3306 va root password sau.

### Cach C — MariaDB (nhe hon, Windows)

Tai [mariadb.org](https://mariadb.org/download/) -> MSI -> `mysqladmin.exe` tro
ve `C:\Program Files\MariaDB 11.x\bin`.

### Bat service (neu cai truc tiep)

```powershell
# MySQL
Get-Service *mysql* | Start-Service
# MariaDB
Get-Service *maria* | Start-Service
```

Xac nhan dang chay:

```bash
mysql -u root -p -e "SELECT VERSION();"
```

---

## 2. Tao user + database

> **Ly do tach user rieng:** he thong khong nen chay bang `root`.
> `root` chi dung de tao user co quyen gioi han.

```bash
mysql -u root -p
```

```sql
CREATE USER IF NOT EXISTS 'campus'@'localhost' IDENTIFIED BY 'campus123';
CREATE USER IF NOT EXISTS 'campus'@'127.0.0.1' IDENTIFIED BY 'campus123';
GRANT ALL PRIVILEGES ON campus_iot.* TO 'campus'@'localhost';
GRANT ALL PRIVILEGES ON campus_iot.* TO 'campus'@'127.0.0.1';
-- Can import schema.sql (co CREATE DATABASE) -> quyen rong hon:
GRANT ALL PRIVILEGES ON *.* TO 'campus'@'localhost';
GRANT ALL PRIVILEGES ON *.* TO 'campus'@'127.0.0.1';
FLUSH PRIVILEGES;
```

> `GRANT ON *.*` la de `tools/init_db.py` chay duoc `CREATE DATABASE`.
> Neu MySQL da co san database roi, thay bang `ON campus_iot.*` va bo
> muc quyen rong hon.

Kiem tra:

```bash
mysql -u campus -pcampus123 -e "SHOW DATABASES;"
```

---

## 3. Cai Mosquitto MQTT broker

### Windows

1. Tai [mosquitto.org/downloads](https://mosquitto.org/download/).
2. Cai **Mosquitto 2.0.x**.
3. Vo thu muc cai dat, sua file `mosquitto.conf`:

```conf
# Cho phep ket noi tu moi dia chi (LAN) - KHONG mo ra Internet
listener 1883 0.0.0.0

# File luu trang thai node online/offline khi restart broker
persistence true
persistence_location data/

# Log
log_dest stdout
log_type error
log_type warning
log_type notice
log_type information

# Cho phep client anonymous (khong can username/password)
allow_anonymous true

# Gioi han de tranh node lo spam
max_inflight_messages 20
message_size_limit 65536
```

> **Luu y bao mat:** `listener 1883 0.0.0.0` + `allow_anonymous true` chi
> nen dung trong **mang noi bo (LAN)**, khong mo port nay tren router ra
> Internet. Khi can bao mat that, dung `password_file` (xem phan 8).

### Docker

```bash
docker run -d --name campus-mqtt -p 1883:1883 -p 9001:9001 ^
  eclipse-mosquitto:2 ^
  sh -c "printf 'listener 1883\nallow_anonymous true\n' > /mosquitto/config/mosquitto.conf && /usr/sbin/mosquitto -c /mosquitto/config/mosquitto.conf"
```

### Kiem tra

```bash
mosquitto -h              # phai in version
netstat -an | findstr 1883
```

Dung `mosquitto_sub` / `mosquitto_pub` de kiem tra nhanh (xem phan 8).

---

## 4. Cai Python + thu vien

### Tao moi truong ao (khuyen nghi)

```powershell
cd D:\me\study\NAM4\hk2\iot_campus\master_1
python -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

> Moi lan mo terminal moi hay kich hoat lai: `.venv\Scripts\activate`

### Khong dung venv

```bash
pip install -r requirements.txt
```

### Thu vien can co

| Thu vien | Version | Vai tro |
|---|---|---|
| `fastapi` | >= 0.115 | Framework REST + WebSocket |
| `uvicorn[standard]` | >= 0.32 | ASGI server |
| `paho-mqtt` | >= 2.1 | Client MQTT (MQTT 3.1.1) |
| `SQLAlchemy` | >= 2.0.36 | ORM |
| `PyMySQL` | >= 1.1.1 | Driver MySQL |
| `cryptography` | >= 43 | Bat buoc cho MySQL 8 (`caching_sha2_password`) |
| `pydantic` / `pydantic-settings` | >= 2.9 / 2.6 | Validate + doc `.env` |
| `websockets` | >= 13 | Backend WebSocket cho uvicorn |

> `cryptography` rat quan trong: MySQL 8 mac dinh dung
> `caching_sha2_password`, thieu thu vien nay se bao loi
> `Authentication plugin 'caching_sha2_password' cannot be loaded`.

Kiem tra cai dat:

```bash
python -c "import fastapi, sqlalchemy, paho.mqtt.client, pymysql, pydantic_settings; print('OK')"
```

---

## 5. Tao file .env

```bash
copy .env.example .env
```

> Linux/macOS: `cp .env.example .env`

File `.env` **khong duoc commit** (da co san trong `.gitignore`).

### Cac khoa can sua

| Bien | Mac dinh | Y nghia |
|---|---|---|
| `APP_PORT` | `8000` | Cong HTTP cua Master/API + Dashboard JSON (UI chinh o `:3000`) |
| `DB_USER` / `DB_PASSWORD` | `campus` / `campus123` | Tai khoan MySQL |
| `DB_HOST` | `127.0.0.1` | Dia chi MySQL |
| `MQTT_HOST` / `MQTT_PORT` | `127.0.0.1` / `1883` | Dia chi broker |
| `AUTH_JWT_SECRET` | `change-me` | Khoa ky JWT — **doi khi trien khai that** |
| `POOL_SMALL_MIN_CM` / `POOL_LARGE_MIN_CM` | `120` / `160` | Nguong chieu cao ho boi |
| `AUTO_CREATE_TABLES` | `true` | Tu tao bang neu thieu |
| `DEBUG` | `false` | `true` = in log SQL |

Vi du `.env` da sua:

```bash
APP_NAME="Smart Campus AIoT Master"
APP_HOST=0.0.0.0
APP_PORT=8000
DEBUG=false
AUTO_CREATE_TABLES=true

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=campus
DB_PASSWORD=campus123
DB_NAME=campus_iot
DB_CHARSET=utf8mb4

MQTT_HOST=127.0.0.1
MQTT_PORT=1883
MQTT_CLIENT_ID=smart-campus-master
MQTT_KEEPALIVE=60
MQTT_QOS=1

AUTH_JWT_SECRET=change-me
PARKING_CAPACITY=200
PARKING_FEE_PER_HOUR=5000
POOL_SMALL_MIN_CM=120
POOL_LARGE_MIN_CM=160
GARDEN_SOIL_MIN=30
GARDEN_SOIL_MAX=60
GARDEN_PUMP_MAX_SECONDS=60
GARDEN_PUMP_COOLDOWN=300
GARDEN_WATER_LOW=25
NODE_OFFLINE_SECONDS=90
```

---

## 6. Khoi tao du lieu mau

```bash
python tools/init_db.py
```

Lenh nay lam 3 viec: tao database -> nap `db/schema.sql` (13 bang + 2 view) ->
nap `db/seed.sql` (12 user, 7 node, 30 log ho boi, 20 log voi phun, 200 ban ghi
moi truong, 1 canh bao, 1 classroom + 6 access log).

Ket qua mong doi:

```
[1/2] Nap schema.sql ...
  [OK] schema: 16 cau lenh
[2/2] Nap seed.sql ...
  [OK] seed: 9 cau lenh

Ket qua:
  13 bang: auth_accounts, users, parking_logs, swimming_pool_logs,
           shower_system_logs, system_settings, garden_logs, garden_nodes,
           nodes, alerts, control_commands, classroom_states,
           classroom_access_logs
  2 view : v_parking_occupied, v_garden_latest
    - users                   12 dong
    - swimming_pool_logs      30 dong
    - shower_system_logs      20 dong
    - parking_logs             0 dong
    - garden_logs            200 dong
    - alerts                   1 dong
    - nodes                    7 dong
```

### Cac bien the

```bash
python tools/init_db.py --schema       # Chi tao schema, khong nap du lieu mau
python tools/init_db.py --seed-only    # Chi nap them du lieu mau
python tools/init_db.py --drop          # XOA HET database roi tao lai
```

> `--drop` se xoa toan bo `campus_iot`. Dung khi can lam lai tu dau.

### Nhap truc tiep bang mysql (khong dung Python)

```bash
mysql -u root -p < db/schema.sql
mysql -u root -p < db/seed.sql
```

---

## 7. Chay Master

```bash
python run.py
```

Ket qua mong doi:

```
==============================================================
  Smart Campus AIoT Master
  Dashboard : http://127.0.0.1:8000
  API Docs  : http://127.0.0.1:8000/docs
  MySQL     : 127.0.0.1:3306/campus_iot
  MQTT      : 127.0.0.1:1883
==============================================================
10:32:07 | INFO    | campus.main      | ============================================================
10:32:07 | INFO    | campus.main      |   Smart Campus AIoT Master
10:32:07 | INFO    | campus.main      |   Database : mysql://127.0.0.1:3306/campus_iot
10:32:07 | INFO    | campus.main      |   MQTT     : 127.0.0.1:1883
10:32:07 | INFO    | campus.main      | ============================================================
10:32:07 | INFO    | campus.db        | Database da san sang: campus_iot
10:32:07 | INFO    | campus.dispatch  | Da dang ky 20 MQTT topic handler
10:32:07 | INFO    | campus.mqtt      | MQTT da ket noi. reason=Success
10:32:07 | INFO    | campus.main      | Master da khoi dong. Dashboard: http://127.0.0.1:8000
```

Mo trinh duyet:

| Dia chi | Noi dung |
|---|---|
| **http://127.0.0.1:8000** | Dashboard |
| http://127.0.0.1:8000/docs | Swagger UI (tu dong sinh) |
| http://127.0.0.1:8000/redoc | ReDoc |
| http://127.0.0.1:8000/api/health | Kiem tra nhanh |

Dung `Ctrl+C` de tat. Master tu dong dong MQTT va gui trang thai `offline`
(retained) de node biet.

### Chay nen (Windows)

```powershell
Start-Process python -ArgumentList "run.py" -WindowStyle Hidden
# Dung:
Stop-Process -Name python -Force
```

---

## 8. Chay simulator

Khong co phan cung? Mo terminal **thu hai**:

```bash
python tools/simulate_nodes.py
```

Script nay mo phong cac node: `parking-01`, `pool-01`, `garden-01`, `garden-02`,
`classroom_a101` — gui du lieu dung dinh dang topic cua firmware that, va
**subscribe `campus/control/<node_id>`** hoac `campus/classroom/<room>/display`
de nhan lenh dieu khien nguoc lai tu Master. Mac dinh chay 3 phan he core
(parking/pool/garden); classroom chay khi co `--only classroom` hoac khong bi
`--no-classroom`.

```
[MQTT] Da ket noi 127.0.0.1:1883
==============================================================
  Mo phong: parking, pool, garden-01, garden-02, classroom_a101 (mo rong)
  Chu ky gui: 6.0s | Nghe campus/control/# va campus/classroom/+/display
  Nhan Ctrl+C de dung
==============================================================
[10:33:12] parking-01  XE VAO      plate=51A-12345 (Nguyen Van An)
[10:33:12] pool-01     VAO HO      height=165.5cm  large  granted  cua=open
[10:33:13] pool-01     SHOWER      person=true  voi=on  mode=auto
[10:33:12] garden-01   dat= 41.2%  nuoc= 87.4%  T=29.3C  LH=17420lx  bom=off
[10:33:15] classroom_a101 IN_CLASS    IoT Campus           GV=TS. Nguyen Van A  SV=35/40 T=28.5C
[10:33:15] classroom_a101 OLED <- IN_CLASS | IoT Campus | GV TS. Nguyen Van A | SV 35/40 | 28.5C
```

### Bien cua simulator

| Bien | Tac dung | Vi du |
|---|---|---|
| `--only` | Chi chay 1 phan he | `--only pool`, `--only garden`, `--only classroom` |
| `--speed` | He so nhanh toc do | `--speed 3` |
| `--once` | Gui 1 vong roi dung | `--once` |
| `--no-parking` | Tat parking | — |
| `--no-pool` | Tat pool | — |
| `--no-classroom` | Tat classroom (mo rong) | — |
| `--rotate-scenes` | Tu xoay trang thai phong ~30s (demo OLED, mac dinh tat) | — |

### Kiem tra MQTT thu cong

Terminal 1 — theo doi moi:

```bash
mosquitto_sub -h 127.0.0.1 -p 1883 -t "campus/#" -v
```

Terminal 2 — giua tin gia:

```bash
mosquitto_pub -h 127.0.0.1 -p 1883 -t "campus/parking/entry" ^
  -m "{\"node_id\":\"parking-01\",\"rfid_uid\":\"A1B2C3D4\",\"plate_number\":\"51A-12345\",\"barrier\":\"open\",\"auth_result\":\"granted\"}"
```

Dashboard phai hien thi mot dong xe moi trong vong 1 giay.

### Bat username/password (optional)

```conf
# mosquitto.conf
allow_anonymous false
password_file C:\mosquitto\passwd
```

```bash
mosquitto_passwd -c -b C:\mosquitto\passwd campus campus123
```

Sua `.env`:

```bash
MQTT_USERNAME=campus
MQTT_PASSWORD=campus123
```

---

## 9. Chay Frontend & dang nhap

Backend chay o `http://127.0.0.1:8000`. Frontend chinh la `smart_campus/`
(Next.js), chay terminal rieng:

```bash
cd smart_campus
npm install
npm run dev                     # http://127.0.0.1:3000
```

Neu can truy cap tu may khac trong LAN, chay `npm run set:lan` truoc khi
`npm run dev` (hoac build lai neu dang chay `npm run start`). Script tu dong ghi
`NEXT_PUBLIC_API_URL=http://<IP-MAY-HOST>:8000` vao `.env.local`. May khac mo
`http://<IP-MAY-HOST>:3000` va can mo firewall TCP 3000/8000.

Dang nhap voi tai khoan admin mac dinh: `admin@campus.edu.vn` / `admin123`.
Frontend goi `POST /api/auth/login` de lay JWT va gui header
`Authorization: Bearer <access_token>` cho cac thao tac quan tri.

Kiem tra nhanh bang curl:

```bash
curl -s -X POST http://127.0.0.1:8000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d '{"email":"admin@campus.edu.vn","password":"admin123"}'
```

> Dashboard JSON don gian (khong can build) van co tai `http://127.0.0.1:8000`.
> Giao dien chinh co dang nhap, 8 module chuan + Smart Classroom tai `http://127.0.0.1:3000`.

---

## 10. Truc suong co loi

### Master khong chay duoc

| Loi | Nguyen nhan | Cach sua |
|---|---|---|
| `ModuleNotFoundError: No module named 'fastapi'` | Chua cai thu vien | `pip install -r requirements.txt` |
| `ModuleNotFoundError: No module named 'backend'` | Sai thu muc | `cd` vao thu muc co `run.py` |
| `Khong ket noi duoc MySQL` | MySQL chua chay / sai mat khau | `netstat -an \| findstr 3306`, kiem tra `.env` |
| `Authentication plugin 'caching_sha2_password' cannot be loaded` | Thieu `cryptography` | `pip install cryptography` |
| `Address already in use` | Port 8000 da ban | Doi `APP_PORT=8001` trong `.env` |

### Database loi

```bash
# Reset sach
python tools/init_db.py --drop

# Kiem tra user co quyen khong
mysql -u campus -pcampus123 -e "SHOW GRANTS;"
```

### MQTT / Dashboard khong co du lieu

1. Broker chay chua? `netstat -an | findstr 1883`
2. Master da subscribe? Xem log `Da dang ky 20 MQTT topic handler`
3. Node co dang ky chua? Dashboard > **Thiet bi & Master** phai co node `online`
4. Topic co dung khong? `mosquitto_sub -t "campus/#" -v`

Kiem tra nhanh qua API:

```
http://127.0.0.1:8000/api/nodes
http://127.0.0.1:8000/api/health
```

### Dashboard trong, WebSocket do

Mot chieu soke **normal** khi simulator dang chay. Neu la mau mau
khong phai mau, vao `F12 > Console` xem loi.

### Websocket bao loi

`websockets` phai co trong `uvicorn[standard]`. Neu chay backend bang
`uvicorn` khong co `[standard]`, phai cai them:

```bash
pip install websockets
```

### Log co ky tu `?` / loi font Windows

Da xu ly san bang `_AsciiFormatter` trong `backend/main.py` (moi log deu
chuyen sang ASCII). Neu ban sua code va log lai loi font, dung `logging`
chuan khong in Unicode.

### Port 8000 / 1883 bi Windows chan

```powershell
netstat -ano | findstr :8000
taskkill /PID <PID> /F
```

Hoac doi port trong `.env` / `mosquitto.conf`.
