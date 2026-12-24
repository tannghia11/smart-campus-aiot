# MASTER PROMPT
# SMART CAMPUS AIoT – COMPLETE INDUSTRIAL DASHBOARD REDESIGN

**Website tham chiếu:** https://smartcampus-orpin-two.vercel.app/  
**Phạm vi:** Redesign toàn bộ giao diện frontend, tất cả module, tất cả KPI/card, visualization, background và responsive UI.  
**Định hướng:** Premium Industrial IoT · SCADA · Smart Building · Smart Campus Control Center.

---

# 1. VAI TRÒ VÀ MỤC TIÊU

Bạn là Senior Frontend Engineer, Industrial IoT Dashboard Designer, SCADA Visualization Engineer và UI/UX Architect.

Hãy kiểm tra source code frontend hiện tại và trực tiếp redesign toàn bộ website Smart Campus AIoT. Không tạo website mới, không chỉ làm mockup và không chỉ đưa ra đề xuất.

Mục tiêu là chuyển giao diện từ các ô KPI hình chữ nhật đơn giản thành một nền tảng giám sát IoT chuyên nghiệp, trực quan, có nhiều kiểu Visualization phù hợp với bản chất dữ liệu của từng module.

**Mỗi module phải có tổ hợp Visualization riêng. Không sử dụng một kiểu card hoặc một loại Gauge cho toàn bộ website.**

Website tham chiếu phải được dùng để đối chiếu giao diện và cấu trúc hiện tại:
https://smartcampus-orpin-two.vercel.app/

Không được suy đoán chức năng hoặc dữ liệu chỉ dựa trên hình ảnh website. Phải kiểm tra source code, routes, components, API contracts và dữ liệu thực tế trước khi triển khai.

---

# 2. QUY TẮC BẤT KHẢ XÂM PHẠM – CHỈ SỬA GIAO DIỆN

## 2.1. Được phép thay đổi

Chỉ được thay đổi lớp trình bày frontend:

- JSX/TSX presentation.
- CSS, Tailwind classes, styles.
- Layout, grid, spacing.
- Typography, colors, borders, shadows.
- Icons và SVG minh họa.
- Visualization components.
- Chart presentation.
- Background images và illustrations.
- Responsive design.
- Tooltip, loading, empty và error presentation.
- Animation trình bày nhẹ.
- Tổ chức component UI nếu có thể bảo toàn nguyên vẹn logic.

## 2.2. Tuyệt đối không thay đổi

Không sửa, viết lại, tối ưu, thay thế hoặc tái cấu trúc các phần sau:

1. Backend FastAPI.
2. REST API endpoints.
3. API request/response contracts.
4. MQTT Broker, topics, payload, publish/subscribe.
5. WebSocket connection, events và message contract.
6. JWT, Bcrypt, RBAC và authentication flow.
7. Database schema, migrations và queries.
8. ESP32 firmware.
9. GPIO, pin mapping và sơ đồ đấu dây.
10. Phương thức kết nối thiết bị.
11. Logic Auto/Manual.
12. Decision Engine và automation logic.
13. Logic motor, PWM, servo, relay.
14. Sensor thresholds và điều kiện điều khiển.
15. Polling interval, timer, debounce, timeout.
16. Reconnect, heartbeat, watchdog.
17. Voice Recognition, TTS, Voice AI và ACK.
18. OLED communication.
19. Các handler, API calls và state vận hành hiện có.

**Không thay đổi độ trễ, chu kỳ cập nhật, timeout, debounce hoặc cách kết nối chỉ để cải thiện giao diện.**

Không tạo MQTT client, WebSocket connection, API request hoặc timer mới nếu không cần thiết cho UI. Không tăng tần suất cập nhật dữ liệu.

## 2.3. Cách xử lý component đang trộn UI và logic

- Giữ nguyên hooks phục vụ kết nối và nghiệp vụ.
- Giữ nguyên handlers và callback.
- Giữ nguyên state vận hành và data flow.
- Giữ nguyên props, payload và API calls.
- Chỉ thay JSX và presentation khi an toàn.
- Không đổi tên hoặc xóa state/handler đang được sử dụng.
- Nếu việc tách component có nguy cơ ảnh hưởng logic, giữ nguyên cấu trúc và chỉ sửa giao diện bên trong.

Nếu không chắc một thay đổi có ảnh hưởng đến vận hành hay không, **không thực hiện thay đổi đó**.

---

# 3. DESIGN SYSTEM – INDUSTRIAL IoT

## 3.1. Phong cách tổng thể

Kết hợp:

- Premium Industrial IoT Dashboard.
- Modern SCADA Monitoring.
- Smart Building Management.
- Smart Campus Control Center.
- Grafana/ThingsBoard-inspired data visualization.
- Minimalist enterprise interface.

Không sao chép nguyên giao diện hoặc thương hiệu của sản phẩm khác.

## 3.2. Màu sắc

Duy trì hệ màu thống nhất:

- Teal: màu dữ liệu và hành động chính.
- White / off-white: nền chính.
- Light gray: nền phụ.
- Dark charcoal: chữ và khu vực hiển thị kỹ thuật.
- Green: Normal / Online / Active.
- Amber: Warning.
- Red / brick: Critical / Error.
- Gray: Unknown / No Data / Disabled.

Không lạm dụng gradient, neon hoặc hiệu ứng phát sáng.

## 3.3. Layout toàn cục

### Sidebar
- Có thể thu gọn.
- Nhóm module rõ ràng.
- Icon đồng nhất.
- Active indicator dễ nhận biết.
- Tooltip khi thu gọn.
- Giữ nguyên route và navigation hiện tại.

### Header
- Breadcrumb.
- Page title.
- System status.
- MQTT status nếu có dữ liệu.
- Notifications.
- User profile.
- Clock nếu chức năng hiện tại có hỗ trợ.

### Main content
- Responsive grid.
- Hero/banner theo module.
- Visualization panels.
- Equipment monitoring.
- Historical charts.
- Event timeline.
- Tables và bộ lọc.

## 3.4. Card system

Không bắt buộc mọi card có cùng hình chữ nhật và cùng bố cục. Có thể sử dụng:

- Gauge panel.
- Water tank panel.
- Equipment panel.
- Sensor panel.
- Chart panel.
- Timeline panel.
- Compact status card.
- OLED panel.
- Map/topology panel.
- Table panel.

Tuy nhiên cần thống nhất typography, spacing, radius, border và trạng thái.

---

# 4. VISUALIZATION COMPONENT LIBRARY

Kiểm tra thư viện hiện có trước. Ưu tiên tái sử dụng thư viện và component đang được project sử dụng. Không cài thêm dependency nếu không cần thiết.

## 4.1. Gauge

Xây dựng hoặc tái sử dụng:

- SemiCircularGauge.
- CircularGauge.
- RadialGauge.
- AnalogGauge.
- LinearGauge.
- ThermometerGauge.

Hỗ trợ khi dữ liệu có đủ thông tin:
- Min / Max.
- Current value.
- Unit.
- Scale.
- Threshold.
- Warning range.
- Critical range.
- Tooltip.
- Animation nhẹ.

Không tự đặt min/max hoặc ngưỡng cảnh báo khi chưa xác minh cấu hình thật.

## 4.2. Liquid / Water

- VerticalWaterTank.
- HorizontalWaterTank.
- LiquidLevelIndicator.
- WaterFillGauge.
- WaterLevelWithSetpoint.

Hỗ trợ:
- Current level.
- Setpoint marker.
- Threshold marker.
- Percentage nếu có cơ sở tính.
- Unit.
- Wave animation nhẹ.

## 4.3. Equipment

- MotorIndicator.
- PumpIndicator.
- ServoPositionIndicator.
- DoorStatusIndicator.
- RelayIndicator.
- FanIndicator.
- LightIndicator.
- ShowerIndicator.

Mỗi component hiển thị tên, icon/SVG, trạng thái và timestamp nếu có dữ liệu.

## 4.4. Sensor

- BinarySensorIndicator.
- DistanceSensorIndicator.
- MotionSensorIndicator.
- TemperatureSensor.
- AirQualityGauge.
- HumidityGauge.
- SoilMoistureGauge.

## 4.5. Charts

Sử dụng loại biểu đồ phù hợp:

- Line Chart.
- Area Chart.
- Smooth Line Chart.
- Bar Chart.
- Stacked Bar.
- Donut Chart.
- Pie Chart.
- Radar Chart.
- Heatmap.
- Timeline.
- Sparkline.

Không nhồi tất cả chart vào một trang. Chỉ hiển thị loại biểu đồ có ý nghĩa với dữ liệu.

## 4.6. System visualization

- Network Topology.
- Campus Map / Zone Diagram.
- Device Connectivity Graph.
- System Status Diagram.
- Automation Flow.
- Event Timeline.
- OLED preview dựa trên dữ liệu thật có sẵn.

---

# 5. BACKGROUND IMAGE & VISUAL ENVIRONMENT

## 5.1. Mục tiêu

Thiết kế hệ thống hình nền đồng bộ nhưng có nhận diện riêng cho từng module. Không dùng một hình nền giống nhau trên toàn website.

Background phải làm giao diện có chiều sâu, hiện đại và gắn với chức năng module nhưng không lấn át dữ liệu, Gauge, Chart hoặc điều khiển.

## 5.2. Phân cấp background

- **Global page background:** nền sáng, sạch, có thể có abstract technology pattern rất nhẹ.
- **Hero background:** hình ảnh/illustration nhận diện module, dùng ở phần đầu trang.
- **Section background:** phân chia khu vực nội dung.
- **Card background:** nền trung tính, ưu tiên độ tương phản.
- **Visualization background:** đơn giản để đọc số liệu rõ ràng.

Không bắt buộc đặt ảnh nền trong từng card nhỏ. Không làm nền ảnh khiến chữ hoặc số liệu khó đọc.

## 5.3. Background riêng theo module

### Dashboard
- Toàn cảnh Smart Campus.
- Kiến trúc trường đại học hiện đại.
- Khuôn viên xanh, tòa nhà thông minh.
- Có thể sử dụng hero banner rộng.

### Smart Parking
- Bãi đỗ xe hiện đại.
- Parking garage.
- Phương tiện, làn xe và cảm biến đỗ xe.

### Smart Swimming Pool
- Hồ bơi hiện đại.
- Mặt nước xanh, hiệu ứng sóng nhẹ.
- Không gian kiến trúc hồ bơi.

### Smart Garden
- Smart greenhouse.
- Cây xanh, hệ thống tưới.
- Smart agriculture và môi trường tự nhiên.

### Smart Classroom
- Phòng học đại học hiện đại.
- Bàn ghế, màn hình tương tác và thiết bị thông minh.

### Device Management
- IoT devices.
- ESP32 / embedded electronics.
- Industrial devices và device network.

### Live Telemetry
- Abstract data streams.
- Waveform, digital signals và sensor data.

### MQTT & Network
- Network topology.
- Connected nodes.
- Circuit pattern và digital communication.

### Automation Rules
- Automation flow.
- Logic gates.
- Industrial control diagram.

### Alert Center
- Industrial monitoring center.
- Monitoring screens.
- Warning pattern tinh tế, không gây căng thẳng thị giác.

### Analytics
- Data science.
- Statistical visualization.
- Abstract chart/data patterns.

### AI Assistant
- Artificial intelligence.
- Neural network.
- Digital assistant và abstract AI technology.

### Master / Administration / Profile / Settings
- Enterprise technology.
- Professional workspace.
- Minimal digital infrastructure.

## 5.4. Image treatment

- Ảnh chất lượng cao, không watermark.
- Không có chữ viết sẵn trong ảnh.
- Không chứa dashboard giả hoặc số liệu giả.
- Không có logo thương hiệu không liên quan.
- Không kéo méo ảnh.
- Dùng `object-fit: cover` và `object-position` phù hợp.
- Có thể dùng overlay trắng/teal hoặc dark overlay tùy module.
- Đảm bảo độ tương phản và khả năng đọc.
- Ưu tiên asset nội bộ ổn định; nếu dùng ảnh ngoài phải có URL hợp lệ và phương án fallback.

## 5.5. Performance của background

- Ưu tiên WebP/AVIF khi phù hợp.
- Lazy load ảnh dưới màn hình.
- Không tải nhiều ảnh nền lớn cùng lúc.
- Không dùng video background nặng.
- Hạn chế animation liên tục.
- Dùng CSS/SVG cho pattern đơn giản.
- Không thay đổi cấu hình deploy.

---

# 6. DASHBOARD – CAMPUS OVERVIEW

Redesign toàn bộ Dashboard tổng quan.

## 6.1. Campus KPI

| Dữ liệu | Visualization |
|---|---|
| Total Devices | Number + Icon |
| Online Devices | Circular/Radial Gauge |
| Offline Devices | Status Indicator |
| Active Alerts | Alert Counter |
| Parking Occupancy | Radial Gauge |
| Pool Visitors | Number + Sparkline |
| Garden Status | Equipment Indicator |
| Active Commands | Timeline / Counter nếu có |

Không biến tất cả thành các ô KPI giống nhau.

## 6.2. System Overview

Hiển thị các thành phần backend, MQTT Broker, Database, WebSocket và ESP32 Gateway bằng Connection Status Indicator nếu có nguồn dữ liệu trạng thái.

## 6.3. Device Distribution

Dùng Donut Chart cho Parking, Pool, Garden, Classroom và Gateway khi có số liệu thực.

## 6.4. Campus Activity

Dùng Event Timeline cho:
- Device Online/Offline.
- Sensor Events.
- Control Commands.
- Alerts.

## 6.5. Campus Map

Thiết kế sơ đồ khuôn viên dạng SVG hoặc illustration nếu có thông tin vị trí/khu vực phù hợp. Hiển thị Parking, Swimming Pool, Garden, Classroom và Gateway theo dữ liệu đã xác định. Không tự suy đoán tọa độ hoặc vị trí vật lý.

---

# 7. SMART PARKING

## 7.1. Parking Overview

| KPI | Visualization |
|---|---|
| Total Capacity | Number Card |
| Current Vehicles | Radial Gauge |
| Available Slots | Circular Gauge |
| Occupancy Rate | Donut Chart |
| Vehicles Entered Today | Number + Sparkline |
| Vehicles Exited Today | Number + Sparkline |
| Rejected Vehicles | Alert Indicator |

## 7.2. Parking Occupancy

Kết hợp:
- Vertical Occupancy Indicator.
- Horizontal Capacity Bar.
- Circular Occupancy Gauge.
- Occupancy Percentage.

Không lặp dữ liệu vô ích chỉ để tăng số lượng widget.

## 7.3. Entry / Exit

- IN/OUT Direction Indicator.
- Entry/Exit Statistics.
- Bar Chart theo giờ nếu có dữ liệu.
- Area Chart theo ngày nếu có dữ liệu.
- Vehicle Timeline.

## 7.4. Vehicle Management

Thiết kế bảng chuyên nghiệp với các trường hiện có:
- License Plate.
- Student ID.
- RFID.
- Full Name.
- Vehicle Type.
- Entry Time.
- Exit Time.
- Face Recognition.
- Access Result.

Giữ nguyên Search, Filter, Pagination và chức năng hiện có.

## 7.5. Device Status

Hiển thị parking nodes và Master Gateway theo registry/API thực tế. Có Online/Offline/Unknown và Last Seen nếu được cung cấp.

## 7.6. Parking History

- Timeline.
- Table.
- Direction Filter.
- Result Filter.
- Date Filter.
- CSV Export hiện có.

---

# 8. SMART SWIMMING POOL

Đây là module cần thiết kế kỹ nhất.

## 8.1. Water Level

Visualization chính: **VERTICAL WATER TANK**.

Hiển thị:
- Current Water Level.
- Target Water Level nếu có.
- Setpoint Marker.
- Threshold Marker nếu có.
- Unit cm nếu nguồn dữ liệu sử dụng cm.
- Percentage chỉ khi có min/max hợp lệ.

Có thể bổ sung liquid wave nhẹ và scale.

## 8.2. Motor 2 – Pump PWM

Visualization chính: **SEMI-CIRCULAR GAUGE**.

- Range 0–255 theo yêu cầu hiện có.
- Current PWM.
- Percentage = PWM / 255 × 100%.
- Motor State nếu có nguồn xác nhận.
- Equipment Icon.

Giữ nguyên slider PWM hiện tại ở Remote Control Panel. Gauge chỉ để giám sát, không thay thế điều khiển.

## 8.3. Entry Gate – Servo MG90S

Visualization:
- Servo / Door Equipment Indicator.
- OPEN / CLOSED.
- E3F Binary Sensor Indicator.
- Angular Gauge chỉ khi API thực sự cung cấp góc servo.

Thông tin logic phần cứng đã được người dùng xác nhận:
- Sensor 1 E3F: nếu chiều cao > 5 cm thì mở cửa; ngược lại không mở cửa.

Không thay đổi logic firmware. Không tự suy diễn góc servo hoặc chuyển đổi tín hiệu nếu không có nguồn dữ liệu.

## 8.4. Shower – Motor 1

Visualization:
- Shower Equipment Indicator.
- Water Flow Animation khi trạng thái thực tế ON.
- ON/OFF.
- E18 Binary Sensor Indicator.

Thông tin logic đã được người dùng xác nhận:
- Sensor 2 E18: có vật cản thì vòi sen bật; không có vật cản thì tắt.

Không thay đổi logic điều khiển.

## 8.5. Sensor Monitoring

- E3F: Binary Sensor Indicator.
- E18: Obstacle Detection Indicator.
- HC-SR04: Distance/Level Visualization nếu module có dữ liệu này.

Trạng thái phải phân biệt Detected, Not Detected, Unknown và Last Updated.

## 8.6. Remote Control Panel

Giữ nguyên toàn bộ điều khiển hiện tại:
- Auto / Manual.
- Gate Open / Close.
- Shower ON / OFF.
- Target Water Level.
- Motor 2 PWM.

Không thay đổi handler, API payload, state hoặc cách điều khiển.

## 8.7. OLED Display

Tạo OLED-style panel:
- Black background.
- Monospace / pixel-like font.
- Water Level.
- Target Water Level.
- Shower State.
- Motor 2 PWM.
- Operating Mode.

Chỉ hiển thị dữ liệu thực tế frontend đang nhận. Không tạo kết nối OLED mới. Nếu không có nội dung OLED thật, ghi rõ đây là preview từ telemetry, không giả vờ là màn hình thiết bị đang đọc trực tiếp.

## 8.8. Pool History

- Entry Timeline.
- Visitors Statistics.
- Access Accepted/Rejected Donut.
- Shower Activity Timeline.
- Các chart khác chỉ khi dữ liệu lịch sử có sẵn.

---

# 9. SMART GARDEN

Định hướng Smart Agriculture Monitoring.

## 9.1. Sensor Monitoring

| Sensor / Data | Visualization |
|---|---|
| Soil Moisture | Semi-Circular Gauge |
| Temperature | Thermometer |
| Air Humidity | Circular Gauge |
| Water Level | Vertical Water Tank |
| Light nếu có | Radial Gauge |
| Fan Status | Equipment Indicator |
| Pump Status | Pump Indicator |

Không tự tạo sensor hoặc dữ liệu nhiệt độ/độ ẩm nếu node không cung cấp.

## 9.2. Soil Moisture

- Gauge độ ẩm.
- Threshold Marker nếu có cấu hình.
- Current Value.
- Historical Sparkline nếu có lịch sử.

## 9.3. Temperature

Thermometer Gauge, current temperature, scale và trend chart nếu dữ liệu lịch sử có.

## 9.4. Air Humidity

Circular Gauge, humidity percentage và trend nếu có.

## 9.5. Water Level

Vertical Water Tank, Current Level, Setpoint và Low Water Warning nếu có dữ liệu/ngưỡng tương ứng.

## 9.6. Equipment Monitoring

Minh họa:
- Water Pump.
- Fan.
- LED.
- Buzzer.

Mỗi thiết bị có icon, ON/OFF hoặc trạng thái thực, Last Updated nếu có.

## 9.7. Garden Decision Engine

Biểu diễn logic hiện có dưới dạng Automation Flow:

Soil Moisture → Evaluate Threshold → Check Water Level → Cooldown → Pump Action.

Có thể biểu diễn:
1. Đất khô → bật bơm nếu các điều kiện khác cho phép.
2. Đủ ẩm → tắt bơm.
3. Hết nước → dừng bơm.

Đây chỉ là visualization logic hiện tại, không xây dựng engine mới hoặc thay đổi thứ tự/điều kiện xử lý.

## 9.8. Garden History

- Soil Moisture Line Chart.
- Temperature Area Chart.
- Humidity Chart.
- Pump Activity Timeline.
- Fan Activity nếu có dữ liệu.
- Historical Table.

---

# 10. SMART CLASSROOM

Định hướng Smart Building Control.

## 10.1. Environment Monitoring

| Dữ liệu | Visualization |
|---|---|
| MQ135 Air Quality | Semi-Circular Gauge |
| Temperature nếu có | Thermometer |
| HC-SR04 Distance | Distance Indicator |
| PIR | Motion Indicator |
| Flame Sensor | Critical Alert Indicator |
| Door State | Door Equipment Indicator |

Không tạo dữ liệu nhiệt độ/độ ẩm nếu node không cung cấp.

## 10.2. Classroom Equipment

- Lighting.
- Ventilation Fan.
- Door Servo.
- Buzzer nếu có.
- OLED.

Dùng Equipment Visualization.

## 10.3. Classroom Overview

- Classroom Status.
- People Detection.
- Air Quality.
- Lighting.
- Fan.
- Door.
- Node Connectivity.

## 10.4. Automation Flow

Biểu diễn logic đã tồn tại:
- PIR → Lighting.
- Air Quality → Fan.
- Person Near → Door.
- Flame → Fire Alert.

Chỉ hiển thị điều kiện đã được xác nhận từ firmware/backend. Không sửa logic.

## 10.5. OLED Panel

Tạo OLED-style panel cho Classroom Status, Sensor Information, Device Status, Voice Command và ACK Status nếu có nguồn dữ liệu.

## 10.6. Voice Assistant

Thiết kế:
- Microphone Visualization.
- Listening Waveform.
- Voice Transcript.
- Command Status.
- ACK Indicator.
- Response Timeline.

Giữ nguyên Web Speech API, parse intent, request ID, API, WebSocket và timeout hiện có. Chỉ báo thành công khi nhận ACK thực tế. Không thay đổi timeout hoặc giao thức.

---

# 11. IOT CORE – DEVICE MANAGEMENT

## 11.1. Device Overview

| Data | Visualization |
|---|---|
| Total Nodes | Number |
| Online Nodes | Radial Gauge |
| Offline Nodes | Status Counter |
| Node Availability | Donut Chart |
| Devices by Zone | Bar Chart |
| Device Activity | Timeline |

## 11.2. Device Registry

Thiết kế bảng:
- Device Name.
- Device ID.
- Zone.
- Type.
- Status.
- IP.
- Firmware.
- Last Seen.

Chỉ hiển thị trường thực sự có trong API.

## 11.3. Device Details

Mỗi node có thể có:
- Device Information.
- Connection Indicator.
- Telemetry.
- Firmware.
- Event History.
- Available Controls.

Không tự tạo chức năng điều khiển mới.

## 11.4. Device Connectivity

Dùng Network Topology minh họa quan hệ đã xác nhận:

Frontend → Backend → MQTT Broker → Gateway → ESP32 Nodes.

Không tự khẳng định ESP-NOW peer hoặc node đang Online khi không có telemetry tương ứng.

---

# 12. LIVE TELEMETRY

Biến trang Live Telemetry thành trung tâm trực quan hóa dữ liệu.

## 12.1. Sensor Explorer

Cho phép chọn Module, Node, Sensor và Time Range nếu API hiện tại hỗ trợ.

## 12.2. Visualization

- Live Line Chart.
- Area Chart.
- Bar Chart.
- Radial Gauge.
- Semi-Circular Gauge.
- Tank Gauge.
- Sparkline.
- Data Table.

## 12.3. Sensor Data Panel

- Sensor Name.
- Current Value.
- Unit.
- Status.
- Last Updated.
- Historical Trend.

## 12.4. Comparison

Chỉ khi dữ liệu hỗ trợ:
- So sánh node.
- So sánh sensor.
- So sánh theo thời gian.

Không tạo lịch sử giả cho sensor chưa có historical endpoint.

---

# 13. MQTT & NETWORK MONITORING

## 13.1. System Connectivity

- Connection Status.
- Network Topology.
- Device Availability Donut.
- Online/Offline Counter.

## 13.2. Network Overview

Hiển thị Backend, MQTT, Database, WebSocket và Gateway Status khi có nguồn dữ liệu thực tế.

## 13.3. Message Activity

Nếu backend hiện cung cấp:
- Message Count.
- Publish/Subscribe Statistics.
- Message Timeline.
- Topic Activity.

Nếu không có dữ liệu, hiển thị N/A. Không tự tạo MQTT Topic Explorer giả.

## 13.4. Node Network

Dùng bảng và sơ đồ kết nối, chỉ sử dụng quan hệ có trong source/config/API hiện tại.

---

# 14. AUTOMATION RULES

Thiết kế thành Rule Visualization Center.

## 14.1. Rule Overview

- Total Rules nếu có.
- Enabled Rules.
- Disabled Rules.
- Last Execution nếu có.

## 14.2. Rule Flow

Dùng sơ đồ:

INPUT → CONDITION → DECISION → ACTION → DEVICE STATUS.

## 14.3. Existing Rules

Hiển thị rule từ nguồn hiện tại. Nếu trang hiện chỉ đọc rules thì tiếp tục giữ đúng phạm vi read-only. Không tự thêm CRUD hoặc Rule Engine nếu backend chưa hỗ trợ.

---

# 15. ALERT CENTER

## 15.1. Alert Statistics

| Data | Visualization |
|---|---|
| Critical Alerts | Alert Counter |
| Warning Alerts | Alert Counter |
| Information Alerts | Alert Counter |
| Alert Distribution | Donut Chart |
| Alert Trend | Area Chart |
| Alert Frequency | Bar Chart |

## 15.2. Alert Timeline

Hiển thị Timestamp, Device, Module, Severity, Description và Status.

## 15.3. Alert Status

Dùng Critical, Warning, Resolved và Acknowledged Indicators.

Giữ nguyên Filter, Acknowledge, Delete và CSV Export hiện có. Không thay đổi điều kiện phát sinh cảnh báo.

---

# 16. ANALYTICS & REPORTS

## 16.1. Parking Analytics

- Vehicle Entry/Exit Bar Chart.
- Occupancy Donut.
- Daily Activity Area Chart.
- Access Result Statistics.

## 16.2. Swimming Pool Analytics

- Visitor Statistics.
- Access Accepted/Rejected.
- Height Distribution nếu dữ liệu có.
- Shower Activity.

## 16.3. Garden Analytics

- Soil Moisture Trend.
- Temperature Trend.
- Humidity Trend.
- Pump Activity.
- Resource Usage nếu dữ liệu hỗ trợ.

## 16.4. Classroom Analytics

- People Detection Events.
- Air Quality Trend nếu có lịch sử.
- Lighting Activity nếu có lịch sử.
- Device Activity.

## 16.5. Device Analytics

- Online/Offline Ratio.
- Device Distribution.
- Alert Frequency.
- Device Availability.

## 16.6. Reports

Giữ nguyên CSV Export hiện tại. Chỉ bổ sung PDF Export nếu project đã có thư viện và dữ liệu phù hợp mà không cần backend mới.

---

# 17. AI CAMPUS ASSISTANT

Thiết kế AI Assistant:
- Robot/AI Avatar.
- Voice Waveform.
- Listening Animation.
- Chat Bubbles.
- Suggested Commands nếu đã có.
- Processing Indicator.
- Response Timeline.

Giữ nguyên sendMessage, API, Voice Recognition, TTS, fallback và RBAC. Không thay đổi cách xử lý câu lệnh.

---

# 18. MASTER / ADMINISTRATION / PROFILE / SETTINGS

## Master
- Gateway Status Indicator.
- Node Availability.
- Network Overview.
- Device Status.
- Event Timeline.

## Administration
- User Statistics.
- Role Distribution.
- Account Status.
- User Management Table.

## Profile
- Avatar.
- Account Information.
- Account Status.
- Security Information.

## Settings
- System Configuration.
- Current Configuration.
- Settings Categories.
- Save Status.

Giữ nguyên handlers, API và quyền truy cập.

---

# 19. QUY TẮC PHÂN BỔ VISUALIZATION

Không biến mọi card thành Semi-Circular Gauge. Không biến mọi card thành Donut Chart. Mỗi module phải có tổ hợp riêng:

| Module | Visualization đề xuất |
|---|---|
| Dashboard | Number, Radial Gauge, Donut, Timeline, System Diagram |
| Parking | Occupancy Gauge, Donut, Bar, Vehicle Timeline, Equipment |
| Swimming Pool | Water Tank, PWM Gauge, Servo, Shower, Sensor, OLED |
| Garden | Moisture Gauge, Thermometer, Humidity, Tank, Equipment, Flow |
| Classroom | Air Quality, Distance, Motion, Equipment, OLED, Voice Waveform |
| Device Management | Availability Donut, Device Status, Topology, Table |
| Telemetry | Line, Area, Gauge, Sparkline, Historical Table |
| Network | Topology, Connection Status, Timeline |
| Automation | Flow Diagram, Condition Indicators, Execution Timeline |
| Alerts | Severity Counters, Donut, Timeline, Table |
| Analytics | Bar, Line, Area, Donut |
| AI Assistant | Waveform, Status, Conversation |
| Administration | Statistics, User Status, Tables |

Mỗi module nên có ít nhất 3 dạng Visualization phù hợp nếu dữ liệu cho phép. Không tạo visualization chỉ để đạt số lượng.

---

# 20. ANIMATION & INTERACTION

Cho phép animation nhẹ:
- Water wave.
- Gauge needle/arc.
- Pump rotation.
- Fan rotation.
- Shower water flow.
- Sensor pulse.
- Online status pulse.
- Chart transitions.
- Hover interaction.

Yêu cầu:
- Không gây lag hoặc tăng CPU đáng kể.
- Không animation liên tục nếu không cần thiết.
- Hỗ trợ `prefers-reduced-motion`.
- Không thay đổi thời gian cập nhật dữ liệu.
- Animation phải phản ánh trạng thái thật, không giả lập thiết bị đang chạy.

---

# 21. DATA INTEGRITY – KHÔNG ĐƯỢC TẠO DỮ LIỆU GIẢ

Mọi Visualization phải sử dụng nguồn dữ liệu hiện tại.

Quy tắc:

1. Có dữ liệu: hiển thị giá trị thật.
2. Giá trị bằng 0: hiển thị 0.
3. Không có dữ liệu: hiển thị N/A.
4. Thiết bị offline: hiển thị Offline nếu trạng thái được xác nhận.
5. API lỗi: hiển thị Error.
6. Dữ liệu cũ: hiển thị Last Updated nếu có timestamp.

Không chuyển N/A thành 0. Không chuyển Offline thành OFF. Không suy luận trạng thái nếu không có nguồn xác nhận.

Không tự đặt Min/Max, threshold hoặc unit khi chưa xác minh.

Ví dụ:
- Không có PWM Motor 2: không hiển thị kim PWM giả.
- Không có servo angle: không hiển thị góc giả.
- Không có lịch sử Classroom: không tạo Line Chart giả.
- Không có ESP-NOW peer status: không hiển thị peer Online.
- Không có nội dung OLED thực: ghi rõ OLED preview dựa trên telemetry, không giả vờ là dữ liệu đọc trực tiếp từ màn hình.

Nếu thiếu dữ liệu cho một Visualization, hiển thị Empty State có thiết kế đẹp và thông báo rõ dữ liệu chưa được cung cấp.

---

# 22. RESPONSIVE DESIGN

## Desktop
- Dashboard nhiều cột.
- Gauge có đủ không gian.
- Chart rộng.
- Bảng dễ quan sát.

## Laptop
- Grid tự điều chỉnh.
- Không làm Gauge quá nhỏ.

## Tablet
- Sidebar thu gọn.
- Cards chuyển 2 cột phù hợp.

## Mobile
- Một hoặc hai cột tùy component.
- Gauge đủ lớn để đọc.
- Slider và toggle dễ thao tác.
- Table có horizontal scroll.
- Không tràn màn hình.
- Không che khuất control.

---

# 23. PERFORMANCE

Không:
- Tạo API requests không cần thiết.
- Tạo MQTT/WebSocket connection mới.
- Tăng polling frequency.
- Thêm timer mới để refresh UI.
- Thêm animation nặng.
- Render lại toàn bộ Dashboard khi một giá trị nhỏ thay đổi.
- Cài thêm thư viện không cần thiết.

Ưu tiên:
- SVG cho Gauge.
- CSS cho hiệu ứng đơn giản.
- Tái sử dụng component.
- Memoization khi thực sự cần thiết.
- Giữ nguyên state management hiện tại.
- Sử dụng chart library hiện có.

---

# 24. IMPLEMENTATION WORKFLOW

## STEP 1 – AUDIT SOURCE CODE

Đọc toàn bộ source frontend và xác định:
- Routes.
- Modules.
- KPI cards.
- Components.
- Hooks.
- API calls.
- State.
- Handlers.
- Chart libraries.
- Assets và background hiện tại.

Không bắt đầu thay đổi hàng loạt trước khi hiểu data flow.

## STEP 2 – DESIGN INVENTORY

Tạo bảng:

| Module | Current Route | Current Component | Current UI | Data Source | New Visualization | Background |
|---|---|---|---|---|---|---|

Liệt kê tất cả card và khu vực giao diện. Không bỏ sót component chỉ vì nó nằm trong tab, modal, drawer hoặc trang con.

## STEP 3 – COMPONENT LIBRARY

Xây dựng/reuse Visualization components. Component phải nhận dữ liệu qua props và không tự tạo kết nối hoặc gọi API riêng nếu kiến trúc hiện tại không yêu cầu.

## STEP 4 – REDESIGN THEO MODULE

Thứ tự:
1. Dashboard.
2. Smart Parking.
3. Smart Swimming Pool.
4. Smart Garden.
5. Smart Classroom.
6. Device Management.
7. Live Telemetry.
8. MQTT & Network.
9. Automation Rules.
10. Alert Center.
11. Analytics.
12. AI Assistant.
13. Master.
14. Administration.
15. Profile & Settings.

Sau mỗi module:
- Kiểm tra TypeScript.
- Kiểm tra handlers.
- Kiểm tra dữ liệu.
- Kiểm tra responsive.
- Kiểm tra không thay đổi API/connection behavior.

## STEP 5 – VISUAL QA

Kiểm tra:
- Mọi route.
- Mọi tab.
- Mọi card.
- Mọi trạng thái loading/empty/error.
- Background trên từng module.
- Contrast và khả năng đọc.
- Gauge scale và đơn vị.
- Không có mock data.
- Không tràn layout.
- Mobile responsive.

## STEP 6 – TECHNICAL QA

Chạy các lệnh phù hợp với package scripts hiện tại:

- `npx tsc --noEmit`
- `npm run build`
- ESLint nếu project có cấu hình.

Không tự sửa backend hoặc communication layer để làm build qua. Nếu phát hiện lỗi có sẵn hoặc lỗi ngoài phạm vi UI, báo cáo riêng.

Kiểm tra các thao tác điều khiển hiện có vẫn gọi đúng handler và payload. Không phát lệnh điều khiển thiết bị thật trong quá trình test nếu chưa được cho phép.

## STEP 7 – FINAL AUDIT

Đối chiếu trước/sau, xác nhận không thay đổi:
- API.
- MQTT.
- WebSocket.
- Firmware.
- GPIO.
- Wiring.
- Auto/Manual.
- PWM.
- Servo.
- Relay.
- Sensor Threshold.
- Timeout.
- Polling.
- Debounce.
- Reconnect.
- Voice ACK.

---

# 25. FINAL DELIVERABLE

Sau khi hoàn thành, cung cấp báo cáo:

1. Danh sách tất cả routes/module đã redesign.
2. Danh sách card/KPI đã thay đổi.
3. Visualization sử dụng ở từng module.
4. Background/hero image đã thêm ở từng module.
5. Component mới hoặc component được tái sử dụng.
6. File frontend đã chỉnh sửa.
7. Chức năng và logic đã bảo toàn.
8. Kết quả TypeScript/build/lint.
9. Các dữ liệu chưa được API hỗ trợ.
10. Những mục chưa thể hoàn thành và lý do.

Không tuyên bố hoàn thành nếu còn route hoặc card chưa được kiểm tra.

# THINGSBOARD REFERENCE REPOSITORIES & SELECTIVE INTEGRATION

## 1. Mục tiêu nghiên cứu 3 repository

Trước khi chỉnh sửa source code, hãy nghiên cứu các repository chính thức sau. Đây là nguồn tham khảo kiến trúc và implementation, không phải yêu cầu thay thế toàn bộ hệ thống hiện tại bằng ThingsBoard.

1. ThingsBoard Platform: https://github.com/thingsboard/thingsboard
2. ThingsBoard IoT Gateway: https://github.com/thingsboard/thingsboard-gateway
3. ThingsBoard Flutter Mobile App: https://github.com/thingsboard/flutter_thingsboard_app

Đọc README, cấu trúc thư mục, tài liệu liên quan, ví dụ, API, widget, license và các phiên bản/tag tương thích trước khi đề xuất sử dụng bất kỳ thành phần nào. Không chỉ đọc tên repository rồi tự suy đoán chức năng.

## 2. Repository 1 — ThingsBoard Platform

Nguồn: https://github.com/thingsboard/thingsboard

Nghiên cứu và chọn lọc các ý tưởng/implementation phù hợp cho nền tảng Smart Campus:

- Device & Asset Management: mô hình thiết bị, tài sản, nhóm thiết bị, quan hệ giữa Master/Slave và các khu vực Campus.
- Telemetry & Attributes: cách tổ chức dữ liệu thời gian thực, dữ liệu thuộc tính, lịch sử và truy vấn chuỗi thời gian.
- Dashboard & Widget System: cấu trúc dashboard, widget có thể tái sử dụng, cấu hình widget, data binding và cách trình bày nhiều loại visualization.
- SCADA-style Visualization: biểu diễn sơ đồ quy trình, thiết bị, trạng thái hoạt động và luồng vận hành bằng các biểu tượng trực quan.
- Alarm & Event Management: phân loại cảnh báo, trạng thái cảnh báo, lịch sử sự kiện, mức độ nghiêm trọng và xác nhận cảnh báo.
- Rule Engine concepts: tham khảo cách tổ chức pipeline xử lý sự kiện, điều kiện và hành động. Chỉ áp dụng ở tầng frontend nếu phù hợp; không tự ý chuyển logic backend hiện tại sang Rule Engine.
- User, Role & Permission: tham khảo mô hình phân quyền, nhưng không được phá vỡ cơ chế xác thực/phân quyền đang chạy.
- REST/WebSocket patterns: chỉ nghiên cứu cách tổ chức giao tiếp. Giữ nguyên endpoint, payload, authentication, subscription và cơ chế kết nối thực tế của dự án.

Ưu tiên áp dụng vào giao diện web: Device Registry, Device Detail, Telemetry Explorer, Dashboard Builder (nếu khả thi), Alarm Center, Event Timeline, Asset/Area Hierarchy và SCADA-like module views.

Không được bê nguyên toàn bộ ThingsBoard Platform vào dự án chỉ để có giao diện giống ThingsBoard. Không thay thế backend FastAPI, MySQL, MQTT broker, Node-RED hoặc API hiện có khi chưa được người dùng cho phép.

## 3. Repository 2 — ThingsBoard IoT Gateway

Nguồn: https://github.com/thingsboard/thingsboard-gateway

Nghiên cứu kiến trúc Gateway Python, connector, converter, data mapping, buffering/persistence, reconnection, remote configuration và remote logging. Tập trung đánh giá khả năng mở rộng tương lai cho các giao thức như:

- MQTT: kết nối broker hoặc nguồn MQTT bên ngoài.
- Modbus TCP/RTU: PLC, đồng hồ đo và thiết bị công nghiệp.
- OPC-UA, Siemens S7, CAN, BACnet, KNX, BLE, SNMP, ODBC, REST/HTTP và các connector phù hợp khác.
- Custom Connector/Converter: chuyển đổi dữ liệu từ thiết bị đặc thù sang mô hình dữ liệu thống nhất.

Đối với Smart Campus hiện tại:

- Giữ nguyên 5 ESP32 (1 Master + 4 Slave), sơ đồ phân công module, firmware, GPIO, dây nối và cách các thiết bị đang giao tiếp.
- Giữ nguyên MQTT broker, topic, QoS, retain, payload JSON, tên node/device và quy tắc publish/subscribe đang sử dụng.
- Không cài Gateway hoặc chuyển luồng dữ liệu qua Gateway trong tác vụ redesign UI-only.
- Chỉ tạo tài liệu đề xuất kiến trúc Gateway tùy chọn cho giai đoạn sau nếu thật sự có nhu cầu tích hợp thiết bị/giao thức mới.
- Nếu sau này triển khai, phải thiết kế adapter/bridge riêng, mapping payload có kiểm thử, có phương án rollback và không tạo vòng lặp message hoặc gửi lệnh điều khiển trùng lặp.

Gateway là tầng tích hợp thiết bị/giao thức, không phải thư viện giao diện để tạo gauge, chart hay background.

## 4. Repository 3 — ThingsBoard Flutter Mobile App

Nguồn: https://github.com/thingsboard/flutter_thingsboard_app

Đây là ứng dụng Flutter dành cho Android/iOS, không phải mã nguồn web frontend. Nghiên cứu để tham khảo hoặc làm nền tảng cho một ứng dụng Smart Campus Mobile độc lập trong tương lai.

Các khu vực có thể tham khảo:

- Mobile dashboard và cách hiển thị widget trên màn hình nhỏ.
- Device list, device detail và phân nhóm thiết bị.
- Alarm list, alarm detail và notification workflow.
- Login, session, OAuth/self-registration nếu tương thích với hệ thống xác thực được cho phép.
- QR code scanner để provisioning/tra cứu thiết bị nếu dự án có nhu cầu.
- Branding, theme, localization, navigation và responsive mobile interaction.

Ràng buộc:

- Không chuyển website React/Vue/HTML hiện tại sang Flutter.
- Không thêm Flutter vào web project nếu không có yêu cầu phát triển mobile app riêng.
- Không giả định ứng dụng Flutter có thể đăng nhập hoặc gọi API backend hiện tại. Trước tiên phải kiểm tra API contract, authentication, endpoint, phiên bản server và package tương thích.
- Tài liệu ThingsBoard ghi nhận app 2.x yêu cầu ThingsBoard 4.4.0 trở lên; phải xác minh lại yêu cầu theo đúng tag/commit được chọn và backend thực tế trước khi tích hợp.
- Nếu chưa tương thích, chỉ lấy ý tưởng UX/UI và tự triển khai tương đương trong frontend hiện tại; không kéo theo dependency không cần thiết.

## 5. Ma trận quyết định: học hỏi, tái sử dụng hay không tích hợp

Với từng tính năng tìm thấy trong 3 repository, lập bảng gồm:

| Hạng mục | Repository nguồn | Giá trị với Smart Campus | Cách áp dụng | Tác động backend/firmware | Quyết định |
|---|---|---|---|---|---|
| Dashboard widgets | ThingsBoard | Visualization đa dạng | Tham khảo/tạo component frontend | Không được thay đổi | Học hỏi |
| Device & asset hierarchy | ThingsBoard | Tổ chức Master/Slave/khu vực | UI hierarchy dựa trên dữ liệu hiện có | Không đổi schema/API nếu chưa duyệt | Học hỏi |
| Alarm & event views | ThingsBoard | Theo dõi sự cố | UI dựa trên cảnh báo hiện có | Không tự tạo alarm backend | Học hỏi |
| Protocol connectors | Gateway | Mở rộng giao thức sau này | Đề xuất adapter riêng | Có thể ảnh hưởng data path | Chỉ đề xuất, chưa triển khai |
| Mobile dashboards | Flutter app | Mở rộng mobile | Dự án/app riêng nếu được yêu cầu | Cần kiểm tra API/auth | Chưa triển khai |

Chỉ đánh dấu “Tái sử dụng” khi đã xác minh được license, dependency, phiên bản, khả năng tương thích và phạm vi mã nguồn cần lấy. Nếu không đạt, chọn “Tham khảo ý tưởng và tự triển khai”.

## 6. Quy trình bắt buộc khi đọc và sử dụng mã nguồn bên ngoài

1. Kiểm tra source hiện tại của Smart Campus trước; lập sơ đồ frontend/backend, API, MQTT topics, payload, database, WebSocket/polling và các handler điều khiển.
2. Ghi lại baseline: build, lint, các route, luồng điều khiển, dữ liệu telemetry và trạng thái kết nối.
3. Clone hoặc đọc đúng 3 repository; ghi rõ URL, branch/tag/commit, ngày kiểm tra, license và dependency liên quan.
4. Không lấy toàn bộ repository hoặc sao chép hàng loạt. Chỉ chọn component/module nhỏ, cần thiết và có khả năng tương thích.
5. Ưu tiên tái triển khai UI theo thiết kế hiện tại bằng stack frontend đang có. Tránh đưa vào những dependency nặng chỉ để tạo hiệu ứng hoặc widget đơn giản.
6. Nếu sao chép/chỉnh sửa code từ repository ngoài, giữ thông báo bản quyền, license và các file NOTICE theo yêu cầu; rà soát license của đúng phiên bản/commit trước khi phân phối.
7. Tách rõ phần “đã triển khai” và “đề xuất tương lai”. Không được mô tả một ý tưởng hoặc mockup là tính năng đã tích hợp.
8. Sau mỗi thay đổi, chạy regression test để xác nhận API, MQTT, telemetry, lệnh điều khiển và trạng thái thiết bị không thay đổi.

### Lưu ý license và phiên bản

Không mặc định cả ba repository có cùng license. Kiểm tra file LICENSE tại đúng branch/tag/commit trước khi sao chép hoặc phân phối. README hiện tại của ThingsBoard Platform thông báo từ phiên bản 4.4 áp dụng Business Source License 1.1 (BUSL), với các điều kiện Additional Use Grant và chuyển đổi license theo thời gian; các phiên bản trước 4.4 có thể mang license khác. Repository Gateway có LICENSE Apache 2.0. Với Flutter app, phải xác minh license trực tiếp tại phiên bản được chọn và đối chiếu tài liệu tương ứng. Không đưa ra kết luận pháp lý chỉ dựa trên tên dự án.

## 7. Phạm vi ưu tiên cho lần redesign hiện tại

**Được phép thực hiện ngay (UI-only):**

- Học hỏi phong cách dashboard, widget, device hierarchy, alarm/event views và SCADA visualization từ ThingsBoard.
- Xây dựng lại các component frontend tương ứng bằng công nghệ sẵn có trong dự án.
- Bổ sung trang Device Detail/Telemetry/Alarm nếu dữ liệu và API hiện tại đã hỗ trợ.
- Tối ưu trải nghiệm mobile web dựa trên các nguyên tắc UX từ Flutter app, nhưng vẫn giữ nguyên ứng dụng web.
- Bổ sung trang Gateway/Integration chỉ dưới dạng trang thông tin hoặc trạng thái nếu dữ liệu thực tế đã có; nếu chưa có thì không tạo trạng thái giả.

**Không được thực hiện trong lần này:**

- Thay backend bằng ThingsBoard.
- Cài ThingsBoard Platform hoặc Gateway như một bước bắt buộc.
- Thay MQTT broker, topic, payload, port, credentials, database hay API.
- Chuyển firmware ESP32 hoặc thay pin/GPIO, cảm biến, ngưỡng, PWM, servo, relay, timing.
- Ghép Flutter app vào web frontend.
- Tạo dữ liệu giả để lấp đầy widget hoặc giả lập kết nối Gateway.

## 8. Báo cáo kết quả nghiên cứu 3 repository

Trước khi kết thúc, cung cấp:

1. Bảng so sánh vai trò và chức năng của ba repository.
2. Các thư mục/file cụ thể đã đọc và các module/component đáng tham khảo.
3. Danh sách tính năng ThingsBoard đã áp dụng vào Smart Campus UI.
4. Danh sách tính năng chỉ đề xuất cho giai đoạn tiếp theo (Gateway, mobile app, rule engine/backend).
5. Branch/tag/commit và license đã xác minh cho mọi code được tái sử dụng.
6. Danh sách dependency mới, lý do thêm và ảnh hưởng bundle/build.
7. Bằng chứng regression test cho thấy backend, MQTT, firmware, GPIO, payload và timing không bị thay đổi.
8. Các điểm chưa tương thích hoặc chưa xác minh; tuyệt đối không tự suy đoán.

---

---

# FINAL COMMAND

Hãy trực tiếp thực hiện redesign trên source code frontend hiện tại của Smart Campus AIoT.

Website tham chiếu:
https://smartcampus-orpin-two.vercel.app/

Không chỉ đưa ra đề xuất hoặc mockup. Không tạo website mới. Không thay đổi backend. Không thay đổi firmware. Không thay đổi cách ESP32 kết nối. Không thay đổi độ trễ. Không thay đổi đấu dây. Không thay đổi logic điều khiển.

**REDESIGN TOÀN BỘ MỌI MODULE, MỌI ROUTE, MỌI CARD, MỌI KPI, MỌI KHU VỰC HIỂN THỊ, VISUALIZATION VÀ BACKGROUND THÀNH MỘT SMART CAMPUS AIoT INDUSTRIAL VISUALIZATION PLATFORM HOÀN CHỈNH.**

Ưu tiên cao nhất:
1. Đa dạng Visualization phù hợp từng loại dữ liệu.
2. Background riêng cho từng module nhưng đồng bộ nhận diện.
3. Giao diện hiện đại, trực quan, chuyên nghiệp.
4. Responsive trên desktop, laptop, tablet và mobile.
5. Dữ liệu trung thực, không mock.
6. Bảo toàn tuyệt đối cơ chế kết nối, điều khiển và vận hành hiện tại.
