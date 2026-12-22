# Giao thuc MQTT - Smart Campus AIoT

> **Tai lieu hop dong giua nhom Master va nhom ESP32.**
> Firmware moi chi can lam theo tai lieu nay de giao tiep duoc voi Master.

| | |
|---|---|
| **Broker** | Mosquitto (mac dinh `127.0.0.1:1883`) |
| **Protocol** | MQTT 3.1.1 |
| **QoS** | `1` (at least once) cho moi topic |
| **Retain** | Dung cho trang thai & dang ky node (xem bang ben) |
| **Dinh dang** | **JSON** (UTF-8) — Master bo qua tin khong parse duoc |
| **Prefix** | `campus/<phan-he>/<hanh-dong>` |
| **So topic** | 19 topic Master subscribe (4 register + 15 du lieu/he thong); thuc te backend subscribe wildcard `campus/#` |

---

## 1. Ban do topic

### Master SUBSCRIBE (doc)

| Topic | Huong | Nguon | Retain | Muc dich |
|---|---|---|---|---|
| `campus/parking/entry` | Node -> Master | ESP32 | khong | Xe vao bai |
| `campus/parking/exit` | Node -> Master | ESP32 | khong | Xe ra bai |
| `campus/parking/alert` | Node -> Master | ESP32 | khong | Canh bao cua node |
| `campus/parking/register` | Node -> Master | ESP32 | **co** | Dang ky node parking |
| `campus/pool/register` | Node -> Master | ESP32 | **co** | Dang ky node pool |
| `campus/pool/entry` | Node -> Master | ESP32 | khong | Nguoi vao ho boi + kiem tra chieu cao |
| `campus/pool/shower` | Node -> Master | ESP32 | khong | Trang thai voi phun / co nguoi |
| `campus/pool/alert` | Node -> Master | ESP32 | khong | Canh bao cua node ho boi |
| `campus/garden/data` | Node -> Master | ESP32 | khong | Doc cam bien moi truong |
| `campus/garden/ack` | Node -> Master | ESP32 | khong | Node xac nhan da thuc hien lenh |
| `campus/garden/alert` | Node -> Master | ESP32 | khong | Canh bao cua node |
| `campus/garden/register` | Node -> Master | ESP32 | **co** | Dang ky node garden |
| `campus/classroom/+/data` | Node -> Master | ESP32 | khong | Du lieu cam bien / trang thai phong hoc |
| `campus/classroom/+/ack` | Node -> Master/PC | ESP32 | khong | Xac nhan ket qua lenh dieu khien (voice/cua) |
| `campus/expansion/register` | Node -> Master | ESP32 | **co** | Dang ky node mo rong |
| `campus/nodes/+/status` | Node -> Master | ESP32 | **co** | Heartbeat moi 6s |
| `campus/system/status` | Master -> tat ca | Master | **co** | Trang thai Master |
| `campus/system/alert` | Node -> Master | ESP32 | khong | Canh bao he thong chung |
| `campus/control` | Node -> Master | ESP32 | khong | Yeu cau lenh tu node |

### Master PUBLISH (xuat)

| Topic | Huong | Retain | Dich |
|---|---|---|---|
| `campus/control/<node_id>` | Master -> 1 node | khong | Lenh dieu khien |
| `campus/classroom/<room>/display` | Master -> Classroom | **co** | Noi dung OLED phong hoc |
| `campus/system/status` | Master -> tat ca | **co** | Online/offline Master |

> **Khong subscribe `campus/control/+`.** Master chi subscribe `campus/control`
> (khop chinh xac), de khong bao lo lai chinh lenh do Master phat.
> **Voice web** (va PC voice assistant) cung publish lenh di
> `campus/control/<node_id>`; web nhan ACK qua WebSocket `classroom.voice`,
> PC client subscribe `campus/classroom/<room>/ack`.

---

## 2. Quy uoc chung

| Truong | Kieu | Bat buoc | Y nghia |
|---|---|---|---|
| `node_id` | string | co | `parking-01`, `garden-01`... (khoa chinh, <=32 ky tu) |
| `timestamp` | string ISO-8601 | khuyen nghi | `2026-09-26T08:15:00+07:00` |
| `firmware` | string | khong | Version firmware |
| `ip` | string | khong | Dia chi IP cua node |
| `mac` | string | khong | `AA:BB:CC:00:00:11` |
| `rssi` | int | khong | `-55` |
| `uptime` | int | khong | Giay |
| `free_heap` | int | khong | Byte |

**Master chap nhan 3 dinh dang thoi gian** cho truong thoi gian:
ISO-8601, epoch **giay**, epoch **milli giay**.

---

## 3. Quy trinh node moi

Moi node ESP32 bat dau hoat dong lam theo **3 buoc**:

```
Buoc 1  Dang ky          -> campus/<phan-he>/register      (retain = true)
Buoc 2  Heartbeat        -> campus/nodes/<node_id>/status  (retain = true, moi 6 giay)
Buoc 3  Gui du lieu      -> campus/<phan-he>/<hanh-dong>   (moi 5-15 giay)
```

### 3.1 Buoc 1 — Dang ky (1 lan, ngay khi boot)

```json
{
  "node_id": "parking-01",
  "name": "Smart Parking Node",
  "role": "parking",
  "location": "Cong nam xe",
  "firmware": "1.0.0",
  "ip": "192.168.1.11",
  "mac": "AA:BB:CC:00:00:11"
}
```

```bash
mosquitto_pub -h 127.0.0.1 -t "campus/parking/register" -q 1 -r ^
  -m "{\"node_id\":\"parking-01\",\"name\":\"Smart Parking Node\",\"role\":\"parking\",\"ip\":\"192.168.1.11\"}"
```

**Phan he** → dung topic:
`parking` | `pool` | `garden` | **`expansion`** (node ngoai 3 phan he)

**Phan hoai** cua Master: them node vao bang `nodes`, gan role, hien thi
ngay tren Dashboard. Node khong can restart lai.

> Luon dat `retain = true`: broker giu lai, Master doc duoc ngay ca khi
> khoi dong lai.

### 3.2 Buoc 2 — Heartbeat (moi 6 giay, **bat buoc**)

```json
{
  "node_id": "garden-01",
  "name": "Smart Garden Node",
  "role": "garden",
  "status": "online",
  "firmware": "1.0.0",
  "ip": "192.168.1.13",
  "mac": "AA:BB:CC:00:00:13",
  "rssi": -62,
  "uptime": 86400,
  "free_heap": 180000,
  "timestamp": "2026-09-26T08:15:00+07:00"
}
```

Node **khong gui** > `NODE_OFFLINE_SECONDS` (mac dinh 90s) se bi Master danh
dau **offline** va sinh canh bao `SYSTEM_NODE_OFFLINE`.

Dinh ky 6s nho hon nhan 90s 3 lan -> mat toi da 1 lan bao, khong bao lien tuc.

### 3.3 Subscribe lenh Master

```c
// ESP32 / Arduino (PubSubClient)
client.subscribe("campus/control/parking-01");
client.subscribe("campus/control/pool-01");
```

---

## 4. SMART PARKING

### 4.1 `campus/parking/entry` — Xe vao bai

```json
{
  "node_id": "parking-01",
  "rfid_uid": "A1B2C3D4",
  "plate_number": "51A-12345",
  "user_type": "student",
  "event_time": "2026-09-26T08:15:00",
  "barrier": "open",
  "auth_result": "granted",
  "match_type": "rfid_and_plate",
  "image_path": "/img/51A-12345.jpg",
  "note": ""
}
```

### 4.2 `campus/parking/exit` — Xe ra bai

```json
{
  "node_id": "parking-01",
  "rfid_uid": "A1B2C3D4",
  "plate_number": "51A-12345",
  "event_time": "2026-09-26T11:42:00",
  "barrier": "open",
  "auth_result": "granted",
  "match_type": "rfid_and_plate"
}
```

| Truong | Gia tri | Y nghia |
|---|---|---|
| `barrier` | `open` / `closed` / `denied` | Trang thai barrier |
| `auth_result` | `granted` / `denied` | Ket qua cap quyen |
| `match_type` | `rfid_only` / `plate_only` / `rfid_and_plate` / `unknown` | Cach nhan dien |

**Master tu tinh** (node khong can gui): thoi luong giu xe va phi.
Khi `exit` den, Master tim `entry` cung `plate_number` chua co `exit_time`,
tinh `duration_minutes` va `fee = duration/60 * PARKING_FEE_PER_HOUR`.

> Node nen gui `plate_number` chuan hoa (`51A-12345`, viet hoa) — Master khop
> phien giu xe bang bien so.

### 4.3 `campus/parking/alert` — Canh bao tu node

```json
{
  "node_id": "parking-01",
  "level": "warning",
  "code": "CAMERA_ERROR",
  "message": "Camera khong doc duoc bien so"
}
```

---

## 5. SMART SWIMMING POOL

### 5.1 `campus/pool/register` — Dang ky node

```json
{"node_id": "pool-01", "name": "Smart Swimming Pool Node", "role": "pool",
 "ip": "192.168.1.12", "firmware": "1.0.0"}
```

Gui `retain=true` ngay khi boot. Master them node vao bang `nodes`.

### 5.2 `campus/pool/entry` — Nguoi vao ho boi

Node gui sau khi doc the/khuon mat va do chieu cao. **Bat buoc co `height_cm`
va `pool_type`** de Master kiem tra nguong va luu `swimming_pool_logs`.

```json
{
  "node_id": "pool-01",
  "rfid_uid": "A1B2C3D4",
  "height_cm": 165.5,
  "pool_type": "large",
  "access_result": "granted",
  "gate_status": "open",
  "note": null,
  "timestamp": "2026-09-26T11:30:05"
}
```

| Truong | Bat buoc | Ghi chu |
|---|---|---|
| `height_cm` | **co** | Chieu cao do duoc (cm) |
| `pool_type` | **co** | `small` (nguong 120cm) hoac `large` (nguong 160cm) |
| `access_result` | khong | `granted` / `denied_height`; Master la nguoi quyet dinh cuoi |
| `gate_status` | khong | `open` / `closed` |
| `rfid_uid` | khong | The de truy nguoi dung |

**Rule:** `small >= 120`, `large >= 160`. Khong dat -> `denied_height`, cua
dong va sinh canh bao `POOL_DENIED_HEIGHT` (ma tong hop `POOL_ALERT`).

### 5.3 `campus/pool/shower` — Voi phun tu dong

Gui moi lan trang thai doi va dinh ky de Master luu `shower_system_logs`:

```json
{
  "node_id": "pool-01",
  "person_detected": true,
  "sprayer_state": "on",
  "trigger_mode": "auto",
  "timestamp": "2026-09-26T11:30:07"
}
```

| Truong | Bat buoc | Ghi chu |
|---|---|---|
| `person_detected` | **co** | Co nguoi truoc khu vuc voi phun khong |
| `sprayer_state` | **co** | `on` / `off` |
| `trigger_mode` | khong | `auto` (mac dinh) / `manual` |

Rule mac dinh: co nguoi -> `on`, het nguoi -> `off`. Che do `manual` khong bi
rule tu dong ghi de; lenh tu Master qua `campus/control/pool-01` voi payload
`{"gate":"open","sprayer":"on"}`.

### 5.4 `campus/pool/alert` — Canh bao tu node

```json
{
  "node_id": "pool-01",
  "severity": "warning",
  "code": "POOL_DENIED_HEIGHT",
  "message": "Chieu cao 155cm khong dat nguong ho lon 160cm",
  "height_cm": 155.0,
  "timestamp": "2026-09-26T11:32:00"
}
```

---

## 6. SMART GARDEN

### 6.1 `campus/garden/data` — Doc cam bien

```json
{
  "node_id": "garden-01",
  "zone": "Vuon truong",
  "soil_moisture": 42.5,
  "temperature": 29.4,
  "humidity": 71.2,
  "water_level": 68.0,
  "pump_state": "off",
  "pump_mode": "auto",
  "fan_state": "off",        // v1.2.0: quat thong gio (auto/manual)
  "fan_reason": "auto",      // v1.2.0: auto | manual
  "firmware": "1.0.0",
  "ip": "192.168.1.13",
  "uptime": 86400,
  "free_heap": 180000,
  "rssi": -62,
  "timestamp": "2026-09-26T10:20:00"
}
```

| Truong | Don vi | Khoang |
|---|---|---|
| `soil_moisture` | % | 0-100 |
| `temperature` | °C | -10 .. 80 |
| `humidity` | % | 0-100 |
| `water_level` | % | 0-100 |
| `pump_state` | — | `on` / `off` |
| `pump_mode` | — | `auto` / `manual` |
| `fan_state` | — | `on` / `off` (v1.2.0) |
| `fan_reason` | — | `auto` / `manual` (v1.2.0) |

> **v1.2.0**: đã bỏ `light_intensity` (gỡ cảm biến BH1750 khỏi node). Field này
> vẫn là tùy chọn (nullable) trên backend nên dữ liệu cũ trong DB không bị lỗi.

> Node **v1.2.0** con nhan them lenh `campus/control/garden-01`:
> `{"cmd":"fan","state":"on|off","duration":60}` — bật/tắt quạt thủ công
> (hết `duration` giây quạt quay lại chế độ tự động theo nhiệt độ/độ ẩm).
>
> Master **tu quyet dinh bom**, node chi can bao `pump_state` hien tai.
> `pump_mode` gui len se **ghi de** che do dang luu trong Master — bo qua
> truong nay neu node khong quan ly che do.

### 6.2 `campus/garden/ack` — Xac nhan lenh

Node **phai** tra loi sau khi thuc hien lenh Master gui:

```json
{
  "node_id": "garden-01",
  "pump_state": "on",
  "message": "Da bat bom trong 60s",
  "timestamp": "2026-09-26T10:20:05"
}
```

Master dung ack de dong bo lai trang thai bom (tranh lech trong database).

### 6.3 `campus/garden/alert`

```json
{
  "node_id": "garden-01",
  "level": "critical",
  "code": "PUMP_FAULT",
  "message": "Bom khong chay"
}
```

---

## 6.5 SMART CLASSROOM (mo rong)

### 6.5.1 `campus/classroom/<room>/data` — Node -> Master

Node gui du lieu cam bien / trang thai phong (telemetry moi 5s). Master cap nhat bang
`classroom_states`, publish lai OLED va push WebSocket `classroom.update`.

```json
{
  "node_id": "classroom_a101",
  "room": "A101",
  "light": "on",
  "fan": "off",
  "mode": "auto",
  "air": 42,
  "presence": true,
  "door": "closed",
  "person_near": false,
  "distance_cm": 240,
  "firmware": "2.2.0",
  "ip": "192.168.1.15",
  "timestamp": "2026-09-26T11:35:38"
}
```

> **Luu y:** Master la nguon su that cho noi dung phong (status/mon/GV/si so)
> va ca `temp`/`humidity` (gui xuong node qua topic `display`).
> Telemetry tu node **khong** gui `status`/`subject`/`teacher`/`students` va
> Master bo qua cac truong nay neu co, de khong ghi de noi dung vua set tu
> Dashboard. Node chi hien thi noi dung nhan tu topic `display`.

| Truong | Y nghia |
|---|---|
| `light` / `fan` | Trang thai relay `on` / `off` (den, quat phong hoc) |
| `mode` | `auto` (node tu dieu khien theo cam bien) / `manual` (nguoi dieu khien) |
| `air` | Chi so chat luong khong khi **tuong doi 0-100** tu MQ135 (khong phai ppm) |
| `presence` | PIR co phat hien chuyen dong gan day hoac HC-SR04 thay nguoi o cua |
| `door` | Trang thai cua `open` / `closed` (servo MG996R) |
| `person_near` | HC-SR04 thay nguoi truoc cua (khoang cach <= 120cm) |
| `distance_cm` | Khoang cach truoc cua tinh bang cm (HC-SR04) |

> **Tu dong cua:** node mo cua khi `person_near=true`, tu dong dong sau
> `DOOR_AUTO_CLOSE_MS=8000ms` khong con nguoi. Lenh `door` tu dashboard/voice
> ghi de AUTO trong `MANUAL_TIMEOUT_MS=30 phut`. Master luu `door_state`,
> `distance_cm`, `person_near` vao `classroom_states` va gui WS `classroom.update`.

### 6.5.2 `campus/classroom/<room>/display` — Master -> Node OLED

Master publish **retained** de node nhan duoc ngay ca khi vua khoi dong lai:

```json
{
  "room": "A101",
  "status": "IN_CLASS",
  "subject": "IoT Campus",
  "teacher": "TS. Nguyen Van A",
  "students": "35/40",
  "temp": 28.5,
  "humidity": 65.0,
  "timestamp": "2026-09-26T11:35:38"
}
```

Node subscribe `campus/classroom/a101/display` (QoS 1), cap nhat OLED **ngay**
khi nhan (khong doi chu ky 1s) va render cac dong: trang thai, mon hoc, giang
vien, si so + nhiet do/do am. `temp`/`humidity` chi lay tu Master (web/DB) -
node khong con cam bien DHT22; neu payload khong co thi OLED hien `--`.

### 6.5.3 `campus/classroom/<room>/ack` — Node -> Master/PC (xac nhan lenh)

Node **bat buoc** tra loi moi lenh nhan duoc tren `campus/control/classroom_a101`
(de dashboard + voice web/PC biet ket qua thuc te, khong phai "chao bao" lenh):

```json
{
  "node_id": "classroom_a101",
  "room": "A101",
  "request_id": "vc-1761356000123-456",
  "result": "SUCCESS",
  "cmd": "light",
  "intent": "SET_DEVICE",
  "message": "DA BAT DEN PHONG A101",
  "state": "on",
  "data": {},
  "timestamp": "2026-09-26T11:35:38"
}
```

| Truong | Gia tri | Ghi chu |
|---|---|---|
| `request_id` | string | **Doi chieu** voi lenh gui di — voice web/PC chi nhan ACK trung khop |
| `result` | `SUCCESS` / `FAILED` / `REJECTED` | Node thuc hien xong moi gui; qua 8s khong nhan -> web/PC coi la TIMEOUT |
| `cmd` | `light` / `fan` / `door` / `scene` / `report` / `mode` | Trung voi lenh nhan duoc |
| `intent` | `SET_DEVICE` / `SET_SCENE` / `GET_SENSOR` / `SET_MODE` / `UNKNOWN` | Y dinh da thuc hien |
| `state` | `on` / `off` / `open` / `closed` / scene | Trang thai thuc te sau khi thuc hien |
| `data` | object | Gia tri tra ve voi `cmd=report` (VD `{"temperature": 28.5}`) |

Master ghi log `ControlCommand` + push WebSocket `classroom.voice` (web nhan
ACK tai day, khong can subscribe MQTT). Voi `cmd=scene` va `result=SUCCESS`,
Master cap nhat `classroom_states.status` theo
`state` roi publish lai `display` xuong node (node khong tu bao status).

### 6.5.4 `campus/system/alert` — Canh bao tu node classroom

Node classroom publish canh bao tai cho (flame, khong khi kem) theo
hop tong muc 7.4, kem `subsystem: "classroom"`:

| Ma | Muc do | Dieu kien |
|---|---|---|
| `CLASSROOM_FIRE` | critical | Cam bien lua phat hien (keu lien tuc + LED) |
| `CLASSROOM_AIR_QUALITY` | warning | Chi so khong khi >= 80/100 |

---

## 7. MASTER -> NODE (dieu khien)

### 7.1 `campus/control/<node_id>` — Lenh tong quat

```json
{
  "node_id": "garden-01",
  "cmd": "pump",
  "state": "on",
  "duration": 60,
  "reason": "Do am dat thap (25% < 30%) -> bat bom tuoi",
  "timestamp": "2026-09-26T10:20:00"
}
```

| `cmd` | Them truong | Y nghia |
|---|---|---|
| `pump` | `state` (`on`/`off`), `duration` (giay) | Bat/tat bom tuoi |
| `light` | `state` (`on`/`off`) | Bat/tat den phong hoc (classroom) |
| `fan` | `state` (`on`/`off`) | Bat/tat quat phong hoc (classroom) |
| `door` | `state` (`open`/`closed`, `close` duoc chuan hoa thanh `closed`) | Mo/dong cua bang servo MG996R (classroom); ghi de AUTO 30 phut |
| `scene` | `scene` (`IN_CLASS`/`BREAK`/`EMPTY`/`WAITING`/`MAINTENANCE`) | Doi che do phong (classroom) |
| `report` | `device` (`temperature`/`humidity`/`air`/`light`/`distance`) | Hoi gia tri cam bien (voice web/PC) |
| `mode` | `mode` (`auto`/`manual`) | Doi che do tu dong (classroom) |
| `config` | `mode`, `soil_threshold` | Doi cau hinh Master |
| `reboot` | — | Restart node |

Lenh classroom nen kem `request_id` + `source` (VD `voice_assistant`, `dashboard`)
de node tra `ack` (muc 6.5.3) dung nguoi gui:

```json
{
  "node_id": "classroom_a101",
  "cmd": "light",
  "state": "on",
  "request_id": "vc-1761356000123-456",
  "source": "voice_assistant",
  "intent": "SET_DEVICE",
  "timestamp": "2026-09-26T11:35:38"
}
```

**Vong lam giong noi (voice loop)** — web la duong chinh, PC client con la tuy chon:

```
  [WEB] mic -> Web Speech API (vi-VN) -> parseVoiceIntent ----+
                                                              +--> publish campus/control/classroom_a101
  [PC]  mic -> Vosk STT -> parse_intent ---------------------+     {cmd, state, scene/device, request_id,
                                                                   source: "voice_assistant"}
     v
   [NODE ESP32] thuc hien (relay/servo cua/scene/doc cam bien)
      |  OLED popup "DANG XU LY" -> "DA MO CUA" / "DA BAT DEN" + buzzer (source == "voice_assistant")
     |  publish campus/classroom/a101/ack  {result, request_id, message, data}
     v
  [WEB] doi ACK 8s qua WS classroom.voice -> hien ket qua + speechSynthesis
  [PC]  doi ACK 8s qua MQTT -> pyttsx3 noi "Da bat den phong hoc A101."
  [MASTER] nghe ack -> log ControlCommand + push WS classroom.voice -> dashboard + web
```

Web goi `POST /api/nodes/classroom_a101/command` (filter `request_id` o client);
backend publish MQTT va day ACK ve WS. Giao thuc MQTT/oLED khong doi giua web va PC.

### 7.2 Node phai tra `ack` sau lenh `pump`

Khong tra ack, Master va Dashboard se hien thiet bi "online" nhung bom
khong chay — canh bao sai.

### 7.3 `campus/control` (node -> Master)

Node gui khi can Master can thi:

```json
{
  "node_id": "garden-01",
  "cmd": "reboot",
  "reason": "Loi cam bien DHT22, tu khoi dong lai"
}
```

Master chi **ghi nhat ky + hien thi** tren Dashboard, khong tu hieu lenh.

### 7.4 `campus/system/alert` — Canh bao chung

```json
{
  "node_id": "master",
  "level": "warning",
  "code": "LOW_MEMORY",
  "message": "Free heap con 20KB"
}
```

---

## 8. Ma canh bao Master sinh ra

Master **tu sinh** canh bao, node khong can gui:

| Ma | Muc do | Nguon |
|---|---|---|
| `PARKING_DENIED` | warning | Xe khong hop le |
| `PARKING_UNKNOWN_RFID` | info | RFID chua dang ky |
| `PARKING_NEARLY_FULL` | warning | Bai >= 90% |
| `POOL_DENIED_HEIGHT` | warning | Chieu cao khong dat nguong (ma tong hop `POOL_ALERT`) |
| `POOL_UNKNOWN_RFID` | info | The ho boi chua dang ky |
| `POOL_SPRAYER_FAULT` | warning | Voi phun bao loi / khong xac nhan trang thai |
| `GARDEN_LOW_WATER` | critical | Muc nuoc <= 25% |
| `GARDEN_SOIL_CRITICAL` | critical | Do am dat <= 10% |
| `GARDEN_TEMP_HIGH` | warning | Nhiet do >= 38°C |
| `GARDEN_WATER_OVERFLOW` | info | Muc nuoc >= 85% |
| `CLASSROOM_FIRE` | critical | Cam bien lua phong hoc (node gui) |
| `CLASSROOM_AIR_QUALITY` | warning | Chi so khong khi phong hoc >= 80/100 (node gui) |
| `SYSTEM_NODE_OFFLINE` | critical | Mat heartbeat > 90s |

Moi ma canh bao chi ghi **1 lan** trong khoang chong trung (60s - 600s) de tranh spam.

---

## 9. Vi du trien khai ESP32

```cpp
#include <WiFi.h>
#include <PubSubClient.h>

WiFiClient   net;
PubSubClient mqtt(net);

void setupWiFi() {
  WiFi.begin("TEN_WIFI", "MAT_KHAU");
  while (WiFi.status() != WL_CONNECTED) delay(500);
}

void onMqttMessage(char* topic, byte* payload, unsigned int len) {
  String msg;
  for (unsigned int i = 0; i < len; i++) msg += (char)payload[i];

  if (String(topic) == "campus/control/garden-01") {
    // Phan tinh JSON: {"cmd":"pump","state":"on","duration":60}
    if (msg.indexOf("\"cmd\":\"pump\"") >= 0) {
      bool turnOn = msg.indexOf("\"state\":\"on\"") >= 0;
      digitalWrite(PUMP_PIN, turnOn ? HIGH : LOW);
      pumpUntil = millis() + 60000;          // tu tat sau 60s

      // BAT BUOC: tra ack
      char ack[160];
      snprintf(ack, sizeof(ack),
        "{\"node_id\":\"garden-01\",\"pump_state\":\"%s\","
        "\"message\":\"Da thuc hien lenh pump\",\"timestamp\":\"%s\"}",
        turnOn ? "on" : "off", nowIso().c_str());
      mqtt.publish("campus/garden/ack", ack, true);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PUMP_PIN, OUTPUT);
  setupWiFi();
  mqtt.setServer("192.168.1.100", 1883);
  mqtt.setCallback(onMqttMessage);
  mqtt.connect("garden-01");

  // Buoc 1: dang ky (retain)
  mqtt.publish("campus/garden/register", registerJson, true);
  mqtt.subscribe("campus/control/garden-01");

  lastHeartbeat = 0;
  lastData     = 0;
}

void loop() {
  mqtt.loop();

  // Buoc 2: heartbeat moi 6 giay
  if (millis() - lastHeartbeat > 6000) {
    lastHeartbeat = millis();
    mqtt.publish("campus/nodes/garden-01/status", statusJson, true);
  }

  // Buoc 3: du lieu moi 10 giay
  if (millis() - lastData > 10000) {
    lastData = millis();
    mqtt.publish("campus/garden/data", sensorJson);   // khong retain
  }
}
```

---

## 10. Kiem tra nhanh khong co phan cung

```bash
# 1. Theo doi toan bo traffic
mosquitto_sub -h 127.0.0.1 -t "campus/#" -v

# 2. Gia lap node garden
mosquitto_pub -h 127.0.0.1 -t "campus/garden/register" -q 1 -r ^
  -m "{\"node_id\":\"test-01\",\"name\":\"Test\",\"role\":\"garden\"}"

# 3. Gia lap doc cam bien (canh bao nhieu se xuat hien)
mosquitto_pub -h 127.0.0.1 -t "campus/garden/data" -q 1 ^
  -m "{\"node_id\":\"test-01\",\"soil_moisture\":20,\"temperature\":40,\"water_level\":15}"

# 4. Xem Master co quyet dinh tuoi khong
mosquitto_sub -h 127.0.0.1 -t "campus/control/test-01" -v
```

Dashboard se hien thi node `test-01` online, canh bao muc critical, va
Master tu gui lenh `pump`.

---

## 11. ESP-NOW fallback (kien truc lai, master_01 <-> node)

Ngoai MQTT, hệ thống có kênh dự phòng **ESP-NOW theo MAC** giữa gateway
ESP (`firmware/master_01/`) và các node. Kích hoạt khi **mất MQTT ≥ 30s nhưng
WiFi/router còn sống** (broker chết, WAN đứt): gateway tự điều phối node, khi
MQTT quay lại thì trả quyền ngay cho backend.

### 11.0 Cập nhật v2 (2026-12-22) — đồng bộ offline cho cả 6 board

- `espnow_protocol.h` **ver 2**: thêm `ECMD_BUZZER (0x06)` và gói **`espnow_alert_t`**
  (86 byte, type `0x82`, node **broadcast** khi mất MQTT: `level, code[16], message[64]`).
- Ý nghĩa `espnow_state_t` theo từng board: garden (bơm/quạt/đất/nước), parking-01
  (bãi đầy, số xe, IR cổng), parking-02 (khí, alarm), pool-01 (vòi sen, bơm PWM, mực nước),
  classroom (đèn, quạt, chỉ số KK, khoảng cách).
- 5 node đăng ký trong `PEERS` của master (`garden-01 · classroom_a101 · parking-01 ·
  parking-02 · pool-01`). Node trả lời về MAC người gửi — nhớ `esp_now_add_peer` trước khi gửi.
- Sự kiện quan trọng (parking entry/exit/alert, pool entry, alert parking-02) được node
  lưu hàng đợi RAM khi mất mạng và gửi bù khi MQTT trở lại; alert parking-02 còn phát
  ESP-NOW cho gateway nhận (và gateway mirror còi cháy tới parking-01, bù alert lên
  `campus/parking/alert` khi có mạng). Chi tiết: `PROMPT_DONG_BO_OFFLINE_6_BOARD.md`.

### 11.1 Định danh và giới hạn

| Đặc tính | Giá trị |
|---|---|
| Địa chỉ | **MAC 6 byte** (khác MQTT dùng `node_id`) — master khai bảng `PEERS` trong `config.local.h`; node **tra loi ve MAC nguoi gui** nên không cần biết MAC master |
| Gói | nhị phân, 12 byte (lệnh) / 28 byte (trả lời) — dưới trần 250 byte của ESP-NOW |
| Kênh | kenh cua router chung (cả 2 bên cùng SSID) — không cấu hình gì thêm |
| Tin cậy | unicast có ACK tầng MAC; **không có retain/QoS/topic** — seq để lọc gói trùng |
| Phạm vi | node phải nằm trong tầm sóng của gateway (trong nhà ~20–50m) |

### 11.2 Gói lệnh `espnow_cmd_t` (master → node, 12 byte)

| Trường | Ý nghĩa |
|---|---|
| `magic=0xC5`, `ver=1` | bắt buộc, gói sai bị bỏ qua |
| `cmd` | `0x01 PING`, `0x02 GET_STATE`, `0x03 PUMP`, `0x04 FAN`, `0x05 REBOOT` |
| `state` | 0 = off, 1 = on (cho PUMP/FAN) |
| `dur_s` | hen gio tự tắt (giây), 0 = dùng mặc định của node |
| `seq` | số thứ tự — node bỏ qua seq lặp lại |

### 11.3 Gói trả lời `espnow_state_t` (node → master, 28 byte)

| Trường | Ý nghĩa |
|---|---|
| `type=0x81` | state reply |
| `pump`, `fan` | trạng thái relay hiện tại 0/1 |
| `flags` | bit0 `DHT_OK`, bit1 `IR` |
| `soil`, `temp`, `hum`, `water` | float — `-1` = không có dữ liệu, temp lỗi = `-1000` |
| `seq` | seq của lệnh được trả lời |

### 11.4 Quy tắc an toàn giữ nguyên trên kênh ESP-NOW

- `PUMP on` bị **từ chối** khi `water <= 25%` (node trả state kèm pump=off).
- `dur_s` bị kẹp theo `PUMP_MAX_SECONDS` / `FAN_MANUAL_MAX_S` của node.
- Node vẫn tự chạy an toàn riêng (auto tắt bơm hết giờ, auto quạt theo DHT) —
  gateway offline chỉ là người điều phối thêm, không phải nguồn sống duy nhất.

### 11.5 Trách nhiệm khi offline — ai quyết gì

| Việc | Ai quyết khi mất MQTT |
|---|---|
| Tưới garden | **gateway ESP-NOW** (rules mirror của auto-irrigation backend) |
| Quạt thông gió | **tự tại node** (auto theo DHT, luôn chạy kể cả online) |
| Cảnh báo | gateway in Serial; node lưu trạng thái, khi MQTT hồi phục telemetry bù lại |
| Web/DB | không cập nhật được (mất Internet) — lịch sử lệnh offline chỉ nằm ở Serial gateway |

---

*Chi tiết REST API cho Dashboard: xem [`API.md`](API.md).*
