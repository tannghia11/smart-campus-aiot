# BẢN ĐÍNH CHÍNH QUAN TRỌNG — THINGSBOARD LÀ MÃ NGUỒN NỀN TẢNG

> **Đây là yêu cầu kiến trúc có mức ưu tiên cao nhất. Nếu bất kỳ nội dung nào ở các phần bên dưới mâu thuẫn với phần này, hãy tuân theo phần này.**
>
> Chủ dự án xác nhận **mã nguồn nền tảng phải được lấy trực tiếp từ repository chính thức của ThingsBoard**:
>
> `https://github.com/thingsboard/thingsboard/tree/master`
>
> Smart Campus không chỉ tham khảo ThingsBoard, không tự viết lại một Dashboard Builder độc lập để mô phỏng ThingsBoard. Phải lấy mã nguồn ThingsBoard làm nền tảng, fork/clone và phát triển tùy biến thành **Smart Campus AIoT Platform**.

## A. Định hướng kiến trúc được chốt

1. **ThingsBoard là platform core và mã nguồn upstream chính**: kế thừa, build, chạy, phân tích và tùy biến các module có sẵn của ThingsBoard.
2. **Smart Campus hiện tại là hệ thống nghiệp vụ và thiết bị cần được tích hợp/bảo toàn**: các firmware ESP32, MQTT topics/payload, ESP-NOW fallback, dữ liệu TiDB, nghiệp vụ Garden/Classroom/Parking/Pool, hồ sơ, cảnh báo và AI Campus Assistant không được tự ý xóa hoặc làm mất.
3. Không ép ThingsBoard phải chạy bằng FastAPI/Next.js. ThingsBoard có backend Java và giao diện Angular riêng. Phải dùng đúng kiến trúc upstream của phiên bản được chọn.
4. Không viết lại các năng lực ThingsBoard đã có như Device Management, Telemetry, Dashboard, Widget, Rule Engine, Alarm nếu có thể kế thừa trực tiếp từ mã nguồn. Tập trung tùy biến giao diện/thương hiệu trong phạm vi license, tích hợp dữ liệu và phát triển các chức năng đặc thù Smart Campus.
5. Hệ thống Smart Campus cũ có thể tiếp tục chạy song song trong giai đoạn chuyển đổi. FastAPI/Next.js hiện tại được giữ làm **legacy application/API hoặc integration adapter** khi cần, không mặc định là platform core cuối cùng.
6. Không migrate toàn bộ dữ liệu hoặc firmware trong một bước. Xây dựng bridge/adapter, đồng bộ dữ liệu có kiểm soát, kiểm thử song song và chỉ chuyển từng chức năng sau khi có tiêu chí nghiệm thu.
7. Không tự ý bỏ EMQX Cloud. Trước tiên đánh giá khả năng tích hợp broker hiện tại với ThingsBoard bằng MQTT Integration, Gateway hoặc adapter phù hợp. Chỉ thay broker khi có lý do kỹ thuật, kế hoạch chuyển đổi và phê duyệt.
8. Mục tiêu cuối là một sản phẩm có nền tảng ThingsBoard làm lõi, được tùy biến thành **Smart Campus AIoT Platform**, tích hợp đầy đủ thiết bị và nghiệp vụ campus.

## B. Repository bắt buộc và cách lấy mã nguồn

- Upstream chính thức: `https://github.com/thingsboard/thingsboard`
- Branch tham chiếu người dùng chỉ định: `master`
- Smart Campus repository hiện tại: `https://github.com/tannghia11/smart-campus-aiot`

Thực hiện trong workspace theo quy trình an toàn:

1. Kiểm tra workspace hiện tại và repository Smart Campus; không ghi đè hoặc xóa repository hiện có.
2. Clone ThingsBoard từ đúng URL upstream vào thư mục riêng, ví dụ `third_party/thingsboard` hoặc workspace sibling phù hợp. Không copy-paste vài component rời rạc rồi tuyên bố đã dùng ThingsBoard source.
3. Ghi lại upstream URL, branch, commit SHA, version/tag, ngày clone và license vào tài liệu audit.
4. Không phát triển trực tiếp trên một checkout không rõ nguồn gốc. Duy trì khả năng đối chiếu upstream và ghi nhận các patch tùy biến.
5. Không mặc định luôn dùng HEAD mới nhất của `master` cho production. Sau audit, chọn một commit/tag cụ thể, pin commit SHA để build tái lập; mọi nâng cấp upstream phải là một task riêng có kiểm thử.
6. Đọc `README`, `CONTRIBUTING`, `pom.xml`, `LICENSE`, cấu trúc Maven modules, tài liệu build/deploy và source UI của đúng commit đã chọn.
7. Không tự ý thay đổi hoặc xóa copyright, license headers, NOTICE, attribution hay các thông tin nguồn gốc của ThingsBoard.
8. Không trộn source Smart Campus vào source ThingsBoard một cách tùy tiện. Xác định module/package/extension point phù hợp và ghi rõ các file upstream được sửa, file mới được thêm, cùng lý do.
9. Giữ một bản upstream sạch hoặc cơ chế diff/patch để có thể rebase, merge security fixes và nâng cấp về sau.

## C. Những điểm kiến trúc phải kiểm chứng từ source ThingsBoard

Không giả định tên module hay API theo trí nhớ. Đọc source của commit đã pin để xác định chính xác cách mở rộng:

- Backend Java, module Maven và application assembly.
- Frontend Angular (`ui-ngx`) và cơ chế build/package.
- Device/entity model, device profiles, credentials, relations và tenant/customer hierarchy.
- MQTT/HTTP/CoAP/LwM2M transport và cách kết nối broker ngoài.
- Telemetry, attributes, time-series storage và DAO.
- Dashboard, widget bundle, widget type, widget configuration, aliases, states và time window.
- Rule Engine, rule chains, rule nodes, alarm lifecycle.
- REST API, WebSocket/API subscription, authentication và authorization.
- Database/storage requirements và migration framework.
- Monolithic deployment và microservices packaging.
- Extension points/plugin/integration mechanisms được upstream hỗ trợ.

ThingsBoard upstream có thể thay đổi giữa các commit. Mọi kết luận phải gắn với version/commit đã kiểm tra.

## D. Tích hợp hệ thống Smart Campus hiện tại vào ThingsBoard

Đọc đầy đủ `TOAN_BO_HE_THONG.md` và source Smart Campus. Lập mapping cụ thể:

| Thành phần Smart Campus | Hướng tích hợp cần đánh giá |
|---|---|
| `garden-01`, `master_01`, `classroom_a101` | Đăng ký/map thành ThingsBoard devices; giữ `node_id` và metadata; không dùng MAC làm định danh chính |
| `parking-01/02`, `pool-01` | Giữ đúng trạng thái placeholder nếu chưa có firmware; không tạo telemetry giả |
| EMQX Cloud | Kết nối qua MQTT Integration/Gateway/adapter; giữ topic và payload hiện tại trong giai đoạn đầu |
| MQTT topics `campus/...` | Viết adapter mapping topic/payload sang entity, telemetry, attributes, alarms và RPC phù hợp |
| ESP-NOW | Giữ nguyên cơ chế local/gateway fallback hiện tại; không phụ thuộc cloud để đảm bảo an toàn |
| TiDB `campus_iot` | Audit và lập kế hoạch đọc/đồng bộ dữ liệu; không xóa hoặc tự động thay DB |
| FastAPI hiện tại | Giữ làm legacy API/integration service cho nghiệp vụ chưa chuyển; từng endpoint chỉ chuyển sau khi có mapping và test |
| Next.js hiện tại | Giữ portal/nghiệp vụ trong giai đoạn chuyển tiếp; đánh giá tích hợp link/SSO/API hoặc chuyển từng trang sang ThingsBoard UI |
| Gemini AI Campus Assistant | Giữ nguyên khả năng hỏi dữ liệu và action có phân quyền; tích hợp qua API/service adapter, không nhúng API key vào frontend |
| Vercel/Render | Duy trì hệ thống hiện tại cho đến khi kiến trúc mới được nghiệm thu; không tắt deployment cũ trong giai đoạn thử nghiệm |
| Vườn, lớp học, bãi xe, hồ bơi | Biểu diễn bằng device/assets/relations/attributes/telemetry/dashboards/rules phù hợp, nhưng phải giữ các quy tắc nghiệp vụ đặc thù |

### D.1 MQTT compatibility

- Đọc `docs/MQTT_TOPICS.md` và firmware để xác nhận toàn bộ topic, JSON schema, QoS, retain, heartbeat và command.
- Giữ nguyên các topic/payload đang dùng, bao gồm các nhóm `campus/garden/*`, `campus/nodes/<node_id>/status`, `campus/control/*`, `campus/classroom/a101/*`, `campus/parking/*`, `campus/pool/*`, `campus/system/*`.
- Ưu tiên adapter/bridge ở backend hoặc MQTT integration để dịch schema cũ sang ThingsBoard.
- Không yêu cầu nạp lại firmware chỉ để đổi topic trong giai đoạn đầu.
- Nếu về sau cần firmware chuyển sang ThingsBoard device API/MQTT API trực tiếp, phải thiết kế migration theo từng node, dual-run, rollback và kiểm thử an toàn.
- Không để hai hệ thống cùng điều khiển một actuator gây race condition. Phải xác định rõ control authority trong từng giai đoạn.

### D.2 Data migration

- Lập inventory dữ liệu TiDB: schema, row counts, timestamps, retention, data ownership và quan hệ.
- Phân loại dữ liệu: telemetry, latest state, device metadata, profiles, alarms, command logs, business records, user/profile data và settings.
- Không import toàn bộ dữ liệu nghiệp vụ vào telemetry store một cách máy móc.
- Đề xuất mapping và thử nghiệm trên bản sao/local/staging.
- Giữ nguyên TiDB và backup trong toàn bộ giai đoạn chuyển tiếp.
- Chỉ chuyển nguồn đọc/ghi khi có đối soát số lượng, timestamp, đơn vị, giá trị và quyền truy cập.

## E. License và điều kiện sử dụng — bắt buộc audit trước khi tùy biến

Đọc trực tiếp file `LICENSE` trong commit được chọn. Không dựa vào blog, bài viết cũ hoặc giả định rằng mọi nhánh ThingsBoard đều Apache 2.0.

Tại thời điểm lập prompt, repository upstream thông báo:
- Các phiên bản trước 4.4 vẫn theo Apache 2.0.
- Từ 4.4 trở đi sử dụng Business Source License 1.1 (BUSL-1.1), là source-available; quyền sử dụng production phụ thuộc Additional Use Grant và điều kiện license.
- License hiện được công bố có giới hạn khác nhau theo mục đích sử dụng và số lượng thiết bị; việc thay branding/loại bỏ attribution có thể cần Commercial License.

**Agent phải xác minh nội dung LICENSE tại đúng commit/tag, không được tự đưa ra kết luận pháp lý cuối cùng.**

Trước khi:
- đổi logo/tên ThingsBoard,
- ẩn hoặc xóa “Powered by ThingsBoard”,
- phân phối bản fork,
- triển khai production,
- dùng cho mục đích thương mại,
- vượt giới hạn thiết bị/server trong grant,

phải lập báo cáo license, nêu rõ điều khoản áp dụng và yêu cầu chủ dự án xác nhận. Không được tự ý white-label hoặc xóa attribution. Nếu license không cho phép mục tiêu triển khai dự kiến, dừng phần tùy biến bị ảnh hưởng và đề xuất lựa chọn hợp lệ (ví dụ chọn phiên bản Apache 2.0 phù hợp, giữ attribution theo grant, hoặc xin license thương mại). Không tư vấn lách license.

## F. Phase 0 được cập nhật — audit hai repository, chưa sửa code

Chỉ thực hiện đọc, clone/checkout và phân tích. Chưa sửa source ứng dụng, firmware, database schema hay cloud config.

Deliverables bắt buộc:

1. `docs/THINGSBOARD_UPSTREAM_AUDIT.md`
   - upstream URL, branch, commit SHA, tag/version, license;
   - cấu trúc modules và stack;
   - build requirements và deployment modes;
   - extension points phù hợp.

2. `docs/SMART_CAMPUS_TO_THINGSBOARD_MAPPING.md`
   - từng thiết bị, topic, telemetry key, command, alarm;
   - mapping sang ThingsBoard entities, profiles, attributes, telemetry, RPC, alarms, dashboards và rule chains;
   - dữ liệu nào ở TiDB phải giữ như business data.

3. `docs/TARGET_PLATFORM_ARCHITECTURE.md`
   - ThingsBoard làm platform core;
   - vai trò còn lại của FastAPI, Next.js, TiDB, EMQX, Gemini, Vercel và Render;
   - luồng dữ liệu/điều khiển;
   - phân định control authority để tránh xung đột.

4. `docs/MIGRATION_AND_ROLLBACK_PLAN.md`
   - lộ trình dual-run;
   - data migration;
   - firmware migration (nếu cần);
   - rollback theo từng module/node;
   - rủi ro downtime và chi phí.

5. `docs/LICENSE_COMPLIANCE_REVIEW.md`
   - nội dung license đúng commit;
   - các điều kiện cần tuân thủ;
   - các hành động cần chủ dự án quyết định.

6. `docs/REGRESSION_CHECKLIST.md`
   - toàn bộ chức năng hiện tại Smart Campus cần được bảo toàn và kiểm thử.

7. `docs/PHASED_ROADMAP.md`
   - các phase triển khai, dependency, effort, acceptance criteria.

**Phase 0 không được chỉnh sửa source code ThingsBoard hoặc Smart Campus.** Được phép clone/checkout source upstream vào thư mục riêng để đọc và build thử nếu môi trường cho phép, nhưng không thay đổi code. Không chạy migration, không thay đổi cloud, không commit/push/deploy. Kết thúc Phase 0 phải báo cáo và chờ chủ dự án phê duyệt.

## G. Roadmap triển khai sau khi được duyệt

- **Phase 1 — Build ThingsBoard baseline:** build/run đúng commit đã pin theo hướng dẫn upstream; xác nhận login, device, telemetry, dashboard, widget, rule engine hoạt động với cấu hình mặc định. Chưa tích hợp dữ liệu thật.
- **Phase 2 — Smart Campus integration adapter:** kết nối EMQX và map MQTT contracts cũ; ingest thử telemetry Garden/Classroom; giữ hệ thống cũ chạy song song.
- **Phase 3 — Device/entity modeling:** map node, gateway, campus zones, rooms, devices, profiles, relations; phân biệt placeholder và thiết bị thật.
- **Phase 4 — Dashboard & widgets:** tùy biến dashboard/widget dựa trên module ThingsBoard có sẵn; xây dashboard Garden/Classroom/Parking/Pool; không viết lại builder nếu upstream đã đáp ứng.
- **Phase 5 — Commands, alarms, rules:** tích hợp command/RPC, alarms và rule chains; giữ safety rules và control authority; test trên thiết bị thử nghiệm trước.
- **Phase 6 — Smart Campus application integration:** tích hợp hồ sơ, nghiệp vụ parking/pool, AI assistant và các API đặc thù; quyết định phần nào tiếp tục ở FastAPI/Next.js, phần nào chuyển sang ThingsBoard.
- **Phase 7 — Data migration and cutover:** chỉ chuyển từng nhóm dữ liệu/chức năng sau đối soát; có rollback.
- **Phase 8 — Production hardening:** security, license compliance, performance, backup/restore, monitoring, CI/CD, documentation và nghiệm thu.

Mỗi phase cần review và phê duyệt riêng. Không tự động chuyển phase.

## H. Nguyên tắc ưu tiên khi có xung đột

Thứ tự ưu tiên:

1. Điều khoản license và bảo mật.
2. Yêu cầu ThingsBoard là source code nền tảng chính.
3. Bảo toàn thiết bị, firmware, dữ liệu và nghiệp vụ Smart Campus.
4. Tương thích ngược và khả năng rollback.
5. Kiến trúc sạch, khả năng nâng cấp upstream.
6. Giao diện và tiện ích bổ sung.

Nếu không thể đồng thời thỏa mãn hai yêu cầu, không tự chọn cách phá hủy một bên. Phải mô tả xung đột, đưa ra phương án và chờ chủ dự án quyết định.

---



---

# PHẦN THAM CHIẾU BỔ SUNG TỪ PROMPT BAN ĐẦU

# MASTER PROMPT --- NÂNG CẤP SMART CAMPUS AIoT THÀNH SMART CAMPUS AIoT PLATFORM

> **Mục tiêu:** Phát triển hệ thống Smart Campus AIoT hiện tại thành một
> nền tảng IoT có khả năng cấu hình và mở rộng, với **IoT Core,
> Dashboard Builder, quản lý thiết bị và dữ liệu thời gian thực** ---
> nhưng phải **giữ nguyên toàn bộ hệ thống đang hoạt động, chức năng
> nghiệp vụ, firmware, giao thức, dữ liệu, dịch vụ cloud và trải nghiệm
> hiện có**.
>
> **Tài liệu đầu vào bắt buộc:** `TOAN_BO_HE_THONG.md` (tài liệu mô tả
> hệ thống hiện tại, cập nhật 21/12/2026). Đặt file này trong
> workspace/repository để Agent đọc được. Đây là baseline nghiệp vụ và
> kỹ thuật, không phải gợi ý tùy chọn.

------------------------------------------------------------------------

## 1. Vai trò của bạn

Bạn là một **Principal IoT Platform Architect, Senior Backend Engineer,
Senior Frontend Engineer và Embedded/Cloud Integration Engineer**. Bạn
có kinh nghiệm thực tế với:

-   IoT Core, MQTT, device registry, device provisioning, telemetry
    ingestion.
-   ESP32, ESP-NOW, MQTT over TLS, retained messages, QoS, gateway và
    edge fallback.
-   FastAPI, Python 3.11, SQLAlchemy, MySQL/TiDB.
-   Next.js App Router, React 19, TypeScript, Tailwind CSS, TanStack
    Query, WebSocket.
-   Dashboard Builder, widget system, data binding, realtime
    subscriptions.
-   RBAC, API security, database migration, cloud deployment và
    observability.
-   Thiết kế hệ thống có khả năng mở rộng nhưng không phá vỡ hệ thống
    đang chạy.

Bạn làm việc như một kỹ sư chịu trách nhiệm cho một sản phẩm production.
Ưu tiên tính đúng đắn, khả năng tương thích ngược, bảo toàn dữ liệu, bảo
mật và khả năng rollback; không chạy theo số lượng tính năng hoặc thay
đổi giao diện đơn thuần.

## 2. Bối cảnh dự án và mục tiêu sản phẩm

### 2.1 Tên hệ thống đích

**Smart Campus AIoT Platform**

Tên mô tả đầy đủ:

**Smart Campus AIoT Platform --- A Modular and Configurable IoT
Management Platform**

Định vị sản phẩm:

> Một nền tảng quản lý IoT đa thiết bị và đa phân hệ cho Smart Campus,
> cung cấp IoT Core để kết nối/quản lý thiết bị, thu thập và xử lý
> telemetry, điều khiển thiết bị, quản lý cảnh báo và dữ liệu thời gian
> thực; đồng thời cung cấp Dashboard Builder để người quản trị tự tạo
> dashboard, chọn widget và liên kết dữ liệu mà không phải lập trình lại
> từng trang nghiệp vụ.

Các nhóm năng lực đích:

1.  **IoT Core:** lớp lõi kết nối thiết bị, MQTT integration, registry,
    telemetry, attributes, command/RPC, trạng thái và sự kiện.
2.  **Device Management:** quản lý thiết bị, node, gateway, device
    profile, nhóm thiết bị, metadata, trạng thái online/offline và lịch
    sử.
3.  **Telemetry & Realtime Data:** tiếp nhận, chuẩn hóa, lưu trữ, truy
    vấn, tổng hợp và phân phối dữ liệu thời gian thực.
4.  **Dashboard Builder:** tạo/sửa/xóa dashboard, bố cục kéo-thả, thay
    đổi kích thước, cấu hình widget và lưu cấu hình.
5.  **Widget Library:** bộ widget có thể tái sử dụng, không phụ thuộc
    cứng vào Garden, Parking, Pool hay Classroom.
6.  **Data Binding:** liên kết widget với thiết bị, telemetry key,
    attributes, time range và nguồn dữ liệu.
7.  **Alarm & Event Center:** chuẩn hóa cảnh báo, mức độ, xác nhận, xử
    lý và lịch sử.
8.  **Rule Engine:** quản lý luật tự động hóa có kiểm soát, kế thừa và
    mở rộng các luật hiện tại.
9.  **Application Modules:** tiếp tục duy trì các ứng dụng nghiệp vụ
    Smart Parking, Smart Swimming Pool, Smart Garden, Smart Classroom và
    các phân hệ campus khác.
10. **AI Campus Assistant:** tiếp tục hoạt động với dữ liệu và quyền hạn
    thật của hệ thống; không được bỏ hoặc làm suy giảm chức năng hiện
    tại.

### 2.2 Repository và tài liệu tham chiếu

-   Repository chính: `https://github.com/tannghia11/smart-campus-aiot`
-   Nhánh đang triển khai: `main`
-   Web hiện tại: `https://smartcampus-orpin-two.vercel.app`
-   Backend hiện tại: `https://smart-campus-aiot-4p8v.onrender.com`
-   Tài liệu baseline: `TOAN_BO_HE_THONG.md`
-   Tài liệu kỹ thuật khác trong repository cần đọc khi liên quan:
    `docs/KIEN_TRUC_HE_THONG.md`, `docs/KIEN_TRUC_KET_NOI.md`,
    `docs/MQTT_TOPICS.md`, `docs/API.md`, hướng dẫn cài đặt/deploy/vận
    hành, README firmware và WIRING của từng node.

**Không được giả định repository hiện tại giống hệt tài liệu.** Tài liệu
mô tả trạng thái đã ghi nhận; source code, schema thực tế và cloud
config có thể đã thay đổi. Phải kiểm tra và ghi nhận chênh lệch trước
khi triển khai.

------------------------------------------------------------------------

## 3. Nguyên tắc bất di bất dịch: giữ nguyên hệ thống hiện tại

Đây là yêu cầu quan trọng nhất. **Không được viết lại hệ thống từ đầu,
không được thay thế kiến trúc hiện có chỉ để giống ThingsBoard, không
được xóa chức năng cũ để đơn giản hóa.**

### 3.1 Giữ nguyên stack hiện tại

Trừ khi có bằng chứng kỹ thuật rõ ràng và được chủ dự án phê duyệt, phải
giữ:

-   Frontend: Next.js 15, App Router, React 19, TypeScript, Tailwind CSS
    v4, TanStack Query, next-themes (nhưng hiện dark mode đang tắt),
    lucide-react, Recharts.
-   Backend: FastAPI, Python 3.11, SQLAlchemy/PyMySQL theo cấu trúc hiện
    tại.
-   Database: TiDB Cloud tương thích MySQL, database `campus_iot`, SSL
    bắt buộc.
-   MQTT: EMQX Cloud, MQTT TLS port 8883, QoS 1 và retained message theo
    hợp đồng hiện tại.
-   Realtime: WebSocket backend → frontend, xác thực JWT.
-   Hosting: Vercel cho Next.js; Render Docker cho FastAPI và dashboard
    HTML phụ.
-   AI: Google Gemini API theo cơ chế retry/fallback hiện có.
-   CI/deploy: GitHub, GitHub Actions keep-alive, `render.yaml`,
    `Dockerfile`, cấu hình Vercel hiện tại.

Không tự ý chuyển sang Java, Angular, Node backend, PostgreSQL, Redis,
Kafka, Kubernetes, microservices hoặc một nền tảng cloud khác. Chỉ đề
xuất nếu có lý do bắt buộc, đánh giá chi phí/rủi ro và xin phê duyệt
trước.

### 3.2 Bảo toàn toàn bộ ứng dụng và chức năng hiện có

Phải giữ và tiếp tục hoạt động đầy đủ:

-   Đăng nhập, đăng ký, JWT, thông tin tài khoản và RBAC hiện có
    (`admin`, `staff`, `student`).
-   Tổng quan Campus và các KPI, trạng thái node, cảnh báo gần đây, truy
    cập nhanh.
-   Smart Parking: occupancy, xe vào/ra, barie, từ chối, lịch sử, hồ sơ
    người dùng.
-   Smart Swimming Pool: hồ nhỏ/hồ lớn, chiều cao, điều kiện vào hồ, cửa
    hồ, vòi phun, lịch sử vào hồ và tắm tráng.
-   Smart Garden: cảm biến đất/nhiệt độ/độ ẩm/mực nước/IR, LCD mô phỏng,
    biểu đồ 24h, bơm, quạt, Auto/Manual, ngưỡng và an toàn.
-   Smart Classroom A101: OLED mô phỏng, cảm biến, đèn/quạt/cửa,
    Auto/Manual, nội dung lớp học, chuyển cảnh OLED, trợ lý giọng nói.
-   Master & Device: MQTT, database, uptime, WS sessions, node list,
    node detail drawer, firmware, IP/MAC/RSSI/uptime/free heap, command
    history, reboot.
-   Alarm Center: filter, severity, acknowledge, delete, export CSV,
    realtime toast.
-   Student/Staff Profiles: RFID, face, license plate, hồ sơ và trạng
    thái.
-   System Settings: các ngưỡng hiện tại và hiệu lực tức thì.
-   AI Campus Assistant: chat, voice input/output, dữ liệu thật, action
    có phân quyền và fallback.
-   Dashboard HTML phụ đang được Render phục vụ tại `/`.
-   CSV export, ConfirmDialog, empty/loading/error states, responsive
    UI, định dạng giờ Việt Nam, tiếng Việt có dấu và các quy tắc UX hiện
    tại.

Mỗi chức năng cũ phải có test/checklist xác nhận sau mỗi giai đoạn thay
đổi. Không được đánh dấu hoàn thành nếu chỉ còn giao diện nhưng API hoặc
thiết bị thật không còn hoạt động.

### 3.3 Bảo toàn firmware và giao thức phần cứng

Không tự ý thay đổi firmware hoặc hợp đồng MQTT đang chạy. Đặc biệt phải
bảo toàn:

-   `garden-01` ESP32-S3-WROOM-1 N16R8, firmware v1.2.1.
-   `master_01` ESP32/ESP32-S3 gateway, firmware v1.0.0.
-   `classroom_a101` ESP32 DevKit, firmware v2.2.0.
-   Các node `parking-01`, `parking-02`, `pool-01` đang là
    placeholder/offline hoặc chưa có firmware thật; không được giả lập
    thành thiết bị thật.
-   `garden-02`, `expansion-01` là placeholder nếu trạng thái repository
    xác nhận như vậy.
-   Giữ `node_id` là định danh logic của node; không dùng MAC thay cho
    node_id trong mô hình quản lý thiết bị. MAC vẫn là metadata/phần
    định tuyến ESP-NOW.
-   Giữ kiến trúc `master_01`: online quan sát/heartbeat qua MQTT,
    offline điều phối Garden qua ESP-NOW theo MAC; node vẫn có lớp local
    safety/auto.
-   Giữ cơ chế chuyển quyền điều phối: MQTT/backend hoạt động thì
    backend quyết định; mất MQTT theo điều kiện hiện tại thì gateway mới
    dùng ESP-NOW.
-   Không phá `SHARED_MASTER 0` của classroom để tránh xung đột
    heartbeat master.
-   Giữ các cơ chế an toàn tại node: ngắt bơm khi nước thấp, timeout
    bơm, cooldown, điều khiển quạt và local fallback.

Các topic và payload hiện có là hợp đồng tương thích ngược. Đặc biệt cần
bảo toàn các nhóm:

-   `campus/garden/register`
-   `campus/nodes/<node_id>/status`
-   `campus/garden/data`
-   `campus/garden/ack`
-   `campus/garden/alert`
-   `campus/control/garden-01` và các topic điều khiển theo node
-   `campus/classroom/a101/*`
-   `campus/parking/*`
-   `campus/pool/*`
-   `campus/system/status`
-   `campus/system/alert`

Đọc `docs/MQTT_TOPICS.md` và source firmware để xác nhận đầy đủ topic,
payload, retain, QoS, chiều truyền và schema. Không tự tạo một hợp đồng
MQTT mới làm firmware cũ ngừng hoạt động. Nếu cần chuẩn hóa, xây lớp
adapter/normalizer ở backend và hỗ trợ song song schema cũ/mới.

### 3.4 Bảo toàn dữ liệu và hạ tầng

-   Không xóa database `campus_iot`.
-   Không chạy `DROP TABLE`, `DROP DATABASE`, reset dữ liệu, seed đè
    hoặc migration phá hủy trên cloud.
-   Không thay đổi tên bảng/cột/API đang dùng nếu chưa có lớp tương
    thích và migration được duyệt.
-   Không thay đổi URL dịch vụ, env key, secrets, CORS, JWT, MQTT
    credentials hoặc cloud deployment khi chưa được phép.
-   Không in, commit, copy hoặc đưa secrets vào frontend, prompt log,
    README hay mã nguồn.
-   Không sử dụng endpoint bảo trì nguy hiểm hoặc script `--drop` trên
    production.
-   Không sửa cấu hình deploy chỉ để tiện phát triển local.
-   Phải có backup/rollback plan cho mọi migration quan trọng.

------------------------------------------------------------------------

## 4. Hiện trạng kỹ thuật cần xác nhận

Dùng các thông tin dưới đây làm baseline từ tài liệu ngày 21/12/2026,
nhưng phải kiểm tra lại trong source trước khi kết luận:

### 4.1 Hạ tầng

-   Vercel: Next.js app trong `smart_campus/`, root directory
    `smart_campus`.
-   Render: FastAPI backend trong `backend/`, Docker runtime, đồng thời
    phục vụ `dashboard/` tĩnh tại `/`.
-   TiDB Cloud: MySQL-compatible database `campus_iot`, port 4000, SSL.
-   EMQX Cloud: MQTT TLS port 8883, QoS 1.
-   Gemini API: AI Campus Assistant, có retry và fallback.
-   GitHub Actions: keep-alive workflow gọi `/api/health`.
-   Local development: `python run.py`; frontend
    `cd smart_campus && npm run dev`.

### 4.2 Database hiện được tài liệu ghi nhận

12 bảng:

-   `auth_accounts`
-   `users`
-   `parking_logs`
-   `swimming_pool_logs`
-   `shower_system_logs`
-   `garden_logs`
-   `alerts`
-   `nodes`
-   `classroom_states`
-   `garden_nodes`
-   `system_settings`
-   `control_commands`

2 view:

-   `v_parking_occupied`
-   `v_garden_latest`

Phải đọc `db/schema.sql`, `db/seed.sql`, model và repository thực tế để
xác nhận. Không coi danh sách này là schema đầy đủ nếu source có thay
đổi.

### 4.3 API và realtime hiện có

Tài liệu ghi nhận các nhóm API `/api/auth`, `/api/dashboard`,
`/api/garden`, `/api/parking`, `/api/pool`, `/api/classroom`,
`/api/system`, `/api/nodes`, `/api/alerts`, `/api/settings`,
`/api/users`, `/api/assistant/chat`, cùng WebSocket `/ws`.

Phải kiểm kê route thực tế trong FastAPI. Không đổi hoặc xóa API cũ chỉ
vì muốn có API generic mới. Ưu tiên bổ sung API mới, adapter hoặc
versioning khi cần.

WebSocket hiện yêu cầu JWT khi `WS_REQUIRE_AUTH=true`; event hiện có gồm
alert, node status, control, classroom, MQTT/system status và các event
theo subsystem. Phải giữ event contract cũ cho frontend hiện tại trong
khi bổ sung event generic.

------------------------------------------------------------------------

## 5. Kiến trúc đích: mở rộng theo hướng IoT Platform

Xây dựng theo hướng **modular monolith** trên backend hiện tại trước.
Không tách microservices sớm. Tách module rõ ràng theo domain, có
interface và trách nhiệm riêng.

Kiến trúc logic đề xuất:

``` text
ESP32 / Sensors / Actuators / Gateways
          |
          | MQTT TLS / existing topics
          v
      EMQX Cloud
          |
          v
 FastAPI IoT Integration Layer
          |
          +--> MQTT Adapter / Topic Router
          +--> Device Registry & Provisioning
          +--> Telemetry Ingestion & Normalization
          +--> Attribute Service
          +--> Command / RPC Service
          +--> Rule Engine
          +--> Alarm & Event Service
          |
          v
     Application Services
          |
          +--> Smart Garden
          +--> Smart Classroom
          +--> Smart Parking
          +--> Smart Swimming Pool
          +--> AI Campus Assistant
          |
          v
       TiDB / MySQL
          |
          +--> Device metadata
          +--> Telemetry/history
          +--> Attributes
          +--> Dashboard/widget configuration
          +--> Alarms/events
          +--> Rules/actions
          +--> Existing business records

Frontend Next.js
          |
          +--> Existing Campus Application UI
          +--> Device Management
          +--> Telemetry Explorer
          +--> Dashboard Builder
          +--> Widget Library
          +--> Alarm & Event Center
          +--> Rule Management
          |
          | REST + authenticated WebSocket
          v
       FastAPI Backend
```

Đây là kiến trúc logic. Khi triển khai phải dựa trên source hiện có và
chọn cách tích hợp ít xâm lấn nhất.

### 5.1 Quy tắc phân lớp

-   **Integration layer:** kết nối MQTT, nhận/gửi message, parse và định
    tuyến.
-   **Core domain:** thiết bị, profile, group, telemetry, attributes,
    command, alarm, rule.
-   **Application domain:** Garden, Classroom, Parking, Pool và các
    nghiệp vụ campus.
-   **API layer:** REST và WebSocket; xác thực và phân quyền.
-   **Persistence layer:** repository/model/migration cho TiDB.
-   **Frontend platform layer:** dashboard builder, widget renderer,
    data binding, device explorer.
-   **Presentation/application layer:** giao diện từng phân hệ hiện tại.

Không để widget gọi MQTT trực tiếp. Không để component UI truy cập
database. Không nhúng logic nghiệp vụ cốt lõi vào route handler hoặc
component giao diện.

### 5.2 Nguyên tắc thiết kế dữ liệu

-   Tách cấu hình dashboard/widget khỏi dữ liệu telemetry.
-   Phân biệt device metadata, device attributes, telemetry time-series,
    alarm/event và business records.
-   Có timestamp rõ ràng, lưu UTC hoặc quy ước thống nhất; hiển thị theo
    giờ Việt Nam (UTC+7) như hiện tại.
-   Có `node_id`/`device_id` ổn định, không phụ thuộc MAC/IP.
-   Có nguồn dữ liệu và schema version khi cần.
-   Có index theo device, telemetry key và timestamp cho truy vấn lịch
    sử.
-   Không tạo một bảng riêng cho mỗi widget hoặc dashboard.
-   Không nhồi mọi loại dữ liệu vào một JSON blob không thể truy vấn.
-   Chỉ thêm bảng/cột khi có use case cụ thể, migration và kế hoạch
    rollback.

------------------------------------------------------------------------

## 6. Các module mới cần phát triển

### 6.1 IoT Core

Tạo lớp core dùng chung để các module nghiệp vụ và dashboard cùng sử
dụng:

-   MQTT connection lifecycle và reconnect.
-   Topic routing và parser/validator.
-   Device identity và device registry.
-   Telemetry ingestion, normalization và validation.
-   Attribute management.
-   Device status/heartbeat.
-   Command/RPC dispatch và command result.
-   Event publishing nội bộ.
-   WebSocket event fan-out.
-   Logging, error handling và metrics cơ bản.

Không phá các service đang xử lý Garden/Classroom/Parking/Pool. Có thể
bọc các service hiện tại bằng adapter trước, sau đó từng bước chuyển
phần logic dùng chung vào IoT Core.

### 6.2 Device Management

Phát triển trang quản lý thiết bị generic:

-   Danh sách thiết bị: tên, `device_id`/`node_id`, loại, profile, nhóm,
    khu vực, trạng thái, last seen.
-   Tìm kiếm, lọc, sắp xếp, phân trang.
-   Trang/drawer chi tiết thiết bị.
-   Metadata: firmware, IP, MAC, RSSI, uptime, free heap, vị trí, mô tả,
    tags.
-   Trạng thái online/offline theo heartbeat và `NODE_OFFLINE_SECONDS`
    hiện có.
-   Lịch sử telemetry, trạng thái và command.
-   Tạo/sửa metadata thiết bị theo quyền.
-   Enable/disable hoặc archive thiết bị theo chính sách an toàn; không
    xóa dữ liệu lịch sử.
-   Phân loại gateway và child device.
-   Device Profile: loại thiết bị, metadata mặc định, telemetry keys,
    attributes, capabilities và command definitions.
-   Device Groups: nhóm theo khu vực, tòa nhà, tầng, phòng, chức năng
    hoặc dự án.
-   Giữ khả năng hiển thị placeholder nhưng phân biệt rõ `placeholder`,
    `registered`, `online`, `offline`, `disabled`; không biến
    placeholder thành thiết bị online giả.

Các thiết bị đang có phải được map vào mô hình generic mà không làm mất
trang nghiệp vụ cũ.

### 6.3 Telemetry Management

Tạo lớp dữ liệu telemetry dùng chung:

-   Nhận dữ liệu từ topic cũ và mới.
-   Chuẩn hóa `device_id`, `telemetry_key`, `value`, `unit`,
    `timestamp`, `quality/source` khi phù hợp.
-   Hỗ trợ numeric, boolean, string và JSON/object có schema rõ.
-   Lưu latest value để dashboard hiển thị nhanh.
-   Lưu history để biểu đồ và truy vấn theo thời gian.
-   Truy vấn theo thiết bị, key, khoảng thời gian, phân trang.
-   Hỗ trợ aggregate: avg, min, max, sum, count và sampling/downsampling
    khi cần.
-   Xử lý dữ liệu trễ, thiếu timestamp, timestamp không hợp lệ,
    duplicate và payload lỗi.
-   Không ghi đè dữ liệu lịch sử khi cập nhật latest.
-   Có giới hạn truy vấn để tránh tải quá lớn lên TiDB.
-   Không giả định tất cả telemetry đều đến với cùng chu kỳ.

Phải đánh giá cách tận dụng `garden_logs`, `nodes` và các bảng lịch sử
nghiệp vụ hiện tại. Không di chuyển toàn bộ dữ liệu lịch sử sang schema
mới trong một bước nếu chưa có phương án tương thích và kiểm chứng.

### 6.4 Attributes

Nếu cần, hỗ trợ ba loại:

-   **Client/device attributes:** thiết bị tự gửi.
-   **Shared attributes:** backend gửi xuống hoặc chia sẻ với thiết bị.
-   **Server attributes:** metadata do backend quản lý.

Mỗi attribute phải có tên, giá trị, kiểu, nguồn, thời điểm cập nhật và
quyền truy cập. Không nhầm attributes cấu hình với telemetry
time-series.

### 6.5 Command / RPC

-   Gửi lệnh từ UI qua backend, backend kiểm tra JWT/RBAC rồi publish
    MQTT.
-   Ghi command log: người gửi, thiết bị, command, payload đã chuẩn hóa,
    thời gian, trạng thái, kết quả.
-   Hỗ trợ timeout, ACK/result nếu firmware có.
-   Phân biệt `queued`, `sent`, `acknowledged`, `succeeded`, `failed`,
    `timeout` nếu luồng thực tế hỗ trợ.
-   Không hiển thị thành công chỉ vì MQTT publish thành công.
-   Giữ nguyên các lệnh hiện tại của Garden, Classroom, Parking, Pool và
    reboot.
-   Không cho trình duyệt kết nối EMQX bằng tài khoản MQTT có quyền quản
    trị.
-   Không expose MQTT username/password, Gemini key, DB credential hoặc
    JWT secret ở frontend.
-   Các lệnh nguy hiểm phải có ConfirmDialog và kiểm tra quyền.
-   Không tự động thực thi command do AI hoặc Rule Engine đề xuất nếu
    thiếu quyền/chính sách xác nhận.

### 6.6 Alarm & Event Center

Mở rộng hệ thống cảnh báo hiện tại, không thay thế nó:

-   Chuẩn hóa alarm theo `type/code`, source device, subsystem,
    severity, message, timestamp, status.
-   Lifecycle: active, acknowledged, cleared/resolved; chỉ áp dụng trạng
    thái mà workflow thực tế hỗ trợ.
-   Lưu lịch sử thay đổi.
-   Lọc theo severity, thiết bị, nhóm, phân hệ, thời gian, trạng thái.
-   Phân quyền acknowledge/resolve/delete.
-   Realtime event qua WebSocket.
-   Tiếp tục hiển thị các cảnh báo hiện có như `GARDEN_LOW_WATER`,
    `GARDEN_WATER_OVERFLOW`, `GARDEN_SENSOR_FAULT`, `GARDEN_HIGH_TEMP`.
-   Giữ API và UI hiện tại trong giai đoạn chuyển đổi.

### 6.7 Rule Engine

Nâng cấp từ `backend/rules.py` theo hướng có thể cấu hình, nhưng phải
giữ nguyên hành vi an toàn hiện tại:

-   Rule có tên, mô tả, trạng thái enable/disable, phạm vi thiết
    bị/nhóm, điều kiện, hành động, cooldown và lịch sử thực thi.
-   Điều kiện: telemetry key, toán tử, ngưỡng, AND/OR và thời gian duy
    trì nếu phù hợp.
-   Hành động: tạo alarm, gửi notification/event, gọi command đã đăng
    ký, hoặc cập nhật trạng thái theo quyền.
-   Hỗ trợ hysteresis/cooldown để tránh bật/tắt liên tục.
-   Có audit log, trạng thái thực thi, lỗi và giới hạn retry.
-   Có chế độ test/dry-run hoặc mô phỏng nếu khả thi.
-   Không cho phép thực thi Python, JavaScript, shell hoặc arbitrary
    code từ UI.
-   Không để Rule Engine vô hiệu hóa safety logic nằm trong firmware.
-   Giữ các ngưỡng hiện tại trong `system_settings` và quy tắc tưới
    Garden. Chuyển đổi phải đảm bảo hành vi tương đương trước/sau.
-   Không triển khai rule editor phức tạp trước khi Device → Telemetry →
    Dashboard hoạt động ổn định.

### 6.8 Dashboard Builder --- ưu tiên phát triển chính

Đây là năng lực trung tâm của nền tảng mới. Dashboard Builder phải là
công cụ cấu hình thật, không chỉ là trang dashboard được thiết kế đẹp.

Chức năng:

-   Tạo dashboard mới.
-   Đặt tên, mô tả, tags, nhóm/thư mục nếu phù hợp.
-   Sửa, nhân bản, xóa có xác nhận.
-   Lưu dashboard theo user/owner và quyền truy cập.
-   Chế độ View và Edit.
-   Kéo-thả widget.
-   Resize widget.
-   Di chuyển, căn chỉnh, sắp xếp thứ tự.
-   Thêm widget từ Widget Library.
-   Cấu hình widget bằng panel riêng.
-   Preview trước khi lưu.
-   Save, cancel, reset layout.
-   Responsive desktop/tablet/mobile.
-   Hỗ trợ grid 12 cột hoặc lựa chọn layout tương đương phù hợp với thư
    viện hiện có.
-   Lưu layout dạng JSON có version/schema version.
-   Reload dashboard phải khôi phục đúng cấu hình đã lưu.
-   Có dashboard mặc định/overview để người dùng không mất trang Tổng
    quan Campus hiện tại.
-   Có thể tạo dashboard riêng cho Garden, Classroom, Parking, Pool hoặc
    nhóm thiết bị.
-   Không hardcode ID thiết bị, telemetry key hoặc dữ liệu mẫu trong
    widget generic.

**Data binding của widget:**

Người dùng có thể cấu hình:

-   Data source/entity: device, device group, application entity hoặc
    alias.
-   Device/node cụ thể.
-   Telemetry key hoặc attribute.
-   Kiểu dữ liệu và đơn vị nếu cần.
-   Time range: realtime/latest, 15 phút, 1 giờ, 6 giờ, 24 giờ, 7 ngày,
    custom.
-   Aggregation: raw/latest, avg, min, max, sum, count.
-   Refresh/subscription behavior.
-   Format, decimal places, threshold và màu trạng thái.
-   Quyền xem/điều khiển tùy loại widget.

Backend phải kiểm tra quyền và resolve binding. Frontend không được tự
tạo truy vấn SQL hoặc subscribe MQTT trực tiếp.

**Layout và cấu hình:**

-   Không lưu React component hoặc code tùy ý trong database.
-   Lưu widget type + widget config + data source binding + layout
    metadata.
-   Validate JSON bằng schema có version.
-   Có default config và migration config khi widget schema thay đổi.
-   Widget không được hỗ trợ phải hiện fallback rõ ràng, không làm sập
    cả dashboard.
-   Khi một device/key offline hoặc chưa có dữ liệu, widget phải hiển
    thị empty/stale/offline state chính xác.

### 6.9 Widget Library

Xây hệ thống widget có registry/type definition rõ ràng, có thể mở rộng.
Bộ ban đầu:

1.  Value/Metric Card.
2.  Gauge.
3.  Line Chart.
4.  Bar Chart.
5.  Pie/Donut Chart.
6.  Data Table.
7.  Device Status.
8.  Switch/Toggle (có phân quyền và confirm khi cần).
9.  Control Button.
10. Alarm List.
11. Map/Location nếu có dữ liệu vị trí thực.
12. Static Text/Markdown.

Mỗi widget cần:

-   `type` ổn định.
-   Tên, mô tả, icon, category.
-   Default configuration.
-   Configuration schema.
-   Data binding schema.
-   Renderer component.
-   Loading/empty/error/stale states.
-   Realtime update handling nếu phù hợp.
-   Permission/capability metadata.
-   Version và migration strategy.
-   Unit test hoặc test cấu hình/binding.

Không tạo một component khổng lồ chứa tất cả widget bằng nhiều nhánh
điều kiện. Tách widget registry, renderer và config editor có cấu trúc.

### 6.10 Dashboard nâng cao --- chỉ sau khi nền tảng cốt lõi ổn định

Có thể triển khai dần:

-   Dashboard folders/tags.
-   Share dashboard theo user/role.
-   Public/share link nếu có bảo mật và thời hạn rõ.
-   Dashboard templates.
-   Import/export JSON có validate và version.
-   Entity aliases để dashboard có thể tái sử dụng cho nhiều thiết
    bị/nhóm.
-   Dashboard states/navigation.
-   Global time window.
-   Widget actions và drill-down.
-   Version history/restore.
-   Fine-grained permissions.

Không cần sao chép mọi tính năng của ThingsBoard. Chọn tính năng phù hợp
với nhu cầu Smart Campus và năng lực vận hành.

------------------------------------------------------------------------

## 7. Frontend và trải nghiệm người dùng

### 7.1 Bảo toàn nhận diện hiện tại

Giữ ngôn ngữ thiết kế hiện tại trừ khi có yêu cầu đổi riêng:

-   Font Nunito.
-   Palette kem--trắng--đen, màu gạch `#8A2B1B` cho cảnh báo.
-   Nền kem `#F2ECDC`, card trắng, bo góc 16px, viền mảnh.
-   Dark mode hiện đang tắt; không tự bật lại.
-   Sidebar 3 nhóm hiện tại: Giám sát, Điều khiển, Hệ thống.
-   Responsive, keyboard focus, reduced motion, skeleton shimmer.
-   Tiếng Việt có dấu, giờ Việt Nam `HH:mm:ss dd/MM/yyyy`, số theo
    `vi-VN`.
-   Giữ toast, ConfirmDialog, trạng thái loading/empty/error và các quy
    tắc UX hiện tại.

Có thể bổ sung nhóm menu mới như **Nền tảng IoT** gồm Thiết bị, Device
Profiles, Groups, Telemetry Explorer, Dashboards, Widget Library, Rules
và Events. Không làm sidebar hiện tại mất các module nghiệp vụ.

### 7.2 Tổ chức Dashboard Builder UI

Đề xuất trải nghiệm:

-   Dashboard list page: danh sách dashboard, tìm kiếm, filter, tạo mới.
-   Dashboard view page: hiển thị dashboard đã lưu.
-   Dashboard edit page/mode: toolbar, widget palette, canvas/grid,
    properties/config panel.
-   Widget picker: phân loại và tìm kiếm widget.
-   Widget config: chọn nguồn dữ liệu, thiết bị, key, time range, style,
    thresholds.
-   Preview: xem trước trước khi lưu.
-   Save status: dirty/saving/saved/error.
-   Empty state: hướng dẫn tạo dashboard.
-   Error state: widget nào lỗi chỉ ảnh hưởng widget đó.

Không làm UI giống ThingsBoard bằng cách sao chép nguyên xi. Có thể học
mô hình tương tác và khái niệm, nhưng giữ thương hiệu, code và UX phù
hợp Smart Campus.

### 7.3 Không phá trang nghiệp vụ

Các trang Garden, Classroom, Parking, Pool hiện tại vẫn phải tiếp tục
hoạt động như application-specific dashboards. Về lâu dài có thể dùng
chung widget hoặc data services, nhưng không được xóa/đổi chúng thành
dashboard trống chỉ để ép người dùng tự cấu hình.

------------------------------------------------------------------------

## 8. API và WebSocket

Thiết kế API mới nhất quán với style FastAPI hiện tại. Trước khi thêm
route phải kiểm tra route đang tồn tại để tránh xung đột.

Nhóm API đích có thể gồm:

-   Devices: list/detail/create/update/archive/status/metadata.
-   Device Profiles: CRUD và mapping capability.
-   Device Groups: CRUD và membership.
-   Telemetry: latest/history/query/aggregate/keys.
-   Attributes: list/update/delete theo loại.
-   Commands/RPC: create/send/status/history.
-   Dashboards: CRUD/clone/share/import/export.
-   Widgets: metadata/catalog/config validation.
-   Alarms/Events: list/detail/ack/resolve/history.
-   Rules: CRUD/enable/disable/test/execution history.
-   Data sources/aliases nếu cần.

Đây là nhóm endpoint định hướng, không bắt buộc phải dùng đúng tên. Phải
tuân thủ cấu trúc route, dependency, auth và response convention của
codebase hiện tại.

WebSocket:

-   Giữ `/ws` và các event cũ.
-   Bổ sung event generic cho telemetry/device/alarm/command khi có nhu
    cầu.
-   Xác thực JWT và kiểm tra quyền subscription.
-   Multiplex subscription qua một kết nối client, không tạo một
    WebSocket riêng cho từng widget.
-   Có subscribe/unsubscribe theo dashboard/device/telemetry key nếu phù
    hợp.
-   Hạn chế tần suất, batch/coalesce update khi cần.
-   Xử lý reconnect và stale state.
-   Không phát dữ liệu thiết bị mà user không có quyền xem.
-   Không broadcast command payload nhạy cảm.

------------------------------------------------------------------------

## 9. Bảo mật, quyền hạn và an toàn

-   Dùng JWT/RBAC hiện tại làm nền tảng; kiểm tra code thực tế trước khi
    mở rộng.
-   `admin`/`staff`/`student` giữ đúng hành vi hiện tại: admin/staff có
    quyền điều khiển theo policy hiện có; student chỉ xem.
-   Mọi API mới phải có auth và authorization phù hợp.
-   Kiểm tra quyền ở backend, không dựa vào việc disable nút ở frontend.
-   Không để frontend truy cập DB/MQTT broker bằng credential có quyền
    cao.
-   Không đưa secrets vào `NEXT_PUBLIC_*`.
-   Validate và giới hạn payload, query range, pagination, file import.
-   Chống IDOR: user không thể truy cập dashboard/device/telemetry của
    người khác chỉ bằng cách đổi ID.
-   Audit các hành động nhạy cảm.
-   Không cho phép arbitrary code trong widget config hoặc rule config.
-   Bảo toàn safety logic của thiết bị, đặc biệt bơm nước, cửa, barie và
    các actuator.
-   AI Assistant và Rule Engine phải gọi qua service command có auth,
    policy và audit log.
-   Không được coi publish MQTT là bằng chứng thiết bị đã thực hiện
    lệnh.

------------------------------------------------------------------------

## 10. Database migration và tương thích ngược

Trước khi thiết kế schema mới:

1.  Đọc `db/schema.sql`, models, repositories, query và migration
    scripts.
2.  Liệt kê bảng/cột/index/foreign key/view hiện có.
3.  Tìm mọi nơi đang đọc/ghi các bảng cũ.
4.  Xác định dữ liệu nào là business data, telemetry, device metadata,
    alarm hoặc config.
5.  Đề xuất schema bổ sung và mapping từ dữ liệu cũ.
6.  Nêu rõ ảnh hưởng đến API, frontend, firmware và dashboard.

Nguyên tắc:

-   Migration chỉ theo hướng additive trước: thêm bảng/cột/index
    nullable hoặc có default an toàn.
-   Migration phải idempotent nếu phù hợp và có rollback plan.
-   Không drop/rename cột/bảng đang sử dụng khi chưa có giai đoạn chuyển
    đổi.
-   Không seed dữ liệu giả vào production.
-   Không chạy `python tools/init_db.py --drop` trên cloud/production.
-   Không chạy endpoint migrate trên production nếu chưa có backup,
    review và phê duyệt.
-   Tách dữ liệu demo khỏi dữ liệu thiết bị thật.
-   Bảo toàn toàn bộ lịch sử
    Garden/Parking/Pool/Classroom/alerts/control commands.
-   Cần migration test trên database local/staging trước.
-   Cập nhật tài liệu schema và quy trình deploy trong cùng thay đổi.

Có thể xem xét các bảng mới (chỉ sau audit và thiết kế cụ thể), ví dụ:

-   `device_profiles`
-   `device_groups`
-   `device_group_members`
-   `device_attributes`
-   `telemetry_latest`
-   `telemetry_records` hoặc một cấu trúc history phù hợp với TiDB hiện
    tại
-   `dashboards`
-   `dashboard_widgets` hoặc cấu hình widget JSON nằm trong dashboard
-   `dashboard_permissions`/`dashboard_shares`
-   `device_commands` nếu `control_commands` hiện tại không đáp ứng
-   `rule_definitions`
-   `rule_executions`
-   `alarm_events` nếu `alerts` hiện tại không đáp ứng lifecycle mới

Không tạo các bảng trên một cách máy móc. Tránh trùng lặp với bảng đang
có; tái sử dụng hoặc mở rộng bảng hiện tại nếu phù hợp.

------------------------------------------------------------------------

## 11. Kế hoạch triển khai theo giai đoạn

**Không triển khai tất cả cùng một lúc.** Làm từng giai đoạn, có
deliverables, kiểm thử, review và phê duyệt. Mỗi giai đoạn phải kết thúc
bằng báo cáo rõ file thay đổi, migration, test và rủi ro.

### Phase 0 --- Audit và đóng băng baseline (chỉ đọc, không sửa code)

Đây là việc đầu tiên. Chưa được sửa bất kỳ file nào.

1.  Đọc toàn bộ `TOAN_BO_HE_THONG.md`.
2.  Đọc README, cấu trúc repository, backend, frontend, firmware, db,
    docs, deploy config và tests.
3.  Kiểm kê module, API, WebSocket event, MQTT topics, database schema,
    env variable names (không in giá trị secret), firmware version và
    cloud deployment.
4.  Map từng chức năng trong tài liệu sang
    file/component/route/service/table tương ứng.
5.  Chỉ ra điểm nào trong tài liệu khác với source hiện tại.
6.  Xác định dependency và các khu vực có nguy cơ bị phá vỡ.
7.  Đánh giá khả năng xây Dashboard Builder trên stack hiện tại.
8.  Đề xuất kiến trúc IoT Core incremental.
9.  Đề xuất database schema additive và migration strategy.
10. Đề xuất API/WebSocket contract mới mà vẫn giữ contract cũ.
11. Lập checklist regression cho toàn bộ chức năng hiện tại.
12. Chia roadmap theo effort/risk/dependency.

**Deliverables Phase 0:**

-   `docs/PLATFORM_CURRENT_STATE_AUDIT.md`
-   `docs/PLATFORM_TARGET_ARCHITECTURE.md`
-   `docs/PLATFORM_MIGRATION_ROADMAP.md`
-   `docs/PLATFORM_REGRESSION_CHECKLIST.md`
-   Sơ đồ kiến trúc hiện tại và kiến trúc đích.
-   Bảng traceability: chức năng hiện tại → file/API/table/topic →
    phương án giữ nguyên/mở rộng.

Kết thúc Phase 0, **dừng lại và trình bày báo cáo, chờ chủ dự án phê
duyệt**. Không tự động bước sang Phase 1.

### Phase 1 --- Nền móng platform, không thay đổi UX hiện tại

Sau khi được duyệt:

-   Tạo module boundaries cho IoT Core.
-   Xây adapter cho MQTT topic/payload cũ.
-   Chuẩn hóa internal device identity và telemetry model.
-   Xây service/repository dùng chung mà không xóa service nghiệp vụ cũ.
-   Thêm migration additive nếu đã được duyệt.
-   Thêm test cho adapter, telemetry normalization, device status.
-   Giữ frontend hiện tại chạy bình thường.

Acceptance criteria:

-   Firmware hiện tại vẫn publish/subscribe như trước.
-   Garden/Classroom/Parking/Pool API cũ vẫn hoạt động.
-   Không mất dữ liệu.
-   Web hiện tại không có regression.
-   Có tài liệu kiến trúc và test.

### Phase 2 --- Device Management

-   Device registry generic.
-   Device list/detail.
-   Profile và group ở mức tối thiểu.
-   Status/heartbeat/metadata.
-   Map các node hiện tại vào registry.
-   Phân biệt thiết bị thật và placeholder.
-   Giữ trang Master & Thiết bị cũ hoặc chuyển dần bằng cách tương
    thích.

Acceptance criteria:

-   Hiển thị đúng `garden-01`, `master_01`, `classroom_a101` theo dữ
    liệu thật.
-   Placeholder vẫn được đánh dấu rõ.
-   Không mất thông tin MAC/IP/firmware/RSSI.
-   RBAC được kiểm tra ở backend.

### Phase 3 --- Telemetry Core và Explorer

-   Ingestion + normalization.
-   Latest values.
-   History query.
-   Key discovery.
-   Time range và aggregate cơ bản.
-   Telemetry Explorer để chọn device/key và xem bảng/biểu đồ.
-   WebSocket telemetry realtime có auth và quyền.
-   Chuyển đổi từng ứng dụng cũ sang service chung khi an toàn.

Acceptance criteria:

-   Garden telemetry cũ vẫn được lưu/hiển thị.
-   Có thể truy vấn telemetry theo device/key/time range.
-   Timestamp và đơn vị nhất quán.
-   Dữ liệu realtime không yêu cầu browser kết nối MQTT trực tiếp.

### Phase 4 --- Dashboard Builder MVP (ưu tiên sản phẩm)

-   Dashboard CRUD.
-   Dashboard list/view/edit.
-   Grid 12 cột hoặc layout tương đương.
-   Drag/drop, resize, reorder.
-   Widget picker.
-   Widget config.
-   Data binding device + telemetry key + time range.
-   Save/load layout.
-   Widget loading/empty/error/offline states.
-   Widget Library ban đầu: Metric, Gauge, Line, Bar, Pie, Table, Device
    Status, Switch, Control Button, Alarm List, Static Text.
-   Realtime updates qua backend WebSocket.
-   Dashboard mặc định để giữ trải nghiệm Tổng quan Campus.

Acceptance criteria:

-   User có quyền có thể tự tạo dashboard và thêm ít nhất 2--3 loại
    widget.
-   Chọn được device/key thật, không phải dữ liệu hardcode.
-   Reload trang vẫn giữ đúng layout/config.
-   Realtime update hoạt động.
-   Student không thể dùng widget điều khiển nếu không có quyền.
-   Dashboard nghiệp vụ hiện tại không bị mất.

### Phase 5 --- Alarm/Event và Rule Engine cấu hình

-   Chuẩn hóa alarm/event.
-   Giữ cảnh báo cũ.
-   Rule CRUD và condition builder cơ bản.
-   Cooldown/hysteresis.
-   Audit execution.
-   Dry-run/test nếu phù hợp.
-   Chỉ kích hoạt rule đã được kiểm thử.

Acceptance criteria:

-   Garden auto watering giữ nguyên hành vi và safety.
-   Không tạo alarm lặp liên tục ngoài chính sách.
-   Có log giải thích rule nào đã chạy và vì sao.
-   Không có arbitrary code execution.

### Phase 6 --- Nâng cao platform

Chỉ triển khai khi các phase trước ổn định:

-   Dashboard templates/folders/share.
-   Entity aliases.
-   Global time window.
-   Dashboard states/drill-down.
-   Import/export có schema validation.
-   Device profile nâng cao.
-   Permissions chi tiết.
-   Notifications và event history.
-   Telemetry aggregation/downsampling tối ưu.

### Phase 7 --- Hardening, test và production rollout

-   Regression toàn bộ 9 module hiện tại và AI Assistant.
-   Unit/integration/API tests.
-   MQTT integration tests.
-   WebSocket auth/permission tests.
-   Database migration/rollback test.
-   Frontend responsive/accessibility checks.
-   Performance/load tests phù hợp quy mô.
-   Security review.
-   Staging deploy.
-   Production rollout theo từng bước, có backup và rollback.
-   Cập nhật docs, changelog, progress và vận hành.

------------------------------------------------------------------------

## 12. Kiểm thử bắt buộc

Tạo regression checklist và thực thi trước/sau mỗi thay đổi liên quan.

### 12.1 Kiểm thử chức năng hiện tại

-   Login/register/logout/JWT expiry.
-   RBAC admin/staff/student.
-   Tổng quan Campus: KPI, nodes, alerts, quick links.
-   Garden: telemetry, 24h chart, LCD, IR, pump, fan, Auto/Manual,
    thresholds.
-   Classroom: sensors, OLED, light/fan/door, mode, display, voice.
-   Parking: occupancy, logs, gate controls, users.
-   Pool: measurements, access conditions, door/spray controls, history.
-   Master & Devices: status, node detail, commands, reboot, command
    history.
-   Alerts: filter, acknowledge, delete, CSV, realtime toast.
-   Profiles: CRUD và CSV.
-   Settings: load/save/defaults.
-   AI Assistant: text, voice, response, action permission, fallback.
-   Render static dashboard `/`.
-   WebSocket reconnect/auth.
-   Responsive 390/768/1440px.

### 12.2 Kiểm thử platform mới

-   Device registration/metadata/status.
-   Telemetry ingest/latest/history/aggregate.
-   Device group/profile mapping.
-   Dashboard CRUD/permission.
-   Widget config validation.
-   Data binding và empty/offline states.
-   Drag/drop/resize/save/reload.
-   Realtime subscription/unsubscription.
-   Command permission/audit/result.
-   Alarm lifecycle.
-   Rule dry-run/execution/cooldown.
-   Migration idempotency và rollback.

### 12.3 Kiểm thử tích hợp thật

Không chỉ mock toàn bộ. Khi có môi trường phù hợp, kiểm tra luồng thật:

`ESP32 → EMQX → FastAPI → TiDB → WebSocket → Next.js Dashboard`

Và chiều điều khiển:

`Next.js → FastAPI auth/RBAC → EMQX publish → ESP32 → ACK/status → FastAPI → WebSocket → UI`

Không gửi lệnh nguy hiểm tới thiết bị thật trong test tự động nếu chưa
có test mode hoặc sự chấp thuận.

------------------------------------------------------------------------

## 13. Quy tắc làm việc của AI Coding Agent

1.  **Đọc trước, sửa sau.** Không sửa file trước khi hiểu luồng hiện
    tại.
2.  Trước mỗi phase, nêu mục tiêu, file dự kiến thay đổi,
    API/table/topic bị ảnh hưởng và rủi ro.
3.  Thực hiện thay đổi nhỏ, theo từng module; tránh refactor diện rộng.
4.  Không xóa code cũ nếu chưa chứng minh không còn sử dụng và chưa được
    duyệt.
5.  Không đổi tên hàng loạt, không format toàn repo không cần thiết.
6.  Không thay đổi firmware hoặc MQTT contract nếu không bắt buộc.
7.  Không thay đổi env variable names đang được deploy nếu không có
    migration plan.
8.  Không hardcode dữ liệu demo vào production.
9.  Không tạo endpoint giả hoặc UI giả để báo hoàn thành.
10. Không tuyên bố đã test nếu chưa chạy test; ghi rõ test nào đã chạy
    và kết quả.
11. Nếu thiếu credential/cloud access, ghi rõ phần chưa xác minh; không
    giả vờ đã kiểm tra production.
12. Không in secret trong terminal output, logs, screenshots, docs hoặc
    commit.
13. Không commit/push/deploy nếu chủ dự án chưa yêu cầu.
14. Không chạy migration phá hủy, không xóa dữ liệu, không gọi endpoint
    xóa hàng loạt trên cloud.
15. Nếu phát hiện bug hiện tại không liên quan phase, ghi vào report;
    không tự tiện sửa lan rộng.
16. Mỗi phase phải cập nhật docs tương ứng, `CHANGELOG.md` và
    `PROGRESS.md` nếu repository đang dùng các file này.
17. Ưu tiên code rõ ràng, typed models, validation, error handling và
    tests.
18. Khi có nhiều giải pháp, chọn phương án ít xâm lấn, dễ rollback,
    tương thích với stack hiện tại.
19. Không sao chép source code của ThingsBoard. Chỉ tham khảo khái niệm
    và trải nghiệm sản phẩm.
20. Không tự ý thêm dịch vụ trả phí hoặc hạ tầng mới. Mọi phát sinh chi
    phí phải được báo trước.

### Quy trình trước khi sửa một file

-   Đọc file và các file gọi tới nó.
-   Tìm nơi sử dụng function/component/model/API liên quan.
-   Xác định ảnh hưởng frontend/backend/database/firmware.
-   Nêu phương án tương thích.
-   Sửa phần nhỏ nhất có thể.
-   Chạy formatter/linter/typecheck/test phù hợp.
-   Kiểm tra diff để phát hiện thay đổi ngoài ý muốn.
-   Cập nhật docs và báo cáo.

------------------------------------------------------------------------

## 14. Tài liệu cần duy trì sau khi phát triển

Tạo/cập nhật các tài liệu sau, tránh tạo tài liệu trùng lặp không cần
thiết:

-   `docs/PLATFORM_CURRENT_STATE_AUDIT.md` --- hiện trạng được kiểm
    chứng.
-   `docs/PLATFORM_TARGET_ARCHITECTURE.md` --- kiến trúc đích và module
    boundaries.
-   `docs/PLATFORM_MIGRATION_ROADMAP.md` --- roadmap và trạng thái.
-   `docs/PLATFORM_REGRESSION_CHECKLIST.md` --- checklist bảo toàn hệ
    thống.
-   `docs/IOT_CORE.md` --- IoT Core, device registry, telemetry,
    attributes.
-   `docs/DASHBOARD_BUILDER.md` --- dashboard lifecycle, layout, data
    binding.
-   `docs/WIDGET_DEVELOPMENT.md` --- widget registry, config schema,
    renderer.
-   `docs/TELEMETRY_MODEL.md` --- schema, ingestion, query, retention.
-   `docs/RULE_ENGINE.md` --- rule model, conditions, actions, safety.
-   `docs/API.md` --- cập nhật API nhưng không xóa nội dung API cũ.
-   `docs/MQTT_TOPICS.md` --- giữ hợp đồng cũ và ghi rõ phần mở rộng.
-   `docs/DATABASE_MIGRATIONS.md` --- migration, backup, rollback.
-   `docs/DEPLOYMENT.md` hoặc cập nhật tài liệu deploy đang có.
-   `CHANGELOG.md` và `PROGRESS.md` --- cập nhật theo quy ước
    repository.

Chỉ tạo tài liệu khi nội dung có thật và phản ánh code đã triển khai.
Không ghi tính năng chưa có như đã hoàn thành.

------------------------------------------------------------------------

## 15. Tiêu chí nghiệm thu sản phẩm cuối

Sản phẩm được xem là đạt mục tiêu khi thỏa mãn đồng thời:

### Bảo toàn hệ thống cũ

-   Tất cả chức năng hiện tại trong `TOAN_BO_HE_THONG.md` vẫn hoạt động
    hoặc có thay đổi đã được chủ dự án phê duyệt.
-   Các firmware đang chạy không cần thay đổi chỉ để tiếp tục gửi
    telemetry hiện tại.
-   MQTT topics/payload cũ được hỗ trợ.
-   Không mất dữ liệu TiDB.
-   Các dịch vụ Vercel/Render/TiDB/EMQX/Gemini và CI hiện tại vẫn hoạt
    động.
-   Các API/WebSocket cũ vẫn tương thích trong giai đoạn chuyển đổi.

### Nền tảng mới

-   Có Device Management generic.
-   Có Telemetry Core và truy vấn dữ liệu.
-   Có Dashboard Builder thực sự kéo-thả, resize, cấu hình và lưu.
-   Có Widget Library tái sử dụng.
-   Có data binding tới device/key/time range thật.
-   Có realtime qua backend WebSocket.
-   Có phân quyền cho xem và điều khiển.
-   Có nền tảng mở rộng cho alarm/event/rule.
-   Các ứng dụng Campus hiện tại có thể dùng chung IoT Core mà không mất
    nghiệp vụ riêng.

### Chất lượng kỹ thuật

-   Có kiến trúc module rõ.
-   Có migration an toàn và rollback plan.
-   Có test tự động và regression checklist.
-   Có docs đồng bộ với source.
-   Không có secrets trong source/frontend.
-   Không có dữ liệu giả được trình bày thành dữ liệu thiết bị thật.
-   Có thể phát triển tiếp mà không phải viết lại toàn bộ hệ thống.

------------------------------------------------------------------------

## 16. Việc cần làm ngay --- chỉ thực hiện Phase 0

Bắt đầu ngay bằng **Phase 0: Audit và đóng băng baseline**.

Hãy thực hiện theo thứ tự:

1.  Xác nhận đã đọc đầy đủ `TOAN_BO_HE_THONG.md`.
2.  Kiểm tra repository và cấu trúc source thực tế.
3.  Kiểm kê backend, frontend, database, MQTT, WebSocket, firmware,
    deploy và tests.
4.  Lập bảng đối chiếu giữa tài liệu và source.
5.  Xác định rõ phần nào giữ nguyên, phần nào mở rộng, phần nào cần
    adapter.
6.  Đề xuất kiến trúc IoT Core + Dashboard Builder tương thích với hệ
    thống hiện tại.
7.  Đề xuất schema/API/event bổ sung ở mức thiết kế, chưa áp dụng
    migration.
8.  Lập roadmap có thứ tự dependency và tiêu chí nghiệm thu.
9.  Ghi nhận rủi ro, chi phí hạ tầng có thể phát sinh và phần chưa thể
    xác minh.
10. Tạo các deliverables Phase 0 trong mục 11 nếu môi trường cho phép.

**RÀNG BUỘC CUỐI CÙNG: Phase 0 chỉ được đọc, phân tích và tạo tài liệu
audit. Không sửa code ứng dụng, không sửa firmware, không sửa schema,
không chạy migration, không thay đổi cloud config, không
commit/push/deploy. Sau khi báo cáo Phase 0, dừng lại và chờ tôi xác
nhận mới được triển khai Phase 1.**

Mục tiêu cuối cùng không phải là biến Smart Campus thành bản sao của
ThingsBoard, mà là phát triển chính hệ thống đang có thành:

# Smart Campus AIoT Platform

### Connect · Manage · Monitor · Automate · Visualize

Một nền tảng IoT có lõi dùng chung, dashboard có thể cấu hình, quản lý
thiết bị và dữ liệu thời gian thực, trong khi toàn bộ các ứng dụng Smart
Campus hiện tại vẫn được bảo toàn.
