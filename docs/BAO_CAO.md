# Nguyen lieu viet bao cao - Smart Campus AIoT Master

> Tai lieu nay gom **san** nhung doan co the dua thang vao bao cao.
> Cau truc theo **bao cao do an tot nghiep**, dung ngon ngu **khong dau**
> de khop phong chu khi in.
>
> Do dai goi y: ~25-35 trang A4 cho phan Master.

---

## Muc luc tai lieu nay

1. [Mo ta du an](#1-mo-ta-du-an)
2. [Muc tieu & pham vi](#2-muc-tieu--pham-vi)
3. [Kien truc he thong](#3-kien-truc-he-thong)
4. [Co so ly thuyet](#4-co-so-ly-thuyet)
5. [Thiet bi & giao thuc MQTT](#5-thiet-bi--giao-thuc-mqtt)
6. [CSDL](#6-csdl)
7. [Thuat toan tu dong hoa](#7-thuat-toan-tu-dong-hoa)
8. [Giao dien Web](#8-giao-dien-web)
9. [Bao mat](#9-bao-mat)
10. [Kiem thu](#10-kiem-thu)
11. [Ket qua & huong phat trien](#11-ket-qua--huong-phat-trien)
12. [Tai lieu tham khao](#12-tai-lieu-tham-khao)

---

## 1. Mo ta du an

### 1.1 Tom tat

Ung dung **Internet of Things** (IoT) cho **co do** dat, dung nhu mot
**he sinh thai thong minh** gom nhieu phan he chay song song va dung
chung mot trung tam dieu phoi. He thong thu thap du lieu tu cam bien
mien phi trien khai tai cac khu vuc **khong ket noi day cap**, xu ly
tai mot may chu trung tam, va giao dien cho nguoi quan tri.

### 1.2 Van de duoc giai quyet

| Van de | Hien truong | Cach giai quyet cua de tai |
|---|---|---|
| **Theo doi xe ra vao** | Bai xe lon, nhan dien bien so thu cong, thu phi cham | RFID + nhan dien bien so tu dong, tinh phi theo thoi gian thuc |
| **Kiem soat nguoi vao ho boi** | Tu choi nguoi khong dat chieu cao, kho quan ly voi phun | RFID + cam bien chieu cao, tu bat/tat voi phun theo nguoi |
| **Vuon khong ai cham** | Cay cay, dong vao, phai kiom tra thuong xuyen | Cam bien IoT + **tuoi tuong dong** theo do am dat |
| **Giam sat thiet bi** | Khong biet node nao hong, mat ket noi | Heartbeat + Alert Center 3 muc do |
| **Khong the doi he thong** | Moi thay doi la doi ca he | Kien truc **module**, moi them node khong sua code Master |

### 1.3 Cac phan he

```
 ┌──────────────────────────────────────────────────────┐
 │                  MASTER  (repo nay)                  │
 │   FastAPI  ·  MQTT client  ·  SQLAlchemy  ·  WebSocket│
 └──────────┬──────────────────────────────┬────────────┘
            │                              │
    ┌───────▼────────┐            ┌────────▼────────┐
    │   MySQL 8.0    │            │ Dashboard Web   │
    │  12 bang CSDL  │            │ (van toc)       │
    └────────────────┘            └─────────────────┘
            ▲ MQTT
   ┌────────┴────────┬──────────────────┐
   │                 │                  │
┌──▼──────────┐ ┌────▼─────────┐ ┌──────▼──────────┐
│Parking Node │ │  Pool Node   │ │ Garden Node     │
│RFID+Camera  │ │RFID+Height+  │ │ Soil/Temp/Pump  │
│             │ │Sprayer       │ │                 │
└─────────────┘ └──────────────┘ └─────────────────┘
```

**a) Smart Parking (Nha xe thong minh)**

Dung the RFID RC522 ket hop hinh thuc cam bien va he thong nhan dien bien so
de dinh danh phuong tien. Moi hoat dong ra vao deu duoc ghi nhan gi va thoi
diem. Master tu dong tinh thoi luong gui xe va **phi gui xe theo thoi gian
thuc te** thay vi thu phi tinh san.

**b) Smart Swimming Pool (Ho boi thong minh)**

Nguoi dung quet the RFID/khuon mat, cam bien do chieu cao. Master so sanh
voi nguong (**nho >= 120cm, lon >= 160cm**), quyet dinh mo cua hay tu choi
(`denied_height` + canh bao). Voi phun **tu bat khi co nguoi, tu tat khi het
nguoi**, moi su kien duoc luu vao `swimming_pool_logs` va
`shower_system_logs`. Khong co node thanh toan.

**c) Smart Garden (Vuon thong minh)**

Cam bien do am dat, nhiet do, do am khong khi, anh sang va muc nuoc ho bo
cap. Master theo doi lien tuc va **tu quyet dinh bat/tat bom tuoi** khi
do am dat vuot nguong, kem **cooldown** va **han muc thoi gian** de tranh
say nong va ton nuoc.

**d) Master Control (mo rong)**

Tu dong dang ky thiet bi moi, theo doi trang thai online/offline, ghi nhat ky
moi lenh dieu khien, va canh bao khi node mat ket noi.

---

## 2. Muc tieu & pham vi

### 2.1 Muc tieu

1. Xay dung **trung tam dieu phoi** (Master) nhan du lieu tu nhieu node
   phan tan qua mang, luu tru va hien thi thoi gian thuc.
2. **Tu dong hoa** quyet dinh: kiem chieu cao ho boi, tuoi tuong, tinh phi,
   phat hien su co.
3. Cung cap **giao dien quan tri** tren trinh duyet, khong can cai dat.
4. **Dam bao khong rang buoc phan cung moi** — moi thay doi duoc them
   ma khong sua code Master.
5. **Kiem chung** bang cac mach ESP32 that (`classroom_a101`, `garden-01`)
   va payload MQTT gia lap qua `mosquitto_pub` cho cac node chua co firmware.

### 2.2 Pham vi

| Trong pham vi | Ngoai pham vi |
|---|---|
| Backend Master (FastAPI + MQTT + MySQL) | Firmware ESP32 (repo rieng) |
| 12 bang CSDL + 2 view | Chu ky bi cam bien (xem `db/seed.sql`) |
| Frontend Next.js `smart_campus/` | Ha tang cloud, trien khai Internet |
| REST API + WebSocket + JWT | Dich vu an uong va he thong ngoai khac |
| Firmware that `classroom_a101` + `garden_01` (trong repo) | Firmware `parking-01` / `pool-01` (nhom phan cung ban giao) |

---

## 3. Kien truc he thong

### 3.1 Muc thiet ke

| Tang | Cong nghe | Trach nhiem |
|---|---|---|
| **Giao dien** | `smart_campus/` (Next.js) | Hien thi du lieu, dang nhap JWT, dieu khien, WebSocket |
| **Ung dung** | FastAPI | 34 duong REST (38 thao tac), dinh nghia / tai kiem thu |
| **Nghiep vu** | Handler + Rules | Xu ly MQTT, quyet dinh tu dong, canh bao |
| **Giao thuc** | paho-mqtt (MQTT 3.1.1) | Ket noi, subscribe, publish |
| **Du lieu** | SQLAlchemy 2.0 + MySQL | 12 bang, truy van, giao dich |
| **Cau hinh** | pydantic-settings | Doc `.env` co kiem tra kieu |

### 3.2 Luong du lieu (duy nhat, 1 lan ghi)

```
 ESP32 ghi cam bien
      │  JSON
      ▼
  Mosquitto (broker)          ◄── Master SUBSCRIBE 19 topic
       │
       ▼
  MQTTBus._on_message        ◄── phan tich JSON, tra handler theo topic
       │
       ▼
  dispatch.py                 ◄── mo Session DB rieng cho tung tin
       │
       ▼
  handlers/{parking,pool,garden,classroom,system}.py
      │
       ├──► rules.py          ◄── quyet dinh tu dong (chieu cao, voi phun, tuoi, phi, canh bao)
      │            │
      │            └──► PUBLISH campus/control/<node_id>   (lenh nguoc lai)
      │
      ├──► models.py         ◄── ghi vao MySQL
      │
       └──► ctx.push()        ◄── WebSocket ──► Frontend/Dashboard (khong can refresh)
```

### 3.3 Cac quyet dinh thiet ke

**(1) Co so du lieu trung tam — thay vi phan tan**

De bao dam **tong hop so lieu** (thong ke su dung ho boi, phi gui xe, lich su
tuoi) thi du lieu phai o mot noi. Cac node ESP32 chi co nhiem vu thu thap va
dieu khien phan cung; moi quyet dinh (kiep chieu cao, bat/tat voi phun, tinh
phi, quyet dinh tuoi) do Master thuc hien. Uu diem: co mot noi sua logic,
lich su day du, bao cao de. Nhuoc diem: phu thuoc Master — giai quyet bang
**tu dong tai** dong (cai dat lai Master khong mat du lieu).

**(2) MQTT thay vi HTTP client-server**

ESP32 khong ton tai may chu, phai "noi" vao trung tam. HTTP yeu cau node
phai bi goi vao, mau thuan voi viec node di dong. MQTT cho phep **node chu
dong push** du lieu, ho tro **retained message** (trang thai moi nhat
duoc giu lai tai broker — node moi subscribe la co du lieu ngay) va
**QoS 1** (dam bao tin khong mat, cho phep truyen lai). De day `cam bien
bien do` 6-15 giay, moi thong diep chi vai tram byte — rat phu hop
bang thong.

**(3) WebSocket cho realtime, REST cho du lieu lich su**

REST khong phai nhuong cho du lieu **nen tang** (Dashboard tai lai dinh ky
6 giay) — nhan gian, ro rang, dung ngay khi WebSocket bi chan.
WebSocket cho du lieu **thay doi lien tuc** (xe vua vao, canh bao moi).
Dashboard co **fallback**: WebSocket that bai -> tu dong polling. Cach nay
lay ca uu diem cua hai: nhanh khi co the, chay duoc khi khong.

**(4) Ke thua du lieu len Dashboard, khong day du lieu gia ve giao dien**

Du lieu moi **luu database truoc**, sau do moi day Dashboard. Nho vay
Dashboard chi la **hien thi**, khong phai trung tam du lieu — tat
Dashboard, du lieu van con; tai lai, thay theo dung lich su.

**(5) Ghi log co idempotency theo su kien**

Mang IoT khong tin cay, tin co can gui lai (QoS 1 la *at least once*).
Master ghi moi su kien ho boi/parking/garden kem `event_time` va `node_id`;
voi parking, Master tu dong ghep `entry`/`exit` cung bien so de tinh phi,
tranh tinh trung phi. Lenh dieu khien duoc ghi vao `control_commands` de
truy vet nguoi/gui va ket qua.

**(6) Che do an toan cho bom tuoi**

Bom tuoi la **thiet bi co rui ro thuc te** (ton nuoc, chay qua do, say
nong cay). Master ap dung **4 lop bao ve**: uu tien dung bom khi het nuoc;
**han muc thoi gian** 1 lan tuoi; **cooldown** giua 2 lan tuoi; va **che do
Manual** de nguoi thao tac duoc chong can thi.

---

## 4. Co so ly thuyet

### 4.1 IoT (Internet of Things)

Internet of Things la khai niem chi vi tri **ke da dung van hanh,
quan sat, va dieu khien**. Mot thiet bi IoT thuong gom **4 thanh phan**:

| Thanh phan | Vai tro |
|---|---|
| Cam bien (sensing) | Thu bien/do cac dai luong tuyen tinh |
| Xu ly (processing) | Tinh toan, quyet dinh |
| Ket noi (connectivity) | Gui nhan du lieu |
| Hanh dong (actuation) | Tac dong len the gioi vat ly |

He thong nay bao gom **4 thiet bi core** (3 node chinh + Master). Node
classroom va cac node khac la **mo rong**, khong bat buoc; moi thiet bi deu
gop 4 thanh phan tren.

### 4.2 Mo hinh phan tan va o to da luong

Du lieu duoc thu thap **khong tuongxung ngay tai cho Master** ma duoc
gom nhom theo chu ky de gui (batch). Ly do:

- **Tiet kiem nang luong** — ESP32 nap bang pin/solar, gui moi giay ton
  nang luong gap nhieu lan so voi moi 10-15s.
- **Giam tai phia broker** — moi thiet bi gui 1 lan/giay cung tao luc
  tang dong bang thoi gian thuc, dong thoi rat nhieu tin thua.
- **Du lieu can mot nhip thoi gian** — so lieu moi truong, chieu cao nguoi,
  thoi luong gui xe khong doi nhanh trong 1-2 giay.

Dac biet: **heartbeat van phai gui lien tuc** (6s) — no phuc vu *tinh
trang*, khac voi du lieu kiem thu. Mat thong bao khong nghia la mat
thiet bi, phai phat hien som.

### 4.3 MQTT va Publish/Subscribe

MQTT la **giao thuc nhe tin nhan** cho IoT, hoat dong theo mo hinh
**publish/subscribe** thong qua **broker** trung gian.

**Ba khai niem:**

| Khai niem | Y nghia |
|---|---|
| **Broker** | May chu trung gian, tiep nhan va phan phoi tin nhan |
| **Publisher** | Thiet bi gui tin nhan len 1 topic |
| **Subscriber** | Thiet bi nhan tin nhan tu 1 topic |

**Uu diem so voi HTTP:**

| Tinh huong | HTTP | MQTT |
|---|---|---|
| Node gui du lieu | Node phai bi **goi vao** (can port, IP) | Node **tu publish** qua broker |
| Node them moi | Phai cau hinh lai tung may | Chi subscribe topic |
| Trang thai hien tai | Phai polling lien tuc | **Retained message** — broker giu, subscriber moi nhan ngay |
| Mat ket noi | Loi ket noi | Tu dong **reconnect**, **QoS 1** giu tin |
| Bat nguon node | — | **Last Will**: broker tu dong canh bao node da offline |

**Ba muc bao dam chuyen tiep (QoS):**

| QoS | Dinh nghia | Dung khi |
|---|---|---|
| 0 | ** toi da, khong bao dam** | Du lieu rat thuong, chap nhan mat |
| 1 | **It nhat mot lan** | **Dung mac dinh** — du lieu canh bao, su kien ho boi, phien xe |
| 2 | **Chinh xac mot lan** | Lenh nguy hiem, thao tac khong the lap lai |

He thong dung **QoS 1**: phu hop lam can bao "su co xay ra", va **khong ton
chi phi ban sao** nhu QoS 2. Chon QoS 1 + **ghi log co khoa su kien** phia
Master la toi uu tai.

**Retained message** la tinh nang quan trong: tin nhan gan `retain=true`
duoc broker **luu lai** va gui ngay cho moi subscriber. Dung cho **trang
thai** (`online`/`offline`) va **dang ky node** (`campus/*/register`) — khi
Master khoi dong lai, no nhan ngay trang thai hien tai ma khong can doi node.

**Last Will and Testament** — khi client that bong ket noi khong can canh
bao (mat dien, treo), broker tu dong publish tin cua client. Day la co so
de Master nhan biet Master da offline.

### 4.4 WebSocket

WebSocket la giao thuc **two-way** tren **cung mot TCP connection**, cho
phep server day du lieu **ngay lap tuc** (khong phai polling).

So sanh:

| | Polling (HTTP) | WebSocket |
|---|---|---|
| Huong | 1 chieu (client xin) | **2 chieu** (server day) |
| Do tre | Den mot vong polling (giay) | **Ngay lap tuc** (ms) |
| Tai phia server | Moi request tao connection moi | Mot connection cho nhieu tin |
| Khi server co tin | Phai doi client hoi | **Day ngay** |

Voi du lieu canh bao (mat node, het nuoc, tu choi ho boi) — thoi gian phat
hien la **yeu to quan trong**. Voi du lieu lich su (bang phien xe, nhat ky
ho boi) — polling
lai du va **don gian hon**. Do do, dung **ca hai**.

### 4.5 Co so du lieu quan he

Du lieu cua he thong **co quan he chuan hoa**: nguoi dung, phien xe, lich su
vao ho boi, nhat ky voi phun, nhat ky tuoi. Dinh chuan hoa (Normal Form) giup:

- **Tranh lap (redundancy)** — thong tin RFID chi luu 1 lan o `users`.
- **Toan ven (integrity)** — `FOREIGN KEY` chong khoa rong.
- **De bao tri** — doi cau truc chi sua 1 cho.
- **Truy van lien bang** — JOIN phien xe ra voi thong tin nguoi la 1 lenh.

Quan he chinh:

```
users 1 ──── n parking_logs         (mot nguoi, nhieu phien gui xe)
users 1 ──── n swimming_pool_logs   (mot nguoi, nhieu lan vao ho boi)
nodes 1 ──── n shower_system_logs   (mot node, nhieu lan bat/tat voi phun)
nodes 1 ──── 1 garden_nodes        (mo rong)
```

---

## 5. Thiet bi & giao thuc MQTT

*(Noi dung day du: [`MQTT_TOPICS.md`](MQTT_TOPICS.md))*

### 5.1 Ban do topic

Master lang nghe **19 topic** chia 6 nhom:

| Nhom | So topic | Vi du |
|---|---|---|
| **Parking** | 4 | `campus/parking/entry` |
| **Pool** | 4 | `campus/pool/entry`, `campus/pool/shower` |
| **Garden** | 4 | `campus/garden/data` |
| **Classroom (mo rong)** | 3 | `campus/classroom/+/data`, `/display`, `/ack` |
| **System/Node** | 4 | `campus/nodes/+/status`, `campus/control` |
| **Register mo rong** | 1 | `campus/expansion/register` |

### 5.2 Chu ky gui

| Loai | Chu ky | Ghi chu |
|---|---|---|
| Heartbeat | 6s | **Retain** — de Master theo doi online ngay |
| Doc cam bien | 10-15s | Khong retain (chi gia tri moi nhat) |
| Parking entry/exit | **Theo su kien** | Khong nen sua doi ky |
| Pool entry/shower | **Theo su kien** | Gui moi lan co nguoi / doi trang thai |

> Chu ky 6s + nguong 90s = **nhieu nhip do trung binh 15 lan truoc khi
> Master bao offline** — vua du nhanh de gan, vua du an toan khi nhieu
> tin that lac.

### 5.3 Khu vuc co the mo rong

He thong **khong gan cung** voi 4 node core. Khi can them node moi:

```json
{"node_id": "cam-01", "name": "Camera An ninh", "role": "expansion"}
```
→ publish len `campus/expansion/register`. Master tu them vao CSDL, gan
role, hien thi Dashboard. **Khong sua mot dong code Master.**

---

## 6. Co so du lieu

*(Day du: [`../db/schema.sql`](../db/schema.sql))*

### 6.1 6 bang chinh

| Bang | Mo ta | Khoa chinh |
|---|---|---|
| `auth_accounts` | Tai khoan dang nhap JWT (email, password hash, role) | `id` |
| `users` | SV/GV/NV/Khach; RFID, bien so, `department`, `face_image` | `user_code` |
| `parking_logs` | Lich su xe ra vao, phien, phi, `face_recognized` | `(node_id, event, event_time)` |
| `swimming_pool_logs` | Lich su vao ho boi + chieu cao + ket qua kiem tra | `id` |
| `shower_system_logs` | Lich su bat/tat voi phun (auto/manual) | `id` |
| `garden_logs` | Do dat moi truong theo chu ky | `(node_id, recorded_at)` |

### 6.2 7 bang mo rong

| Bang | Mo ta |
|---|---|
| `nodes` | Registry 7 thiet bi + trang thai online/offline |
| `garden_nodes` | Cau hinh tuoi tung zone (mode, nguong, bom) |
| `system_settings` | Cau hinh thoi gian thuc (cua ho, voi phun, co nguoi) |
| `alerts` | Canh bao 3 muc do |
| `control_commands` | Nhat ky lenh Master → node |
| `classroom_states` | Trang thai phong hoc (mo rong): den/quat, cua servo, khoang cach HC-SR04 |

### 6.3 2 view tien ich

| View | Dung cho |
|---|---|
| `v_parking_occupied` | Xe dang trong bai + so phut da gui |
| `v_garden_latest` | Doc moi nhat cua tung zone |

### 6.4 Index

Cac cot truy van nhieu tien (RFID, bien so, thoi gian) deu duoc **index**:
`ix_users_rfid`, `ix_parking_plate_event`, `ix_parking_time_event`,
`ix_pool_time`, `ix_garden_node_time`, `ix_nodes_status`...

> Voi du lieu lon, `SELECT ... WHERE event_time >= ...` **khong co index**
> se quet toan bo bang. Kiem thu hieu nang xem TC-121/TC-122.

---

## 7. Thuat toan tu dong hoa

### 7.1 Tuoi tuong dong

Day la **quyet dinh quan trong nhat** cua he thong. Input: doc cam bien
+ cau hinh. Output: `on` | `off` | `hold` + lenh + canh bao.

```
 1. mode = manual?              -> hold (chi bao loi)
 2. water_level <= 25%?         -> OFF bom (uu tien cao nhat) + CRITICAL
 3. Bom dang ON:
      soil >= 60%?              -> OFF (dat nguong toi da)
      elapsed >= 60s?           -> OFF (han muc thoi gian)
      nguoc lai                 -> hold
 4. Bom dang OFF:
      soil < nguong (30%)?
          con trong cooldown 300s? -> hold
          nguoc lai                -> ON
      nguoc lai                 -> hold
```

**Vi sao thu tu nay?**

1. **Manual truoc** — con nguoi khong thi **may khong duoc quyet dinh**.
   Trai lai, chet cay la do may tu chay bot.
2. **Nuoc truoc dat** — bom het nuoc la **ton tai mau thap**, mat phan
   dau roi **khong the chua**. Phai dung truoc, ke ca khi dat khan.
3. **Tat bom theo dat/truoc han** — tranh say nong.
4. **Cooldown** — dat vua du roi, khong phai bom ngay.

**Tinh nhanh:** moi doc cam bien da xu ly 1 lan, khong vong lap
(chu kiem tra tuong ke) — **O(1)**, du chay voi hang nghin node.

### 7.2 Kiem chieu cao & dieu khien voi phun ho boi

```
Khi co tin "pool/entry" (co height_cm + pool_type):
  1. min = (pool_type == "large") ? 160 : 120
  2. height_cm >= min ? granted : denied_height
  3. luu swimming_pool_logs (height, nguong, ket qua, trang thai cua)
  4. denied_height -> dong cua + canh bao POOL_DENIED_HEIGHT (tong hop POOL_ALERT)

Khi co tin "pool/shower":
  person_detected = true  -> sprayer_state = on
  person_detected = false -> sprayer_state = off
  mode = manual           -> giu nguyen lenh nguoi dung
  luu shower_system_logs
```

> Node **khong tu quyet dinh** viec tu choi; Master la nguoi so sanh nguong
> va ghi nhat ky de doi chieu khi co tranh chap.

### 7.3 Tinh phi gui xe

```
Khi co tin "xe ra":
 1. Tim phien giu xe dang mo:  entry cung bien so, exit_time IS NULL
 2. Neu co:   duration = (exit_time - entry_time) / 60
             fee       = duration / 60 * PARKING_FEE_PER_HOUR
             dong phien giu xe cu
 3. Neu khong: ghi "khong co phien vao tuong ung", fee = 0
```

> Node **khong can tinh phi** — Master tinh tu thoi gian thuc. Node chi
> can bao `entry` va `exit`. Cac buoc khac (dien so tien, rut phieu) thuoc
> **mo rong** (xem phan 11).

### 7.4 Phat hien mat ket noi

```
 moi 15s:   quet tat ca node (role != master)
            last_seen da qua 90s?
                 -> status = offline
                 -> canh bao SYSTEM_NODE_OFFLINE (critical)
```

Watchdog chay `to_thread` nen **khong chan** event loop cua FastAPI.

### 7.5 Chong spam canh bao

Neu khong kiem soat, mot cam bien loi se gui tin moi 10 giay va lam **ngap
canh bao thuoc su**. Master chon **1 ban ghi cho moi ma canh bao trong mot
khoang thoi gian**, va **chi dem cac canh bao chua xu ly**:

| Ma canh bao | Khoang chong trung |
|---|---|
| `PARKING_DENIED` | 60s |
| `PARKING_UNKNOWN_RFID` | 180s |
| `POOL_UNKNOWN_RFID` | 180s |
| `POOL_DENIED_HEIGHT` | 600s |
| `PARKING_NEARLY_FULL` | 300s |
| `GARDEN_LOW_WATER` / `GARDEN_TEMP_HIGH` / `GARDEN_WATER_OVERFLOW` / `GARDEN_SOIL_CRITICAL` | 300s |
| `SYSTEM_NODE_OFFLINE` | 300s |
| `POOL_SPRAYER_FAULT` | **khong khoang chong** (moi lan la 1 su co) |

---

## 8. Giao dien Web

### 8.1 Thiet ke

5 khu vuc, tong hop lien tuc:

| Khu vuc | Noi dung |
|---|---|
| **KPI** | 8 chi so tong hop (occupancy, luot boi, node, canh bao...) |
| **Smart Parking** | Vong tron occupancy, phi, bang phien xe |
| **Smart Swimming Pool** | Luot vao/denied height, trang thai cua + voi phun, nhat ky |
| **Smart Garden** | 5 the cam bien, bieu do 24h, panel dieu khien |
| **Alert Center** | Bang canh bao, loc theo muc do, xac nhan |
| **Thiet bi** | Danh sach node + nhat ky hoat dong realtime |

### 8.2 Ky thuat

| Yeu cau | Cach giai quyet |
|---|---|
| **Chay offline** | Frontend `smart_campus/` (Next.js) chay local; khong phu thuoc CDN |
| **Bieu do** | Tu viet `line`, `bar`, `ring` (khong can Chart.js) |
| **Khong nhay mau** | Chi dung **WebSocket**, chi **poll khi** mat WS |
| **Khong "nhay" giao dien** | Gom su kien trong **700ms** roi moi tai lai API |
| **Bao mat XSS** | Moi du lieu hien thi qua ham `esc()` |
| **Tu phuc hoi** | WS that bai -> polling 6s; polling that bai -> thu lai |

> Luu y `charts.js` tu viet: he thong **phai chay tren may khong co
> Internet** (phong thi nghiem thu) — moi tai CDN la mot diem fail.

### 8.3 Hien thi bang chung

Khi bao cao, **chup man hinh** Dashboard o 4 trang thai: binh thuong,
sap day, nhieu canh bao, va node offline. Do la bang chung chay thuc
nhat khong the tranh kiem thu.

---

## 9. Bao mat

### 9.1 Hang rao da dung

| Moi de doa | Bien phong |
|---|---|
| MQTT mo ra Internet | `listener 1883 0.0.0.0` **chi trong LAN**; bat `allow_anonymous false` + `password_file` khi can |
| MySQL chay `root` | User rieng `campus`, quyen gioi han tren `campus_iot` |
| SQL Injection | **SQLAlchemy** — khong noi chuoi cau lenh |
| XSS trong Dashboard | Moi du lieu qua `esc()` truoc `innerHTML` |
| CORS qua loa | `allow_origins=["*"]` — **phai thu hep** khi len moi truong that |
| Lo SQL vao log | Khong ghi mat khau; `.env` **khong** commit (co trong `.gitignore`) |
| Node gia mao | `node_id` la khoa — chi nhan dinh dang hop le |

### 9.2 Bao mat cong dung

| Hang muc | Tinh huong | Phong ngua |
|---|---|---|
| **Thap** | Do doc tin RFID / bien so | Xac thuc RFID; canh bao `PARKING_DENIED` |
| **Thap** | Nguoi khong dat chieu cao vao ho boi | Master so sanh `height_cm` voi nguong, tu choi + `POOL_DENIED_HEIGHT` |
| **Trung binh** | Tinh phi gui xe sai | Master tinh tu `entry_time`/`exit_time`, ghep theo bien so |
| **Trung binh** | Ghi trung su kien | Ghi log co `node_id` + `event_time`, ghep phien xe vao/ra |
| **Thap** | Bom tuoi chay qua / voi phun khong tat | 4 lop bao ve (thoi gian, cooldown, muc nuoc, manual); `POOL_SPRAYER_FAULT` |

### 9.3 Huong mo rong bao mat

1. Xac thuc REST (JWT) cho `POST`/`DELETE`.
2. `allow_origins` chi danh sach domain tin cay.
3. MQTT bat username/password.
4. **Dinh ky thay the RFID** (thu truong).
5. Ghi nhat ky ghep phien xe co **Hash chain** de phat hien gian lan.

---

## 10. Kiem thu

*(Chi tiet: [`KIEM_THU.md`](KIEM_THU.md))*

### 10.1 Chien luoc

Gom **91 test case** phu 3 phan he chinh + mo rong + chung nang + bien +
tai nguyen,
chia 4 muc do uu tien xu ly khi gap loi:

| Muc do | Y nghia | So tinh huong |
|---|---|---|
| **P1** | Chan hoat dong — **bat buoc** het | 10 |
| **P2** | Sai chuc nang | 8 |
| **P3** | Cham / nguyen tai | 3 |
| **P4** | Hien thi / lam dep | 3 |

### 10.2 Cong cuu

| Cong cuu | Vai tro |
|---|---|
| Mach ESP32 that (`classroom_a101`, `garden_01`, parking/pool) | Nguon du lieu that — **bat buoc de nghiem thu** |
| `mosquitto_pub` / `_sub` | Kiem thu tung topic mot / gia lap payload bien |
| `curl` | Kiem thu REST API |
| Chrome DevTools | WebSocket + loi JS |
| `mysql` client | Kiem tra du lieu ghi dung chua |

> He thong khong con simulator. Test thao tac nhanh dung `mosquitto_pub` voi
> payload mau; nghiem thu end-to-end can it nhat 1 mach that.

### 10.3 Kiem thu tu dong hoa

Mot so thay doi co the **kiem chong nghiep thu bang tay**:

```bash
# 1. Co so quyet dinh tuoi dung chua?
#    (TC-71/72/73/75)
for soil in 25 45 65; do
  mosquitto_pub -t "campus/garden/data" -q 1 \
    -m "{\"node_id\":\"test-01\",\"soil_moisture\":$soil,\"water_level\":70}"
done
```

### 10.4 Bao cao kiem thu

Nen bao gom: **bang ket qua** (so test / pass / fail theo tung phan he),
**danh sach test fail** kem **nguyen nhan**, va **anh chup man hinh**
Master xu ly tung truong hop.

---

## 11. Ket qua & huong phat trien

### 11.1 Ket qua

- He thong chay **on dinh** voi 3 phan he chinh (parking/pool/garden) + mo
  rong classroom.
- Tu dong hoa: kiem chieu cao ho boi, bat/tat voi phun, tuoi tuong, tinh
  phi, phat hien mat node — **khong can nguoi truc**.
- Frontend Next.js `smart_campus/`, dang nhap JWT, WebSocket realtime.
- Mo rong node moi **khong sua code Master**.
- **91 test case**, bao phu 3 phan he chinh + mo rong + bien + tai nguyen.

### 11.2 Han che

| Han che | Huong giai quyet |
|---|---|
| Phu thuoc MySQL + MQTT | Docker Compose; MySQL replica |
| Phan quyen JWT co ban | Theo doi role admin/staff, thu hep CORS trien khai that |
| Chua co AI/du doan | Hoc ML du doan **thoi diem tuoi toi** (lich su do am) |
| Chua co LTS (Long Term Support) tu dong | Chay `garden_pump_max_seconds` **ngay tren node** |
| Do chinh xac cam bien phu thuoc phan cung | Tieu chu gia + phep do ao |
| Chua thu muc nhat ky | Luu tru data, xuat CSV/Excel |

### 11.3 Huong phat trien

**Ngan han:**

1. **Phan quyen chi tiet** — admin/staff/giang vien/sinh vien co quyen rieng.
2. **LTS (battery)** — phat hien canh bao pin yeu tu `nodes` + tu canh bao.
3. **Dashboard bao cao** — chon ngay, xuat CSV/Excel, bieu do nhieu ky.
4. **Yeu cau bao tri** — du doan bao tri thiet bi.

**Dai han:**

1. **AI du doan nhuoc** — huan luyen tren lich su do am → du doan
   **thoi diem toi toi**, tiet kiem nuoc.
2. **Cong nghe LoRaWAN** — noi them node o bien xa, tang tam vong.
3. **Nhan dien khuon mat AI** — ESP32-CAM + model nho thay vi thu vien.
4. **Nhan dien bien so AI** — ESP32-CAM + YOLO thay vi thu vien.
5. **Blockchain** — luu chuoi nhat ky phien xe de chong gian lan.

### 11.4 Kien nghi san

- **MQTT + FastAPI + MySQL**: bo ba 3 cong nghe pho bien, de hoc.
- **Realtime WebSocket**: thay vi polling — cai tien ro rang.
- **Quyet dinh tuong doi** (tuoi tuong) — vi du gon nhat cua IoT.
- **Mo rong khong sua code** — kien truc tot cho he thong IoT lon.

---

## 12. Tai lieu tham khao

1. OASIS. **MQTT Version 3.1.1** — mqtt.org
2. HiveMQ. **MQTT Essentials** — hivemq.com/mqtt-essentials
3. FastAPI. **Documentation** — fastapi.tiangolo.com
4. SQLAlchemy. **ORM 2.0 Documentation** — docs.sqlalchemy.org
5. Eclipse Mosquitto. **Documentation** — mosquitto.org
6. Paho. **Python Client Library** — eclipse.dev/paho
7. Robert Rowe. **WebSocket Protocol (RFC 6455)** — IETF
8. Codd. **A Relational Model of Data** — 1970
9. **HADR**, **Eventual Consistency**, **Idempotency** — tu tra cuu chuyen nganh

---

## Phu luc A — Cau truc thu muc

```
master_1/
|-- run.py                    # Diem khoi dong
|-- requirements.txt
|-- README.md
|
|-- backend/                  # Toan bo backend
|   |-- main.py               # App + lifespan + watchdog
|   |-- config.py             # Settings tu .env
|   |-- context.py            # AppContext
|   |-- database.py           # Engine + Session
|   |-- models.py             # 12 bang ORM
|   |-- mqtt_bus.py           # Wrapper paho
 |   |-- topics.py             # 19 topic
 |   |-- dispatch.py           # Topic -> handler
 |   |-- rules.py              # Decision engine
 |   |-- ws_manager.py         # WebSocket
 |   |-- api/                  # auth/users/settings/system/parking/pool/garden/classroom
 |   `-- handlers/             # Module xu ly MQTT
 |
  |-- smart_campus/             # Frontend Next.js (mic web: useVoiceRecognition.ts + lib/voice.ts)
  |-- dashboard/                # Giao dien JSON don gian
  |-- db/                       # schema.sql (12 bang + 2 view) + seed.sql
  |-- tools/                    # init_db.py + voice_assistant.py (PC tuy chon)
 `-- docs/                     # Tai lieu ky thuat
```

## Phu luc B — Thong so he thong

| Thanh phan | Cai dat |
|---|---|
| Ngon ngu backend | Python 3.11 |
| Framework | FastAPI 0.115 + Uvicorn 0.32 |
| MQTT | paho-mqtt 2.1 (MQTT 3.1.1, QoS 1) |
| CSDL | MySQL 8.0 / MariaDB 10.6 |
| ORM | SQLAlchemy 2.0 |
| Frontend | `smart_campus/` Next.js (JWT) |
| Giao dien | WebSocket `/ws` |
| REST | 34 duong (38 thao tac) |

## Phu luc C — Tai lien quan

| Tai lieu | Noi dung |
|---|---|
| [README.md](../README.md) | Tom tat, cau truc, chay nhanh |
| [HUONG_DAN_CAI_DAT.md](HUONG_DAN_CAI_DAT.md) | Cai dat tu dau |
| [HUONG_DAN_CHAY_THU.md](HUONG_DAN_CHAY_THU.md) | Demo 5 phut, loi thuong gap |
| [MQTT_TOPICS.md](MQTT_TOPICS.md) | Giao thuc — **hop dong voi nhom ESP32** |
| [API.md](API.md) | Tai lieu REST API |
| [KIEM_THU.md](KIEM_THU.md) | Ke hoach kiem thu 91 test case |
| [schema.sql](../db/schema.sql) | 12 bang + 2 view |
