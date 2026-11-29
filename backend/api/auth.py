"""REST API - Xac thuc JWT va dang ky tai khoan sinh vien."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AuthAccount
from ..security import create_access_token, get_current_user, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["Auth"])


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=72)


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=6, max_length=72)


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
    if account.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Tai khoan da bi khoa"
        )
    return _response(account)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, db: Session = Depends(get_db)) -> dict:
    email = _normalize_email(payload.email)
    exists = db.execute(
        select(AuthAccount.id).where(func.lower(AuthAccount.email) == email)
    ).scalar_one_or_none()
    if exists is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Email da duoc dang ky"
        )
    account = AuthAccount(
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role="student",
        status="active",
    )
    db.add(account)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Email da duoc dang ky"
        )
    return _response(account)


@router.get("/me")
def me(user: AuthAccount = Depends(get_current_user)) -> dict:
    return _user_info(user)


__all__ = ["router"]
