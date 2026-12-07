# Ke hoach kiem thu - Smart Campus AIoT Master

Ke hoach kiem thu cho phan Master, chia theo 3 phan he chinh (parking, pool,
garden) + phan he mo rong classroom + he thong.
Muc tieu: chung minh phan Master ** dung chuc nang, on dinh va co the bao ve**.

> Tong cong: **111 test case** trong 9 nhom (muc do `A` = thuong, `B` = bien).

| Ky hieu | Y nghia |
|---|---|
| **TC** | Test case |
| **T** | Pass / Fail |
| **A** | Thong thuong (pass) |
| **B** | Bien (chu xu ly) |
| **X** | Loi |

---

## 1. moi truong kiem thu

| Thanh phan | Cau hinh kiem thu |
|---|---|
| Master | Python 3.11, FastAPI 0.115, uvicorn |
| Database | MySQL 8.0, `campus_iot` |
| Broker | Mosquitto 2.0, `127.0.0.1:1883` |
| Client | Cac mach ESP32 that (classroom_a101, garden-01, parking-01, pool-01) + `mosquitto_pub/sub` |
| Giao dien | Chrome + DevTools (WebSocket) |

> Kiem thu chay tren **may dev** va cac **mach ESP32 that** trong LAN rieng
> (hoac EMQX Cloud). Khong dung may co du lieu that.

---

## 2. Kiem thu chung nang

### 2.1 Khoi dong he thong

| TC | Mo ta | Buoc thuc hien | Ky vong | K |
|---|---|---|---|---|
| TC-01 | Master khoi dong du | Chay `python run.py` | Log "Master da khoi dong", khong loi | A |
| TC-02 | Tao database tu dong | Xoa DB, chay lai voi `AUTO_CREATE_TABLES=true` | 12 bang duoc tao | A |
| TC-03 | Nap du lieu mau | `python tools/init_db.py` | 12 user, 7 node, 2 cau hinh tuoi, 30 log ho boi, 20 log voi phun, 200 ban ghi moi truong, 1 canh bao, 1 classroom (status `WAITING`, cua `closed`) | A |
| TC-04 | Tai ve frontend | Mo `http://127.0.0.1:3000`, dang nhap admin | 8 module chuan + Smart Classroom hien day du | A |
| TC-05 | WebSocket | DevTools > Network > WS | `/ws` trang thai `101 Switching Protocols` | A |
| TC-06 | Reconnect khi mat MQTT | Tat Mosquitto, mo lai sau 10s | Dashboard bao mat, Master tu ket noi lai | B |
| TC-07 | Master dung khi mat DB | `Stop-Service MySQL` | `/api/health` tra `degraded`, khong crash | B |

### 2.2 Registry & heartbeat

| TC | Mo ta | Buoc thuc hien | Ky vong | K |
|---|---|---|---|---|
| TC-10 | Dang ky node moi | Publish `campus/expansion/register` | Node xuat hien trong `/api/nodes` sau <2s | A |
| TC-11 | Node online | Cap nguon mach that | `status=online`, `last_seen` cap nhat moi 6s | A |
| TC-12 | Phat hien offline | Ngat nguon mach, **doi >90s** | `status=offline` + canh bao `SYSTEM_NODE_OFFLINE` | A |
| TC-13 | Khong can restart | Publish dang ky khi Master dang chay | Node moi duoc nhan ngay | A |
| TC-14 | Node gui payload loi | Publish JSON khong hop le | Master log loi, khong crash | B |
| TC-15 | Topic la | Publish topic ngoai `campus/*` | Bo qua qua, khong bao loi | A |

### 2.3 REST API

| TC | Mo ta | Ky vong | K |
|---|---|---|---|
| TC-20 | `GET /api/system/status` | Tra day du counts + mqtt stats | A |
| TC-21 | `GET /api/health` | `{status:"ok", database:true, mqtt:true}` | A |
| TC-22 | Phan trang | `/api/parking/logs?limit=5&offset=0` | `items` <= 5, `total` dung | A |
| TC-23 | Loc khong co ket qua | `?event=xxx` | `items: []`, khong loi 500 | A |
| TC-24 | Tham so lien | `?limit=9999` | `422 Unprocessable Entity` | A |
| TC-25 | Thieu tham so | `POST /api/garden/control` khong `node_id` | `422` | A |
| TC-26 | Resource khong ton tai | `GET`-route sai id | `404` kem thong diep | A |
| TC-27 | Dang nhap JWT | `POST /api/auth/login` admin/mac dinh | Tra `access_token`, `token_type=bearer` | A |
| TC-28 | Sai mat khau / het han | Dang nhap sai; goi `/api/auth/me` khong token | `401` ca 2 truong hop | A |
| TC-29 | `delete` alert | `DELETE /api/alerts/{id}` | Alert bien mat | A |
| TC-30 | Rate / payload lon | `limit=500` | Tra du, khong treo | B |

---

## 3. Kiem thu Smart Parking

| TC | Mo ta | Buoc thuc hien | Ky vong | K |
|---|---|---|---|---|
| TC-40 | Xe vao hop le | Publish `entry`, RFID co trong `users` | `parking_logs` +1, Dashboard dong moi | A |
| TC-41 | Xe ra tinh phi | Publish `exit` cung bien so | `duration_minutes` + `fee` > 0 | A |
| TC-42 | Tinh phi dung | Vao 08:00, ra 11:30, `FEE_PER_HOUR=5000` | `fee = 17500` (3.5h x 5000) | A |
| TC-43 | Xe ra khong co phien vao | Publish `exit` bien so la | `note` ghi "khong co phien vao tuong ung", `fee=0` | B |
| TC-44 | Xe tu choi | `auth_result: "denied"` | Canh bao `PARKING_DENIED` | A |
| TC-45 | RFID chua dang ky | RFID la (`DEADBEEF`) | Canh bao `PARKING_UNKNOWN_RFID` | A |
| TC-46 | Bai xe sap day | Doi `.env`: `PARKING_CAPACITY=5`, restart Master, cho 6 xe vao | Canh bao `PARKING_NEARLY_FULL` (nguong 90%) | B |
| TC-47 | Khop RFID + bien so | Entry RFID A, exit bien so | Master gan dung `user_id` | A |
| TC-48 | Gia tri null | Gui `plate_number: null` | Khong loi, ghi `null` | B |
| TC-49 | Trung su kien | Gui 2 `entry` giong nhau | Van ghi 2 dong (khong chong trung — **gia tri nghiem thu**) | B |

---

## 4. Kiem thu Smart Swimming Pool

| TC | Mo ta | Buoc thuc hien | Ky vong | K |
|---|---|---|---|---|
| TC-50 | Vao ho nho hop le | Publish `pool/entry`, `height_cm=125`, `pool_type=small` | `swimming_pool_logs` +1, `access_result=granted`, cua `open` | A |
| TC-51 | Vao ho lon hop le | `height_cm=165`, `pool_type=large` | `granted`, WS `pool.entry` | A |
| TC-52 | Tu choi ho nho | `height_cm=118`, `pool_type=small` | `denied_height`, cua `closed`, canh bao `POOL_DENIED_HEIGHT` | A |
| TC-53 | Tu choi ho lon | `height_cm=155`, `pool_type=large` | `denied_height`, `min_required_cm=160` | A |
| TC-54 | Gia tri bien nguong | `height_cm=120` small / `160` large | Van **granted** (so sanh `>=`) | A |
| TC-55 | Thieu chieu cao | Bo `height_cm` khoi payload | Master log loi, khong crash, khong ghi log sai | B |
| TC-56 | Sai pool_type | `pool_type="xlarge"` | Mac dinh `small` (120cm), ghi log co ghi chu | B |
| TC-57 | RFID la | `rfid_uid="UNKNOWN"` | Van ghi log, canh bao `POOL_UNKNOWN_RFID` (info) | A |
| TC-57b | Co nguoi -> bat voi phun | Publish `pool/shower person_detected=true` | `shower_system_logs` +1, `sprayer_state=on`, WS `pool.shower` | A |
| TC-58 | Het nguoi -> tat voi phun | `person_detected=false` | `sprayer_state=off`, rule tu dong khong ghi de manual | A |
| TC-59 | Che do manual | `trigger_mode=manual`, `sprayer_state=on`, het nguoi | Giu `on`, khong tu tat | B |
| TC-60 | Dieu khien tu API | `POST /api/pool/control {gate:"open",sprayer:"on"}` co JWT | Publish `campus/control/pool-01`, `delivered=true`, `control_commands` +1 | A |
| TC-61 | Thieu JWT | Goi `/api/pool/control` khong token | `401` | A |
| TC-62 | Thieu ca gate va sprayer | Body `{}` | `422` | A |
| TC-63 | Tong quan ho boi | `GET /api/pool/summary` sau khi node pool-01 gui du lieu | `entries_today`, `denied_today`, `sprayer_state` khop DB | A |

---

## 5. Kiem thu Smart Garden

| TC | Mo ta | Du lieu gui | Ky vong | K |
|---|---|---|---|---|
| TC-70 | Luu doc cam bien | `soil: 45, temp: 28` | `garden_logs` +1 | A |
| TC-71 | Bat bom khi dat thap | `soil: 25, water: 70` | Master publish `campus/control/*` lenh `pump state=on` | A |
| TC-72 | Tat bom khi dat du | `soil: 65, water: 70` (bom dang on) | Lenh `pump state=off` | A |
| TC-73 | Het nuoc -> dung bom | `water: 15` (bom dang on) | Master **dung bom** + canh bao `GARDEN_LOW_WATER` | A |
| TC-74 | Han muc thoi gian | Bom chay > 60s | Tu tat + log "Da toi da 60s" | A |
| TC-75 | Cooldown | Vua tat bom, gui lai ngay | `action=hold`, "Cho nghi Ns" | A |
| TC-76 | Che do manual | `mode=manual`, `soil: 20` | **Khong** gui lenh bom | A |
| TC-77 | Nuoc tran | `water: 90` | Canh bao `GARDEN_WATER_OVERFLOW` | A |
| TC-78 | Nhiet do cao | `temperature: 40` | Canh bao `GARDEN_TEMP_HIGH` | A |
| TC-79 | Dat nguy hiem | `soil: 8` | Canh bao `GARDEN_SOIL_CRITICAL` | A |
| TC-80 | Sensor loi | `soil: null` | `action=hold`, "Khong doc duoc do am dat" | B |
| TC-81 | Dong bo ack | Gui `campus/garden/ack state=on` | `garden_nodes.pump_state="on"` | A |
| TC-82 | Dieu khien tu Dashboard | `POST /api/garden/control pump=on` | Master publish lenh, node bao ve | A |
| TC-83 | Bieu do 24h | `GET /api/garden/history?hours=24` | Du lieu tang dan thoi gian | A |

### Bang tong hop decision engine

| Do am dat | Muc nuoc | Bom hien tai | `action` |
|---|---|---|---|
| 25% | 70% | off | `on` — bat bom tuoi |
| 45% | 70% | off | `hold` — dat nguong |
| 65% | 70% | off | `hold` — dat nguong |
| 45% | 70% | on | `hold` — bom dang chay |
| 65% | 70% | on | `off` — dat toi da |
| 25% | 70% | on | `on` — **hold**, dang chay |
| 25% | **15%** | on | `off` — het nuoc, **uu tien cao nhat** |
| 25% | **15%** | off | `hold` — khong toi, thieu nuoc |
| bat ky | bat ky | bat ky | `hold` — che do manual |

---

## 6. Kiem thu Smart Classroom

| TC | Mo ta | Du lieu / buoc | Ky vong | K |
|---|---|---|---|---|
| TC-130 | Luu telemetry | Publish `classroom/a101/data` day du | `classroom_states` cap nhat, WS `classroom.update` | A |
| TC-131 | Hien thi OLED | Publish `data` | Master publish retained `classroom/a101/display` | A |
| TC-132 | Bat den qua API | `POST /api/classroom/A101/device {device:light,state:on}` | Lenh toi `campus/control/classroom_a101`, `delivered=true` | A |
| TC-133 | Bat/tat quat | `device:fan, state:off` | Node nhan, tra ACK, dashboard doi trang thai | A |
| TC-134 | Doi che do | `{mode:"manual"}` | Node chuyen `manual`, ACK `cmd=mode` | A |
| TC-135 | Device sai | `{device:"pump"}` | `422` (pattern `light|fan|door|mode`) | B |
| TC-136 | State sai | `{device:"light", state:"1"}` | `422` | B |
| TC-137 | Phong chua ton tai | `POST /api/classroom/Z999/device` | Tu tao phong `WAITING`, lenh duoc gui (`delivered=true`) | B |
| TC-138 | ACK thanh cong | Publish `classroom/a101/ack result=SUCCESS` | Log `ControlCommand command=ack:*`, WS `classroom.voice` | A |
| TC-139 | ACK that bai | `result=FAILED` | Van log, WS day nguyen `result` (khong bao thanh cong) | B |
| TC-140 | Phat hien nguoi truoc cua | Publish `classroom/a101/data {person_near:true, distance_cm:95}` | `person_near=true`, `distance_cm=95`, servo MG996R quay 90° (`door=open`), WS `classroom.update` | A |
| TC-141 | Nguoi roi khoi cua | Publish `person_near:false, distance_cm:250` | Sau `DOOR_AUTO_CLOSE_MS=8000` cua dong (`door=closed`) | A |
| TC-142 | Mo cua bang API/voice | `{device:"door",state:"open"}` hoac noi "Mo cua" | Lenh toi node, ACK `cmd=door`, `state=open`, OLED popup `DA MO CUA`, `door_state=open` | A |
| TC-143 | Dong cua (alias close) | `{device:"door",state:"close"}` | Master chuan hoa `closed`, node ACK `state=closed`, `door_state=closed` | A |
| TC-144 | Ghi de AUTO cua | Gui lenh `door` khi dang `mode=auto`, roi bat/tat `person_near` | Trang thai cua giu nguyen trong `MANUAL_TIMEOUT_MS=30 phut`; den/quat van chay auto | B |
| TC-145 | Doc khoang cach loi | Publish `classroom/a101/data {distance_cm:"abc"}` | Khong crash, giu gia tri cu/`null`, telemetry van tiep tuc | B |
| TC-146 | Voice web (mic) | Smart Classroom > **Noi lenh** > "bat den" (hoac **Gui loi noi**/*Gui chu*) | ACK SUCCESS, hien ket qua + TTS; PC `--text` van hoat dong | A |
| TC-147 | Voice timeout | Ngat nguon node roi ra lenh (web hoac PC) | Sau 8s bao `TIMEOUT`, **khong** bao thanh cong | B |
| TC-148 | Voice hieu sai | Noi/go `xyzabc` | Tra loi "Chua hieu", khong gui lenh | B |
| TC-149 | Canh bao phong hoc | Publish flame / chi so khong khi cao | `CLASSROOM_FIRE` critical / `CLASSROOM_AIR_QUALITY` | A |

### Bang tong hop logic tu dong phong hoc

Den/quat (chi chay khi `device_mode=auto`):

| PIR (co nguoi) | Air | Den | Quat |
|---|---|---|---|
| khong (qua 60s) | bat ky | `off` | theo nguong ben duoi |
| co | bat ky | `on` | theo nguong ben duoi |
| bat ky | `>= 60` | theo PIR | bat |
| bat ky | `<= 50` | theo PIR | tat |
| bat ky | 50 < air < 60 | theo PIR | giu trang thai cu (hysteresis) |

Cua (do `person_near` tu HC-SR04, doc lap `device_mode`; tru khi `MAINTENANCE`):

| person_near | Cua (MG996R) |
|---|---|
| `true` (<= 120cm) | `open` |
| `false` | `closed` sau `DOOR_AUTO_CLOSE_MS=8000ms` |

> Che do `manual` bo qua logic den/quat cho den khi het `MANUAL_TIMEOUT_MS=30
> phut` hoac nguoi dung doi lai `auto`; `MAINTENANCE` dung tu dong hoa hoan toan.
> Lenh `door` giu trang thai cua rieng trong 30 phut, khong doi che do den/quat.

---

## 7. Kiem thu Alert Center

| TC | Mo ta | Ky vong | K |
|---|---|---|---|
| TC-90 | Sinh canh bao | Trigger nhieu dieu kien | `alerts` +1, WebSocket day `alert.new` | A |
| TC-91 | Chong spam | Trigger 10 lan trong 1 phut | Chi **1** ban ghi cho moi ma canh bao | A |
| TC-91b | Xac nhan mo khoa | `ack` canh bao, roi trigger lai | Canh bao moi duoc ghi (chi dem canh bao **chua ack**) | A |
| TC-92 | 3 muc do | critical / warning / info | Dung `level`, mau dung | A |
| TC-93 | Xac nhan | `POST /alerts/{id}/ack` | `acknowledged=true` + thoi gian | A |
| TC-94 | Xac nhan hang loat | `POST /alerts/ack-all` | Tra so da xu ly | A |
| TC-95 | Loc | `?level=critical` | Chi tra critical | A |
| TC-96 | Thong ke | `counts` | `unacknowledged` khop so dong chua ack | A |
| TC-97 | Dashboard realtime | Canh bao moi | Toast + dong feed ngay lap tuc | A |

> **Khoang chong trung** (theo ma canh bao): `PARKING_DENIED` 60s ·
> `PARKING_UNKNOWN_RFID` / `POOL_UNKNOWN_RFID` 180s · canh bao `garden` va
> `SYSTEM_NODE_OFFLINE` 300s · `POOL_DENIED_HEIGHT` 600s ·
> `POOL_SPRAYER_FAULT` khong khoang.

---

## 8. Kiem thu mo rong

| TC | Mo ta | Ky vong | K |
|---|---|---|---|
| TC-100 | Node expansion | Publish `campus/expansion/register` | Node duoc gan `role=expansion` | A |
| TC-101 | Va vong lap | Master publish `campus/control/<id>` | Master **khong** nhan lai lenh cua minh | A |
| TC-102 | Dang ky pool mat khi restart | Publish `campus/pool/register` `retain=true`, restart Master | Node `pool-01` van co trong `/api/nodes` | A |
| TC-103 | 2 parking song song | Publish tu `parking-01` va `parking-02` | Ca 2 duoc ghi nhan | A |
| TC-104 | Nhieu zone garden | 2 zone, doc ca 2 | Dashboard hien 2 hang control | A |

---

## 9. Kiem thu tai nguyen

| TC | Mo ta | Ky vong | K |
|---|---|---|---|
| TC-110 | MQTT mat khi dang chay | Restart broker giua chung | Master reconnect, khong mat du lieu | A |
| TC-111 | Node gui tin trung lap | Publish 2 lan cung noi dung | 2 ban ghi (khong chong trung) — **gia tri nghiem thu** | A |
| TC-112 | JSON hong | Publish `"{bad json"` | Master log canh bao, khong crash | A |
| TC-113 | Payload rong | Publish `{}` | Ghi ban ghi it nhat, khong loi | A |
| TC-114 | Gia tri rat lon | `temperature: 99999` | Ghi duoc, canh bao critical | B |
| TC-115 | Gia tri am | `temperature: -50` | Ghi duoc, khong loi | B |
| TC-116 | Dong 2 dashboard | Mo 2 tab | Ca 2 nhan realtime, `dashboards_connected=2` | A |
| TC-117 | Tab nho | Thu nho 320px | Layout khong vo, bieu do ve lai | B |
| TC-118 | Mat ket noi WS | Tat WiFi | Tu reconnect, polling du phong | B |

---

## 10. Kiem thu hieu nang

| TC | Mo ta | Ky vong | K |
|---|---|---|---|
| TC-120 | 4 core + expansion, 10s/chu ky | Master chay on dinh | CPU < 15%, RAM < 400MB | B |
| TC-121 | 10.000 ban ghi garden | Insert xong | `/api/garden/history` < 500ms | B |
| TC-122 | 200 ban ghi parking | Insert xong | `/api/parking/logs` < 300ms | B |
| TC-123 | 20 dashboard WS | Mo 20 tab cung mot luc | Khong loi, van realtime, RAM < 600MB | B |
| TC-124 | Chay 24h | Khong ro dong | Khong ton tai mem | B |

---

## 11. Che do ghi nhan phien ban ve

> Phien ban ve **KHONG** sua code. Thu tu uu tien xu ly: **Kiem thu chuc nang**
> -> **Kiem thu bien** -> **Kiem thu tai nguyen**.

### P1 — Chan do hoat dong (blocker)

| Loi | Test |
|---|---|
| Master khong khoi dong | TC-01 |
| Master khong connect MySQL | TC-03, TC-07 |
| Du lieu khong duoc ghi vao DB | TC-40, TC-50, TC-70 |
| Tu choi chieu cao ho boi sai | TC-52, TC-53, TC-54 |
| Voi phun khong bat/tat theo nguoi | TC-57b, TC-58 |
| Bom tuoi khong hoat dong | TC-71, TC-72 |
| Khong tinh phi gui xe | TC-41, TC-42 |
| Ghep phien gui xe sai / tinh phi sai | TC-41, TC-42, TC-43 |
| Lenh dieu khien pool khong toi node | TC-60 |
| Node moi khong duoc dang ky | TC-10 |
| WebSocket hong | TC-05, TC-97 |
| Dashboard loi khi mo | TC-04 |
| Lenh classroom khong toi node / khong co ACK | TC-132, TC-138 |
| Voice bao thanh cong khi node khong phan hoi | TC-147 |

### P2 — Chuc nang sai

| Loi | Test |
|---|---|
| Canh bao sai muc do | TC-92 |
| Canh bao lap lai lien tuc | TC-91 |
| Thieu canh bao | TC-90 |
| Node offline khong canh bao | TC-12 |
| Khop phien giu xe sai | TC-43, TC-47 |
| Che do manual van bi tu dieu khien | TC-76 |
| Bieu do sai / khong ve | TC-83, TC-117 |
| Phan trang sai | TC-22 |
| Cua khong mo khi co nguoi | TC-140 |
| Cua dong sai thoi diem / khong ghi de lenh tay | TC-141, TC-144 |
| trang thai cua sai sau ACK | TC-142, TC-143 |

### P3 — Cham

| Loi | Test |
|---|---|
| Giao dien lag | TC-121, TC-122 |
| Dashboard tre khi nhieu du lieu | TC-120 |
| Memory tang dan | TC-124 |

### P4 — Lam dep

| Loi | Test |
|---|---|
| Sai chinh ta | — |
| Hien thi chua can bang | — |
| Layout vo o man hinh nho | TC-117 |

---

## 12. Danh sach kiem thu thu cong nhanh (5 phut)

Dung khi het thoi gian hoac thay may. Chuan bi: backend + cac mach that da nap
firmware va cap nguon.

```bash
# Terminal 1
python run.py

# Terminal 2: frontend
cd smart_campus && npm run dev
```

| # | Buoc | Ky vong |
|---|---|---|
| 1 | Mo `http://127.0.0.1:3000`, dang nhap admin | 8 module chuan + Smart Classroom, cham xanh |
| 2 | Doi 30s sau khi cap nguon mach | Node online, co telemetry tu cam bien that |
| 3 | Tab "Thiet bi & Master" | Cac node core dang co mach that `online` (+ expansion neu co) |
| 4 | Tab "Alert Center" | Canh bao `GARDEN_LOW_WATER` |
| 5 | `curl /api/health` | `{status:"ok", ...}` |
| 6 | `mosquitto_sub -t "campus/#" -v` | Traffic chay lien tuc |
| 7 | `curl /api/garden/nodes` | 2 zone, mode `auto` |
| 8 | DOI 60s | Bom tuoi bat/tat theo do am dat |
| 9 | `curl /api/control/log` | Co lenh `auto-irrigation` |
| 10 | Bam nut **Den** tren the Classroom | Relay doi trang thai, Voice feed co dong moi |
| 11 | Vao Smart Classroom > **Noi lenh** > "bat den" | ACK SUCCESS hien o the voice + TTS; OLED popup voice |
| 12 | Ngat nguon 1 mach, doi 90s | Node do `offline` + canh bao critical |

---

## 13. Ghi chu nghiep thuc

1. **He thong khong con simulator**: moi test can mach that hoac
   `mosquitto_pub` gia lap payload. Khi thay code Master, uu tien test bang
   payload MQTT that tu firmware.
2. **Test bien truoc canh bao**: nhieu loi "chac chan" chi xuat hien o
   `level=critical` (het nuoc, mat node).
3. **Kiem tra log Master** khi test that bai — co `[ALERT]` va stack trace
   day du (khong mat thong tin).
4. **`--drop` truoc moi phien lon** de tranh du lieu cu lam sai so lieu.
5. **Luon chup man hinh Dashboard** cho bao cao — la bang chung chay thuc.

---

*Nen bo sung them bang mo ta mau cua nhom ESP32 truoc khi bao ve
(chuc nang doc cam bien, doc RFID, nhan dien bien so) — phan nay
khong thuoc repo Master.*
