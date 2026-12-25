# Smart Parking 1 (parking-01): phần còn thiếu, phần cần sửa, phần cần xóa

- **Kiểm tra lần 1:** 25/12/2026, khoảng 14:30, lúc mạch trực tuyến.
- **Kiểm tra lần 2:** 25/12/2026, khoảng 16:10, web và code mạch đã được cập nhật, lúc này mạch **ngoại tuyến**.
- **Web:** Smart Campus AIoT OS, trang **Smart Parking** và trang **Live Telemetry**.
- **Code gốc để đối chiếu:** `final/final/final.ino` (bản chạy với ThingsBoard, đủ chức năng).
- **Code đang nối với web:** `parking_01/parking_01.ino` (bản chuyển từ ThingsBoard sang MQTT của Smart Campus, web báo FW 2.2.0).
- **Phạm vi:** chỉ phần **parking-01 · Giữ xe (RFID)**. Không đụng tới parking-02 (cháy và khí) hay hồ bơi, vườn, lớp học.
- **Cách đọc:** phần còn phải làm nằm ở **mục 1.1** và **mục 12 (Live Telemetry)**. Các mục có dấu ✅ đã làm xong, giữ lại để tra cứu.
- File này thay cho `Yeu_cau_web_SmartParking1.md` (23/12). File cũ có chỗ không còn đúng: nói chưa có code FW 2.1.0 và web chưa nhận được dữ liệu.

---

## 1. Tóm tắt

### 1.1 Còn phải làm

| # | Việc | Ai làm | Ưu tiên | Xem mục |
|---|---|---|---|---|
| 1 | Live Telemetry: cột Thời gian của parking-01 vẫn trống | Web | **Cao** | 12.3 |
| 2 | Live Telemetry: thêm ánh sáng, số xe, cảm biến cổng, đèn, còi | Web | **Cao** | 12.2 |
| 3 | Live Telemetry: lưu lịch sử để vẽ biểu đồ | Backend | **Cao** | 12.4 |
| 4 | Lượt gửi xe bị lệch, "Đang gửi" mãi | Web + Backend | **Cao** | 4.7 |
| 5 | Live Telemetry: bỏ cột Kết quả, ghi rõ giờ của dữ liệu cũ | Web | Vừa | 12.3 |
| 6 | Bấm thử các nút mới khi mạch trực tuyến | Cả nhóm | **Cao** | 10 |
| 7 | Dọn phần barie còn sót trong code mạch | ESP32 | Thấp | 5.1 |

### 1.2 Đã làm

"Đã có" nghĩa là đã thấy trên web hoặc trong code. Mạch đang ngoại tuyến nên các nút bị khóa, **chưa bấm thử được**.

| Việc | Tình trạng |
|---|---|
| Đăng ký thẻ, xóa thẻ, danh sách thẻ (4/50) | ✅ Đã có, cần thử với mạch |
| Nút Đổi màn, Xin chào, Bãi xe, Ánh sáng, Bật còi | ✅ Đã có, cần thử với mạch |
| Cấu hình 5 thông số | ✅ Đã có, cần thử với mạch |
| Lịch sử 4 cột, tìm kiếm, lọc ngày, xuất CSV | ✅ Đã có |
| Giờ vào, giờ ra ở trang Smart Parking, đúng giờ Việt Nam | ✅ Đã có |
| Sức chứa 3 chỗ, số xe khớp với LCD (1 / 3) | ✅ Đã sửa |
| Gửi bù khi mất mạng (hai dòng thoát sớm) | ✅ Đã sửa trong code, cần thử tắt WiFi |
| Xóa barie, doanh thu, khuôn mặt, họ tên/MSSV khỏi trang Smart Parking | ✅ Đã xóa |
| Ô "Từ chối" luôn bằng 0 | ✅ Đã bỏ ô này |
| Chữ ThingsBoard trên LCD | ✅ Đã đổi |

---

## 2. So sánh chức năng: final.ino và web hiện tại

✅ có · ⚠️ có nhưng thiếu · ❌ chưa có

| Chức năng trong `final.ino` | `parking_01.ino` | Trang Smart Parking | Trang Live Telemetry |
|---|---|---|---|
| Giờ vào, giờ ra | ✅ | ✅ | ❌ cột trống |
| Biển số, mã RFID | ✅ | ✅ | ✅ |
| Đăng ký, xóa, danh sách thẻ | ✅ | ✅ chưa thử | Không cần |
| Đổi màn, bật còi, cấu hình từ xa | ✅ | ✅ chưa thử | Không cần |
| Nội dung 4 dòng LCD | ✅ | ✅ | Không cần |
| Số xe / chỗ trống / sức chứa | ✅ | ✅ | ❌ |
| Cường độ sáng, mức sáng | ✅ | ✅ số hiện tại | ❌ |
| Cảm biến cổng vào, cổng ra | ✅ | ✅ số hiện tại | ❌ |
| Đèn xanh, đèn đỏ, còi | ✅ | ✅ số hiện tại | ❌ |
| Biểu đồ theo thời gian | Đã gửi dữ liệu | ❌ | ❌ |

---

## 3. Phần thiếu ở lần kiểm tra 1 (nay đã có)

> Mô tả "hiện tại" trong mục 3, 4, 5 là của **lần kiểm tra 1**. Dùng các yêu cầu ở đây để đối chiếu khi thử nút với mạch.

### 3.1 Đăng ký thẻ ✅ đã có, cần thử với mạch

**Cách hoạt động:**

1. Che cảm biến cổng, quẹt thẻ chưa đăng ký.
2. Mạch báo "The la", kêu còi, giữ mã thẻ làm **thẻ chờ đăng ký**.
3. Web tự điền mã thẻ đó vào ô **Mã RFID**.
4. Người quản lý nhập **Biển số**, bấm **Đăng ký**.
5. Mạch lưu thẻ vào bộ nhớ, LCD hiện `DK OK`, gửi kết quả về web.
6. Web hiện thông báo và thêm thẻ vào danh sách.

**Giao diện cần có:**

| Thành phần | Yêu cầu |
|---|---|
| Ô Mã RFID | Tự điền thẻ vừa quẹt, vẫn cho gõ tay. Chưa có thẻ thì ghi "Hãy quẹt thẻ cần đăng ký" |
| Ô Biển số | Gợi ý mẫu `51K - 12345` |
| Nút Đăng ký | Khóa khi mạch ngoại tuyến, khi đang chờ kết quả, hoặc khi còn ô trống |
| Dòng kết quả | Xanh khi thành công, đỏ khi lỗi |

**Quy tắc biển số** (giống hàm `chuanHoaBienSo()`): 2 số + 1 chữ, dấu gạch, 5 số.

| Người dùng nhập | Kết quả |
|---|---|
| `51K - 12345`, `51k-12345`, `51K-123.45` | Nhận, lưu thành `51K - 12345` |
| `51K12345` (thiếu gạch) | Báo sai |
| `51KA-12345`, `51K-1234` | Báo sai |

**Các kết quả phải hiện trên web:**

| Mã | Ý nghĩa | Câu hiện trên web |
|---|---|---|
| `DK_OK` | Thành công | Đã đăng ký thẻ 251169E0, biển số 49G - 98645 |
| `DK_SAI` | Sai mẫu biển số | Biển số sai, nhập theo dạng 51K - 12345 |
| `DK_LOI` | Chưa quẹt thẻ, hoặc đã đủ 50 thẻ | Theo nội dung mạch gửi về |
| Quá 8 giây không trả lời | Mạch mất mạng | Mạch không phản hồi, hãy thử lại |

**Lưu ý:** đăng ký một mã thẻ **đã có** thì mạch cập nhật biển số mới. Web nên hỏi lại trước khi ghi đè.

**Vì sao không dùng trang "Hồ sơ Sinh viên & Nhân sự":** trang đó chỉ lưu vào cơ sở dữ liệu của web, không gửi xuống mạch. Thẻ thêm ở đó khi quẹt vẫn bị báo thẻ lạ. Ngoài ra form bắt buộc nhập họ tên và MSSV, trong khi bãi xe chỉ cần mã thẻ và biển số.

### 3.2 Xóa thẻ ✅ đã có, cần thử với mạch

| Yêu cầu | Chi tiết |
|---|---|
| Vị trí | Nút **Xóa** ở mỗi dòng của danh sách thẻ, không bắt gõ lại mã |
| Xác nhận | "Xóa thẻ 251169E0 (49G - 98645)? Xe này sẽ không vào bãi được nữa." |
| Xe đang trong bãi | **Không cho xóa**, báo "Xe đang trong bãi, cho xe ra trước" |
| Thành công | `XOA_OK`: dòng biến mất, LCD hiện `DA XOA` |
| Thẻ không tồn tại | `XOA_LOI`: báo lỗi, tải lại danh sách |

Lý do chặn xóa khi xe còn trong bãi: `final.ino` hiện vẫn cho xóa. Khi đó xe không quẹt ra được nữa (thành thẻ lạ), còn web ghi xe ở trong bãi mãi.

Xóa thẻ **không** xóa lịch sử ra vào cũ.

### 3.3 Danh sách thẻ đã đăng ký ✅ đã có, cần thử với mạch

| STT | Biển số | Mã RFID | Trạng thái | Thao tác |
|---|---|---|---|---|
| 1 | 49G - 98645 | 251169E0 | Trong bãi | Xóa (khóa) |
| 2 | 65A - 56512 | 212E5526 | Ngoài bãi | Xóa |

- Tiêu đề ghi số lượng: **Thẻ đã đăng ký (2/50)**. Mạch lưu tối đa 50 thẻ.
- Dữ liệu lấy từ **mạch**, vì mạch là nơi quyết định thẻ có hợp lệ hay không.
- Tự cập nhật sau mỗi lần đăng ký, xóa, xe vào, xe ra.

### 3.4 Nút nhấn trên phần mềm ✅ đã có, cần thử với mạch

Trên mạch có **một nút nhấn** (chân G21), dùng để đổi màn LCD: XIN CHÀO → BÃI XE → ÁNH SÁNG → XIN CHÀO. Màn vừa chọn được giữ 30 giây rồi tự về XIN CHÀO.

Web đã hiện đúng nội dung LCD, nhưng ghi "Màn tự chuyển khi nhấn nút trên thiết bị", tức là vẫn phải ra tận mạch để bấm.

**Cần thêm ngay dưới khung LCD:**

| Nút trên web | Tác dụng | Lệnh gửi |
|---|---|---|
| **Đổi màn** | Giống hệt nút trên mạch, sang màn kế tiếp | `screen`, `page: "next"` |
| **Xin chào** | Tới thẳng màn 1 | `screen`, `page: 1` |
| **Bãi xe** | Tới thẳng màn 2 | `screen`, `page: 2` |
| **Ánh sáng** | Tới thẳng màn 3 | `screen`, `page: 3` |
| **Bật còi** (ưu tiên thấp) | Kêu một tiếng để thử | `buzzer` |

**Yêu cầu:**
- Nút của màn đang hiện được tô đậm, theo `summary.lcd.page`.
- Bấm trên web có tác dụng giống bấm trên mạch: có tiếng bíp, giữ 30 giây.
- Nút trên mạch **vẫn dùng được**, hai cách chạy song song.
- Khóa các nút khi mạch ngoại tuyến.
- Khi có xe che cảm biến, mạch luôn ưu tiên màn BÃI XE. Bấm màn khác lúc này sẽ bị kéo về ngay. Đây là đúng thiết kế, web nên ghi chú một dòng.

### 3.5 Cấu hình mạch (ưu tiên vừa) ✅ đã có, cần thử với mạch

ThingsBoard có form này, web chưa có:

| Tên trên web | Khóa | Giới hạn | Mặc định |
|---|---|---|---|
| Ngưỡng tối (%) | `nguong_sang` | 5 – 95 | 30 |
| Mức thay đổi để hiện màn ánh sáng (%) | `nguong_doi` | 2 – 50 | `final.ino`: 5, `parking_01.ino`: 10 |
| Thời gian hiện màn ánh sáng (giây) | `tg_hien_sang` | 1 – 60 | 5 |
| Thời gian giữ màn bãi xe (giây) | `tg_giu_bai` | 1 – 60 | 5 |
| Còi ban đêm | `coi_dem` | bật / tắt | bật |

Web phải chặn số ngoài giới hạn. Nếu gửi 0, mạch tự ép về mức nhỏ nhất và màn hình sẽ nhảy bất thường.

---

## 4. Phần CẦN SỬA

### 4.1 Bảng lịch sử ra vào ✅ đã sửa

**Hiện tại có 8 cột:** Thời gian (trống), Biển số, Họ tên (N/A), MSSV (N/A), RFID, Chiều, Khuôn mặt (Không), Kết quả.

**Cần còn đúng 4 cột, mỗi lượt gửi xe một dòng:**

| Giờ vào | Giờ ra | Biển số | Mã RFID |
|---|---|---|---|
| 14:25:17 25/12/2026 | Đang gửi | 49G - 98645 | 251169E0 |
| 14:18:43 25/12/2026 | 14:23:42 25/12/2026 | 49G - 98645 | 251169E0 |
| 13:31:44 25/12/2026 | Đang gửi | 65A - 56512 | 212E5526 |
| 13:31:08 25/12/2026 | 13:31:18 25/12/2026 | 65A - 56512 | 212E5526 |

(Số liệu trên là dữ liệu thật máy chủ đang có.)

**Cách ghép dòng từ `GET /api/parking/logs`:**

- Bản ghi `event = "exit"`: lấy `entry_time` làm Giờ vào, `exit_time` làm Giờ ra.
- Bản ghi `event = "entry"` mà `exit_time` rỗng: xe đang gửi, cột Giờ ra ghi "Đang gửi".
- Bản ghi `event = "entry"` đã có `exit_time`: **bỏ qua**, vì đã nằm trong dòng `exit`.
- Bản ghi `exit` không có `entry_time`: Giờ vào ghi "Không rõ".
- Chỉ lấy `auth_result = "granted"`.
- Xếp lượt mới nhất lên đầu.

**Bộ lọc:** giữ ô tìm theo biển số/RFID, thêm chọn ngày. Bỏ lọc "Mọi kết quả" và "Vào & Ra".
**Xuất CSV:** cũng chỉ 4 cột như bảng.

### 4.2 Lỗi cột Thời gian trống ⚠️ còn ở trang Live Telemetry

> Lần 2: trang Smart Parking đã đúng giờ. Trang Live Telemetry (chỗ số 4 bên dưới) **vẫn trống**, xem mục 12.3.

**Nguyên nhân (đã kiểm tra dữ liệu thật):** trang web đọc trường `recorded_at`, nhưng API bãi xe **không trả về** trường này. API trả về `event_time`, `entry_time`, `exit_time`, và cả ba đều có giá trị đúng.

Lỗi này làm hỏng cùng lúc 4 chỗ:
1. Cột Thời gian ở bảng lịch sử.
2. Dòng giờ ở "Dòng sự kiện bãi xe".
3. Biểu đồ "Lượt xe VÀO/RA theo giờ", nên luôn báo "Chưa có dữ liệu".
4. Bảng lịch sử parking-01 ở trang Live Telemetry.

**Cách sửa:** web đổi `recorded_at` thành `event_time` (hoặc `entry_time` / `exit_time`) ở phần bãi xe.

**⚠️ Phải sửa kèm múi giờ, nếu không sẽ lệch 7 tiếng:**
- Mạch gửi giờ **Việt Nam** không kèm múi giờ: `2026-12-25T14:25:17`.
- Hàm hiện giờ của web tự hiểu giờ không có múi là giờ **quốc tế (UTC)** rồi cộng 7. Kết quả sẽ hiện 21:25 thay vì 14:25.
- **Nên làm:** backend trả các giờ này kèm `+07:00`, ví dụ `2026-12-25T14:25:17+07:00`. Chỉ áp dụng cho `event_time`, `entry_time`, `exit_time` của bãi xe. Các trường `last_seen`, `updated_at` đang là UTC và đang hiện đúng, **không đổi**.

### 4.3 Sức chứa sai ✅ đã sửa

- Web: 2 xe / **200 chỗ**, 1,0%, "Bãi xe thoáng".
- Mạch cùng lúc đó: **BÃI ĐẦY**, 3 xe / 3 chỗ.

**Sửa:** backend lấy sức chứa từ mạch. Mạch đã gửi `totalSlots = 3` trong topic `campus/parking/lcd`. API cũng đã trả `lcd.occupied = 3`, `lcd.available = 0`, cộng lại là 3 chỗ. Sửa xong thì phần trăm, biểu đồ và cảnh báo "sắp đầy" sẽ tự đúng.

### 4.4 Web thiếu một xe so với mạch ✅ đã sửa code, cần thử

> Lần 2: hai dòng thoát sớm đã được bỏ, web và LCD cùng báo 1 xe / 3 chỗ. Cần thử tắt WiFi rồi quẹt thẻ (mục 10, số 11).

- Mạch đếm **3 xe**, web chỉ có **2 xe** (49G - 98645 và 65A - 56512).
- Web cũng có lượt 49G - 98645 ra lúc 14:17, ghi chú "gửi 1h1p", nhưng **không có lượt vào** tương ứng.

**Nguyên nhân khả năng cao nhất:** lượt vào xảy ra lúc mạch mất kết nối MQTT và bị mất luôn. `parking_01.ino` có sẵn hàng chờ gửi bù, nhưng hai hàm sau lại thoát sớm nên hàng chờ **không bao giờ được dùng**:

- `publishAlert()`, dòng 371: `if (!mqtt.connected()) return;`
- `publishEntryExit()`, dòng 384: `if (!mqtt.connected()) return;`

**Sửa:**
- Xóa đúng hai dòng trên. Hàm `publishOrQueue()` ở dưới sẽ tự gửi ngay hoặc giữ lại gửi bù.
- Hàng chờ chỉ giữ 16 sự kiện và mất khi rút điện. Vì vậy ô "Xe trong bãi" nên lấy số của **mạch** (`lcd.occupied`), không tự đếm từ lịch sử.
- Danh sách "Xe đang ở trong bãi" lấy từ danh sách thẻ ở mục 3.3 (các thẻ có `inside = true`), khi đó sẽ hiện đủ 3 xe.

### 4.5 Ô "Từ chối" luôn bằng 0 ✅ đã bỏ ô này

Web chỉ đếm bản ghi có `auth_result = "denied"`, còn mạch báo thẻ lạ và bãi đầy qua **cảnh báo**, không qua bản ghi đó.

**Sửa ở backend:** `denied_today` = số cảnh báo `PARKING_UNKNOWN_CARD` + `PARKING_FULL` của parking-01 trong ngày. Không cần sửa mạch. Nếu cảnh báo bị gộp để chống trùng thì phải đếm trước khi gộp.

### 4.6 Chữ trên LCD còn nhắc tới ThingsBoard ✅ đã sửa

LCD rộng 20 ký tự nên câu mới không được dài hơn 20.

| Đang ghi | Đổi thành | Số ký tự |
|---|---|---|
| `Nhap bien so tren TB` | `Nhap bien so o Web` | 18 |
| `[TB:OK]` / `[TB:--]` | `[MQ:OK]` / `[MQ:--]` | 7 |

### 4.7 Lượt gửi xe bị lệch ❌ cần sửa

Thấy ở lần kiểm tra 2, lúc 16:10:

| Xe | Danh sách thẻ (từ mạch) | Bảng lịch sử | Vấn đề |
|---|---|---|---|
| `65A - 32156` (C19C8819) | Trong bãi | Không có dòng nào | Web **thiếu lượt vào** |
| `65A - 56512` (212E5526), vào 13:31:44 | Thẻ 212E5526 đang ngoài bãi | "Đang gửi" | Web **thiếu lượt ra**, dòng này treo mãi |

Thẻ 212E5526 sau đó đã có lượt mới: vào 15:27:18, ra 15:27:36. Nay thẻ mang biển số `51H - 56412`.

Chưa xác định được nguyên nhân. Có thể là lượt bị mất trước khi mạch được nạp bản có gửi bù.

**Cách xử lý đề xuất:**
- Một lượt "Đang gửi" mà **cùng mã thẻ** đã có lượt mới hơn, hoặc danh sách thẻ báo `inside = false`: ghi Giờ ra là **"Không rõ"**, không ghi "Đang gửi".
- Thẻ có `inside = true` mà không có lượt vào: thêm dòng với Giờ vào "Không rõ", Giờ ra "Đang gửi".
- So theo **mã thẻ**, không so theo biển số, vì biển số có thể được đăng ký lại.
- Số xe trong bãi tiếp tục lấy từ mạch, không đếm từ lịch sử.

---

## 5. Phần CẦN XÓA

### 5.1 Barie (mạch không có servo hay động cơ) ✅ web đã xóa, code mạch còn sót

> Lần 2: trang Smart Parking không còn chữ "barie", mạch không còn nhận lệnh `gate` từ web và bản tin vào/ra không còn trường `barrier`. Còn sót `espnow_apply_gate()` trong `parking_01.ino` và lời gọi trong `espnow_link.cpp`. Không ảnh hưởng người dùng, dọn sau cũng được. Chưa kiểm tra backend.

Hiện bấm "Mở barie" chỉ làm đèn xanh sáng 3 giây và kêu còi, không có cổng nào mở.

| Nơi | Xóa hoặc sửa |
|---|---|
| Trang Smart Parking | Xóa 3 nút **Mở barie**, **Đóng barie**, **Từ chối** |
| Tiêu đề thẻ "Barie & công suất bãi" | Đổi thành "Công suất bãi" |
| Mô tả đầu trang "Giám sát barie (node parking-01 / parking-02)…" | Đổi thành "Quản lý thẻ RFID, số chỗ trống và lịch sử xe ra vào" |
| Dòng cảnh báo "lệnh barie có thể không tới được thiết bị" | Đổi thành "Mạch đang ngoại tuyến, chưa gửi được lệnh" |
| Backend | Bỏ `POST /api/parking/control` (chỉ dùng cho barie) |
| `parking_01.ino` | Bỏ xử lý lệnh `gate`, biến `gateFlashOpen`, `gateFlashUntil` ở phần barie |
| Bản tin vào/ra | Bỏ `"barrier": "open"`. Kiểm tra backend có bắt buộc trường này không trước khi bỏ |

**⚠️ Không được xóa nhầm:**
- Chữ "Barie / cổng" trong nhật ký lệnh của trang Master: **hồ bơi** cũng dùng lệnh `gate`.
- Hàm `espnow_apply_buzzer()`: dùng để kêu còi ở bãi xe khi parking-02 báo cháy. Hàm này cũng đang dùng `gateFlash...` để bật đèn đỏ, nên khi bỏ biến phải giữ lại phần đèn đỏ này (đổi tên, ví dụ `denBaoDen`).
- `espnow_apply_gate()` được gọi trong `espnow_link.cpp` (lệnh `ECMD_PUMP`). Xóa thì phải xóa cả hai nơi, nếu không sẽ lỗi biên dịch.

### 5.2 Các phần khác không có trong đồ án ✅ đã xóa

| Phần trên web | Lý do xóa |
|---|---|
| **Doanh thu hôm nay: 333** | Mạch không tính tiền. Số này do backend tự nhân theo giờ gửi |
| Cột **Khuôn mặt** | Không có camera, luôn ghi "Không" |
| Cột **Họ tên**, **MSSV/Mã NV** | Bãi xe chỉ quản lý thẻ và biển số, luôn ghi N/A |
| Cột **Chiều**, **Kết quả** | Đã có Giờ vào / Giờ ra |
| Nhãn **unknown: 2** | Loại người dùng, không có ý nghĩa với bãi xe |
| **Danh sách người dùng nhanh** | Toàn dữ liệu mẫu, không liên quan thẻ trong mạch |
| Dấu "—" dưới biển số ở "Xe đang ở trong bãi" | Chỗ của họ tên, thay bằng mã RFID và giờ vào |

### 5.3 Phần bị trùng, nên gộp ✅ đã gộp

- Tỉ lệ sử dụng bãi đang hiện **4 lần**: vòng tròn, biểu đồ phân bố, thanh tỷ lệ, thanh công suất. Giữ **1**.
- "Dòng sự kiện bãi xe" trùng nội dung với bảng lịch sử. Bỏ sau khi bảng đã hiện giờ.

---

## 6. Bố cục trang đề xuất cho parking-01

```text
┌──────────────────────────────────────────────────────────────┐
│ Smart Parking                                     [Làm mới]  │
│ Quản lý thẻ RFID, số chỗ trống và lịch sử xe ra vào          │
├───────────────┬───────────────┬──────────────┬───────────────┤
│ Xe trong bãi  │ Còn trống     │ Vào hôm nay  │ Ra hôm nay    │
│ 3 / 3 (ĐẦY)   │ 0             │ 4            │ 3             │
├───────────────┴───────────────┼──────────────┴───────────────┤
│ MÀN HÌNH LCD 20x4             │ ĐĂNG KÝ THẺ                  │
│ ┌──────────────────────┐      │ Mã RFID  [ tự điền khi quẹt ]│
│ │TRANG THAI: BAI DAY!  │      │ Biển số  [ 51K - 12345      ]│
│ │Dang gui: 3 xe        │      │               [ Đăng ký ]    │
│ │                      │      │ Đã đăng ký thẻ ...           │
│ │Moi dua xe vao cong   │      │                              │
│ └──────────────────────┘      │                              │
│ [Đổi màn] [Xin chào]          │                              │
│ [Bãi xe] [Ánh sáng]           │                              │
│ Ánh sáng: 70% · SANG          │                              │
├───────────────────────────────┴──────────────────────────────┤
│ THẺ ĐÃ ĐĂNG KÝ (2/50)                                        │
│ STT | Biển số | Mã RFID | Trạng thái | [Xóa]                 │
├──────────────────────────────────────────────────────────────┤
│ LỊCH SỬ RA VÀO         [Tìm biển số/RFID] [Ngày] [Xuất CSV]  │
│ Giờ vào | Giờ ra | Biển số | Mã RFID                         │
└──────────────────────────────────────────────────────────────┘
```

Phần cảnh báo cháy và khí của parking-02 giữ nguyên, đặt bên dưới hoặc tách tab riêng.

---

## 7. Quy ước dữ liệu giữa web và mạch

`parking_01.ino` hiện đã dùng đúng các tên lệnh và topic dưới đây, kèm thêm topic `campus/parking/config` (retain) để gửi cấu hình đang dùng.

### 7.1 Lệnh web gửi xuống mạch

Dùng API **đã có sẵn**: `POST /api/nodes/parking-01/command` (cần đăng nhập). Backend chuyển lệnh tới topic `campus/control/parking-01`.

Web gửi:

```json
{
  "cmd": "register_card",
  "reason": "Dang ky the tu web",
  "params": {
    "request_id": "web-001",
    "uid": "251169E0",
    "plate": "49G - 98645"
  }
}
```

Mạch nhận (các trường trong `params` được đưa ra ngoài, giống lệnh `pump` của vườn):

```json
{
  "node_id": "parking-01",
  "cmd": "register_card",
  "request_id": "web-001",
  "uid": "251169E0",
  "plate": "49G - 98645"
}
```

| `cmd` | Tham số | Thay cho RPC trong `final.ino` |
|---|---|---|
| `register_card` | `uid` (bỏ trống = thẻ vừa quẹt), `plate` | `registerCard` |
| `delete_card` | `uid` | `removeCard` |
| `screen` | `page`: 1, 2, 3 hoặc `"next"` | `setScreen` |
| `config` | 5 khóa ở mục 3.5 | `setConfig` |
| `buzzer` | không có | `triggerBuzzer` |
| `reboot` | không có | Trang Master **đã có nút này** nhưng mạch đang bỏ qua lệnh |

### 7.2 Mạch gửi lên web (2 topic mới)

**`campus/parking/cards`** (retain): gửi khi vừa kết nối và sau mỗi lần đăng ký, xóa, vào, ra, quẹt thẻ lạ.

```json
{
  "node_id": "parking-01",
  "pending_uid": "A1B2C3D4",
  "max_cards": 50,
  "cards": [
    {"uid": "251169E0", "plate": "49G - 98645", "inside": true},
    {"uid": "212E5526", "plate": "65A - 56512", "inside": false}
  ]
}
```

**`campus/parking/ack`** (không retain): kết quả của lệnh đăng ký/xóa.

```json
{
  "node_id": "parking-01",
  "request_id": "web-001",
  "result": "SUCCESS",
  "code": "DK_OK",
  "message": "Đã đăng ký thẻ 251169E0 – biển số 49G - 98645"
}
```

`result` là `SUCCESS` hoặc `FAILED`.

### 7.3 Backend cần thêm

> Danh sách của lần 1. Web đã hiện thẻ, sức chứa và giờ nên phần lớn đã có. Chưa xem được code backend, nhóm backend tự đánh dấu. Việc mới cho biểu đồ ở mục 12.4.

- [ ] Xử lý topic `campus/parking/cards`, lưu bản mới nhất.
- [ ] `GET /api/parking/cards`: trả danh sách thẻ và thẻ đang chờ.
- [ ] Xử lý `campus/parking/ack`, đẩy lên web qua WebSocket (ví dụ `parking.ack`).
- [ ] Đẩy WebSocket `parking.cards` khi danh sách đổi.
- [ ] Lấy sức chứa và số xe từ mạch (mục 4.3, 4.4).
- [ ] Trả giờ bãi xe kèm `+07:00` (mục 4.2).
- [ ] Tính lại `denied_today` (mục 4.5).
- [ ] Các lệnh đăng ký, xóa, cấu hình phải yêu cầu đăng nhập có quyền điều khiển.

---

## 8. Phần cần sửa trong parking_01.ino ✅ đã có trong code

> Lần 2: Bước 1 đến 6 đã có trong `parking_01.ino`, trừ phần dọn barie. **Không dán lại** code mẫu này. Giữ lại để tra cứu.

> Code mẫu ở Bước 1 đến 5, cùng ba việc đầu của Bước 6, đã **biên dịch được** trên một bản sao (ESP32 core 3.3.12, chiếm 85% bộ nhớ chương trình), nhưng **chưa nạp thử lên mạch**. Phần bỏ barie, đổi chữ LCD và gửi cấu hình chưa làm thử. Nên sao lưu `parking_01.ino` trước khi sửa.

**Bước 1. Thêm topic và biến** (cạnh các `#define TOPIC_...`):

```cpp
#define TOPIC_CARDS     "campus/parking/cards"
#define TOPIC_ACK       "campus/parking/ack"
String ackId;                            // request_id của lệnh web đang xử lý
```

**Bước 2. Hai hàm gửi mới** (đặt trước `sendEvent()`):

```cpp
void guiDanhSachThe() {
  if (!mqtt.connected()) return;
  DynamicJsonDocument d(8192);
  d["node_id"] = NODE_ID;
  d["pending_uid"] = uidCho;
  d["max_cards"] = MAX_XE;
  JsonArray a = d.createNestedArray("cards");
  for (int i = 0; i < soXe; i++) {
    JsonObject o = a.createNestedObject();
    o["uid"] = xe[i].uid;
    o["plate"] = xe[i].bienSo;
    o["inside"] = xe[i].trongBai;
  }
  String p; serializeJson(d, p);
  mqtt.publish(TOPIC_CARDS, p.c_str(), true);
}

void guiAck(bool ok, const String& code, const String& msg) {
  if (!ackId.length()) return;           // không phải lệnh từ web
  StaticJsonDocument<512> d;
  d["node_id"] = NODE_ID;
  d["request_id"] = ackId;
  d["result"] = ok ? "SUCCESS" : "FAILED";
  d["code"] = code;
  d["message"] = msg;
  String p; serializeJson(d, p);
  guiMQTT(TOPIC_ACK, p);
  ackId = "";
}
```

**Bước 3. Cuối hàm `sendEvent()`** thêm:

```cpp
  if (ev.startsWith("DK_") || ev.startsWith("XOA_")) guiAck(ev.endsWith("_OK"), ev, tb);
  guiDanhSachThe();
```

**Bước 4. Tách phần đổi màn** để nút trên mạch và nút trên web dùng chung (đặt trước `onMqttMessage()`):

```cpp
void xemManHinh(int mh) {
  xemTayDen = millis() + TG_XEM_TAY * 1000UL;
  if (mh == MH_ANH_SANG) pctTruoc = pctMoc = pctHT;
  doiManHinh(mh, TG_XEM_TAY);
  tic();
}
```

Hàm `docNut()` rút gọn còn:

```cpp
void docNut() {
  if (!coNhan) return;
  coNhan = false;
  xemManHinh((manHinh + 1) % SO_MH);
}
```

**Bước 5. Trong `onMqttMessage()`**, thay toàn bộ đoạn từ `if (cmd != "gate") return;` đến hết hàm bằng:

```cpp
  if (cmd == "register_card") {
    ackId = doc["request_id"] | "";
    String uid = doc["uid"] | "", plate = doc["plate"] | "";
    xuLyDangKy(uid.length() ? uid : uidCho, plate);
  } else if (cmd == "delete_card") {
    ackId = doc["request_id"] | "";
    String uid = normUid(doc["uid"] | "");
    int i = timThe(uid);
    if (i >= 0 && xe[i].trongBai) guiAck(false, "XOA_TRONG_BAI", "Xe đang trong bãi, cho xe ra trước");
    else xuLyXoa(uid);
  } else if (cmd == "screen") {
    int p = doc["page"].is<int>() ? doc["page"].as<int>() : 0;
    if (p >= 1 && p <= SO_MH) xemManHinh(p - 1);
    else if (doc["page"] == "next") xemManHinh((manHinh + 1) % SO_MH);
  } else if (cmd == "config") {
    apCauHinh(doc.as<JsonVariant>());
  } else if (cmd == "buzzer") {
    beep(2000, 300);
  } else if (cmd == "reboot") {
    ESP.restart();
  }
}
```

**Bước 6. Các chỗ nhỏ còn lại:**

- [x] Trong `reconnectMQTT()`, sau `publishHeartbeat();` thêm `guiDanhSachThe();`
- [x] Trong `setup()`, đổi `mqtt.setBufferSize(2048)` thành `mqtt.setBufferSize(6144)`. Danh sách 50 thẻ dài khoảng 2900 byte, không tăng thì gửi không đi.
- [x] Xóa hai dòng thoát sớm ở `publishAlert()` và `publishEntryExit()` (mục 4.4).
- [x] Đổi chữ trên LCD (mục 4.6).
- [ ] (còn sót) Bỏ phần barie, giữ còi báo cháy (mục 5.1).
- [x] Hàm `guiCauHinh()` gửi 5 thông số lên web.

**Khác biệt còn lại giữa hai bản code, bạn tự quyết có đưa sang không:**

| Nội dung | `final.ino` | `parking_01.ino` |
|---|---|---|
| Đèn LED ở G2 sáng theo cường độ ánh sáng | Có | Không |
| `nguong_doi` mặc định | 5 | 10 |
| Tránh thử lại kết nối khi đang bấm nút (nút nhạy hơn) | Có | Không |
| Tốc độ Serial | 115200 | 9600 |

---

## 9. Thứ tự làm

1. **Web:** sửa cột Thời gian và bỏ cột Kết quả ở Live Telemetry (12.3).
2. **Web:** thêm các ô số hiện tại cho parking-01 (12.2). Dữ liệu đã có ở trang Smart Parking.
3. **Bật mạch, thử lần lượt** mục 10.
4. **Backend:** lưu lịch sử ánh sáng và số xe (12.4), sau đó **Web** vẽ biểu đồ.
5. **Web + Backend:** xử lý lượt bị lệch (4.7).
6. **ESP32:** dọn phần barie còn sót (5.1), nếu còn thời gian.

---

## 10. Kiểm tra khi làm xong

| # | Thao tác | Kết quả đúng |
|---|---|---|
| 1 | Che cổng vào, quẹt thẻ mới | Mã thẻ tự hiện trong ô đăng ký trên web |
| 2 | Nhập `51K12345`, bấm Đăng ký | Web báo sai mẫu, thẻ chờ vẫn còn |
| 3 | Nhập `51k-12345`, bấm Đăng ký | Web báo thành công, danh sách có `51K - 12345`, LCD hiện `DK OK` |
| 4 | Quẹt thẻ đó ở cổng vào | Lịch sử có dòng mới: đúng giờ Việt Nam, Giờ ra ghi "Đang gửi" |
| 5 | Bấm Xóa khi xe còn trong bãi | Bị chặn, có thông báo |
| 6 | Quẹt thẻ ở cổng ra | **Cùng dòng đó** được điền Giờ ra, không sinh thêm dòng |
| 7 | Bấm Xóa thẻ, xác nhận | Thẻ biến mất. Quẹt lại thì báo thẻ lạ |
| 8 | Bấm "Đổi màn" trên web | LCD thật và LCD trên web cùng đổi, có tiếng bíp |
| 9 | Bấm nút trên mạch | Vẫn đổi màn, web cập nhật theo |
| 10 | Cho đủ 3 xe vào | Web hiện 3/3, ĐẦY, 100% |
| 11 | Tắt WiFi, quẹt một lượt vào, bật lại WiFi (không rút điện) | Lượt đó xuất hiện trên web với giờ lúc quẹt |
| 12 | Rút điện mạch, chờ hơn 90 giây | Web báo ngoại tuyến, các nút bị khóa |
| 13 | Tìm chữ "barie" trên trang Smart Parking | Không còn (✅ đã đạt ở lần 2) |
| 14 | Mở Live Telemetry, chọn parking-01 | Cột Thời gian có giờ, trùng với trang Smart Parking |
| 15 | Che cảm biến ánh sáng khoảng 10 giây | Ô ánh sáng giảm, biểu đồ có điểm mới |
| 16 | Cho một xe vào rồi ra | Ô số xe tăng rồi giảm, biểu đồ có bậc lên và xuống |
| 17 | Che cảm biến cổng vào | Ô "Cổng vào" đổi thành "Có xe" |
| 18 | Chọn 1 / 6 / 24 / 72 giờ | Biểu đồ đổi đúng khoảng thời gian |
| 19 | Tắt mạch hơn 90 giây | Live Telemetry ghi "Ngoại tuyến" và "Dữ liệu lúc ..." |

---

## 11. Phần đã đạt, giữ nguyên

- Trạng thái trực tuyến, IP, firmware, RSSI của parking-01.
- Khung LCD 20x4 đồng bộ từ mạch, cường độ và mức ánh sáng.
- Số lượt vào/ra trong ngày (đúng với các lượt mà web nhận được).
- Cảnh báo thẻ lạ, bãi đầy, trời sáng/tối gửi về Trung tâm Cảnh báo (theo code, chưa thử trực tiếp trong lần kiểm tra này).

---

## 12. Live Telemetry cho parking-01

### 12.1 Hiện tại

Các node vườn, lớp học, hồ bơi nằm chung trang này. Vườn có đồng hồ đo, biểu đồ, ô **Telemetry key** và ô **Khoảng thời gian**. Chọn **parking-01** thì chỉ còn một bảng "Lịch sử bãi xe (20 bản ghi mới nhất)", cột Thời gian toàn dấu "—".

**Mạch không cần sửa gì.** Các số bên dưới đã được gửi sẵn.

### 12.2 Cần bổ sung

Nguồn: topic `campus/parking/lcd` (retain), gửi khi có thay đổi (kiểm tra mỗi 0,5 giây) hoặc ít nhất mỗi 30 giây.

| Mục trên web | Trường | Giá trị | Cách hiện |
|---|---|---|---|
| Cường độ ánh sáng | `anhSang` | 0 – 100 (%) | Đồng hồ đo + biểu đồ đường |
| Mức sáng | `mucSang` | Chữ, ví dụ `SANG` | Chữ dưới đồng hồ |
| Trời sáng / tối | `coAnhSang` | 1 / 0 | Nhãn "Có sáng" / "Trời tối" |
| Xe trong bãi | `occupied` | 0 – 3 | Ô số "1 / 3" + biểu đồ bậc thang |
| Còn trống | `available` | 0 – 3 | Ô số |
| Sức chứa | `totalSlots` | 3 | Dùng làm mẫu số, không ghi cứng trên web |
| Số thẻ đã đăng ký | `registeredCards` | 0 – 50 | Ô số nhỏ |
| Cổng vào / Cổng ra | `irVao`, `irRa` | 1 / 0 | "Có xe" / "Trống" |
| Đèn xanh / Đèn đỏ | `ledXanh`, `ledDo` | 1 / 0 | "Sáng" / "Tắt" |
| Còi | `coi` | 1 / 0 | "Đang kêu" / "Tắt" |

Nguồn: topic `campus/nodes/parking-01/status` (không bắt buộc, chỉ để theo dõi mạch):

| Mục | Trường | Cách hiện |
|---|---|---|
| Sóng WiFi | `rssi` | Ô số, đơn vị dBm |
| Thời gian chạy | `uptime` (giây) | Đổi ra giờ, phút |
| Bộ nhớ trống | `free_heap` (byte) | Đổi ra KB |

**Ô chọn cho parking-01, giống node vườn:**
- **Telemetry key:** Cường độ ánh sáng (%), Xe trong bãi (xe).
- **Khoảng thời gian:** 1, 6, 24, 72 giờ.

**Không thêm vào đây:**
- Nhiệt độ, độ ẩm, khí gas, lửa: thuộc parking-02.
- Nội dung LCD, đăng ký thẻ, nút điều khiển: đã có ở trang Smart Parking.

### 12.3 Cần sửa

| Chỗ | Hiện tại | Sửa thành |
|---|---|---|
| Cột Thời gian | Toàn "—" | Dùng lại cách lấy giờ của trang Smart Parking (nguyên nhân và lưu ý lệch 7 tiếng ở mục 4.2) |
| Cột Kết quả | Luôn là `granted` | Bỏ. Thẻ lạ và bãi đầy đi theo đường cảnh báo, không vào bảng này |
| Cột Chiều | VÀO / RA | Giữ, vì bảng này liệt kê từng sự kiện |
| Khi mạch ngoại tuyến | Chỉ có nhãn "Ngoại tuyến" | Thêm "Dữ liệu lúc 16:01:48 25/12/2026" và làm mờ các ô số |

Bảng còn 4 cột: **Thời gian, Chiều, Biển số, Mã RFID**.

### 12.4 Backend

- [ ] Kiểm tra bản tin `campus/parking/lcd` đang được **lưu lịch sử** hay chỉ giữ bản mới nhất. Muốn có biểu đồ thì phải lưu.
- [ ] Không lưu mọi bản tin, vì bản tin này gửi cả khi chữ LCD hay còi thay đổi. Đề xuất: lưu khi `occupied` đổi, khi `anhSang` lệch từ 5% trở lên, và ít nhất 1 điểm mỗi 5 phút.
- [ ] Bản tin **không có giờ** bên trong, nên lấy giờ máy chủ lúc nhận. Bản retain nhận lại khi backend khởi động là dữ liệu cũ, không ghi thành điểm mới.
- [ ] Thêm API đọc lịch sử, ví dụ `GET /api/parking/telemetry?key=anhSang&hours=24` (tên đề xuất):

```json
{
  "node_id": "parking-01",
  "key": "anhSang",
  "unit": "%",
  "points": [
    {"time": "2026-12-25T16:00:00+07:00", "value": 78},
    {"time": "2026-12-25T16:01:48+07:00", "value": 82}
  ]
}
```

- [ ] Số hiện tại cập nhật qua WebSocket đang có, không mở kết nối mới.

### 12.5 Bố cục đề xuất

```text
┌──────────────────────────────────────────────────────────────┐
│ Node [parking-01]   Key [Ánh sáng]   Thời gian [24 giờ]      │
│                               ● Trực tuyến · 16:01:48        │
├────────────────┬────────────────┬──────────────┬─────────────┤
│ Ánh sáng       │ Xe trong bãi   │ Cổng vào     │ Đèn / Còi   │
│ 82% · SANG     │ 1 / 3          │ Trống        │ Xanh: Sáng  │
│ (đồng hồ đo)   │ Còn trống: 2   │ Cổng ra      │ Đỏ: Tắt     │
│                │                │ Có xe        │ Còi: Tắt    │
├────────────────┴────────────────┴──────────────┴─────────────┤
│ Biểu đồ theo khóa đang chọn                                  │
├──────────────────────────────────────────────────────────────┤
│ Sự kiện mới nhất: Thời gian | Chiều | Biển số | Mã RFID      │
└──────────────────────────────────────────────────────────────┘
```
