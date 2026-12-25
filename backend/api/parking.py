"""REST API - Smart Parking."""

from __future__ import annotations

import json

from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import desc, func, or_, select, text
from sqlalchemy.orm import Session, joinedload

from ..context import AppContext
from ..database import get_db
from ..settings_store import get_raw_setting
from ..handlers.common import day_start, iso
from ..models import Alert, AuthAccount, Node, ParkingLog, User
from ..rules import send_command
from ..security import require_controller
from .deps import get_ctx

router = APIRouter(prefix="/api/parking", tags=["Smart Parking"])

# 4 so lieu trong ngay trong 1 round-trip (truoc day la 4 query rieng).
_PARKING_TODAY_SQL = text(
    """
    SELECT
        (SELECT COUNT(*) FROM parking_logs
          WHERE event = 'entry' AND event_time >= :today) AS entries_today,
        (SELECT COUNT(*) FROM parking_logs
          WHERE event = 'exit' AND event_time >= :today) AS exits_today,
        (SELECT COUNT(*) FROM parking_logs
          WHERE auth_result = 'denied' AND event_time >= :today) AS denied_today,
        (SELECT COALESCE(SUM(fee), 0) FROM parking_logs
          WHERE event = 'exit' AND event_time >= :today) AS revenue_today
    """
)


def _iso_vn(dt) -> str | None:
    """Gio thiet bi da la gio VN (khong kem mui gio) -> them +07:00 de web hien dung."""
    if dt is None:
        return None
    return dt.replace(tzinfo=None).isoformat(timespec="seconds") + "+07:00"


def _serialize_log(row: ParkingLog) -> dict:
    return {
        "id": row.id,
        "node_id": row.node_id,
        "event": row.event,
        "event_time": _iso_vn(row.event_time),
        "rfid_uid": row.rfid_uid,
        "plate_number": row.plate_number,
        "full_name": row.user.full_name if row.user else None,
        "user_type": row.user_type,
        "barrier_status": row.barrier_status,
        "auth_result": row.auth_result,
        "match_type": row.match_type,
        "face_recognized": row.face_recognized,
        "entry_time": _iso_vn(row.entry_time),
        "exit_time": _iso_vn(row.exit_time),
        "duration_minutes": row.duration_minutes,
        "fee": float(row.fee or 0),
        "image_path": row.image_path,
        "note": row.note,
    }


@router.get("/summary")
def parking_summary(db: Session = Depends(get_db), ctx: AppContext = Depends(get_ctx)) -> dict:
    today = day_start()
    capacity = ctx.settings.parking_capacity

    # Xe dang trong bai, gom theo loai (1 query thay vi keo het ban ghi ve Python)
    inside_rows = db.execute(
        select(
            ParkingLog.user_type,
            func.count(ParkingLog.id),
        )
        .where(ParkingLog.event == "entry", ParkingLog.exit_time.is_(None))
        .group_by(ParkingLog.user_type)
    ).all()

    by_type: dict[str, int] = {}
    inside_now = 0
    for user_type, count in inside_rows:
        key = user_type or "unknown"
        number = int(count)
        by_type[key] = by_type.get(key, 0) + number
        inside_now += number

    today_row = db.execute(_PARKING_TODAY_SQL, {"today": today}).mappings().one()

    # ---- 2 node bai xe: parking-01 (giu xe RFID) + parking-02 (canh bao chay/khi) ----
    node_rows = db.execute(
        select(Node).where(Node.role == "parking").order_by(Node.node_id)
    ).scalars().all()
    nodes = [
        {
            "node_id": n.node_id,
            "name": n.name,
            "status": n.status,
            "firmware": n.firmware,
            "ip_address": n.ip_address,
            "mac_address": n.mac_address,
            "rssi": n.rssi,
            "last_seen": iso(n.last_seen),
        }
        for n in node_rows
    ]

    # Trang thai chay/khi: lay canh bao moi nhat cua parking-02
    _FIRE_CODES = ("PARKING_FLAME", "PARKING_GAS_LEAK", "PARKING_SAFE")
    last_fire = db.execute(
        select(Alert)
        .where(Alert.node_id == "parking-02", Alert.code.in_(_FIRE_CODES))
        .order_by(desc(Alert.id))
        .limit(1)
    ).scalar_one_or_none()
    if last_fire is None:
        fire = {"status": "unknown", "code": None, "message": None, "created_at": None, "acknowledged": None}
    else:
        fire = {
            "status": "alarm" if last_fire.code in ("PARKING_FLAME", "PARKING_GAS_LEAK") else "safe",
            "code": last_fire.code,
            "message": last_fire.message,
            "created_at": iso(last_fire.created_at),
            "acknowledged": bool(last_fire.acknowledged),
        }

    _lcd = None
    try:
        from ..models import ParkingLcdState
        _row = db.get(ParkingLcdState, "parking-01")
        if _row is not None:
            _lcd = {
                "node_id": _row.node_id,
                "page": _row.page,
                "lines": _row.lines or [],
                "light_pct": _row.light_pct,
                "light_ok": _row.light_ok,
                "light_level": _row.light_level,
                "occupied": _row.occupied,
                "available": _row.available,
                **(_row.extras or {}),
                "updated_at": iso(_row.updated_at),
            }
    except Exception:
        _lcd = None

    # Uu tien so lieu tu mach (lcd.occupied + available) lam suc chua / xe trong bai
    if _lcd and _lcd.get("occupied") is not None and _lcd.get("available") is not None:
        try:
            inside_now = int(_lcd["occupied"])
            capacity = inside_now + int(_lcd["available"])
        except (TypeError, ValueError):
            pass

    # Tu choi hom nay = so canh bao the la / bai day cua parking-01 trong ngay
    denied_today = int(today_row["denied_today"] or 0)
    try:
        _today_alerts = db.execute(
            select(func.count(Alert.id)).where(
                Alert.node_id == "parking-01",
                Alert.code.in_(("PARKING_UNKNOWN_CARD", "PARKING_FULL")),
                Alert.created_at >= today,
            )
        ).scalar_one()
        denied_today = int(_today_alerts or 0)
    except Exception:
        pass

    _cfg = None
    try:
        from ..models import ParkingConfigState
        _crow = db.get(ParkingConfigState, "parking-01")
        if _crow is not None:
            _cfg = _crow.config
    except Exception:
        _cfg = None

    _p02 = None
    try:
        from ..models import Parking02State
        _p02row = db.get(Parking02State, "parking-02")
        if _p02row is not None:
            _p02 = {**(_p02row.data or {}), "updated_at": iso(_p02row.updated_at)}
    except Exception:
        _p02 = None

    return {
        "lcd": _lcd,
        "config": _cfg,
        "parking02": _p02,
        "nodes": nodes,
        "fire": fire,
        "inside_now": inside_now,
        "capacity": capacity,
        "occupancy_pct": round(inside_now / capacity * 100, 1) if capacity else 0.0,
        "entries_today": int(today_row["entries_today"] or 0),
        "exits_today": int(today_row["exits_today"] or 0),
        "denied_today": denied_today,
        "revenue_today": float(today_row["revenue_today"] or 0),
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


@router.get("/cards")
def parking_cards(db: Session = Depends(get_db)) -> dict:
    """Danh sach the RFID dang ky tren parking-01 (tu mach qua MQTT)."""
    from ..models import ParkingCardsState

    row = db.get(ParkingCardsState, "parking-01")
    if row is None:
        return {"node_id": "parking-01", "pending_uid": None, "max_cards": 50, "cards": [], "updated_at": None}
    return {
        "node_id": row.node_id,
        "pending_uid": row.pending_uid,
        "max_cards": row.max_cards or 50,
        "cards": row.cards or [],
        "updated_at": iso(row.updated_at),
    }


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
