# ĐỐI CHIẾU WEB ↔ BACKEND ↔ FIRMWARE TỪNG NODE

> Kiểm tra ngày 24/12/2026. Chỉ đọc firmware/backend/web; không đổi logic firmware.

## 1. garden_01 (v1.2.1, ESP32-S3)
| Hạng mục | Firmware | Backend/Web | Kết quả |
|---|---|---|---|
| Telemetry | `campus/garden/data` (soil, temp, humidity, water, ir, pump, fan, lcd...) | handler `garden.handle_garden_data` | ✅ khớp |
| Heartbeat | `campus/nodes/garden-01/status` | `handle_node_status` | ✅ |
| Control | `campus/control/garden-01`: `cmd=pump` (state on/off, duration, mode), `cmd=fan` (state, duration), `cmd=config` (mode, soil_threshold), `cmd=reboot` | `/api/garden/control` gửi đúng các cmd trên (`send_command`) | ✅ |
| Auto/Manual | Web đổi mode -> backend gửi `cmd=config` mode | firmware `config` nhận `mode` + `soil_threshold` | ✅ |
| Rule tưới | Firmware local auto + backend `decide_irrigation` cùng hướng (ngưỡng soil/water/cooldown) | Settings `garden_*` | ✅ (lưu ý: cả 2 cùng tính auto nhưng gửi cùng trạng thái bơm — không xung đột thực tế) |
| LCD | `lcd_line1/2`, `lcd_page` trong data | Garden Web `LcdPanel` | ✅ |
| IR | `ir_detected` | Web Binary/card IR | ✅ |

## 2. classroom_a101 (v2.2.0+gw — vừa node vừa gateway master)
| Hạng mục | Firmware | Backend/Web | Kết quả |
|---|---|---|---|
| Telemetry | `campus/classroom/a101/data`: air, light, fan, door, mode, presence, person_near, flame, distance_cm | `handle_classroom_data` | ✅ |
| Control thiết bị | `campus/control/classroom_a101`: `cmd=light/fan/door/mode/scene/report` | `/api/classroom/{room}/device` gửi đúng (`door close -> closed`) | ✅ |
| OLED | `campus/classroom/a101/display`: status/subject/teacher/students | `/api/classroom/{room}/control` (đẩy OLED) + scenes | ✅ (firmware `handle_display` nhận `status` làm scene) |
| Voice ACK | `campus/classroom/a101/ack` (request_id, cmd, result, state) | Web lắng nghe WS `classroom.voice` | ✅ |
| Gateway master | `campus/system/status` heartbeat role master + ESP-NOW 4 peer | Backend node `master` | ✅ |
| Cảnh báo | `campus/system/alert` (GAS/FLAME...) | `raise_alert` | ✅ |

## 3. parking_01 (v2.1.0)
| Hạng mục | Firmware | Backend/Web | Kết quả |
|---|---|---|---|
| Entry/Exit | `campus/parking/entry|exit` (rfid_uid, plate, auth_result,...) | `handle_parking_event` | ✅ |
| Control barie | `campus/control/parking-01`: `{cmd:"gate", state:"open"|"closed"|"deny"}` | `/api/parking/control` gửi đúng | ✅ |
| Heartbeat | `campus/nodes/parking-01/status` (fw 2.1.0, timestamp) | `handle_node_status` | ✅ |
| LCD 20×4 | Firmware có 3 màn luân phiên nhưng API chưa trả nội dung màn hình | Web hiển thị **preview** từ summary/logs, ghi rõ không phải nội dung thật | ⚠️ giới hạn dữ liệu (đã ghi chú) |

## 4. parking_02 (v2.1.0)
| Hạng mục | Firmware | Backend/Web | Kết quả |
|---|---|---|---|
| Cảnh báo | `campus/parking/alert` (`PARKING_FLAME`, `PARKING_GAS_LEAK`, `PARKING_SAFE`) | `handle_parking_alert` -> Alert Center + summary.fire | ✅ |
| TFT ILI9341 | Firmware hiển thị tại chỗ, không gửi nội dung màn hình | Web hiển thị **preview** theo `summary.fire` (alarm/safe/unknown) | ⚠️ giới hạn dữ liệu (đã ghi chú) |
| Heartbeat | `campus/nodes/parking-02/status` | `handle_node_status` | ✅ |

## 5. pool_01 (v2.1.0)
| Hạng mục | Firmware | Backend/Web | Kết quả |
|---|---|---|---|
| Vòi sen / cổng | `campus/pool/shower` (person_detected, sprayer_state, trigger_mode, gate_status) | `handle_pool_shower` | ✅ |
| Entry | `campus/pool/entry` (height_cm = mực nước × POOL_HEIGHT_SCALE 10, pool_type="small") | `handle_pool_entry` | ✅ |
| Control | `campus/control/pool-01`: `{cmd:"gate"|"sprayer", state}` | `/api/pool/control` | ✅ |
| 1 hồ bơi | `POOL_TYPE_SENT="small"`, ngưỡng mặc định 120 cm | Web chỉ 1 hồ; **ngưỡng lấy từ `/api/settings.pool_small_min_cm`** (đã sửa, không hardcode) | ✅ |
| OLED | Firmware có OLED tại chỗ | Web `OledPanel` preview từ telemetry (ghi rõ) | ⚠️ preview (đúng quy ước) |
| PWM Motor 2 | API chưa có giá trị PWM | Web hiển thị N/A, không vẽ kim giả | ✅ trung thực |

## 6. master_01 (gộp trong classroom_a101)
| Hạng mục | Firmware classroom+gateway | Web/Backend | Kết quả |
|---|---|---|---|
| Heartbeat master | `campus/system/status` 6s, role master | node `master` | ✅ |
| ESP-NOW | PEERS 4 node (garden, parking-01, parking-02, pool-01) | Ghi chú N/A trên trang Network (không có API peer) | ✅ trung thực |

## 7. Kết luận
- **Tất cả topic, payload, tên lệnh điều khiển web gửi đều khớp 100% với firmware** của 5 board
  (garden, classroom+gateway, parking-01, parking-02, pool-01).
- Không có lệnh nào web gửi mà firmware không hỗ trợ; không có nút giả.
- Các điểm còn hiển thị dạng **preview / N/A** là do firmware/API chưa cung cấp dữ liệu
  (LCD 20×4, TFT text, PWM Motor 2, ESP-NOW peer) — web ghi chú rõ, không tạo dữ liệu giả.
- Đã sửa: ngưỡng Pool đọc từ `/api/settings` (khớp khi admin đổi ngưỡng trong Cấu hình Hệ thống).
- Ghi chú nhỏ: Garden auto có cả logic trong firmware và backend rules nhưng cùng điều kiện
  (soil/water/cooldown) nên không tạo xung đột trạng thái bơm.
