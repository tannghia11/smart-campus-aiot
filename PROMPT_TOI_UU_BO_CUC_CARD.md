# PROMPT — TỐI ƯU BỐ CỤC CARD/VISUALIZATION (COMPACT DENSITY)

> Áp dụng cho toàn bộ frontend Smart Campus AIoT (14 module). Chỉ sửa UI/CSS,
> không đổi backend, API, WebSocket, MQTT, firmware, GPIO hay logic điều khiển.

## 1. Mục tiêu
- Các ô (card, KPI, visualization, màn hình OLED/LCD/TFT) nằm **gần nhau**, kích thước
  **nhỏ gọn vừa đủ đọc**, hạn chế tối đa khoảng trống/khoảng trắng thừa.
- Trang đặc thông tin nhưng vẫn thoáng, dễ quét mắt, không đè chữ, không tràn.

## 2. Quy tắc bố cục bắt buộc
1. **Khoảng cách chuẩn**
   - Grid gap: `12px` (`gap-3`) giữa các card; trong card `gap-2`.
   - Margin giữa các khối: `12px` (`mt-3`/`mb-3`); không dùng `mt-6`/`py-8`.
   - Main content padding: gọn (`px-4 py-4` mobile, `lg:px-6 lg:py-5` desktop).
2. **Kích thước card**
   - Card radius `14px`, padding `14px` (`p-3.5`), header `pb-1.5`, content `pt-0`.
   - Tiêu đề card `13px`, nhãn `10–10.5px`, số liệu chính `22–25px`.
   - Bảng: hàng `py-2`, chữ `12px`, header `11px`.
3. **Quy tắc lưới**
   - Dùng `grid-cols-1 sm:grid-cols-2 xl:grid-cols-3/4` cho card nhỏ.
   - Card không được giãn quá khổ: giới hạn bề rộng cho màn hình (OLED/LCD/TFT)
     tối đa ~340–380px; không cho card màn hình chiếm full hàng.
   - Các card trong cùng một hàng có chiều cao đồng đều (grid stretch), nội dung canh trên.
4. **Màn hình thiết bị (OLED/LCD/TFT)**
   - Đặt gần đầu module (sau nhóm card live monitoring).
   - Kích thước gọn (max-width ~340–380px), font monospace vừa đủ.
5. **Visualization**
   - Gauge/Tank/Donut vừa đủ card (size 110–150px), không chiếm quá 1 cột.
   - Chữ giá trị luôn đặt dưới hoặc trong tâm, không đè lên kim/vạch.
6. **Khoảng trắng**
   - Không để khu vực trống lớn: ưu tiên nội dung xếp liền kề, chia cột hợp lý.
   - Không bọc card trong wrapper thừa (tránh card lồng card).
7. **Không được thay đổi**
   - API, WebSocket, MQTT, firmware, GPIO, timing (debounce/polling/timeout), handler điều khiển.

## 3. Checklist kiểm tra
- [ ] `tsc --noEmit` pass
- [ ] `npm run build` pass
- [ ] Mỗi module không còn khoảng trống > 1 card ở giữa các khối
- [ ] OLED/LCD/TFT không chiếm full hàng, đặt gần đầu trang
- [ ] Không chữ/kim nào đè nhau
- [ ] Ghi lại vào `docs/PROGRESS_INDUSTRIAL_REDESIGN.md` + `CHANGELOG.md`
