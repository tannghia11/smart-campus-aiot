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
| D | Classroom + Device Registry + Telemetry + Network + Rules + Alerts + Analytics | ⏳ Chờ |
| E | AI Assistant waveform + Admin/Settings + responsive QA + báo cáo ThingsBoard 3 repo | ⏳ Chờ |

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
