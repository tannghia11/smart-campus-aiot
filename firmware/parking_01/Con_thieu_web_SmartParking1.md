# Smart Parking 1 (parking-01): phần còn thiếu, phần cần sửa, phần cần xóa

- **Ngày kiểm tra:** 25/12/2026, khoảng 14:30, lúc mạch đang trực tuyến.
- **Web:** Smart Campus AIoT OS, trang **Smart Parking**.
- **Code gốc để đối chiếu:** `final/final/final.ino` (bản chạy với ThingsBoard, đủ chức năng).
- **Code đang nối với web:** `parking_01/parking_01.ino` (bản chuyển từ ThingsBoard sang MQTT của Smart Campus, web báo FW 2.1.0).
- **Phạm vi:** chỉ phần **parking-01 · Giữ xe (RFID)**. Không đụng tới parking-02 (cháy và khí) hay hồ bơi, vườn, lớp học.
- File này thay cho `Yeu_cau_web_SmartParking1.md` (23/12). File cũ có chỗ không còn đúng: nói chưa có code FW 2.1.0 và web chưa nhận được dữ liệu.

---

## 1. Tóm tắt

| # | Việc | Loại | Ai làm | Ưu tiên |
|---|---|---|---|---|
| 1 | Đăng ký thẻ trên web | Thiếu | ESP32 + Backend + Web | **Cao** |
| 2 | Xóa thẻ trên web | Thiếu | ESP32 + Backend + Web | **Cao** |
| 3 | Danh sách thẻ đã đăng ký | Thiếu | ESP32 + Backend + Web | **Cao** |
| 4 | Lịch sử chỉ còn: giờ vào, giờ ra, biển số, mã RFID | Sửa | Web + Backend | **Cao** |
| 5 | Cột Thời gian đang trống | Lỗi | Web + Backend | **Cao** |
| 6 | Nút đổi màn LCD trên web | Thiếu | ESP32 + Web | **Cao** |
| 7 | Xóa barie | Xóa | Web + ESP32 | **Cao** |
| 8 | Sức chứa ghi 200, thực tế 3 | Lỗi | Backend | **Cao** |
| 9 | Số xe web (2) khác số xe trên mạch (3) | Lỗi | ESP32 | **Cao** |
| 10 | Xóa doanh thu, khuôn mặt, họ tên/MSSV... | Xóa | Web | Vừa |
| 11 | Ô "Từ chối" luôn bằng 0 | Lỗi | Backend | Vừa |
| 12 | Cấu hình ngưỡng sáng, còi ban đêm | Thiếu | ESP32 + Backend + Web | Vừa |
| 13 | Nút "Bật còi" thử | Thiếu | ESP32 + Web | Thấp |

**Nguyên nhân chung của mục 1, 2, 6, 12, 13:** khi chuyển sang Smart Campus, các hàm `xuLyDangKy()`, `xuLyXoa()`, `apCauHinh()` vẫn còn trong `parking_01.ino`, nhưng hàm nhận lệnh `onMqttMessage()` chỉ xử lý đúng một lệnh là `gate` (barie). Mọi lệnh khác bị bỏ qua. Vì vậy hiện **không có cách nào** đăng ký hay xóa thẻ từ web.

---

## 2. So sánh chức năng: final.ino và web hiện tại

✅ có và đúng · ⚠️ có nhưng sai hoặc thiếu · ❌ chưa có

| Chức năng trong `final.ino` | `parking_01.ino` | Web |
|---|---|---|
| Xe vào / xe ra | ✅ gửi `campus/parking/entry`, `exit` | ⚠️ có, nhưng trống giờ |
| Giờ vào, giờ ra | ✅ gửi `event_time` | ⚠️ không hiện |
| Biển số, mã RFID | ✅ | ✅ |
| Đăng ký thẻ (`registerCard`, `dk_uid`, `dk_bienso`) | ❌ còn hàm, không có lệnh gọi | ❌ |
| Xóa thẻ (`removeCard`, `xoa_uid`) | ❌ còn hàm, không có lệnh gọi | ❌ |
| Thẻ lạ đang chờ đăng ký (`uidChoDangKy`) | ❌ chỉ gửi trong câu cảnh báo | ❌ |
| Danh sách thẻ (`danhSachThe`) | ❌ chỉ gửi **số lượng** thẻ | ❌ |
| Thông báo kết quả đăng ký/xóa (`kqDangKy`, `kqXoa`) | ❌ | ❌ |
| Nút nhấn đổi màn LCD | ✅ nút trên mạch | ❌ không có nút |
| Đổi màn từ xa (`setScreen`) | ❌ | ❌ |
| Bật còi từ xa (`triggerBuzzer`) | ❌ | ❌ |
| Cấu hình 5 thông số (`setConfig`) | ❌ còn hàm, không có lệnh gọi | ❌ |
| Nội dung 4 dòng LCD, màn đang hiện | ✅ | ✅ |
| Cường độ sáng %, mức sáng | ✅ | ✅ |
| Số xe / sức chứa | ✅ gửi `occupied`, `totalSlots` | ⚠️ web ghi 200 chỗ |
| Barie | ❌ **không có phần cứng** | ⚠️ có 3 nút, phải xóa |

---

## 3. Phần CÒN THIẾU

### 3.1 Đăng ký thẻ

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

### 3.2 Xóa thẻ

| Yêu cầu | Chi tiết |
|---|---|
| Vị trí | Nút **Xóa** ở mỗi dòng của danh sách thẻ, không bắt gõ lại mã |
| Xác nhận | "Xóa thẻ 251169E0 (49G - 98645)? Xe này sẽ không vào bãi được nữa." |
| Xe đang trong bãi | **Không cho xóa**, báo "Xe đang trong bãi, cho xe ra trước" |
| Thành công | `XOA_OK`: dòng biến mất, LCD hiện `DA XOA` |
| Thẻ không tồn tại | `XOA_LOI`: báo lỗi, tải lại danh sách |

Lý do chặn xóa khi xe còn trong bãi: `final.ino` hiện vẫn cho xóa. Khi đó xe không quẹt ra được nữa (thành thẻ lạ), còn web ghi xe ở trong bãi mãi.

Xóa thẻ **không** xóa lịch sử ra vào cũ.

### 3.3 Danh sách thẻ đã đăng ký

| STT | Biển số | Mã RFID | Trạng thái | Thao tác |
|---|---|---|---|---|
| 1 | 49G - 98645 | 251169E0 | Trong bãi | Xóa (khóa) |
| 2 | 65A - 56512 | 212E5526 | Ngoài bãi | Xóa |

- Tiêu đề ghi số lượng: **Thẻ đã đăng ký (2/50)**. Mạch lưu tối đa 50 thẻ.
- Dữ liệu lấy từ **mạch**, vì mạch là nơi quyết định thẻ có hợp lệ hay không.
- Tự cập nhật sau mỗi lần đăng ký, xóa, xe vào, xe ra.

### 3.4 Nút nhấn trên phần mềm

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

### 3.5 Cấu hình mạch (ưu tiên vừa)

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

### 4.1 Bảng lịch sử ra vào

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

### 4.2 Lỗi cột Thời gian trống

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

### 4.3 Sức chứa sai

- Web: 2 xe / **200 chỗ**, 1,0%, "Bãi xe thoáng".
- Mạch cùng lúc đó: **BÃI ĐẦY**, 3 xe / 3 chỗ.

**Sửa:** backend lấy sức chứa từ mạch. Mạch đã gửi `totalSlots = 3` trong topic `campus/parking/lcd`. API cũng đã trả `lcd.occupied = 3`, `lcd.available = 0`, cộng lại là 3 chỗ. Sửa xong thì phần trăm, biểu đồ và cảnh báo "sắp đầy" sẽ tự đúng.

### 4.4 Web thiếu một xe so với mạch

- Mạch đếm **3 xe**, web chỉ có **2 xe** (49G - 98645 và 65A - 56512).
- Web cũng có lượt 49G - 98645 ra lúc 14:17, ghi chú "gửi 1h1p", nhưng **không có lượt vào** tương ứng.

**Nguyên nhân khả năng cao nhất:** lượt vào xảy ra lúc mạch mất kết nối MQTT và bị mất luôn. `parking_01.ino` có sẵn hàng chờ gửi bù, nhưng hai hàm sau lại thoát sớm nên hàng chờ **không bao giờ được dùng**:

- `publishAlert()`, dòng 371: `if (!mqtt.connected()) return;`
- `publishEntryExit()`, dòng 384: `if (!mqtt.connected()) return;`

**Sửa:**
- Xóa đúng hai dòng trên. Hàm `publishOrQueue()` ở dưới sẽ tự gửi ngay hoặc giữ lại gửi bù.
- Hàng chờ chỉ giữ 16 sự kiện và mất khi rút điện. Vì vậy ô "Xe trong bãi" nên lấy số của **mạch** (`lcd.occupied`), không tự đếm từ lịch sử.
- Danh sách "Xe đang ở trong bãi" lấy từ danh sách thẻ ở mục 3.3 (các thẻ có `inside = true`), khi đó sẽ hiện đủ 3 xe.

### 4.5 Ô "Từ chối" luôn bằng 0

Web chỉ đếm bản ghi có `auth_result = "denied"`, còn mạch báo thẻ lạ và bãi đầy qua **cảnh báo**, không qua bản ghi đó.

**Sửa ở backend:** `denied_today` = số cảnh báo `PARKING_UNKNOWN_CARD` + `PARKING_FULL` của parking-01 trong ngày. Không cần sửa mạch. Nếu cảnh báo bị gộp để chống trùng thì phải đếm trước khi gộp.

### 4.6 Chữ trên LCD còn nhắc tới ThingsBoard

LCD rộng 20 ký tự nên câu mới không được dài hơn 20.

| Đang ghi | Đổi thành | Số ký tự |
|---|---|---|
| `Nhap bien so tren TB` | `Nhap bien so o Web` | 18 |
| `[TB:OK]` / `[TB:--]` | `[MQ:OK]` / `[MQ:--]` | 7 |

---

## 5. Phần CẦN XÓA

### 5.1 Barie (mạch không có servo hay động cơ)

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

### 5.2 Các phần khác không có trong đồ án

| Phần trên web | Lý do xóa |
|---|---|
| **Doanh thu hôm nay: 333** | Mạch không tính tiền. Số này do backend tự nhân theo giờ gửi |
| Cột **Khuôn mặt** | Không có camera, luôn ghi "Không" |
| Cột **Họ tên**, **MSSV/Mã NV** | Bãi xe chỉ quản lý thẻ và biển số, luôn ghi N/A |
| Cột **Chiều**, **Kết quả** | Đã có Giờ vào / Giờ ra |
| Nhãn **unknown: 2** | Loại người dùng, không có ý nghĩa với bãi xe |
| **Danh sách người dùng nhanh** | Toàn dữ liệu mẫu, không liên quan thẻ trong mạch |
| Dấu "—" dưới biển số ở "Xe đang ở trong bãi" | Chỗ của họ tên, thay bằng mã RFID và giờ vào |

### 5.3 Phần bị trùng, nên gộp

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

Các tên mới dưới đây là **đề xuất**, nhóm web và người viết code mạch cần thống nhất trước khi làm.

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

- [ ] Xử lý topic `campus/parking/cards`, lưu bản mới nhất.
- [ ] `GET /api/parking/cards`: trả danh sách thẻ và thẻ đang chờ.
- [ ] Xử lý `campus/parking/ack`, đẩy lên web qua WebSocket (ví dụ `parking.ack`).
- [ ] Đẩy WebSocket `parking.cards` khi danh sách đổi.
- [ ] Lấy sức chứa và số xe từ mạch (mục 4.3, 4.4).
- [ ] Trả giờ bãi xe kèm `+07:00` (mục 4.2).
- [ ] Tính lại `denied_today` (mục 4.5).
- [ ] Các lệnh đăng ký, xóa, cấu hình phải yêu cầu đăng nhập có quyền điều khiển.

---

## 8. Phần cần sửa trong parking_01.ino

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

- [ ] Trong `reconnectMQTT()`, sau `publishHeartbeat();` thêm `guiDanhSachThe();`
- [ ] Trong `setup()`, đổi `mqtt.setBufferSize(2048)` thành `mqtt.setBufferSize(6144)`. Danh sách 50 thẻ dài khoảng 2900 byte, không tăng thì gửi không đi.
- [ ] Xóa hai dòng thoát sớm ở `publishAlert()` và `publishEntryExit()` (mục 4.4).
- [ ] Đổi chữ trên LCD (mục 4.6).
- [ ] Bỏ phần barie, giữ còi báo cháy (mục 5.1).
- [ ] Để web hiện được cấu hình đang dùng, hàm `guiCauHinh()` (đang rỗng) cần gửi 5 thông số lên, tương tự `final.ino`.

**Khác biệt còn lại giữa hai bản code, bạn tự quyết có đưa sang không:**

| Nội dung | `final.ino` | `parking_01.ino` |
|---|---|---|
| Đèn LED ở G2 sáng theo cường độ ánh sáng | Có | Không |
| `nguong_doi` mặc định | 5 | 10 |
| Tránh thử lại kết nối khi đang bấm nút (nút nhạy hơn) | Có | Không |
| Tốc độ Serial | 115200 | 9600 |

---

## 9. Thứ tự làm

1. **Sửa nhanh, không cần nạp lại mạch:** cột thời gian và múi giờ (4.2), bảng 4 cột (4.1), sức chứa (4.3), xóa barie và phần thừa trên web (5).
2. **Thống nhất** tên lệnh và topic ở mục 7.
3. **Sửa mạch** theo mục 8, nạp lại.
4. **Backend** thêm phần nhận `cards`, `ack` (7.3).
5. **Web** thêm đăng ký, danh sách, xóa thẻ, nút đổi màn.
6. Thêm cấu hình, nút bật còi nếu còn thời gian.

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
| 13 | Tìm chữ "barie" trên trang Smart Parking | Không còn |

---

## 11. Phần đã đạt, giữ nguyên

- Trạng thái trực tuyến, IP, firmware, RSSI của parking-01.
- Khung LCD 20x4 đồng bộ từ mạch, cường độ và mức ánh sáng.
- Số lượt vào/ra trong ngày (đúng với các lượt mà web nhận được).
- Cảnh báo thẻ lạ, bãi đầy, trời sáng/tối gửi về Trung tâm Cảnh báo (theo code, chưa thử trực tiếp trong lần kiểm tra này).
