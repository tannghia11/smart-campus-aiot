"""Phan he 1 - Smart Parking (Nha xe thong minh).

Payload MQTT (campus/parking/entry | campus/parking/exit):
    {
      "node_id": "parking-01",
      "rfid_uid": "A1B2C3D4",
      "plate_number": "51A-12345",
      "event_time": "2026-09-26T08:15:00",
      "barrier": "open",
      "image_path": "/img/51A-12345.jpg",
      "auth_result": "granted",          # granted | denied
      "match_type": "rfid_and_plate",     # rfid_only | plate_only | rfid_and_plate | unknown
      "face_recognized": true,
      "note": "..."
    }
"""

from __future__ import annotations

import json

import logging
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..context import AppContext
from ..models import ParkingLog, User
from ..settings_store import set_setting
from .common import (
    iso,
    now,
    parse_dt,
    raise_alert,
    recent_duplicate_alert,
    to_decimal,
    upsert_node,
)

log = logging.getLogger("campus.parking")

FEE_PER_HOUR = 5000


# ------------------------------------------------------------------ helpers
def find_user(db: Session, rfid_uid: str | None, plate: str | None) -> User | None:
    if rfid_uid:
        user = db.execute(
            select(User).where(User.rfid_uid == rfid_uid)
        ).scalar_one_or_none()
        if user:
            return user
    if plate:
        return db.execute(
            select(User).where(User.plate_number == plate)
        ).scalar_one_or_none()
    return None


def compute_fee(minutes: int, per_hour: int = FEE_PER_HOUR) -> Decimal:
    if minutes <= 0:
        return Decimal("0.00")
    hours = minutes / 60.0
    return to_decimal(round(hours * per_hour, 2))


def open_session(db: Session, plate: str) -> ParkingLog | None:
    """Lay phien giu xe dang mo (co entry, chua co exit) theo bien so."""
    if not plate:
        return None
    return db.execute(
        select(ParkingLog)
        .where(
            ParkingLog.plate_number == plate,
            ParkingLog.event == "entry",
            ParkingLog.exit_time.is_(None),
        )
        .order_by(ParkingLog.entry_time.desc())
        .limit(1)
    ).scalar_one_or_none()


def count_inside(db: Session) -> int:
    rows = db.execute(
        select(ParkingLog.id)
        .where(ParkingLog.event == "entry", ParkingLog.exit_time.is_(None))
    ).all()
    return len(rows)


# ------------------------------------------------------------------ handlers
def handle_parking_event(ctx: AppContext, db: Session, data: dict, event: str) -> None:
    node_id = str(data.get("node_id") or "parking-01")
    rfid_uid = (data.get("rfid_uid") or "").strip().upper() or None
    plate = (data.get("plate_number") or "").strip().upper() or None
    event_time = parse_dt(data.get("event_time") or data.get("timestamp"))
    barrier = str(data.get("barrier") or data.get("barrier_status") or "open")
    auth_result = str(data.get("auth_result") or ("granted" if barrier == "open" else "denied"))
    match_type = str(data.get("match_type") or "rfid_only")
    raw_face = data.get("face_recognized")
    if isinstance(raw_face, bool):
        face_recognized = "1" if raw_face else "0"
    elif raw_face is not None:
        face_recognized = str(raw_face)[:64]
    else:
        face_recognized = None
    image_path = data.get("image_path")
    note = data.get("note")

    upsert_node(
        db,
        node_id,
        role="parking",
        name="Smart Parking Node",
        firmware=data.get("firmware"),
        ip_address=data.get("ip"),
        mac_address=data.get("mac"),
        rssi=data.get("rssi"),
        uptime_seconds=data.get("uptime"),
        free_heap=data.get("free_heap"),
    )

    user = find_user(db, rfid_uid, plate)
    user_type = user.user_type if user else data.get("user_type")

    log_row = ParkingLog(
        user_id=user.id if user else None,
        node_id=node_id,
        rfid_uid=rfid_uid,
        plate_number=plate or (user.plate_number if user else None),
        user_type=user_type,
        event=event,
        event_time=event_time,
        barrier_status=barrier,
        auth_result=auth_result,
        match_type=match_type,
        face_recognized=face_recognized,
        image_path=image_path,
        note=note,
    )

    if event == "entry":
        log_row.entry_time = event_time
    else:  # exit
        session = open_session(db, plate or "")
        if session is not None:
            entry_time = session.entry_time or session.event_time
            log_row.user_id = session.user_id or log_row.user_id
            log_row.entry_time = entry_time
            log_row.exit_time = event_time
            minutes = max(0, int((event_time - entry_time).total_seconds() // 60))
            log_row.duration_minutes = minutes
            log_row.fee = compute_fee(minutes, ctx.settings.parking_fee_per_hour)
            # dong phien giu xe cu
            session.exit_time = event_time
            session.duration_minutes = minutes
            session.fee = log_row.fee
        else:
            log_row.exit_time = event_time
            log_row.note = note or "Xe ra khong co phien vao tuong ung"

    db.add(log_row)
    db.flush()

    # ---- Canh bao: xe khong hop le -------------------------------------
    if auth_result == "denied" or barrier == "denied":
        dup = recent_duplicate_alert(db, "PARKING_DENIED", 300, node_id=node_id)
        if dup is None:
            raise_alert(
                ctx,
                db,
                subsystem="parking",
                level="warning",
                code="PARKING_DENIED",
                message=(
                    f"Xe không hợp lệ - RFID: {rfid_uid or 'N/A'} | "
                    f"Biển số: {plate or 'N/A'} tại {node_id}"
                ),
                node_id=node_id,
                payload={"rfid_uid": rfid_uid, "plate_number": plate, "log_id": log_row.id},
            )

    # ---- Canh bao: RFID khong ton tai trong CSDL ------------------------
    if user is None and auth_result != "denied":
        dup = recent_duplicate_alert(db, "PARKING_UNKNOWN_RFID", 900, node_id=node_id)
        if dup is None:
            raise_alert(
                ctx,
                db,
                subsystem="parking",
                level="info",
                code="PARKING_UNKNOWN_RFID",
                message=f"RFID {rfid_uid or 'N/A'} chưa được đăng ký trong hệ thống",
                node_id=node_id,
                payload={"rfid_uid": rfid_uid, "plate_number": plate},
            )

    inside = count_inside(db)
    from ..settings_store import get_public_settings

    capacity = ctx.settings.parking_capacity
    pct = round(inside / capacity * 100, 1) if capacity else 0.0
    warn_pct = float(
        get_public_settings(db).get(
            "parking_warn_occupancy_pct", ctx.settings.parking_warn_occupancy_pct
        )
    )
    if event == "entry" and pct >= warn_pct:
        dup = recent_duplicate_alert(db, "PARKING_NEARLY_FULL", 900, node_id=node_id)
        if dup is None:
            raise_alert(
                ctx,
                db,
                subsystem="parking",
                level="warning",
                code="PARKING_NEARLY_FULL",
                message=f"Bãi xe sắp đầy: {inside}/{capacity} chỗ ({pct}%)",
                node_id=node_id,
                payload={"inside": inside, "capacity": capacity, "occupancy_pct": pct},
            )

    db.commit()

    event_name = "parking.entry" if event == "entry" else "parking.exit"
    ctx.push(
        event_name,
        {
            "log_id": log_row.id,
            "node_id": node_id,
            "event": event,
            "event_time": iso(event_time),
            "rfid_uid": rfid_uid,
            "plate_number": log_row.plate_number,
            "full_name": user.full_name if user else None,
            "user_type": user_type,
            "department": getattr(user, "department", None) if user else None,
            "face_recognized": face_recognized,
            "barrier_status": barrier,
            "auth_result": auth_result,
            "match_type": match_type,
            "duration_minutes": log_row.duration_minutes,
            "fee": float(log_row.fee or 0),
            "inside_now": inside,
            "capacity": capacity,
            "occupancy_pct": pct,
        },
    )
    log.info("Parking %s: %s / %s", event, plate, auth_result)


def handle_parking_alert(ctx: AppContext, db: Session, data: dict) -> None:
    node_id = str(data.get("node_id") or "parking-01")
    upsert_node(db, node_id, role="parking", name="Smart Parking Node")
    raise_alert(
        ctx,
        db,
        subsystem="parking",
        level=str(data.get("level") or "warning"),
        code=str(data.get("code") or "PARKING_ALERT"),
        message=str(data.get("message") or "Cảnh báo từ Smart Parking node"),
        node_id=node_id,
        payload=data,
    )
    db.commit()


def handle_parking_register(ctx: AppContext, db: Session, data: dict) -> None:
    node_id = str(data.get("node_id") or "parking-01")
    node = upsert_node(
        db,
        node_id,
        role="parking",
        name=str(data.get("name") or "Smart Parking Node"),
        firmware=data.get("firmware"),
        ip_address=data.get("ip"),
        mac_address=data.get("mac"),
        touch=False,
    )
    db.commit()
    ctx.push("node.status", {"node_id": node_id, "status": node.status, "role": "parking"})
    log.info("Dang ky thiet bi: %s (%s) status=%s", node_id, data.get("ip"), node.status)


__all__ = [
    "handle_parking_event",
    "handle_parking_alert",
    "handle_parking_register",
    "find_user",
    "count_inside",
]


def handle_parking_lcd(ctx: AppContext, db: Session, data: dict) -> None:
    """Luu trang thai man hinh LCD 20x4 + cuong do anh sang LDR cua parking-01."""
    from ..models import ParkingLcdState

    node_id = str(data.get("node_id") or "parking-01")
    row = db.get(ParkingLcdState, node_id)
    if row is None:
        row = ParkingLcdState(node_id=node_id)
        db.add(row)
    row.page = int(data.get("manHinh") or 1)
    row.lines = [str(data.get(f"lcd{i}") or "") for i in range(1, 5)]
    try:
        row.light_pct = int(data.get("anhSang")) if data.get("anhSang") is not None else None
    except (TypeError, ValueError):
        row.light_pct = None
    row.light_ok = bool(data.get("coAnhSang")) if data.get("coAnhSang") is not None else None
    row.light_level = str(data.get("mucSang") or "") or None
    row.occupied = data.get("occupied")
    row.available = data.get("available")
    row.extras = {
        "led_xanh": data.get("ledXanh"),
        "led_do": data.get("ledDo"),
        "coi": data.get("coi"),
        "ir_vao": data.get("irVao"),
        "ir_ra": data.get("irRa"),
        "registered_cards": data.get("registeredCards"),
    }
    db.commit()
def _lcd_payload(data: dict) -> dict:
    return {
        "node_id": str(data.get("node_id") or "parking-01"),
        "page": int(data.get("manHinh") or 1),
        "lines": [str(data.get(f"lcd{i}") or "") for i in range(1, 5)],
        "light_pct": data.get("anhSang"),
        "light_ok": data.get("coAnhSang"),
        "light_level": data.get("mucSang"),
        "occupied": data.get("occupied"),
        "available": data.get("available"),
        "led_xanh": data.get("ledXanh"),
        "led_do": data.get("ledDo"),
        "coi": data.get("coi"),
        "ir_vao": data.get("irVao"),
        "ir_ra": data.get("irRa"),
        "registered_cards": data.get("registeredCards"),
        "updated_at": now().isoformat(timespec="seconds"),
    }


def fast_parking_lcd(ctx: AppContext, data: dict) -> None:
    """Fast-push (chay trong luong MQTT, chua ghi DB): day LCD 20x4 len web ngay."""
    if not isinstance(data, dict) or data.get("_retained"):
        return
    ctx.push("parking.lcd", _lcd_payload(data))


def handle_parking_cards(ctx: AppContext, db: Session, data: dict) -> None:
    """Luu danh sach the RFID + the cho dang ky tu parking-01."""
    from ..models import ParkingCardsState

    node_id = str(data.get("node_id") or "parking-01")
    row = db.get(ParkingCardsState, node_id)
    if row is None:
        row = ParkingCardsState(node_id=node_id)
        db.add(row)
    row.pending_uid = str(data.get("pending_uid") or "") or None
    row.max_cards = int(data.get("max_cards") or 50)
    cards = data.get("cards")
    row.cards = cards if isinstance(cards, list) else []
    db.commit()


def fast_parking_cards(ctx: AppContext, data: dict) -> None:
    if not isinstance(data, dict) or data.get("_retained"):
        return
    ctx.push(
        "parking.cards",
        {
            "node_id": str(data.get("node_id") or "parking-01"),
            "pending_uid": str(data.get("pending_uid") or "") or None,
            "max_cards": int(data.get("max_cards") or 50),
            "cards": data.get("cards") if isinstance(data.get("cards"), list) else [],
        },
    )


def handle_parking_ack(ctx: AppContext, db: Session, data: dict) -> None:
    """Ket qua lenh dang ky / xoa the -> day len web."""
    ctx.push(
        "parking.ack",
        {
            "node_id": str(data.get("node_id") or "parking-01"),
            "request_id": str(data.get("request_id") or ""),
            "result": str(data.get("result") or "FAILED"),
            "code": str(data.get("code") or ""),
            "message": str(data.get("message") or ""),
        },
    )


def fast_parking_ack(ctx: AppContext, data: dict) -> None:
    handle_parking_ack(ctx, None, data)  # type: ignore[arg-type]


def handle_parking_config(ctx: AppContext, db: Session, data: dict) -> None:
    """Luu cau hinh 5 thong so parking-01 gui len."""
    from ..models import ParkingConfigState

    node_id = str(data.get("node_id") or "parking-01")
    cfg = {
        "nguong_sang": data.get("nguong_sang"),
        "nguong_doi": data.get("nguong_doi"),
        "tg_hien_sang": data.get("tg_hien_sang"),
        "tg_giu_bai": data.get("tg_giu_bai"),
        "coi_dem": data.get("coi_dem"),
    }
    row = db.get(ParkingConfigState, node_id)
    if row is None:
        row = ParkingConfigState(node_id=node_id)
        db.add(row)
    row.config = cfg
    db.commit()
    ctx.push("parking.config", {"node_id": node_id, **cfg})


def fast_parking_config(ctx: AppContext, data: dict) -> None:
    if not isinstance(data, dict) or data.get("_retained"):
        return
    ctx.push(
        "parking.config",
        {
            "node_id": str(data.get("node_id") or "parking-01"),
            "nguong_sang": data.get("nguong_sang"),
            "nguong_doi": data.get("nguong_doi"),
            "tg_hien_sang": data.get("tg_hien_sang"),
            "tg_giu_bai": data.get("tg_giu_bai"),
            "coi_dem": data.get("coi_dem"),
        },
    )


def handle_parking_telemetry(ctx: AppContext, db: Session, data: dict) -> None:
    """Luu telemetry parking-02 (nhiet do, do am, gas, lua)."""
    from ..models import Parking02State

    node_id = str(data.get("node_id") or "parking-02")
    row = db.get(Parking02State, node_id)
    if row is None:
        row = Parking02State(node_id=node_id)
        db.add(row)
    row.data = {
        "temp": data.get("temp"),
        "hum": data.get("hum"),
        "temp_ok": data.get("temp_ok"),
        "hum_ok": data.get("hum_ok"),
        "gas": data.get("gas"),
        "gas_threshold": data.get("gas_threshold"),
        "gas_detected": data.get("gas_detected"),
        "flame": data.get("flame"),
        "alarm": data.get("alarm"),
        "led_red": data.get("led_red"),
        "led_green": data.get("led_green"),
        "buzzer": data.get("buzzer"),
    }
    db.commit()


def fast_parking_telemetry(ctx: AppContext, data: dict) -> None:
    if not isinstance(data, dict) or data.get("_retained"):
        return
    ctx.push("parking.telemetry", {"node_id": str(data.get("node_id") or "parking-02"), **{k: data.get(k) for k in (
        "temp", "hum", "temp_ok", "hum_ok", "gas", "gas_threshold", "gas_detected",
        "flame", "alarm", "led_red", "led_green", "buzzer")}})
