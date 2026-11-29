"""REST API - Smart Parking."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session, joinedload

from ..context import AppContext
from ..database import get_db
from ..handlers.common import day_start, iso
from ..models import AuthAccount, ParkingLog, User
from ..rules import send_command
from ..security import require_controller
from .deps import get_ctx

router = APIRouter(prefix="/api/parking", tags=["Smart Parking"])


def _serialize_log(row: ParkingLog) -> dict:
    return {
        "id": row.id,
        "node_id": row.node_id,
        "event": row.event,
        "event_time": iso(row.event_time),
        "rfid_uid": row.rfid_uid,
        "plate_number": row.plate_number,
        "full_name": row.user.full_name if row.user else None,
        "user_type": row.user_type,
        "barrier_status": row.barrier_status,
        "auth_result": row.auth_result,
        "match_type": row.match_type,
        "face_recognized": row.face_recognized,
        "entry_time": iso(row.entry_time),
        "exit_time": iso(row.exit_time),
        "duration_minutes": row.duration_minutes,
        "fee": float(row.fee or 0),
        "image_path": row.image_path,
        "note": row.note,
    }


@router.get("/summary")
def parking_summary(db: Session = Depends(get_db), ctx: AppContext = Depends(get_ctx)) -> dict:
    today = day_start()
    capacity = ctx.settings.parking_capacity

    inside = db.execute(
        select(ParkingLog).where(
            ParkingLog.event == "entry", ParkingLog.exit_time.is_(None)
        )
    ).scalars().all()

    entries_today = db.execute(
        select(func.count(ParkingLog.id)).where(
            ParkingLog.event == "entry", ParkingLog.event_time >= today
        )
    ).scalar_one()
    exits_today = db.execute(
        select(func.count(ParkingLog.id)).where(
            ParkingLog.event == "exit", ParkingLog.event_time >= today
        )
    ).scalar_one()
    denied_today = db.execute(
        select(func.count(ParkingLog.id)).where(
            ParkingLog.auth_result == "denied", ParkingLog.event_time >= today
        )
    ).scalar_one()
    revenue_today = db.execute(
        select(func.coalesce(func.sum(ParkingLog.fee), 0)).where(
            ParkingLog.event == "exit", ParkingLog.event_time >= today
        )
    ).scalar_one()

    by_type: dict[str, int] = {}
    for row in inside:
        key = row.user_type or "unknown"
        by_type[key] = by_type.get(key, 0) + 1

    return {
        "inside_now": len(inside),
        "capacity": capacity,
        "occupancy_pct": round(len(inside) / capacity * 100, 1) if capacity else 0.0,
        "entries_today": int(entries_today),
        "exits_today": int(exits_today),
        "denied_today": int(denied_today),
        "revenue_today": float(revenue_today or 0),
        "by_user_type": by_type,
    }


@router.get("/logs")
def parking_logs(
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    event: str | None = None,
    auth_result: str | None = None,
    q: str | None = None,
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(ParkingLog).options(joinedload(ParkingLog.user))
    if event:
        stmt = stmt.where(ParkingLog.event == event)
    if auth_result:
        stmt = stmt.where(ParkingLog.auth_result == auth_result)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(
            or_(ParkingLog.plate_number.like(like), ParkingLog.rfid_uid.like(like))
        )
    stmt = stmt.order_by(desc(ParkingLog.event_time), desc(ParkingLog.id)).limit(limit).offset(offset)
    rows = db.execute(stmt).scalars().all()
    total = db.execute(select(func.count()).select_from(stmt.subquery())).scalar_one()
    return {"total": total, "limit": limit, "offset": offset, "items": [_serialize_log(r) for r in rows]}


@router.get("/occupied")
def occupied(db: Session = Depends(get_db)) -> dict:
    rows = (
        db.execute(
            select(ParkingLog)
            .options(joinedload(ParkingLog.user))
            .where(ParkingLog.event == "entry", ParkingLog.exit_time.is_(None))
            .order_by(ParkingLog.event_time.desc())
        )
        .scalars()
        .all()
    )
    return {"total": len(rows), "items": [_serialize_log(r) for r in rows]}


class ParkingControl(BaseModel):
    gate: Literal["open", "closed", "deny"]
    node_id: str = "parking-01"


@router.post("/control")
def parking_control(
    payload: ParkingControl,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    _user: AuthAccount = Depends(require_controller),
) -> dict:
    ok = send_command(
        ctx, db, payload.node_id, {"cmd": "gate", "state": payload.gate}, source="dashboard"
    )
    return {"node_id": payload.node_id, "delivered": ok, "gate_status": payload.gate}


@router.get("/users")
def list_users(
    q: str | None = None,
    user_type: str | None = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(User)
    if user_type:
        stmt = stmt.where(User.user_type == user_type)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(
            or_(User.full_name.like(like), User.user_code.like(like), User.rfid_uid.like(like))
        )
    rows = db.execute(stmt.order_by(User.full_name).limit(limit)).scalars().all()
    return {
        "items": [
            {
                "id": u.id,
                "user_code": u.user_code,
                "full_name": u.full_name,
                "user_type": u.user_type,
                "rfid_uid": u.rfid_uid,
                "plate_number": u.plate_number,
                "department": u.department,
                "face_image": u.face_image,
                "balance": float(u.balance or 0),
                "status": u.status,
            }
            for u in rows
        ]
    }
