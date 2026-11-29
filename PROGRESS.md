# PROGRESS - Smart Campus AIoT (Master + Smart Swimming Pool)

> Trang thai tien do tong the. Cap nhat file nay sau moi moc lon.
> Nhat ky chi tiet tung thay doi: [`docs/CHANGELOG.md`](docs/CHANGELOG.md).

---

## 1. Tong quan

| Hang muc | Trang thai |
|---|---|
| Backend Master (parking/pool/garden + mo rong classroom) | Hoan thanh |
| Auth JWT/Bcrypt + users/settings | Hoan thanh |
| Database schema + seed | Hoan thanh (13 bang + 2 view) |
| Smart Swimming Pool (entry/shower/control) | Hoan thanh |
| Frontend `smart_campus/` (Next.js, JWT login) | Hoan thanh |
| Deploy Cloud: Vercel + Railway (SG) + TiDB + EMQX TLS | Hoan thanh |
| Frontend Smart Classroom (OLED/cam bien/den-quat/voice) | Hoan thanh |
| Firmware classroom v2.1.0 (mo rong) | Hoan thanh (chua nap thu phan cung) |
| Tro ly giong noi PC (voice loop) | Hoan thanh (da test parse intent) |
| Simulator 4 node core (+ expansion) | Hoan thanh |
| Tai lieu (MQTT/API/KIEM_THU/CHAY_THU) | Hoan thanh |
| Kiem thu end-to-end voi phan cung that | Chua lam (can firmware 4 node core tu repo rieng) |

---

## 2. Da hoan thanh

### 2.1 Backend

- 20 topic MQTT, dispatch day du (gom pool entry/shower/alert va classroom
  ack/access cho phan he mo rong).
- Smart Parking: ghi log, nhan dien khuon mat (`face_recognized`), tinh phi,
  canh bao; API `/api/parking/control`.
- Smart Swimming Pool: kiem tra chieu cao (nho >= 120cm, lon >= 160cm), luu
  `swimming_pool_logs`, tu dong bat/tat voi phun theo `person_detected`, luu
  `shower_system_logs`, canh bao `POOL_DENIED_HEIGHT` / `POOL_ALERT`, API
  `/api/pool/summary|logs|control`.
- Smart Garden: decision engine tuoi tuong + manual + cooldown.
- Smart Classroom (mo rong): telemetry, OLED retained, ACK voice, API device.
- Alert Center 3 muc do + chong spam; WebSocket `/ws` (co `pool.entry`,
  `pool.shower`, `alert.new`).

### 2.2 Database

- 13 bang: `auth_accounts`, `users`, `parking_logs`, `swimming_pool_logs`,
  `shower_system_logs`, `system_settings`, `garden_logs`, `garden_nodes`,
  `nodes`, `alerts`, `control_commands`, `classroom_states`,
  `classroom_access_logs`; 2 view `v_parking_occupied`, `v_garden_latest`.
- `users` co `department` va `face_image`; `parking_logs` co `face_recognized`.
- Seed: 7 node (`master`, `parking-01`, `pool-01`, `garden-01`, `garden-02`,
  `classroom_a101`, `expansion-01`), 1 classroom A101 (mo rong).
- Khong con cac bang cu: products, carts, cart_items, bang giao dich va view
  doanh thu cu.

> Nang cap DB cu: tu dong khi khoi dong (`_migrate_schema()` chi them cot con
> thieu). Van co the chay `python tools/init_db.py --drop` neu muon lam sach.

### 2.3 Auth va frontend

- `POST /api/auth/login|register`, `GET /api/auth/me`: JWT + bcrypt.
- Admin mac dinh: `admin@campus.edu.vn` / `admin123`.
- Frontend Next.js trong `smart_campus/`: `cd smart_campus && npm run dev`;
  API van `python run.py`.

### 2.4 Firmware classroom v2.1.0 (mo rong)

- Module: `config`, `wifi_manager`, `mqtt_manager`, `sensor_manager`,
  `relay_manager`, `oled_manager`, `classroom_logic`.
- Cam bien: DHT22, BH1750, MQ135, PIR, flame, rung SW-520.
- Auto: den theo nguoi + lux; quat theo nhiet/khong khi; manual 1800s.
- Canh bao: `CLASSROOM_FIRE`, `CLASSROOM_VIBRATION`, `CLASSROOM_AIR_QUALITY`.
- ACK moi lenh `control` + OLED popup. Xem `docs/DAU_DAY.md`.

### 2.5 Voice loop (PC, mo rong)

- `tools/voice_assistant.py`: Vosk STT -> intent -> MQTT control ->
  doi ACK 8s -> pyttsx3 TTS.
- Chi bao thanh cong khi co ACK that; timeout bao ro rang. Che do `--text`.

### 2.6 Tai lieu

- `docs/MQTT_TOPICS.md`: hop dong 20 topic (pool register/entry/shower/alert).
- `docs/API.md`: REST + JWT + WS events (`pool.entry`, `pool.shower`).
- `docs/KIEM_THU.md`: test case ho boi (120/160cm, tu choi, voi phun tu dong).
- `docs/HUONG_DAN_CHAY_THU.md`: kich ban demo + xu ly loi.
- `docs/CHANGELOG.md`: nhat ky thay doi (muc cu danh dau la legacy).

---

## 3. Cach chay nhanh

```bash
pip install -r requirements.txt
copy .env.example .env
python tools/init_db.py --drop
python run.py
```

Terminal khac:

```bash
python tools/simulate_nodes.py --speed 2
cd smart_campus && npm run dev
python tools/voice_assistant.py --text     # tuy chon
```

Backend: <http://127.0.0.1:8000> · Frontend: <http://127.0.0.1:3000>

---

## 4. Con lai / viec tiep theo

0. **Cloud da chay that**: Vercel `https://smartcampus-orpin-two.vercel.app`,
   Railway region `Southeast Asia`
   `https://smart-campus-aiot-production.up.railway.app`, TiDB `campus_iot`,
   EMQX `o0057f6f.ala.us-east-1.emqxsl.com:8883`. API dashboard ~0.2s sau khi
   doi region tu `iad` sang Singapore.
1. **Nap firmware that** cho 4 node core: master, parking-01, pool-01,
   garden-01 (`PubSubClient`, `ArduinoJson`). **Lu y:** repo nay khong co source
   4 firmware do (chi co `firmware/classroom_a101`); can lay tu repo/doi ESP32
   va them cau hinh TLS/auth cho EMQX `:8883` truoc khi nap.
2. **Kiem thu end-to-end** that: ESP32 -> Mosquitto -> Master -> Frontend +
   voice assistant (mo rong). Kiem tra OLED doi ngay khi bam nut tren web.
3. **Hieu chinh cam bien**: MQ135 can hieu chuan R0; BH1750 do lux thuc te.
4. **Bao cao**: bo sung hinh anh dau day + ket qua do vao `docs/BAO_CAO.md`.

---

## 5. Rui ro da biet

| Rui ro | Xu ly |
|---|---|
| `create_all` khong ALTER bang cu | Da co `_migrate_schema()` tu them cot khi khoi dong |
| Nguoi di boi khong dat nguong | Gui `denied_height`, cua dong, canh bao `POOL_DENIED_HEIGHT` |
| Nhan dien khuon mat sai | Van luu `face_recognized` de doi chieu, khong tu mo cua |
| Voice bao thanh cong gia | Chi tin ACK that trong 8s, timeout bao loi |
| `đ` trong STT | Chuan hoa thu cong `đ` -> `d` truoc khi so khop |
