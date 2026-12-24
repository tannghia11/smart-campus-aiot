# TIẾN TRÌNH — SMART CAMPUS AIoT INDUSTRIAL UI REDESIGN

> Nguồn yêu cầu: `SMART_CAMPUS_AIOT_COMPLETE_UI_REDESIGN_PROMPT.md`
> Ràng buộc: **chỉ sửa frontend** — không đổi backend, API, MQTT, WebSocket,
> firmware, GPIO, timing, debounce, polling, timeout voice, logic điều khiển.
> Cập nhật file này sau mỗi đợt.

## Trạng thái tổng

| Đợt | Nội dung | Trạng thái |
|---|---|---|
| A | Thư viện visualization SVG + hệ background/hero riêng từng module | ✅ Xong |
| B | Dashboard (Radial/Semi Gauge, Donut, Topology, Timeline) + Parking | 🟡 Dashboard xong, Parking chờ đợt sau |
| C | Pool (Vertical Water Tank, OLED, equipment animation, donut) + Garden (gauge/thermometer/tank/flow) | ✅ Xong |
| D | Classroom + Device Registry + Telemetry + Network + Rules + Alerts + Analytics | ✅ Gần xong (còn Analytics donut nhỏ) |
| E | AI Assistant waveform + Analytics donut + background mọi module + báo cáo ThingsBoard 3 repo | ✅ Xong |

---

## Đợt A — Thư viện Visualization + Background/Hero (đã xong)

### Component mới
- `src/components/viz/Gauge.tsx`:
  - `SemiCircularGauge` (nửa vòng tròn, kim, ngưỡng màu, animation arc/needle, N/A khi thiếu dữ liệu)
  - `RadialGauge` (vòng tròn 360°)
  - `ThermometerGauge` (nhiệt kế SVG, đổi màu theo ngưỡng)
  - `LinearGauge` (thanh ngang + ngưỡng)
- `src/components/viz/Tank.tsx`: `VerticalWaterTank` (bồn nước dọc, sóng animation, vạch mức, low/high marker, N/A)
- `src/components/viz/Panels.tsx`:
  - `DonutChart`, `Sparkline`
  - Equipment: `PumpIndicator`, `FanIndicator` (quạt xoay khi ON), `LightIndicator`, `DoorIndicator`, `ShowerIndicator` (giọt nước animation khi ON)
  - `BinarySensor` (Detected / Not Detected / Unknown, pulse)
  - `OledPanel` (mô phỏng OLED, ghi rõ là preview từ telemetry)
  - `AutomationFlow` (dãy bước trạng thái), `EventTimeline`, `TopologyDiagram`
- `src/lib/moduleTheme.ts`: theme riêng 14 module (tiêu đề, mô tả, sticker, tint, pattern)
- `src/components/layout/ModuleHero.tsx`: hero banner đầu mỗi trang, pattern SVG/CSS riêng:
  Dashboard (dots), Parking (vạch bãi), Pool (waves), Garden (lá), Classroom (grid),
  Devices (chip), Telemetry (waveform), Network (node), Automation (flow), Alerts (tam giác),
  Analytics (grid), Master (console), Users (dots), Settings (stripe).
- `src/app/globals.css`: animation `viz-gauge-arc`, `viz-gauge-needle`, `viz-wave`,
  `viz-water-drop`, `viz-fan-spin`; tất cả tắt khi `prefers-reduced-motion`.
- `AppShell.tsx`: render `ModuleHero` theo module đang mở.

### Nguyên tắc dữ liệu
- Không có dữ liệu → `N/A` / Empty State, **không tự bịa số**, không tự đặt min/max ngoài
  cấu hình thực (pool dùng ngưỡng 120/160 cm hiện có; parking dùng 0–100%).
- Không thêm API call, không thêm timer, không thêm kết nối.

---

## Đợt B (phần Dashboard) — đã xong

- `DashboardClient.tsx`:
  - Cụm 3 card visualization mới:
    - **Tình trạng thiết bị**: `RadialGauge` tỉ lệ online + số online/offline/tổng.
    - **Công suất bãi xe**: `SemiCircularGauge` occupancy 0–100% với ngưỡng 70% amber / 90% brick.
    - **Phân bố thiết bị theo khu vực**: `DonutChart` (Gateway/Garden/Classroom/Parking/Pool/Khác)
      tính từ `/api/nodes` hiện có.
  - **System Overview**: thêm `TopologyDiagram` (Frontend → Backend → MQTT → Gateway → ESP32 Nodes).
  - **Cảnh báo gần đây**: chuyển sang `EventTimeline` (màu theo mức độ).

### Kiểm thử Đợt A+B
- `npx tsc --noEmit`: OK
- `npm run build`: OK
- Không thay đổi API/handler/logic.

---

## Việc tiếp theo (Đợt C)
- Smart Swimming Pool: `VerticalWaterTank` cho mực nước, `OledPanel` chuẩn, `ShowerIndicator`
  (water flow khi ON), `BinarySensor` E3F/E18, `DonutChart` accepted/rejected, timeline.
  PWM/setpoint/góc servo: **N/A** (API chưa có — không vẽ kim giả).
- Smart Garden: `SemiCircularGauge` độ ẩm đất + threshold marker, `ThermometerGauge`,
  `RadialGauge` độ ẩm KK, `VerticalWaterTank` mực nước, Equipment pump/fan, `AutomationFlow`.

---

## Đợt C — Pool + Garden visualization (đã xong)

### Smart Swimming Pool
- `Water Level`: **VerticalWaterTank** (sóng nước animation, vạch ngưỡng 120/160 cm) + `RadialGauge`
  thang 200 cm hiện có + nút chọn hồ nhỏ/lớn (giữ nguyên state/UI logic cũ).
- `Motor 2 PWM 385`: **SemiCircularGauge** giá trị `null` → hiển thị **N/A, không vẽ kim giả**.
- `Entry Gate`: **DoorIndicator** (OPEN/CLOSED) + **BinarySensor E3F** (Detected/Not Detected/Unknown).
- `Shower`: **ShowerIndicator** (giọt nước animation CHỈ khi trạng thái thật ON) + **BinarySensor E18**.
- `OLED`: dùng `OledPanel` chuẩn, ghi rõ là preview từ telemetry, không giả dữ liệu OLED thật.
- Lịch sử: thêm **DonutChart** kết quả vào hồ (được phép/từ chối) + chip hoạt động vòi sen gần nhất.
- Toàn bộ Remote Control Panel (gate/shower, payload/handler) giữ nguyên 100%.

### Smart Garden
- 4 cảm biến chuyển thành visualization chuyên biệt:
  - `SemiCircularGauge` độ ẩm đất 0–100% có **threshold marker** ngưỡng tưới/min–max từ `/api/settings`.
  - `ThermometerGauge` nhiệt độ 0–50°C (đổi màu theo ngưỡng).
  - `RadialGauge` độ ẩm không khí + N/A khi node không gửi.
  - `VerticalWaterTank` mực nước bồn có low/high marker từ settings.
- Equipment: `PumpIndicator` + `FanIndicator` (quạt xoay chỉ khi bật thật).
- Decision Engine: thêm **AutomationFlow** (Soil Moisture → Evaluate Threshold → Check Water Level
  → Cooldown → Pump Action) phía trên 3 thẻ điều kiện (giữ nguyên).
- Biểu đồ 24h, LCD 16x2, IR, form ngưỡng và mọi handler giữ nguyên.

### Kiểm thử
- `npx tsc --noEmit` OK; `npm run build` OK; không đổi API/handler/MQTT.

## Việc tiếp theo (Đợt D)
- Classroom, Device Registry, Live Telemetry, Network, Automation Rules, Alerts, Analytics.

---

## Đợt D (đang làm) — Smart Parking visualization + LCD/OLED

### Smart Parking
- 4 card visualization (thay cho ô KPI đơn giản, mỗi card có sticker 3D + biểu tượng):
  - **Xe trong bãi / sức chứa**: `RadialGauge` tỉ lệ lấp đầy (đổi màu theo ngưỡng) + số xe/tổng/trống.
  - **Công suất sử dụng**: `SemiCircularGauge` 0–100% với threshold 70/90% và nhãn trạng thái (thoáng/đông/sắp đầy).
  - **Phân bố chỗ đỗ**: `DonutChart` đang sử dụng / còn trống.
  - **Lượt xe hôm nay**: VÀO / RA / TỪ CHỐI (màu trạng thái).
- Biểu đồ **BarChart VÀO/RA theo giờ** (từ 100 bản ghi `/api/parking/logs` hiện có).
- **EventTimeline** dòng sự kiện bãi xe (8 lượt gần nhất, màu theo kết quả).
- Sửa lỗi thẩm mỹ: 2 card node (parking-01/02) và card cảnh báo cháy đã có sticker 3D thay cho ô trống.
- Giữ nguyên barie handler/payload, lịch sử có tìm kiếm/lọc/phân trang/CSV.

### LCD & OLED dùng chung
- Component mới `components/viz/Displays.tsx`: **LcdPanel** (LCD 16x2 nền xanh vàng, scanline nhẹ,
  hiển thị đúng 16 ký tự/dòng, footnote rõ nguồn dữ liệu).
- **Smart Garden**: khối LCD 16x2 thay bằng `LcdPanel` (giữ dữ liệu `lcd_line1/2`, `lcd_page`, badge trang).
- **Smart Classroom**: OLED thay bằng `OledPanel` chuẩn, bổ sung thêm trường thật: không khí (MQ135),
  khoảng cách HC-SR04, đèn/quạt/cửa, chế độ, node status; giữ nguyên toàn bộ cảnh OLED/voice/handler.
- Pool dùng `OledPanel` từ Đợt C.

### Kiểm thử
- `tsc --noEmit` OK; `npm run build` OK.

---

## Bổ sung — Màn hình thiết bị Parking (LCD 20×4 + TFT ILI9341)

- `components/viz/Displays.tsx`: thêm **Lcd20x4Panel** (LCD 20 cột × 4 dòng, nền vàng-xanh,
  scanline) và **TftPanel** (mô phỏng TFT ILI9341 320×240, nền đổi theo trạng thái cháy/an toàn/chưa có dữ liệu).
- **Smart Parking** (`ParkingClient.tsx`): thêm 2 card:
  - **LCD 20×4 — parking-01**: 4 dòng dựng từ dữ liệu thật đang có (`inside/capacity`,
    lượt xe gần nhất VÀO/RA + biển số/RFID, kết quả xác thực, node status + firmware).
  - **TFT ILI9341 — parking-02**: trạng thái cháy/khí từ `summary.fire` (alarm → đỏ,
    safe → xanh, unknown → tối) + message + thời điểm + node online/offline.
  - Ghi rõ footnote là **preview từ dữ liệu API hiện có**, không giả là nội dung màn hình đọc trực tiếp.
- Không thêm API, không đổi firmware/handler.
- `tsc --noEmit` OK; `npm run build` OK.

---

## Đợt D (tiếp) — IoT Core / Monitoring visualization

### Device Registry (`IoTDevicesClient.tsx`)
- Thay 3 ô số đơn giản bằng 3 card visualization: `RadialGauge` tỉ lệ online + số liệu,
  `DonutChart` online/offline, `TopologyDiagram` (Frontend → Backend → MQTT → Gateway → Nodes).
- Giữ nguyên bảng, lọc nhóm/trạng thái, tìm kiếm, drawer chi tiết, event WS hiện có.

### Live Telemetry (`LiveTelemetryClient.tsx`)
- 4 card snapshot Garden chuyển thành visualization: `SemiCircularGauge` độ ẩm đất,
  `ThermometerGauge` nhiệt độ, `RadialGauge` độ ẩm KK, `VerticalWaterTank` mực nước.
- Giữ nguyên chọn node/key/khoảng thời gian, LineChart 1–72h, bảng bản ghi và các snapshot khác.

### MQTT & Network (`NetworkMonitorClient.tsx`)
- Thêm `TopologyDiagram` (trạng thái backend/MQTT/WS/gateway/nodes) và `DonutChart` online/offline.
- Giữ nguyên bảng thông số MQTT, kết nối node, ghi chú ESP-NOW N/A.

### Automation Rules (`AutomationRulesClient.tsx`)
- Thêm card **Rule Flow tổng quát**: INPUT → CONDITION → DECISION → ACTION → DEVICE STATUS
  bằng `AutomationFlow`; 6 rule card read-only giữ nguyên.

### Alert Center (`AlertsClient.tsx`)
- Thêm `DonutChart` phân bố theo mức độ (Critical/Warning/Info) và `Sparkline` xu hướng 12 giờ.
- Giữ nguyên filter/ack/delete/CSV/realtime toast.

### Kiểm thử
- `tsc --noEmit` OK; `npm run build` OK.
- Không đổi API/handler/MQTT/firmware.

---

## Đợt E — hoàn tất (background mọi module + AI waveform + Analytics + báo cáo ThingsBoard)

### Background cho MỌI module (kể cả trang chưa có nền)
- `AppShell`: thêm lớp nền cố định `module-page-bg[data-module]` phía sau nội dung (main `z-10`),
  mỗi module có pattern riêng: Dashboard (dots + radial), Parking (vạch bãi), Pool (sóng nước),
  Garden (lá cây), Classroom (grid), Devices (chip), Telemetry (waveform), Network (node),
  Rules (flow), Alerts (tam giác), Analytics (grid), Master (console), Users (dots), Settings (stripe).
- Hero `ModuleHero` phía trên: pattern + sticker + tiêu đề/mô tả riêng từng module.
- Tổng cộng: **mỗi trang có 2 lớp nhận diện (page background + hero)** — thuần SVG/CSS, không tải ảnh,
  nhẹ và nhanh.

### Analytics
- Thêm `DonutChart` kết quả vào hồ bơi (được phép / từ chối chiều cao / từ chối khác).

### AI Assistant
- Thêm **voice waveform** (7 thanh SVG CSS animation) hiển thị khi đang nghe; giữ nguyên logic.

### Báo cáo ThingsBoard
- `docs/THINGSBOARD_REFERENCE_RESEARCH.md`: vai trò 3 repo, license, ma trận quyết định,
  danh sách đã học hỏi/tự triển khai và chưa triển khai, bằng chứng bảo toàn.

### Kiểm thử
- `tsc --noEmit` OK; `npm run build` OK.

## Ghi chú ảnh nền raster (tuỳ chọn tương lai)
- Hiện dùng pattern SVG/CSS để không tăng bundle và không phụ thuộc ảnh ngoài.
- Nếu muốn ảnh hero raster (WebP) cho 5 module chính, đặt tại `smart_campus/public/images/heroes/`
  và thay lớp pattern trong `ModuleHero` bằng `<Image fill priority={false} />`.


---

## Đợt F — Background 3D động chọn theo người dùng + tinh gọn bố cục + chi tiết hóa viz

### Background 3D động, người dùng tự đổi
- `lib/backgroundPresets.ts` + `components/layout/BackgroundLayer.tsx`: 6 cảnh **SVG/CSS 3D động**:
  - **Tự động theo module** (mặc định): Dashboard/Master → Campus 3D; Pool → Đại dương 3D;
    Garden → Vườn 3D; Parking/Tech/Telemetry/Analytics → Tech 3D; Alerts → Aurora; Users/Settings → Tối giản.
  - Chọn thủ công: Campus 3D (skyline + mây trôi + lưới sân phối cảnh), Đại dương 3D (sóng + bong bóng),
    Vườn 3D (nắng + lá rơi), Tech 3D (khối lập phương 3D xoay + hạt sáng), Aurora 3D (dải sáng),
    Tối giản.
- Nút **Palette “Đổi nền 3D”** trên Header (gần chuông): chọn cảnh → lưu `localStorage`
  (`campus.background.preset`) + phát event đổi ngay không reload; đồng bộ giữa các tab.
- Tất cả animation CSS 3D (perspective floor, cube 6 mặt xoay, orb nổi, wave, leaf, bubble, aurora)
  — thuần SVG/CSS, không tải ảnh; tự tắt theo `prefers-reduced-motion`.

### Tinh gọn bố cục & chữ
- `Card`: giảm padding (`p-4`), tiêu đề 13.5px, bo góc 14px; `PageHeader` gọn hơn;
  `ModuleHero` thu nhỏ (1 dòng mô tả, sticker 38px) → trang bớt rối, mỗi section rõ ràng.
- `.metric-value` 25px, `.metric-label` 10.5px / letter-spacing .06em → số liệu gọn, dễ quét.

### Visualization chi tiết hơn
- `SemiCircularGauge`: thêm **11 vạch chia độ (tick)**, glow trên cung, kim + trục.
- `RadialGauge`: thêm vòng dấu chấm trong + glow.
- `VerticalWaterTank`: thêm **bong bóng nước nổi**, vệt sáng mặt kính, sóng 2 lớp.
- `LcdPanel/Lcd20x4/TftPanel/OledPanel`: đã có scanline/hiệu ứng màu theo trạng thái.

### Kiểm thử
- `tsc --noEmit` OK; `npm run build` OK; không đổi API/handler/firmware.


---

## Đợt G — Ảnh nền 3D raster (AI-rendered) cho 5 cảnh

- Sinh 5 ảnh nền 3D bằng AI (16:9, không chữ/logo/UI) lưu tại
  `smart_campus/public/images/backgrounds/`: `campus.jpg`, `ocean.jpg`, `garden.jpg`,
  `tech.jpg`, `aurora.jpg` (tổng ~2.3MB, chỉ tải cảnh đang chọn).
- `BackgroundLayer.tsx`: 5 cảnh dùng **ảnh nền 3D + hiệu ứng Ken Burns chậm** (zoom/pan 38s),
  phủ lớp veil sáng để chữ/số liệu luôn dễ đọc; giữ accent 3D động (orb nổi, bong bóng nước,
  lá rơi, hạt sáng). Cảnh "Auto" vẫn map module → cảnh phù hợp; "Tối giản" nền kem trơn.
- Nút Palette ở Header giữ nguyên — người dùng đổi cảnh và lưu localStorage.
- Tất cả animation tắt khi `prefers-reduced-motion`.
- `tsc --noEmit` OK; `npm run build` OK; không đổi API/handler/firmware.

- [Fix UI] Bỏ `ModuleHero` khỏi AppShell để mỗi module chỉ còn **1 thanh tiêu đề duy nhất** (PageHeader);
  nền 3D động (BackgroundLayer) vẫn giữ nguyên. `ModuleHero.tsx` giữ lại trong code nhưng không render.


---

## Đợt H — Visualization 2D → 3D chi tiết

- **SemiCircularGauge**: bezel kim loại gradient, rãnh khum (inner shadow), vạch chia độ,
  cung giá trị gradient + glow filter, vệt kính highlight, **kim 3D có bóng đổ**, trục kim
  hình cầu 3D có highlight.
- **RadialGauge**: rãnh khum gradient, vòng dấu chấm, cung gradient + glow, highlight kính,
  **tâm cầu nổi 3D** chứa giá trị.
- **ThermometerGauge**: ống thuỷ tinh gradient + vệt kính dọc, **cột thuỷ ngân gradient**
  trong clip-path, vạch chia độ, **bóng đèn 3D radial highlight**, drop-shadow.
- **VerticalWaterTank**: **hình trụ thuỷ tinh 3D** (miệng ellipse, thân trong suốt gradient),
  nước gradient 3D 2 lớp sâu, sóng 2 lớp animation, bong bóng nổi, vệt sáng kính, vạch mức
  low/high, bóng đổ chân đế, nhãn giá trị dạng chip nổi.
- **DonutChart**: segments có bóng đổ, gloss highlight trên từng miếng, rãnh khum, **tâm cầu
  nổi 3D** với viền trắng gradient, legend chấm màu 3D.
- **Equipment indicators**: thêm inset highlight + shadow nổi khối.
- `tsc --noEmit` OK; `npm run build` OK; không đổi dữ liệu/logic.

- [Fix UI] SemiCircularGauge: bỏ margin âm, đưa giá trị % + nhãn xuống **dưới SVG** (z-10, mt-1.5)
  để không đè lên kim/chia độ; nhãn truncate 1 dòng.

- [Fix UI] Smart Swimming Pool: chỉ còn **1 hồ bơi** — bỏ nút chọn hồ nhỏ/lớn, dùng 1 ngưỡng
  120 cm, bỏ cột "Loại hồ" trong lịch sử, thẻ thống kê đổi sang "Đạt chuẩn"; Dashboard bỏ
  chi tiết hồ nhỏ/lớn. Không đổi API/firmware.

- [Fix UI] Thu gọn khoảng cách toàn bộ module (gap-4→3, mt-4/6→3, mb-4→3, space-y-4→3) để giảm khoảng trống lớn.
- [Fix UI] Đưa màn hình lên gần đầu trang: **Parking** LCD 20×4 + TFT ILI9341 lên ngay sau thanh công suất bể;
  **Pool** OLED lên ngay trước Remote Control Panel; **Garden** LCD 16×2 + IR lên ngay sau 4 card cảm biến.

---

## Đợt I — Compact density theo `PROMPT_TOI_UU_BO_CUC_CARD.md`

- Tạo prompt chuẩn `PROMPT_TOI_UU_BO_CUC_CARD.md` (quy tắc gap, kích thước card, lưới,
  giới hạn màn hình OLED/LCD, không card lồng card, không khoảng trống thừa).
- Áp dụng toàn 14 module: grid gap 12→10px (`gap-2.5`), margin khối 10px, space-y 10px,
  Card padding `p-3.5`, header `pb-1.5`, tiêu đề 13px, metric 22px, bảng padding 8px, main
  padding gọn `px-4 py-4` / `lg:px-6 lg:py-5`.
- **Pool OLED**: bỏ card lồng nhau, giới hạn `max-w-[340px]`, đặt gọn gần đầu trang.
- `tsc --noEmit` OK; `npm run build` OK; không đổi API/logic/firmware.

---

## Đợt J — Compact Industrial theo `writing-block (1).md`

### Giai đoạn 1 — Audit (chưa sửa logic)
- Báo cáo audit đầy đủ 14 module: `docs/COMPACT_UI_AUDIT.md` (bảng Module | Thành phần | Vấn đề | Đề xuất | Dữ liệu nguồn).

### Giai đoạn 2–4 — Triển khai theo đề xuất audit
- **Dashboard**: bỏ card "Tình trạng thiết bị" trùng với KPI ESP32 Online + System Overview; còn 2 card viz (Công suất bãi xe, Phân bố thiết bị) grid 2 cột.
- **Smart Parking**: bỏ SemiGauge công suất trùng; còn 3 card overview (radial xe/sức chứa, donut chỗ đỗ, lượt vào/ra/từ chối) + thanh progress/doanh thu; LCD/TFT giữ gần đầu trang.
- **Smart Swimming Pool**: bỏ RadialGauge thang 200 trùng Water Tank; OLED rút gọn còn 3 dòng thiết yếu (Water, Gate, Shower), vẫn max-w 340px preview.
- **Device Registry**: bỏ RadialGauge trùng; còn Donut online/offline + TopologyDiagram (grid 2 cột).
- Các module còn lại giữ nguyên theo audit (không có trùng lặp lớn).

### Kiểm thử
- `tsc --noEmit` OK; `npm run build` OK; không đổi API/handler/firmware.


---

## Đợt K — Theo `writing-block (2).md` (Visual UI/UX Redesign)

### A. Dashboard
- Bỏ khối **Truy cập nhanh** trùng với sidebar/KPI → trang gọn, ưu tiên dữ liệu.
- System Overview bổ sung dòng **thời điểm cập nhật** + trạng thái MQTT/WebSocket.
- (Từ Đợt J) đã bỏ card "Tình trạng thiết bị" trùng KPI; online/offline hiển thị qua KPI +
  Donut phân bố + Topology.

### B. Widget Design (nhất quán toàn hệ thống)
- Gauge/Tank/Thermometer/Donut/Sparkline/Line-Bar-AreaChart/Status Indicator/Equipment/
  Compact Device Card (Device Registry)/OLED-LCD-TFT Preview: kích thước đồng nhất (compact),
  có đơn vị (cm, °C, %, PWM N/A), trạng thái (ON/OFF, OPEN/CLOSED, Online/Offline) và
  thời điểm cập nhật ở header/drawer.

### C. Module UI
- Garden: biểu đồ 24h nâng cấp **AreaChart** gradient cho độ ẩm đất + nhiệt độ (dễ đọc xu hướng).
- Parking/Pool/Classroom/Devices/Telemetry/Alerts/Analytics/Settings: giữ bố cục compact
  10px, không card lồng card (đã kiểm tra toàn bộ component — 0 trường hợp thật).
- Master/Gateway: thông số kỹ thuật gọn, credential vẫn che như trước.

### D. Responsive
- Rà soát các lưới: `grid-cols-1 → sm:2 → xl:3/4`, bảng có `.table-shell` cuộn ngang,
  form Settings 2 cột trên tablet, nút điều khiển Pool đủ lớn cho mobile.
- Chưa chụp ảnh 4 breakpoint trong môi trường này — cần xác nhận trực quan trên Vercel.

### E. Design System
- Typography thống nhất (Card 13px, metric 22px, label 10px, table 12px).
- Màu trạng thái: green success, amber warning, brick critical, teal data, gray unknown.
- Border/shadow nhẹ, gradient chỉ dùng cho chart/gauge 3D, animation tắt theo reduced-motion.

### Kiểm thử
- `tsc --noEmit` OK; `npm run build` OK; không đổi backend/API/MQTT/firmware/RBAC/timing.
- Tham khảo ThingsBoard: `docs/THINGSBOARD_REFERENCE_RESEARCH.md` (chỉ học ý tưởng UI).

- [QA] Pool: khối OLED trước đây đứng riêng 1 hàng (max-w 340px) để trống bên phải → đã chuyển vào
  **cột phải của Remote Control Panel**, xếp trên Sensor Monitoring; hàng 3 cột (2+1) lấp kín, không còn khoảng trống.
  Kiểm tra các module khác: không còn hàng orphan (Garden LCD+IR 2+1, Parking LCD/TFT 1+1, Dashboard viz 1+1).
