"""REST API - Smart Classroom (OLED + trang thai phong hoc + voice + cua)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..context import AppContext
from ..database import get_db
from ..handlers.classroom import (
    apply_classroom_update,
    get_classroom,
    get_classroom_with_node,
    lock_dashboard_mode,
    normalize_room_id,
    serialize_classroom,
    serialize_classroom_with_node,
)
from ..handlers.common import now
from ..models import ClassroomState, Node
from ..rules import send_command
from ..topics import classroom_display_topic
from .deps import get_ctx

router = APIRouter(prefix="/api/classroom", tags=["Smart Classroom"])


class ClassroomUpdateIn(BaseModel):
    status: str | None = Field(default=None, max_length=20)
    subject: str | None = Field(default=None, max_length=80)
    teacher: str | None = Field(default=None, max_length=80)
    students: str | None = Field(default=None, max_length=20)
    room_name: str | None = Field(default=None, max_length=80)


class ClassroomDeviceIn(BaseModel):
    """Lenh dieu khien thiet bi tu Dashboard -> MQTT -> node phong hoc."""

    device: str = Field(pattern="^(light|fan|door|mode)$")
    state: str = Field(pattern="^(on|off|open|close|closed|auto|manual)$")
    mode: str | None = Field(default=None, pattern="^(auto|manual)$")


def _result(row: ClassroomState, ok: bool, db: Session) -> dict:
    return {
        **serialize_classroom(db, row),
        "topic": classroom_display_topic(row.room_id),
        "delivered": ok,
    }


@router.get("")
def list_classrooms(db: Session = Depends(get_db)) -> dict:
    rows = db.execute(
        select(ClassroomState, Node)
        .outerjoin(Node, Node.node_id == ClassroomState.node_id)
        .order_by(ClassroomState.room_id)
    ).all()
    return {"items": [serialize_classroom_with_node(row, node) for row, node in rows]}


@router.get("/{room_id}")
def get_classroom_state(room_id: str, db: Session = Depends(get_db)) -> dict:
    # 1 query JOIN (phong + node) thay vi 2 round-trip toi TiDB
    row, node = get_classroom_with_node(db, room_id)
    if db.new or db.dirty:
        db.commit()  # chi commit khi vua tao phong moi (tranh 1 round-trip)
    return serialize_classroom_with_node(row, node)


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
    """Dashboard dieu khien den / quat / cua phong hoc qua MQTT len node."""
    row = get_classroom(db, room_id)
    rid = row.room_id
    if payload.device == "mode":
        command = {
            "cmd": "mode",
            "mode": payload.state,
            "source": "dashboard",
        }
        row.device_mode = payload.state
        row.updated_at = now()
        db.flush()
        lock_dashboard_mode(rid)
    else:
        state = payload.state
        if payload.device == "door" and state == "close":
            state = "closed"
        command = {
            "cmd": payload.device,
            "state": state,
            "source": "dashboard",
        }
        if payload.mode:
            command["mode"] = payload.mode
    ok = send_command(ctx, db, row.node_id, command, source="dashboard")
    if payload.device == "mode":
        ctx.push("classroom.update", serialize_classroom(db, row))
    elif ok:
        # Cap nhat ngay de Dashboard doi nhan nut, khong phai doi telemetry/ACK.
        setattr(row, f"{payload.device}_state", state)
        row.updated_at = now()
        db.commit()
        ctx.push("classroom.update", serialize_classroom(db, row))
    return {
        "room_id": rid,
        "node_id": row.node_id,
        "command": command,
        "delivered": ok,
    }
