# PROMPT — DEMO THEO THỨ TỰ: Master → Garden → Classroom → (Parking, Pool sau)

> Prompt chuẩn từng bước đưa cho agent/đồng đội thực hiện buổi demo. Kịch bản chi tiết
> người đọc nằm ở `docs/KICH_BAN_DEMO_MASTER_GARDEN.md`. Làm **đúng thứ tự**; xong
> bước nào tick bước đó + cập nhật file .md của bước đó ngay.

---

## Chuẩn bị (bắt buộc trước mọi bước khác)

```
Kiểm tra trạng thái 2 board:
- garden_01 Serial 115200: banner v1.2.1, [ESPNOW] San sang, [SYS] ... espnow=ok mac=14:C1:9F:2B:38:E8
- master_01 Serial 115200: banner MASTER GATEWAY v1.0.0, 1 peer, [SYS] mode=ONLINE ... peers=0/1
- Hiệu chuẩn cảm biến đất/nước theo docs/KICH_BAN_DEMO_MASTER_GARDEN.md mục 0.1;
  xác nhận lúc đầu: water > 25% và soil < 30% khi làm khô.
KHÔNG chuyển sang bước sau khi chưa đủ các điều kiện trên.
```

---

## Bước 1 — Khởi động 2 board (Giai đoạn 1)

```
Cắm nguồn, chờ 10s. Đọc và xác nhận:
- Serial garden: MQTT "Da ket noi broker" + REGISTER + DATA (có fan_state)
- Serial gateway: [MQTT] Da ket noi broker; [SYS] mode=ONLINE wifi=1 mqtt=1 peers=0/1
- Web (Smart Garden + Master & Thiết bị): garden-01 online fw 1.2.1; master online fw 1.0.0
Nếu master online fw 2.2.0+master là đang thấy heartbeat cũ — xem lại /api/nodes.
Chụp ảnh cả hai nơi. Cập nhật PROGRESS.md nếu cần.
```

**Nghiệm thu:** 2 board online đúng firmware, ảnh chụp đủ.

---

## Bước 2 — Cảm biến & tự động tại node

```
1. Vẫy tay trước LM393 (GPIO38): nghe buzzer bíp 1 tiếng; web telemetry ir_detected true.
2. Hơ nóng/đưa nguồn nhiệt sát DHT22 đến khi T >= 32°C:
   mong đợi: Serial "ACK: Tu dong: bat quat", buzzer bíp 2 tiếng, LED GPIO48 sáng,
   quạt quay, web alert GARDEN_HIGH_TEMP + fan_state on.
   Bỏ nguồn nhiệt: T <= 30°C (>=30s sau) -> quạt tắt, LED tắt, fan_state off.
3. Nhấc cảm biến nước ra (water <= 25%): bấm bơm trên web -> bị từ chối,
   ACK "TU CHOI: muc nuoc qua thap", alert GARDEN_LOW_WATER. Cắm lại -> bật được.
Ghi kết quả từng ý đạt/không đạt.
```

---

## Bước 3 — Điều khiển ONLINE từ web

```
1. Web Smart Garden -> Manual -> Bật máy bơm (30s).
   Mong đợi: bơm chạy; Serial garden ACK "Da bat bom 30s"; hết 30s tự tắt + ACK.
2. Serial gateway phải KHÔNG in [GW-OFFLINE] (không tự gửi lệnh khi online).
3. Web -> Master & Thiết bị -> Lịch sử lệnh: dòng pump source=dashboard kèm ACK.
4. Web -> Auto, ngưỡng 30%: làm đất khô -> backend tự pump source=auto-irrigation.
   Nhúng đất vào nước (soil>=60%) -> bơm tắt.
```

**Nghiệm thu:** lệnh từ web/backend chạy, gateway im lặng, lịch sử lệnh có ACK.

---

## Bước 4 — MẤT MẠNG: master điều khiển garden bằng ESP-NOW

```
CÁCH NHANH (không đụng mạng trường):
1. firmware/master_01/config.local.h: MQTT_HOST "192.0.2.1" -> nạp lại CHỈ board master.
2. Chờ ~30s: Serial gateway "[GW] Mat MQTT >= 30s -> CHE DO OFFLINE ...",
   sau đó mỗi 10s "[ESPNOW] cmd=2 ... tra state"; [SYS] mode=OFFLINE-ESPNOW peers=1/1.
3. Serial garden mỗi 10s: "[ESPNOW] cmd=2 seq=.. tu 9C:96:D5:E9:0B:A4 -> tra state".
4. Làm đất khô (<30%): Serial gateway "[GW-OFFLINE] garden-01: dat ..% < 30.0% ->
   BAT bom 60s (ESP-NOW)" -> BƠM CHẠY THẬT 60s. Làm ướt -> "TAT bom (du am)".
5. Trả MQTT_HOST như cũ -> nạp lại master -> "[GW] MQTT tro lai -> TRA QUYEN ...".
CÁCH CHÍNH THỨC (mất Internet thật): làm mục 1.5b trong docs/KICH_BAN_DEMO_MASTER_GARDEN.md
(hotspot điện thoại tắt 4G, đổi WiFi cả 2 board, nạp lại, rồi làm lại các phép thử).
```

**Nghiệm thu:** đủ 5 log trên + video bơm chạy khi không có kênh điều khiển từ web.

---

## Bước 5 — Thêm classroom_a101 (Giai đoạn 2, khi có board)

```
1. git pull (đảm bảo SHARED_MASTER 0 trong firmware/classroom_a101/config.h).
2. Tạo config.local.h cho classroom (WiFi/MQTT giống 2 board kia).
3. Rút HẾT board khác khỏi máy; chỉ cắm board classroom; mở đúng
   firmware/classroom_a101/classroom_a101.ino; Verify; Upload; xem banner Serial.
4. Kiểm tra: web thêm "classroom_a101 2.2.0 online"; dòng master vẫn fw 1.0.0;
   điều khiển đèn/quạt/mode phòng từ web -> ACK; voice "bật quạt phòng A101".
5. Serial gateway vẫn mode=ONLINE, im lặng. Chạy lại Bước 4 (offline) -> chỉ garden
   được điều phối; classroom không nằm trong PEERS nên không bị đụng.
```

**Nghiệm thu:** 3 node thật (master + garden + classroom) cùng online; lịch sử lệnh
ghi đủ nguồn dashboard/voice/auto-irrigation.

---

## Bước 6 — Parking (2 ESP) + Pool (1 ESP): LÀM SAU

```
Chưa làm bây giờ (chưa có firmware phần cứng). Khi có nguồn firmware parking/pool,
làm theo checklist mục 3.2 trong docs/KICH_BAN_DEMO_MASTER_GARDEN.md:
  nạp node -> web online + ACK -> (tuỳ chọn) chép espnow_link vào firmware node ->
  thêm MAC vào PEERS của master -> mở rộng gateway_logic offline_rules ->
  nạp lại master -> test offline -> cập nhật 3 file md (kịch bản, PROGRESS, CHANGELOG).
Hợp đồng MQTT parking/pool: docs/MQTT_TOPICS.md mục 5 + danh sách topic mục 2.
```

---

## Sau mỗi bước (bắt buộc)

```
- Cập nhật docs/KICH_BAN_DEMO_MASTER_GARDEN.md (tick bằng chứng đã chụp)
- Cập nhật PROGRESS.md (trạng thái đã test thực địa)
- Cập nhật docs/CHANGELOG.md nếu có sửa code/tài liệu
- Commit + push (kèm ảnh nếu repo cho phép) và chạy lại A1-A6 trong docs/VIEC_SAU_KHI_PUSH.md
```
