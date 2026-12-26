"""Phan he Smart Swimming Pool: do chieu cao, mo cua va tam trang."""

from __future__ import annotations

import logging
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..context import AppContext
from ..models import ShowerSystemLog, SwimmingPoolLog, User
from ..settings_store import get_float_setting, set_setting
from .common import (
    iso,
    parse_dt,
    raise_alert,
    recent_duplicate_alert,
    to_float,
    upsert_node,
)

log = logging.getLogger("campus.pool")

DEFAULT_NODE_ID = "pool-01"


def _as_bool(value: object) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value != 0
    return str(value or "").strip().lower() in {"1", "true", "yes", "on"}


def _normalize_pool_type(value: object) -> str:
    kind = str(value or "").strip().lower()
    return kind if kind in {"small", "large"} else "small"


def _normalize_gate(value: object) -> str:
    state = str(value or "").strip().lower()
    return state if state in {"open", "closed"} else "closed"


def _normalize_sprayer(value: object) -> str:
    state = str(value or "").strip().lower()
    return "on" if state in {"on", "1", "true", "yes"} else "off"


def _resolve_user(db: Session, user_id: object, rfid_uid: object) -> User | None:
    if user_id not in (None, "", 0, "0"):
        try:
            user = db.get(User, int(user_id))
            if user is not None:
                return user
        except (TypeError, ValueError):
            pass
    uid = str(rfid_uid or "").strip().upper()
    if uid:
        return db.execute(select(User).where(User.rfid_uid == uid)).scalar_one_or_none()
    return None


def handle_pool_register(ctx: AppContext, db: Session, data: dict) -> None:
    """Dang ky node pool-01 vao registry va day trang thai len Dashboard."""
    node_id = str(data.get("node_id") or DEFAULT_NODE_ID)
    node = upsert_node(
        db,
        node_id,
        role="pool",
        name=str(data.get("name") or "Smart Swimming Pool Node"),
        location=data.get("location"),
        firmware=data.get("firmware"),
        ip_address=data.get("ip"),
        mac_address=data.get("mac"),
        touch=False,
    )
    db.commit()
    ctx.push("node.status", {"node_id": node_id, "status": node.status, "role": "pool"})
    log.info("Dang ky pool node: %s status=%s", node_id, node.status)


def handle_pool_entry(ctx: AppContext, db: Session, data: dict) -> None:
    """Kiem tra chieu cao theo nguong, luu log, mo cua va canh bao khi tu choi."""
    node_id = str(data.get("node_id") or DEFAULT_NODE_ID)
    pool_type = _normalize_pool_type(data.get("pool_type"))
    settings = ctx.settings
    fallback = (
        settings.pool_small_min_cm
        if pool_type == "small"
        else settings.pool_large_min_cm
    )
    min_required = Decimal(
        str(
            get_float_setting(
                db,
                f"pool_{pool_type}_min_cm",
                float(fallback),
            )
        )
    )

    height = to_float(data.get("height_cm") if data.get("height_cm") not in (None, "") else data.get("height"), 0.0)
    height_cm = Decimal(str(round(min(max(height, 0.0), 999.99), 2)))
    access_result = "granted" if height_cm >= min_required else "denied_height"

    gate_status = _normalize_gate(
        data.get("gate_status")
        or ("open" if access_result == "granted" else "closed")
    )
    rfid_uid = str(data.get("rfid_uid") or "").strip().upper() or None
    user = _resolve_user(db, data.get("user_id"), rfid_uid)
    face_recognized = data.get("face_recognized")
    note = data.get("note")
    if not note:
        note = (
            "Dat nguong chieu cao"
            if access_result == "granted"
            else f"Chieu cao {float(height_cm):g} cm thap hon {float(min_required):g} cm"
        )

    upsert_node(
        db,
        node_id,
        role="pool",
        name="Smart Swimming Pool Node",
        firmware=data.get("firmware"),
        ip_address=data.get("ip"),
        mac_address=data.get("mac"),
        rssi=data.get("rssi"),
        uptime_seconds=data.get("uptime"),
        free_heap=data.get("free_heap"),
    )

    recorded_at = parse_dt(data.get("timestamp") or data.get("recorded_at"))
    row = SwimmingPoolLog(
        node_id=node_id,
        user_id=user.id if user else None,
        height_cm=height_cm,
        pool_type=pool_type,
        min_required_cm=min_required,
        access_result=access_result,
        gate_status=gate_status,
        note=str(note)[:255],
        recorded_at=recorded_at,
    )
    db.add(row)
    db.flush()
    set_setting(db, "pool_gate_status", gate_status)

    if access_result == "denied_height" and recent_duplicate_alert(
        db, "POOL_DENIED_HEIGHT", 600, node_id=node_id
    ) is None:
        raise_alert(
            ctx,
            db,
            subsystem="pool",
            level="warning",
            code="POOL_DENIED_HEIGHT",
            message=(
                f"Từ chối vào hồ {pool_type}: chiều cao {float(height_cm):g} cm "
                f"dưới {float(min_required):g} cm tại {node_id}"
            ),
            node_id=node_id,
            payload={
                "log_id": row.id,
                "height_cm": float(height_cm),
                "pool_type": pool_type,
                "min_required_cm": float(min_required),
                "rfid_uid": rfid_uid,
            },
        )

    db.commit()
    ctx.push(
        "pool.entry",
        {
            "id": row.id,
            "node_id": node_id,
            "user_id": row.user_id,
            "rfid_uid": rfid_uid,
            "full_name": user.full_name if user else None,
            "department": getattr(user, "department", None) if user else None,
            "face_recognized": face_recognized,
            "height_cm": float(height_cm),
            "pool_type": pool_type,
            "min_required_cm": float(min_required),
            "access_result": access_result,
            "gate_status": gate_status,
            "note": row.note,
            "recorded_at": iso(recorded_at),
        },
    )
    log.info("Pool %s: %s cm / %s -> %s", node_id, height_cm, pool_type, access_result)


def fast_pool_shower(ctx: AppContext, data: dict) -> None:
    """Fast-push (chay trong luong MQTT, chua ghi DB): trang thai voi sen len web ngay."""
    if not isinstance(data, dict) or data.get("_retained"):
        return
    node_id = str(data.get("node_id") or DEFAULT_NODE_ID)
    person_detected = _as_bool(data.get("person_detected"))
    sprayer_state = _normalize_sprayer(
        data.get("sprayer_state")
        if data.get("sprayer_state") not in (None, "")
        else ("on" if person_detected else "off")
    )
    trigger_mode = str(data.get("trigger_mode") or "auto").strip().lower()
    if trigger_mode not in {"auto", "manual"}:
        trigger_mode = "auto"
    recorded_at = parse_dt(data.get("timestamp") or data.get("recorded_at"))
    ctx.push(
        "pool.shower",
        {
            "node_id": node_id,
            "person_detected": person_detected,
            "sprayer_state": sprayer_state,
            "trigger_mode": trigger_mode,
            "recorded_at": iso(recorded_at),
            "fast": True,
        },
    )


def handle_pool_shower(ctx: AppContext, db: Session, data: dict) -> None:
    """Luu su kien cam bien nguoi / van phun va cap nhat trang thai hien tai."""
    node_id = str(data.get("node_id") or DEFAULT_NODE_ID)
    person_detected = _as_bool(data.get("person_detected"))
    sprayer_state = _normalize_sprayer(
        data.get("sprayer_state")
        if data.get("sprayer_state") not in (None, "")
        else ("on" if person_detected else "off")
    )
    trigger_mode = str(data.get("trigger_mode") or "auto").strip().lower()
    if trigger_mode not in {"auto", "manual"}:
        trigger_mode = "auto"

    recorded_at = parse_dt(data.get("timestamp") or data.get("recorded_at"))

    upsert_node(
        db,
        node_id,
        role="pool",
        name="Smart Swimming Pool Node",
        ip_address=data.get("ip"),
        firmware=data.get("firmware"),
    )

    row = ShowerSystemLog(
        node_id=node_id,
        person_detected=person_detected,
        sprayer_state=sprayer_state,
        trigger_mode=trigger_mode,
        recorded_at=recorded_at,
    )
    db.add(row)
    db.flush()
    set_setting(db, "pool_sprayer_state", sprayer_state)
    set_setting(db, "pool_person_detected", "1" if person_detected else "0")
    set_setting(db, "pool_mode", trigger_mode)
    db.commit()

    ctx.push(
        "pool.shower",
        {
            "id": row.id,
            "node_id": node_id,
            "person_detected": person_detected,
            "sprayer_state": sprayer_state,
            "trigger_mode": trigger_mode,
            "recorded_at": iso(recorded_at),
        },
    )
    log.info("Pool shower %s: person=%s sprayer=%s", node_id, person_detected, sprayer_state)


def handle_pool_alert(ctx: AppContext, db: Session, data: dict) -> None:
    """Nhan canh bao tu node ho boi va day vao Alert Center."""
    node_id = str(data.get("node_id") or DEFAULT_NODE_ID)
    upsert_node(db, node_id, role="pool", name="Smart Swimming Pool Node")
    raise_alert(
        ctx,
        db,
        subsystem="pool",
        level=str(data.get("level") or "warning"),
        code=str(data.get("code") or "POOL_ALERT"),
        message=str(data.get("message") or "Cảnh báo từ Smart Swimming Pool node"),
        node_id=node_id,
        payload=data,
    )
    db.commit()


__all__ = [
    "handle_pool_entry",
    "handle_pool_shower",
    "handle_pool_alert",
    "handle_pool_register",
]
