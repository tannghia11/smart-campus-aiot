"""Gui ma OTP xac nhan email qua SMTP (tuy chon).

Bien moi truong (Render):
    SMTP_HOST, SMTP_PORT (587), SMTP_USER, SMTP_PASS, SMTP_FROM, SMTP_TLS (1)
    OTP_TTL_MINUTES (10)

Neu chua cau hinh SMTP -> ham tra ve False va backend tra ma demo trong response
(chi dung cho moi truong demo/chua co mail).
"""

from __future__ import annotations

import json
import logging
import os
import smtplib
import urllib.request
from email.message import EmailMessage

log = logging.getLogger("campus.email")


def resend_configured() -> bool:
    return bool(os.getenv("RESEND_API_KEY"))


def smtp_configured() -> bool:
    return bool(os.getenv("SMTP_HOST") and os.getenv("SMTP_USER") and os.getenv("SMTP_PASS"))


def mail_configured() -> bool:
    return resend_configured() or smtp_configured()


def mail_provider() -> str:
    if resend_configured():
        return "resend"
    if smtp_configured():
        return "smtp"
    return "none"


def _send_via_resend(to_email: str, subject: str, body: str) -> bool:
    api_key = os.getenv("RESEND_API_KEY", "")
    sender = os.getenv("RESEND_FROM", "Smart Campus AIoT <onboarding@resend.dev>")
    payload = json.dumps(
        {"from": sender, "to": [to_email], "subject": subject, "text": body}
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            ok = 200 <= resp.status < 300
            log.info("Resend gui OTP toi %s: HTTP %s", to_email, resp.status)
            return ok
    except Exception as exc:  # pragma: no cover
        log.error("Resend gui mail that bai: %s", exc)
        return False


def send_otp_email(to_email: str, full_name: str, code: str, ttl_minutes: int = 10) -> bool:
    """Gui mail chua ma OTP (Resend API hoac SMTP). Tra ve True neu gui thanh cong."""
    subject = "Smart Campus AIoT - Ma xac nhan email"
    body = (
        f"Xin chao {full_name or 'ban'},\n\n"
        f"Ma xac nhan dang ky tai khoan Smart Campus AIoT cua ban la: {code}\n\n"
        f"Ma co hieu luc trong {ttl_minutes} phut. Neu ban khong yeu cau, hay bo qua email nay.\n\n"
        "-- Smart Campus AIoT Platform"
    )

    if resend_configured():
        return _send_via_resend(to_email, subject, body)
    if not smtp_configured():
        log.warning("Chua cau hinh mail (SMTP/RESEND) - bo qua gui OTP cho %s", to_email)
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
