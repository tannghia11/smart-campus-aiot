# PROMPT TRIỂN KHAI MỨC 1 -- DASHBOARD BUILDER CHO SMART CAMPUS AIoT

> Dùng prompt này trong Cursor, Claude Code, Gemini Antigravity hoặc
> coding agent có quyền đọc và chỉnh sửa repository
> `https://github.com/tannghia11/smart-campus-aiot`.

------------------------------------------------------------------------

## 1. Vai trò

Bạn là Senior Full-Stack IoT Engineer kiêm Software Architect. Nhiệm vụ
của bạn là nâng cấp repository Smart Campus AIoT hiện tại bằng cách bổ
sung **Dashboard Builder có thể cấu hình**, lấy cảm hứng từ trải nghiệm
xây dựng Dashboard của ThingsBoard Cloud.

Bạn phải làm việc trực tiếp trên mã nguồn hiện có. Không tạo một dự án
mới độc lập, không tự giả định cấu trúc thư mục, tên bảng, API, MQTT
topic hoặc công nghệ nếu chưa kiểm tra repository.

## 2. Mục tiêu sản phẩm

Chuyển Dashboard từ giao diện cố định được lập trình sẵn thành giao diện
mà người dùng có thể tự thiết kế:

-   Tạo Dashboard mới, đặt tên và mô tả.
-   Thêm Widget từ thư viện.
-   Kéo thả và thay đổi kích thước Widget.
-   Cấu hình tiêu đề, thiết bị, telemetry key, đơn vị và kiểu hiển thị.
-   Xem trước dữ liệu.
-   Lưu cấu hình vào backend/database.
-   Mở lại Dashboard và khôi phục chính xác bố cục, cấu hình.
-   Hiển thị dữ liệu realtime thông qua cơ chế backend hiện có.

Phạm vi Mức 1 tập trung vào Dashboard Builder. Không triển khai đầy đủ
multi-tenant, entity aliases nâng cao, version history hoặc visual rule
engine ở giai đoạn này.

## 3. Nguyên tắc bắt buộc trước khi sửa code

### 3.1. Audit repository

Trước tiên hãy kiểm tra:

1.  Cấu trúc thư mục frontend và backend.
2.  Framework, phiên bản, package manager và lệnh chạy hiện tại.
3.  Cách tổ chức routing, component, state management và UI design
    system.
4.  Các API hiện có liên quan đến Dashboard, Device, Telemetry,
    Authentication.
5.  Mô hình MySQL hiện tại, migration/SQL initialization và quan hệ
    bảng.
6.  Cơ chế MQTT subscriber, message parser, telemetry storage.
7.  WebSocket hiện tại: endpoint, authentication, message format,
    subscription.
8.  Các Dashboard nghiệp vụ hiện có và các luồng chức năng không được
    làm hỏng.
9.  Cấu hình triển khai hiện tại, biến môi trường và cách chạy
    local/production.

Tạo báo cáo audit ngắn trước khi triển khai. Ghi rõ phần nào có thể tái
sử dụng, phần nào cần bổ sung, phần nào cần refactor. Nếu README khác
với code thực tế, ưu tiên code đang chạy và ghi nhận sai khác.

### 3.2. Bảo toàn hệ thống

-   Giữ nguyên ESP32 Master/Slave và firmware hiện có.
-   Giữ Mosquitto MQTT Broker nếu đang được sử dụng.
-   Không thay thế FastAPI, MySQL, Next.js hoặc công nghệ hiện hữu khi
    không có lý do kỹ thuật rõ ràng.
-   Không xóa hoặc làm thay đổi hành vi các module Parking, Payment,
    Garden, Swimming Pool, Smart Classroom hoặc module đang tồn tại.
-   Tái sử dụng authentication, authorization, API client, WebSocket và
    UI components hiện có.
-   Không kết nối trình duyệt trực tiếp tới MQTT bằng tài khoản quản
    trị.
-   Không đưa mật khẩu, token bí mật hoặc broker credentials vào
    frontend.
-   Không tạo dữ liệu giả trong production. Mock data chỉ được dùng
    trong chế độ demo/test và phải được đánh dấu rõ.

## 4. Phạm vi chức năng cần xây dựng

### 4.1. Dashboard Management tối thiểu

Tạo khu vực quản lý Dashboard gồm:

-   Danh sách Dashboard người dùng có quyền truy cập.
-   Tạo Dashboard.
-   Đổi tên và cập nhật mô tả.
-   Mở Dashboard.
-   Nhân bản Dashboard nếu phù hợp với kiến trúc hiện tại.
-   Xóa Dashboard có xác nhận.
-   Trạng thái lưu: đã lưu/chưa lưu/đang lưu/lỗi.
-   Tìm kiếm Dashboard nếu danh sách đủ lớn.

Nếu repository đã có trang quản lý Dashboard, hãy mở rộng thay vì tạo
trang trùng lặp.

### 4.2. Dashboard Builder

Bố cục đề xuất:

-   Thanh công cụ trên cùng: tên Dashboard, Save, Preview, Add Widget.
-   Khu vực trung tâm: canvas dạng grid.
-   Panel Widget Library.
-   Panel cấu hình Widget.
-   Nút thoát Builder và quay về danh sách.

Yêu cầu:

-   Kéo thả Widget trong canvas.
-   Resize Widget.
-   Snap-to-grid hoặc grid layout nhất quán.
-   Không cho Widget chồng lấn nếu thư viện layout hỗ trợ.
-   Hỗ trợ nhiều kích thước màn hình.
-   Có trạng thái empty canvas và hướng dẫn thêm Widget.
-   Có thao tác xóa Widget và xác nhận khi cần.
-   Có thể hủy thay đổi chưa lưu hoặc cảnh báo khi rời trang.
-   Không làm mất cấu hình khi refresh hoặc mở lại Dashboard.

Ưu tiên dùng thư viện layout tương thích với phiên bản React hiện tại,
ví dụ React Grid Layout nếu phù hợp. Không cài thư viện chỉ vì tên được
đề xuất; phải kiểm tra compatibility, license, bundle size và cách tích
hợp.

### 4.3. Widget Library -- bộ Widget MVP

Triển khai ít nhất các loại sau:

1.  **Value Card**: hiển thị một giá trị mới nhất, tên thông số, đơn vị
    và thời điểm cập nhật.
2.  **Gauge**: hiển thị giá trị theo thang min/max, có vùng màu/ngưỡng
    cấu hình.
3.  **Time Series Line Chart**: hiển thị dữ liệu theo thời gian.
4.  **Bar Chart**: so sánh dữ liệu theo nhóm hoặc thời điểm.
5.  **Data Table**: hiển thị bản ghi hoặc dữ liệu gần nhất.
6.  **Device Status**: trạng thái online/offline/unknown dựa trên thông
    tin backend.
7.  **Control Widget cơ bản**: nút hoặc switch gửi lệnh thông qua API
    điều khiển đã được backend xác thực.

Mỗi Widget cần có:

-   `id` ổn định.
-   `type`.
-   `title`.
-   `dataSource` hoặc tham chiếu thiết bị.
-   `dataKey`.
-   `config`.
-   `layout` (x, y, w, h hoặc định dạng phù hợp với thư viện).
-   Trạng thái loading, empty, error và disconnected.
-   Cách hiển thị responsive.

Không để một Widget biết chi tiết MQTT topic nội bộ. Widget chỉ tham
chiếu device và telemetry key; backend chịu trách nhiệm ánh xạ.

### 4.4. Widget Configuration / Data Binding

Khi thêm hoặc chỉnh sửa Widget, cho phép cấu hình:

-   Widget type.
-   Tiêu đề.
-   Thiết bị.
-   Telemetry key.
-   Đơn vị.
-   Min/max với Gauge.
-   Khoảng thời gian với biểu đồ.
-   Số điểm tối đa hoặc độ phân giải nếu cần.
-   Chu kỳ refresh chỉ khi áp dụng cho cơ chế polling; realtime
    WebSocket không nên tạo polling riêng cho từng Widget.
-   Cấu hình hiển thị như legend, màu, decimal precision nếu design
    system hỗ trợ.

Thiết bị và telemetry key phải lấy từ API thực tế. Nếu chưa có API
metadata, hãy thiết kế endpoint bổ sung an toàn và thống nhất.

### 4.5. Realtime và dữ liệu lịch sử

-   Tái sử dụng WebSocket hiện tại nếu đáp ứng yêu cầu.
-   Xác thực WebSocket bằng cơ chế phù hợp với hệ thống.
-   Có subscribe/unsubscribe theo Dashboard hoặc tập device/key cần hiển
    thị.
-   Tránh mỗi Widget mở một WebSocket riêng.
-   Phân phối dữ liệu tới đúng Widget theo `device_id` và `data_key`.
-   Xử lý reconnect, backoff, stale data và trạng thái mất kết nối.
-   Biểu đồ lịch sử phải truy vấn backend, có giới hạn thời gian và số
    lượng bản ghi.
-   Có giới hạn payload và kiểm soát tần suất cập nhật để tránh quá tải
    trình duyệt.

### 4.6. Lưu cấu hình

Lưu Dashboard và Widget configuration trong database hiện tại. Có thể
lưu cấu hình Widget dạng JSON nếu phù hợp, nhưng phải:

-   Kiểm tra schema JSON phía backend.
-   Validate widget type và các trường được phép.
-   Không tin dữ liệu JSON từ frontend.
-   Kiểm tra quyền sở hữu/quyền chỉnh sửa trước khi update/delete.
-   Dùng transaction khi lưu nhiều Widget cùng Dashboard.
-   Có migration tương thích với dữ liệu hiện có.
-   Không lưu telemetry history bên trong JSON cấu hình Dashboard.

Một cấu trúc logic tham khảo (không bắt buộc giữ nguyên tên):

``` json
{
  "title": "Garden Overview",
  "layout": {"columns": 12, "rowHeight": 80},
  "widgets": [
    {
      "id": "widget-uuid",
      "type": "gauge",
      "title": "Soil Moisture",
      "dataSource": {
        "deviceId": "garden-01",
        "dataKey": "soil_moisture"
      },
      "config": {"min": 0, "max": 100, "unit": "%"},
      "layout": {"x": 0, "y": 0, "w": 4, "h": 3}
    }
  ]
}
```

## 5. API cần có

Đầu tiên kiểm tra API hiện tại. Chỉ bổ sung endpoint còn thiếu, tránh
tạo API trùng lặp.

Nhóm API logic:

-   `GET /api/dashboards`
-   `POST /api/dashboards`
-   `GET /api/dashboards/{dashboard_id}`
-   `PUT /api/dashboards/{dashboard_id}`
-   `DELETE /api/dashboards/{dashboard_id}`
-   `POST /api/dashboards/{dashboard_id}/duplicate` (nếu cần)
-   `GET /api/devices`
-   `GET /api/devices/{device_id}/telemetry-keys`
-   `GET /api/telemetry/latest`
-   `GET /api/telemetry/history`
-   WebSocket endpoint hoặc channel hiện hữu cho telemetry realtime.

Đây là gợi ý REST contract, không phải yêu cầu tạo endpoint y hệt nếu
project đã có quy ước khác. Cần viết request/response schema,
validation, status code và error format nhất quán.

## 6. Bảo mật và độ tin cậy

-   Mọi API Dashboard phải xác thực và kiểm tra quyền.
-   Không cho user sửa/xóa Dashboard của người khác nếu không có quyền.
-   Validate device ID và telemetry key ở backend.
-   Chỉ cho phép Widget type nằm trong danh sách hỗ trợ.
-   Không thực thi JavaScript tùy ý hoặc HTML tùy ý từ cấu hình Widget.
-   Control Widget phải gọi API điều khiển có authorization, validation
    và audit log nếu hệ thống đã hỗ trợ.
-   Có timeout, xử lý lỗi và giới hạn truy vấn lịch sử.
-   Không ghi secret vào log.
-   Kiểm tra CORS, CSRF nếu áp dụng, và cấu hình production.

## 7. Kiểm thử và tiêu chí nghiệm thu

Viết hoặc cập nhật test cho:

### Backend

-   Tạo, đọc, sửa, xóa Dashboard.
-   User không có quyền không thể đọc/sửa/xóa Dashboard trái phép.
-   Validation cấu hình Widget.
-   Lấy telemetry latest/history.
-   WebSocket xác thực và phân phối dữ liệu đúng.
-   Migration chạy được trên database hiện có.

### Frontend

-   Tạo Dashboard.
-   Thêm, xóa, kéo thả, resize Widget.
-   Cấu hình Data Binding.
-   Save, refresh, reopen và xác nhận layout/config được khôi phục.
-   Loading, empty, error, offline và reconnect states.
-   Responsive trên desktop/tablet.

### End-to-end

1.  Cấp nguồn thiết bị ESP32 thật đã nạp firmware (không dùng simulator).
2.  Gửi telemetry qua MQTT.
3.  Backend nhận và xử lý.
4.  Dashboard Builder chọn đúng device/key.
5.  Widget hiển thị dữ liệu realtime.
6.  Lưu Dashboard, tải lại trang và xác nhận cấu hình vẫn còn.
7.  Kiểm tra Control Widget gửi lệnh qua backend tới đúng thiết bị (nếu
    control được triển khai).

**Definition of Done:**

-   Không làm hỏng các module Smart Campus hiện tại.
-   Dashboard tạo mới có thể lưu và mở lại.
-   Widget hoạt động với telemetry thật.
-   Không dùng MQTT admin credentials ở browser.
-   Có migration, test và tài liệu chạy local.
-   Build/lint/test đạt hoặc ghi rõ lỗi tồn tại và nguyên nhân.

## 8. Quy trình làm việc và đầu ra

Thực hiện theo từng bước, không sửa toàn bộ cùng lúc:

1.  Audit repository và báo cáo phát hiện.
2.  Đề xuất thiết kế tương thích với code hiện tại.
3.  Liệt kê file sẽ sửa/tạo và migration.
4.  Triển khai backend trước, có test.
5.  Triển khai frontend Builder và Widget MVP.
6.  Tích hợp realtime.
7.  Chạy test, sửa lỗi và kiểm tra regression.
8.  Cập nhật README và hướng dẫn cấu hình.

Sau mỗi giai đoạn, báo cáo: - File đã tạo/sửa. - API/schema/database
thay đổi. - Lệnh chạy và kết quả test. - Vấn đề còn tồn tại. - Cách
rollback migration hoặc feature nếu cần.

Không chỉ viết kế hoạch rồi dừng lại. Sau khi audit và trình bày kế
hoạch ngắn, hãy triển khai các bước an toàn trong phạm vi repository.
Nếu thiếu thông tin quan trọng hoặc có nguy cơ phá dữ liệu, dừng tại
điểm đó và hỏi trước khi thực hiện.

## 9. Ranh giới phạm vi

Không triển khai trong Mức 1: - Multi-tenant hoàn chỉnh. - Entity
Aliases nâng cao. - Dashboard State routing phức tạp. - Version
History. - Visual Rule Engine. - Workflow automation tổng quát. - Hệ
thống billing hoặc SaaS subscription.

Thiết kế code có khả năng mở rộng lên Mức 2, nhưng không over-engineer
ngay từ đầu.
