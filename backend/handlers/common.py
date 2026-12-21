"""Tien ich dung chung: parse payload, tao alert, format du lieu."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..context import AppContext
from ..models import Alert

log = logging.getLogger("campus.util")


# --------------------------------------------------------------------- time
def now() -> datetime:
    return datetime.now(timezone.utc).astimezone().replace(tzinfo=None)


def iso(dt: datetime | None) -> str | None:
    return dt.isoformat(timespec="seconds") if dt else None


def parse_dt(value: Any, default: datetime | None = None) -> datetime:
    """Chap nhan ISO-8601 / epoch giay / epoch milli."""
    if value is None or value == "":
        return default or now()
    if isinstance(value, (int, float)):
        ts = float(value)
        if ts > 1e11:  # milliseconds
            ts /= 1000.0
        return datetime.fromtimestamp(ts, tz=timezone.utc).astimezone().replace(tzinfo=None)
    if isinstance(value, datetime):
        return value.replace(tzinfo=None)
    text = str(value).strip()
    numeric = text.lstrip("-").replace(".", "", 1)
    if numeric.isdigit():
        ts = float(text)
        if ts > 1e11:  # milliseconds
            ts /= 1000.0
        return datetime.fromtimestamp(ts, tz=timezone.utc).astimezone().replace(tzinfo=None)
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(text)
        if dt.tzinfo is not None:
            dt = dt.astimezone().replace(tzinfo=None)
        return dt
    except ValueError:
        pass
    for fmt in ("%Y-%m-%d %H:%M:%S", "%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%H:%M:%S"):
        try:
            return datetime.strptime(text, fmt)
        except ValueError:
            continue
    log.debug("Khong parse duoc datetime: %r", value)
    return default or now()


def day_start(dt: datetime | None = None) -> datetime:
    d = (dt or now()).replace(hour=0, minute=0, second=0, microsecond=0)
    return d


# -------------------------------------------------------------------- money
def to_float(value: Any, default: float = 0.0) -> float:
    if value is None or value == "":
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def to_decimal(value: Any, default: str = "0.00") -> Decimal:
    if value is None or value == "":
        return Decimal(default)
    try:
        return Decimal(str(value))
    except Exception:
        return Decimal(default)


# ------------------------------------------------------------------- alerts
def raise_alert(
    ctx: AppContext,
    db: Session,
    *,
    subsystem: str,
    level: str,
    code: str,
    message: str,
    node_id: str | None = None,
    payload: dict | None = None,
    push: bool = True,
) -> Alert:
    """Tao 1 canh bao trong DB + day len Alert Center tren Dashboard."""
    alert = Alert(
        node_id=node_id,
        subsystem=subsystem,
        level=level,
        code=code,
        message=message,
        payload=payload or {},
    )
    db.add(alert)
    db.flush()
    if push:
        log.warning("[ALERT][%s][%s] %s - %s", subsystem, level, code, message)
        ctx.push(
            "alert.new",
            {
                "id": alert.id,
                "node_id": node_id,
                "subsystem": subsystem,
                "level": level,
                "code": code,
                "message": message,
                "payload": payload or {},
                "acknowledged": False,
                "created_at": iso(alert.created_at) or now().isoformat(timespec="seconds"),
            },
        )
    return alert


def recent_duplicate_alert(
    db: Session, code: str, within_seconds: int = 120, node_id: str | None = None
) -> Alert | None:
    """Tranh spam canh bao: tim canh bao cung ma (cung node neu co) trong khoang thoi gian ngan."""
    from datetime import timedelta

    stmt = select(Alert).where(Alert.code == code, Alert.acknowledged.is_(False))
    if node_id:
        stmt = stmt.where(Alert.node_id == node_id)
    stmt = stmt.order_by(Alert.id.desc()).limit(1)
    last = db.execute(stmt).scalar_one_or_none()
    if last and last.created_at and last.created_at >= now() - timedelta(seconds=within_seconds):
        return last
    return None


# ------------------------------------------------------------- device status
def upsert_node(
    db: Session,
    node_id: str,
    *,
    role: str = "unknown",
    name: str | None = None,
    touch: bool = True,
    **fields: Any,
) -> Any:
    """Tao hoac cap nhat dong trong bang `nodes` (dung cho heartbeat/status).

    `touch=True` (mac dinh) danh dau node vua gui du lieu that su => online.
    `touch=False` chi cap nhat metadata (VD registration retained), khong lam
    moi `last_seen`/`status` de tranh bien retained message cu thanh online.
    """
    from ..models import Node

    explicit_status = fields.pop("status", None)
    explicit_last_seen = fields.pop("last_seen", None)

    node = db.get(Node, node_id)
    if node is None:
        node = Node(node_id=node_id, name=name or node_id, role=role)
        db.add(node)
    if name:
        node.name = name
    if role and role != "unknown":
        node.role = role
    for key, value in fields.items():
        if value is not None and hasattr(node, key):
            setattr(node, key, value)
    if explicit_last_seen is not None:
        node.last_seen = explicit_last_seen
    elif touch:
        node.last_seen = now()
    if explicit_status is not None:
        node.status = explicit_status
    elif touch:
        node.status = "online"
    db.flush()
    return node


def serialize(obj: Any) -> Any:
    """Chuyen object ORM sang dict phong hop JSON."""
    from sqlalchemy import inspect as sa_inspect

    if obj is None:
        return None
    if isinstance(obj, (list, tuple)):
        return [serialize(i) for i in obj]
    if not hasattr(obj, "__table__"):
        return obj
    data: dict[str, Any] = {}
    for column in sa_inspect(obj).mapper.column_attrs:
        value = getattr(obj, column.key)
        if isinstance(value, datetime):
            value = iso(value)
        elif isinstance(value, Decimal):
            value = float(value)
        data[column.key] = value
    return data
