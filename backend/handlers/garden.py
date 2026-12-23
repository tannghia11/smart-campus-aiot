"""Phan he 3 - Smart Garden (Khu vuon thong minh).

Payload (campus/garden/data):
    {
      "node_id": "garden-01",
      "soil_moisture": 42.5,
      "temperature": 29.4,
      "humidity": 71.2,
      "light_intensity": 15400,
      "water_level": 68.0,
      "pump_state": "off",
      "pump_mode": "auto",
      "timestamp": "2026-09-26T10:20:00"
    }
"""

from __future__ import annotations

import logging

from sqlalchemy.orm import Session

from ..context import AppContext
from ..models import GardenLog
from ..rules import (
    apply_irrigation_decision,
    build_environment_alerts,
    decide_irrigation,
    get_garden_config,
)
from .common import iso, now, parse_dt, raise_alert, recent_duplicate_alert, to_float, upsert_node

log = logging.getLogger("campus.garden")


def _to_bool(value) -> bool | None:
    """ir_detected tu node: bool / 0-1 / "true"-"false"."""
    if value is None:
        return None
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    text = str(value).strip().lower()
    if text in ("1", "true", "yes", "on", "co"):
        return True
    if text in ("0", "false", "no", "off", "khong"):
        return False
    return None


def _clip(value, limit: int = 24) -> str | None:
    """Cat chuoi LCD cho vua cot DB (16 ky tu tren thiet bi)."""
    if value is None:
        return None
    text = str(value)[:limit]
    return text or None


def fast_garden_reading(ctx: AppContext, data: dict) -> None:
    """Fast-push (chay trong luong MQTT, chua ghi DB): telemetry vuon len web ngay."""
    if not isinstance(data, dict) or data.get("_retained"):
        return
    node_id = str(data.get("node_id") or "garden-01")
    recorded_at = parse_dt(data.get("timestamp") or data.get("recorded_at"))
    fan_state_raw = str(data.get("fan_state") or "").lower()
    fan_reason_raw = str(data.get("fan_reason") or "").lower()
    ctx.push(
        "garden.reading",
        {
            "node_id": node_id,
            "zone_name": str(data.get("zone") or "Vườn 01"),
            "mode": str(data.get("pump_mode") or "").lower(),
            "soil_moisture": to_float(data.get("soil_moisture"), None) if data.get("soil_moisture") is not None else None,
            "temperature": to_float(data.get("temperature"), None) if data.get("temperature") is not None else None,
            "humidity": to_float(data.get("humidity"), None) if data.get("humidity") is not None else None,
            "light_intensity": to_float(data.get("light_intensity"), None) if data.get("light_intensity") is not None else None,
            "water_level": to_float(data.get("water_level"), None) if data.get("water_level") is not None else None,
            "pump_state": str(data.get("pump_state") or "off").lower(),
            "ir_detected": _to_bool(data.get("ir_detected")),
            "fan_state": fan_state_raw if fan_state_raw in ("on", "off") else None,
            "fan_reason": fan_reason_raw[:12] if fan_reason_raw in ("auto", "manual") else None,
            "lcd_line1": _clip(data.get("lcd_line1")),
            "lcd_line2": _clip(data.get("lcd_line2")),
            "recorded_at": iso(recorded_at),
            "fast": True,
        },
    )


def handle_garden_data(ctx: AppContext, db: Session, data: dict) -> None:
    node_id = str(data.get("node_id") or "garden-01")

    upsert_node(
        db,
        node_id,
        role="garden",
        name="Smart Garden Node",
        firmware=data.get("firmware"),
        ip_address=data.get("ip"),
        mac_address=data.get("mac"),
        rssi=data.get("rssi"),
        uptime_seconds=data.get("uptime"),
        free_heap=data.get("free_heap"),
    )

    reading: dict[str, float | None] = {
        "soil_moisture": to_float(data.get("soil_moisture"), None) if data.get("soil_moisture") is not None else None,
        "temperature": to_float(data.get("temperature"), None) if data.get("temperature") is not None else None,
        "humidity": to_float(data.get("humidity"), None) if data.get("humidity") is not None else None,
        "light_intensity": to_float(data.get("light_intensity"), None) if data.get("light_intensity") is not None else None,
        "water_level": to_float(data.get("water_level"), None) if data.get("water_level") is not None else None,
    }
    ir_detected = _to_bool(data.get("ir_detected"))
    fan_state_raw = str(data.get("fan_state") or "").lower()
    fan_state = fan_state_raw if fan_state_raw in ("on", "off") else None
    fan_reason_raw = str(data.get("fan_reason") or "").lower()
    fan_reason = fan_reason_raw[:12] if fan_reason_raw in ("auto", "manual") else None
    lcd_line1 = _clip(data.get("lcd_line1"))
    lcd_line2 = _clip(data.get("lcd_line2"))
    try:
        lcd_page = int(data.get("lcd_page")) if data.get("lcd_page") is not None else None
    except (TypeError, ValueError):
        lcd_page = None

    recorded_at = parse_dt(data.get("timestamp") or data.get("recorded_at"))

    cfg = get_garden_config(db, node_id)
    if data.get("pump_mode"):
        cfg.mode = str(data["pump_mode"])

    row = GardenLog(
        node_id=node_id,
        soil_moisture=reading["soil_moisture"],
        temperature=reading["temperature"],
        humidity=reading["humidity"],
        light_intensity=reading["light_intensity"],
        water_level=reading["water_level"],
        pump_mode=cfg.mode,
        pump_state=str(data.get("pump_state") or cfg.pump_state or "off"),
        ir_detected=ir_detected,
        fan_state=fan_state,
        fan_reason=fan_reason,
        lcd_line1=lcd_line1,
        lcd_line2=lcd_line2,
        lcd_page=lcd_page,
        recorded_at=recorded_at,
    )
    db.add(row)
    db.flush()

    # ---- 1. Quyet dinh tuoi tu dong --------------------------------------
    decision = decide_irrigation(ctx, db, node_id, reading)
    # Node bao ve trang thai bom -> dong bo vao Master
    reported = str(data.get("pump_state") or "")
    if reported in ("on", "off") and reported != (cfg.pump_state or "off"):
        cfg.pump_state = reported
        db.flush()

    # ---- 2. Canh bao moi truong ------------------------------------------
    zone = cfg.zone_name
    for spec in build_environment_alerts(ctx, node_id, reading, zone, db):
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
    apply_irrigation_decision(ctx, db, decision, node_id)

    ctx.push(
        "garden.reading",
        {
            "id": row.id,
            "node_id": node_id,
            "zone_name": zone,
            "mode": cfg.mode,
            **reading,
            "pump_state": decision.pump_state,
            "pump_mode": cfg.mode,
            "auto_decision": decision.to_dict(),
            "ir_detected": ir_detected,
            "lcd_line1": lcd_line1,
            "lcd_line2": lcd_line2,
            "lcd_page": lcd_page,
            "recorded_at": iso(recorded_at),
        },
    )
    log.debug(
        "Garden %s: soil=%s temp=%s hum=%s lux=%s water=%s -> %s (%s)",
        node_id,
        reading["soil_moisture"],
        reading["temperature"],
        reading["humidity"],
        reading["light_intensity"],
        reading["water_level"],
        decision.pump_state,
        decision.reason,
    )


def handle_garden_ack(ctx: AppContext, db: Session, data: dict) -> None:
    """Node xac nhan da thuc hien lenh Master gui."""
    node_id = str(data.get("node_id") or "garden-01")
    cfg = get_garden_config(db, node_id)
    state = str(data.get("pump_state") or data.get("state") or "off")
    cfg.pump_state = "on" if state in ("on", "1", "true") else "off"
    db.commit()
    ctx.push(
        "garden.ack",
        {
            "node_id": node_id,
            "pump_state": cfg.pump_state,
            "message": data.get("message"),
            "timestamp": iso(now()),
        },
    )


def handle_garden_alert(ctx: AppContext, db: Session, data: dict) -> None:
    node_id = str(data.get("node_id") or "garden-01")
    upsert_node(db, node_id, role="garden", name="Smart Garden Node")
    raise_alert(
        ctx,
        db,
        subsystem="garden",
        level=str(data.get("level") or "warning"),
        code=str(data.get("code") or "GARDEN_ALERT"),
        message=str(data.get("message") or "Cảnh báo từ Smart Garden node"),
        node_id=node_id,
        payload=data,
    )
    db.commit()


def handle_garden_register(ctx: AppContext, db: Session, data: dict) -> None:
    node_id = str(data.get("node_id") or "garden-01")
    name = str(data.get("name") or "Smart Garden Node")
    node = upsert_node(
        db,
        node_id,
        role="garden",
        name=name,
        firmware=data.get("firmware"),
        ip_address=data.get("ip"),
        mac_address=data.get("mac"),
        touch=False,
    )
    get_garden_config(db, node_id).zone_name = str(data.get("zone") or name)
    db.commit()
    ctx.push("node.status", {"node_id": node_id, "status": node.status, "role": "garden"})
    log.info("Dang ky Smart Garden node: %s status=%s", node_id, node.status)


__all__ = [
    "handle_garden_data",
    "handle_garden_ack",
    "handle_garden_alert",
    "handle_garden_register",
]
