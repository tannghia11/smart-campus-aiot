"""Smart Classroom - dong bo trang thai phong hoc, lenh voice va dieu khien cua."""

from __future__ import annotations

import logging
import time
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..context import AppContext
from ..models import (
    ClassroomState,
    ControlCommand,
    Node,
)
from ..topics import classroom_ack_topic, classroom_display_topic
from .common import iso, now, to_float, upsert_node

log = logging.getLogger("campus.classroom")

DEFAULT_ROOM_ID = "A101"
DEFAULT_STATUS = "WAITING"
VALID_STATUSES = {"WAITING", "IN_CLASS", "BREAK", "EMPTY", "MAINTENANCE", "OFFLINE"}
MODE_LOCK_SECONDS = 60
_mode_lock_until: dict[str, float] = {}


def lock_dashboard_mode(room_id: str) -> None:
    _mode_lock_until[normalize_room_id(room_id)] = time.monotonic() + MODE_LOCK_SECONDS

FIELDS = ("status", "subject", "teacher", "students", "room_name")
DEVICE_FIELDS = (
    "light_state",
    "fan_state",
    "device_mode",
    "air_quality",
    "distance_cm",
    "person_near",
    "presence",
    "flame_detected",
    "door_state",
)
# Noi dung phong (status/mon/GV/si so) do Master lam nguon su that. Telemetry
# tu node KHONG duoc ghi de cac truong nay de tranh node gui gia tri cu lam
# mat noi dung vua cap nhat tu Dashboard.


def normalize_room_id(room_id: str | None) -> str:
    return (room_id or DEFAULT_ROOM_ID).strip().upper() or DEFAULT_ROOM_ID


def default_node_id(room_id: str) -> str:
    return f"classroom_{normalize_room_id(room_id).lower()}"


def get_classroom(db: Session, room_id: str) -> ClassroomState:
    rid = normalize_room_id(room_id)
    row = db.get(ClassroomState, rid)
    if row is None:
        row = ClassroomState(
            room_id=rid,
            node_id=default_node_id(rid),
            room_name=f"Phong {rid}",
            status=DEFAULT_STATUS,
            subject="--",
            teacher="--",
            students="--",
            temp=None,
            humidity=None,
            created_at=now(),
            updated_at=now(),
        )
        db.add(row)
        db.flush()
    return row


def get_classroom_with_node(db: Session, room_id: str) -> tuple[ClassroomState, Node | None]:
    """Lay phong + node trong **1** query (JOIN) thay vi 2 round-trip."""
    rid = normalize_room_id(room_id)
    pair = db.execute(
        select(ClassroomState, Node)
        .outerjoin(Node, Node.node_id == ClassroomState.node_id)
        .where(ClassroomState.room_id == rid)
    ).first()
    if pair is not None:
        return pair[0], pair[1]
    row = get_classroom(db, rid)  # tao moi neu chua co
    return row, db.get(Node, row.node_id)


def serialize_classroom(db: Session, row: ClassroomState) -> dict[str, Any]:
    return serialize_classroom_with_node(row, db.get(Node, row.node_id))


def serialize_classroom_with_node(row: ClassroomState, node: Node | None) -> dict[str, Any]:
    return {
        "room_id": row.room_id,
        "node_id": row.node_id,
        "room": row.room_id,
        "room_name": row.room_name,
        "status": row.status,
        "subject": row.subject,
        "teacher": row.teacher,
        "students": row.students,
        "temp": float(row.temp) if row.temp is not None else None,
        "humidity": float(row.humidity) if row.humidity is not None else None,
        "light_state": row.light_state or "off",
        "fan_state": row.fan_state or "off",
        "device_mode": row.device_mode or "auto",
        "air_quality": float(row.air_quality) if row.air_quality is not None else None,
        "distance_cm": float(row.distance_cm) if row.distance_cm is not None else None,
        "person_near": bool(row.person_near) if row.person_near is not None else False,
        "presence": bool(row.presence) if row.presence is not None else False,
        "flame_detected": bool(row.flame_detected) if row.flame_detected is not None else False,
        "door_state": row.door_state or "closed",
        "node_status": node.status if node else None,
        "last_seen": iso(node.last_seen) if node else None,
        "updated_at": iso(row.updated_at),
    }


def display_payload(row: ClassroomState) -> dict[str, Any]:
    return {
        "room": row.room_id,
        "status": row.status or DEFAULT_STATUS,
        "subject": row.subject or "--",
        "teacher": row.teacher or "--",
        "students": row.students or "--",
        "presence": bool(row.presence) if row.presence is not None else False,
        "flame": bool(row.flame_detected) if row.flame_detected is not None else False,
        "timestamp": now().isoformat(timespec="seconds"),
    }


def _publish_display(
    ctx: AppContext, db: Session, row: ClassroomState, source: str
) -> bool:
    topic = classroom_display_topic(row.room_id)
    payload = display_payload(row)
    ok = ctx.mqtt.publish(topic, payload, retain=True)
    db.add(
        ControlCommand(
            node_id=row.node_id,
            command="display",
            payload=payload,
            source=source,
            result="sent" if ok else "failed",
        )
    )
    log.info("Classroom %s -> %s (%s)", row.room_id, topic, "OK" if ok else "FAIL")
    return ok


def apply_classroom_update(
    ctx: AppContext,
    db: Session,
    room_id: str,
    fields: dict[str, Any],
    source: str = "dashboard",
    publish_display: bool = True,
) -> tuple[ClassroomState, bool]:
    row = get_classroom(db, room_id)
    for key in FIELDS:
        if key in fields and fields[key] is not None:
            setattr(row, key, fields[key])
    for key in DEVICE_FIELDS:
        if key in fields and fields[key] is not None:
            setattr(row, key, fields[key])
    row.updated_at = now()
    db.flush()

    ok = _publish_display(ctx, db, row, source) if publish_display else True
    db.commit()
    ctx.push("classroom.update", serialize_classroom(db, row))
    return row, ok


def _parse_classroom_telemetry(topic: str, data: dict) -> tuple[str, str, dict[str, Any]]:
    """Tach field telemetry tu payload tho (dung cho ca fast-push va handler DB)."""
    parts = topic.split("/")
    room_id = str(data.get("room") or (parts[2] if len(parts) > 2 else DEFAULT_ROOM_ID))
    node_id = str(data.get("node_id") or default_node_id(str(room_id)))
    fields: dict[str, Any] = {}
    # Bo qua status/subject/teacher/students tu telemetry: Master so huu cac
    # truong nay. Node gui lai se ghi de noi dung vua set tu Dashboard.
    for key, aliases in (("temp", ("temp", "temperature")), ("humidity", ("humidity",))):
        for alias in aliases:
            if data.get(alias) is not None:
                fields[key] = to_float(data[alias], None)
                break
    for key, aliases in (
        ("air_quality", ("air", "air_quality")),
        ("light_state", ("light", "light_state")),
        ("fan_state", ("fan", "fan_state")),
        ("device_mode", ("mode", "device_mode")),
    ):
        for alias in aliases:
            if data.get(alias) is not None:
                fields[key] = str(data[alias]).lower()
                break
    for alias in ("distance_cm", "distance"):
        if data.get(alias) is not None:
            fields["distance_cm"] = to_float(data[alias], None)
            break
    if data.get("person_near") is not None:
        fields["person_near"] = str(data["person_near"]).lower() in ("1", "true", "yes", "on")
    for alias in ("presence", "motion"):
        if data.get(alias) is not None:
            fields["presence"] = str(data[alias]).lower() in ("1", "true", "yes", "on")
            break
    for alias in ("flame_detected", "flame"):
        if data.get(alias) is not None:
            fields["flame_detected"] = str(data[alias]).lower() in ("1", "true", "yes", "on")
            break
    door_value = data.get("door") if data.get("door") is not None else data.get("door_state")
    if door_value is not None:
        door_state = str(door_value).lower()
        if door_state == "close":
            door_state = "closed"
        if door_state in ("open", "closed"):
            fields["door_state"] = door_state
    if time.monotonic() < _mode_lock_until.get(normalize_room_id(room_id), 0):
        fields.pop("device_mode", None)
    return room_id, node_id, fields


def fast_classroom_update(ctx: AppContext, topic: str, data: dict) -> None:
    """Fast-push (chay trong luong MQTT, chua ghi DB): telemetry phong hoc len web ngay."""
    if not isinstance(data, dict) or data.get("_retained"):
        return
    room_id, node_id, fields = _parse_classroom_telemetry(topic, data)
    if not fields:
        return
    ctx.push(
        "classroom.update",
        {
            "room_id": normalize_room_id(room_id),
            "node_id": node_id,
            **fields,
            "updated_at": iso(now()),
            "fast": True,
        },
    )


def handle_classroom_data(ctx: AppContext, db: Session, topic: str, data: dict) -> None:
    room_id, node_id, fields = _parse_classroom_telemetry(topic, data)

    upsert_node(
        db,
        node_id,
        role="expansion",
        name=str(data.get("name") or f"Classroom {normalize_room_id(str(room_id))} Node"),
        firmware=data.get("firmware"),
        ip_address=data.get("ip"),
        mac_address=data.get("mac"),
        rssi=data.get("rssi"),
        uptime_seconds=data.get("uptime"),
        free_heap=data.get("free_heap"),
    )

    row, _ = apply_classroom_update(
        ctx, db, str(room_id), fields, source="mqtt", publish_display=False
    )
    log.debug("Classroom data %s: %s", row.room_id, fields)


# ---------------------------------------------------------------------------
# Voice command acknowledgement: campus/classroom/<room>/ack
# ---------------------------------------------------------------------------
def handle_classroom_ack(ctx: AppContext, db: Session, topic: str, data: dict) -> None:
    """Node phong hoc xac nhan ket qua thuc thi lenh (voice / dashboard / master)."""
    parts = topic.split("/")
    room_id = data.get("room") or (parts[2] if len(parts) > 2 else DEFAULT_ROOM_ID)
    node_id = str(data.get("node_id") or default_node_id(str(room_id)))
    result = str(data.get("result") or "SUCCESS").upper()
    cmd = str(data.get("cmd") or data.get("intent") or "unknown")
    source = str(data.get("source") or "voice_assistant")
    request_id = data.get("request_id")

    db.add(
        ControlCommand(
            node_id=node_id,
            command=f"ack:{cmd}",
            payload=data,
            source=source,
            result=result.lower() if result in ("SUCCESS", "FAILED", "REJECTED") else "ack",
        )
    )

    # ACK cho lenh "scene" (voice / dashboard): Master cap nhat trang thai
    # phong va day noi dung OLED moi xuong node ngay lap tuc.
    if cmd == "scene" and result == "SUCCESS":
        new_scene = str(data.get("state") or data.get("scene") or "").upper()
        if new_scene in VALID_STATUSES:
            row = get_classroom(db, str(room_id))
            row.node_id = node_id
            row.status = new_scene
            row.updated_at = now()
            db.flush()
            _publish_display(ctx, db, row, source=source)
            ctx.push("classroom.update", serialize_classroom(db, row))

    if cmd == "door" and result == "SUCCESS":
        door_state = str(data.get("state") or "").lower()
        if door_state == "close":
            door_state = "closed"
        if door_state in ("open", "closed"):
            row = get_classroom(db, str(room_id))
            row.node_id = node_id
            row.door_state = door_state
            row.updated_at = now()
            db.flush()
            ctx.push("classroom.update", serialize_classroom(db, row))

    db.commit()

    event = {
        "room_id": normalize_room_id(str(room_id)),
        "node_id": node_id,
        "request_id": request_id,
        "result": result,
        "cmd": cmd,
        "intent": data.get("intent"),
        "device": data.get("device"),
        "scene": data.get("scene"),
        "state": data.get("state"),
        "message": data.get("message") or "",
        "data": data.get("data") or {},
        "timestamp": data.get("timestamp") or iso(now()),
    }
    ctx.push("classroom.voice", event)
    log.info(
        "Classroom ACK %s: %s %s -> %s (%s)",
        room_id, cmd, data.get("state") or "", result, source,
    )


__all__ = [
    "DEFAULT_ROOM_ID",
    "apply_classroom_update",
    "default_node_id",
    "display_payload",
    "get_classroom",
    "handle_classroom_data",
    "handle_classroom_ack",
    "normalize_room_id",
    "serialize_classroom",
]
