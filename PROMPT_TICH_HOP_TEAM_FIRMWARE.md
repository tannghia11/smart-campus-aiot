# PROMPT — TÍCH HỢP 3 FIRMWARE NHÓM `team/` VÀO HỆ THỐNG SMART CAMPUS (web Vercel hiện tại)

> **Đọc kỹ file này trước khi làm.** Mỗi bước là 1 prompt độc lập; làm đúng thứ tự;
> xong bước nào: nghiệm thu theo tiêu chí của bước đó → cập nhật file `.md` liên quan
> → `git commit` + `git push` → mới sang bước kế.
>
> **Mục tiêu**: đưa 3 board của nhóm (2 ESP bãi xe + 1 ESP hồ bơi) vào hệ thống
> Smart Campus đang chạy (web Vercel + backend Render + EMQX Cloud + TiDB) mà:
> 1. **GIỮ NGUYÊN 100% sơ đồ chân** đã đấu trên từng board (không đổi dây nào).
> 2. **GIỮ NGUYÊN 100% kịch bản** sẵn có của từng firmware (không xóa/bớt tính năng,
>    màn hình, nút, logic điều khiển — chỉ **thêm** phần mạng MQTT để khớp web).
> 3. Nạp là chạy: `config.local.h` chuẩn, đúng node_id mà web đang chờ.

---

## BỐI CẢNH — 3 firmware gốc trong `team/`

| Thư mục gốc | Board | MAC (ghi trong nguồn) | Chức năng gốc | Vấn đề hiện tại |
|---|---|---|---|---|
| `team/parking_esp_1/` | ESP32 | `30:76:f5:92:7e:00` | **Hệ thống cảnh báo cháy**: TFT ILI9341 2.4", DHT11, MQ-2 (khí), cảm biến lửa, còi | Độc lập — chưa có WiFi/MQTT |
| `team/parking_esp_2/` | ESP32 | `30:76:f5:90:c9:4c` | **Bãi xe RFID**: MFRC522, LCD 20x4 3 màn, IR vào/ra, LDR ánh sáng, LED đỏ/xanh, còi, nút nhấn (ngắt), lưu NVS, đồng bộ giờ VN | Đang nói chuyện **ThingsBoard** (không phải EMQX của hệ thống) |
| `team/code_swimming_pool/` | ESP32-S3 | `68:9D:D2:C1:58:4C` | **Hồ bơi PID**: servo cổng, E3F/E18, relay vòi sen, bơm R385 PWM, HC-SR04 + bộ lọc trung vị, OLED 0.96", 4 nút, ESP-NOW "Node 3" | Đang nói chuyện **ThingsBoard** + gửi ESP-NOW |

**Web Vercel đang chờ gì** (hợp đồng backend đã có sẵn, không sửa backend):

| Node | Topic đăng ký | Topic telemetry/sự kiện | Topic điều khiển |
|---|---|---|---|
| `parking-01` | `campus/parking/register` | `campus/parking/entry`, `campus/parking/exit`, `campus/parking/alert` | `campus/control/parking-01` `{cmd:"gate", state:"open|closed|deny"}` |
| `parking-02` | `campus/parking/register` | `campus/parking/alert` (+ heartbeat) | (không cần điều khiển) |
| `pool-01` | `campus/pool/register` | `campus/pool/entry`, `campus/pool/shower`, `campus/pool/alert` | `campus/control/pool-01` `{cmd:"gate", state:"open|closed"}` và `{cmd:"sprayer", state:"on|off"}` |
| tất cả | `campus/nodes/<node_id>/status` (retained, 6–10s) | heartbeat `{status:"online", ip, mac, rssi, uptime, free_heap, firmware}` | — |

**Payload chính xác backend đang parse** (không được sai tên trường):

```jsonc
// campus/parking/entry  (và exit tương tự, event_time = giờ VN ISO)
{ "node_id":"parking-01", "rfid_uid":"A1B2C3D4", "plate_number":"51A-12345",
  "event_time":"2026-12-21T18:00:00", "barrier":"open",
  "auth_result":"granted|denied", "match_type":"rfid_only",
  "note":"Thẻ lạ – chưa đăng ký", "firmware":"2.1.0", "ip":"…", "mac":"…", "rssi":-60, "uptime":120, "free_heap":150000 }

// campus/parking/alert
{ "node_id":"parking-02", "level":"critical|warning|info", "code":"PARKING_FLAME|PARKING_GAS_LEAK|PARKING_LIGHT_CHANGE|PARKING_FULL",
  "message":"Nội dung tiếng Việt có dấu", "firmware":"2.1.0", "ip":"…", "mac":"…", "uptime":120 }

// campus/pool/entry   (khi servo mở cửa cho người vào)
{ "node_id":"pool-01", "pool_type":"small", "height_cm":128.5, "gate_status":"open|closed",
  "note":"Do mực nuoc binh 12.8 cm (he so x10)", "firmware":"2.1.0", "ip":"…", "mac":"…", "uptime":120 }

// campus/pool/shower  (khi E18/vòi sen thay đổi, và định kỳ 30s)
{ "node_id":"pool-01", "person_detected":true, "sprayer_state":"on", "trigger_mode":"auto|manual",
  "firmware":"2.1.0", "ip":"…", "mac":"…", "uptime":120 }
```

**Quyết định ánh xạ đã chốt** (không đổi trong lúc làm):

- `parking_esp_2` (RFID + LCD) → **`parking-01`** — cổng chính vào/ra.
- `parking_esp_1` (cảnh báo cháy/khí) → **`parking-02`** — node phụ chỉ báo cảnh báo.
- `code_swimming_pool` → **`pool-01`**.
- MQTT chuyển từ ThingsBoard sang **EMQX Cloud TLS 8883** (giống garden: `WiFiClientSecure.setInsecure()` + `PubSubClient`, user/pass trong `config.local.h`).
- **Hồ bơi — quy ước chiều cao**: phần cứng đo **mực nước bình** (0–20 cm); web đòi
  `height_cm` (cm chiều cao người, hồ nhỏ ≥ 120). Quy ước: `height_cm = mực nước × 10`
  (hệ số `POOL_HEIGHT_SCALE = 10`, khai trong `config.local.h`) và `pool_type = "small"`,
  `note` ghi rõ "Do muc nuoc binh x cm (he so x10)" → minh bạch, không bịa dữ liệu.
- **Điều khiển từ web** (`cmd:"gate"/"sprayer"`) sẽ **tự chuyển node sang MANUAL** rồi thi
  hành (đồng bộ cách ThingsBoard RPC cũ hoạt động) — kịch bản nút nhấn/PID không đổi.
- Thẻ RFID của nhóm phải khớp RFID trong bảng Users (web → Hồ sơ → Thêm hồ sơ, nhập
  UID in hoa không dấu hai chấm, vd `A1B2C3D4`) — nếu chưa có thì vào web đăng ký.

---

## LUẬT BẤT BIẾN (mọi bước)

1. **Không đổi bất kỳ `#define` chân nào** (bảng dưới là chân cuối cùng):

| Board | Chân (giữ nguyên tuyệt đối) |
|---|---|
| parking_esp_1 | TFT: CS 17, RST 22, DC 21, MOSI 13, SCK 15 · DHT11 14 · MQ-2 34 · Lửa 35 · Còi 25 |
| parking_esp_2 | MFRC522 SS 5 / RST 22 · LCD20x4 13,14,27,26,25,33 · IR vào 34, IR ra 35 · Còi 4 · LED đỏ 16, xanh 15 · LDR AO 32 (DO 17) · Nút 21 |
| code_swimming_pool | E3F 4 · E18 5 · Relay vòi sen 6 · Servo 7 · Trig 15 / Echo 16 · PWM R385 17 · OLED SDA 8 / SCL 9 · Nút 10/11/12/13 · RGB 48 & 38 |

2. **Không xóa/bớt kịch bản**: mọi màn hình, nút, chế độ AUTO/MANUAL, PID + setpoint +
   tạm dừng 3s, ESP-NOW, lưu NVS, chống dội/ngắt, còi, LED… phải còn nguyên trong code.
3. **Chỉ thêm**: WiFi + MQTT(EMQX) + JSON payload đúng hợp đồng + xử lý lệnh điều khiển
   từ web + config tách sang `config.local.h` (không hardcode WiFi/pass/token trong .ino).
4. Giữ nguyên thư viện gốc của từng board (MFRC522, LiquidCrystal, Adafruit_ILI9341/
   SSD1306/GFX, ESP32Servo, DHT…) — **thêm** `WiFiClientSecure` (đã có sẵn trong core).
5. Xong mỗi bước: **Verify (compile) từng board phải OK**, cập nhật `.md` theo bước,
   `git commit` + `git push` rồi mới sang bước kế.

---

## BƯỚC 0 — Đọc hiểu & đối chiếu (không sửa code)

```
Đọc 3 file trong team/, liệt kê:
1. Mọi #define chân của từng board (so với bảng luật bất biến ở trên — phải khớp 100%).
2. Toàn bộ "kịch bản" của từng firmware (màn hình, nút, chế độ, lưu trữ, ngắt…)
   dạng danh sách — đây là danh sách phải còn nguyên sau khi tích hợp.
3. Điểm giao tiếp mạng hiện tại (parking_esp_2 & pool: ThingsBoard; parking_esp_1: không có).
4. Payload ThingsBoard hiện tại → đối chiếu payload campus ở trên, chỉ ra khác biệt.
KHÔNG sửa file nào. Báo cáo ≤ 30 dòng.
```

**Nghiệm thu:** danh sách chân khớp 100%; danh sách kịch bản đầy đủ (dùng làm checklist
nghiệm thu ở Bước 6).

---

## BƯỚC 1 — Copy `team/` vào `firmware/` (đổi tên theo node)

```
1. Copy nguyên trạng:
   team/parking_esp_2 → firmware/parking_01   (parking_esp_2.ino → parking_01.ino)
   team/parking_esp_1 → firmware/parking_02   (parking_esp_1.ino → parking_02.ino)
   team/code_swimming_pool → firmware/pool_01 (code_swimming_pool.ino → pool_01.ino)
   (giữ nguyên tên .ino trùng tên thư mục — yêu cầu của Arduino IDE)
2. git add + commit riêng bước copy ("chore(firmware): copy firmware team...")
   để diff các bước sau chỉ là phần THÊM.
3. Tạo config.local.h.example cho từng board:
   WIFI_SSID / WIFI_PASSWORD / MQTT_HOST (o0057f6f...emqxsl.com) / MQTT_PORT 8883 /
   MQTT_USE_TLS 1 / MQTT_USER / MQTT_PASS + (pool_01 thêm POOL_HEIGHT_SCALE 10,
   parking_01 thêm MAX_SLOTS nếu muốn) — KHÔNG commit file config.local.h thật.
```

**Nghiệm thu:** 3 thư mục mới nằm đúng chỗ, compile bản gốc chưa sửa được (Verify OK
trên đúng board), diff đã commit tách bạch.

---

## BƯỚC 2 — `parking-02` (cảnh báo cháy/khí): thêm WiFi + MQTT + heartbeat + alert

```
Sửa firmware/parking_02/parking_02.ino (thêm, KHÔNG xóa dòng cũ trừ chỗ cần include):
1. #include WiFi.h, WiFiClientSecure.h, PubSubClient.h, ArduinoJson.h + "config.h"
   (config.h mới đọc config.local.h: WIFI_*, MQTT_*).
2. Thêm WiFi STA (retry 10s), WiFiClientSecure.setInsecure() + PubSubClient
   (EMQX 8883, user/pass), clientId = "parking-02-" + efuse hex.
3. Publish:
   - 1 lần khi online: campus/parking/register
     {node_id:"parking-02", name:"Parking Fire Warning Node", role:"parking",
      firmware:"2.1.0", ip, mac:30:76:f5:92:7e:00}
   - Heartbeat mỗi 10s (retained): campus/nodes/parking-02/status
     {node_id, name, role:"parking", status:"online", ip, mac, firmware:"2.1.0",
      rssi:WiFi.RSSI(), uptime:millis()/1000, free_heap:ESP.getFreeHeap()}
   - CẢNH BÁO khi trạng thái khí/lửa CHUYỂN (không lặp): campus/parking/alert
     {node_id:"parking-02", level:"critical", code:"PARKING_FLAME",
      message:"Phát hiện lửa tại bãi xe!", ...} và code "PARKING_GAS_LEAK"
      message "Nồng độ khí vượt ngưỡng (giá trị …)"; khi trở về an toàn gửi 1 lần
      level:"info" code "PARKING_SAFE" message "Khí/lửa đã an toàn trở lại".
   - Mọi payload thêm firmware/ip/mac/rssi/uptime.
4. Lưu ý: giữ nguyên toàn bộ logic TFT/buzzer/ngưỡng — MQTT chỉ ĐỌC trạng thái có sẵn.
5. Chống lặp: chỉ publish khi bool trạng thái đổi (biến lastGasAlert/lastFlameAlert).
```

**Nghiệm thu:**
- Verify OK; nạp board → Serial thấy MQTT connected + heartbeat 10s/lần.
- Web: Master & Thiết bị thấy **parking-02 online**; đốt lửa/giả khí → **Trung tâm Cảnh báo**
  có alert `PARKING_FLAME`/`PARKING_GAS_LEAK` **tiếng Việt theo nguồn phát**; tắt nguồn
  nhiệt → alert `PARKING_SAFE` (info).
- Màn TFT + còi hoạt động **y như trước** (checklist Bước 0).

---

## BƯỚC 3 — `parking-01` (RFID bãi xe): thay ThingsBoard bằng EMQX + đúng hợp đồng web

```
Sửa firmware/parking_01/parking_01.ino:
1. Bỏ hardcode WiFi/token → đọc config.h (config.local.h). Đổi MQTT sang EMQX TLS 8883
   (WiFiClientSecure.setInsecure()), clientId "parking-01-…".
2. Giữ NGUYÊN: NVS (xe + cấu hình), đồng bộ giờ VN (NTP + HTTP fallback), LCD 3 màn +
   kịch bản tự chuyển, nút nhấn ngắt + 30s xem tay, LDR 5 mức + sự kiện SÁNG/TỐI,
   còi/LED, BAT_BUOC_CHE_IR, đăng ký/xóa thẻ, MAX_SLOTS…
3. THAY topic/payload ThingsBoard bằng campus:
   - Khi online: campus/parking/register {node_id:"parking-01", name:"Smart Parking Node",
     role:"parking", firmware:"2.1.0", ip, mac:30:76:f5:90:c9:4c}.
   - Heartbeat 6–10s retained campus/nodes/parking-01/status (như Bước 2).
   - Quẹt thẻ ĐÃ ĐĂNG KÝ + IR vào: publish campus/parking/entry
     {node_id:"parking-01", rfid_uid:<UID>, plate_number:<biển số đã chuẩn hóa>,
      event_time:<giờ VN ISO, ví dụ 2026-12-21T18:05:00 — có sẵn từ đồng bộ giờ>,
      barrier:"open", auth_result:"granted", match_type:"rfid_only",
      note:"Ra vao qua RFID", firmware/ip/mac/rssi/uptime/free_heap}.
   - Thẻ ĐÃ ĐĂNG KÝ + IR ra: campus/parking/exit (tương tự, note kèm thời gian gửi xe
     "TG gui: 2h15p" nếu có).
   - Thẻ LẠ: KHÔNG publish entry/exit — chỉ cảnh báo qua campus/parking/alert
     {level:"warning", code:"PARKING_UNKNOWN_CARD", message:"Thẻ lạ <uid> - cần đăng ký"};
     kịch bản LCD/còi "Thẻ lạ" giữ nguyên (chờ nhập biển số theo kịch bản cũ — đăng ký
     qua web Hồ sơ là đủ, phần nhận lệnh TB cũ có thể giữ mã nhưng không cần thiết).
   - Bãi đầy: campus/parking/alert {level:"warning", code:"PARKING_FULL",
     message:"Bãi đã hết chỗ (<MAX_SLOTS> xe)"}.
   - Trời đổi SÁNG/TỐI (đã có kịch bản): thêm publish campus/parking/alert
     {level:"info", code:"PARKING_LIGHT", message:"Trời SÁNG trở lại - cường độ 78%"}.
   - NHẬN LỆNH: subscribe campus/control/parking-01:
     {cmd:"gate", state:"open"}  → LED xanh + 1 tiếng còi + mở "làn" (giữ 3s như hold_Delay);
     {cmd:"gate", state:"closed"|"deny"} → LED đỏ + còi ngắn.
4. Chú ý thời gian: event_time dùng strftime ISO "%Y-%m-%dT%H:%M:%S" (đã có đồng bộ giờ).
```

**Nghiệm thu:**
- Nạp board → web thấy **parking-01 online**; thẻ đã đăng ký (tạo trước ở web Hồ sơ với
  RFID = UID thật) + che IR vào → web **Smart Parking** xuất hiện dòng lịch sử
  "Được phép" đúng tên người; thẻ lạ → alert `PARKING_UNKNOWN_CARD` trên **Trung tâm
  Cảnh báo**; bãi đầy (đưa 3 thẻ vào) → alert `PARKING_FULL`.
- Web bấm **Mở barie** → LED xanh + còi; **Đóng/Từ chối** → LED đỏ.
- **Toàn bộ checklist kịch bản gốc Bước 0 vẫn đạt** (3 màn LCD, nút, LDR, NVS, giờ VN…).

---

## BƯỚC 4 — `pool-01` (hồ bơi PID): thay ThingsBoard bằng EMQX + hợp đồng web

```
Sửa firmware/pool_01/pool_01.ino:
1. Bỏ hardcode WiFi/token → config.h (config.local.h). MQTT → EMQX TLS 8883
   (WiFiClientSecure.setInsecure()), clientId "pool-01-…". GIỮ nguyên: ThingsBoard RPC
   handlers cũ có thể xóa an toàn (thay bằng bộ xử lý campus bên dưới) — mọi kịch bản
   vật lý (nút, PID, setpoint, ESP-NOW, OLED) GIỮ NGUYÊN.
2. Publish:
   - Online: campus/pool/register {node_id:"pool-01", name:"Smart Swimming Pool Node",
     role:"pool", firmware:"2.1.0", ip, mac:68:9D:D2:C1:58:4C}.
   - Heartbeat 6s retained campus/nodes/pool-01/status (như các board khác).
   - CỬA: khi servo MỘT LẦN mở cho người (sự kiện E3F mở cửa, AUTO hoặc do web):
     publish campus/pool/entry
     {node_id:"pool-01", pool_type:"small",
      height_cm: lastWaterLevel * POOL_HEIGHT_SCALE,
      gate_status:"open", note:"Do muc nuoc binh <x> cm (he so x<SCALE>)", firmware/ip/mac/uptime…}
     (chỉ publish khi có thay đổi; chống lặp: 1 entry / lần mở cửa).
   - VỈ SEN: khi trạng thái relay/E18 ĐỔI và định kỳ 30s: campus/pool/shower
     {node_id:"pool-01", person_detected:<E18 đang có người>,
      sprayer_state:"on"|"off", trigger_mode: manualMode ? "manual" : "auto", firmware/ip/mac/uptime…}
   - Nhận lệnh campus/control/pool-01:
     {cmd:"gate", state:"open"|"closed"}  → đặt manualMode = true (như nhấn nút Mode)
       + servo ANGLE_OPEN/ANGLE_CLOSE (bỏ qua setpointPaused);
     {cmd:"sprayer", state:"on"|"off"}    → manualMode = true + relay mini pump on/off;
     Sau khi nhận lệnh: needImmediatePublish = true, needOledRefresh = true (như cũ).
3. Giữ nguyên: 4 nút nhấn, PID + setpoint + tạm dừng 3s, ESP-NOW "Node 3", OLED 4 dòng,
   RGB tắt, bộ lọc trung vị, chống dội E3F/E18.
```

**Nghiệm thu:**
- Nạp board → web thấy **pool-01 online**.
- Đưa vật cản trước E3F (mô phỏng người đến cửa) → servo mở, web **Swimming Pool** có
  mục **Lịch sử vào hồ** mới: chiều cao = mực nước × 10, kết quả Được phép/Từ chối đúng
  ngưỡng hồ nhỏ trên web (Settings), trạng thái "Cửa hồ: Đang mở".
- Kích E18 / bật vòi sen bằng nút → **Lịch sử tắm tráng** mới (Có người, Vòi phun on,
  Chế độ: Tự động hoặc Thủ công khi điều khiển từ web).
- Web bấm **Mở cửa hồ / Đóng cửa hồ / Bật–Tắt vòi phun** → board thi hành thật (servo/
  relay) và OLED cập nhật.
- Toàn bộ kịch bản gốc (4 nút, PID bám setpoint, tạm dừng 3s khi chỉnh setpoint, ESP-NOW,
  OLED) vẫn chạy — checklist Bước 0.

---

## BƯỚC 5 — Tài liệu firmware (mỗi board 1 cặp README + WIRING)

```
Với từng board (parking_01, parking_02, pool_01):
- README.md: node_id, MAC, WiFi/MQTT qua config.local.h, danh sách topic publish/subscribe,
  bảng ánh xạ kịch bản cũ → dữ liệu web, hướng dẫn nạp (board đúng của từng ESP: ESP32 DevKit
  hay ESP32S3 — đọc MAC comment trong nguồn; đúng thư viện cần cài: MFRC522, LiquidCrystal,
  Adafruit ILI9341/GFX, Adafruit SSD1306/GFX, ESP32Servo, DHT, ArduinoJson, PubSubClient).
- WIRING.md: bảng chân Y NHƯNG NGUYÊN (từ #define), nguồn cấp, lưu ý (cầu phân áp Echo,
  biến trở LDR, MW…). Ghi rõ: "không thay đổi bất kỳ dây nào so với bản gốc".
```

**Nghiệm thu:** 6 file md mới; chân trong WIRING khớp 100% `#define` trong code.

---

## BƯỚC 6 — Nạp thật + nghiệm thu toàn hệ thống

```
1. Nạp lần lượt (MỖI LẦN CHỈ CẮM 1 BOARD, xem banner Serial đúng board):
   parking-02 → parking-01 → pool-01.
2. Trên web kiểm theo từng board (đăng nhập admin):
   - Master & Thiết bị: 3 node mới online đúng tên/firmware/IP/MAC.
   - Parking: lịch sử vào/ra có tên người (nếu RFID khớp hồ sơ), lượt từ chối khi thẻ lạ;
     bấm Mở/Đóng barie → board phản ứng.
   - Cảnh báo: alert từ parking-02 (lửa/khí), thẻ lạ, bãi đầy, đổi sáng/tối — có dấu.
   - Pool: Lịch sử vào hồ (chiều cao = mực nước × 10), Lịch sử tắm tráng realtime;
     bấm Mở/Đóng cửa hồ, Bật–Tắt vòi phun → board thi hành.
   - Trợ lý AI: hỏi "tình trạng hệ thống?" phải nhắc parking/pool.
3. Chạy lại từng kịch bản gốc ở Bước 0 trên từng board — KHÔNG được mất kịch bản nào.
4. Mobile 390px không tràn ngang; console 0 lỗi.
```

**Nghiệm thu:** toàn bộ checklist trên đạt + ảnh/video minh chứng; danh sách kịch bản gốc
Bước 0 tick đủ 100%.

---

## BƯỚC 7 — Tài liệu hệ thống + commit cuối

```
Cập nhật cùng nhau:
- docs/CHANGELOG.md: mục mới "Tich hop firmware parking-01/02 + pool-01 (nhom team)".
- docs/TOAN_BO_HE_THONG.md: mục 3 (phần cứng) + mục 10 (bỏ ghi "chưa có firmware").
- docs/KICH_BAN_DEMO_MASTER_GARDEN.md mục 3.2: checklist thêm node parking/pool -> tick.
- docs/DANH_GIA_WEB_VERCEL.md mục 10: gạch "parking/pool chưa có firmware".
- PROGRESS.md: trạng thái 3 node mới.
- README.md: bảng firmware (thêm 3 dòng).
Commit: "feat(firmware): tich hop parking-01/02 + pool-01 tu team (giu nguyen chan &
kich ban, them MQTT EMQX + hop dong web)" → push → chạy A1–A6.
```

**Nghiệm thu cuối:** web Tổng quan hiển thị **8/8 node đúng trạng thái thật**; mọi phân hệ
có dữ liệu thật; tài liệu khớp code.

---

## Rủi ro & lưu ý đã tính trước

| Rủi ro | Xử lý |
|---|---|
| EMQX Cloud bắt TLS | dùng `WiFiClientSecure.setInsecure()` (giống garden); sau này dán CA vào `MQTT_ROOT_CA` |
| `pool-01` là ESP32-S3, `parking_*` là ESP32 classic | chọn đúng board khi nạp (đọc MAC comment); code dùng API chung nên không vấn đề |
| `height_cm` là mực nước × 10 (quy ước) | ghi rõ trong `note` + README; nếu sau này gắn cảm biến đo người thật chỉ đổi `POOL_HEIGHT_SCALE` |
| Thẻ RFID của nhóm khác UID trong DB Users | đăng ký qua web Hồ sơ (nhập UID in hoa); hoặc backend sẽ tự tạo alert "thẻ lạ" đúng kịch bản |
| Hai firmware parking dùng chung chân 34/35/4… nhưng là 2 board khác nhau | không xung đột — mỗi board chạy firmware riêng |
| Nút nhấn parking_esp_2 dùng ngắt, còi dùng `tone()` chặn | giữ nguyên kịch bản; MQTT publish chỉ khi rảnh (đã có `needImmediatePublish`) |
| ThingsBoard code cũ | bỏ an toàn phần giao tiếp TB (thay bằng campus); kịch bản vật lý không đổi |
