"""REST API - Alert Center + System status + WebSocket."""

from __future__ import annotations

import logging

import jwt
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select, text
from sqlalchemy.orm import Session

from ..context import AppContext
from ..database import get_db
from ..handlers.common import iso, now
from ..models import Alert, AuthAccount, ControlCommand, Node
from ..security import require_controller
from .deps import get_ctx

log = logging.getLogger("campus.system")

router = APIRouter(tags=["System"])

# Moi round-trip toi TiDB ton ~200-330ms (Render US <-> TiDB Singapore), nen gop
# nhieu COUNT vao 1 cau SQL de chi tra 1 lan di ve.
_ALERT_COUNTS_SQL = text(
    """
    SELECT
        COUNT(*) AS total,
        COALESCE(SUM(acknowledged = 0), 0) AS unacknowledged,
        COALESCE(SUM(acknowledged = 0 AND level = 'critical'), 0) AS critical,
        COALESCE(SUM(acknowledged = 0 AND level = 'warning'), 0) AS warning
    FROM alerts
    """
)

_COUNT_KEYS = (
    "users",
    "parking_logs",
    "swimming_pool_logs",
    "shower_system_logs",
    "garden_logs",
    "classrooms",
    "alerts",
)

_SYSTEM_COUNTS_SQL = text(
    """
    SELECT 'users' AS name, COUNT(*) AS total FROM users
    UNION ALL SELECT 'parking_logs', COUNT(*) FROM parking_logs
    UNION ALL SELECT 'swimming_pool_logs', COUNT(*) FROM swimming_pool_logs
    UNION ALL SELECT 'shower_system_logs', COUNT(*) FROM shower_system_logs
    UNION ALL SELECT 'garden_logs', COUNT(*) FROM garden_logs
    UNION ALL SELECT 'classrooms', COUNT(*) FROM classroom_states
    UNION ALL SELECT 'alerts', COUNT(*) FROM alerts
    UNION ALL SELECT 'nodes_total', COUNT(*) FROM nodes
    UNION ALL SELECT 'nodes_online', COALESCE(SUM(status = 'online'), 0) FROM nodes
    """
)


# ------------------------------------------------------------------- Alerts
@router.get("/api/alerts")
def list_alerts(
    level: str | None = None,
    subsystem: str | None = None,
    acknowledged: bool | None = None,
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> dict:
    conds = []
    if level:
        conds.append(Alert.level == level)
    if subsystem:
        conds.append(Alert.subsystem == subsystem)
    if acknowledged is not None:
        conds.append(Alert.acknowledged.is_(acknowledged))
    rows = (
        db.execute(select(Alert).where(*conds).order_by(desc(Alert.id)).limit(limit).offset(offset))
        .scalars()
        .all()
    )
    filtered = int(db.execute(select(func.count()).select_from(Alert).where(*conds)).scalar_one())

    row = db.execute(_ALERT_COUNTS_SQL).mappings().one()
    counts = {key: int(row[key] or 0) for key in ("total", "unacknowledged", "critical", "warning")}
    return {
        "counts": counts,
        "filtered": filtered,
        "items": [
            {
                "id": a.id,
                "node_id": a.node_id,
                "subsystem": a.subsystem,
                "level": a.level,
                "code": a.code,
                "message": a.message,
                "payload": a.payload,
                "acknowledged": a.acknowledged,
                "acknowledged_at": iso(a.acknowledged_at),
                "created_at": iso(a.created_at),
            }
            for a in rows
        ],
    }


@router.post("/api/alerts/{alert_id}/ack")
def ack_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    user: AuthAccount = Depends(require_controller),
) -> dict:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail="Khong tim thay canh bao")
    alert.acknowledged = True
    alert.acknowledged_at = now()
    alert.acknowledged_by = user.email
    db.commit()
    ctx.push("alert.update", {"id": alert_id, "acknowledged": True})
    return {"id": alert_id, "acknowledged": True}


@router.post("/api/alerts/normalize-text")
def normalize_alert_text(
    db: Session = Depends(get_db),
    user: AuthAccount = Depends(require_controller),
) -> dict:
    """Chuẩn hoá message cảnh báo cũ (không dấu) sang tiếng Việt có dấu. Idempotent."""
    from ..alert_text import normalize_alert_message

    rows = db.execute(select(Alert)).scalars().all()
    changed = 0
    for a in rows:
        if not a.message:
            continue
        new_msg = normalize_alert_message(a.message)
        if new_msg != a.message:
            a.message = new_msg
            changed += 1
    db.commit()
    return {"total": len(rows), "updated": changed}


@router.post("/api/system/migrate")
def system_migrate(
    db: Session = Depends(get_db),
    user: AuthAccount = Depends(require_controller),
) -> dict:
    """Migration nhe, idempotent (chay 1 lan tu server khi DB cloud chan IP local).

    - Them cot fan_state/fan_reason vao garden_logs (quat thong gio v1.2.1)
    - Chuan hoa zone_name tieng Viet co dau cho garden-01 / garden-02
    """
    steps: list[str] = []

    def try_exec(label: str, sql: str) -> None:
        try:
            db.execute(text(sql))
            db.commit()
            steps.append(f"OK: {label}")
        except Exception as exc:  # da ton tai / khong can
            db.rollback()
            steps.append(f"SKIP: {label} ({str(exc)[:90]})")

    try_exec("garden_logs.fan_state", "ALTER TABLE garden_logs ADD COLUMN fan_state VARCHAR(6) NULL")
    try_exec("garden_logs.fan_reason", "ALTER TABLE garden_logs ADD COLUMN fan_reason VARCHAR(12) NULL")
    try_exec(
        "zone_name garden-01",
        "UPDATE garden_nodes SET zone_name = 'Vườn trường' "
        "WHERE node_id = 'garden-01' AND zone_name LIKE 'Vuon truong%'",
    )
    try_exec(
        "zone_name garden-02",
        "UPDATE garden_nodes SET zone_name = 'Vườn sau trường' "
        "WHERE node_id = 'garden-02' AND zone_name LIKE 'Vuon sau truong%'",
    )
    # Don 2 node placeholder (seed cu) -> he thong chi con dung 6 thiet bi that
    try_exec("xoa placeholder alerts", "DELETE FROM alerts WHERE node_id IN ('garden-02','expansion-01')")
    try_exec("xoa placeholder garden_logs", "DELETE FROM garden_logs WHERE node_id = 'garden-02'")
    try_exec("xoa placeholder garden_nodes", "DELETE FROM garden_nodes WHERE node_id = 'garden-02'")
    try_exec("xoa placeholder nodes", "DELETE FROM nodes WHERE node_id IN ('garden-02','expansion-01')")
    log.warning("Migration chay boi %s: %s", user.email, "; ".join(steps))
    return {"steps": steps}


@router.post("/api/alerts/ack-all")
def ack_all(
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    user: AuthAccount = Depends(require_controller),
) -> dict:
    rows = db.execute(select(Alert).where(Alert.acknowledged.is_(False))).scalars().all()
    for a in rows:
        a.acknowledged = True
        a.acknowledged_at = now()
        a.acknowledged_by = user.email
    db.commit()
    ctx.push("alert.update", {"ack_all": True, "count": len(rows)})
    return {"acknowledged": len(rows)}


@router.delete("/api/alerts")
def delete_all_alerts(
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    user: AuthAccount = Depends(require_controller),
) -> dict:
    """XOA TAT CA canh bao (chi admin/staff)."""
    from sqlalchemy import delete as sa_delete

    result = db.execute(sa_delete(Alert))
    db.commit()
    deleted = int(result.rowcount or 0)
    ctx.push("alert.update", {"deleted_all": True, "count": deleted})
    log.warning("Xoa tat ca %s canh bao boi %s", deleted, user.email)
    return {"deleted": deleted}


@router.delete("/api/alerts/{alert_id}")
def delete_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    _user: AuthAccount = Depends(require_controller),
) -> dict:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail="Khong tim thay canh bao")
    db.delete(alert)
    db.commit()
    ctx.push("alert.delete", {"id": alert_id})
    return {"id": alert_id, "deleted": True}


# ------------------------------------------------------------------- System
@router.get("/api/system/status")
def system_status(
    db: Session = Depends(get_db), ctx: AppContext = Depends(get_ctx)
) -> dict:
    # 1 round-trip duy nhat cho ca 7 bang + 2 so lieu node
    totals = {
        str(row["name"]): int(row["total"] or 0)
        for row in db.execute(_SYSTEM_COUNTS_SQL).mappings().all()
    }
    counts = {key: totals.get(key, 0) for key in _COUNT_KEYS}
    return {
        "app": ctx.settings.app_name,
        "mqtt": ctx.mqtt.stats(),
        "database": {
            "host": ctx.settings.db_host,
            "name": ctx.settings.db_name,
            "user": ctx.settings.db_user,
        },
        "uptime_seconds": int((now() - ctx.started_at).total_seconds()),
        "started_at": iso(ctx.started_at),
        "counts": counts,
        "nodes_online": totals.get("nodes_online", 0),
        "nodes_total": totals.get("nodes_total", 0),
        "dashboards_connected": ctx.ws.count,
        "server_time": iso(now()),
    }


@router.get("/api/nodes")
def list_nodes(db: Session = Depends(get_db)) -> dict:
    rows = db.execute(select(Node).order_by(Node.role, Node.node_id)).scalars().all()
    return {
        "items": [
            {
                "node_id": n.node_id,
                "name": n.name,
                "role": n.role,
                "location": n.location,
                "firmware": n.firmware,
                "ip_address": n.ip_address,
                "mac_address": n.mac_address,
                "rssi": n.rssi,
                "status": n.status,
                "uptime_seconds": n.uptime_seconds,
                "free_heap": n.free_heap,
                "last_seen": iso(n.last_seen),
            }
            for n in rows
        ]
    }


class CommandIn(BaseModel):
    cmd: str = Field(min_length=1, max_length=40)
    reason: str | None = None
    params: dict = Field(default_factory=dict)


@router.post("/api/nodes/{node_id}/command")
def send_node_command(
    node_id: str,
    payload: CommandIn,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    _user: AuthAccount = Depends(require_controller),
) -> dict:
    from ..rules import send_command

    command = {"cmd": payload.cmd, "reason": payload.reason, **payload.params}
    ok = send_command(ctx, db, node_id, command, source="dashboard")
    return {"node_id": node_id, "topic": f"campus/control/{node_id}", "delivered": ok}


@router.get("/api/control/log")
def control_log(limit: int = Query(50, ge=1, le=300), db: Session = Depends(get_db)) -> dict:
    rows = db.execute(
        select(ControlCommand).order_by(desc(ControlCommand.id)).limit(limit)
    ).scalars().all()
    return {
        "items": [
            {
                "id": c.id,
                "node_id": c.node_id,
                "command": c.command,
                "payload": c.payload,
                "source": c.source,
                "result": c.result,
                "issued_at": iso(c.issued_at),
            }
            for c in rows
        ]
    }


@router.delete("/api/control/log")
def delete_control_log(
    db: Session = Depends(get_db),
    user: AuthAccount = Depends(require_controller),
) -> dict:
    """XOA TAT CA lich su lenh dieu khien (chi admin/staff)."""
    from sqlalchemy import delete as sa_delete

    result = db.execute(sa_delete(ControlCommand))
    db.commit()
    deleted = int(result.rowcount or 0)
    log.warning("Xoa tat ca %s lenh dieu khien boi %s", deleted, user.email)
    return {"deleted": deleted}


@router.get("/api/health")
def health(db: Session = Depends(get_db), ctx: AppContext = Depends(get_ctx)) -> dict:
    try:
        db.execute(select(1))
        db_ok = True
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "database": db_ok,
        "mqtt": ctx.mqtt.is_connected,
        "time": iso(now()),
    }


# ---------------------------------------------------------------- WebSocket
ws_router = APIRouter()


def _valid_ws_token(token: str, secret: str) -> bool:
    try:
        payload = jwt.decode(token, secret, algorithms=["HS256"])
        return int(payload.get("sub", 0)) > 0
    except (jwt.PyJWTError, TypeError, ValueError):
        return False


@ws_router.websocket("/ws")
async def dashboard_ws(websocket: WebSocket, token: str | None = Query(default=None)) -> None:
    ctx: AppContext = websocket.app.state.ctx
    manager = ctx.ws
    if ctx.settings.ws_require_auth and not token:
        await websocket.accept()
        await websocket.close(code=4401, reason="Missing token")
        return
    if token and not _valid_ws_token(token, ctx.settings.auth_jwt_secret):
        await websocket.accept()
        await websocket.close(code=4401, reason="Invalid token")
        return
    await manager.connect(websocket)
    try:
        await manager.send(
            websocket,
            "hello",
            {
                "app": ctx.settings.app_name,
                "mqtt_connected": ctx.mqtt.is_connected,
                "dashboards": manager.count,
                "server_time": iso(now()),
            },
        )
        while True:
            text = await websocket.receive_text()
            if text.strip() in ("ping", '{"type":"ping"}'):
                await manager.send(websocket, "pong", {"t": iso(now())})
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        await manager.disconnect(websocket)
