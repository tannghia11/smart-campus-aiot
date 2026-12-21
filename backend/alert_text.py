"""Chuẩn hoá message cảnh báo cũ (không dấu) sang tiếng Việt có dấu.

Dùng chung cho:
- `tools/backfill_alert_diacritics.py` (chạy CLI khi có quyền vào DB)
- `POST /api/alerts/normalize-text` (chạy 1 lần từ server, vd Render, khi máy
  local bị chặn IP vào DB cloud).
"""
from __future__ import annotations

import re

# Thay thế theo chuỗi (giữ nguyên phần số liệu bên trong)
PHRASES: list[tuple[str, str]] = [
    ("Mat ket noi thiet bi ", "Mất kết nối thiết bị "),
    (" - khong phan hoi ", " - không phản hồi "),
    ("Vuon truong: ", "Vườn trường: "),
    ("Vuon sau truong: ", "Vườn sau trường: "),
    ("muc nuoc ", "mực nước "),
    ("do am dat ", "độ ẩm đất "),
    ("nhiet do cao ", "nhiệt độ cao "),
    (" - can bo sung nuoc", " - cần bổ sung nước"),
    (" - cay co the chet", " - cây có thể chết"),
    (" - nguy co tran", " - nguy cơ tràn"),
    (" - da ngat bom", " - đã ngắt bơm"),
    ("muc nuoc thap - khong bat bom", "mực nước thấp - không bật bơm"),
    ("khong doc duoc DHT22", "không đọc được cảm biến DHT"),
    ("da bat quat thong gio", "đã bật quạt thông gió"),
    ("Xe khong hop le - RFID: ", "Xe không hợp lệ - RFID: "),
    (" | Bien so: ", " | Biển số: "),
    ("chua duoc dang ky trong he thong", "chưa được đăng ký trong hệ thống"),
    ("Bai xe sap day: ", "Bãi xe sắp đầy: "),
    (" cho (", " chỗ ("),
    ("Ho boi: nguoi dung ", "Hồ bơi: người dùng "),
    (" cm khong du dieu kien ho lon (", " cm không đủ điều kiện hồ lớn ("),
    (" cm khong du dieu kien ho nho (", " cm không đủ điều kiện hồ nhỏ ("),
    ("Chat luong khong khi phong A101 cao: ", "Chất lượng không khí phòng A101 cao: "),
    ("Cam bien rung phong hoc ghi nhan dao dong bat thuong", "Cảm biến rung phòng học ghi nhận dao động bất thường"),
    ("Tu choi vao ho ", "Từ chối vào hồ "),
    (" chieu cao ", " chiều cao "),
    (" duoi ", " dưới "),
    ("hồ large", "hồ lớn"),
    ("hồ small", "hồ nhỏ"),
    ("Canh bao tu Smart Garden node", "Cảnh báo từ Smart Garden node"),
    ("Canh bao tu Smart Parking node", "Cảnh báo từ Smart Parking node"),
    ("Canh bao tu Smart Swimming Pool node", "Cảnh báo từ Smart Swimming Pool node"),
    ("Canh bao he thong", "Cảnh báo hệ thống"),
    ("A101: PHAT HIEN LUA - KIEM TRA NGAY!", "A101: PHÁT HIỆN LỬA - KIỂM TRA NGAY!"),
    ("A101: Phat hien rung dong", "A101: Phát hiện rung động"),
    ("A101: Chi so khong khi ", "A101: Chỉ số không khí "),
    ("AN: PHAT HIEN LUA - KIEM TRA NGAY!", "AN: PHÁT HIỆN LỬA - KIỂM TRA NGAY!"),
    ("AN: Phat hien rung dong", "AN: Phát hiện rung động"),
    ("AN: Chi so khong khi ", "AN: Chỉ số không khí "),
    ("AN: chi so khong khi ", "AN: Chỉ số không khí "),
]

# Mẫu regex cho phần đuôi node ("... tai parking-01" -> "tại parking-01")
TAIL_RE = re.compile(r" tai (classroom|parking|pool|garden|master|expansion|payment)([A-Za-z0-9_-]*)$")


def normalize_alert_message(msg: str) -> str:
    out = msg
    for old, new in PHRASES:
        out = out.replace(old, new)
    out = TAIL_RE.sub(lambda m: f" tại {m.group(1)}{m.group(2)}", out)
    return out
