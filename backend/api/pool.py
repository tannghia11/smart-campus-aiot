"""REST API - Smart Swimming Pool: tong quan, lich su va dieu khien."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from ..context import AppContext
from ..database import get_db
from ..handlers.common import day_start, iso
from ..models import AuthAccount, ShowerSystemLog, SwimmingPoolLog
from ..rules import send_command
from ..security import require_controller
from ..settings_store import get_text_setting, set_setting
from .deps import get_ctx

router = APIRouter(prefix="/api/pool", tags=["Smart Swimming Pool"])

POOL_NODE_ID = "pool-01"


def _count_today(db: Session, model: object, column: object, conditions: tuple = ()) -> int:
    stmt = select(func.count()).select_from(model).where(column >= day_start(), *conditions)
    return int(db.execute(stmt).scalar_one())


@router.get("/summary")
def pool_summary(db: Session = Depends(get_db), ctx: AppContext = Depends(get_ctx)) -> dict:
    last_entry = db.execute(
        select(SwimmingPoolLog)
        .order_by(SwimmingPoolLog.recorded_at.desc(), SwimmingPoolLog.id.desc())
        .limit(1)
    ).scalar_one_or_none()
    last_shower = db.execute(
        select(ShowerSystemLog)
        .order_by(ShowerSystemLog.recorded_at.desc(), ShowerSystemLog.id.desc())
        .limit(1)
    ).scalar_one_or_none()

    gate_status = get_text_setting(
        db,
        "pool_gate_status",
        last_entry.gate_status if last_entry else "closed",
    )
    sprayer_state = get_text_setting(
        db,
        "pool_sprayer_state",
        last_shower.sprayer_state if last_shower else "off",
    )
    person_detected = get_text_setting(
        db,
        "pool_person_detected",
        "1" if last_shower and last_shower.person_detected else "0",
    ) == "1"

    return {
        "node_id": (last_entry.node_id if last_entry else None) or POOL_NODE_ID,
        "gate_status": gate_status,
        "sprayer_state": sprayer_state,
        "person_detected": person_detected,
        "last_height_cm": float(last_entry.height_cm) if last_entry else None,
        "last_pool_type": last_entry.pool_type if last_entry else None,
        "entries_today": _count_today(db, SwimmingPoolLog, SwimmingPoolLog.recorded_at),
        "granted_today": _count_today(
            db,
            SwimmingPoolLog,
            SwimmingPoolLog.recorded_at,
            (SwimmingPoolLog.access_result == "granted",),
        ),
        "denied_today": _count_today(
            db,
            SwimmingPoolLog,
            SwimmingPoolLog.recorded_at,
            (SwimmingPoolLog.access_result == "denied_height",),
        ),
        "small_today": _count_today(
            db,
            SwimmingPoolLog,
            SwimmingPoolLog.recorded_at,
            (SwimmingPoolLog.pool_type == "small",),
        ),
        "large_today": _count_today(
            db,
            SwimmingPoolLog,
            SwimmingPoolLog.recorded_at,
            (SwimmingPoolLog.pool_type == "large",),
        ),
    }


@router.get("/logs")
def pool_logs(
    limit: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
) -> dict:
    stmt = (
        select(SwimmingPoolLog)
        .options(joinedload(SwimmingPoolLog.user))
        .order_by(SwimmingPoolLog.recorded_at.desc(), SwimmingPoolLog.id.desc())
        .limit(limit)
    )
    entries = db.execute(stmt).scalars().unique().all()
    total = int(db.execute(select(func.count(SwimmingPoolLog.id))).scalar_one())

    shower_rows = db.execute(
        select(ShowerSystemLog)
        .order_by(ShowerSystemLog.recorded_at.desc(), ShowerSystemLog.id.desc())
        .limit(limit)
    ).scalars().all()

    return {
        "total": total,
        "limit": limit,
        "entries": [
            {
                "id": row.id,
                "node_id": row.node_id,
                "user_id": row.user_id,
                "full_name": row.user.full_name if row.user else None,
                "department": getattr(row.user, "department", None) if row.user else None,
                "height_cm": float(row.height_cm),
                "pool_type": row.pool_type,
                "min_required_cm": float(row.min_required_cm),
                "access_result": row.access_result,
                "gate_status": row.gate_status,
                "note": row.note,
                "recorded_at": iso(row.recorded_at),
            }
            for row in entries
        ],
        "showers": [
            {
                "id": row.id,
                "node_id": row.node_id,
                "person_detected": bool(row.person_detected),
                "sprayer_state": row.sprayer_state,
                "trigger_mode": row.trigger_mode,
                "recorded_at": iso(row.recorded_at),
            }
            for row in shower_rows
        ],
    }


class PoolControl(BaseModel):
    gate: Literal["open", "closed"] | None = None
    sprayer: Literal["on", "off"] | None = None


@router.post("/control")
def pool_control(
    payload: PoolControl,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    _user: AuthAccount = Depends(require_controller),
) -> dict:
    if payload.gate is None and payload.sprayer is None:
        raise HTTPException(status_code=422, detail="Can it nhat gate hoac sprayer")

    gate_status = get_text_setting(db, "pool_gate_status", "closed")
    sprayer_state = get_text_setting(db, "pool_sprayer_state", "off")
    commands: list[dict] = []

    if payload.gate is not None:
        gate_status = payload.gate
        set_setting(db, "pool_gate_status", gate_status)
        commands.append({"cmd": "gate", "state": gate_status})
    if payload.sprayer is not None:
        sprayer_state = payload.sprayer
        set_setting(db, "pool_sprayer_state", sprayer_state)
        commands.append({"cmd": "sprayer", "state": sprayer_state})

    db.commit()
    results = [
        send_command(ctx, db, POOL_NODE_ID, command, source="dashboard")
        for command in commands
    ]
    return {
        "node_id": POOL_NODE_ID,
        "delivered": bool(results) and all(results),
        "gate_status": gate_status,
        "sprayer_state": sprayer_state,
    }


__all__ = ["router"]
