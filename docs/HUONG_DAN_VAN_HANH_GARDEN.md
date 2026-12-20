# HƯỚNG DẪN VẬN HÀNH TOÀN HỆ THỐNG SMART GARDEN (`garden-01`)

> Tài liệu thao tác end-to-end cho người vận hành: từ đấu dây → nạp firmware → cấu hình →
> chạy thật → điều khiển qua MQTT/web → xử lý sự cố. Khớp firmware **v1.2.0**.
>
> **Thay đổi v1.2.0**: ❌ bỏ cảm biến ánh sáng BH1750 · ✅ máy bơm vẫn qua relay GPIO21 ·
> ✅ **thêm quạt thông gió qua relay GPIO11** — tự bật theo nhiệt độ/độ ẩm (DHT), điều
> khiển thủ công được qua MQTT.

---

## 1. Tổng quan hệ thống

```
[Cảm biến]                      [ESP32-S3 garden-01]              [Cloud]
├ Độ ẩm đất (analog, GPIO1) ──► │ firmware garden_01.ino │        EMQX Cloud (TLS 8883)
├ Mực nước bồn (analog, GPIO2)─►│  - logic tự tưới       │ ◄────► backend Render
├ DHT11/22 (GPIO14) ──────────► │  - an toàn bơm          │         ├ DB TiDB
├ IR LM393 (GPIO38) ──────────► │  - auto quạt theo T/H  │         └ web Vercel
└ Nút nhấn (GPIO40, GPIO39) ──► │                        │              ▲
                                │ Relay bơm  (GPIO21) ───┼──► MÁY BƠM  │
                                │ Relay quạt (GPIO11) ───┼──► QUẠT     │
                                │ LCD 16x2 I2C (41/42)   │      (người dùng bấm/nhìn web)
                                │ Buzzer 47 / LED 48     │
```

- **Bơm**: Master/web quyết định (mode `auto`/`manual`, ngưỡng đất), node có lớp an toàn
  (tự tắt hết giờ, ngắt khi cạn nước).
- **Quạt (mới)**: node **tự quyết** theo DHT (T ≥ 32°C hoặc H ≥ 80% → bật; T ≤ 30°C và
  H ≤ 76% → tắt), có thể ép bật/tắt tay qua MQTT trong thời gian hen.

### Thông số nhanh (chỉnh trong `firmware/garden_01/config.h`)

| Hằng | Mặc định | Ý nghĩa |
|---|---|---|
| `FAN_TEMP_ON` / `FAN_TEMP_OFF` | 32.0 / 30.0 °C | bật / được tắt quạt theo nhiệt độ |
| `FAN_HUM_ON` / `FAN_HUM_OFF` | 80.0 / 76.0 % | bật / được tắt quạt theo độ ẩm KK |
| `FAN_MIN_TOGGLE_MS` | 30000 | giữ trạng thái tối thiểu 30s (chống on/off liên tục) |
| `FAN_MANUAL_DEFAULT_S` / `FAN_MANUAL_MAX_S` | 60 / 600 s | thời gian hen cho lệnh tay |
| `PUMP_MAX_SECONDS` / `PUMP_ABSOLUTE_MAX_S` | 60 / 300 s | thời lượng bơm mặc định / trần tuyệt đối |
| `WATER_CUTOFF_PERCENT` | 25 % | ≤ ngưỡng: ngắt bơm khẩn cấp |
| `DEFAULT_SOIL_THRESHOLD` | 30 % | ngưỡng đất để Master quyết tưới |
| `DHT_TYPE` | DHT11 | đổi thành `DHT22` nếu cắm DHT22 |

---

## 2. Chuẩn bị phần cứng

### 2.1 Bảng nối chân đầy đủ

| Thiết bị | Chân module | GPIO | Ghi chú |
|---|---|---:|---|
| DHT11/DHT22 | DATA | 14 | pull-up 10k lên 3.3V |
| Cảm biến đất (analog) | AO | 1 | ADC1_CH0 |
| Cảm biến mực nước | AO/SIG | 2 | ADC1_CH1 |
| **Relay bơm** | IN | **21** | LOW = BẬT (`RELAY_ACTIVE_LOW=true`) |
| **Relay quạt (mới)** | IN | **11** | LOW = BẬT (`RELAY_FAN_ACTIVE_LOW=true`) |
| Nút bơm tại chỗ | — | 40 | INPUT_PULLUP, nhấn = LOW |
| IR LM393 | DO | 38 | LOW = có người; AO để trống |
| Nút chuyển trang LCD | — | 39 | INPUT_PULLUP, nhấn = LOW |
| LCD 16x2 I2C | SDA/SCL | 41/42 | 0x27 hoặc 0x3F |
| Buzzer **thụ động** | + | 47 | bíp 1 tiếng khi IR thấy người, bíp 2 tiếng khi quạt tự bật do nóng (LEDC PWM) |
| **LED báo quạt** (LED thường) | + (qua trở 220–330Ω) | 48 | sáng khi quạt đang chạy, tắt khi quạt dừng |

**Nguồn — quy tắc vàng:**
- GND chung cho ESP32, cảm biến, 2 relay, LCD.
- **KHÔNG** cấp 2 relay + bơm/quạt từ chân 3V3 của ESP32 — dùng nguồn 5V riêng (relay),
  nguồn bơm/quạt đi qua tiếp điểm COM/NO của relay.
- Module relay 2 kênh: chia sẻ VCC 5V + GND, IN1 → GPIO21 (bơm), IN2 → GPIO11 (quạt).

### 2.2 Tháo BH1750 (nếu đang lắp từ v1.1.0)

1. Gỡ dây SDA/SCL/VCC/GND của module BH1750 khỏi board (bus I2C giờ chỉ còn LCD).
2. Không cần sửa gì thêm — firmware v1.2.0 không còn code BH1750, không cần thư viện `BH1750` nữa.

### 2.3 Lắp quạt thông gió (mới)

1. Cắm IN kênh 2 của relay → **GPIO11**; VCC/GND relay về nguồn 5V riêng.
2. Quạt 5V/12V: nguồn (+) → COM relay, NO → (+) quạt; (–) quạt về nguồn (–).
3. Chạy thử tay: cấp nguồn cho relay mà chưa nạp code, quạt phải **không chạy**.

---

## 3. Nạp firmware

1. Mở `firmware/garden_01/garden_01.ino` bằng Arduino IDE (mở cả thư mục để lấy đủ file,
   gồm `fan_manager.cpp/.h` mới).
2. Copy `config.local.h.example` → `config.local.h`, điền WiFi + MQTT (host/port/user/pass).
3. Chọn board:
   - Board: **ESP32S3 Dev Module** (`esp32:esp32:esp32s3`)
   - Flash Size **16MB**, PSRAM **OPI PSRAM**, Flash Mode **QIO 80MHz**
   - **USB CDC On Boot = Enabled** (board 1 cổng USB-C)
4. Cài thư viện: **DHT sensor library** (+ Adafruit Unified Sensor), **PubSubClient**,
   **ArduinoJson**. *(Không cần BH1750 nữa.)*
5. Nạp. Mở Serial Monitor **115200**, nhấn RST — phải thấy:

```
===== SMART GARDEN NODE v1.2.0 =====
[WiFi] Da ket noi, IP=...
[MQTT] Da ket noi broker
REGISTER -> campus/garden/register
[SYS] up=5s wifi=1 mqtt=1 ip=... heap=... lcd=1 pump=0 fan=0 ir=0
```

---

## 4. Hiệu chuẩn cảm biến (lần đầu)

1. Gõ `status` vào Serial Monitor → đọc `soil=(raw)` và `water=(raw)` giá trị thô.
2. Cảm biến đất: cắm khô ngoài không khí → ghi `SOIL_RAW_DRY`; nhúng ngập nước → `SOIL_RAW_WET`.
3. Cảm biến nước: bồn rỗng → `WATER_RAW_EMPTY`; bồn đầy → `WATER_RAW_FULL`.
4. Sửa 4 số này trong `config.h` (hoặc `config.local.h`), nạp lại.
5. Kiểm tra: `status` phải hiện `soil≈0%` khi khô, `≈100%` khi ngập; `water` tương tự.
6. IR: vặn biến trở LM393 cho đến khi LED module tắt khi không có vật, sáng khi đưa tay ~2–10cm.

---

## 5. Thao tác tại chỗ (không cần mạng)

| Thao tác | Kết quả |
|---|---|
| **Nút GPIO40** (nút bơm) | Đảo bơm on/off, tự chuyển `manual`; hết nước thì từ chối + ACK |
| **Nút GPIO39 nhấn ngắn** | LCD sang trang kế (1 CẢM BIẾN → 2 IR+KẾT NỐI → 3 CHẾ ĐỘ+QUẠT → 4 MẠNG) |
| **Nút GPIO39 giữ ≥1.2s** | Bật/tắt tự xoay trang LCD |
| Vẫy tay trước IR ~2–10cm | Buzzer bíp 1 tiếng 80ms, LCD tự nhảy trang 2 trong 4s |
| Nóng quá 32°C → quạt tự bật | **Buzzer bíp 2 tiếng** + **LED GPIO48 sáng** cho đến khi quạt tắt |

**LCD trang 3 (mới v1.2.0)**: dòng 1 `M:AUTO QUAT:AUTO` — `QUAT` hiển thị `AUTO` (đang
chạy do tự động), `MAN` (đang chạy theo lệnh tay), `OFF`.

**Serial 115200**:

| Lệnh | Kết quả |
|---|---|
| `help` | in danh sách lệnh |
| `status` | `soil=..%(..) water=..%(..) T=..C H=..% pump=on fan=off ir=0` |
| `[SYS]` tự in 5s/lần | `up=..s wifi=.. mqtt=.. ip=.. heap=.. lcd=.. pump=.. fan=.. ir=..` |

---

## 6. Điều khiển qua MQTT (mosquitto_pub/sub)

Broker: EMQX Cloud TLS 8883 (xem `config.local.h` cho host/user/pass).

```bash
# Xem toàn bộ dữ liệu garden
mosquitto_sub -h <broker> -p 8883 -t "campus/garden/#" -v

# Xem heartbeat node
mosquitto_sub -h <broker> -p 8883 -t "campus/nodes/garden-01/status" -v
```

### 6.1 Điều khiển bơm (như web bấm)

```bash
# Bật bơm 30s
mosquitto_pub -h <broker> -p 8883 -t "campus/control/garden-01" \
  -m '{"node_id":"garden-01","cmd":"pump","state":"on","duration":30,"mode":"manual"}'

# Tắt bơm ngay
mosquitto_pub -h <broker> -p 8883 -t "campus/control/garden-01" \
  -m '{"node_id":"garden-01","cmd":"pump","state":"off"}'

# Đổi chế độ auto + ngưỡng đất 35%
mosquitto_pub -h <broker> -p 8883 -t "campus/control/garden-01" \
  -m '{"node_id":"garden-01","cmd":"config","mode":"auto","soil_threshold":35}'

# Khởi động lại node
mosquitto_pub -h <broker> -p 8883 -t "campus/control/garden-01" \
  -m '{"node_id":"garden-01","cmd":"reboot"}'
```

### 6.2 Điều khiển quạt (mới v1.2.0)

```bash
# Ép bật quạt 120s (hết giờ tự về auto)
mosquitto_pub -h <broker> -p 8883 -t "campus/control/garden-01" \
  -m '{"node_id":"garden-01","cmd":"fan","state":"on","duration":120}'

# Ép tắt quạt (auto bị "ngủ" 30s trước khi được tự bật lại)
mosquitto_pub -h <broker> -p 8883 -t "campus/control/garden-01" \
  -m '{"node_id":"garden-01","cmd":"fan","state":"off"}'
```

### 6.3 Đọc kết quả

- **ACK** (`campus/garden/ack`): node trả lời sau **mọi** lệnh, ví dụ
  `Da bat quat 120s (thu cong)`, `Da ngat bom do muc nuoc thap`.
- **Telemetry** (`campus/garden/data`, 10s/lần) có thêm:
  `"fan_state": "on"`, `"fan_reason": "auto|manual"`.
- **Alert** (`campus/garden/alert`): `GARDEN_LOW_WATER` (critical),
  `GARDEN_WATER_OVERFLOW` (info), `GARDEN_SENSOR_FAULT` (warning, DHT lỗi),
  `GARDEN_HIGH_TEMP` (warning — quạt vừa tự bật vì nóng, tối đa 1 lần/60s).

---

## 7. Điều khiển qua web

1. Mở `https://smartcampus-orpin-two.vercel.app/` → trang **Smart Garden**.
2. Thẻ bơm: bấm **Bơm 30s** / toggle → node ACK → web đồng bộ trạng thái.
3. Đổi **Auto/Manual** + ngưỡng đất → node nhận `cmd:"config"`.
4. Biểu đồ hiển thị 4 cảm biến: đất, nhiệt độ, độ ẩm KK, mực nước
   *(không còn biểu đồ ánh sáng từ v1.2.0)*.
5. Bảng alert hiện `GARDEN_HIGH_TEMP` khi quạt tự kích hoạt do nóng.

> Backend hiện tại bỏ qua `fan_state` (không lỗi, không mất dữ liệu). Muốn hiển thị
> trạng thái quạt trên web: thêm cột/field `fan_state` vào `garden_readings` +
> `backend/handlers/garden.py` + trang Garden (việc nâng cấp, xem mục 10).

---

## 8. Kịch bản thử nhanh sau khi lắp đặt (checklist)

- [ ] Cấp nguồn: 2 relay **không** tự bật (bơm + quạt đều OFF).
- [ ] Serial: banner `v1.2.0`, `[SYS] ... pump=0 fan=0`, wifi/mqtt = 1.
- [ ] LCD hiện 4 trang, nút GPIO39 đổi trang, giữ = bật/tắt auto xoay.
- [ ] `status` hiệu chuẩn đúng % đất/nước.
- [ ] Web bấm bơm 30s → relay bơm đóng → `P:ON` trên LCD → hết 30s tự tắt + ACK.
- [ ] Nhấc cảm biến nước ra ngoài → bơm bị chặn, alert `GARDEN_LOW_WATER`.
- [ ] **Hơ tay vào DHT tới T ≥ 32°C** → quạt tự bật, ACK `Tu dong: bat quat`,
      LCD `QUAT:AUTO`, alert `GARDEN_HIGH_TEMP`; nguội về ≤ 30°C → quạt tự tắt.
- [ ] Gửi `cmd:"fan" on 60s` → quạt chạy đúng 60s, `fan_reason=manual`.
- [ ] Vẫy tay trước IR → bíp + LCD nhảy trang IR.
- [ ] Rút WiFi 20s → LCD `WIFI:-- MQTT:--` → tự nối lại.

---

## 9. Xử lý sự cố

| Triệu chứng | Nguyên nhân & cách xử |
|---|---|
| Quạt/bơm luôn bật khi mới cấp nguồn | Dây relay ngược logic: đổi `RELAY_*_ACTIVE_LOW` trong `config.h` |
| Quạt không bao giờ tự bật | DHT đọc lỗi (`dhtOk=false`, alert `GARDEN_SENSOR_FAULT`); kiểm tra dây GPIO14 + pull-up; hoặc T/H chưa chạm ngưỡng — xem `status` |
| Quạt tự bật/tắt liên tục | Giảm/điều chỉnh ngưỡng `FAN_TEMP_ON/OFF`; đã có hysteresis 2°C + 30s giữ trạng thái |
| Lệnh `cmd:"fan"` không tác động | Sai topic (`campus/control/garden-01`), sai JSON (`cmd` thường chữ thường), hoặc node mất MQTT — xem heartbeat |
| Web không thấy quạt | Backend chưa map `fan_state` — xem mục 7 ghi chú (raw telemetry vẫn có) |
| LCD không sáng / `Bus I2C bi ket` | Kiểm tra dây SDA/SCL (41/42), nguồn LCD; LCD 5V cần trở kéo lên 3.3V hoặc cấp 3.3V |
| `soil`/`water` âm hoặc kẹt 0%/100% | Chưa hiệu chuẩn `SOIL_RAW_*` / `WATER_RAW_*` — mục 4 |
| Serial không ra chữ | USB CDC On Boot phải Enabled; bấm RST sau khi mở Serial Monitor 115200 |
| Board reset liên tục | Nguồn relay/bơm/quạt cắm nhầm 3V3 ESP32 → tách nguồn riêng |

---

## 10. Chế độ offline — master gateway ESP (kien trúc lai)

Từ v1.2.1, hệ thống có **2 tầng tự hoạt động khi mất mạng**:

| Tầng | Thiết bị | Điều kiện | Hành vi |
|---|---|---|---|
| 1 (mới) | `master_01` gateway ESP | Mất MQTT ≥ 30s nhưng **router còn sống** | Điều phối garden qua **ESP-NOW theo MAC**: poll state 10s/lần, đất < 30% + đủ nước → bơm 60s (nghỉ 5 phút giữa các lần), cạn nước → tắt bơm khẩn cấp. MQTT hồi phục → trả quyền backend ngay |
| 2 (từ trước) | chính node garden | Router mất hẳn | `LOCAL_AUTO_ENABLED=1` trong `config.local.h` — node tự tưới cục bộ |

- Gateway không thay backend khi online — mọi lệnh vẫn qua web/voice/auto-irrigation.
- Khi offline, lịch sử lệnh chỉ nằm ở **Serial gateway** (`[GW-OFFLINE] ...`);
  muốn bù dữ liệu lên web xem `PROMPT_MASTER_ESPNOW_HYBRID.md` Bước 8.
- Cách test: làm theo `PROMPT_MASTER_ESPNOW_HYBRID.md` Bước 5 (ngắt Internet,
  giữ router sống).

---

## 11. Việc nâng cấp tiếp theo (tùy chọn)

1. **Web hiển thị quạt**: thêm `fan_state`/`fan_reason` vào `garden_readings` (DB),
   `backend/handlers/garden.py` (map field), `backend/api/garden.py` (API), types
   `smart_campus/src/types/campus.ts`, và nút bật quạt trên trang Garden (gửi
   `cmd:"fan"` như nút bơm).
2. **Camera OV3660**: chân camera 4–13/15–18 hiện trừ GPIO11 (relay quạt) — nếu bật
   camera thì dời relay quạt sang GPIO17/18 (sửa `PIN_RELAY_FAN` trong `config.h`).
3. ~~Buzzer kêu khi nóng~~ **ĐÃ LÀM (v1.2.1)**: còi thụ động GPIO47 bíp 2 tiếng khi
   quạt tự bật, LED GPIO48 báo quạt (`buzzer.cpp/.h`).

---

*Tài liệu này khớp firmware garden v1.2.1 + master gateway v1.0.0. Tham chiếu chi tiết:
`firmware/garden_01/README.md` (firmware), `firmware/garden_01/WIRING.md` (đấu dây),
`firmware/master_01/README.md` (gateway), `docs/MQTT_TOPICS.md` (hợp đồng MQTT mục 6
+ ESP-NOW mục 11), `PROMPT_MASTER_ESPNOW_HYBRID.md` (làm theo từng bước),
`docs/KICH_BAN_DEMO_GARDEN.md` (kịch bản demo trước lớp).*
