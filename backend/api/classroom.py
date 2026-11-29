"""REST API - Smart Classroom (OLED + trang thai phong hoc + voice + van tay)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from ..context import AppContext
from ..database import get_db
from ..handlers.classroom import (
    apply_classroom_update,
    get_classroom,
    normalize_room_id,
    serialize_access,
    serialize_classroom,
)
from ..models import ClassroomAccessLog, ClassroomState
from ..rules import send_command
from ..topics import classroom_display_topic
from .deps import get_ctx

router = APIRouter(prefix="/api/classroom", tags=["Smart Classroom"])


class ClassroomUpdateIn(BaseModel):
    status: str | None = Field(default=None, max_length=20)
    subject: str | None = Field(default=None, max_length=80)
    teacher: str | None = Field(default=None, max_length=80)
    students: str | None = Field(default=None, max_length=20)
    temp: float | None = Field(default=None, ge=-20, le=80)
    humidity: float | None = Field(default=None, ge=0, le=100)
    room_name: str | None = Field(default=None, max_length=80)


class ClassroomDeviceIn(BaseModel):
    """Lenh dieu khien thiet bi tu Dashboard -> MQTT -> node phong hoc."""

    device: str = Field(pattern="^(light|fan)$")
    state: str = Field(pattern="^(on|off)$")
    mode: str | None = Field(default=None, pattern="^(auto|manual)$")


def _result(row: ClassroomState, ok: bool, db: Session) -> dict:
    return {
        **serialize_classroom(db, row),
        "topic": classroom_display_topic(row.room_id),
        "delivered": ok,
    }


@router.get("")
def list_classrooms(db: Session = Depends(get_db)) -> dict:
    rows = db.execute(select(ClassroomState).order_by(ClassroomState.room_id)).scalars().all()
    return {"items": [serialize_classroom(db, r) for r in rows]}


@router.get("/{room_id}")
def get_classroom_state(room_id: str, db: Session = Depends(get_db)) -> dict:
    row = get_classroom(db, room_id)
    db.commit()
    return serialize_classroom(db, row)


@router.get("/{room_id}/access")
def classroom_access_log(
    room_id: str,
    limit: int = Query(20, ge=1, le=200),
    db: Session = Depends(get_db),
) -> dict:
    """Lich su quet van tay R305 tai phong (diem danh / ra vao)."""
    rid = normalize_room_id(room_id)
    rows = (
        db.execute(
            select(ClassroomAccessLog)
            .where(ClassroomAccessLog.room_id == rid)
            .order_by(desc(ClassroomAccessLog.id))
            .limit(limit)
        )
        .scalars()
        .all()
    )
    return {"room_id": rid, "items": [serialize_access(db, r) for r in rows]}


@router.post("/{room_id}/control")
def control_classroom(
    room_id: str,
    payload: ClassroomUpdateIn,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
) -> dict:
    """Dashboard cap nhat trang thai phong -> day noi dung xuong OLED."""
    row, ok = apply_classroom_update(
        ctx,
        db,
        normalize_room_id(room_id),
        payload.model_dump(exclude_none=True),
        source="dashboard",
    )
    return _result(row, ok, db)


@router.post("/{room_id}/display")
def display_classroom(
    room_id: str,
    payload: ClassroomUpdateIn,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
) -> dict:
    """API/AI cap nhat noi dung hien thi OLED cua phong."""
    row, ok = apply_classroom_update(
        ctx,
        db,
        normalize_room_id(room_id),
        payload.model_dump(exclude_none=True),
        source="api",
    )
    return _result(row, ok, db)


@router.post("/{room_id}/device")
def control_classroom_device(
    room_id: str,
    payload: ClassroomDeviceIn,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
) -> dict:
    """Dashboard dieu khien den / quat phong hoc qua MQTT len node."""
    row = get_classroom(db, room_id)
    rid = row.room_id
    command = {
        "cmd": payload.device,
        "state": payload.state,
        "source": "dashboard",
    }
    if payload.mode:
        command["mode"] = payload.mode
    ok = send_command(ctx, db, row.node_id, command, source="dashboard")
    return {
        "room_id": rid,
        "node_id": row.node_id,
        "command": command,
        "delivered": ok,
    }
