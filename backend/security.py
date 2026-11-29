"""Xac thuc JWT, hash mat khau va phan quyen RBAC cho Smart Campus."""

from __future__ import annotations

import base64
import hashlib
import hmac
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from .config import get_settings
from .database import get_db
from .models import AuthAccount

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

_PBKDF2_PREFIX = "pbkdf2_sha256"
_CONTROLLER_ROLES = {"admin", "staff"}


def hash_password(plain: str) -> str:
    """Tao bcrypt hash (cost 12) tu mat khau dang chuoi."""
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt(12)).decode("ascii")


def _verify_pbkdf2(plain: str, hashed: str) -> bool:
    try:
        _, iterations, salt_b64, digest_b64 = hashed.split("$", 3)
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(digest_b64)
        actual = hashlib.pbkdf2_hmac(
            "sha256", plain.encode("utf-8"), salt, int(iterations), dklen=len(expected)
        )
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def verify_password(plain: str, hashed: str) -> bool:
    """Kiem tra mat khau, ho tro bcrypt va pbkdf2_sha256 cu."""
    if not plain or not hashed:
        return False
    try:
        if hashed.startswith(_PBKDF2_PREFIX):
            return _verify_pbkdf2(plain, hashed)
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("ascii"))
    except (ValueError, TypeError, UnicodeError):
        return False


def create_access_token(account: AuthAccount) -> str:
    """Ky JWT HS256 chua id/email/role va thoi gian het han."""
    s = get_settings()
    issued = datetime.now(timezone.utc)
    payload = {
        "sub": str(account.id),
        "email": account.email,
        "role": account.role,
        "iat": issued,
        "exp": issued + timedelta(minutes=s.auth_token_minutes),
    }
    return jwt.encode(payload, s.auth_jwt_secret, algorithm="HS256")


def _credentials_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token khong hop le hoac da het han",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)
) -> AuthAccount:
    """Doc JWT tu header Bearer va tra ve tai khoan dang active."""
    try:
        payload = jwt.decode(
            token, get_settings().auth_jwt_secret, algorithms=["HS256"]
        )
        account_id = int(payload.get("sub"))
    except (jwt.PyJWTError, TypeError, ValueError):
        raise _credentials_error()

    account = db.get(AuthAccount, account_id)
    if account is None or account.status != "active":
        raise _credentials_error()
    return account


def require_controller(
    user: AuthAccount = Depends(get_current_user),
) -> AuthAccount:
    """Chi admin/staff duoc dieu khien phan cung va cau hinh he thong."""
    if user.role not in _CONTROLLER_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tai khoan khong co quyen dieu khien he thong",
        )
    return user


__all__ = [
    "hash_password",
    "verify_password",
    "create_access_token",
    "oauth2_scheme",
    "get_current_user",
    "require_controller",
]
