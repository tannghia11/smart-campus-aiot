# MASTER PROMPT: CHUYỂN ĐỔI & XÂY DỰNG HỆ SINH THÁI SMART CAMPUS AIoT OS

> **Mục tiêu:** Thay thế hoàn toàn giao diện/nghiệp vụ của dự án `Nghialife_os` (Next.js 15 + Tailwind CSS + Shadcn UI) thành hệ thống quản trị **Smart Campus AIoT OS**, tích hợp đồng bộ với Backend **FastAPI + MQTT + MySQL** (`master_1`).  
> **Thay đổi cốt lõi:** Loại bỏ hoàn toàn phân hệ *Smart Payment (Căn tin)* và thay thế bằng phân hệ mới ***Smart Swimming Pool (Khu bơi lội thông minh)***.

---

## PHẦN 1 — VAI TRÒ & NGUYÊN TẮC LÀM VIỆC

Bạn là **Senior Full-Stack Engineer (Next.js / FastAPI) & Embedded IoT Architect**. Khi thực thi dự án này, bạn phải tuân thủ các nguyên tắc:

1. **Giữ nguyên trải nghiệm giao diện của `Nghialife_os`:** Kế thừa bố cục `AppShell`, `Sidebar`, `Header`, Dark/Light mode (`ThemeProvider`), hệ thống UI `src/components/ui/*` và đặc biệt là giao diện đăng nhập/đăng ký hợp nhất (`UnifiedAuth.tsx`).
2. **Thống nhất 1 Database duy nhất (MySQL `campus_iot`):** Loại bỏ sự phụ thuộc vào Supabase Cloud ở Frontend; chuyển toàn bộ luồng xác thực (Auth) sang **JWT Token** do FastAPI Backend cấp phát và lưu trữ tài khoản trực tiếp trong MySQL local.
3. **Không bỏ sót luồng dữ liệu khép kín:** Mọi thay đổi phải đảm bảo liên thông từ **ESP32 thật $\to$ MQTT Broker (Mosquitto) $\to$ FastAPI Handlers & Rules Engine $\to$ MySQL $\to$ WebSocket / REST API $\to$ Next.js Dashboard**. Không dùng simulator; khi cần test nhanh thì publish payload mẫu bằng `mosquitto_pub`.
4. **Kiểm thử sau mỗi giai đoạn:** Đảm bảo `tsc --noEmit`, `npm run build` (Frontend) và `python run.py` (Backend) chạy không lỗi, kèm ít nhất 1 node ESP32 thật gửi dữ liệu.

---

## PHẦN 2 — KIẾN TRÚC 4 THIẾT BỊ ESP32 (1 MASTER + 3 SLAVE)

Hệ thống vận hành theo mô hình mạng phân tán gồm **1 Master Gateway** và **3 Slave** kết nối qua Wi-Fi/MQTT:

### Thiết bị 1: Smart Parking – Nhà xe thông minh (`node_id: parking-01`)
* **Phần cứng:** ESP32-CAM kết hợp đầu đọc thẻ RFID + Servo Barrier.
* **Chức năng:**
  - Nhận diện khuôn mặt người dùng.
  - Quét thẻ RFID sinh viên hoặc nhân viên.
  - Nhận diện biển số xe.
  - Gửi dữ liệu về Master/Server để đối chiếu với Database.
  - Điều khiển barrier tự động (mở/đóng/từ chối).
  - Ghi nhận lịch sử phương tiện ra vào.
* **Dữ liệu lưu trữ:** MSSV/Mã nhân viên, Họ tên, Khoa/Bộ môn, Mã RFID, Khuôn mặt (`face_image` / `face_recognized`), Biển số xe, Lịch sử ra vào (`entry_time`, `exit_time`, `barrier_status`, `auth_result`).

### Thiết bị 2: Smart Swimming Pool – Khu bơi lội thông minh (`node_id: pool-01`)
*(Thay thế hoàn toàn Smart Payment – Căng tin thông minh)*
* **Phần cứng:** ESP32 kết hợp cảm biến đo chiều cao (siêu âm/ToF), cảm biến phát hiện người dùng (PIR/IR), cửa tự động (Servo/Relay) và van phun nước khu tắm tráng.
* **Chức năng:**
  - Đo chiều cao người sử dụng.
  - Kiểm tra điều kiện chiều cao trước khi cho phép vào hồ:
    * **Hồ nhỏ:** Chiều cao tối thiểu **`1.2 m` (`120 cm`)**.
    * **Hồ lớn:** Chiều cao tối thiểu **`1.6 m` (`160 cm`)**.
  - Phân chia khu vực hồ nhỏ và hồ lớn; điều khiển cửa tự động tại lối vào hồ tương ứng.
  - Phát hiện người tại khu vực tắm tráng: **Tự động bật** hệ thống phun nước khi phát hiện người và **tự động tắt** khi không còn người.
  - Gửi toàn bộ dữ liệu hoạt động lên Server qua MQTT.
* **Dữ liệu lưu trữ:** Chiều cao người sử dụng (`height_cm`), Khu vực hồ được lựa chọn (`small` | `large`), Kết quả kiểm tra điều kiện (`granted` | `denied_height`), Lịch sử ra vào, Trạng thái cửa (`open` | `closed`), Trạng thái hệ thống tắm tráng (`person_detected`, `sprayer_status: on | off`).

### Thiết bị 3: Smart Garden – Khu vườn thông minh (`node_id: garden-01`)
* **Phần cứng & Cảm biến:** ESP32 + Soil Moisture Sensor + DHT22/AHT20 + BH1750 + Cảm biến mực nước + Relay Module (máy bơm).
* **Chức năng:**
  - Đo độ ẩm đất, nhiệt độ môi trường, độ ẩm không khí, cường độ ánh sáng (Lux), giám sát mực nước trong bồn chứa.
  - Điều khiển hệ thống tưới nước tự động: tự động bật/tắt máy bơm dựa trên độ ẩm đất (`< 30%` bật, `>= 60%` tắt, có cooldown và giới hạn thời gian bơm tối đa an toàn).
  - Gửi cảnh báo khi độ ẩm đất quá thấp hoặc mực nước bồn chứa không đủ (`<= 25%` ngắt bơm khẩn cấp).
* **Dữ liệu lưu trữ:** Độ ẩm đất, Nhiệt độ, Độ ẩm không khí, Cường độ ánh sáng, Mực nước bồn chứa, Trạng thái máy bơm, Lịch sử tưới nước.

### Thiết bị 4: Smart Campus Master – Trung tâm điều phối (`node_id: master`)
* **Vai trò:** ESP32 Master đóng vai trò Gateway và trung tâm điều khiển toàn hệ thống (kết hợp cùng Master Server Python/FastAPI).
* **Chức năng:**
  - Thu thập dữ liệu từ 3 Slave (`parking-01`, `pool-01`, `garden-01`).
  - Quản lý giao tiếp MQTT, đồng bộ dữ liệu với Server/Database.
  - Hiển thị trạng thái toàn hệ thống, điều phối hoạt động giữa các phân hệ.
  - Quét heartbeat thiết bị (cảnh báo offline nếu mất tín hiệu > 90s) và gửi cảnh báo khi phát hiện bất thường.
  - Kết nối Dashboard Web để giám sát và điều khiển từ xa.
* **Dữ liệu quản lý:** Trạng thái các thiết bị ESP32, dữ liệu nhà xe, dữ liệu khu bơi lội, dữ liệu khu vườn, lịch sử cảnh báo, lịch sử điều khiển hệ thống.

---

## PHẦN 3 — THIẾT KẾ DATABASE & AUTHENTICATION (MYSQL + JWT)

### 1. Hệ thống Tài khoản & Phân quyền Admin (`auth_accounts`)
Tạo bảng `auth_accounts` trong MySQL `campus_iot`:
- `id` (PK), `email` (Unique), `password_hash`, `full_name`, `role` (`'admin' | 'staff' | 'student'`), `status` (`'active' | 'blocked'`), `created_at`, `updated_at`.
- **Tài khoản Admin mặc định (Seed sẵn trong `seed.sql`):**
  * **Email:** `admin@campus.edu.vn`
  * **Mật khẩu:** `admin123` (hash bằng `bcrypt` / `passlib` hoặc `werkzeug`)
  * **Quyền hạn:**
    - `admin` / `staff`: Xem toàn bộ 4 khu vực, **được quyền điều khiển phần cứng từ xa** (đóng/mở barie, cửa hồ bơi, vòi tắm tráng, bật/tắt máy bơm vườn), quản lý danh sách sinh viên/nhân viên, xác nhận cảnh báo, sửa cấu hình ngưỡng.
    - `student`: Chỉ được đăng ký mới từ form `UnifiedAuth`, chỉ có quyền xem trạng thái (chỗ trống bãi xe, trạng thái hồ bơi, thông số môi trường), **không có quyền điều khiển thiết bị**.

### 2. Dọn dẹp & Mở rộng Bảng IoT trong MySQL (`db/schema.sql` & `backend/models.py`)
* **XÓA BỎ:** `products`, `carts`, `cart_items`, `payment_transactions`, view `v_payment_daily`.
* **CẬP NHẬT `users`:** Bổ sung cột `department` (`VARCHAR(100)` — Khoa/Bộ môn) và `face_image` (`VARCHAR(255)` — đường dẫn/dữ liệu khuôn mặt).
* **CẬP NHẬT `parking_logs`:** Bổ sung cột `face_recognized` (`BOOLEAN` hoặc `VARCHAR(64)`) lưu kết quả nhận diện khuôn mặt.
* **TẠO MỚI `swimming_pool_logs`:**
  - `id`, `node_id` (`'pool-01'`), `user_id` (FK nullable), `height_cm` (`DECIMAL(5,2)`), `pool_type` (`'small' | 'large'`), `min_required_cm` (`120.00` | `160.00`), `access_result` (`'granted' | 'denied_height'`), `gate_status` (`'open' | 'closed'`), `note`, `recorded_at`, `created_at`.
* **TẠO MỚI `shower_system_logs`:**
  - `id`, `node_id` (`'pool-01'`), `person_detected` (`BOOLEAN`), `sprayer_state` (`'on' | 'off'`), `trigger_mode` (`'auto' | 'manual'`), `recorded_at`, `created_at`.
* **GIỮ NGUYÊN & CHUẨN HÓA:** `garden_nodes`, `garden_logs`, `nodes`, `alerts`, `control_commands`.

---

## PHẦN 4 — QUY CHUẨN MQTT TOPICS & BACKEND API

### 1. MQTT Topics (`backend/topics.py`)
* **Loại bỏ hoàn toàn:** `campus/payment/*`.
* **Bổ sung cho Smart Swimming Pool:**
  - `campus/pool/register` (Node -> Master, Retain=True)
  - `campus/pool/entry` (Node -> Master: `{node_id, height_cm, pool_type, gate_status, user_id?}`)
  - `campus/pool/shower` (Node -> Master: `{node_id, person_detected, sprayer_state}`)
  - `campus/pool/alert` (Node -> Master)
  - `campus/control/pool-01` (Master -> Node: lệnh mở cửa hồ hoặc bật/tắt vòi phun)
* **Giữ nguyên:** `campus/parking/*`, `campus/garden/*`, `campus/nodes/+/status`, `campus/control/<node_id>`, `campus/system/*`.

### 2. Backend FastAPI Endpoints
* **Auth Router (`/api/auth`):**
  - `POST /api/auth/login` -> Trả về JWT `access_token` + `user` (`email`, `full_name`, `role`).
  - `POST /api/auth/register` -> Tạo tài khoản mặc định `role='student'`.
  - `GET /api/auth/me` -> Xác thực JWT token và trả về thông tin người dùng hiện tại.
* **Swimming Pool Router (`/api/pool`):**
  - `GET /api/pool/summary` -> Thống kê lượt vào hồ nhỏ/lớn, số người bị từ chối chiều cao, trạng thái cửa & hệ thống tắm tráng hiện tại.
  - `GET /api/pool/logs` -> Lịch sử đo chiều cao và lịch sử bật/tắt vòi phun tắm tráng.
  - `POST /api/pool/control` *(yêu cầu role `admin`/`staff`)* -> Điều khiển cửa (`gate: open/closed`) hoặc vòi tắm tráng (`sprayer: on/off`).
* **Bảo vệ các API điều khiển hiện có:** Gắn dependency kiểm tra JWT & `role in ('admin', 'staff')` cho các route `POST` điều khiển ở `/api/parking/*`, `/api/garden/*`, `/api/system/*`.

---

## PHẦN 5 — CHUYỂN ĐỔI FRONTEND (`Nghialife_os` $\to$ `Smart Campus AIoT OS`)

Thực hiện trong thư mục web Next.js (`Nghialife_os` hoặc đổi tên thành `frontend`):

1. **Loại bỏ toàn bộ code không liên quan của `Nghialife_os`:**
   - Xóa các thư mục/component cá nhân: `gym`, `nutrition`, `habits`, `study`, `work`, `calendar`, `import`, `drive`, `meal-plan` và các service Supabase tương ứng.
   - Gỡ bỏ/thay thế `src/lib/supabase/*` và `src/middleware.ts` (chuyển sang kiểm tra JWT cookie/localStorage hoặc auth context kết nối FastAPI `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000`).
2. **Thay đổi Branding & Đăng nhập (`UnifiedAuth.tsx`):**
   - Đổi tên hiển thị thành **Smart Campus AIoT OS** (Logo icon Campus, mô tả *"Hệ sinh thái Quản trị Trường Đại học Thông minh"*).
   - Giữ nguyên bố cục card đăng nhập/đăng ký 2 tab của `Nghialife_os`.
   - Tab Đăng nhập gọi `POST /api/auth/login`; Tab Tạo tài khoản gọi `POST /api/auth/register`.
3. **Cấu trúc Sidebar (`src/lib/workspace.ts` & `Sidebar.tsx`):**
   Đổi `WORKSPACE_MODULES` thành 8 module chuẩn:
   - `dashboard`: **Tổng quan Campus** (Trạng thái 4 ESP32, KPI toàn trường, luồng dữ liệu realtime WebSocket).
   - `parking`: **Smart Parking** (Camera khuôn mặt + biển số, RFID, MSSV/Khoa, trạng thái Barie, nút mở Barie cưỡng bức, lịch sử xe ra vào).
   - `swimming-pool`: **Smart Swimming Pool** (Hiển thị chiều cao đo trực tiếp, kiểm tra điều kiện Hồ nhỏ $\ge 1.2\text{m}$ / Hồ lớn $\ge 1.6\text{m}$, trạng thái cửa, trạng thái cảm biến người & vòi phun tắm tráng, bảng lịch sử).
   - `garden`: **Smart Garden** (5 thẻ thông số: Độ ẩm đất, Nhiệt độ, Độ ẩm, Ánh sáng Lux, Mực nước bồn; biểu đồ Recharts 24h; điều khiển Bơm Auto/Manual).
   - `master-control`: **Master & Thiết bị** (Giám sát 4 ESP32 Master + 3 Slave: RSSI, Uptime, Free Heap, trạng thái Online/Offline, lịch sử lệnh `control_commands`).
   - `alerts`: **Trung tâm Cảnh báo** (Lọc theo mức độ `critical`/`warning`/`info`, nút xác nhận Acknowledge).
   - `users`: **Hồ sơ Sinh viên & Nhân sự** (Quản lý MSSV, Họ tên, Khoa/Bộ môn, RFID, Biển số xe, Ảnh khuôn mặt).
   - `settings`: **Cấu hình Hệ thống** (Chỉnh ngưỡng chiều cao hồ bơi, ngưỡng độ ẩm đất, cấu hình tài khoản).
4. **Tích hợp WebSocket Realtime:**
   - Tạo hook `useCampusWebSocket()` kết nối `ws://127.0.0.1:8000/ws` để tự động làm mới dữ liệu React Query (`@tanstack/react-query`) ngay khi có tin MQTT từ ESP32 đổ về.

---

## PHẦN 6 — CHẠY BẰNG PHẦN CỨNG THẬT (KHÔNG SIMULATOR)

Dự án **không dùng simulator**. Mọi kiểm thử tích hợp dùng một trong hai cách:
- **Mạch ESP32 thật**: nạp firmware `firmware/classroom_a101` hoặc
  `firmware/garden_01` (cấu hình `config.local.h`), cấp nguồn để node publish
  MQTT. `parking-01` / `pool-01` do nhóm phần cứng cung cấp.
- **Payload MQTT mẫu** khi cần test biên nhanh:
  `mosquitto_pub -t campus/pool/entry -m "{...}"` với nội dung đúng hợp đồng
  trong `docs/MQTT_TOPICS.md`.

Không tạo lại file giả lập; nếu code Master cần dữ liệu để demo, ưu tiên cắm
mạch thật.

---

## PHẦN 7 — THỨ TỰ THỰC HIỆN & KIỂM THỬ

Hãy thực hiện tuần tự theo 5 bước sau:
1. **Bước 1 (Database & Models):** Cập nhật `db/schema.sql`, `db/seed.sql`, `backend/models.py`, chạy `python tools/init_db.py --drop` kiểm tra tạo bảng và tài khoản `admin@campus.edu.vn`.
2. **Bước 2 (Backend FastAPI & MQTT):** Tạo `auth` (JWT + RBAC), `handlers/pool.py`, `api/pool.py`, cập nhật `topics.py`, `dispatch.py`, `rules.py`, xóa code `payment`. Test API qua `/docs` (Swagger UI).
3. **Bước 3 (Phần cứng):** Nạp firmware cho ESP32 thật (`classroom_a101` / `garden_01` hoặc firmware nhóm phần cứng), chạy `python run.py` và xác nhận luồng MQTT -> MySQL -> WebSocket hoạt động trơn tru. Test biên nhanh bằng `mosquitto_pub`.
4. **Bước 4 (Frontend Next.js):** Chuyển đổi `Nghialife_os` thành **Smart Campus AIoT OS**, xóa module cũ, xây dựng UI đăng nhập JWT (`UnifiedAuth`) và 8 module giao diện mới kết nối FastAPI + WebSocket.
5. **Bước 5 (Nghiệm thu):** Chạy `npm run typecheck && npm run build`, đăng nhập bằng `admin@campus.edu.vn` / `admin123`, kiểm tra điều khiển Barie, Cửa hồ bơi, Vòi tắm tráng, Bơm vườn từ giao diện Web xuống các mạch ESP32 thật thành công.
