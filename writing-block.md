# MASTER PROMPT — SMART CAMPUS AIoT UI/UX REDESIGN
## Frontend-Only Refactoring | Zero Backend / Firmware / Communication Changes

---

# 1. VAI TRÒ VÀ MỤC TIÊU

Bạn là Senior Frontend Engineer, UI/UX Designer và chuyên gia thiết kế giao diện IoT Platform.

Nhiệm vụ: Phân tích và nâng cấp giao diện website hiện tại:

https://smartcampus-orpin-two.vercel.app/

Dự án: **Smart Campus AIoT OS – Master Control Center**

Mục tiêu là nâng cấp giao diện hiện tại thành một nền tảng Smart Campus AIoT chuyên nghiệp, hiện đại, trực quan, có khả năng giám sát và điều khiển hệ thống IoT.

Tham khảo định hướng giao diện của:
- ThingsBoard IoT Platform.
- Grafana Monitoring.
- Industrial IoT Dashboard.
- Smart Building Management System.
- Modern Device Management Platform.

Không sao chép nguyên mẫu của các nền tảng trên. Thiết kế phải phù hợp với kiến trúc và chức năng hiện tại của Smart Campus.

# 2. QUY TẮC BẮT BUỘC – KHÔNG ĐƯỢC VI PHẠM

Đây là yêu cầu quan trọng nhất của toàn bộ dự án.

**CHỈ ĐƯỢC PHÉP SỬA FRONTEND UI/UX. KHÔNG ĐƯỢC THAY ĐỔI BẤT KỲ CHỨC NĂNG VẬN HÀNH NÀO.**

## 2.1. Những thành phần tuyệt đối không được sửa

Không chỉnh sửa, viết lại, tối ưu hoặc thay thế:

1. Backend FastAPI.
2. API REST hiện tại.
3. WebSocket hiện tại.
4. MQTT Broker và MQTT Client.
5. MQTT Topic.
6. MQTT Payload và cấu trúc JSON.
7. Phương thức publish/subscribe.
8. Phương thức kết nối ESP32.
9. Cơ chế xác thực JWT/Bcrypt.
10. Cấu trúc và schema Database.
11. Logic xử lý dữ liệu cảm biến.
12. Decision Engine.
13. Logic điều khiển thiết bị.
14. Firmware ESP32.
15. GPIO, chân đấu dây và sơ đồ phần cứng.
16. Thông số PWM và cách điều khiển động cơ.
17. Cơ chế Auto/Manual.
18. Chu kỳ polling và cập nhật dữ liệu.
19. WebSocket debounce, reconnect và retry.
20. Timeout, heartbeat và watchdog.
21. Các timer điều khiển servo, relay, motor.
22. Các ngưỡng cảm biến và điều kiện tự động hóa.

**Đặc biệt nghiêm cấm:**
- Thay đổi thời gian cập nhật dữ liệu để làm giao diện có vẻ realtime hơn.
- Tăng hoặc giảm polling interval.
- Thay đổi debounce.
- Thay đổi thời gian timeout.
- Tạo thêm kết nối MQTT hoặc WebSocket mới.
- Thay thế WebSocket bằng polling hoặc ngược lại.
- Thay đổi cách gửi lệnh điều khiển ESP32.
- Viết lại các hàm điều khiển đang hoạt động.
- Tạo simulator hoặc dữ liệu giả để thay thế dữ liệu thật.

## 2.2. Những gì được phép thay đổi

Được phép:

- Thiết kế lại bố cục trang.
- Thay đổi màu sắc, typography, icon.
- Thiết kế lại Sidebar và Header.
- Thiết kế lại KPI Cards.
- Thiết kế lại bảng dữ liệu.
- Thiết kế lại biểu đồ.
- Thay đổi kích thước, khoảng cách và cách sắp xếp component.
- Tổ chức lại các tab.
- Tạo component UI dùng chung.
- Cải thiện responsive.
- Cải thiện loading, empty state và error state.
- Bổ sung tooltip và mô tả thông số.
- Hiển thị trực quan hơn dữ liệu đã có.
- Tạo thêm các trang giao diện chỉ đọc nếu cần, sử dụng dữ liệu và API hiện tại.

Có thể chỉnh sửa component React/Next.js nhưng phải giữ nguyên các interface, props, hooks, handlers và luồng dữ liệu vận hành hiện tại.

Nếu một tính năng chưa có API hoặc dữ liệu tương ứng, chỉ được thiết kế trạng thái chưa có dữ liệu. Không tự xây dựng chức năng backend.

---

# 3. QUY TRÌNH LÀM VIỆC

Trước khi chỉnh sửa code, bắt buộc:

### Bước 1: Phân tích toàn bộ frontend

Kiểm tra:
- Cấu trúc thư mục `smart_campus/`.
- Các trang hiện tại.
- Components.
- Hooks.
- API client.
- WebSocket client.
- MQTT-related frontend logic nếu có.
- State management.
- Các hàm xử lý điều khiển.
- Các biểu đồ và thư viện UI hiện tại.

### Bước 2: Lập bản đồ chức năng

Xác định mỗi component đang:
- Hiển thị dữ liệu gì?
- Nhận dữ liệu từ API nào?
- Nhận dữ liệu realtime từ đâu?
- Có điều khiển thiết bị hay không?
- Có xử lý Auto/Manual hay không?
- Có các hàm hoặc sự kiện nào không được phép thay đổi?

### Bước 3: Xác định phạm vi sửa đổi

Phân loại:
- UI components: được phép chỉnh sửa.
- Presentation logic: được phép chỉnh sửa nếu không ảnh hưởng dữ liệu và hành vi.
- Business logic: không được sửa.
- Communication layer: không được sửa.
- Hardware/firmware: không được sửa.

### Bước 4: Thực hiện redesign

Tiến hành từng module, kiểm tra sau mỗi lần thay đổi.

Không thay đổi hàng loạt mà không kiểm tra tác động.

### Bước 5: Kiểm thử

Bắt buộc:
- TypeScript compilation.
- ESLint nếu dự án đang sử dụng.
- Next.js production build.
- Kiểm tra các route.
- Kiểm tra API hiện tại.
- Kiểm tra WebSocket.
- Kiểm tra các nút điều khiển.
- Kiểm tra các trạng thái realtime.
- Kiểm tra responsive.

Không được đánh đổi chức năng hiện tại để lấy giao diện đẹp hơn.

---

# 4. DESIGN SYSTEM – THIẾT KẾ CHUNG

## 4.1. Phong cách

Định hướng:

**Modern Industrial IoT Platform + Smart Campus Management**

Giữ nhận diện hiện tại:
- Màu đen.
- Trắng.
- Kem.
- Xanh teal làm màu nhấn.
- Font Nunito nếu đang sử dụng.

Phong cách:
- Sạch sẽ.
- Chuyên nghiệp.
- Tối giản.
- Dễ quan sát.
- Tập trung dữ liệu.
- Phù hợp với hệ thống quản lý kỹ thuật.

Không sử dụng quá nhiều gradient, màu neon hoặc hiệu ứng chuyển động.

## 4.2. Layout tổng thể

Thiết kế:

### Sidebar
- Logo Smart Campus AIoT.
- Dashboard.
- Campus Modules.
- IoT Core.
- Monitoring.
- Administration.
- Có thể thu gọn.
- Có trạng thái active rõ ràng.
- Nhóm menu có thể mở rộng/thu gọn.

### Header
- Breadcrumb.
- Tên trang.
- Trạng thái hệ thống.
- Notification.
- User profile.
- Ngôn ngữ nếu đã hỗ trợ.

### Main Content
- Tiêu đề trang.
- Mô tả.
- KPI Cards.
- Charts.
- Data Tables.
- Control Panels.
- Device Status.

## 4.3. Màu trạng thái

Thống nhất toàn bộ hệ thống:

- Green: Online, Normal, Success, ON.
- Red: Critical, Error, OFF khi cần nhấn mạnh trạng thái nguy hiểm.
- Yellow: Warning, Pending.
- Gray: Unknown, Disabled, No Data.
- Blue: Information, Processing.
- Teal: Màu thương hiệu và dữ liệu chính.

Không dùng màu trạng thái thiếu nhất quán giữa các module.

---

# 5. DASHBOARD – TỔNG QUAN SMART CAMPUS

Thiết kế lại trang Dashboard thành trung tâm giám sát toàn bộ khuôn viên.

## 5.1. KPI Cards

Hiển thị:
- Total Devices.
- Online Devices.
- Offline Devices.
- Active Alerts.
- Parking Occupancy.
- Pool Visitors.
- Garden Status.
- Active Commands.

Các card cần có:
- Icon.
- Giá trị chính.
- Đơn vị.
- Trạng thái.
- Mô tả ngắn.
- Link đến module tương ứng.

Chỉ hiển thị giá trị có dữ liệu thật.

## 5.2. System Overview

Hiển thị tình trạng:
- Backend.
- MQTT Broker.
- Database.
- WebSocket.
- ESP32 Gateway.

Chỉ sử dụng trạng thái mà hệ thống hiện có thể xác định.

Không tự tạo health-check mới.

## 5.3. Campus Activity

Bảng hoạt động:
- Thời gian.
- Khu vực.
- Thiết bị.
- Sự kiện.
- Trạng thái.

## 5.4. Charts

Thiết kế:
- Device Online History.
- Alert Statistics.
- Parking Statistics.
- Pool Activity.
- Garden Monitoring.

Chỉ dùng dữ liệu thật đang có.

---

# 6. SMART PARKING – NHÀ XE THÔNG MINH

Thiết kế lại module Smart Parking thành một trang quản lý bãi xe chuyên nghiệp.

Giữ nguyên toàn bộ API, MQTT, dữ liệu và phương thức điều khiển hiện tại.

## 6.1. Overview

KPI:
- Tổng sức chứa.
- Số xe hiện tại.
- Số vị trí trống.
- Xe vào hôm nay.
- Xe ra hôm nay.
- Lượt từ chối.

Tỷ lệ sử dụng bãi xe bằng progress bar.

## 6.2. Live Parking

Hiển thị:
- Trạng thái bãi xe.
- Khu vực.
- Trạng thái node parking-01.
- Trạng thái kết nối.
- Thông tin thiết bị.

Nếu có dữ liệu thực tế, hiển thị trạng thái các vị trí đỗ xe.

## 6.3. Vehicle Management

Bảng:
- Biển số.
- Họ tên.
- Mã sinh viên.
- RFID UID.
- Trạng thái.
- Thời gian vào.
- Thời gian ra.

## 6.4. Vehicle History

Bảng lịch sử:
- Thời gian.
- Biển số.
- RFID.
- Họ tên.
- Hướng di chuyển VÀO/RA nếu dữ liệu cung cấp.
- Kết quả xác thực.
- Trạng thái nhận diện khuôn mặt nếu có.

Cho phép:
- Tìm kiếm.
- Lọc thời gian.
- Lọc kết quả.
- Phân trang.

Nếu backend chưa cung cấp dữ liệu, phải hiển thị N/A hoặc Chưa có dữ liệu.

Không tự sửa API, backend hoặc firmware để lấp dữ liệu còn thiếu.

## 6.5. Parking Control

Nếu hệ thống hiện tại có chức năng điều khiển:
- Giữ nguyên handler.
- Giữ nguyên payload.
- Giữ nguyên phương thức gửi lệnh.
- Giữ nguyên phản hồi.

Không tự thêm điều khiển barrier nếu phần cứng chưa hỗ trợ.

---

# 7. SMART SWIMMING POOL – HỒ BƠI THÔNG MINH

ĐÂY LÀ MODULE CẦN ĐẶC BIỆT CHÚ Ý.

Giao diện hiện tại có 4 KPI chính và một Remote Control Panel.

Hãy giữ nguyên toàn bộ chức năng hiện có nhưng thiết kế lại theo hướng chuyên nghiệp, trực quan, dễ quan sát.

## 7.1. Kiến trúc phần cứng và chức năng cần phản ánh

Hệ thống hồ bơi có:

1. Cảm biến mực nước HC-SR04.
2. Motor 1 – Bơm vòi sen 5V.
3. Motor 2 – Bơm nước 12V Pump 385.
4. Servo MG90S điều khiển cửa.
5. Cảm biến E3F – Sensor 1.
6. Cảm biến E18 – Sensor 2.
7. OLED hiển thị thông tin vận hành.

Không thay đổi bất kỳ chân GPIO, sơ đồ đấu dây, phương thức điều khiển hoặc logic firmware nào.

## 7.2. Khu vực KPI – Live Monitoring

Thiết kế 4 card lớn, rõ ràng.

### CARD 1: WATER LEVEL

Hiển thị:
- Mực nước hiện tại (cm).
- Phần trăm mực nước nếu có dữ liệu.
- Thanh progress bar.
- Khoảng cách đo HC-SR04 nếu có.
- Mực nước đặt (Setpoint).

Ví dụ:
- Current Water Level: 10.9 cm.
- Target Water Level: 10.0 cm.
- Water Level: 55%.

Giá trị trên chỉ là ví dụ thiết kế, không hardcode.

### CARD 2: MOTOR 2 – PUMP 385

Hiển thị:
- PWM hiện tại: 0–255.
- Phần trăm công suất.
- Thanh tiến trình.
- Trạng thái motor.

Công thức hiển thị phần trăm:

PWM Percentage = PWM / 255 × 100%.

Không thay đổi cách tính PWM thực tế hoặc giá trị gửi xuống ESP32.

### CARD 3: ENTRY GATE – SERVO MG90S

Hiển thị:
- Góc servo nếu backend cung cấp.
- Trạng thái OPEN/CLOSED.
- Sensor 1 – E3F.
- Trạng thái phát hiện của cảm biến.

### CARD 4: SHOWER – MOTOR 1

Hiển thị:
- Shower ON/OFF.
- Motor 1 status.
- Sensor 2 – E18.
- Trạng thái phát hiện vật cản.
- Chế độ hoạt động.

## 7.3. Remote Control Panel

Thiết kế thành một khu vực riêng gồm 5 control cards.

### A. OPERATING MODE

Có 2 chế độ:

- AUTO.
- MANUAL.

Thiết kế switch chuyển đổi rõ ràng.

AUTO:
- Hệ thống vận hành dựa vào cảm biến và logic ESP32 hiện có.
- Hiển thị trạng thái cảm biến.
- Hiển thị hành động tự động.
- Không cho phép giao diện làm sai lệch quyết định của firmware.

MANUAL:
- Cho phép sử dụng các điều khiển thủ công đã được hỗ trợ.
- Hiển thị rõ chế độ MANUAL.

Giữ nguyên handler chuyển chế độ hiện tại.

### B. TARGET WATER LEVEL

Điều khiển:
- Slider đặt mực nước mục tiêu.
- Hiển thị giá trị cm.
- Hiển thị min/max theo cấu hình hiện tại.
- Hiển thị setpoint hiện tại.

Không tự thay đổi giới hạn slider nếu chưa kiểm tra cấu hình và firmware.

### C. GATE SERVO – MG90S

Thiết kế giao diện điều khiển cửa:

- OPEN.
- CLOSED.

Hiển thị:
- Góc servo nếu có.
- Trạng thái cửa.
- Sensor 1 – E3F.
- Chế độ Auto/Manual.

Trong chế độ MANUAL:
- Có thể mở cửa.
- Có thể đóng cửa.

Trong chế độ AUTO:
- Hiển thị trạng thái cửa được điều khiển tự động.

Không tự tạo lệnh mới hoặc thay đổi payload servo.

### D. MOTOR 1 – 5V SHOWER PUMP

Thiết kế:
- Toggle ON/OFF.
- Trạng thái hoạt động.
- Sensor 2 – E18.
- Auto/Manual.

Trong MANUAL:
- Có thể bật vòi sen.
- Có thể tắt vòi sen.

Trong AUTO:
- Hiển thị trạng thái được điều khiển theo cảm biến.

### E. MOTOR 2 – PUMP 385

Thiết kế:
- Slider PWM 0–255.
- Hiển thị giá trị PWM.
- Hiển thị phần trăm 0–100%.
- Hiển thị trạng thái motor.

Trong MANUAL:
- Điều chỉnh PWM theo chức năng hiện có.

Trong AUTO:
- Hiển thị giá trị PWM hiện tại, không tự can thiệp logic điều khiển tự động.

Không thay đổi cách xử lý PWM, tần số PWM, độ phân giải hoặc GPIO.

## 7.4. SENSOR MONITORING

Tạo khu vực hiển thị riêng 2 cảm biến.

### SENSOR 1 – E3F

Điều kiện vận hành hiện tại:

- Nếu chiều cao đo được > 5 cm: mở cửa.
- Nếu chiều cao đo được ≤ 5 cm: không mở cửa.

Hiển thị:
- Sensor E3F.
- Giá trị đo nếu có.
- Ngưỡng 5 cm.
- Detected / Not Detected.
- Gate Action: OPEN / CLOSED.

Không thay đổi điều kiện này trong firmware.

Nếu frontend không có dữ liệu chiều cao dạng số, chỉ hiển thị trạng thái cảm biến thực tế, không tự tính toán từ một giá trị không tồn tại.

### SENSOR 2 – E18

Điều kiện vận hành hiện tại:

- Có vật cản: bật vòi sen.
- Không có vật cản: tắt vòi sen.

Hiển thị:
- Sensor E18.
- Obstacle Detected / No Obstacle.
- Shower Action: ON / OFF.
- Trạng thái thực tế của Motor 1.

Không tự thay đổi logic này.

## 7.5. OLED DISPLAY – DIGITAL PANEL

Đây là thành phần cần được làm nổi bật.

Tạo một khu vực giao diện mô phỏng màn hình OLED thực tế.

Thiết kế:
- Nền đen.
- Chữ sáng.
- Font monospace.
- Bố cục giống màn hình OLED.
- Kích thước và tỷ lệ phù hợp với thiết bị thật.

Nội dung cần phản ánh dữ liệu OLED thực tế:

- Water Level hiện tại.
- Water Level Setpoint.
- Shower ON/OFF.
- Motor 2 PWM (0–255).
- Trạng thái Auto/Manual.
- Trạng thái cảm biến nếu OLED thực tế đang hiển thị.

Ưu tiên sử dụng dữ liệu hoặc nội dung đã được frontend nhận từ hệ thống.

Không tự tạo luồng truyền dữ liệu mới xuống OLED.

Không tự tạo thêm MQTT topic.

Không sửa firmware để thay đổi nội dung OLED.

## 7.6. SWIMMING POOL HISTORY

Thiết kế bảng lịch sử:
- Thời gian.
- Người vào hồ.
- Chiều cao.
- Loại hồ.
- Kết quả xác thực.
- Lý do từ chối.
- Trạng thái vòi sen.

Thêm bộ lọc thời gian và kết quả.

---

# 8. SMART GARDEN – VƯỜN THÔNG MINH

Thiết kế module theo hướng Smart Agriculture Monitoring.

## 8.1. Environmental Monitoring

Các card:
- Soil Moisture.
- Temperature.
- Air Humidity.
- Water Level.
- Pump Status.
- Fan Status.
- Light Status nếu có dữ liệu.

## 8.2. Irrigation Control

Hiển thị:
- Auto/Manual.
- Pump ON/OFF.
- Soil Moisture Threshold.
- Water Level.
- Cooldown.
- Pump Runtime nếu có dữ liệu.

## 8.3. Decision Engine Visualization

Hiển thị trực quan các điều kiện đã được backend hỗ trợ:

- Hết nước → Dừng bơm.
- Độ ẩm đạt ngưỡng tối đa → Tắt bơm.
- Độ ẩm thấp và hết cooldown → Bật bơm.

Hiển thị nguyên nhân điều khiển nếu backend đã cung cấp.

Không sửa Decision Engine.

## 8.4. Historical Data

- Biểu đồ độ ẩm đất.
- Biểu đồ nhiệt độ.
- Biểu đồ độ ẩm không khí.
- Lịch sử bật/tắt bơm.
- Lịch sử cảnh báo.

---

# 9. SMART CLASSROOM – PHÒNG HỌC THÔNG MINH

Thiết kế module thành Smart Building Control Interface.

## 9.1. Classroom Overview

Hiển thị:
- Classroom A101.
- Node status.
- Operating Mode.
- People Detection.
- Air Quality.
- Door Status.

## 9.2. Device Control

Các thẻ điều khiển:
- Lighting.
- Ventilation.
- Door.
- Operating Mode.

Giữ nguyên các handler điều khiển hiện tại.

## 9.3. Sensor Monitoring

Hiển thị:
- MQ135.
- PIR HC-SR501.
- HC-SR04.
- Flame Sensor nếu có dữ liệu.

Không hiển thị các thông số không có trong telemetry thực tế.

## 9.4. Classroom Scenario

Hiển thị các kịch bản hiện có:
- Start Class.
- Break.
- End Class.
- Empty.
- Maintenance.

## 9.5. Voice Assistant

Làm mới giao diện trợ lý giọng nói:

- Nút microphone nổi bật.
- Trạng thái Listening.
- Transcript.
- Command Processing.
- Waiting for ACK.
- Success.
- Timeout.
- Text Command Input.

Phải giữ nguyên:
- Web Speech API.
- Hàm parse intent.
- Request ID.
- API gửi lệnh.
- WebSocket nhận ACK.
- Timeout 8 giây hiện tại.
- Speech Synthesis.

Đặc biệt, chỉ hiển thị thành công khi nhận ACK thật từ node. Không tự thay đổi cơ chế xác nhận.

---

# 10. IOT CORE – DEVICE MANAGEMENT

Thiết kế trang quản lý thiết bị tập trung.

## 10.1. Device Registry

Bảng:
- Device Name.
- Device ID.
- Zone.
- Device Type.
- Online/Offline.
- Firmware.
- IP Address.
- Last Seen.

## 10.2. Device Details

Mỗi node có trang chi tiết:
- Device Information.
- Connection Status.
- Telemetry.
- Firmware Information.
- Event History.
- Control nếu hiện tại hỗ trợ.

Không tạo API mới để lấy thông tin chưa tồn tại.

## 10.3. Device Groups

Nhóm theo:
- Parking.
- Swimming Pool.
- Garden.
- Classroom.
- Gateway.

Chỉ tổ chức hiển thị, không thay đổi cách đăng ký node.

---

# 11. LIVE TELEMETRY

Thiết kế trang xem dữ liệu cảm biến tập trung.

Chức năng UI:
- Chọn Node.
- Chọn Sensor.
- Hiển thị giá trị hiện tại.
- Biểu đồ dữ liệu lịch sử.
- Chọn khoảng thời gian.
- Hiển thị timestamp.
- Đơn vị đo.
- Trạng thái dữ liệu.

Không tạo kết nối mới.

Tái sử dụng API, WebSocket và state hiện có.

Không tăng tần suất nhận dữ liệu.

---

# 12. MQTT & NETWORK MONITORING

Thiết kế trang giám sát hệ thống mạng IoT.

Hiển thị thông tin nếu hệ thống hiện tại có cung cấp:

- MQTT Connection.
- Node Connectivity.
- Last Message.
- Network Status.
- ESP-NOW Peer Status.
- Gateway Status.
- Event Logs.

Có thể thiết kế Topic Explorer dưới dạng giao diện xem thông tin.

Tuyệt đối không thay đổi:
- Broker.
- Port.
- TLS.
- Credentials.
- Topics.
- Publish/Subscribe.
- QoS.
- Payload.

Không tạo thêm MQTT client.

---

# 13. AUTOMATION RULES

Thiết kế giao diện quản lý các quy tắc tự động hóa hiện có.

Hiển thị:
- Rule Name.
- Device.
- Conditions.
- Actions.
- Current Status.
- Last Execution.

Có thể tạo giao diện trực quan IF / AND / THEN để giải thích logic hiện tại.

Không tự triển khai một automation engine mới.

Không cho phép tạo và thực thi các rule mà backend chưa hỗ trợ.

---

# 14. ALERT CENTER

Thiết kế trang quản lý cảnh báo.

Phân loại:
- Critical.
- Warning.
- Information.

Hiển thị:
- Alert Type.
- Source Device.
- Zone.
- Timestamp.
- Description.
- Status.

Bổ sung:
- Search.
- Filter.
- History.
- Acknowledged.
- Resolved nếu backend hỗ trợ.

Không tự tạo cảnh báo mới hoặc thay đổi điều kiện phát cảnh báo.

---

# 15. ANALYTICS & REPORTS

Thiết kế trang thống kê dữ liệu.

Các biểu đồ:
- Parking Statistics.
- Pool Access Statistics.
- Garden Statistics.
- Classroom Statistics.
- Device Availability.
- Alert Statistics.

Bổ sung:
- Date Filter.
- Daily / Weekly / Monthly.
- Charts.
- Data Tables.
- Export nếu hệ thống đã có chức năng tương ứng.

Không tự tính toán doanh thu, lượt xe, lượt người hoặc dữ liệu khác khi nguồn dữ liệu không đầy đủ.

---

# 16. ADMINISTRATION

Giữ nguyên chức năng:
- User Management.
- Roles.
- Permissions.
- System Settings.
- Account Profile.

Chỉ cải thiện giao diện và trải nghiệm người dùng.

Không thay đổi JWT, Bcrypt, phân quyền backend hoặc quy trình đăng nhập.

---

# 17. CÁC YÊU CẦU UX QUAN TRỌNG

Tất cả module phải sử dụng chung các quy chuẩn:

1. Loading State.
2. Empty State.
3. Error State.
4. Offline State.
5. Last Updated.
6. Search.
7. Filter.
8. Pagination.
9. Tooltip.
10. Responsive Layout.

Phân biệt rõ:
- Giá trị bằng 0.
- Không có dữ liệu.
- Thiết bị offline.
- Không kết nối được backend.

Không được thay thế dữ liệu thiếu bằng số 0.

Không hardcode trạng thái Online, OFF, ON, AUTO hoặc MANUAL.

Các trạng thái phải lấy từ dữ liệu thật.

Các nút điều khiển phải sử dụng handler hiện tại. Không tạo nút chỉ để trang trí hoặc nút giả.

Đối với thao tác nguy hiểm, có thể bổ sung hộp thoại xác nhận UI nhưng không thay đổi payload hoặc quy trình gửi lệnh.

---

# 18. RESPONSIVE DESIGN

Tối ưu:
- Desktop: đầy đủ Sidebar, KPI, Charts, Tables.
- Laptop: tự điều chỉnh grid.
- Tablet: thu gọn Sidebar, chuyển layout.
- Mobile: menu dạng drawer, cards một cột, bảng có thể cuộn ngang.

Đặc biệt, Smart Swimming Pool cần đảm bảo các thanh slider, toggle và nút điều khiển vẫn dễ thao tác trên điện thoại.

---

# 19. QUY TẮC KIỂM TRA SAU KHI HOÀN THÀNH

Sau khi redesign, bắt buộc đối chiếu trước và sau.

| Hạng mục | Yêu cầu |
|---|---|
| REST API | Không thay đổi |
| API Payload | Không thay đổi |
| MQTT Topic | Không thay đổi |
| MQTT Payload | Không thay đổi |
| WebSocket | Không thay đổi |
| JWT | Không thay đổi |
| Polling Interval | Không thay đổi |
| Debounce | Không thay đổi |
| Timeout | Không thay đổi |
| Reconnect | Không thay đổi |
| GPIO | Không thay đổi |
| Firmware | Không thay đổi |
| Wiring | Không thay đổi |
| Auto/Manual Logic | Không thay đổi |
| PWM Logic | Không thay đổi |
| Sensor Threshold | Không thay đổi |
| Servo Logic | Không thay đổi |
| Relay Logic | Không thay đổi |

Kiểm tra đặc biệt Smart Swimming Pool:

- Auto/Manual vẫn hoạt động như trước.
- Servo vẫn đóng/mở bằng handler cũ.
- Motor 1 vẫn bật/tắt bằng handler cũ.
- Motor 2 vẫn điều chỉnh PWM 0–255 bằng handler cũ.
- Setpoint vẫn gửi bằng phương thức cũ.
- E3F vẫn giữ điều kiện chiều cao > 5 cm.
- E18 vẫn giữ logic phát hiện vật cản.
- OLED vẫn hiển thị theo dữ liệu và cơ chế hiện tại.

Kiểm tra Smart Classroom:

- Voice Recognition.
- Command API.
- ACK.
- Timeout 8 giây.

Không được làm mất bất kỳ tính năng hiện có nào.

---

# 20. BÁO CÁO KẾT QUẢ

Sau khi hoàn thành, tạo báo cáo gồm:

### A. UI đã thay đổi
- Các trang đã redesign.
- Components đã tạo.
- Components đã chỉnh sửa.
- Các cải thiện UX.

### B. Những chức năng được bảo toàn
- API.
- WebSocket.
- MQTT.
- Điều khiển ESP32.
- Auto/Manual.
- Sensor Logic.
- PWM.
- Servo.
- Relay.
- OLED.

### C. Kiểm thử
- TypeScript.
- ESLint.
- Production Build.
- Các route.
- Các chức năng điều khiển.
- Realtime.
- Responsive.

### D. Những phần chưa thể cải thiện

Nếu một giao diện cần dữ liệu mà backend chưa cung cấp, ghi rõ:

- Tên dữ liệu còn thiếu.
- Module liên quan.
- Hiện trạng.
- Cách hiển thị an toàn: N/A / No Data.

Không tự ý sửa backend để giải quyết.

---

# 21. YÊU CẦU CUỐI CÙNG

Hãy làm việc trực tiếp trên source code frontend hiện tại.

Không tạo một website mới độc lập.

Không thay đổi kiến trúc hệ thống.

Không viết lại backend.

Không chỉnh sửa firmware.

Không thay đổi phương thức giao tiếp ESP32.

Không thay đổi độ trễ hoặc chu kỳ cập nhật.

Không thay đổi sơ đồ đấu dây.

Không thay đổi logic điều khiển.

Không loại bỏ tính năng cũ.

**MỤC TIÊU DUY NHẤT: NÂNG CẤP TOÀN DIỆN GIAO DIỆN VÀ TRẢI NGHIỆM NGƯỜI DÙNG TRONG KHI GIỮ NGUYÊN 100% CƠ CHẾ VẬN HÀNH HIỆN TẠI.**

Nếu phát hiện một đề xuất UI có thể ảnh hưởng đến business logic hoặc communication layer, không tự triển khai. Hãy giữ nguyên chức năng và báo cáo vấn đề đó.

Bắt đầu bằng việc phân tích source code, lập danh sách component và dependency cần bảo vệ, sau đó tiến hành redesign từng module.