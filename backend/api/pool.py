"""REST API - Smart Swimming Pool: tong quan, lich su va dieu khien."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session, joinedload

from ..context import AppContext
from ..database import get_db
from ..handlers.common import day_start, iso
from ..models import AuthAccount, ShowerSystemLog, SwimmingPoolLog
from ..rules import send_command
from ..security import require_controller
from ..settings_store import get_settings_map, set_setting
from .deps import get_ctx

router = APIRouter(prefix="/api/pool", tags=["Smart Swimming Pool"])

POOL_NODE_ID = "pool-01"


# 1 cau SQL duy nhat: 5 so lieu trong ngay + ban ghi cuoi cua 2 bang.
# Moi subquery chi tra toi da 1 dong nen chi phi thap, doi lai chi 1 round-trip
# thay vi 10 lan di ve TiDB.
_POOL_SUMMARY_SQL = text(
    """
    SELECT
        (SELECT COUNT(*) FROM swimming_pool_logs WHERE recorded_at >= :today) AS entries_today,
        (SELECT COUNT(*) FROM swimming_pool_logs
          WHERE recorded_at >= :today AND access_result = 'granted') AS granted_today,
        (SELECT COUNT(*) FROM swimming_pool_logs
          WHERE recorded_at >= :today AND access_result = 'denied_height') AS denied_today,
        (SELECT COUNT(*) FROM swimming_pool_logs
          WHERE recorded_at >= :today AND pool_type = 'small') AS small_today,
        (SELECT COUNT(*) FROM swimming_pool_logs
          WHERE recorded_at >= :today AND pool_type = 'large') AS large_today,
        (SELECT node_id FROM swimming_pool_logs
          ORDER BY recorded_at DESC, id DESC LIMIT 1) AS last_node_id,
        (SELECT height_cm FROM swimming_pool_logs
          ORDER BY recorded_at DESC, id DESC LIMIT 1) AS last_height_cm,
        (SELECT pool_type FROM swimming_pool_logs
          ORDER BY recorded_at DESC, id DESC LIMIT 1) AS last_pool_type,
        (SELECT gate_status FROM swimming_pool_logs
          ORDER BY recorded_at DESC, id DESC LIMIT 1) AS last_gate_status,
        (SELECT sprayer_state FROM shower_system_logs
          ORDER BY recorded_at DESC, id DESC LIMIT 1) AS last_sprayer_state,
        (SELECT person_detected FROM shower_system_logs
          ORDER BY recorded_at DESC, id DESC LIMIT 1) AS last_person_detected
    """
)


@router.get("/summary")
def pool_summary(db: Session = Depends(get_db), ctx: AppContext = Depends(get_ctx)) -> dict:
    row = db.execute(_POOL_SUMMARY_SQL, {"today": day_start()}).mappings().one()

    settings = get_settings_map(
        db,
        ("pool_gate_status", "pool_sprayer_state", "pool_person_detected", "pool_mode"),
        {
            "pool_gate_status": row["last_gate_status"] or "closed",
            "pool_sprayer_state": row["last_sprayer_state"] or "off",
            "pool_person_detected": "1" if row["last_person_detected"] else "0",
            "pool_mode": "auto",
        },
    )

    return {
        "node_id": row["last_node_id"] or POOL_NODE_ID,
        "gate_status": settings["pool_gate_status"],
        "sprayer_state": settings["pool_sprayer_state"],
        "person_detected": settings["pool_person_detected"] == "1",
        "mode": settings["pool_mode"],
        "last_height_cm": float(row["last_height_cm"]) if row["last_height_cm"] is not None else None,
        "last_pool_type": row["last_pool_type"],
        "entries_today": int(row["entries_today"] or 0),
        "granted_today": int(row["granted_today"] or 0),
        "denied_today": int(row["denied_today"] or 0),
        "small_today": int(row["small_today"] or 0),
        "large_today": int(row["large_today"] or 0),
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
    mode: Literal["auto", "manual"] | None = None


@router.post("/control")
def pool_control(
    payload: PoolControl,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    _user: AuthAccount = Depends(require_controller),
) -> dict:
    if payload.gate is None and payload.sprayer is None and payload.mode is None:
        raise HTTPException(status_code=422, detail="Can it nhat gate, sprayer hoac mode")

    current = get_settings_map(
        db,
        ("pool_gate_status", "pool_sprayer_state", "pool_mode"),
        {"pool_gate_status": "closed", "pool_sprayer_state": "off", "pool_mode": "auto"},
    )
    gate_status = current["pool_gate_status"]
    sprayer_state = current["pool_sprayer_state"]
    mode = current["pool_mode"]
    commands: list[dict] = []

    if payload.gate is not None:
        gate_status = payload.gate
        set_setting(db, "pool_gate_status", gate_status)
        commands.append({"cmd": "gate", "state": gate_status})
    if payload.sprayer is not None:
        sprayer_state = payload.sprayer
        set_setting(db, "pool_sprayer_state", sprayer_state)
        commands.append({"cmd": "sprayer", "state": sprayer_state})
    if payload.mode is not None:
        mode = payload.mode
        set_setting(db, "pool_mode", mode)
        commands.append({"cmd": "mode", "state": mode})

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
        "mode": mode,
    }


__all__ = ["router"]
