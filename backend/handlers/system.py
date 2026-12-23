"""Phan he Master Control: trang thai node, lenh dieu khien, canh bao he thong."""

from __future__ import annotations

import logging
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..context import AppContext
from ..models import Alert
from .common import iso, now, parse_dt, raise_alert, upsert_node

log = logging.getLogger("campus.system")

VALID_ROLES = {"parking", "pool", "garden", "expansion", "master"}


def _seen_at(value) -> datetime:
    """Timestamp thiet bi gui len; bo qua gia tri loi/1970 do NTP chua dong bo."""
    seen = parse_dt(value, default=now())
    if seen.year < 2020:
        return now()
    return seen


def handle_node_status(ctx: AppContext, db: Session, topic: str, data: dict) -> None:
    """Heartbeat / trang thai online-offline tu ESP32 gui len (retained)."""
    # Ban retained phat lai khi backend vua subscribe lai (restart) KHONG phai tin song
    # -> bo qua, tranh ghi de trang thai online/offline that.
    if data.get("_retained"):
        return
    parts = topic.split("/")
    node_id = str(data.get("node_id") or (parts[2] if len(parts) > 2 else "unknown"))
    role = str(data.get("role") or "unknown")
    if role not in VALID_ROLES:
        role = "expansion"
    status = str(data.get("status") or "online")
    # Tin song den ngay luc nay -> dung gio backend nhan duoc, KHONG tin dong ho thiet bi
    # (dong ho board co the chua dong bo NTP / bi tro -> truoc day lam offline gia).
    seen_at = now()
    if status != "offline":
        status = "online"

    upsert_node(
        db,
        node_id,
        role=role,
        name=str(data.get("name") or f"Node {node_id}"),
        firmware=data.get("firmware"),
        ip_address=data.get("ip"),
        mac_address=data.get("mac"),
        rssi=data.get("rssi"),
        uptime_seconds=data.get("uptime"),
        free_heap=data.get("free_heap"),
        status=status,
        last_seen=seen_at,
    )
    # Node online tro lai -> tu dong xac nhan cac canh bao mat ket noi cu cua node do
    if status == "online":
        try:
            stale = db.execute(
                select(Alert).where(
                    Alert.code == "SYSTEM_NODE_OFFLINE",
                    Alert.node_id == node_id,
                    Alert.acknowledged.is_(False),
                )
            ).scalars().all()
            if stale:
                ack_at = now()
                for alert in stale:
                    alert.acknowledged = True
                    alert.acknowledged_at = ack_at
                log.info("Auto-ack %s canh bao offline cua %s", len(stale), node_id)
        except Exception as exc:  # pragma: no cover
            log.warning("Auto-ack offline alert loi: %s", exc)
    db.commit()
    log.debug("Heartbeat %s (%s) status=%s", node_id, role, status)


def handle_master_status(ctx: AppContext, db: Session, data: dict) -> None:
    """Trang thai gateway master (retained). Bo qua heartbeat do chinh backend phat
    (source=backend) - chi tin heartbeat that tu board gateway ESP (master_01)."""
    if str(data.get("source") or "").lower() == "backend":
        return
    if data.get("_retained"):
        return
    seen_at = now()
    status = str(data.get("status") or "online")
    if (now() - seen_at).total_seconds() > ctx.settings.node_offline_seconds:
        status = "offline"
    upsert_node(
        db,
        "master",
        role="master",
        name=str(data.get("name") or data.get("node_id") or "Smart Campus Master"),
        ip_address=data.get("ip"),
        firmware=data.get("firmware"),
        uptime_seconds=data.get("uptime"),
        free_heap=data.get("free_heap"),
        status=status,
        last_seen=seen_at,
    )
    db.commit()
    ctx.push("system.status", {**data, "status": status, "last_seen": iso(seen_at)})


def handle_control_command(ctx: AppContext, db: Session, data: dict) -> None:
    """
    Nhan lenh dieu khien tu node gui len (vi du: node bao "gat lai", "dong dong").
    Master phan tich va phan hoi qua Dashboard.
    """
    node_id = str(data.get("node_id") or "unknown")
    cmd = str(data.get("cmd") or "unknown")
    if cmd in ("reboot", "restart"):
        ctx.push(
            "control.request",
            {"node_id": node_id, "cmd": cmd, "reason": data.get("reason"), "at": iso(now())},
        )
        log.info("Node %s yeu cau %s", node_id, cmd)
    else:
        ctx.push("control.request", {"node_id": node_id, "cmd": cmd, "data": data})


def fast_node_status(ctx: AppContext, topic: str, data: dict) -> None:
    """Fast-push (chay trong luong MQTT, chua ghi DB): day node.status len web ngay."""
    if not isinstance(data, dict) or data.get("_retained"):
        return
    parts = topic.split("/")
    node_id = str(data.get("node_id") or (parts[2] if len(parts) > 2 else "unknown"))
    role = str(data.get("role") or "unknown")
    if role not in VALID_ROLES:
        role = "expansion"
    status = str(data.get("status") or "online")
    if status != "offline":
        status = "online"
    ctx.push(
        "node.status",
        {
            "node_id": node_id,
            "name": data.get("name"),
            "role": role,
            "status": status,
            "ip": data.get("ip"),
            "rssi": data.get("rssi"),
            "uptime": data.get("uptime"),
            "free_heap": data.get("free_heap"),
            "timestamp": iso(now()),
            "last_seen": iso(now()),
            "fast": True,
        },
    )


def handle_register(ctx: AppContext, db: Session, data: dict) -> None:
    """Node moi bat dau lam viec -> Master tu dong dang ky vao bang `nodes`."""
    node_id = str(data.get("node_id") or "").strip()
    if not node_id:
        return
    role = str(data.get("role") or "expansion")
    if role not in VALID_ROLES:
        role = "expansion"
    node = upsert_node(
        db,
        node_id,
        role=role,
        name=str(data.get("name") or f"Node {node_id}"),
        location=data.get("location"),
        firmware=data.get("firmware"),
        ip_address=data.get("ip"),
        mac_address=data.get("mac"),
        touch=False,
    )
    db.commit()
    log.info(
        "Dang ky node: %s role=%s ip=%s status=%s",
        node_id,
        role,
        data.get("ip"),
        node.status,
    )
    ctx.push(
        "node.status",
        {
            "node_id": node_id,
            "name": data.get("name"),
            "role": role,
            "status": node.status,
            "ip": data.get("ip"),
            "timestamp": iso(now()),
        },
    )


def handle_system_alert(ctx: AppContext, db: Session, data: dict) -> None:
    """Bao dong cam bien / canh bao chung cua he thong (topic campus/system/alert)."""
    raise_alert(
        ctx,
        db,
        subsystem=str(data.get("subsystem") or "system"),
        level=str(data.get("level") or "info"),
        code=str(data.get("code") or "SYSTEM_ALERT"),
        message=str(data.get("message") or "Cảnh báo hệ thống"),
        node_id=data.get("node_id"),
        payload=data,
    )
    db.commit()


__all__ = [
    "handle_node_status",
    "handle_master_status",
    "handle_control_command",
    "handle_register",
    "handle_system_alert",
]
