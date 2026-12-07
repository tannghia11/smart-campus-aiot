# Huong dan chay Smart Campus AIoT OS

Huong dan nay chay toan bo he thong **bang mach ESP32 that** (khong con
simulator). Luong du lieu:

```
ESP32 (parking/pool/garden/classroom) -> Mosquitto (:1883) -> FastAPI (:8000) -> MySQL (campus_iot)
                                                            -> WebSocket /ws -> Next.js (:3000)
```

Can toi thieu 1 node that de thay du lieu; firmware co san cho `classroom_a101`
va `garden-01`.

> Chua cai MySQL / Mosquitto / Node? Xem [`HUONG_DAN_CAI_DAT.md`](HUONG_DAN_CAI_DAT.md).

---

## 0. Kiem tra dieu kien

```bash
python --version        # >= 3.11
node --version          # >= 18.18
mysql --version         # MySQL 8 / MariaDB 10.6+
mosquitto -h            # Mosquitto 2.x (hoac dang chay service)
```

Dam bao MySQL va Mosquitto dang chay. Neu cai dat truc tiep tren Windows:

```powershell
Get-Service *mysql* | Start-Service
Get-Service *mosquitto* | Start-Service
```

---

## 1. Cai dat va khoi tao (lam 1 lan)

Tu thu muc goc `master_1/`:

```bash
pip install -r requirements.txt
copy .env.example .env                  # Linux/macOS: cp .env.example .env
python tools/init_db.py --drop          # tao lai DB + schema + du lieu mau
```

Lenh cuoi se tao database `campus_iot` va tai khoan admin mac dinh. Neu may da
co du lieu muon giu lai, bo `--drop`.

```bash
cd smart_campus
npm install
cd ..
```

---

## 2. Chay he thong (2 terminal + mach that)

### Terminal 1 — Backend Master (FastAPI + MQTT + WebSocket)

```bash
python run.py
```

Thong bao thanh cong:

```
Master da khoi dong. Dashboard: http://127.0.0.1:8000
MQTT da ket noi. reason=Success
```

API docs: <http://127.0.0.1:8000/docs> · health: `/api/health`

### Terminal 2 — Nap firmware & bat mach that

Luu y: he thong **khong con simulator**, du lieu chi co khi co mach that.

| Node | Firmware | Ghi chu |
|---|---|---|
| `classroom_a101` | `firmware/classroom_a101/` | DAU_DAY.md, OLED + MQ135/PIR/HC-SR04/flame |
| `garden-01` | `firmware/garden_01/` | DHT22/BH1750/do am dat/muc nuoc |
| `parking-01` | Nhom phan cung | Nap firmware do nhom ESP32 ban giao |
| `pool-01` | Nhom phan cung | Nap firmware do nhom ESP32 ban giao |

Nap firmware bang Arduino IDE (board **ESP32 Dev Module**):

1. `copy firmware\classroom_a101\config.local.h.example firmware\classroom_a101\config.local.h`
   (va tuong tu cho `garden_01`), dien `WIFI_SSID`, `WIFI_PASSWORD`, `MQTT_PASS`.
2. Mo file `.ino` tuong ung, bam **Upload**, theo doi Serial 115200.
3. Cap nguon cho mach. Sau 30-60 giay node phai publish
   `campus/nodes/<node_id>/status` (retained) va telemetry.

Chi tiet tung node: `firmware/classroom_a101/README.md`,
`firmware/garden_01/README.md`; cai dat moi truong: `docs/HUONG_DAN_CAI_DAT.md` muc 8.

### Terminal 3 — Frontend Smart Campus AIoT OS

```bash
cd smart_campus
npm run dev
```

Mo trinh duyet: <http://127.0.0.1:3000>

> `http://127.0.0.1:8000` la trang Master API don gian (legacy). Giao dien chinh
> co dang nhap va 8 module chuan + Smart Classroom (mo rong) tai cong **3000**.

### 2.1 Truy cap tu may khac trong mang LAN

Mac dinh frontend goi API o chinh no (`127.0.0.1:8000`). De may khac truy cap,
chay lenh sau tren **may host** (trong thu muc `smart_campus/`):

```bash
npm run set:lan
```

Lenh se tu dong lay IP LAN hien tai va ghi `NEXT_PUBLIC_API_URL` vao
`smart_campus/.env.local`. Co thay bang IP cu the:

```bash
node set-api-host.mjs 192.168.1.10 --port=8000
```

Khoi dong lai frontend (`Ctrl+C` roi `npm run dev`). May khac mo:

```
http://<IP-CUA-MAY-HOST>:3000
```

Luu y:
- Backend da lang nghe `0.0.0.0:8000` (`APP_HOST=0.0.0.0` trong `.env`).
- `next dev` cung lang nghe `0.0.0.0:3000` theo mac dinh.
- Can mo firewall inbound TCP **3000** va **8000** tren may host. Chay PowerShell
  **Run as Administrator** tren may host:

  ```powershell
  New-NetFirewallRule -DisplayName "Smart Campus Frontend 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
  New-NetFirewallRule -DisplayName "Smart Campus Backend 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow -Profile Private
  ```

  Neu chay MQTT broker tu may khac, mo them **1883** va doi `MQTT_HOST` thanh
  IP host trong `.env` va trong `config.local.h` cua tung node.
- JWT luu trong `localStorage` cua moi trinh duyet, dang nhap rieng tren tung may.

May nay da duoc cau hinh san: `.env.local` tro toi `http://192.168.1.14:8000`.
Neu doi IP WiFi, chay lai `npm run set:lan` roi restart frontend.

---

## 3. Dang nhap

Tai <http://127.0.0.1:3000>:

| Truong | Gia tri |
|---|---|
| Email | `admin@campus.edu.vn` |
| Mat khau | `admin123` |

Tab **Tao tai khoan** se dang ky tai khoan moi voi role `student` (chi xem,
khong dieu khien duoc thiet bi). Dang ky xong tu dong dang nhap.

Sau khi dang nhap, JWT duoc luu o `localStorage` (`smart-campus-token`) va duoc
gui tu dong theo header `Authorization: Bearer <token>` cho moi request.

---

## 4. Kiem tra nhanh 8 module chuan + Smart Classroom

Trong vong 30-60 giay sau khi mach that gui telemetry, cac module phai hien du lieu moi:

| Module | Dau hieu mong doi |
|---|---|
| Tong quan Campus | 5 node (`master`, `parking-01`, `pool-01`, `garden-01`, `classroom_a101`) chuyen **online**; cham realtime xanh; KPI tang dan |
| Smart Parking | Lich su xe co dong moi (`face_recognized`, MSSV/khoa, RFID, bien so); barier `open`/`closed`; co truong hop `denied` |
| Smart Swimming Pool | Chieu cao hien thi sau moi su kien; `small >= 120cm`, `large >= 160cm`; nguoi 155cm vao ho lon bi `denied_height`; voi phun bat khi co nguoi, tat khi het nguoi |
| Smart Garden | 5 the cam bien doi (do am dat, nhiet do, do am khoi khi, lux, muc nuoc); bieu do 24h; bom tu bat < 30%, tat >= 60% |
| Smart Classroom | OLED A101 hien `status`/mon/GV/si so (giu retained); nhiet do/do am/chat luong khong khi doi; den/quat bat theo Auto hoac lenh Manual; HC-SR04 cap nhat `distance_cm`/`person_near`, servo MG996R dong/mo cua (`door_state`); chuyen canh OLED cap nhat ngay |
| Master & Thiet bi | Bang node hien RSSI / uptime / free heap / last_seen; nhat ky lenh `control_commands` co dong moi |
| Trung tam Canh bao | Co `POOL_DENIED_HEIGHT`, `GARDEN_LOW_WATER`, `SYSTEM_NODE_OFFLINE`; loc theo level; nut xac nhan (ack) hoat dong |
| Ho so SV & Nhan su | Hien `user_code`, ho ten, khoa, RFID, bien so, face_image; co the them nguoi (admin/staff) |
| Cau hinh He thong | Hien nguong 120/160cm va nguong do am 30/60%; admin/staff co the Lua; hien thong tin tai khoan dang nhap |

Nut dieu khien (mo barie, mo cua ho, bat/tat voi phun, bat/tat bom, den/quat
phong hoc, chuyen canh OLED, xac nhan canh bao, sua nguong) chi hien/enabled voi
`admin` hoac `staff`. Tai khoan `student` thay badge **Chi xem**.

---

## 5. Kiem tra qua REST API

Dang nhap de lay JWT (Windows dung `curl.exe` thay vi `curl`):

```bash
curl -s -X POST http://127.0.0.1:8000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"admin@campus.edu.vn\",\"password\":\"admin123\"}"
```

Copy `access_token` roi goi cac endpoint (thay `<TOKEN>`):

```bash
curl -s -H "Authorization: Bearer <TOKEN>" http://127.0.0.1:8000/api/auth/me
curl -s http://127.0.0.1:8000/api/system/status
curl -s http://127.0.0.1:8000/api/nodes
curl -s http://127.0.0.1:8000/api/parking/summary
curl -s http://127.0.0.1:8000/api/pool/summary
curl -s "http://127.0.0.1:8000/api/pool/logs?limit=5"
curl -s http://127.0.0.1:8000/api/garden/summary
curl -s http://127.0.0.1:8000/api/classroom/A101
curl -s -X POST http://127.0.0.1:8000/api/classroom/A101/device ^
  -H "Content-Type: application/json" ^
  -d "{\"device\":\"door\",\"state\":\"open\"}"
curl -s http://127.0.0.1:8000/api/alerts
```

Thu dieu khien ho boi (can token admin/staff):

```bash
curl -s -X POST http://127.0.0.1:8000/api/pool/control ^
  -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" ^
  -d "{\"gate\":\"open\",\"sprayer\":\"on\"}"
```

Goi khong co token phan hoi `401`; goi bang tai khoan `student` phan hoi `403`.

Kiem tra du lieu da luu:

```bash
mysql -u campus -pcampus123 campus_iot -e ^
  "SELECT height_cm,pool_type,access_result FROM swimming_pool_logs ORDER BY id DESC LIMIT 5;"
mysql -u campus -pcampus123 campus_iot -e ^
  "SELECT person_detected,sprayer_state FROM shower_system_logs ORDER BY id DESC LIMIT 5;"
```

---

## 6. Theo doi MQTT (tuy chon)

```bash
mosquitto_sub -h 127.0.0.1 -t "campus/#" -v
```

Cac topic chinh:

| Phan he | Topic |
|---|---|
| Parking | `campus/parking/register`, `/entry`, `/exit`, `/alert` |
| Pool | `campus/pool/register`, `/entry`, `/shower`, `/alert` |
| Garden | `campus/garden/register`, `/data`, `/ack`, `/alert` |
| Classroom | `campus/classroom/a101/data`, `/display`, `/ack` |
| Dieu khien | `campus/control/parking-01`, `campus/control/pool-01`, `campus/control/garden-01`, `campus/control/classroom_a101` |
| He thong | `campus/nodes/+/status`, `campus/system/status`, `campus/system/alert` |

Lenh Master gui xuong node se xuat hien o `campus/control/<node_id>` va duoc ghi
vao bang `control_commands`.

---

## 7. Xu ly su co thuong gap

| Trieu chung | Nguyen nhan / cach sua |
|---|---|
| Frontend bao "Khong the ket noi toi may chu API" | Backend chua chay hoac sai `NEXT_PUBLIC_API_URL`. Mac dinh la `http://127.0.0.1:8000`; xem `smart_campus/.env.example` |
| Dang nhap bao 401 | Sai email/mat khau, hoac chua chay `python tools/init_db.py`. Tai khoan mac dinh: `admin@campus.edu.vn` / `admin123` |
| MQTT khong ket noi | Chua bat Mosquitto hoac sai `MQTT_HOST`/`MQTT_PORT` trong `.env` |
| `python tools/init_db.py` bao loi ket noi MySQL | Chua bat MySQL / sai `DB_USER`, `DB_PASSWORD`; xem muc 2 cua huong dan cai dat |
| Node hien `offline` | Mach chua duoc nap/cap nguon, sai WiFi/MQTT, hoac qua `90s` khong co heartbeat (`NODE_OFFLINE_SECONDS`) |
| Nut dieu khien bi vo hieu | Dang nhap bang tai khoan `student`; can `admin`/`staff` |
| So luot ho boi khong tang | Kiem tra node `pool-01` that da gui `campus/pool/entry` bang `mosquitto_sub` |
| Build frontend loi | Chay `npm run typecheck` trong `smart_campus/`, dam bao Node >= 18.18 va da `npm install` |

---

## 8. Dung he thong

Nhan `Ctrl+C` theo thu tu: Frontend -> Backend; sau do ngat nguon cac node ESP32.
DB va MQTT se tu dong dong ket noi; du lieu da luu van giu lai trong MySQL.

De chay lai tu dau (xoa du lieu cu):

```bash
python tools/init_db.py --drop
python run.py
cd smart_campus && npm run dev
```

Sau do cap nguon lai cac mach ESP32 (da nap firmware) de chung dang ky lai.
