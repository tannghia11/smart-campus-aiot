# COMPACT INDUSTRIAL UI AUDIT — Smart Campus AIoT
> Theo `writing-block (1).md` — Giai đoạn 1: chỉ audit, chưa sửa logic.

## 1. Tài liệu đã đọc
- `docs/PROGRESS_INDUSTRIAL_REDESIGN.md`
- `docs/CHANGELOG.md`
- `docs/DANH_GIA_WEB_VERCEL.md` (tồn tại)
- Component: `ui/card.tsx`, `shared/PageHeader.tsx`, `viz/{Gauge,Tank,Panels,Displays}.tsx`,
  `campus/*Client.tsx`, `layout/{Sidebar,Header,AppShell,BackgroundLayer}.tsx`

## 2. Bảng audit

| Module | Thành phần hiện tại | Vấn đề | Đề xuất | Dữ liệu nguồn |
|---|---|---|---|---|
| **Dashboard** | 6 KPI StatCard + cụm 3 card viz (Tình trạng thiết bị radial, Công suất bãi xe, Phân bố thiết bị) + System Overview + Topology + Cảnh báo timeline + Truy cập nhanh | Trùng số liệu online giữa KPI "ESP32 Online", card "Tình trạng thiết bị" và System Overview | **Bỏ card "Tình trạng thiết bị"** (đã có KPI + System Overview), giữ 2 card viz. Giữ timeline cảnh báo giới hạn 5 | `/api/dashboard` |
| **Smart Parking** | Card overview radial, SemiGauge công suất, Donut chỗ đỗ, Lượt hôm nay; thanh progress + doanh thu; LCD 20×4 + TFT; 2 node; barie; bảng lịch sử; quick users | Công suất lặp 3 lần (radial, semi gauge, donut, progress) | **Bỏ SemiGauge công suất**; giữ radial overview, donut, progress thanh + doanh thu; LCD/TFT đã ở gần đầu trang | `/api/parking/summary`, `/logs`, `/nodes` |
| **Smart Swimming Pool** | 4 card live (Water Tank + Radial thang 200, PWM N/A, Gate+E3F, Shower+E18), OLED max-w 340, Remote Control, Sensor Monitoring, Donut, lịch sử | Water Level hiển thị % trong tank + RadialGauge thang 200 trùng lặp; OLED trùng vài dòng với live cards | **Bỏ RadialGauge thang 200** (tank đã có % + cm thực); rút gọn OLED còn 3 dòng thiết yếu (Water cm, Gate, Shower) | `/api/pool/summary`, `/logs` |
| **Smart Garden** | 4 sensor viz (SemiGauge đất, Thermometer, Radial KK, Water Tank), LCD 16×2 + IR gần đầu trang, Equipment, Decision Engine (Flow + 3 rule), LineChart 24h, control | Không có trùng lặp nghiêm trọng; Decision Engine chiếm chiều cao | Giữ nguyên; rút gọn mô tả rule 1 dòng | `/api/garden/*`, `/api/settings` |
| **Smart Classroom** | OLED + cảm biến/thiết bị, remote, cảnh OLED, thông tin lớp, voice 4 bước + waveform | Khối "thông tin kỹ thuật" dài | Giữ nguyên (đã có OLED compact ở đầu trang) | `/api/classroom` |
| **Device Registry** | Cụm viz: Radial online, Donut online/offline, Topology; 3 thống kê; bảng; drawer | Radial + Donut + text trùng cùng tỷ lệ online | **Bỏ card Radial**, còn Donut + Topology (grid 2 cột) | `/api/nodes` |
| **Live Telemetry** | Snapshot Garden 4 gauge + LineChart + bảng; snapshot classroom/pool/parking | 4 gauge + line chart cùng một key (chấp nhận được: overview + detail) | Giữ nguyên | `/api/garden/history` |
| **Network Monitoring** | 4 KPI + Topology + Donut + bảng MQTT + node connectivity | Trạng thái MQTT lặp với Header (Header chỉ pill, page chi tiết → chấp nhận) | Giữ nguyên | `/api/system/status`, `/api/nodes` |
| **Automation Rules** | Rule Flow + 6 rule card read-only | Mỗi rule có nhiều dòng mô tả | Rút gọn text (giữ nguyên nội dung) | `/api/settings`, `/summary` |
| **Alert Center** | 4 counter + Donut + Sparkline + bảng lọc/ack/CSV | Counter trùng Donut (counter theo toàn hệ thống, donut trang hiện tại → hợp lệ) | Giữ nguyên | `/api/alerts` |
| **Analytics** | 4 KPI + Donut pool + 3 BarChart + card tổng hợp | Card tổng hợp cuối trang trùng vài số KPI | Giữ nguyên (bổ sung ngữ cảnh nguồn) | logs APIs |
| **Master & Devices** | 4 card trạng thái + bảng node + drawer + log lệnh | Ổn | Giữ nguyên | `/api/system/status`, `/api/nodes` |
| **Users / Settings** | Bảng + KPI; form nhóm + tài khoản | Settings khoảng cách field hơi rộng | Thu gọn `space-y` form (đã pass 10px) | `/api/users`, `/api/settings` |

## 3. Phương án triển khai (sau audit)
1. Dashboard: bỏ card trùng "Tình trạng thiết bị".
2. Parking: bỏ SemiGauge công suất trùng; giữ overview/donut/progress.
3. Pool: bỏ RadialGauge thang 200; OLED rút gọn còn 3 dòng thiết yếu (không đổi dữ liệu gửi xuống OLED thật).
4. Device Registry: bỏ Radial trùng, giữ Donut + Topology.
5. Kiểm tra responsive/tsc/build sau từng nhóm; ghi `PROGRESS_INDUSTRIAL_REDESIGN.md` + `CHANGELOG.md`.

## 4. Giá trị/đơn vị cần giữ chuẩn
- Pool Water Level: `cm` (giá trị đo) + `%` quy ước 200cm (ghi chú rõ trong card).
- Garden: `%` đất/KK, `°C`, `%` mực nước; PWM: `N/A` khi chưa có API.
- Gate/Shower: OPEN/CLOSED, ON/OFF tiếng Việt kèm trạng thái gốc.
