# Kịch bản Hoạt động Tổng thể: Smart Campus Master & Smart Classroom

Tài liệu này mô tả luồng thực thi chi tiết của hệ thống Smart Campus, bao gồm sự phối hợp giữa phần cứng (các cảm biến, vi điều khiển ESP32) và phần mềm (Master Server, giao thức MQTT, Dashboard, và Hệ thống tương tác giọng nói).

---

## 1. Kịch bản Khởi động & Đăng ký tự động (Plug-and-Play)

*   **Cấp nguồn:** Toàn bộ hệ thống và các linh kiện tại các Node được cấp điện thông qua Adapter 5V để đảm bảo hoạt động ổn định.
*   **Khởi tạo & Kết nối:** Bộ điều khiển trung tâm (ESP32) khởi động, thiết lập kết nối mạng WiFi và kết nối tới broker MQTT.
*   **Đăng ký tự động (Plug-and-Play):** Khi bất kỳ Node nào (Nhà xe, Hồ bơi, Vườn, Phòng học hay Node mở rộng mới) cắm nguồn, nó sẽ tự động gửi tin nhắn báo danh đến topic `campus/<role>/register`. Master Server nhận tín hiệu, tự động thêm Node này vào bảng quản lý (`nodes`) và hiển thị trạng thái active ngay trên giao diện Dashboard mà không cần phải khởi động lại server.

---

## 2. Kịch bản Phòng học thông minh (Smart Classroom)

Phân hệ phòng học hoạt động dựa trên sự tương tác hai chiều liên tục giữa ESP32 Node (tích hợp OLED SSD1306 + Cảm biến) và Master Server.

### 2.1. Quản lý ra vào (Access Control)
*   **Xác thực:** Giảng viên hoặc sinh viên tiến hành xác thực danh tính bằng cảm biến vân tay R305 khi đến phòng học.
*   **Ghi nhận:** Hệ thống ghi nhận thông tin ra vào, đặc biệt cập nhật sự hiện diện của giảng viên để Master Server lấy làm căn cứ điều chỉnh các trạng thái hiển thị trên màn hình OLED và phần mềm.

### 2.2. Tự động hóa Môi trường (Auto-Environment)
*   **Chiếu sáng thông minh:** Cảm biến PIR (HC-SR501) liên tục quét chuyển động kết hợp cùng dữ liệu đo cường độ sáng thực tế từ cảm biến ánh sáng (BH1750). Nếu phát hiện có người và ánh sáng trong phòng không đủ tiêu chuẩn, ESP32 sẽ điều khiển Relay 4 kênh tự động bật hệ thống Đèn LED.
*   **Điều hòa & Làm mát:** Hệ thống đo đạc nhiệt độ, độ ẩm liên tục. Đồng thời, cảm biến MQ135 giám sát chất lượng không khí. Nếu nhiệt độ quá cao hoặc nồng độ khí ô nhiễm tăng cao khiến không khí ngột ngạt, Relay sẽ tự động bật Quạt DC để thông gió và làm mát. (Người dùng vẫn có quyền ưu tiên điều khiển thủ công qua Nút nhấn).

### 2.3. Các kịch bản trạng thái hiển thị (OLED Scenes)
Màn hình OLED tại phòng học sẽ chuyển đổi linh hoạt giữa các ngữ cảnh (Scenes) do Master điều phối:

1.  **IN_CLASS (Đang học):** OLED hiển thị tên môn học (VD: *IoT Campus*), tên giảng viên (VD: *TS. Nguyễn Văn A*), sĩ số điểm danh (*35/40*), và nhiệt độ phòng hiện tại. Đèn chấm trạng thái MQTT ở góc phải màn hình sáng.
2.  **BREAK (Giờ giải lao):** Tiêu đề OLED chuyển thành *"Giờ giải lao"*, thông tin giảng viên và sĩ số chuyển về trạng thái `"--"`.
3.  **EMPTY (Phòng trống):** Màn hình hiển thị thông báo phòng đang chưa có lớp học hoặc chưa được sử dụng.
4.  **WAITING / MAINTENANCE:** Hiển thị khi phòng đang chờ bắt đầu tiết học hoặc thiết bị đang trong quá trình bảo trì.

> **💡 Cơ chế phục hồi (Retain Message):** Các topic điều khiển hiển thị nội dung trên màn hình được Master thiết lập cờ `retain=True`. Nếu Node phòng học bị mất điện cục bộ hoặc cần khởi động lại, ngay khi kết nối lại được WiFi/MQTT, màn hình OLED sẽ tự động kéo về nội dung hiển thị mới nhất ngay lập tức mà không cần chờ Master Server phải lặp lại lệnh gửi.

---

## 3. Kịch bản Điều phối & Giám sát Trung tâm (Campus Master Core)

Master Server đóng vai trò "bộ não" điều phối toàn bộ luồng dữ liệu, kịch bản tự động và an ninh cho toàn khuôn viên trường:

*   **Hội tụ dữ liệu:** Liên tục nhận và xử lý luồng dữ liệu từ 4 Node core: Smart Parking, Smart Swimming Pool, Smart Garden và Master Gateway. Smart Classroom là node mở rộng (không bắt buộc). 
*   **Kịch bản Giám sát thiết bị (Watchdog/Heartbeat):**
    *   Mỗi ESP32 Node định kỳ (ví dụ mỗi 30s) phát một tín hiệu Heartbeat lên server chứa các thông số: sức khỏe mạng (RSSI), thời gian hoạt động liên tục (uptime), và dung lượng RAM trống (free heap).
    *   **Xử lý mất kết nối:** Nếu Master không nhận được bất kỳ tín hiệu Heartbeat nào từ một Node cụ thể trong quá **90 giây**, hệ thống lập tức đánh dấu Node đó có status = `offline` và tự động kích hoạt cảnh báo khẩn cấp `SYSTEM_NODE_OFFLINE` (mức độ Critical) trên toàn hệ thống.

---

## 4. Kịch bản Cảnh báo An toàn & Xử lý sự cố (Alert Center)

Hệ thống kết hợp cảnh báo tại chỗ (phần cứng) và cảnh báo trung tâm (phần mềm) một cách đồng bộ và thông minh, đi kèm tính năng tránh nhiễu loạn thông tin.

### 4.1. Cảnh báo tại chỗ (Local Alerts)
Hệ thống còi (Buzzer) và đèn LED trạng thái tại Node sẽ phát tín hiệu âm thanh và chớp nháy ánh sáng ngay lập tức để cảnh báo người trong phòng khi:
*   **Hỏa hoạn:** Cảm biến lửa phát hiện có ngọn lửa.
*   **Khí độc/Ô nhiễm:** Cảm biến MQ135 phát hiện nồng độ khí vượt ngưỡng nguy hiểm.
*   **Động đất:** Cảm biến rung phát hiện có rung lắc mạnh/chấn động.

### 4.2. Trung tâm cảnh báo & Chống Spam (Alert Center & Deduplication)
*   **WebSocket Dashboard:** Mọi sự cố bất thường từ tất cả các khu vực sẽ được Node đẩy về bảng `alerts` trên Server và phát thông báo trực tiếp dạng WebSocket (Real-time) lên giao diện Dashboard quản lý.
*   **Cửa sổ chống lặp (Deduplication Window):** Để tránh tình trạng một lỗi phần cứng liên tục gửi hàng nghìn tin nhắn rác làm sập server hoặc trôi thông báo, Master áp dụng cơ chế cửa sổ chống lặp:
    *   Cùng một loại lỗi xảy ra tại một Node cụ thể chỉ được ghi nhận vào database và báo động **1 lần duy nhất** trong một cửa sổ thời gian (time-window) quy định.
    *   *Ví dụ cấu hình:* Lỗi mất kết nối hoặc thiếu nước vườn (chống lặp trong 300s); Quét thẻ RFID lạ/sai ở cửa ra vào (chống lặp trong 180s); Barrier từ chối xe không hợp lệ (chống lặp trong 60s); Người đi bơi không đạt chiều cao `POOL_DENIED_HEIGHT` (chống lặp trong 600s).

---

## 5. Kịch bản Giao tiếp giọng nói và Phản hồi trực quan (Voice & OLED Interaction)

Hệ thống cho phép người dùng (giảng viên/nhân viên quản lý) tương tác rảnh tay, điều khiển các thiết bị trong phòng thông qua giọng nói bằng ngôn ngữ tự nhiên, với luồng xử lý phản hồi khép kín.

*   **Thiết bị sử dụng:** Micro thu âm và Loa phát của máy tính (tại bục giảng hoặc phòng máy), kết hợp với màn hình OLED trên ESP32 Node tại phòng học đó.

*   **Luồng tương tác khép kín:**
    1.  **Ra lệnh (Mic):** Người dùng đọc các câu lệnh đơn giản vào mic của máy tính. *(Ví dụ: "Bật đèn lớp học", "Tắt quạt", "Báo cáo nhiệt độ", "Bắt đầu lớp học").*
    2.  **Xử lý & Chuyển tiếp (PC to Node):** Trợ lý ảo/Phần mềm trên máy tính nhận diện giọng nói (Speech-to-Text), phân tích ý định (Intent), chuyển đổi thành chuỗi lệnh dạng JSON và đóng gói gửi qua giao thức MQTT tới topic tương ứng của ESP32 Node.
    3.  **Thực thi & Tương tác (OLED phản hồi):**
        *   Ngay khi nhận được lệnh MQTT, ESP32 điều khiển Relay để đóng/ngắt thiết bị điện thực tế (Đèn, Quạt).
        *   Đồng thời, màn hình **OLED lập tức cập nhật giao diện phản hồi**. (Ví dụ: Hiện icon 🎤 kèm dòng chữ *"Đang xử lý..."*, sau 1 giây chuyển thành popup icon 💡 sáng kèm text *"Đã bật đèn"*). Tính năng UI/UX này giúp người dùng nhìn thấy ngay hệ thống đã hiểu và đang thực thi lệnh.
    4.  **Phản hồi âm thanh (Loa):** Khi ESP32 Node hoàn tất tác vụ, nó publish một bản tin xác nhận thành công ngược lại Master. Phần mềm trên máy tính nhận bản tin này và kích hoạt phát âm thanh qua Loa (Ví dụ: Trợ lý AI trả lời *"Đã bật đèn phòng học"* hoặc một tiếng "Bíp" thân thiện) để báo hiệu chu trình điều khiển hoàn tất.