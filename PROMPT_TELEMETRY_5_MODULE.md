# PROMPT — Telemetry 5 module: biểu đồ đường đầy đủ + bảng ghi

## Bối cảnh
- Frontend Next.js tại `smart_campus/`.
- Trang **Live Telemetry** (`smart_campus/src/components/campus/LiveTelemetryClient.tsx`) có 5 node:
  `garden-01`, `classroom_a101`, `pool-01`, `parking-01`, `parking-02`.
- Hiện mỗi node chưa có đủ **cả hai** thứ:
  1. **Biểu đồ đường (line chart) theo thời gian** đầy đủ.
  2. **Bảng ghi (table) các bản ghi/mẫu telemetry**.
- Cụ thể: `classroom_a101` thiếu bảng ghi; `pool-01` chỉ có biểu đồ cột nhỏ thay vì biểu đồ đường.
- Trang **Automation Rules** và **Smart Swimming Pool** chưa hiển thị khối telemetry 5 module.

## Yêu cầu
1. Tạo component dùng chung `TelemetryOverview` hiển thị telemetry của **5 module**:
   - Mỗi module có **biểu đồ đường theo thời gian** + **bảng ghi**.
   - Dùng lại API/WebSocket hiện có, không thêm backend mới, không sửa logic điều khiển.
   - `garden-01`: đường đất/nhiệt độ/độ ẩm/mực nước từ `/api/garden/history`.
   - `classroom_a101`: tích lũy mẫu WebSocket `classroom.update` (seed từ `/api/classroom`),
     đường nhiệt độ/độ ẩm/không khí + bảng mẫu.
   - `pool-01`: đường mực nước thực (cm) theo thời gian từ `/api/pool/logs` + bảng lượt cấp nước.
   - `parking-01`: đường xe VÀO/RA theo giờ từ `/api/parking/logs` + bảng lịch sử bãi xe.
   - `parking-02`: tích lũy mẫu WebSocket `parking.telemetry` (seed từ `/api/parking/summary`),
     đường nhiệt độ/độ ẩm/khí gas + bảng mẫu.
2. Nhúng `TelemetryOverview` vào:
   - `AutomationRulesClient.tsx`
   - `SwimmingPoolClient.tsx`
3. Sửa trang Live Telemetry:
   - `classroom_a101`: bổ sung bảng mẫu telemetry.
   - `pool-01`: thay biểu đồ cột nhỏ bằng biểu đồ đường mực nước theo thời gian.
4. Giữ nguyên phong cách UI hiện có (Card, data-table, Badge, màu thương hiệu).
5. Chỉ hiển thị dữ liệu thật; không bịa số liệu, không thêm CRUD/rule engine.

## Kiểm tra
- `npx tsc --noEmit` (hoặc `npm run lint` / `npm run build`) trong `smart_campus/`.
