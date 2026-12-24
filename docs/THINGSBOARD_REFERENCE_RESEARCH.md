# NGHIÊN CỨU 3 REPOSITORY THINGSBOARD (tham khảo ý tưởng — không sao chép mã)

> Yêu cầu: `SMART_CAMPUS_AIOT_COMPLETE_UI_REDESIGN_PROMPT.md` mục "THINGSBOARD REFERENCE
> REPOSITORIES & SELECTIVE INTEGRATION". Tài liệu này ghi nhận phạm vi đã áp dụng (UI-only)
> và các đề xuất cho giai đoạn sau. **Không repo nào được thêm vào dependency của dự án.**

## 1. Vai trò 3 repository

| Repository | Vai trò | Ngôn ngữ | Phạm vi dùng cho Smart Campus |
|---|---|---|---|
| `thingsboard/thingsboard` | IoT Platform lõi (device, telemetry, dashboard, widget, rule engine) | Java (Spring) + Angular | Học hỏi ý tưởng UI: device registry, telemetry explorer, dashboard widget, alarm center, SCADA visualization |
| `thingsboard/thingsboard-gateway` | Gateway đa giao thức (MQTT, Modbus, OPC-UA, BLE…) | Python | Chỉ đề xuất cho tương lai nếu cần thêm giao thức mới; không cài trong giai đoạn UI-only |
| `thingsboard/flutter_thingsboard_app` | Mobile app ThingsBoard | Flutter/Dart | Học hỏi UX mobile (device list/detail, alarm list, layout màn nhỏ); không dùng cho web |

## 2. License (theo README/công bố của repo — cần xác minh lại tại tag/commit cụ thể trước khi dùng code)

- **Platform**: các bản trước 4.4 theo Apache 2.0; từ 4.4 chuyển Business Source License 1.1 (BUSL)
  có giới hạn kèm Additional Use Grant. **Không sao chép mã; chỉ học ý tưởng** nên không phát sinh
  nghĩa vụ phân phối. Nếu sau này fork/white-label cần rà soát license tại commit được chọn.
- **Gateway**: Apache 2.0 (theo công bố), nhưng giai đoạn này không tích hợp.
- **Flutter app**: license cần kiểm tra tại tag được chọn; không tích hợp.

## 3. Ma trận quyết định

| Hạng mục | Repo nguồn | Giá trị | Cách áp dụng vào Smart Campus UI | Đổi backend/firmware? | Quyết định |
|---|---|---|---|---|---|
| Dashboard widgets & SCADA dots | Platform | Đa dạng visualization | Tự viết bộ `components/viz/*` (Gauge, Tank, Donut, Equipment, OLED…) bằng SVG | Không | **Đã học hỏi & tự triển khai** |
| Device & asset hierarchy | Platform | Tổ chức khu vực/nhóm | Device Registry: bảng + lọc nhóm + drawer + topology | Không | **Đã học hỏi** |
| Telemetry Explorer | Platform | Chọn device/key/time-range | Trang Live Telemetry (garden history chart + snapshot) | Không | **Đã học hỏi** |
| Alarm & event views | Platform | Alert center, timeline | Alert Center + Donut/Sparkline + EventTimeline | Không | **Đã học hỏi** |
| Mobile UX | Flutter app | Responsive mobile | Responsive grid, sidebar drawer, bảng scroll ngang | Không | **Đã học hỏi** |
| Protocol connectors (Modbus/OPC-UA/BLE…) | Gateway | Mở rộng giao thức | Chỉ tài liệu đề xuất giai đoạn sau | Có thể | **Chưa triển khai** |
| Rule Engine cấu hình | Platform | Rule CRUD | Hiện backend chưa có API → trang Automation Rules chỉ read-only | Sẽ đổi backend | **Chưa triển khai (chờ duyệt)** |
| Mobile app riêng | Flutter app | App riêng | Không nằm trong web | Cần kiểm tra auth/API | **Chưa triển khai** |

## 4. Đã áp dụng vào Smart Campus UI (xem `docs/PROGRESS_INDUSTRIAL_REDESIGN.md`)

- Device Registry & Device details drawer (dữ liệu từ `/api/nodes`).
- Telemetry Explorer (chọn node/key/time range với dữ liệu lịch sử hiện có).
- Alarm Center (severity counters, donut, sparkline, timeline, filter/ack/CSV).
- Automation Flow visualization (chỉ đọc, từ ngưỡng `/api/settings` + `rules.py`).
- SCADA-style equipment/sensor indicators, water tank, OLED/LCD/TFT preview.
- Network topology diagram (chỉ quan hệ đã xác nhận: Frontend → Backend → MQTT → Gateway → Nodes).

## 5. Không thay đổi (bằng chứng bảo toàn)

- Backend FastAPI, REST API, WebSocket, MQTT topics/payload, JWT, DB schema: **không sửa**.
- Firmware ESP32, GPIO, PWM/servo/relay, auto/manual, OLED/LCD: **không sửa**.
- Timing: polling 15s, WS debounce 250ms, voice timeout 8s, reconnect giữ nguyên.
- Không thêm dependency mới (`package.json` giữ nguyên; chỉ dùng React + SVG + CSS + recharts sẵn có).
