"""REST API - Xac thuc JWT va dang ky tai khoan (co xac nhan email OTP)."""

from __future__ import annotations

import hashlib
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..email_otp import send_otp_email, smtp_configured
from ..models import AuthAccount, EmailVerification
from ..security import create_access_token, get_current_user, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["Auth"])
log = logging.getLogger("campus.auth")

PENDING_STATUS = "pending"


def _otp_ttl_minutes() -> int:
    try:
        return max(1, int(os.getenv("OTP_TTL_MINUTES", "10")))
    except ValueError:
        return 10


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=72)


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=6, max_length=72)


class VerifyIn(BaseModel):
    email: str = Field(min_length=3, max_length=120)
    code: str = Field(min_length=4, max_length=8)


class ResendIn(BaseModel):
    email: str = Field(min_length=3, max_length=120)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _user_info(account: AuthAccount) -> dict:
    return {
        "id": account.id,
        "email": account.email,
        "full_name": account.full_name,
        "role": account.role,
        "status": account.status,
    }


def _response(account: AuthAccount) -> dict:
    return {
        "access_token": create_access_token(account),
        "token_type": "bearer",
        "user": _user_info(account),
    }


def _hash_code(email: str, code: str) -> str:
    return hashlib.sha256(f"{email}:{code}".encode("utf-8")).hexdigest()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _issue_otp(db: Session, email: str, full_name: str) -> tuple[str, bool]:
    """Tao OTP moi, luu DB va (neu da cau hinh SMTP) gui mail. Tra ve (code, da_gui_mail)."""
    code = f"{secrets.randbelow(1_000_000):06d}"
    expires = _utcnow() + timedelta(minutes=_otp_ttl_minutes())
    # vo hieu hoa cac ma cu chua dung cua email nay
    olds = db.execute(
        select(EmailVerification).where(
            EmailVerification.email == email, EmailVerification.consumed.is_(False)
        )
    ).scalars().all()
    for old in olds:
        old.consumed = True
    db.add(
        EmailVerification(
            email=email,
            code_hash=_hash_code(email, code),
            expires_at=expires,
            attempts=0,
            consumed=False,
        )
    )
    sent = send_otp_email(email, full_name, code, _otp_ttl_minutes())
    return code, sent


@router.post("/login")
def login(payload: LoginIn, db: Session = Depends(get_db)) -> dict:
    email = _normalize_email(payload.email)
    account = db.execute(
        select(AuthAccount).where(func.lower(AuthAccount.email) == email)
    ).scalar_one_or_none()
    if account is None or not verify_password(payload.password, account.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Email hoac mat khau sai"
        )
    if account.status == PENDING_STATUS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email chưa được xác nhận. Vui lòng nhập mã OTP đã gửi tới email của bạn.",
        )
    if account.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Tai khoan da bi khoa"
        )
    return _response(account)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, db: Session = Depends(get_db)) -> dict:
    email = _normalize_email(payload.email)
    full_name = payload.full_name.strip()
    exists = db.execute(
        select(AuthAccount).where(func.lower(AuthAccount.email) == email)
    ).scalar_one_or_none()
    if exists is not None:
        if exists.status == PENDING_STATUS:
            # dang ky lai khi chua xac nhan -> cap ma moi (cho phep gui lai)
            code, sent = _issue_otp(db, email, exists.full_name)
            db.commit()
            out: dict = {
                "verification_required": True,
                "email": email,
                "email_sent": sent,
                "message": "Tài khoản đang chờ xác nhận. Mã OTP mới đã được tạo.",
            }
            if not sent:
                out["dev_code"] = code
            return out
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Email da duoc dang ky"
        )

    account = AuthAccount(
        email=email,
        full_name=full_name,
        password_hash=hash_password(payload.password),
        role="student",
        status=PENDING_STATUS,
    )
    db.add(account)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Email da duoc dang ky"
        )
    code, sent = _issue_otp(db, email, full_name)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Email da duoc dang ky"
        )
    if not smtp_configured():
        log.warning("SMTP chua cau hinh - tra ma demo cho %s", email)
    out = {
        "verification_required": True,
        "email": email,
        "email_sent": sent,
        "message": "Đã tạo tài khoản. Vui lòng nhập mã OTP 6 số đã gửi tới email để kích hoạt.",
    }
    if not sent:
        out["dev_code"] = code
    return out


@router.post("/verify")
def verify_email(payload: VerifyIn, db: Session = Depends(get_db)) -> dict:
    email = _normalize_email(payload.email)
    code = str(payload.code).strip()
    account = db.execute(
        select(AuthAccount).where(func.lower(AuthAccount.email) == email)
    ).scalar_one_or_none()
    if account is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tai khoan khong ton tai")
    if account.status == "active":
        # da xac nhan truoc do -> tra token
        return _response(account)
    row = db.execute(
        select(EmailVerification)
        .where(EmailVerification.email == email, EmailVerification.consumed.is_(False))
        .order_by(EmailVerification.id.desc())
    ).scalars().first()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chưa có mã xác nhận. Vui lòng gửi lại mã.",
        )
    now = _utcnow()
    if row.expires_at < now:
        row.consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Mã xác nhận đã hết hạn. Vui lòng gửi lại mã."
        )
    if row.attempts >= 5:
        row.consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Nhập sai quá nhiều lần. Vui lòng gửi lại mã mới.",
        )
    if _hash_code(email, code) != row.code_hash:
        row.attempts += 1
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Mã xác nhận không đúng (còn {5 - row.attempts} lần thử).",
        )
    row.consumed = True
    account.status = "active"
    db.commit()
    return _response(account)


@router.post("/resend")
def resend_otp(payload: ResendIn, db: Session = Depends(get_db)) -> dict:
    email = _normalize_email(payload.email)
    account = db.execute(
        select(AuthAccount).where(func.lower(AuthAccount.email) == email)
    ).scalar_one_or_none()
    if account is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Tai khoan khong ton tai")
    if account.status == "active":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Email nay da duoc xac nhan."
        )
    code, sent = _issue_otp(db, email, account.full_name)
    db.commit()
    out: dict = {
        "verification_required": True,
        "email": email,
        "email_sent": sent,
        "message": "Đã gửi lại mã OTP mới." if sent else "Đã tạo mã OTP mới (chưa cấu hình SMTP — dùng mã demo).",
    }
    if not sent:
        out["dev_code"] = code
    return out


@router.get("/me")
def me(user: AuthAccount = Depends(get_current_user)) -> dict:
    return _user_info(user)


__all__ = ["router"]
