# PROMPT — ĐỒNG BỘ KỊCH BẢN "CÓ INTERNET / KHÔNG INTERNET" CHO CẢ 6 ESP

> Prompt + biên bản thực hiện (đã làm xong 2026-12-22). Mỗi bước là 1 prompt độc lập;
> giữ nguyên 100% chân & kịch bản gốc của từng firmware, chỉ THÊM kênh dự phòng.
> Xong bước nào → cập nhật `.md` của bước đó → `git commit` + `git push`.

## BỐI CẢNH

6 board: `garden-01`, `master_01`, `classroom_a101`, `parking-01`, `parking-02`, `pool-01`.
**Có Internet**: cả 6 nói MQTT EMQX → web (đã xong từ trước).
**Không Internet** (router còn sống): trước đây chỉ `master_01 ↔ garden_01` có ESP-NOW;
4 board còn lại chạy local thuần, gateway không đọc/điều khiển được và sự kiện không gửi bù.

## BƯỚC 0 — Chốt hợp đồng ESP-NOW v2 (dùng chung `espnow_protocol.h`, copy 6 nơi)

- `espnow_cmd_t` (12 byte): thêm `ECMD_BUZZER 0x06` (kích hoạt còi/LED cảnh báo tại chỗ).
- `espnow_state_t` (28 byte, type `0x81`): giữ nguyên trường, ý nghĩa theo từng board:
  | Board | `pump` | `fan` | `soil` | `hum` | `water` | `flags` |
  |---|---|---|---|---|---|---|
  | garden-01 | bơm | quạt | đất % | độ ẩm KK | nước % | DHT_OK/IR |
  | parking-01 | bãi đầy | 0 | 0 | -1 | số xe trong bãi | IR (có xe ở cổng) |
  | parking-02 | 0 | đang báo động | giá trị khí | độ ẩm | 0 | ALERT (khí/lửa) |
  | pool-01 | vòi sen | bơm PWM chạy | mực nước (cm) | -1 | mực nước (cm) | MANUAL |
  | classroom | đèn | quạt | chỉ số KK | khoảng cách (cm) | 0 | ALERT (lửa) / IR |
- `espnow_alert_t` (**86 byte**, type `0x82`): node **broadcast** khi mất MQTT —
  `level` (0 critical,1 warning,2 info), `code[16]`, `message[64]` UTF-8.
- `static_assert` kích thước cả 3 struct (12/28/86).

**Nghiệm thu:** 6 bản `espnow_protocol.h` giống hệt nhau; static_assert khớp.

## BƯỚC 1 — Sửa `garden_01/espnow_link.cpp` + thêm link cho 4 node

```
1. garden `sendState()`: gọi ensurePeer(peerMac) (esp_now_add_peer) TRƯỚC esp_now_send
   (thiếu bước này node không trả lời được — bug tiềm ẩn trước đây).
   Thêm nhánh ECMD_BUZZER -> buzzer_double(120).
2. parking_01/espnow_link: state như bảng trên; nhận PUMP=barie(on=open/off=closed),
   BUZZER=coi+LED đỏ, REBOOT; helper trong .ino: baiDayNow(), coVaoNow(),
   espnow_apply_gate(), espnow_apply_buzzer().
3. parking_02/espnow_link: state từ g_temp/g_hum/g_gasValue/g_alarm (biến toàn cục
   thêm vào .ino); nhận BUZZER (espnow_beep_local), REBOOT; thêm espnow_send_alert()
   broadcast (thêm peer FF:FF:FF:FF:FF:FF ở init).
4. pool_01/espnow_link: state từ lastWaterLevel/currentMotor1/lastPwmOut; nhận
   PUMP=cửa hồ (on=open), FAN=vòi sen (on=on), REBOOT; helper trong .ino
   manualModePublic(), espnow_apply_gate(), espnow_apply_sprayer() (đều set MANUAL).
5. classroom_a101/espnow_link: state từ sensors_get()/relay_*; nhận PUMP=đèn,
   FAN=quạt, REBOOT.
Mỗi node: include "espnow_link.h"; espnow_link_init() trong setup SAU WiFi begin;
espnow_link_update() trong loop. KHÔNG đổi bất kỳ #define chân nào.
```

**Nghiệm thu:** 4 thư mục có `espnow_link.cpp/.h` + `espnow_protocol.h`; ngoặc cân bằng;
`[ESPNOW] San sang (<node>)` in ra Serial khi nạp.

## BƯỚC 2 — Hàng đợi gửi bù sự kiện khi mất MQTT (RAM, giữ nguyên payload)

```
- parking_01: publishOrQueue() thay guiMQTT cho entry/exit/alert (hàng đợi 16, phân biệt
  loại topic); flushPendingQueue() gọi khi reconnectMQTT thành công + mỗi loop khi online.
  Payload đã có event_time gốc -> web nhận đúng giờ dù gửi trễ.
- parking_02: publishAlert() -> nếu online publish ngay; nếu offline: espnow_send_alert()
  + lưu hàng đợi 8 (level/code/message); flushAlertQueue() khi online lại.
- pool_01: publishPoolEntry() -> offline thì lưu pendQ (6) rồi flushPendingQueue() khi
  MQTT connect lại; publishShower() bỏ qua khi offline (dữ liệu định kỳ, không cần bù).
- classroom_a101: không buffer (telemetry định kỳ) — chỉ cần ESP-NOW.
```

**Nghiệm thu:** rút Internet (giữ router), quẹt thẻ parking-01 → Serial in
`[OFFLINE] Da luu su kien cho gui bu`; bật lại mạng → web xuất hiện lịch sử với giờ gốc.

## BƯỚC 3 — Gateway `master_01`

```
1. config.local.h (và .example): PEER_COUNT 5, PEERS:
   garden-01 14:C1:9F:2B:38:E8 · classroom_a101 30:76:F5:91:06:44 ·
   parking-01 30:76:F5:90:C9:4C · parking-02 30:76:F5:92:7E:00 · pool-01 68:9D:D2:C1:58:4C
2. onEspnowRecv(): nhận cả 0x81 (state) và 0x82 (alert 86 byte) — alert: log
   [GW-OFFLINE] ALERT <node> [CODE]: message; lưu hàng đợi 10; nếu code chứa "FLAME" và
   có parking-01 trong PEERS → gửi ECMD_BUZZER (mirror còi báo cháy).
3. offline_rules(): CHỈ áp dụng tưới tự động cho node_id bắt đầu bằng "garden"
   (các node khác chỉ đọc state — tránh hiểu nhầm soil/water).
4. flushPendingAlerts(): khi MQTT online lại → publish campus/parking/alert
   {node_id, level, code, message, source:"espnow-gateway", timestamp}.
5. sendCmd forward declaration trước callback; #include <time.h>.
```

**Nghiệm thu:** gateway Serial in `peers=5/5` khi offline-mode; `[GW-OFFLINE] ALERT ...`
khi parking-02 báo cháy lúc mất mạng; có mạng lại → web Cảnh báo xuất hiện alert đó.

## BƯỚC 4 — Kiểm thử thực địa (làm sau khi nạp)

```
1. Nạp cả 6 board (đúng board/thư viện từng cái). Bật mạng: web thấy đủ 6 node online.
2. Rút Internet (rút cáp WAN / tắt 4G của hotspot — GIỮ router sống) ≥ 30s:
   - master in `CHE DO OFFLINE: dieu phoi bang ESP-NOW`, peers=5/5.
   - garden: đất khô → gateway bơm 60s qua ESP-NOW (rules cũ).
   - parking-02: đưa lửa → TFT + còi kêu; gateway in ALERT PARKING_FLAME và
     parking-01 kêu còi/LED đỏ (mirror); quẹt thẻ parking-01 → LCD chạy bình thường,
     gateway thấy state mới (bãi/số xe).
   - pool-01: E3F mở cửa → gateway poll thấy mực nước; gửi PUMP từ gateway (tuỳ chọn
     test bằng esp_now) → servo mở.
   - classroom: gateway đọc được đèn/quạt/khí/lửa; gửi lệnh đèn/quạt hoạt động.
3. Cắm mạng lại: gateway in `TRA QUYEN dieu phoi cho backend`; các sự kiện đã lưu
   (entry/exit/alert/pool entry) tự gửi bù lên web với timestamp gốc.
```

**Nghiệm thu (checklist):** cả 6 board đều: (a) online đủ qua MQTT, (b) local scenario
chạy khi mất mạng, (c) gateway đọc được state qua ESP-NOW, (d) sự kiện quan trọng được
lưu và gửi bù, (e) master mirror còi báo cháy.

## BƯỚC 5 — Tài liệu + commit

- `docs/MQTT_TOPICS.md` mục 11 (v2: alert packet + ECMD_BUZZER + bảng ý nghĩa state theo board).
- `docs/TOAN_BO_HE_THONG.md` mục 4.4 + bảng phần cứng + mục 10.
- `firmware/*/README.md`: thêm mục ESP-NOW offline + hàng đợi gửi bù.
- `docs/CHANGELOG.md`, `PROGRESS.md`, file prompt này.
- Commit: "feat(offline): dong bo kich ban mat Internet cho ca 6 board (ESP-NOW v2 + alert
  broadcast + gui bu su kien + gateway 5 peer + mirror coi chay)" → push → A1–A6.
