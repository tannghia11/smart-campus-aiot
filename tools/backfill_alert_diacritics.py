"""Chuẩn hoá message cảnh báo CŨ trong DB sang tiếng Việt có dấu (backfill 1 lần).

Chỉ sửa cột alerts.message — không đụng dữ liệu khác.
Chạy thử:  python tools/backfill_alert_diacritics.py --dry-run
Chạy thật: python tools/backfill_alert_diacritics.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

def _load_env(path: str) -> None:
    """Nap file env (vd .env.cloud) vao os.environ TRUOC khi import backend (backend doc .env)."""
    import os

    p = Path(path)
    if not p.exists():
        print(f"Khong thay env file: {p}")
        return
    for line in p.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ[key.strip()] = val.strip().strip('"').strip("'")
    print(f"Da nap env tu {p}")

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
TAIL_RE = re.compile(r" tai (classroom|parking|pool|garden|master|expansion)([A-Za-z0-9_-]*)$")


def normalize(msg: str) -> str:
    out = msg
    for old, new in PHRASES:
        out = out.replace(old, new)
    out = TAIL_RE.sub(lambda m: f" tại {m.group(1)}{m.group(2)}", out)
    return out


def main() -> int:
    dry = "--dry-run" in sys.argv
    env_file = ".env"
    if "--env-file" in sys.argv:
        env_file = sys.argv[sys.argv.index("--env-file") + 1]
    _load_env(env_file)

    from sqlalchemy import select
    from backend.database import SessionLocal
    from backend.models import Alert

    db = SessionLocal()
    changed = 0
    samples: list[tuple[str, str]] = []
    try:
        rows = db.execute(select(Alert)).scalars().all()
        for alert in rows:
            if not alert.message:
                continue
            new_msg = normalize(alert.message)
            if new_msg != alert.message:
                if len(samples) < 8:
                    samples.append((alert.message, new_msg))
                alert.message = new_msg
                changed += 1
        if dry:
            db.rollback()
        else:
            db.commit()
    finally:
        db.close()

    print(f"Tổng cảnh báo: {len(rows) if 'rows' in dir() else '?'} | cần sửa: {changed} | {'DRY-RUN (không ghi)' if dry else 'ĐÃ GHI DB'}")
    for old, new in samples:
        print("  -", old[:95])
        print("    ->", new[:95])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
