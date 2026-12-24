# SMART CAMPUS AIOT — VISUAL UI/UX REDESIGN

## 1. Mục tiêu

Chỉ nâng cấp giao diện người dùng Smart Campus AIoT theo phong cách Industrial IoT Dashboard, tham khảo cách thiết kế của ba repository:

- https://github.com/thingsboard/thingsboard
- https://github.com/thingsboard/thingsboard-gateway
- https://github.com/thingsboard/flutter_thingsboard_app

Không xây dựng lại nền tảng IoT. Không thay thế kiến trúc hiện tại.

## 2. Phạm vi công việc

### A. Dashboard
- Thiết kế lại KPI và tổng quan thiết bị.
- Nhóm các module theo khu vực.
- Hiển thị Online/Offline trực quan.
- Tối ưu biểu đồ và danh sách cảnh báo.
- Loại bỏ thông tin trùng lặp.

### B. Widget Design
Thiết kế bộ widget thống nhất:
- Gauge.
- Tank / Water Level.
- Thermometer.
- Line Chart.
- Bar Chart.
- Donut Chart.
- Status Indicator.
- Toggle / Switch.
- Compact Device Card.
- OLED / LCD Preview.

Mỗi widget phải có kích thước hợp lý, đơn vị đo, trạng thái và thời gian cập nhật phù hợp.

### C. Module UI
Tối ưu giao diện:
- Parking.
- Swimming Pool.
- Garden.
- Classroom.
- Master / Gateway.
- Device Management.
- Telemetry.
- Alerts.
- Analytics.
- Settings.

### D. Responsive
Kiểm tra ở:
- 1440 × 900.
- 1366 × 768.
- 768px.
- 390 × 844.

### E. Design System
- Đồng nhất typography.
- Màu trạng thái rõ ràng.
- Border và shadow nhẹ.
- Không lạm dụng gradient.
- Không lạm dụng animation.
- Không tạo card lồng card.
- Giảm khoảng trống thừa.
- Ưu tiên thông tin quan trọng.

## 3. Quy tắc bảo toàn hệ thống

TUYỆT ĐỐI KHÔNG:
- Thay đổi FastAPI backend.
- Thay đổi REST API.
- Thay đổi MQTT topics hoặc payload.
- Thay đổi WebSocket.
- Thay đổi MySQL schema.
- Thay đổi ESP32 firmware.
- Thay đổi GPIO, PWM, relay, servo.
- Thay đổi logic Auto/Manual.
- Thay đổi ngưỡng cảm biến.
- Thay đổi chu kỳ polling và reconnect.
- Thay đổi xác thực và phân quyền.

Chỉ được thay đổi frontend presentation layer, component, CSS và cách bố trí dữ liệu đã có.

Không tự tạo dữ liệu mẫu để thay thế dữ liệu thật.

Không biến null thành 0. Không tự đặt đơn vị hoặc ngưỡng chưa được xác nhận.

## 4. Quy trình

1. Đọc cấu trúc frontend hiện tại.
2. Phân tích các repository ThingsBoard để tham khảo giao diện.
3. Chụp và đánh giá giao diện hiện tại.
4. Lập bảng vấn đề UI/UX.
5. Thiết kế Design System.
6. Tái cấu trúc component giao diện.
7. Tối ưu từng module.
8. Kiểm tra responsive.
9. Chạy build và test.
10. Đối chiếu chức năng điều khiển trước và sau.

## 5. Kết quả mong muốn

Một Smart Campus AIoT có giao diện hiện đại, trực quan, gọn gàng, dễ vận hành, có tính nhất quán giữa tất cả module.

Ưu tiên khả năng đọc và hiểu dữ liệu nhanh hơn hiệu ứng trang trí.

Không thực hiện bất kỳ thay đổi backend hoặc firmware nào.