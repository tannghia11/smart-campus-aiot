# KIEN TRUC & KET NOI NODE - Smart Campus AIoT

> Tra loi 3 cau hoi thuong gap:
> 1. Master va Classroom co dung chung 1 ESP khong?
> 2. Rut dien ESP classroom thi phan con lai co chay khong?
> 3. Cac ESP giao tiep voi nhau/theo cach nao, co can MAC/WiFi khong?
>
> Hop dong topic chi tiet: [`MQTT_TOPICS.md`](MQTT_TOPICS.md).
> Cach chay he thong: [`HUONG_DAN_CHAY_THU.md`](HUONG_DAN_CHAY_THU.md).

---

## 1. "Master" khong phai mot con ESP

He thong chi co **2 firmware ESP32 trong repo**:

| Firmware | Node | Trang thai |
|---|---|---|
| `firmware/classroom_a101` | `classroom_a101` | Da nap, da verify cloud |
| `firmware/garden_01` | `garden-01` | Co trong repo, can nap + verify thuc dia |
| (khong co trong repo) | `parking-01`, `pool-01` | Can source tu nhom phan cung truoc khi nap |

**Master la phan mem chay tren cloud**, khong phai board:

```
backend/main.py (FastAPI, Render)  +  EMQX Cloud (MQTT broker)  +  TiDB Cloud (MySQL)
```

Backend subscribe `campus/#` (`backend/topics.py:44`), xu ly luong, ghi DB, ban
WebSocket ve frontend.

### 1.1 Nhung co mot "master gia" do ESP classroom phat

`firmware/classroom_a101/config.h` bat `SHARED_MASTER 1`, nen con ESP phong hoc
**publish them heartbeat mang danh "master"**:

- `classroom_logic.cpp:97-118` `publish_master_heartbeat()` gui
  `{"node_id":"master","role":"master","name":"Smart Campus Master (classroom shared)",...}`
  len topic `campus/system/status`, lap lai moi `HEARTBEAT_MS = 6000` ms.
- Backend nhan o `backend/handlers/system.py:73 handle_master_status()` roi
  `upsert_node("master")`.
- Neu `timestamp` cu hon `NODE_OFFLINE_SECONDS` (90 s) thi dong do bi danh dau
  `offline`; `check_offline_nodes()` (`backend/rules.py:205`) bo qua `role=master`.

=> Dong **`master` trong danh sach thiet bi tren Dashboard la do ESP classroom
phat**, khong phai backend tu bao cao. Backend that khong phu thuoc ESP nao de chay.

### 1.2 Vay ESP classroom vua la node vua la master duoc khong?

**Duoc - va hien no dang lam dung nhu vay** (theo dinh nghia "master" cua he
thong nay):

| Vai | ESP classroom dang lam gi |
|---|---|
| Node | Doc cam bien (PIR, MQ135, HC-SR04, lua), dieu khien relay den/quat, servo cua, OLED; publish `campus/classroom/a101/data` + `ack`; subscribe `campus/control/classroom_a101` + `campus/classroom/a101/display` |
| Master phu | Publish heartbeat `node_id: "master"` len `campus/system/status` moi 6 s |

Nhung **khong the thay backend**:

- Backend (Render) giu DB TiDB, rule tu dong, Alert Center, WebSocket cho
  frontend, JWT, 19 topic handler. ESP32 khong co cho luu log (bai xe, ho boi,
  garden, canh bao), khong phuc vu duoc dashboard, RAM ~320 KB / flash 4 MB.
- ESP nam trong phong hoc: rut dien la mat "master" do -> khong phai master
  chinh dang tin cay.
- ESP32 khong chay broker MQTT thay EMQX duoc.

**Muon no lam master phu manh hon** (dieu phoi node khac, tu quyet khi mat
internet) thi lam duoc, nhung phai tu dinh nghia pham vi:

1. Tu dong hoa tai cho (PIR -> den, MQ135 -> quat, HC-SR04 -> cua): firmware
   da lam san, khong can master.
2. Ra lenh cho node khac: hien chi co duong MQTT `campus/control/<node_id>`
   -> can broker. Mat internet thi phai chuyen sang ESP-NOW (muc 4).
3. Giu `SHARED_MASTER 1` **chi tren dung 1 board duy nhat**; nen doi ten dong
   `master` thanh `classroom gateway` cho khoi hieu nham (xem muc 5.1).

Tom lai: **node + heartbeat master: duoc, da co san; node + thay han backend:
khong nen.**

---

## 2. Rut dien ESP classroom thi sao?

### 2.1 Van chay binh thuong

- Backend, DB, EMQX, WebSocket, Dashboard.
- Node **parking / pool / garden** van publish truc tiep len EMQX (khong di qua
  classroom) => van ghi log, van tinh phi, van tuoi cay, van canh bao.
- Rule tu dong cua tung phan he (`backend/rules.py`) van chay.
- Trang Tong quan / Garden / Pool / Parking van tai binh thuong.

### 2.2 Mat hoac sai lech

| Thu | He qua |
|---|---|
| OLED, den, quat, cua servo A101 | Khong nhan lenh nua. Lenh `campus/control/<node_id>` publish `retain=False` nen mat han |
| Telemetry classroom (`presence`, `flame_detected`, `distance_cm`, `door_state`) | Dung o gia tri cuoi, `node_status` = `offline` sau 90 s |
| Dong `master` trong danh sach node | Chuyen **offline** du backend van song => o "ESP32 Online x/y" tut them 1 (chi sai hien thi) |
| Voice tren web | Van publish duoc nhung **khong co ACK** => bao loi sau 8 s timeout (dung thiet ke) |
| Noi dung OLED | `campus/classroom/A101/display` publish `retain=True` => bat lai ESP se nhan lai noi dung cuoi |

---

## 3. Cac ESP giao tiep theo cach nao

Khong node nao noi truc tiep voi node khac. Tat ca di qua **MQTT broker**,
backend dong vai nguoi dieu phoi (publish/subscribe).

### 3.1 Can cau hinh gi (`config.local.h` cua tung board)

```c
WIFI_SSID / WIFI_PASSWORD                  // WiFi 2.4GHz, chi can co internet
MQTT_HOST "o0057f6f.ala.us-east-1.emqxsl.com"
MQTT_PORT 8883
MQTT_USE_TLS 1
MQTT_USER / MQTT_PASS                      // tai khoan EMQX, dung chung
```

Khong can: IP tinh, cung LAN voi server, khai bao MAC, pairing thu cong.

### 3.2 Danh tinh node = chuoi `node_id`, khong phai MAC

- `#define NODE_ID "classroom_a101"` (`config.h`) la khoa trong payload JSON,
  trong topic va trong bang `nodes` cua DB.
- MQTT `client_id` **tu sinh** = `NODE_ID + ma efuse cua chip`
  (`mqtt_manager.cpp:49`) => moi board tu co client_id rieng.
- `mac` / `ip` / `rssi` chi la **metadata** dinh kem cho dashboard
  (`doc["mac"] = WiFi.macAddress()`), backend luu vao `nodes.mac_address` nhung
  **khong dung de nhan dien**, khong co whitelist MAC.

### 3.3 Chieu du lieu

| Chieu | Topic | Retain |
|---|---|---|
| Node -> Master | `campus/<he>/register` | co |
| Node -> Master | `campus/nodes/<node_id>/status` (heartbeat 6 s) | co |
| Node -> Master | `campus/classroom/<room>/data`, `campus/garden/data`, `campus/parking/entry`, `campus/parking/exit`, `campus/pool/entry`, `campus/pool/shower`, ... | khong |
| Node -> Master | `campus/classroom/<room>/ack`, `campus/garden/ack` | khong |
| Master -> 1 node | `campus/control/<node_id>` | khong |
| Master -> Classroom | `campus/classroom/<room>/display` (OLED) | **co** |
| Master -> tat ca | `campus/system/status` | co |
| Master -> Frontend | WebSocket `/ws` | - |

Node chi subscribe dung topic cua minh:

- classroom: `TOPIC_DISPLAY` + `TOPIC_CONTROL` (`mqtt_manager.cpp:59-60`)
- garden: `TOPIC_CONTROL` (`mqtt_manager.cpp:59`)

### 3.4 Them mot node moi

1. `config.h`: dat `NODE_ID` duy nhat; sua `TOPIC_STATUS` / `TOPIC_CONTROL` /
   `TOPIC_DATA` theo `node_id` do.
2. `config.local.h`: WiFi + MQTT user/pass.
3. Nap firmware: node tu publish `register` + heartbeat, backend
   `upsert_node()` (`backend/handlers/common.py:150`) **tu tao dong** trong bang
   `nodes` => hien tren Dashboard, khong can seed.
4. Chi khi nao can nghiep vu moi: them topic vao `backend/topics.py` va handler
   trong `backend/dispatch.py` (hien co 19 topic).

---

## 4. ESP-NOW - ket noi truc tiep ESP voi ESP

Ngoai MQTT qua WiFi, ESP32 con co the noi truc tiep voi nhau bang **ESP-NOW** -
phuong an du phong khi khong co internet. *(Tu 2026-12-17 kien truc lai da DUOC
TRIEN KHAI: gateway `firmware/master_01/` + ESP-NOW link trong `garden_01` —
xem muc 4.5 va giao thoc chi tiet trong `MQTT_TOPICS.md` muc 8/11.)*

### 4.1 ESP-NOW la gi?

Giao thuc rieng cua Espressif cho cac chip ESP (ESP32, ESP8266, C3, S2...) noi
chuyen truc tiep qua song WiFi 2.4 GHz, **khong can router, khong IP, khong
TCP/MQTT, khong Internet**.

| Dac diem | ESP-NOW |
|---|---|
| Dia chi nhan dien | **MAC cua thiet bi kia** (khac MQTT dung `node_id`) |
| Pham vi | ~100-200 m ngoai troi, trong nha ngan hon; phai **cung kenh WiFi (channel)** |
| Du lieu | toi da **250 byte / goi** |
| Tin cay | unicast: co ACK + tu gui lai; broadcast: khong ACK |
| Bao mat | ma hoa tuy chon (LMK/PMK); mac dinh khong ma hoa |
| Trang thai | **khong retain, khong QoS, khong topic** - phai tu thiet ke message |
| So peer | ~20 peer (unicast co ma hoa) |
| Chay song song | Co - cung board van WiFi + MQTT binh thuong (chia thoi gian radio) |

### 4.2 So voi MQTT qua WiFi (kien truc dang dung)

| | MQTT qua WiFi (hien tai) | ESP-NOW |
|---|---|---|
| Di xa | toan cau, qua EMQX Cloud | trong tam song, khong ra internet |
| Can cau hinh gi | SSID/pass + broker + user/pass | **MAC cua peer** + cung channel |
| Backend thay ngay | co (`campus/#`) | khong - phai co **gateway** publish len MQTT |
| Retain/QoS | co | khong |
| Kich thuoc goi | ~KB | 250 byte |

### 4.3 Dung vao du an nay the nao

1. **ESP classroom lam gateway**: node khong muon dung WiFi (hoac tiet kiem pin)
   gui so lieu qua ESP-NOW toi ESP classroom -> classroom publish len MQTT dung
   topic cu (`campus/garden/data`, `campus/pool/entry`...) -> **backend khong
   phai sua gi**.
2. **Fallback khi mat internet**: classroom tu dieu khien node khac (den/cua/
   garden) trong tam song.
3. **Do tre thap**: ~10-50 ms thay vi 500-800 ms moi chang qua Render <-> TiDB.

### 4.4 Cai gia phai tra

- Phai them code ESP-NOW cho **moi node** tham gia (`parking-01`, `pool-01` con
  chua co source trong repo).
- Phai khai bao MAC tung peer (hoac tu scan/pairing), dong bo channel giua cac board.
- Khong co retain/QoS: phai tu quan sequence/retry neu can.
- Node moi **khong tu hien** tren Dashboard tru khi qua gateway.
- Day la thay doi kien truc "MQTT-only", khong phai bat mot cong tac.

### 4.5 Kien truc lai DA TRIEN KHAI (2026-12-17): master gateway ESP + ESP-NOW

Thuc hien muc 4.3 (case 2 — fallback mat internet) voi 2 firmware moi:

```
                    +-- co Internet --> EMQX/Backend/Web (backend la master, nhu cu)
master_01 (gateway) |
                    +-- mat MQTT >= 30s --> ESP-NOW theo MAC:
                          GET_STATE moi node 10s + rules tu tuoi garden
                          (dat < 30% + du nuoc -> bom 60s, cooldown 5 phut)
                          MQTT tro lai -> tra quyen cho backend ngay
```

| Thanh phan | File | Vai tro |
|---|---|---|
| Gateway ESP | `firmware/master_01/` (ino + `gateway_logic.cpp`) | heartbeat `role:master`; offline: poll ESP-NOW + rules engine |
| Giao thuc chung | `espnow_protocol.h` (copy trong ca 2 firmware) | goi nhi phan 12/28 byte, bang lenh `ECMD_*` |
| Node garden | `firmware/garden_01/espnow_link.cpp/.h` | nhan PUMP/FAN/GET_STATE tu master, tra loi ve MAC nguoi gui |
| Giao thoc van ban | `docs/MQTT_TOPICS.md` muc 11 | bang lenh, truong, quy tac an toan |
| Prompt lam viec | `PROMPT_MASTER_ESPNOW_HYBRID.md` | cac buoc trien khai/kiem thu theo thu tu |

**Giữ nguyên:** backend/cloud/web (không phải sửa dòng nào), hợp đồng MQTT,
an toàn bơm (node vẫn tự chặn khi cạn nước dù lệnh đến từ ESP-NOW).
**Điều kiện:** chế độ offline cần router còn sống (cùng SSID ⇒ cùng kênh);
router mất hẳn thì node tự chạy `LOCAL_AUTO_ENABLED` như cũ.
**Khi chạy gateway: tắt `SHARED_MASTER` ở classroom** để tránh 2 publisher
đều mang `node_id "master"` (rủi ro #2 mục 5.1).

---

## 5. Rui ro va viec can lam

### 5.1 Uu tien cao

| # | Viec | Ly do | Goi y cach lam |
|---|---|---|---|
| 1 | **Tach heartbeat `master` khoi ESP classroom** | Rut dien phong A101 la Dashboard bao "master offline" du backend van song | (a) cho backend tu day `campus/system/status` retained moi 10-15 s trong lifespan; hoac (b) bo dong `master` khoi danh sach node va hien trang thai backend bang `/api/health`; hoac (c) doi ten dong thanh `classroom_a101 (master heartbeat)` de khong gay hieu nham |
| 2 | Dat `SHARED_MASTER 0` cho moi board khong phai board duy nhat | Nhieu board bat `SHARED_MASTER 1` => nhieu nguon heartbeat `master` tranh nhau, `last_seen` nhay loan | Chi giu 1 board = 1 |
| 3 | Chan trung `NODE_ID` | 2 board cung `node_id` => ghi de cung 1 dong `nodes`, du lieu lan nhau (client_id khac nen broker khong da) | Ghi `node_id` len vo/thung; backend canh bao khi 2 `mac` khac nhau cung `node_id` |
| 4 | Phan biet `delivered` va ACK | `send_command()` (`backend/rules.py:244`) tra `ok` cua `mqtt.publish` = broker da nhan, **khong** phai node da nhan => ESP tat van co the bao `delivered: true` | Dashboard chi bao thanh cong khi co ACK (giong luong voice 8 s timeout) |

### 5.2 Uu tien trung binh

| # | Viec | Ghi chu |
|---|---|---|
| 5 | Bo sung firmware `parking-01`, `pool-01` vao repo | Hien phai lay tu nhom phan cung; khong co source thi khong tai lap duoc |
| 6 | Them trang thai "node offline" ro rang tren trang Classroom | Hien chi co `node_status` trong payload, UI chua noi bat |
| 7 | Doi Render sang region `singapore` (gan TiDB) | Da dat trong `render.yaml` nhung Render khong cho doi region service da tao: phai tao service moi, cap nhat `NEXT_PUBLIC_API_URL` (Vercel), `CORS_ORIGINS`, `BACKEND_URL` cua workflow keep-alive |
| 8 | Hieu chuan MQ135 (R0) va chinh vi tri HC-SR04 | Xem muc 4 trong `PROGRESS.md` |
| 9 | (Tuy chon) Thiet ke gateway ESP-NOW cho ESP classroom | Xem muc 4; can source parking/pool truoc (viec #5) |

---

## 6. Kiem tra nhanh khi nghiep vu "khong thay thiet bi"

```bash
# 1. Node co song va dang ky khong (retained)
mosquitto_sub -h o0057f6f.ala.us-east-1.emqxsl.com -p 8883 --cafile <ca.pem> \
  -u <user> -P <pass> -t 'campus/nodes/+/status' -v

# 2. Backend co thay node khong
curl -s http://127.0.0.1:8000/api/nodes | jq '.items[] | {node_id,status,last_seen}'

# 3. Master that co khoe khong (khong phu thuoc ESP)
curl -s http://127.0.0.1:8000/api/health
```

Quy uoc doc: `master` trong bang `nodes` = heartbeat tu ESP classroom
(xem muc 1.1), con suc khoe backend that nam o `/api/health` va
`/api/system/status`.

---

## 7. Lien quan

- [`MQTT_TOPICS.md`](MQTT_TOPICS.md) - hop dong 19 topic.
- [`DAU_DAY.md`](DAU_DAY.md) - so do dau day ESP32 classroom.
- [`../firmware/classroom_a101/README.md`](../firmware/classroom_a101/README.md) -
  firmware node classroom (2.2.0, `SHARED_MASTER=1`).
- [`../firmware/garden_01/README.md`](../firmware/garden_01/README.md) -
  firmware node garden.
