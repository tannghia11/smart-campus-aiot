# PROMPT — GỘP GATEWAY MASTER VÀO BOARD CLASSROOM (1 ESP thay cho 2)

> Mục tiêu: board `classroom_a101` **vừa là node phòng học vừa là gateway master**
> (`master_01` gộp chung) → tổng board vật lý còn **5 ESP**, web vẫn hiển thị **6 node**
> (`master` + 5 node kia). Giữ nguyên 100% chân GPIO, kịch bản, API, giao diện.

## Quyết định thiết kế

- Vì sao gộp: giảm 1 board vật lý; gateway không cần chân GPIO nào, chỉ thêm code.
- Đánh đổi: mất điện phòng A101 → mất luôn gateway (mất ESP-NOW offline). Chấp nhận được
  khi demo; muốn an toàn hơn thì đặt `GATEWAY_ON_BOARD 0` trong `config.local.h` và nạp
  `firmware/master_01` riêng như cũ.
- ESP-NOW chỉ được `esp_now_init()` **một lần** trên mỗi board → board classroom gộp
  dùng `gateway_master.cpp`; module node-side `espnow_link.cpp` được `#if` tắt khi gộp.
- Bảng `PEERS` của board classroom **không gồm chính classroom** (4 node: garden-01,
  parking-01, parking-02, pool-01) vì nó là master.

## Các bước đã thực hiện

1. **Tạo module gateway trong `firmware/classroom_a101/`**
   - `gateway_master.cpp` (port từ `firmware/master_01/gateway_logic.cpp`):
     giữ nguyên logic: heartbeat `master` 6s lên `campus/system/status`, nhận
     state/alert ESP-NOW, hàng đợi alert (10), flush khi MQTT trở lại
     (`source: espnow-gateway`), mirror còi cháy → gửi `ECMD_BUZZER` cho parking-01,
     rules tưới garden (đất < 30% → `ECMD_PUMP`, dừng khi ≥ 60% hoặc hết nước),
     thời lượng bơm 60s / cooldown 5 phút khi offline.
   - Đổi tên hàm để không đụng code classroom: `gw_master_init()`,
     `gw_master_update()`, `gw_master_on_mqtt_connected()`,
     `gw_master_offline_mode()`, `gw_master_online_peers()`, `gw_master_last_action()`.
   - Heartbeat có `node_id="master"`, `name="Smart Campus Master Gateway"`,
     `role="master"`, `firmware="2.2.0+gw"`, `status` = `online` / `offline-mode`,
     `espnow_peers=PEER_COUNT`, `espnow_online=<số peer sống>`.
2. **`config.h`**
   - `#include "espnow_protocol.h"` đặt **trước** `config.local.h` để dùng `EspnowPeer`.
   - Thêm khối cấu hình: `GATEWAY_ON_BOARD` (mặc định `1`), `PEER_COUNT/PEERS` fallback
     (nếu chưa khai báo → cảnh báo `#warning` và tự đặt 1 peer giả), các hằng
     `OFFLINE_AFTER_MS`, `ESPNOW_POLL_MS`, `ESPNOW_SEND_TIMEOUT_MS`,
     `GATEWAY_AUTO_IRRIGATION`, `GW_SOIL_THRESHOLD/STOP`, `GW_WATER_MIN`,
     `GW_PUMP_DURATION_S`, `GW_PUMP_COOLDOWN_MS`.
3. **`classroom_a101.ino`**
   - `#include "gateway_master.h"`; `setup()` gọi `gw_master_init()` (sau `wifi_init/mqtt_init`)
     và `#if !GATEWAY_ON_BOARD` mới gọi `espnow_link_init()`; `loop()` gọi
     `gw_master_update()`; trong callback `on_connected` gọi `gw_master_on_mqtt_connected()`.
4. **`config.local.h` + `config.local.h.example`**
   - Thêm `PEER_COUNT 4` + `PEERS` (garden-01 `14:C1:9F:2B:38:E8`,
     parking-01 `30:76:F5:90:C9:4C`, parking-02 `30:76:F5:92:7E:00`,
     pool-01 `68:9D:D2:C1:58:4C`). `config.local.h` không commit (chỉ commit `.example`).
5. **Tài liệu**: cập nhật `README.md` classroom, `docs/TOAN_BO_HE_THONG.md`,
   `docs/KICH_BAN_DEMO_6_BOARD.md` (5 board vật lý / 6 node web),
   `firmware/master_01/README.md` (ghi chú phương án dự phòng), CHANGELOG, PROGRESS.

## Cách nạp (Arduino IDE)

- Board: **ESP32 Dev Module**, Flash 4MB, Upload 921600.
- File cần mở: `firmware/classroom_a101/classroom_a101.ino`
  (folder `firmware/classroom_a101/` chứa đủ `config.h`, `config.local.h`,
  `gateway_master.cpp/.h`, `espnow_protocol.h`, `espnow_link.cpp/.h`…).
- **Không nạp `firmware/master_01` nữa** khi đã gộp (nếu nạp cả 2 sẽ có 2 nguồn heartbeat
  `master` ghi đè nhau).
- WiFi trong `config.local.h` phải **cùng router 2.4 GHz** với 4 node kia để ESP-NOW chạy
  khi mất Internet.

## Kiểm chứng sau khi nạp

| Kiểm tra | Kỳ vọng |
|---|---|
| Serial classroom khi khởi động | `[SYS] …` và không lỗi ESP-NOW; không còn log `espnow_link` node-side |
| Web Tổng quan | Vẫn **6 thiết bị**: `master` (Smart Campus Master Gateway, fw `2.2.0+gw`) **online** nhờ heartbeat phát từ chính board classroom; `classroom_a101` online |
| Tắt Internet (giữ router) ~30s | Serial classroom: `[GW] Mat MQTT >= 30s -> CHE DO OFFLINE…`; `mode=OFFLINE-ESPNOW peers=4/4` (hoặc số peer đang bật) |
| Mất Internet: đất khô < 30% | Gateway gửi `ECMD_PUMP` → garden bơm chạy theo thời lượng, dừng khi đất ≥ 60% |
| Mất Internet: parking-02 báo cháy | Alert broadcast → gateway mirror `ECMD_BUZZER` sang parking-01 |
| Có Internet lại | Serial `[GW] MQTT tro lai -> TRA QUYEN…`; alert sinh lúc offline được bù lên `campus/parking/alert` với `source: espnow-gateway`; web 6/6 online |

> Lưu ý: khi gộp, board `master` trên web sẽ có **cùng IP/MAC với classroom_a101**
> (vì cùng 1 chip) — đó là bình thường. Cột `role` vẫn tách 2 dòng trong bảng `nodes`.
