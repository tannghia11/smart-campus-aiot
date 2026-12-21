# ĐÁNH GIÁ WEB `smartcampus-orpin-two.vercel.app` — Những chỗ cần chỉnh sửa

> Ngày kiểm tra: 2026-12-21 (sau các đợt nâng cấp giao diện + bong bóng trợ lý AI).
> Phương pháp: đăng nhập admin thật trên trình duyệt headless, duyệt **9 module** ở
> **1440×900** và **390×844**, đọc DOM text, kiểm console/network, chụp ảnh.
> Kết quả đo nhanh: **0 lỗi console, 0 request 4xx/5xx, không tràn ngang ở 390px ở cả 9 module**.

## 0. Điểm đang tốt (giữ nguyên)

- Palette **kem–trắng–đen** + 1 màu gạch cho cảnh báo: sạch, nhất quán, không màu lạc.
- Font **Nunito** toàn app, số liệu tabular, thẻ KPI/ bảng/ badge đồng bộ; hiệu ứng nhấn
  nút/icon có phản hồi; focus-visible rõ; scrollbar mảnh; skeleton shimmer.
- Sidebar có nhóm (Giám sát / Điều khiển / Hệ thống), item active rõ; header có tìm kiếm,
  phím tắt `/`, avatar, tooltip; **bong bóng trợ lý AI nổi** ở góc phải trên mọi trang.
- Responsive: 390px không tràn ngang; bảng có `.table-shell` cuộn; rỗng/đang tải/lỗi
  đều có trạng thái riêng.

---

## 1. P0 — Bắt buộc sửa trước khi demo / công khai

| # | Chỗ | Hiện tượng (bằng chứng) | Cách sửa đề xuất |
|---|---|---|---|
| 1 | **Master & Thiết bị — thẻ "Database"** | Lộ nguyên **host + user DB**: `campus_iot / ZpsaCzu58PkWkd4.root@gateway01.ap-southeast-1.prod.aws.tidbcloud.com`; thẻ MQTT cũng lộ broker đầy đủ | Che bớt (`gateway01...tidbcloud.com`, chi hoặc ẩn user/pass); chỉ hiện đầy đủ khi admin bấm "Chi tiết kỹ thuật"; không bao giờ render credential lên client |
| 2 | **Trang đăng nhập** | Nút "Tài khoản admin: admin@campus.edu.vn / admin123" hiện công khai + không có ẩn/hiện mật khẩu | Chỉ bật nút demo khi `NEXT_PUBLIC_DEMO_MODE=1`; thêm eye-toggle cho ô mật khẩu |
| 3 | **Cảnh báo spam** | 661 cảnh báo chưa xử lý; "không đọc được DHT22" lặp mỗi phút; "mất kết nối garden-01" + "mực nước 0%" + "đất 7.9%" lặp theo chu kỳ | Backend: dedupe theo `code` mạnh hơn (hiện chỉ 300s) + gộp cảnh báo cùng code thành "xảy ra 12 lần, mới nhất…"; auto-resolve khi node online lại; giới hạn tần suất mỗi loại |
| 4 | **Bảng Cảnh báo** | Hiển thị "Hiển thị 100 cảnh báo khớp bộ lọc" nhưng không nói tổng 661 và **không có phân trang / tải thêm** | Thêm nút "Tải thêm" (offset) hoặc phân trang; hiện "100/661" |
| 5 | **Nút "Xác nhận tất cả"** | Bấm là ghi nhận luôn, **không có hộp xác nhận** dù là hành động gộp | Bọc `ConfirmDialog` (component đã có sẵn trong repo) |

---

## 2. P1 — Ngôn ngữ & dữ liệu hiển thị (dễ sửa, thấy ngay trên UI)

### 2.1. Trộn Việt–Anh + enum thô khắp nơi

| Trang | Chuỗi đang hiện | Đề nghị |
|---|---|---|
| Swimming Pool | `small`, `large`, `open`, `on/off`, `granted`, `denied_height`, `auto/manual`; "Khu vực gần nhất: small" | Map nhãn: `small→Hồ nhỏ`, `large→Hồ lớn`, `granted→Được phép`, `denied_height→Từ chối (chiều cao)`, `open/closed→Mở/Đóng`, `on/off→Bật/Tắt`, `auto/manual→Tự động/Thủ công` |
| Users | trạng thái `active` / `blocked` | `Đang hoạt động` / `Đã khoá` (badge) |
| Master & Thiết bị | vai trò `expansion/parking/pool/garden/master`; kết quả lệnh `sent/ok/failed`; nguồn `auto-irrigation/voice_assistant/dashboard` | Việt hoá cột Vai trò + Kết quả + Nguồn |
| Garden | "Máy bơm: off", "Chế độ Auto" | "Máy bơm: TẮT/BẬT", "Chế độ: Tự động/Thủ công" |
| Classroom | OLED: "Có người: Khong", "Báo cháy: An toàn"; badge "Đèn: off, Quạt: off, Cửa: closed" | Bản mô phỏng trên web nên có dấu + Việt hoá trạng thái; ghi chú "OLED thật hiển thị không dấu" |
| Settings | "Trạng thái: active", "Vai trò: admin" | Việt hoá |

### 2.2. Dữ liệu cũ không dấu / dữ liệu rác

| Chỗ | Hiện tại | Sửa |
|---|---|---|
| Tên người & khoa (Users, Parking, Pool) | `Bui Thi Lan`, `Khoa hoc may tinh`… | Chuẩn hoá dữ liệu seed/DB có dấu |
| Cảnh báo cũ trong DB | "Mat ket noi thiet bi garden-01…", "Vuon truong: muc nuoc…" | Đã sửa ở nguồn cho cảnh báo **mới**; viết script backfill 661 cảnh báo cũ |
| Tổng quan — thẻ Lớp học | `ntn • 1` (subject = "ntn", 1 sinh viên) | Nhập lại môn học thật (hoặc ẩn nếu thiếu) |
| Classroom — OLED | "Phong hoc A101", "Vuon truong" (zone cũ) | Sẽ hết khi nạp firmware mới (đã có dấu); cập nhật DB garden_nodes.zone_name |
| Header | "Quản trị viên Campus" ok nhưng Settings in "Họ tên: Quan tri vien Campus" | Chuẩn hoá hồ sơ admin |
| Master | "Da ket noi" (thiếu dấu) | "Đã kết nối" |

### 2.3. Định dạng thời gian & số

| Chỗ | Hiện tại | Sửa |
|---|---|---|
| Garden — caption LCD & trục X biểu đồ | `Cập nhật lúc 22 21-12`; nhãn X lặp `16 21-12, 16 21-12…` | `formatDate(...).slice(-8)` cắt sai → viết helper `formatTime(d)` = `HH:mm:ss`; trục X dùng `HH:mm` (không lặp) |
| Cột thời gian bảng | `08:32:08 21-12` (thiếu năm) | `HH:mm dd/MM/yyyy` hoặc tooltip đầy đủ |
| Master — Uptime / Free Heap | `1.104 s`, `175.184 B` (dấu chấm nghìn của vi-VN gây hiểu nhầm), "Uptime server 936 s" | Helper `formatDuration()` → `18 phút 24 giây` / `3 ngày 2 giờ`; heap → `175 KB` |
| Pool | lịch sử 29-11 (dữ liệu mẫu cũ, không năm) | Seed dữ liệu gần ngày demo hoặc ghi rõ "(dữ liệu mẫu)" |
| Biểu đồ Garden | trục Y `-35 .. 105` (do tự scale theo dữ liệu rỗng/lệch) | Cố định Y 0–100 cho đất/nước; ẩn biểu đồ khi <2 điểm dữ liệu (đã có empty state) |

---

## 3. P1 — Từng trang (thiết kế & UX)

### 3.1. Tổng quan Campus
- Thẻ **Lớp học A101** hiện `IN_CLASS` dù node **offline** → nên ưu tiên trạng thái offline (badge "Offline" + giá trị mờ) để không mâu thuẫn.
- Thẻ **Vườn thông minh** hiện `0%` và "Nước 0% • Bơm OFF" khi dữ liệu DB đang là 0/0 do cảm biến chưa chuẩn → nên có chú thích "chưa hiệu chuẩn" hoặc hiển thị `—` khi giá trị bất thường (đất 0% + nước 0%).
- **"Trạng thái 5 thiết bị ESP32"**: chỉ liệt kê 5 node core; 3 node còn lại (garden-02, parking-02, pool-01) không thấy — thêm link "Xem tất cả 8 thiết bị →".
- Cột phải "Cảnh báo gần đây" dài hơn cột trái → lệch chiều cao; thêm link "Xem tất cả cảnh báo" và giới hạn 4–5 dòng + nút.
- Mỗi node trong danh sách chỉ có "Tên • Vị trí • RSSI" – **thiếu "cập nhật lúc"** (last_seen) và IP → người dùng không biết offline bao lâu.
- Thẻ KPI "Cảnh báo chưa xác nhận 661" không có cách xử lý nhanh (bấm vào chỉ chuyển trang) — ổn, nhưng nên có badge đỏ nhỏ "Mới" khi có cảnh báo critical mới qua WebSocket.

### 3.2. Smart Garden
- Lỗi chữ: **"telemetry gửiir_detected = true"** — thiếu khoảng trắng trước `<code>` (thêm `{' '}` hoặc `mx-1` bị mất vì nằm trong chuỗi JSX).
- Caption LCD và nhãn trục X sai định dạng (mục 2.3).
- Thiếu **điều khiển/tắt bơm** và **chưa hiển thị quạt thông gió** (firmware v1.2.1 đã gửi `fan_state`, `fan_reason` nhưng backend chưa lưu DB, web chưa có thẻ) → cần: cột `fan_state/fan_reason` trong `garden_logs`, map ở `backend/handlers/garden.py`, thẻ "Quạt: BẬT/TẮT (tự động)" + nút "Bật/Tắt quạt" (gửi `cmd:"fan"`).
- Nút hiện chỉ có **"Bật máy bơm"** — thêm nút **"Tắt bơm"** và disable khi bơm đang tắt/đang bận.
- Biểu đồ 24h chỉ có 2 đường (đất, nhiệt độ) trong khi trang quảng cáo 4 cảm biến → thêm đường độ ẩm KK & mực nước (hoặc toggle chọn cảm biến).
- Zone name cũ "Vuon truong" (từ DB) → cập nhật sau khi nạp firmware mới (`Vườn trường`).
- Giá trị 0,0% đất/nước hiển thị như số thật → thêm cảnh báo nhỏ "Cảm biến chưa hiệu chuẩn?" khi cả 2 đều 0.

### 3.3. Smart Classroom
- Chuỗi chưa có dấu: **"Day len OLED"** (nút), **"Lan cuoi: …"** (badge), caption OLED "Cập nhật lúc …" (đã sửa), "Dang hoc"/"Phong hoc" trong dữ liệu cũ.
- OLED mô phỏng hiển thị **IN_CLASS 2 lần** (giá trị lớn + badge) → bỏ 1.
- "Chất lượng không khí: 0" — thiếu đơn vị (ppm/ADC) và ngưỡng; "Khoảng cách trước cửa 10 cm" ok.
- Badge trạng thái trong "Cảm biến & thiết bị": `Đèn: off`, `Quạt: off`, `Cửa: closed` → Việt hoá; đồng thời các badge này trùng thông tin với OLED → gom vào 1 hàng chip gọn.
- Hàng nút điều khiển wrap "Mở cửa" xuống dòng 2 ở 1440px → dùng `flex-wrap` có kiểm soát hoặc rút nhãn ("Đèn", "Quạt", "Cửa" + trạng thái).
- Panel giọng nói còn text kỹ thuật cho người dùng cuối: "Lệnh đi qua API /api/nodes/.../command; ACK classroom.voice qua WebSocket…" và "Topic retained: campus/classroom/a101/display" → đưa vào `<details>` "Thông tin kỹ thuật" hoặc bỏ khỏi UI thường.

### 3.4. Smart Parking
- Khối **"DANH SÁCH NGƯỜI DÙNG NHANH"** 11 người chiếm nửa trang, tên không dấu → đổi thành top 5 gần đây + link "Xem tất cả", hoặc bỏ hẳn (trang Users đã có).
- "Doanh thu hôm nay: 0" thiếu đơn vị (VNĐ) và không rõ nguồn dữ liệu.
- "Vào / Ra hôm nay 0/0" và KPI trùng nhau nhẹ ở 3 thẻ đầu — ổn nhưng nên gộp "Xe trong bãi" + "Công suất".
- Trạng thái node parking (offline) chưa hiển thị rõ trên trang — thêm banner nhỏ "Node parking-01 offline — dữ liệu có thể cũ".
- Empty state tốt ✅; nút barie (Mở/Đóng/Từ chối) nên disable + ghi chú khi node offline thay vì bấm mà không có phản hồi.

### 3.5. Smart Swimming Pool
- Dữ liệu lịch sử **29-11** (quá cũ) + tên không dấu → không đại diện cho demo hiện tại.
- Hàng loạt enum tiếng Anh trong bảng & thẻ (mục 2.1) — chỗ trộn ngôn ngữ nặng nhất toàn web.
- "Khu vực gần nhất: small" và "Ngưỡng hồ nhỏ: 120 cm • Đạt điều kiện" → Việt hoá + badge điều kiện rõ (Đạt / Không đạt).
- Hai bảng dài nằm cuối trang, không có số lượng, không phân trang, không lọc ngày → thêm "Hiển thị N mục" + phân trang/tải thêm.
- Nút "Tắt vòi phun" chỉ có 1 chiều (không có "Bật vòi phun") → bổ sung toggle hoặc đổi nhãn theo trạng thái.

### 3.6. Master & Thiết bị (nhiều chỗ nhất)
- **Lộ DB host/user** (P0) và **broker address** → che/ẩn.
- "Da ket noi" thiếu dấu; "Uptime server 936 s", "Dashboard kết nối 2" — format lại như mục 2.3, "2 dashboard đang mở".
- Tiêu đề "Trạng thái ESP32 **Master/ Slave**" — dùng "node/gateway", không dùng "Slave".
- Bảng node:
  - Vai trò tiếng Anh; 4 node placeholder (`Future Expansion Node`, `Smart Garden Node 2`, `Smart Parking Node 2`) hiện ngang hàng node thật → gắn nhãn "Chưa có thiết bị" hoặc nhóm "Thiết bị chưa kết nối".
  - Cột `RSSI/Uptime/Free Heap` hiện `— dBm`, `— s`, `— B` lặp lại 3 cột trống → ẩn cột khi không có hoặc gom vào 1 ô "—".
  - Thiếu cột **"Cập nhật lúc"** (last_seen) để biết offline bao lâu; thêm nút **loc/lọc theo trạng thái** và sắp xếp online trước.
  - `1.104 s`, `175.184 B` gây hiểu nhầm dấu nghìn → dùng `formatDuration/formatBytes`.
- Bảng lệnh điều khiển:
  - Cột **Payload raw JSON dài** làm hàng cao bất thường → rút gọn (`{"cmd":"door", …}` + `title`/expand để xem đầy đủ).
  - Kết quả `sent` / `ok` / nguồn `auto-irrigation/voice_assistant/dashboard` → Việt hoá; thêm badge màu (gạch cho failed).
  - Không có bộ lọc (theo node/lệnh/nguồn) hay phân trang — lịch sử sẽ rất dài.
- Thiếu nút "Làm mới" thủ công + "xuất CSV" cho 2 bảng.

### 3.7. Trung tâm Cảnh báo
- 661 cảnh báo trùng lặp (P0) + KPI "Tổng = Chưa xác nhận" lặp thông tin → sau khi dedupe sẽ tự hết.
- Chỉ decode 100 mục, không phân trang (P0) → thêm "Tải thêm" / tổng số.
- Cảnh báo cũ không dấu (P1 ở 2.2).
- Mức độ hiển thị tiếng Anh `critical/warning/info` (giữ hoặc đổi "Nghiêm trọng/Cảnh báo/Thông tin" — thống nhất một kiểu).
- Thêm lọc theo node + tìm kiếm text; nút "Làm mới".
- Không có gom nhóm cùng code → nhóm trong mỗi mục "×12 lần gần nhất".

### 3.8. Hồ sơ Sinh viên & Nhân sự
- Dữ liệu tên/khoa không dấu; trạng thái `active/blocked` tiếng Anh.
- Bảng 11 dòng chưa có **tìm kiếm/lọc/sắp xếp** và phân trang (sẽ cần khi nhiều hơn).
- Cột "Khuôn mặt: Có / Chưa có" ổn; cột RFID và biển số nên dùng font mono cho dễ đọc.
- Kiểm tra validate modal "Thêm hồ sơ" (chưa test tự động) — cần thông báo lỗi tiếng Việt dưới từng trường.

### 3.9. Cấu hình Hệ thống
- "Họ tên: Quan tri vien Campus" thiếu dấu; "Trạng thái: active / Vai trò: admin" tiếng Anh.
- Form chỉ có 4 ngưỡng (hồ nhỏ/lớn, đất tưới/dừng) — backend còn nhiều ngưỡng chưa lên UI: nhiệt độ cao, mực nước thấp/cao, thời gian bơm tối đa, cooldown tưới, ngưỡng cảnh báo bãi xe → bổ sung nhóm "Ngưỡng cảnh báo".
- Thiếu nút "Đặt lại mặc định"; thiếu toast sau khi lưu (hiện chỉ banner).
- Không có đổi mật khẩu / thông tin cá nhân ở trang này (chỉ hiển thị).

---

## 4. Hệ thống thiết kế (toàn web)

| Vấn đề | Chi tiết | Đề xuất |
|---|---|---|
| **Độ tương phản chữ phụ** | `#8A8371` trên nền kem `#F2ECDC` ≈ 2.6:1 (dưới chuẩn WCAG 4.5:1) — dùng cho label, meta, placeholder rất nhiều | Đậm thành `#6B6455` (≈4.6:1) cho meta/label; placeholder `#7A7364` |
| **Cỡ chữ nhỏ** | Nhiều chỗ 10.5–12px (meta, badge, bảng) | Nâng tối thiểu 12px cho body/bảng; 11px chỉ cho uppercase label |
| **Màu nhấn trạng thái** | "Đang hoạt động/Online" giờ là đen giống mọi thứ → khó quét nhanh | Dùng đen đậm + dot xanh-kem? (trong palette: giữ đen nhưng thêm **dot + gạch chân**; hoặc cho phép 1 xanh rêu rất trầm `#3F5D3A` cho "online") |
| **Header search** | Placeholder "Tìm module, thiết bị, cảnh báo..." nhưng code **chỉ tìm tên module** (`WORKSPACE_MODULES`) | Hoặc mở rộng tìm node/user/alert (gọi API), hoặc đổi placeholder "Tìm module…" |
| **Favicon** | `GET /favicon.ico` → 404 | Thêm `smart_campus/src/app/icon.svg` (chữ SC trên nền đen) |
| **Bong bóng AI** | Che nội dung cuối trang trên mobile | Thêm `pb-24` cho `<main>` trên mobile |
| **Thông báo realtime** | WS đã kết nối nhưng không có toast khi có cảnh báo critical mới | Lắng nghe event `alert` → toast góc phải + badge trên chuông |
| **Trạng thái tải lại** | Refetch ẩn, không biết dữ liệu mới hay cũ | Hiện "Cập nhật lúc HH:mm" cạnh tiêu đề mỗi trang (dùng `dataUpdatedAt`) |
| **Bảng** | `.data-table` đẹp hơn nhưng thiếu `scope="col"`, caption, sort | Thêm `scope="col"` cho `<th>`; sort click header; `aria-sort` |
| **Modal/Dialog** | Cần kiểm tra focus-trap + Esc đóng cho Modal/ConfirmDialog | Bổ sung nếu thiếu |

---

## 5. Chức năng còn thiếu (đối chiếu firmware/hệ thống hiện có)

1. **Quạt thông gió (Garden)** — firmware v1.2.1 gửi `fan_state/fan_reason`; web + DB chưa có
   → thêm cột DB + map backend + thẻ trạng thái & nút bật/tắt quạt (`cmd:"fan"`).
2. **Nút Tắt bơm** ở Garden (hiện chỉ "Bật máy bơm").
3. **Trang chi tiết node** (bấm vào 1 node ở Master → drawer: firmware, IP, MAC, RSSI,
   last_seen, lịch sử lệnh của node, nút lệnh nhanh reboot).
4. **Lọc + phân trang** cho bảng lệnh, cảnh báo, users.
5. **Xuất CSV** cho cảnh báo / lịch sử lệnh / users.
6. **Thông báo trình duyệt / toast** khi có cảnh báo critical mới (WS).
7. **Đổi mật khẩu** + thông tin cá nhân ở Settings.
8. **Trạng thái cảm biến chưa hiệu chuẩn** (Garden) — gợi ý người vận hành.
9. **Nhãn "dữ liệu mẫu"** cho các node placeholder (parking-02, pool-01, garden-02…) để
   không tưởng nhầm là thiết bị thật offline.

---

## 6. Thứ tự ưu tiên thực hiện

**Đợt 1 (P0 – 1 buổi):**
1) Ẩn DB host/user + broker (Master); 2) ẩn nút demo credentials; 3) dedupe/auto-resolve
cảnh báo + backfill 661 cảnh báo cũ có dấu; 4) phân trang cảnh báo; 5) confirm "Xác nhận tất cả".

**Đợt 2 (P1 – 1 buổi):**
6) Việt hoá toàn bộ enum (Pool/Users/Master/Classroom/Settings); 7) sửa format thời gian
(`formatTime`, `formatDuration`, `formatBytes`) + trục biểu đồ Garden; 8) sửa chuỗi thiếu
dấu ("Day len OLED", "Lan cuoi", "Da ket noi"); 9) sửa "gửiir_detected"; 10) nâng tương
phản chữ phụ; 11) thêm favicon; 12) sửa placeholder search hoặc mở rộng search.

**Đợt 3 (P2 – nâng cao):**
13) Quạt Garden trên web (DB + backend + UI); 14) nút Tắt bơm; 15) trang chi tiết node;
16) toast cảnh báo realtime; 17) lọc/sort/xuất CSV; 18) nhóm cảnh báo trùng; 19) Settings
bổ sung ngưỡng cảnh báo; 20) "Cập nhật lúc" mỗi trang.

---

*Liên quan: `PROMPT_UI_PRO_VERCEL.md`, `docs/CHANGELOG.md`, `docs/VIEC_SAU_KHI_PUSH.md`.*
