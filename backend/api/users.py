"""REST API - Quan ly ho so sinh vien / nhan su."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AuthAccount, User
from ..security import require_controller

router = APIRouter(prefix="/api/users", tags=["Users"])


class UserIn(BaseModel):
    user_code: str = Field(min_length=1, max_length=32)
    full_name: str = Field(min_length=2, max_length=120)
    user_type: Literal["student", "teacher", "staff", "visitor"] = "student"
    department: str | None = Field(default=None, max_length=100)
    rfid_uid: str | None = Field(default=None, max_length=32)
    plate_number: str | None = Field(default=None, max_length=16)
    email: str | None = Field(default=None, max_length=120)
    face_image: str | None = Field(default=None, max_length=255)


def _serialize(user: User) -> dict:
    return {
        "id": user.id,
        "user_code": user.user_code,
        "full_name": user.full_name,
        "user_type": user.user_type,
        "department": user.department,
        "rfid_uid": user.rfid_uid,
        "plate_number": user.plate_number,
        "email": user.email,
        "face_image": user.face_image,
        "status": user.status,
        "balance": float(user.balance or 0),
    }


@router.get("")
@router.get("/")
def list_users(
    q: str | None = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(User)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.full_name.like(like),
                User.user_code.like(like),
                User.rfid_uid.like(like),
                User.plate_number.like(like),
                User.department.like(like),
            )
        )
    rows = db.execute(stmt.order_by(User.full_name).limit(limit)).scalars().all()
    count_stmt = select(func.count(User.id))
    if q:
        like = f"%{q.strip()}%"
        count_stmt = count_stmt.where(
            or_(
                User.full_name.like(like),
                User.user_code.like(like),
                User.rfid_uid.like(like),
                User.plate_number.like(like),
                User.department.like(like),
            )
        )
    total = int(db.execute(count_stmt).scalar_one())
    return {"total": total, "items": [_serialize(user) for user in rows]}


@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserIn,
    db: Session = Depends(get_db),
    _user: AuthAccount = Depends(require_controller),
) -> dict:
    data = payload.model_dump()
    data["user_code"] = data["user_code"].strip()
    data["rfid_uid"] = (data.get("rfid_uid") or "").strip().upper() or None
    data["plate_number"] = (data.get("plate_number") or "").strip().upper() or None
    data["email"] = (data.get("email") or "").strip().lower() or None
    data["department"] = (data.get("department") or "").strip() or None
    data["face_image"] = (data.get("face_image") or "").strip() or None

    exists = db.execute(
        select(User.id).where(User.user_code == data["user_code"])
    ).scalar_one_or_none()
    if exists is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Ma nguoi dung da ton tai"
        )
    if data["rfid_uid"]:
        exists = db.execute(
            select(User.id).where(User.rfid_uid == data["rfid_uid"])
        ).scalar_one_or_none()
        if exists is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="RFID da duoc dang ky"
            )

    user = User(**data, status="active")
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Thong tin nguoi dung bi trung"
        )
    return _serialize(user)


__all__ = ["router"]
