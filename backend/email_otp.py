"""Gui ma OTP xac nhan email qua SMTP (tuy chon).

Bien moi truong (Render):
    SMTP_HOST, SMTP_PORT (587), SMTP_USER, SMTP_PASS, SMTP_FROM, SMTP_TLS (1)
    OTP_TTL_MINUTES (10)

Neu chua cau hinh SMTP -> ham tra ve False va backend tra ma demo trong response
(chi dung cho moi truong demo/chua co mail).
"""

from __future__ import annotations

import logging
import os
import smtplib
from email.message import EmailMessage

log = logging.getLogger("campus.email")


def smtp_configured() -> bool:
    return bool(os.getenv("SMTP_HOST") and os.getenv("SMTP_USER") and os.getenv("SMTP_PASS"))


def send_otp_email(to_email: str, full_name: str, code: str, ttl_minutes: int = 10) -> bool:
    """Gui mail chua ma OTP. Tra ve True neu gui thanh cong."""
    if not smtp_configured():
        log.warning("SMTP chua cau hinh - bo qua gui mail OTP cho %s", to_email)
        return False
    host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    try:
        port = int(os.getenv("SMTP_PORT", "587"))
    except ValueError:
        port = 587
    user = os.getenv("SMTP_USER", "")
    password = os.getenv("SMTP_PASS", "")
    sender = os.getenv("SMTP_FROM", user)
    use_tls = os.getenv("SMTP_TLS", "1").lower() not in ("0", "false", "no")

    msg = EmailMessage()
    msg["Subject"] = "Smart Campus AIoT - Xac nhan email dang ky"
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(
        f"Xin chao {full_name or 'ban'},\n\n"
        f"Ma xac nhan dang ky tai khoan Smart Campus AIoT cua ban la: {code}\n\n"
        f"Ma co hieu luc trong {ttl_minutes} phut. Neu ban khong yeu cau, hay bo qua email nay.\n\n"
        "-- Smart Campus AIoT Platform"
    )
    try:
        if port == 465:
            with smtplib.SMTP_SSL(host, port, timeout=15) as server:
                server.login(user, password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(host, port, timeout=15) as server:
                if use_tls:
                    server.starttls()
                server.login(user, password)
                server.send_message(msg)
        log.info("Da gui OTP toi %s", to_email)
        return True
    except Exception as exc:  # pragma: no cover
        log.error("Gui mail OTP that bai: %s", exc)
        return False
