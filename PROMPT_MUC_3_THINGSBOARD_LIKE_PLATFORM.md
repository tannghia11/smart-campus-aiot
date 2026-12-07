# PROMPT TRIỂN KHAI MỨC 3 -- THINGSBOARD-LIKE IoT PLATFORM CHO SMART CAMPUS

> Mục tiêu là phát triển Smart Campus AIoT thành nền tảng IoT đa người
> dùng, đa đơn vị, có Dashboard Builder, Device/Telemetry Platform, Rule
> Engine và các năng lực quản trị nâng cao. Đây là roadmap lớn; phải
> chia phase, không triển khai kiểu big-bang.

------------------------------------------------------------------------

## 1. Vai trò

Bạn là Principal IoT Platform Architect, SaaS Architect và Senior
Full-Stack Engineer. Hãy nâng cấp repository Smart Campus AIoT hiện tại
theo hướng một nền tảng IoT có trải nghiệm và năng lực tương tự các khái
niệm cốt lõi của ThingsBoard Cloud.

Không sao chép thương hiệu, mã nguồn, tài sản giao diện hoặc nội dung
độc quyền của ThingsBoard. Chỉ tham khảo các mẫu thiết kế và khái niệm
phổ biến: Device Registry, Telemetry, Dashboards, Widgets, Aliases,
States, Rule Engine, Alarms, Sharing, Tenant/Customer hierarchy và
Versioning.

## 2. Nguyên tắc tối quan trọng

### 2.1. Không xây lại từ đầu

Trước khi code, audit toàn bộ repository và xác nhận kiến trúc thực tế.
Tái sử dụng: - Frontend, backend, database và deployment hiện tại. -
MQTT Broker và các topic/payload đang chạy. - ESP32 Master/Slave và
firmware hiện có. - Authentication, REST API, WebSocket. - Các module
nghiệp vụ Smart Campus. - Mạch ESP32 thật và test fixtures.

Chỉ refactor khi có lý do kỹ thuật, có migration plan, test và rollback.

### 2.2. Tách Core Platform khỏi Campus Applications

Thiết kế thành hai lớp logic:

**Generic IoT Core** - Tenant/Organization. - Users/Roles/Permissions. -
Devices/Assets/Relations. - Device Profiles. - Telemetry/Attributes. -
Rule Engine. - Alarms/Events. - Dashboard/Widgets/Aliases/States. -
Integrations/API.

**Smart Campus Applications** - Parking. - Payment. - Garden. - Swimming
Pool. - Smart Classroom. - Các nghiệp vụ mới.

Các module nghiệp vụ dùng Core Platform thông qua service/API có
contract rõ ràng. Không nhồi toàn bộ logic nghiệp vụ vào Dashboard
Builder hoặc Rule Engine.

## 3. Phase 0 -- Repository and architecture assessment

Bắt buộc thực hiện audit:

1.  Cấu trúc repository, package versions và deployment.
2.  Backend routers/services/models/schemas.
3.  Frontend routes/components/state management/design system.
4.  MySQL schema, indexes, migrations, seed data.
5.  MQTT topics, payloads, QoS, retained messages, reconnect.
6.  Device registry, heartbeat, watchdog và command acknowledgment.
7.  Telemetry retention, historical queries và WebSocket.
8.  Authentication, roles và current ownership model.
9.  Existing alarms, decision logic và business workflows.
10. Automated tests, CI/CD, logs, backup/restore.

Đầu ra: - As-is architecture diagram. - Domain model hiện tại. - Gap
analysis so với mục tiêu Mức 3. - Data migration risks. - Security
threat summary. - Phân rã thành các release nhỏ. - Ước lượng độ phức tạp
tương đối, dependency và acceptance criteria.

Không tuyên bố tính năng đã tồn tại nếu chưa xác minh từ code/test.

## 4. Multi-Tenant / Organization Management

Thiết kế phân cấp tổ chức phù hợp Smart Campus. Mô hình tham khảo:

-   Platform Admin.
-   Tenant/Organization: ví dụ một trường đại học.
-   Customer/Department: khoa, trung tâm hoặc đơn vị.
-   User: quản trị viên, nhân viên, người xem, kỹ thuật viên.
-   Device/Asset/Dashboard thuộc một phạm vi quản lý.

Không bắt buộc dùng đúng tên Tenant/Customer nếu domain model hiện tại
có mô hình tốt hơn, nhưng cần bảo đảm isolation.

### Yêu cầu

-   Tạo, cập nhật, khóa và archive organization.
-   Quản lý users theo organization.
-   Gán user vào department/customer.
-   Gán device, asset, dashboard và rule vào phạm vi sở hữu.
-   Không cho tenant đọc dữ liệu tenant khác.
-   Hỗ trợ platform admin có quyền vận hành toàn cục.
-   Có audit log cho thay đổi tổ chức và quyền.

### Tenant isolation

Mọi truy vấn phải được giới hạn bởi tenant/org scope ở backend. Không
dựa vào việc frontend ẩn dữ liệu. Viết test chứng minh user tenant A
không thể truy cập resource tenant B bằng cách đoán ID.

Đánh giá mô hình database: - Shared database với `tenant_id` và
row-level scoping có thể là bước đầu. - Schema/database riêng chỉ chọn
khi có yêu cầu bảo mật, vận hành hoặc quy mô thực tế. - Không tạo kiến
trúc phức tạp nếu chưa cần.

## 5. Role-Based và Fine-Grained Access Control

Xây permission model theo resource/action/scope.

Ví dụ role: - Platform Admin. - Tenant Admin. - Department Admin. -
Device Operator. - Dashboard Editor. - Dashboard Viewer. - Read-only
Analyst.

Các action có thể gồm: - view - create - edit - delete - share -
manage_permissions - control_device - acknowledge_alarm - manage_rules -
export_data

Yêu cầu: - Permission kiểm tra tại backend. - Hỗ trợ quyền theo tenant,
department, device group, dashboard. - Có quyền kế thừa nhưng quy tắc
phải rõ. - Không để share link bypass authorization. - Có audit log khi
thay đổi permission. - UI chỉ phản ánh quyền; backend mới là nơi quyết
định cuối cùng.

## 6. Entity Model, Assets và Relations

Mở rộng mô hình từ Device đơn thuần thành các entity tổng quát:

-   Device: ESP32, sensor gateway, controller.
-   Asset: khu vực, phòng học, hồ bơi, nhà xe, khu vườn.
-   Entity relation: device thuộc asset, asset thuộc department, device
    liên kết gateway.

Ví dụ: - Campus A → Building B → Room B101 → Device classroom-01. -
Campus A → Garden Area → garden-01.

Yêu cầu: - CRUD entity có validation. - Relation types được định nghĩa
rõ. - Tránh relation cycle nếu domain không cho phép. - Truy vấn entity
theo cây hoặc graph có pagination/limit. - Có quyền truy cập kế thừa
theo policy. - Giữ mapping tương thích với các device IDs hiện tại.

## 7. Entity Aliases

Xây dựng Entity Alias để Dashboard/Widget không bị gắn cứng với một
device ID.

Các loại alias có thể hỗ trợ theo từng phase:

1.  Static entity alias: trỏ đến một device/asset cụ thể.
2.  Current user/tenant alias: thiết bị hoặc asset thuộc phạm vi user
    hiện tại.
3.  Relation alias: tìm device liên kết với asset.
4.  Group alias: tập thiết bị theo device group.
5.  Filter alias: thiết bị thỏa điều kiện metadata/type.

Yêu cầu: - Alias có tên, type, filter/config và tenant scope. - Resolver
chạy ở backend hoặc service đáng tin cậy. - Kiểm tra quyền trước khi trả
entity đã resolve. - Cache có TTL/invalidation hợp lý. - Có xử lý alias
rỗng, nhiều kết quả và lỗi permission. - Widget có thể bind vào alias
thay vì device ID cố định. - Không cho alias query vượt tenant scope.

Ví dụ: Dashboard template dùng alias `current_garden_devices`. Khi mở
trong department khác, alias resolve ra thiết bị hợp lệ của department
đó.

## 8. Dashboard Platform nâng cao

Bao gồm toàn bộ Mức 1 và Mức 2: - Builder drag/drop/resize. - Widget
Library. - Data Binding. - Realtime/history. - Templates. - Device/Group
selector. - Alarm and control widgets. - Import/export.

### 8.1. Dashboard Management

-   My Dashboards.
-   Organization Dashboards.
-   Shared with me.
-   Public dashboards nếu policy cho phép.
-   Folders/groups.
-   Search, sort, filter.
-   Duplicate, archive, delete.
-   Ownership và permission display.
-   Home/default dashboard theo user hoặc organization.

### 8.2. Dashboard States

Hỗ trợ nhiều state/view trong một Dashboard: - Overview. - Device
details. - Asset details. - Alarm details. - Drill-down từ widget sang
state khác. - URL/state parameters được validate. - Back navigation. -
Giữ time window và alias context khi chuyển state nếu phù hợp.

Không dùng state routing để đưa thông tin nhạy cảm vào URL.

### 8.3. Time Window

Hỗ trợ: - Realtime/latest. - Last 5 minutes, 15 minutes, 1 hour, 24
hours. - Absolute start/end. - Relative range. - Pause/resume
realtime. - Global time window cho Dashboard. - Widget override khi được
cho phép.

Backend phải giới hạn truy vấn và áp dụng timezone rõ ràng.

### 8.4. Widget Actions

Các action có thể gồm: - Navigate to dashboard/state. - Open entity
details. - Set alias/entity context. - Open alarm details. - Trigger
device command đã allowlist. - Open external URL theo allowlist nếu cần.

Không cho cấu hình action thực thi JavaScript tùy ý. Kiểm tra quyền trên
mọi action.

### 8.5. Widget framework

Thiết kế widget plugin contract có version: - Widget metadata. - Widget
type. - Config schema. - Data source schema. - Renderer. - Optional
editor/config form. - Supported actions. - Permission requirements. -
Version compatibility.

Chỉ cho phép widget package được hệ thống đăng ký/cho phép. Không tải và
thực thi arbitrary code từ user trong browser.

## 9. Dashboard Templates và Provisioning

-   Tạo template từ Dashboard.
-   Clone template cho tenant/department.
-   Tham số hóa device aliases và data keys.
-   Validate template version.
-   Có preview trước khi áp dụng.
-   Không ghi đè Dashboard đang dùng mà không có xác nhận.
-   Có thể cung cấp template Smart Parking, Garden, Pool, Classroom.

Template phải tách cấu hình hiển thị khỏi dữ liệu telemetry.

## 10. Sharing và Public Dashboard

Các mức chia sẻ: - Private. - Share với user. - Share với
department/organization. - Public read-only link (chỉ khi được bật bởi
admin/policy).

Yêu cầu bảo mật: - Share token phải đủ entropy, có thể revoke và có
expiration. - Public link chỉ trả dữ liệu được phép. - Không expose
device credentials, private metadata, control actions hoặc dữ liệu cá
nhân. - Public dashboard mặc định read-only. - Có rate limit và audit. -
Có preview permission trước khi share. - Có trang quản lý share links và
revoke.

## 11. Version History và Configuration Lifecycle

Quản lý phiên bản cho Dashboard, Widget config, Rule và Template khi phù
hợp.

-   Mỗi lần lưu tạo version hoặc snapshot theo policy.
-   Ghi người sửa, thời gian, change summary.
-   Xem khác biệt giữa hai phiên bản.
-   Restore version cũ.
-   Optimistic concurrency để tránh ghi đè thay đổi của người khác.
-   Có giới hạn số phiên bản/retention.
-   Có transaction và audit.
-   Không version hóa từng telemetry event.

Có thể bắt đầu với Dashboard JSON snapshots trước, rồi mở rộng sang
Rule/Template.

## 12. Rule Engine nâng cao

Bao gồm rule MVP của Mức 2 và mở rộng:

-   Input nodes: telemetry, attribute, device state, alarm, schedule.
-   Filter/transform nodes.
-   Enrichment: thêm device/asset/tenant context.
-   Routing: gửi đến service/queue/action.
-   Alarm lifecycle.
-   Delay/cooldown/debounce.
-   Rule execution history.
-   Retry policy.
-   Dead-letter/error handling.
-   Enable/disable/version.
-   Test/dry-run mode (không dùng thiết bị giả lập).
-   Per-tenant quotas.

Yêu cầu kiến trúc: - Rule definitions có schema version. - Engine không
dùng `eval` hoặc arbitrary code. - Giới hạn execution time và payload. -
Idempotency và loop prevention. - Không để một tenant làm cạn tài nguyên
toàn hệ thống. - Command phải qua Control Service và permission
checks. - Có tracing/logging đủ để debug từng execution.

Không nhất thiết xây visual node editor ngay trong release đầu. Có thể
hoàn thiện engine contract trước, sau đó mới xây UI kéo thả.

## 13. Integrations và External API

Thiết kế API/integration có kiểm soát:

-   REST API.
-   WebSocket hoặc streaming API.
-   MQTT integration hiện tại.
-   Webhook outbound với allowlist, timeout và retry.
-   API tokens/service accounts có scope.
-   Token rotation/revocation.
-   Rate limits và quotas.
-   API documentation/OpenAPI.
-   Audit log.

Không cung cấp quyền truy cập database hoặc MQTT broker trực tiếp cho
third-party client.

## 14. Security, Privacy và Compliance Baseline

-   Tenant isolation bắt buộc.
-   Resource-level authorization.
-   Secure password/session/token handling.
-   Secret management server-side.
-   TLS cho production endpoints.
-   Rate limiting và abuse protection.
-   Input validation, output encoding.
-   CORS/CSRF policy phù hợp.
-   Audit log cho admin, permission, command, sharing.
-   Backup/restore và disaster recovery.
-   Data retention và deletion policy.
-   Không ghi secret hoặc token vào log.
-   Kiểm tra dependency vulnerabilities.
-   Threat model cho public dashboards và device commands.

Không tuyên bố đạt chứng nhận bảo mật/compliance nếu chưa có audit độc
lập.

## 15. Scalability và Observability

Không tối ưu sớm bằng cách đưa thêm nhiều công nghệ. Đo baseline trước.

Thiết kế để có thể mở rộng: - MQTT consumer lifecycle rõ ràng. -
Background jobs cho tác vụ dài. - WebSocket fan-out có giới hạn. - Cache
cho latest telemetry/metadata nếu cần. - Pagination và database
indexes. - Per-tenant quotas. - Backpressure và queue limits. - Graceful
shutdown. - Health/readiness checks. - Structured logs, metrics,
tracing. - Monitoring cho MQTT lag, WebSocket connections, DB latency,
rule execution failures.

Chỉ thêm Redis, message queue hoặc time-series database sau khi có use
case/benchmark rõ ràng. Giữ MySQL nếu vẫn đáp ứng yêu cầu và có thể vận
hành ổn định.

## 16. Database và migration

Thiết kế domain model và ERD dựa trên schema thực tế. Các entity logic
có thể gồm:

-   tenants / organizations
-   customers / departments
-   users / memberships / roles / permissions
-   devices / device_profiles / device_groups
-   assets / entity_relations
-   telemetry / attributes
-   dashboards / dashboard_widgets / dashboard_groups
-   dashboard_permissions / dashboard_shares
-   dashboard_versions
-   aliases
-   templates / template_versions
-   rules / rule_versions / rule_executions
-   alarms / events
-   command_requests / command_results
-   api_tokens / webhooks
-   audit_logs

Không tạo tất cả bảng một cách máy móc. Tái sử dụng bảng hiện có khi phù
hợp và tránh duplicate source of truth.

Migration requirements: - Có backup trước migration lớn. - Migration có
version. - Hỗ trợ dữ liệu cũ. - Có validation sau migration. - Có
rollback hoặc forward-fix strategy. - Không chạy destructive migration
tự động trên production nếu chưa có xác nhận.

## 17. API và contract

Thiết kế API theo domain, nhất quán naming, pagination, filtering và
error responses.

Các domain: - Identity/Organization. - Users/Roles/Permissions. -
Devices/Profiles/Groups. - Assets/Relations/Aliases. -
Telemetry/Attributes. - Dashboards/Widgets/States/Time Windows. -
Templates/Shares/Versions. - Rules/Executions. - Alarms/Events. -
Commands. - Integrations/Audit.

OpenAPI phải phản ánh đúng implementation. Viết integration tests cho
authorization, tenant isolation và resource lifecycle.

## 18. UX/UI requirements

Giao diện nên có các khu vực:

1.  Overview.
2.  Devices.
3.  Assets/Relations.
4.  Dashboards.
5.  Dashboard Builder.
6.  Widget Library.
7.  Alarms & Events.
8.  Rule Engine.
9.  Templates.
10. Organizations/Users/Roles.
11. Integrations.
12. Audit & Settings.

Yêu cầu: - Nhất quán design system hiện tại. - Navigation dựa trên
quyền. - Search/filter/pagination. - Empty/loading/error states. -
Confirm destructive actions. - Accessible controls. - Responsive. -
Không sao chép nguyên xi UI/branding của ThingsBoard.

## 19. Test strategy và acceptance criteria

### Multi-tenancy

-   Tenant A không thể đọc/ghi resource Tenant B.
-   Department scope được áp dụng đúng.
-   Public share không expose private data.

### RBAC

-   Mỗi role chỉ thực hiện action được phép.
-   Permission revoke có hiệu lực.
-   Backend enforcement được kiểm thử trực tiếp.

### Entities/Aliases

-   Alias static, group, relation resolve đúng.
-   Alias không vượt tenant scope.
-   Empty/multiple/error cases được xử lý.

### Dashboard

-   Builder, states, time windows, actions.
-   Templates clone đúng.
-   Sharing/revoke/expiration.
-   Version diff/restore.
-   Import/export validation.

### Rules/Alarms

-   Rule execution, retry, cooldown, idempotency.
-   Alarm lifecycle.
-   Tenant quota.
-   Command authorization và audit.

### Reliability

-   MQTT reconnect.
-   WebSocket reconnect/fan-out.
-   DB failure handling.
-   Graceful shutdown.
-   Backup/restore drill.
-   Load test dựa trên workload tổng hợp hợp lý (không dùng node giả lập).

**Definition of Done Mức 3:** - Có tổ chức/tenant isolation thực sự ở
backend. - Có RBAC theo resource/action. - Có Device/Asset/Relation
model. - Có Entity Alias resolver an toàn. - Có Dashboard States, Time
Window và Widget Actions. - Có Templates, Sharing và Version History. -
Có Rule Engine mở rộng và Alarm/Event lifecycle. - Có audit,
observability, migration và backup/restore plan. - Có test chứng minh
tenant isolation và permission enforcement. - Các module nghiệp vụ Smart
Campus hiện tại vẫn hoạt động.

## 20. Chiến lược release -- Không big-bang

Chia Mức 3 thành release:

### Release 3.0 -- Identity & Organization

-   Tenant/organization model.
-   Membership.
-   RBAC.
-   Tenant isolation tests.

### Release 3.1 -- Entity Platform

-   Device profiles.
-   Assets.
-   Relations.
-   Entity queries.

### Release 3.2 -- Dashboard Advanced

-   Aliases.
-   States.
-   Time windows.
-   Widget actions.
-   Dashboard templates.

### Release 3.3 -- Collaboration

-   Dashboard sharing.
-   Fine-grained permissions.
-   Version history.
-   Import/export.

### Release 3.4 -- Automation

-   Rule Engine advanced.
-   Execution history.
-   Retry/dead-letter.
-   Webhooks/integrations.

### Release 3.5 -- Production Hardening

-   Security review.
-   Load tests.
-   Observability.
-   Backup/restore.
-   Documentation and deployment.

Mỗi release cần migration riêng, test riêng và rollback/forward-fix
strategy.

## 21. Đầu ra bắt buộc

-   Architecture diagrams (as-is, target, release architecture).
-   Domain model và ERD.
-   Tenant isolation/security design.
-   API contracts/OpenAPI.
-   MQTT/telemetry mapping.
-   Permission matrix.
-   Alias resolution specification.
-   Dashboard state/action specification.
-   Rule Engine schema.
-   Migration plan.
-   Test strategy và test reports.
-   Deployment/operations handbook.
-   Backup/restore procedure.
-   Release roadmap và known limitations.

## 22. Cách bắt đầu

Bắt đầu bằng audit repository và trả về: 1. Những gì đã có thật trong
code. 2. Những gì còn thiếu so với Mức 3. 3. Những phần cần refactor. 4.
Các rủi ro lớn nhất. 5. Kế hoạch release theo dependency. 6. Danh sách
file/bảng/API dự kiến thay đổi.

Sau khi báo cáo audit, triển khai **Release 3.0** trước nếu không có rủi
ro phá dữ liệu. Không triển khai toàn bộ Mức 3 trong một lần.

Nếu cần thay đổi firmware, MQTT contract, authentication, database
ownership hoặc deployment production, phải giải thích tác động và xin
xác nhận trước khi thực hiện.

Không được: - Xóa module nghiệp vụ hiện có. - Tạo dữ liệu giả để báo cáo
hoàn thành. - Bỏ qua authorization ở backend. - Dùng `eval` hoặc
arbitrary user code. - Đưa secrets vào frontend. - Khẳng định đã hoàn
thành nếu chưa chạy test. - Tạo microservices hoặc thêm hạ tầng phức tạp
khi chưa có lý do đo lường được.
