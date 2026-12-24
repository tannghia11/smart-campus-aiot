# BÁO CÁO UI/UX REDESIGN — SMART CAMPUS AIoT PLATFORM (Đợt 1 → Đợt 2)

> Nguồn yêu cầu: `writing-block.md` — chỉ sửa frontend UI/UX, không đổi backend,
> API, WebSocket, MQTT, firmware, GPIO hay chu kỳ cập nhật.

## A. UI đã thay đổi

### Design system & khung (Đợt 1)
- `src/app/globals.css`: thêm token `--app-teal #0F6E6E` (màu dữ liệu/thương hiệu),
  `--app-success #1F7A4D`, `--app-warning-amber #B7791F`, `--app-info #2563A8`,
  `--app-unknown #8A8371`; giữ nguyên palette kem–trắng–đen + gạch `#8A2B1B` cho cảnh báo.
- `src/lib/workspace.ts`: nhóm menu mới theo prompt
  **Tổng quan · Campus Modules · IoT Core · Monitoring · Administration**;
  thêm 5 module mới (không đổi id các module cũ):
  `iot-devices`, `telemetry`, `network-monitor`, `automation-rules`, `analytics`.
- `Sidebar.tsx`: 5 nhóm, **thu gọn/mở rộng** (lưu trạng thái localStorage),
  thanh active teal, tooltip khi thu gọn.
- `AppShell.tsx`: truyền trạng thái thu gọn, padding desktop theo bề rộng sidebar.
- `Header.tsx`: breadcrumb (Nhóm / Trang), pill trạng thái **MQTT Online/Offline**,
  chuông cảnh báo kèm số chưa xác nhận, giữ đồng hồ giờ VN + user + đăng xuất.
- `DashboardClient.tsx`: thêm khối **System Overview** (Backend, MQTT, Database,
  WebSocket, Gateway) chỉ dùng trạng thái thật từ `/api/system/status` + `/api/nodes`.

### Các trang mới (chỉ đọc, dùng API hiện có, không mở kết nối mới)
| Trang | File | API sử dụng |
|---|---|---|
| Thiết bị (Device Registry) | `IoTDevicesClient.tsx` | `/api/nodes` + event WS `node.status` hiện có |
| Live Telemetry | `LiveTelemetryClient.tsx` | `/api/garden/history`, `/api/classroom`, `/api/pool/logs`, `/api/parking/logs`, `/api/nodes` |
| MQTT & Network Monitoring | `NetworkMonitorClient.tsx` | `/api/system/status`, `/api/nodes` |
| Automation Rules (read-only) | `AutomationRulesClient.tsx` | `/api/settings`, `/api/garden/summary`, `/api/parking/summary` |
| Thống kê & Báo cáo | `AnalyticsClient.tsx` | `/api/parking/logs`, `/api/pool/logs`, `/api/garden/history`, `/api/alerts` + CSV |

### Smart Swimming Pool (Đợt 2)
- 4 card Live Monitoring: **Water Level** (cm + progress + ngưỡng 120/160 cm),
  **Motor 2 Pump 385** (PWM 0–255: N/A do API chưa có), **Entry Gate Servo MG90S**
  (OPEN/CLOSED + E3F), **Shower Motor 1** (ON/OFF + E18 + mode).
- Remote Control Panel: Operating Mode (hiển thị từ bản ghi vòi sen gần nhất),
  Gate OPEN/CLOSED, Shower ON/OFF — **giữ nguyên handler + payload hiện có**.
  Target Water Level & PWM Motor 2 ghi rõ N/A (không tạo lệnh mới).
- Sensor Monitoring E3F/E18 kèm điều kiện firmware (> 5 cm mở cửa; có vật cản bật vòi sen).
- OLED Display mô phỏng (nền đen, monospace) từ dữ liệu frontend đang nhận.
- Lịch sử vào hồ có ô tìm kiếm + lọc kết quả; lịch sử tắm tráng giữ nguyên.

## B. Chức năng được bảo toàn
- **Không sửa** backend FastAPI, REST API, WebSocket, MQTT topic/payload, JWT, DB schema,
  firmware, GPIO, Auto/Manual logic, PWM, ngưỡng cảm biến, servo/relay, OLED.
- Giữ nguyên debounce WS 250ms, cache patch `node.status`, polling an toàn 15s, timeout voice 8s.
- Pool: các nút cổng/vòi sen vẫn gọi `POST /api/pool/control` với payload `{gate}` / `{sprayer}` như cũ.
- 9 module nghiệp vụ cũ giữ nguyên id/luồng dữ liệu (chỉ thêm 5 trang mới).

## C. Kiểm thử
- `npx tsc --noEmit`: **OK**
- `npm run build` (Next.js production): **OK**
- Chưa chạy kiểm thử UI trực quan trên trình duyệt trong môi trường này — cần xem bản Vercel sau deploy
  để xác nhận responsive/visual.

## D. Phần chưa thể cải thiện (do API hiện tại chưa cung cấp dữ liệu)
| Dữ liệu thiếu | Module | Cách hiển thị an toàn |
|---|---|---|
| PWM Motor 2 (0–255, %), trạng thái motor, setpoint mực nước | Smart Swimming Pool | N/A + ghi chú “chưa có trong API” |
| Góc servo MG90S, giá trị thô E3F/E18, nội dung OLED thật | Smart Swimming Pool | N/A / suy ra trạng thái OPEN-CLOSED, Detected |
| Lịch sử telemetry Classroom (chỉ có giá trị mới nhất) | Live Telemetry | Hiển thị snapshot + ghi chú chưa có endpoint lịch sử |
| ESP-NOW peer status, topic explorer | MQTT & Network | N/A (không tạo dữ liệu giả) |
| CRUD Rule Engine | Automation Rules | Chỉ xem luật hiện có từ settings + rules.py |
| Doanh thu / thống kê ngoài dữ liệu thật | Analytics | Chỉ tổng hợp từ bản ghi API hiện có (<=200 bản ghi) |

## E. Đợt 3 (bổ sung)
- **Sticker 3D động**: `components/shared/Sticker.tsx` (18 sticker SVG gradient bóng khối,
  highlight, shadow; hover/nhấn nảy + nghiêng; idle lơ lửng; quạt xoay; giảm chuyển động theo
  `prefers-reduced-motion`). Gắn vào tile Truy cập nhanh, card cảm biến Garden, nút điều khiển
  Garden/Pool/Classroom/Parking, tiêu đề Trợ lý giọng nói.
- **Garden Decision Engine visualization**: 3 thẻ điều kiện tưới (đất khô → bật bơm; đủ ẩm →
  tắt bơm; hết nước → dừng bơm) đánh giá theo ngưỡng `/api/settings` + dữ liệu hiện tại (chỉ đọc).
- Vẫn giữ nguyên toàn bộ handler/API/logic (không đổi payload, không thêm kết nối).

## F. Đợt 4 (bổ sung)
- **Smart Parking**: 6 KPI card (sức chứa, xe hiện tại, vị trí trống, vào/ra hôm nay, từ chối) +
  progress bar tỷ lệ sử dụng đổi màu theo ngưỡng (teal/amber/brick) + lịch sử có tìm kiếm, lọc
  chiều VÀO/RA, lọc kết quả, cột Chiều, phân trang 10/trang (tối đa 100 bản ghi) và xuất CSV.
- **Alert Center**: sticker 3D động cho tiêu đề và các nút thao tác; giữ nguyên filter/ack/delete/CSV.

## G. Đợt 5 (bổ sung)
- Polish Master & Thiết bị / Hồ sơ / Cấu hình với sticker 3D động (card trạng thái, tiêu đề bảng,
  nút Khởi động lại node, thêm hồ sơ, xuất CSV, lưu cấu hình, tài khoản hiện tại) — giữ nguyên API/logic/.

## H. Đợt 6 (bổ sung)
- **AI Campus Assistant**: sticker robot, chip gợi ý câu hỏi nhanh (gọi đúng `sendMessage` cũ),
  sticker cho nút mic/gửi; giữ nguyên Voice AI/TTS/fallback/RBAC.
- **Smart Classroom voice**: thanh trạng thái 4 bước (Nghe lệnh → Gửi lệnh → Chờ ACK node → Kết quả)
  suy ra từ state sẵn có, sticker cho các nút điều khiển giọng nói; không đổi ACK/timeout 8s.

## I. Việc tiếp theo (nếu muốn hoàn tất đủ prompt) (nếu muốn hoàn tất đủ prompt)
- Đợt 3: Smart Garden Decision Engine visualization + Smart Classroom UI (giữ nguyên voice/ACK).
- Đợt 4: Smart Parking KPI/occupancy refactor + Alert Center nâng cao.
- Đợt 5: bổ sung Dashboard Builder nếu backend có API tương ứng (hiện chưa có).
