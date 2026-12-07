# PROMPT TRIỂN KHAI MỨC 2 -- SMART CAMPUS AIoT PLATFORM

> Mức 2 bao gồm toàn bộ năng lực Dashboard Builder của Mức 1 và mở rộng
> thành nền tảng quản lý thiết bị, telemetry, cảnh báo và tự động hóa
> IoT. Dùng trên repository hiện tại, không xây lại từ đầu.

------------------------------------------------------------------------

## 1. Vai trò và nhiệm vụ

Bạn là Principal IoT Platform Architect kiêm Senior Full-Stack Engineer.
Hãy nâng cấp Smart Campus AIoT thành một **IoT Platform có thể mở
rộng**, tham khảo các khái niệm và trải nghiệm của ThingsBoard Cloud
nhưng giữ bản sắc nghiệp vụ Smart Campus.

Làm việc trực tiếp trên repository
`https://github.com/tannghia11/smart-campus-aiot`. Đọc code trước khi
quyết định thiết kế. Không suy đoán cấu trúc thư mục, database,
endpoint, MQTT topic hay chức năng đã có.

## 2. Tầm nhìn sản phẩm Mức 2

Nền tảng phải có 4 năng lực cốt lõi:

1.  **Device Management:** đăng ký, định danh, phân nhóm và theo dõi
    vòng đời thiết bị.
2.  **Telemetry Platform:** nhận, chuẩn hóa, lưu trữ, truy vấn và phát
    dữ liệu cảm biến.
3.  **Dashboard Builder:** người dùng tự tạo Dashboard và liên kết
    Widget với dữ liệu thiết bị.
4.  **Event, Alarm & Rule Engine:** phát hiện điều kiện bất thường, quản
    lý cảnh báo và thực hiện hành động được cho phép.

Phải tiếp tục hỗ trợ các module nghiệp vụ hiện tại như Parking, Payment,
Garden, Swimming Pool, Smart Classroom và các module khác đang có trong
code.

## 3. Giai đoạn 0 -- Audit bắt buộc

Kiểm tra và lập sơ đồ hiện trạng:

-   Frontend framework, routing, component architecture, state
    management.
-   Backend framework, routers, services, schemas, authentication.
-   Database tables, relationships, migrations, indexes.
-   MQTT broker, topic naming, QoS, retained messages, payload schema.
-   Subscriber lifecycle, reconnect, duplicate message handling.
-   Telemetry persistence and query patterns.
-   WebSocket channels and authentication.
-   Device heartbeat/watchdog implementation.
-   Existing alert/decision engine.
-   Device control command flow and acknowledgment.
-   Deployment topology, environment variables, logs and tests.

Đầu ra audit: - Sơ đồ kiến trúc hiện tại. - Danh sách chức năng đã có,
chưa có, cần cải tiến. - Bảng mapping giữa chức năng mới và code hiện
tại. - Kế hoạch migration theo từng giai đoạn. - Rủi ro tương thích và
phương án rollback.

Ưu tiên code thực tế hơn README nếu có khác biệt.

## 4. Device Registry

Xây dựng một mô hình thiết bị tổng quát, không hardcode riêng từng loại
ESP32.

### 4.1. Device entity

Mỗi thiết bị nên có các thuộc tính phù hợp:

-   Device ID ổn định.
-   Device name.
-   Device type/profile.
-   Description.
-   Status: online/offline/unknown.
-   Last seen.
-   Firmware version nếu có.
-   Location/area.
-   Metadata JSON đã validate.
-   Created/updated timestamps.
-   Owner hoặc phạm vi quản lý nếu hệ thống có multi-user.

### 4.2. Device operations

-   Danh sách thiết bị, tìm kiếm và lọc.
-   Xem chi tiết thiết bị.
-   Đăng ký thiết bị.
-   Chỉnh sửa metadata.
-   Disable/enable hoặc archive thiết bị.
-   Nhóm thiết bị theo khu vực/module/type.
-   Xem telemetry keys được thiết bị gửi.
-   Xem lịch sử trạng thái và sự kiện.
-   Xem command history nếu có.
-   Phát hiện thiết bị không gửi heartbeat đúng hạn.

Không hiển thị online/offline chỉ dựa vào trạng thái frontend. Backend
phải là nguồn xác thực trạng thái, sử dụng heartbeat/last_seen và
timeout có cấu hình.

### 4.3. Device profiles

Tạo khái niệm Device Profile hoặc Device Type để định nghĩa:

-   Loại thiết bị.
-   Telemetry keys dự kiến.
-   Attribute keys.
-   Command capabilities.
-   Payload/schema version.
-   Default thresholds nếu có.

Profile không được khiến firmware hiện tại phải thay đổi nếu chưa cần
thiết.

## 5. Telemetry Platform

### 5.1. Chuẩn hóa telemetry

Xây dựng internal telemetry envelope thống nhất. Ví dụ:

``` json
{
  "device_id": "garden-01",
  "ts": 1790000000000,
  "values": {
    "temperature": 30.5,
    "humidity": 72,
    "soil_moisture": 45
  },
  "metadata": {
    "source": "mqtt",
    "schema_version": 1
  }
}
```

Đây là schema nội bộ tham khảo. Hãy viết adapter để tiếp nhận payload
thực tế hiện có, không bắt mọi ESP32 đổi payload đồng loạt.

Yêu cầu: - Validate payload. - Chuẩn hóa timestamp và đơn vị. - Xử lý
missing/null values. - Xử lý message trùng lặp khi có thể. - Ghi nhận
source và lỗi parse. - Không để payload thiết bị gây lỗi toàn bộ MQTT
consumer. - Có chiến lược xử lý dữ liệu sai schema.

### 5.2. Telemetry storage/query

-   Lưu dữ liệu lịch sử với index phù hợp.
-   Truy vấn latest value theo device/key.
-   Truy vấn time series theo khoảng thời gian.
-   Hỗ trợ downsampling/aggregation nếu cần.
-   Phân trang và giới hạn số điểm.
-   Giới hạn thời gian truy vấn.
-   Có retention policy hoặc công cụ dọn dữ liệu nếu khối lượng tăng.
-   Không lưu dữ liệu telemetry trong bảng cấu hình Dashboard.

Đánh giá khả năng MySQL hiện tại trước khi thay database. Không chuyển
sang time-series database nếu chưa có benchmark hoặc lý do rõ ràng.

### 5.3. Realtime distribution

-   Một lớp backend nhận telemetry từ MQTT.
-   Phân phối dữ liệu qua WebSocket/SSE đang có hoặc cơ chế phù hợp.
-   Hỗ trợ subscription theo device/key hoặc nhóm thiết bị.
-   Kiểm tra quyền truy cập trước khi subscribe.
-   Một client có thể dùng chung kết nối cho nhiều Widget.
-   Reconnect, heartbeat, backoff và cleanup subscription.
-   Có giới hạn tần suất/payload để tránh làm nghẽn browser/server.

## 6. Dashboard Builder và Widget Platform

Bao gồm toàn bộ yêu cầu của Mức 1:

-   Drag/drop và resize.
-   Widget Library.
-   Value Card, Gauge, Line Chart, Bar Chart, Table, Device Status,
    Control.
-   Data Binding theo device/key.
-   Realtime và historical data.
-   Save/load dashboard.
-   Responsive layout.

Mở rộng thêm:

-   Dashboard templates.
-   Global time window.
-   Bộ lọc device/group.
-   Dashboard variables cơ bản.
-   Widget actions cơ bản.
-   Chế độ view-only và edit.
-   Dashboard overview theo module.
-   Import/export cấu hình JSON có schema version và validation.

Widget không được tự truy cập MQTT Broker. Tất cả data access và command
đều qua backend có authorization.

## 7. Alarm & Event Management

### 7.1. Alarm model

Một alarm nên có: - Alarm ID. - Device/entity reference. -
Type/severity: info, warning, critical (điều chỉnh theo hệ thống). -
Originating rule. - Start time, last update, end/clear time. - Status:
active, acknowledged, cleared. - Details/metadata. - Assignee nếu có
workflow phân công.

### 7.2. Alarm operations

-   Danh sách cảnh báo đang hoạt động.
-   Lọc theo severity, thiết bị, thời gian, trạng thái.
-   Xem chi tiết và lịch sử.
-   Acknowledge.
-   Clear/resolve theo quyền.
-   Dashboard Alarm Widget.
-   Thông báo trong giao diện.
-   Lưu audit trail cho thao tác người dùng.

Không tự động xóa alarm khi thiết bị gửi lại dữ liệu bình thường; phải
có semantics rõ ràng giữa active, acknowledged và cleared.

## 8. Rule Engine

Xây dựng Rule Engine có cấu hình, bắt đầu bằng phiên bản an toàn và có
giới hạn.

### 8.1. MVP rule types

-   Telemetry threshold: `temperature > threshold`.
-   Telemetry range: value nằm ngoài khoảng.
-   Device offline: không nhận heartbeat trong thời gian quy định.
-   State transition: online → offline hoặc ngược lại.
-   Rate/aggregation rule nếu có nhu cầu thực tế.

### 8.2. Rule actions

-   Create/update alarm.
-   Gửi notification nội bộ.
-   Gửi command đã được allowlist tới thiết bị.
-   Ghi event.
-   Gọi service nghiệp vụ nội bộ được cho phép.

### 8.3. Rule safety

-   Không `eval` code tùy ý.
-   Dùng JSON condition schema hoặc expression parser an toàn.
-   Validate operator và kiểu dữ liệu.
-   Chống vòng lặp command/rule.
-   Có cooldown/debounce.
-   Có idempotency để tránh phát alarm/command lặp liên tục.
-   Có audit log.
-   Có enable/disable và test rule.
-   Mọi command đều phải qua Control Service và authorization.

Rule Engine không được bypass business logic hiện tại của
Parking/Payment hoặc các module quan trọng.

## 9. Device Control & RPC

Chuẩn hóa command flow:

1.  Người dùng kích hoạt Control Widget hoặc API.
2.  Backend xác thực user và quyền điều khiển device.
3.  Backend validate command theo device profile.
4.  Backend publish MQTT command.
5.  Thiết bị nhận và thực thi.
6.  Thiết bị/backend ghi nhận acknowledgment hoặc timeout.
7.  Frontend hiển thị pending/success/failed/timeout.

Không hiển thị "thành công" ngay khi mới publish command nếu chưa có
acknowledgment phù hợp. Nếu firmware hiện tại chưa hỗ trợ ACK, phải ghi
rõ giới hạn và không giả lập ACK.

## 10. Data model và API

Thiết kế dựa trên database thực tế. Các entity logic có thể gồm:

-   devices
-   device_profiles
-   device_groups
-   device_group_members
-   telemetry
-   telemetry_latest/cache (nếu cần)
-   alarms
-   events
-   rule_chains hoặc rules
-   rule_executions
-   dashboard entities và widget configs
-   command_requests / command_results
-   audit_logs

Không nhất thiết tạo tất cả bảng nếu đã có bảng tương đương. Tránh
duplicate source of truth.

Nhóm API logic:

-   Device CRUD, status, profile, groups.
-   Telemetry latest/history/keys.
-   Dashboard CRUD, templates, import/export.
-   Alarm list/detail/acknowledge/clear.
-   Rule CRUD, enable/disable, test.
-   Device command và command status.
-   Event/audit queries.

Tất cả endpoint phải có schema, validation, pagination, authorization và
error format thống nhất. Dùng transaction và migration an toàn.

## 11. Security và vận hành

-   JWT/session hiện tại phải được tái sử dụng và củng cố.
-   Role-based authorization ở backend.
-   Kiểm tra quyền ở từng device/dashboard/action.
-   Secrets chỉ ở server-side environment.
-   Không để MQTT admin credentials lộ ra frontend.
-   Rate limit API nhạy cảm.
-   Validate input và JSON config.
-   Audit command, permission changes, alarm acknowledgments.
-   Log có correlation ID nếu phù hợp.
-   Health/readiness checks.
-   MQTT reconnect và graceful shutdown.
-   Không log token, password hoặc dữ liệu nhạy cảm.
-   Backup/restore database và migration plan.
-   Tài liệu cấu hình production.

## 12. Kiểm thử và nghiệm thu

### Device

-   Đăng ký và cập nhật metadata.
-   Heartbeat online/offline.
-   Device profile và telemetry keys.
-   Group membership và quyền truy cập.

### Telemetry

-   Parse payload hiện tại của từng module.
-   Latest/history query.
-   Invalid payload không làm consumer chết.
-   Realtime fan-out và authorization.
-   Reconnect và duplicate handling.

### Dashboard

-   Builder, widget, templates, import/export.
-   Data binding và time window.
-   View/edit permissions.

### Alarm/Rule

-   Threshold rule.
-   Offline rule.
-   Cooldown/debounce.
-   Alarm lifecycle.
-   Command action có authorization và audit.

### Regression

-   Parking, Payment, Garden, Swimming Pool, Smart Classroom và mọi
    module hiện tại vẫn hoạt động.
-   Firmware ESP32 hiện tại không bị yêu cầu thay đổi ngoài phạm vi đã
    thống nhất.
-   Thiết bị ESP32 thật được kiểm tra (không dùng simulator).

**Definition of Done:** - Có Device Registry tổng quát. - Có telemetry
normalization và history query. - Có Dashboard Builder dùng dữ liệu
thật. - Có Alarm lifecycle. - Có Rule Engine MVP an toàn. - Có command
flow với trạng thái thực tế. - Có test, migration, tài liệu deploy và
hướng dẫn rollback. - Không phá vỡ chức năng hiện tại.

## 13. Thứ tự triển khai

Triển khai theo dependency:

1.  Audit và test baseline.
2.  Device Registry/profile.
3.  Telemetry normalization/storage/query.
4.  Realtime subscription.
5.  Dashboard Builder + Widget Data Binding.
6.  Alarm/Event Center.
7.  Rule Engine MVP.
8.  Command lifecycle.
9.  Dashboard templates và import/export.
10. Security hardening, load tests, regression và documentation.

Không triển khai tất cả trong một thay đổi lớn. Mỗi giai đoạn cần
commit/patch logic độc lập và có thể rollback.

## 14. Đầu ra bắt buộc

-   Architecture diagram trước/sau.
-   Repository audit report.
-   Database ERD hoặc schema description.
-   API contract.
-   MQTT topic/payload mapping hiện tại → internal telemetry model.
-   Danh sách file sửa/tạo.
-   Migration scripts.
-   Test report.
-   Local deployment guide.
-   Production environment checklist.
-   Known limitations và roadmap Mức 3.

Hãy bắt đầu bằng audit source code, sau đó triển khai theo từng giai
đoạn. Không chỉ trả về một bản thiết kế lý thuyết. Nếu gặp thay đổi có
nguy cơ mất dữ liệu, thay đổi firmware hoặc phá API hiện tại, hãy dừng
và yêu cầu xác nhận trước.
