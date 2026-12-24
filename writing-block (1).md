# MASTER PROMPT — SMART CAMPUS AIoT COMPACT INDUSTRIAL UI/UX OPTIMIZATION

## 1. Vai trò

Bạn là Senior Frontend Engineer, Industrial Dashboard Designer và IoT UX Architect.

Nhiệm vụ: phân tích mã nguồn Smart Campus AIoT hiện tại và tối ưu lại toàn bộ bố cục giao diện theo phong cách **Compact Industrial Dashboard**.

Mục tiêu là tạo giao diện chuyên nghiệp, nhỏ gọn, trực quan, dễ đọc, có mật độ thông tin hợp lý và phù hợp mục đích vận hành của từng module.

Không được chỉ giảm kích thước tất cả card một cách máy móc. Phải đánh giá ý nghĩa dữ liệu và chọn cách trình bày phù hợp.

## 2. Ràng buộc bất biến

Chỉ thay đổi frontend presentation, layout, CSS và component hiển thị.

TUYỆT ĐỐI KHÔNG thay đổi:
- Backend FastAPI, REST API, database schema.
- API endpoint, request/response payload.
- MQTT topic, message, QoS và kết nối.
- WebSocket, event handler, debounce.
- ESP32 firmware, GPIO, PWM, servo, relay.
- Auto/Manual logic, sensor threshold và điều kiện điều khiển.
- Polling, timeout, reconnect, ACK và các chu kỳ cập nhật.
- Authentication, authorization và RBAC.

Không thêm API, timer hoặc kết nối mới chỉ để phục vụ giao diện.

## 3. Giai đoạn 1 — Audit toàn bộ giao diện

Trước khi sửa code:

1. Đọc cấu trúc `smart_campus/`.
2. Kiểm tra tất cả 14 module và component dùng chung.
3. Đọc `docs/PROGRESS_INDUSTRIAL_REDESIGN.md`.
4. Đọc `docs/CHANGELOG.md`.
5. Đọc `docs/DANH_GIA_WEB_VERCEL.md` nếu tồn tại.
6. Kiểm tra các component:
   - Card, StatCard, PageHeader.
   - Gauge, Tank, DonutChart.
   - OLED, LCD, TFT.
   - Table, Badge, Timeline.
   - Equipment indicators.
7. Xác định card trùng nội dung, khoảng trắng thừa, giá trị không có đơn vị, dữ liệu không phù hợp mục đích và thành phần quá lớn.

Lập bảng audit:
`Module | Thành phần hiện tại | Vấn đề | Đề xuất | Dữ liệu nguồn`.

Không sửa logic trong giai đoạn audit.

## 4. Giai đoạn 2 — Chuẩn hóa mật độ bố cục

Thiết kế theo các nguyên tắc:

- Grid gap: 10–12px.
- Card padding: 12–14px.
- Khoảng cách giữa các section: 12–16px.
- Tiêu đề card: 13–14px.
- Nhãn phụ: tối thiểu 12px nếu là thông tin cần đọc.
- Giá trị chính: 22–26px tùy mức độ quan trọng.
- Bảng: font 12–13px, row padding 8px.
- Không tạo card lồng card nếu không có lý do.
- Không để visualization chiếm diện tích lớn hơn lượng thông tin nó truyền tải.
- Không ép tất cả card có cùng chiều cao nếu nội dung khác nhau.
- Không tạo khoảng trắng lớn không cần thiết.

Responsive:
- Mobile: 1 cột hoặc 2 cột khi đủ không gian.
- Tablet: 2–3 cột.
- Desktop: 3–4 cột theo nội dung.
- Màn hình rộng: giới hạn chiều rộng nội dung hợp lý.

## 5. Giai đoạn 3 — Thiết kế theo mục đích dữ liệu

Không sử dụng một kiểu card cho tất cả dữ liệu.

| Loại dữ liệu | Component phù hợp |
|---|---|
| Phần trăm | RadialGauge / LinearGauge |
| Nhiệt độ | ThermometerGauge |
| Mực nước | VerticalWaterTank + cm |
| Trạng thái ON/OFF | Equipment Indicator + Badge |
| Cửa/servo | DoorIndicator + trạng thái |
| Cảm biến phát hiện | BinarySensor |
| Tỷ lệ phân bố | DonutChart |
| Lịch sử theo thời gian | LineChart / BarChart |
| Trạng thái node | Status Chip + Last Seen |
| Kết nối mạng | Topology Diagram |
| Điều kiện tự động | AutomationFlow |
| Nhật ký | Compact Table / Timeline |
| Màn hình vật lý | OLED/LCD/TFT Preview |

Không sử dụng Gauge cho cửa, relay, vòi sen hoặc các giá trị nhị phân.

## 6. Giai đoạn 4 — Tối ưu từng module

### Dashboard
- Gom các KPI có liên hệ.
- Ưu tiên trạng thái hệ thống, thiết bị online/offline và cảnh báo quan trọng.
- Không lặp dữ liệu giữa KPI và System Overview.
- Giới hạn danh sách cảnh báo gần đây.

### Smart Parking
- Gom xe trong bãi, sức chứa và vị trí trống.
- Tách lượt vào/ra thành thống kê phụ.
- Biểu đồ vào/ra theo giờ.
- LCD/TFT nhỏ gọn, đặt cạnh thông tin node.
- Không hiển thị lại dữ liệu giống nhau ở nhiều card.

### Smart Swimming Pool
- Nhóm mực nước và ngưỡng trong một card.
- Nhóm cổng vào và cảm biến E3F.
- Nhóm vòi sen và cảm biến E18.
- Nhóm thiết bị điều khiển riêng.
- Giữ nguyên Remote Control Panel và handler.
- Thu gọn OLED thành preview nhỏ, không chiếm full hàng.
- Loại bỏ thông tin OLED trùng với Live Monitoring.
- PWM không có dữ liệu phải hiển thị N/A.

### Smart Garden
- Gom 4 cảm biến trong một vùng monitoring.
- Nhiệt độ dùng Thermometer.
- Độ ẩm đất dùng Gauge có ngưỡng.
- Độ ẩm không khí dùng Radial Gauge.
- Mực nước dùng Water Tank.
- Máy bơm và quạt nằm trong một cụm thiết bị.
- Không hiển thị 0 như dữ liệu hợp lệ nếu nguồn thực tế chưa được hiệu chuẩn.

### Smart Classroom
- Gom cảm biến môi trường và cảm biến hiện diện.
- Gom đèn, quạt, cửa thành một hàng trạng thái.
- OLED nhỏ gọn, không lặp trạng thái bên ngoài.
- Panel giọng nói giữ nguyên trạng thái hoạt động.
- Thông tin kỹ thuật đưa vào vùng mở rộng.

### Device Registry
- Ưu tiên bảng thiết bị.
- Trạng thái online/offline và last_seen rõ ràng.
- Thông số kỹ thuật ít dùng đặt trong drawer.
- Không hiển thị nhiều card thống kê trùng nhau.

### Live Telemetry
- Ưu tiên chọn node, chọn thông số và xem biểu đồ.
- Snapshot gọn.
- Không tạo KPI không có dữ liệu lịch sử.

### Network Monitoring
- Topology làm trung tâm.
- Trạng thái kết nối và node đặt cạnh sơ đồ.
- Không lặp trạng thái MQTT với Header.

### Automation Rules
- Ưu tiên sơ đồ luồng điều kiện.
- Nhóm điều kiện và hành động.
- Không tạo card cho từng bước nếu chỉ cần một flow.

### Alert Center
- Gom cảnh báo theo mức độ và loại.
- Ưu tiên cảnh báo cần xử lý.
- Tối ưu bảng, filter và phân trang.
- Không lặp số liệu tổng/chưa xác nhận.

### Analytics
- Ưu tiên biểu đồ và bảng.
- Chỉ giữ KPI có giá trị phân tích.
- Không lặp số liệu ở nhiều vị trí.

### Master & Devices
- Gom thông số kỹ thuật vào bảng.
- Ẩn hoặc gom các trường không có dữ liệu.
- Rút gọn JSON payload, chỉ mở rộng khi cần.
- Không để lộ credential.

### Users
- Ưu tiên bảng, tìm kiếm, lọc và phân trang.
- Hạn chế KPI không cần thiết.

### Settings
- Nhóm trường cấu hình theo chức năng.
- Giảm khoảng cách giữa các trường.
- Không thay đổi giá trị mặc định hay logic lưu.

## 7. Giai đoạn 5 — Chuẩn hóa cách hiển thị Value

Mỗi giá trị phải có:
- Tên thông số rõ nghĩa.
- Giá trị.
- Đơn vị.
- Trạng thái nếu cần.
- Nguồn/thời gian cập nhật khi phù hợp.

Ví dụ:
- Water Level: `85 cm`, không chỉ hiển thị phần trăm.
- Temperature: `28.5 °C`.
- Soil Moisture: `45%`.
- PWM: `N/A` nếu API chưa có.
- Door: `ĐANG MỞ / ĐANG ĐÓNG`.
- Shower: `ĐANG BẬT / ĐANG TẮT`.
- Node: `ONLINE / OFFLINE` + thời gian cập nhật cuối.

Không tự tạo đơn vị, ngưỡng, giá trị hoặc trạng thái.
Không biến null thành 0.
Không suy diễn dữ liệu cảm biến.
Không tạo dữ liệu mẫu để làm đẹp biểu đồ.

Việt hóa enum trong UI nhưng giữ nguyên giá trị gốc trong API.

## 8. Giai đoạn 6 — Thu gọn OLED/LCD/TFT

- Giữ đúng tỷ lệ màn hình vật lý.
- Giới hạn chiều rộng phù hợp, không full row.
- Không bọc card lồng card.
- Font monospace rõ ràng.
- Không kéo giãn màn hình để lấp khoảng trống.
- Hiển thị đúng số dòng và số ký tự.
- Không hiển thị lại quá nhiều thông tin đã có trong card monitoring.
- Phân biệt rõ preview từ telemetry và nội dung màn hình vật lý đọc trực tiếp.

Riêng Pool OLED:
- Thu nhỏ thành một panel preview.
- Chỉ giữ các thông tin thiết yếu.
- Đặt cạnh nhóm trạng thái thiết bị hoặc vùng điều khiển.
- Không làm thay đổi nội dung gửi xuống OLED thật.

## 9. Giai đoạn 7 — Visual QA

Kiểm tra tại:
- Desktop 1440 × 900.
- Laptop 1366 × 768.
- Tablet 768px.
- Mobile 390 × 844.

Kiểm tra:
- Card không quá lớn.
- Không có khoảng trống thừa.
- Không tràn chữ.
- Không đè Gauge, kim, nhãn hoặc đơn vị.
- Không lặp thông tin.
- Không tạo vùng cuộn ngang ngoài ý muốn.
- Các trạng thái loading, empty, error, offline hiển thị đúng.
- Màu sắc nhất quán và tương phản tốt.

## 10. Giai đoạn 8 — Kiểm thử và bàn giao

Sau mỗi nhóm module:

1. `npx tsc --noEmit`
2. `npm run build`
3. Kiểm tra API và WebSocket không thay đổi.
4. Kiểm tra các nút điều khiển vẫn hoạt động đúng.
5. Kiểm tra responsive.
6. Cập nhật `docs/PROGRESS_INDUSTRIAL_REDESIGN.md`.
7. Cập nhật `docs/CHANGELOG.md`.
8. Ghi rõ file đã sửa, nội dung đã thay đổi và kết quả kiểm thử.

Không được tuyên bố hoàn thành nếu chưa thực sự kiểm tra.

## 11. Kết quả mong muốn

Một nền tảng Smart Campus AIoT có:
- Bố cục compact, gọn và chuyên nghiệp.
- Mỗi card phục vụ một mục đích rõ ràng.
- Visualization đúng bản chất dữ liệu.
- Giá trị, đơn vị và trạng thái dễ hiểu.
- Không lặp thông tin.
- OLED/LCD/TFT nhỏ gọn.
- Responsive trên mọi kích thước.
- Giữ nguyên 100% hoạt động hiện tại của hệ thống.

**Bắt đầu bằng Giai đoạn 1 — Audit. Không sửa code trước khi có báo cáo và phương án bố cục. Sau khi audit, triển khai tuần tự từng module và nghiệm thu từng bước.**