"""Smart Classroom - dong bo trang thai phong hoc, lenh voice va quet van tay."""

from __future__ import annotations

import logging
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..context import AppContext
from ..models import (
    ClassroomAccessLog,
    ClassroomState,
    ControlCommand,
    Node,
    User,
)
from ..topics import classroom_ack_topic, classroom_display_topic
from .common import day_start, iso, now, to_float, upsert_node

log = logging.getLogger("campus.classroom")

DEFAULT_ROOM_ID = "A101"
DEFAULT_STATUS = "WAITING"
VALID_STATUSES = {"WAITING", "IN_CLASS", "BREAK", "EMPTY", "MAINTENANCE", "OFFLINE"}

FIELDS = ("status", "subject", "teacher", "students", "temp", "humidity", "room_name")
DEVICE_FIELDS = ("light_state", "fan_state", "device_mode", "air_quality")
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


def serialize_classroom(db: Session, row: ClassroomState) -> dict[str, Any]:
    node = db.get(Node, row.node_id)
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
        "node_status": node.status if node else None,
        "last_seen": iso(node.last_seen) if node else None,
        "updated_at": iso(row.updated_at),
    }


def display_payload(row: ClassroomState) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "room": row.room_id,
        "status": row.status or DEFAULT_STATUS,
        "subject": row.subject or "--",
        "teacher": row.teacher or "--",
        "students": row.students or "--",
        "temp": float(row.temp) if row.temp is not None else None,
        "timestamp": now().isoformat(timespec="seconds"),
    }
    if row.humidity is not None:
        payload["humidity"] = float(row.humidity)
    return payload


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

    ok = _publish_display(ctx, db, row, source)
    db.commit()
    ctx.push("classroom.update", serialize_classroom(db, row))
    return row, ok


def handle_classroom_data(ctx: AppContext, db: Session, topic: str, data: dict) -> None:
    parts = topic.split("/")
    room_id = data.get("room") or (parts[2] if len(parts) > 2 else DEFAULT_ROOM_ID)
    node_id = str(data.get("node_id") or default_node_id(str(room_id)))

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

    row, _ = apply_classroom_update(ctx, db, str(room_id), fields, source="mqtt")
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


# ---------------------------------------------------------------------------
# Fingerprint access: campus/classroom/<room>/access
# ---------------------------------------------------------------------------
def serialize_access(db: Session, row: ClassroomAccessLog) -> dict[str, Any]:
    user = db.get(User, row.user_id) if row.user_id else None
    return {
        "id": row.id,
        "room_id": row.room_id,
        "node_id": row.node_id,
        "finger_id": row.finger_id,
        "user_id": row.user_id,
        "user_code": user.user_code if user else None,
        "full_name": user.full_name if user else None,
        "user_type": user.user_type if user else None,
        "result": row.result,
        "confidence": row.confidence,
        "created_at": iso(row.created_at) or now().isoformat(timespec="seconds"),
    }


def _count_present_students(db: Session, room_id: str) -> int:
    stmt = (
        select(func.count(func.distinct(ClassroomAccessLog.user_id)))
        .join(User, User.id == ClassroomAccessLog.user_id)
        .where(
            ClassroomAccessLog.room_id == room_id,
            ClassroomAccessLog.result == "granted",
            ClassroomAccessLog.created_at >= day_start(),
            User.user_type == "student",
        )
    )
    return int(db.execute(stmt).scalar_one() or 0)


def handle_classroom_access(ctx: AppContext, db: Session, topic: str, data: dict) -> None:
    """Quet van tay R305: ghi nhan ra vao, cap nhat diem danh / hien dien GV."""
    parts = topic.split("/")
    room_id = normalize_room_id(str(data.get("room") or (parts[2] if len(parts) > 2 else "")))
    node_id = str(data.get("node_id") or default_node_id(room_id))
    finger_id = data.get("finger_id")
    result = str(data.get("result") or "denied").lower()

    user: User | None = None
    if result == "granted" and finger_id is not None:
        user = db.execute(
            select(User).where(User.finger_id == int(finger_id))
        ).scalar_one_or_none()
        if user is None:
            result = "denied"

    log_row = ClassroomAccessLog(
        room_id=room_id,
        node_id=node_id,
        finger_id=finger_id if isinstance(finger_id, int) else None,
        user_id=user.id if user else None,
        result=result,
        confidence=data.get("confidence") if isinstance(data.get("confidence"), int) else None,
    )
    db.add(log_row)
    db.flush()

    if user is not None:
        if user.user_type == "teacher":
            row = get_classroom(db, room_id)
            row.teacher = user.full_name
            if row.status in ("WAITING", "EMPTY", "BREAK"):
                row.status = "IN_CLASS"
            row.updated_at = now()
            db.flush()
            _publish_display(ctx, db, row, source="fingerprint")
            ctx.push("classroom.update", serialize_classroom(db, row))
        elif user.user_type == "student":
            present = _count_present_students(db, room_id)
            row = get_classroom(db, room_id)
            row.students = f"{present}/{ctx.settings.classroom_total_students}"
            row.updated_at = now()
            db.flush()
            _publish_display(ctx, db, row, source="fingerprint")
            ctx.push("classroom.update", serialize_classroom(db, row))

    db.commit()
    ctx.push(
        "classroom.access",
        serialize_access(db, log_row),
    )
    name = user.full_name if user else f"finger_id={finger_id}"
    log.info("Classroom access %s: %s -> %s", room_id, name, result)


__all__ = [
    "DEFAULT_ROOM_ID",
    "apply_classroom_update",
    "default_node_id",
    "display_payload",
    "get_classroom",
    "handle_classroom_data",
    "handle_classroom_ack",
    "handle_classroom_access",
    "normalize_room_id",
    "serialize_classroom",
    "serialize_access",
]
