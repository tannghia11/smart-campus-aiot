"""REST API - Smart Garden + dieu khien tuoi."""

from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import desc, select, text
from sqlalchemy.orm import Session

from ..context import AppContext
from ..database import get_db
from ..handlers.common import iso, now
from ..models import AuthAccount, GardenLog, GardenNode
from ..rules import get_garden_config, send_command
from ..security import require_controller
from .deps import get_ctx

router = APIRouter(prefix="/api/garden", tags=["Smart Garden"])


def _serialize_latest_row(row: dict) -> dict:
    """Chuyen dong ket qua cua query gop thanh cung shape nhu _serialize()."""
    return {
        "id": row["latest_id"],
        "node_id": row["node_id"],
        "soil_moisture": float(row["soil_moisture"]) if row["soil_moisture"] is not None else None,
        "temperature": float(row["temperature"]) if row["temperature"] is not None else None,
        "humidity": float(row["humidity"]) if row["humidity"] is not None else None,
        "light_intensity": float(row["light_intensity"]) if row["light_intensity"] is not None else None,
        "water_level": float(row["water_level"]) if row["water_level"] is not None else None,
        "pump_state": row["garden_pump_state"],
        "pump_mode": row["garden_pump_mode"],
        "ir_detected": row["ir_detected"],
        "fan_state": row.get("garden_fan_state"),
        "fan_reason": row.get("garden_fan_reason"),
        "lcd_line1": row["lcd_line1"],
        "lcd_line2": row["lcd_line2"],
        "lcd_page": row["lcd_page"],
        "recorded_at": iso(row["garden_recorded_at"]),
    }


# 1 round-trip: moi node + ban ghi garden_logs moi nhat cua node do.
_GARDEN_SUMMARY_SQL = text(
    """
    SELECT
        gn.node_id,
        gn.zone_name,
        gn.mode,
        gn.pump_state,
        gn.soil_threshold,
        gn.last_watered_at,
        gl.id AS latest_id,
        gl.soil_moisture,
        gl.temperature,
        gl.humidity,
        gl.light_intensity,
        gl.water_level,
        gl.pump_state AS garden_pump_state,
        gl.pump_mode AS garden_pump_mode,
        gl.ir_detected,
        gl.fan_state AS garden_fan_state,
        gl.fan_reason AS garden_fan_reason,
        gl.lcd_line1,
        gl.lcd_line2,
        gl.lcd_page,
        gl.recorded_at AS garden_recorded_at
    FROM garden_nodes AS gn
    LEFT JOIN (
        SELECT * FROM (
            SELECT
                logs.*,
                ROW_NUMBER() OVER (
                    PARTITION BY logs.node_id
                    ORDER BY logs.recorded_at DESC, logs.id DESC
                ) AS rn
            FROM garden_logs AS logs
        ) AS ranked
        WHERE ranked.rn = 1
    ) AS gl ON gl.node_id = gn.node_id
    ORDER BY gn.node_id
    """
)


def _serialize(row: GardenLog) -> dict:
    return {
        "id": row.id,
        "node_id": row.node_id,
        "soil_moisture": float(row.soil_moisture) if row.soil_moisture is not None else None,
        "temperature": float(row.temperature) if row.temperature is not None else None,
        "humidity": float(row.humidity) if row.humidity is not None else None,
        "light_intensity": float(row.light_intensity) if row.light_intensity is not None else None,
        "water_level": float(row.water_level) if row.water_level is not None else None,
        "pump_state": row.pump_state,
        "pump_mode": row.pump_mode,
        "ir_detected": row.ir_detected,
        "fan_state": getattr(row, "fan_state", None),
        "fan_reason": getattr(row, "fan_reason", None),
        "lcd_line1": row.lcd_line1,
        "lcd_line2": row.lcd_line2,
        "lcd_page": row.lcd_page,
        "recorded_at": iso(row.recorded_at),
    }


@router.get("/summary")
def garden_summary(db: Session = Depends(get_db), ctx: AppContext = Depends(get_ctx)) -> dict:
    rows = db.execute(_GARDEN_SUMMARY_SQL).mappings().all()

    zones: list[dict] = []
    for row in rows:
        zones.append(
            {
                "node_id": row["node_id"],
                "zone_name": row["zone_name"] or row["node_id"],
                "mode": row["mode"] or "auto",
                "pump_state": row["pump_state"] or "off",
                "soil_threshold": (
                    float(row["soil_threshold"])
                    if row["soil_threshold"] is not None
                    else ctx.settings.garden_soil_min
                ),
                "last_watered_at": iso(row["last_watered_at"]),
                "latest": _serialize_latest_row(row) if row["latest_id"] is not None else None,
            }
        )

    return {
        "zones": zones,
        "thresholds": {
            "soil_min": ctx.settings.garden_soil_min,
            "soil_max": ctx.settings.garden_soil_max,
            "water_low": ctx.settings.garden_water_low,
            "water_high": ctx.settings.garden_water_high,
            "temp_high": ctx.settings.garden_temp_high,
            "pump_max_seconds": ctx.settings.garden_pump_max_seconds,
        },
    }


@router.get("/history")
def garden_history(
    node_id: str | None = None,
    hours: int = Query(24, ge=1, le=720),
    limit: int = Query(300, ge=1, le=2000),
    db: Session = Depends(get_db),
) -> dict:
    since = now() - timedelta(hours=hours)
    stmt = select(GardenLog).where(GardenLog.recorded_at >= since)
    if node_id:
        stmt = stmt.where(GardenLog.node_id == node_id)
    rows = db.execute(stmt.order_by(desc(GardenLog.recorded_at)).limit(limit)).scalars().all()
    items = [_serialize(r) for r in reversed(rows)]
    return {"node_id": node_id, "hours": hours, "count": len(items), "items": items}


@router.get("/logs")
def garden_logs(
    limit: int = Query(100, ge=1, le=500),
    node_id: str | None = None,
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(GardenLog)
    if node_id:
        stmt = stmt.where(GardenLog.node_id == node_id)
    rows = db.execute(stmt.order_by(desc(GardenLog.recorded_at)).limit(limit)).scalars().all()
    return {"items": [_serialize(r) for r in rows]}


# --------------------------------------------------------------------- control
class GardenControl(BaseModel):
    node_id: str = Field(min_length=1, max_length=32)
    auto_mode: bool | None = None
    pump: str | None = Field(default=None, pattern="^(on|off|toggle)$")
    pump_duration: int | None = Field(default=None, ge=1, le=600)
    fan: str | None = Field(default=None, pattern="^(on|off|toggle)$")
    fan_duration: int | None = Field(default=None, ge=1, le=600)
    soil_threshold: float | None = Field(default=None, ge=0, le=100)


@router.post("/control")
def garden_control(
    payload: GardenControl,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    _user: AuthAccount = Depends(require_controller),
) -> dict:
    """Dieu khien thu cong tu Dashboard: chuyen Auto/Manual, bat/tat bom tuoi."""
    cfg = get_garden_config(db, payload.node_id)
    commands: list[dict] = []

    if payload.soil_threshold is not None:
        cfg.soil_threshold = payload.soil_threshold

    if payload.auto_mode is not None:
        cfg.mode = "auto" if payload.auto_mode else "manual"

    if payload.pump:
        state = "off" if payload.pump == "toggle" and cfg.pump_state == "on" else (
            "on" if payload.pump == "toggle" else payload.pump
        )
        if cfg.mode == "auto" and not payload.auto_mode:
            # Bat bom tay chi khi chuyen sang manual
            cfg.mode = "manual"
        commands.append(
            {
                "cmd": "pump",
                "state": state,
                "duration": payload.pump_duration or ctx.settings.garden_pump_max_seconds,
                "mode": cfg.mode,
                "reason": "Dieu khien tu Dashboard",
            }
        )
        cfg.pump_state = state

    if payload.fan:
        latest_fan = db.execute(
            select(GardenLog.fan_state)
            .where(GardenLog.node_id == payload.node_id)
            .order_by(desc(GardenLog.recorded_at))
            .limit(1)
        ).scalar_one_or_none() or "off"
        fan_state = "off" if payload.fan == "toggle" and latest_fan == "on" else (
            "on" if payload.fan == "toggle" else payload.fan
        )
        commands.append(
            {
                "cmd": "fan",
                "state": fan_state,
                "duration": payload.fan_duration or 60,
                "reason": "Dieu khien tu Dashboard",
            }
        )

    db.commit()

    results = [send_command(ctx, db, payload.node_id, cmd, source="dashboard") for cmd in commands]
    if not commands:
        ctx.mqtt.publish(
            f"campus/control/{payload.node_id}",
            {
                "node_id": payload.node_id,
                "cmd": "config",
                "mode": cfg.mode,
                "soil_threshold": float(cfg.soil_threshold),
                "timestamp": now().isoformat(timespec="seconds"),
            },
        )
        results = [True]

    return {
        "node_id": payload.node_id,
        "mode": cfg.mode,
        "pump_state": cfg.pump_state,
        "soil_threshold": float(cfg.soil_threshold or 0),
        "commands_sent": len(commands),
        "delivered": all(results) if results else False,
    }


@router.get("/nodes")
def garden_nodes(db: Session = Depends(get_db)) -> dict:
    rows = db.execute(select(GardenNode).order_by(GardenNode.node_id)).scalars().all()
    return {
        "items": [
            {
                "node_id": r.node_id,
                "zone_name": r.zone_name,
                "mode": r.mode,
                "pump_state": r.pump_state,
                "soil_threshold": float(r.soil_threshold or 0),
                "last_watered_at": iso(r.last_watered_at),
            }
            for r in rows
        ]
    }
