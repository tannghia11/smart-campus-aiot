"""Bo quyet dinh tu dong (Automation & Monitoring) cua Smart Campus Master.

Quyet dinh dua tren du lieu thu thap tu ESP32 + nguong cau hinh trong .env:
  * Tuoi tu dong khi do am dat duoi nguong va muc nuoc du
  * Tat bom khi dat duoc nguong / het thoi gian toi toi da / can
  * Sinh canh bao: thieu nuoc, nhiet do cao, mat ket noi thiet bi
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from datetime import timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from .context import AppContext
from .handlers.common import now, raise_alert, recent_duplicate_alert
from .models import ControlCommand, GardenNode, Node
from .settings_store import get_public_settings
from .topics import control_topic

log = logging.getLogger("campus.rules")


@dataclass
class Decision:
    """Ket qua qua trinh quyet dinh."""

    action: str = "hold"  # on | off | hold
    reason: str = ""
    pump_state: str = "off"
    command: dict[str, Any] | None = None
    alerts: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "action": self.action,
            "reason": self.reason,
            "pump_state": self.pump_state,
            "command": self.command,
            "alerts": self.alerts,
        }


def get_garden_config(db: Session, node_id: str) -> GardenNode:
    cfg = db.execute(
        select(GardenNode).where(GardenNode.node_id == node_id)
    ).scalar_one_or_none()
    if cfg is None:
        cfg = GardenNode(node_id=node_id, zone_name=f"Vườn {node_id}")
        db.add(cfg)
        db.flush()
    return cfg


# ---------------------------------------------------------------------------
# 1. Tuoi tu dong
# ---------------------------------------------------------------------------
def decide_irrigation(
    ctx: AppContext,
    db: Session,
    node_id: str,
    reading: dict[str, float | None],
) -> Decision:
    s = ctx.settings
    # Nguong co the chinh tu Dashboard (system_settings), fallback ve .env
    th = get_public_settings(db)
    soil_min = float(th.get("garden_soil_min", s.garden_soil_min))
    soil_max = float(th.get("garden_soil_max", s.garden_soil_max))
    water_low = float(th.get("garden_water_low", s.garden_water_low))
    pump_max = int(th.get("garden_pump_max_seconds", s.garden_pump_max_seconds))
    cooldown = int(th.get("garden_pump_cooldown", s.garden_pump_cooldown))
    cfg = get_garden_config(db, node_id)
    soil = reading.get("soil_moisture")
    water = reading.get("water_level")
    soil_threshold = float(cfg.soil_threshold or soil_min)

    decision = Decision(pump_state=cfg.pump_state or "off")

    # --- Chuyen che do Manual -> Master chi bao loi, khong tu dieu khien ---
    if cfg.mode == "manual":
        decision.reason = "Che do Manual: Master khong tu dieu khien bom"
        decision.action = "hold"
        return decision

    if soil is None:
        decision.reason = "Khong doc duoc do am dat"
        decision.action = "hold"
        return decision

    decision_now = now()


    # --- 1. Canh bao thieu nuoc (luon uu tien) ---
    if water is not None and water <= water_low:
        if cfg.pump_state == "on":
            decision.action = "off"
            decision.pump_state = "off"
            decision.reason = f"Mực nước thấp ({water}%) → dừng bơm"
            decision.command = {"cmd": "pump", "state": "off", "reason": decision.reason}
        else:
            decision.reason = f"Mực nước thấp ({water}%) → không tưới"
            decision.action = "hold"
        decision.alerts.append(
            {
                "level": "critical",
                "code": "GARDEN_LOW_WATER",
                "message": f"{cfg.zone_name}: mực nước {water}% - cần bổ sung nước",
                "payload": {"node_id": node_id, "water_level": water},
            }
        )
        return decision

    # --- 2. Bom dang chay: kiem tra dieu kien dung ---
    if cfg.pump_state == "on":
        elapsed = (
            (decision_now - cfg.updated_at).total_seconds() if cfg.updated_at else 0.0
        )
        if soil >= soil_max:
            decision.action = "off"
            decision.pump_state = "off"
            decision.reason = f"Độ ẩm đất đã đạt ngưỡng tối đa ({soil}%)"
            decision.command = {"cmd": "pump", "state": "off", "reason": decision.reason}
        elif elapsed >= pump_max:
            decision.action = "off"
            decision.pump_state = "off"
            decision.reason = f"Đã tưới đủ {int(elapsed)}s (giới hạn {pump_max}s)"
            decision.command = {"cmd": "pump", "state": "off", "reason": decision.reason}
        else:
            decision.action = "hold"
            decision.pump_state = "on"
            decision.reason = f"Bơm đang chạy ({int(elapsed)}s/{pump_max}s)"
        return decision

    # --- 3. Bom dang tat: kiem tra dieu kien bat ---
    if soil < soil_threshold:
        last = cfg.last_watered_at
        cooling = last is not None and (decision_now - last) < timedelta(
            seconds=cooldown
        )
        if cooling:
            remain = int(cooldown - (decision_now - last).total_seconds())
            decision.action = "hold"
            decision.reason = f"Chờ nghỉ {remain}s để đảm bảo tưới xong"
        else:
            decision.action = "on"
            decision.pump_state = "on"
            decision.reason = (
                f"Độ ẩm đất thấp ({soil}% < {soil_threshold}%) → bật bơm tưới"
            )
            decision.command = {
                "cmd": "pump",
                "state": "on",
                "duration": pump_max,
                "reason": decision.reason,
            }
    else:
        decision.action = "hold"
        decision.pump_state = "off"
        decision.reason = f"Độ ẩm đất {soil}% đạt ngưỡng ({soil_threshold}%)"
    return decision


# ---------------------------------------------------------------------------
# 2. Canh bao moi truong
# ---------------------------------------------------------------------------
def build_environment_alerts(
    ctx: AppContext,
    node_id: str,
    reading: dict[str, float | None],
    zone: str,
    db: Session | None = None,
) -> list[dict[str, Any]]:
    s = ctx.settings
    th = get_public_settings(db) if db is not None else {}
    temp_high = float(th.get("garden_temp_high", s.garden_temp_high))
    water_high = float(th.get("garden_water_high", s.garden_water_high))
    alerts: list[dict[str, Any]] = []
    temp = reading.get("temperature")
    water = reading.get("water_level")
    soil = reading.get("soil_moisture")

    if temp is not None and temp >= temp_high:
        alerts.append(
            {
                "level": "warning",
                "code": "GARDEN_TEMP_HIGH",
                "message": f"{zone}: nhiệt độ cao {temp}°C",
                "payload": {"node_id": node_id, "temperature": temp},
            }
        )
    if water is not None and water >= water_high:
        alerts.append(
            {
                "level": "info",
                "code": "GARDEN_WATER_OVERFLOW",
                "message": f"{zone}: mực nước cao {water}% - nguy cơ tràn",
                "payload": {"node_id": node_id, "water_level": water},
            }
        )
    if soil is not None and soil <= 10:
        alerts.append(
            {
                "level": "critical",
                "code": "GARDEN_SOIL_CRITICAL",
                "message": f"{zone}: độ ẩm đất {soil}% - cây có thể chết",
                "payload": {"node_id": node_id, "soil_moisture": soil},
            }
        )
    return alerts


# ---------------------------------------------------------------------------
# 3. Phat hien mat ket noi thiet bi
# ---------------------------------------------------------------------------
def check_offline_nodes(ctx: AppContext, db: Session) -> list[str]:
    """Tra ve danh sach node vua chuyen sang offline (canh bao 1 lan)."""
    s = ctx.settings
    changed: list[str] = []
    nodes = db.execute(select(Node).where(Node.role != "master")).scalars().all()
    for node in nodes:
        if node.status == "offline":
            continue
        last = node.last_seen
        if last is None:
            continue
        if (now() - last).total_seconds() > s.node_offline_seconds:
            node.status = "offline"
            changed.append(node.node_id)
            if recent_duplicate_alert(db, "SYSTEM_NODE_OFFLINE", 600, node_id=node.node_id) is None:
                raise_alert(
                    ctx,
                    db,
                    subsystem="system",
                    level="critical",
                    code="SYSTEM_NODE_OFFLINE",
                    message=(
                        f"Mất kết nối thiết bị {node.node_id} ({node.name}) - "
                        f"không phản hồi {s.node_offline_seconds}s"
                    ),
                    node_id=node.node_id,
                    payload={"node_id": node.node_id, "last_seen": str(last)},
                )
    if changed:
        db.commit()
        for node_id in changed:
            ctx.push("node.status", {"node_id": node_id, "status": "offline"})
            log.warning("Node offline: %s", node_id)
    return changed


# ---------------------------------------------------------------------------
# 4. Gui lenh dieu khien xuong node
# ---------------------------------------------------------------------------
def send_command(
    ctx: AppContext,
    db: Session,
    node_id: str,
    command: dict[str, Any],
    source: str = "master",
) -> bool:
    payload = {
        "node_id": node_id,
        "timestamp": now().isoformat(timespec="seconds"),
        **command,
    }
    topic = control_topic(node_id)
    ok = ctx.mqtt.publish(topic, payload)
    db.add(
        ControlCommand(
            node_id=node_id,
            command=str(command.get("cmd") or "unknown"),
            payload=payload,
            source=source,
            result="sent" if ok else "failed",
        )
    )
    db.commit()
    ctx.push("control.sent", {"node_id": node_id, "topic": topic, "payload": payload, "ok": ok})
    log.info("Master -> %s : %s (%s)", node_id, payload, "OK" if ok else "FAIL")
    return ok


def apply_irrigation_decision(ctx: AppContext, db: Session, decision: Decision, node_id: str) -> None:
    """Dung sau khi xu ly du lieu: cap nhat trang thai + gui lenh + sinh canh bao."""
    cfg = get_garden_config(db, node_id)
    if decision.pump_state != (cfg.pump_state or "off"):
        cfg.pump_state = decision.pump_state
        if decision.pump_state == "off" and cfg.mode == "auto":
            cfg.last_watered_at = now()
        db.flush()

    if decision.command:
        send_command(ctx, db, node_id, decision.command, source="auto-irrigation")

    for spec in decision.alerts:
        if recent_duplicate_alert(db, spec["code"], 1200, node_id=node_id) is None:
            raise_alert(
                ctx,
                db,
                subsystem="garden",
                level=spec.get("level", "warning"),
                code=spec["code"],
                message=spec["message"],
                node_id=node_id,
                payload=spec.get("payload"),
            )
    db.commit()


__all__ = [
    "Decision",
    "decide_irrigation",
    "build_environment_alerts",
    "check_offline_nodes",
    "send_command",
    "apply_irrigation_decision",
    "get_garden_config",
]
