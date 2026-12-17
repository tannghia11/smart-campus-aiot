"""REST API - AI Assistant (Gemini) cho Tong quan Campus."""

from __future__ import annotations

import json
import logging
from typing import Any, Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from .. import models as m
from ..context import AppContext
from ..database import get_db
from ..handlers.common import day_start, iso, now
from ..rules import send_command
from ..security import get_current_user, require_controller
from ..settings_store import get_public_settings, get_text_setting
from .deps import get_ctx

log = logging.getLogger("campus.assistant")
router = APIRouter(prefix="/api/assistant", tags=["AI Assistant"])

_CONTROLLER_ROLES = {"admin", "staff"}
_MAX_HISTORY = 12


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list)


class ActionResult(BaseModel):
    action: dict[str, Any]
    ok: bool
    message: str
    data: dict[str, Any] | None = None


def _count_today(db: Session, model: object, column: object, conditions: tuple = ()) -> int:
    stmt = select(func.count()).select_from(model).where(column >= day_start(), *conditions)
    return int(db.execute(stmt).scalar_one())


def _build_context(db: Session, ctx: AppContext) -> dict[str, Any]:
    settings = ctx.settings
    nodes = db.execute(select(m.Node).order_by(m.Node.role, m.Node.node_id)).scalars().all()
    online = sum(1 for n in nodes if (n.status or "").lower() == "online")
    node_status_by_id = {n.node_id: n.status for n in nodes}

    alerts = db.execute(
        select(m.Alert).where(m.Alert.acknowledged.is_(False)).order_by(desc(m.Alert.id)).limit(8)
    ).scalars().all()

    classrooms = db.execute(select(m.ClassroomState).order_by(m.ClassroomState.room_id)).scalars().all()

    # Parking
    capacity = settings.parking_capacity
    inside = db.execute(
        select(m.ParkingLog).where(m.ParkingLog.event == "entry", m.ParkingLog.exit_time.is_(None))
    ).scalars().all()
    parking = {
        "inside_now": len(inside),
        "capacity": capacity,
        "occupancy_pct": round(len(inside) / capacity * 100, 1) if capacity else 0.0,
        "entries_today": int(
            db.execute(
                select(func.count(m.ParkingLog.id)).where(
                    m.ParkingLog.event == "entry", m.ParkingLog.event_time >= day_start()
                )
            ).scalar_one()
        ),
        "exits_today": int(
            db.execute(
                select(func.count(m.ParkingLog.id)).where(
                    m.ParkingLog.event == "exit", m.ParkingLog.event_time >= day_start()
                )
            ).scalar_one()
        ),
    }

    # Pool
    last_entry = db.execute(
        select(m.SwimmingPoolLog).order_by(m.SwimmingPoolLog.recorded_at.desc(), m.SwimmingPoolLog.id.desc()).limit(1)
    ).scalar_one_or_none()
    last_shower = db.execute(
        select(m.ShowerSystemLog).order_by(m.ShowerSystemLog.recorded_at.desc(), m.ShowerSystemLog.id.desc()).limit(1)
    ).scalar_one_or_none()
    pool = {
        "node_id": "pool-01",
        "gate_status": get_text_setting(db, "pool_gate_status", last_entry.gate_status if last_entry else "closed"),
        "sprayer_state": get_text_setting(db, "pool_sprayer_state", last_shower.sprayer_state if last_shower else "off"),
        "entries_today": _count_today(db, m.SwimmingPoolLog, m.SwimmingPoolLog.recorded_at),
        "denied_today": _count_today(
            db, m.SwimmingPoolLog, m.SwimmingPoolLog.recorded_at, (m.SwimmingPoolLog.access_result == "denied_height",)
        ),
    }

    # Garden
    garden_zones = []
    for node_id in db.execute(select(m.GardenNode.node_id)).scalars().all():
        latest = db.execute(
            select(m.GardenLog).where(m.GardenLog.node_id == node_id).order_by(desc(m.GardenLog.recorded_at)).limit(1)
        ).scalar_one_or_none()
        cfg = db.execute(select(m.GardenNode).where(m.GardenNode.node_id == node_id)).scalar_one_or_none()
        garden_zones.append(
            {
                "node_id": node_id,
                "zone_name": cfg.zone_name if cfg else node_id,
                "mode": cfg.mode if cfg else "auto",
                "pump_state": cfg.pump_state if cfg else "off",
                "soil_moisture": float(latest.soil_moisture) if latest and latest.soil_moisture is not None else None,
                "temperature": float(latest.temperature) if latest and latest.temperature is not None else None,
                "humidity": float(latest.humidity) if latest and latest.humidity is not None else None,
                "water_level": float(latest.water_level) if latest and latest.water_level is not None else None,
                "ir_detected": latest.ir_detected if latest else None,
                "lcd_line1": latest.lcd_line1 if latest else None,
                "lcd_line2": latest.lcd_line2 if latest else None,
            }
        )

    return {
        "server_time": iso(now()),
        "system": {
            "nodes_online": online,
            "nodes_total": len(nodes),
            "mqtt_connected": ctx.mqtt.is_connected,
        },
        "nodes": [
            {
                "node_id": n.node_id,
                "name": n.name,
                "role": n.role,
                "status": n.status,
                "last_seen": iso(n.last_seen),
            }
            for n in nodes
        ],
        "parking": parking,
        "pool": pool,
        "garden": {"zones": garden_zones, "thresholds": get_public_settings(db, settings)},
        "classrooms": [
            {
                "room_id": c.room_id,
                "node_id": c.node_id,
                "status": c.status,
                "subject": c.subject,
                "teacher": c.teacher,
                "presence": bool(c.presence),
                "flame_detected": bool(c.flame_detected),
                "air_quality": float(c.air_quality) if c.air_quality is not None else None,
                "distance_cm": float(c.distance_cm) if c.distance_cm is not None else None,
                "light_state": c.light_state,
                "fan_state": c.fan_state,
                "device_mode": c.device_mode,
                "door_state": c.door_state,
                "node_status": node_status_by_id.get(c.node_id),
            }
            for c in classrooms
        ],
        "alerts_unacknowledged": [
            {
                "id": a.id,
                "level": a.level,
                "subsystem": a.subsystem,
                "message": a.message,
                "created_at": iso(a.created_at),
            }
            for a in alerts
        ],
    }


def _system_prompt(context: dict[str, Any], can_control: bool) -> str:
    role_note = (
        "Nguoi dung co quyen dieu khien thiet bi (admin/staff). Ban co the de xuat action khi ho yeu cau ro rang."
        if can_control
        else "Nguoi dung KHONG co quyen dieu khien thiet bi. Khong tao action dieu khien; chi tra loi va huong dan."
    )
    return f"""Ban la tro ly AI cua he thong Smart Campus AIoT. Tra loi bang tieng Viet, ngan gon, ro rang, than thien.
{role_note}

Du lieu he thong hien tai (JSON, dung lam ngu canh su that):
{json.dumps(context, ensure_ascii=False)}

Quy tac:
- Chi dua tren du lieu ngu canh va cau hoi. Neu thieu du lieu, noi ro la chua co du lieu.
- Khong bao mat thong tin nhay cam (mat khau, token, khoa API).
- Khi nguoi dung hoi trang thai, tom tat so lieu cu the.
- Khi nguoi dung yeu cau dieu khien thiet bi va co quyen, tra ve action phu hop.
- Khi yeu cau mo ho, hoi lai ngan gon.

Tra ve DUY NHAT mot JSON object, khong markdown, khong giai thich ngoai JSON:
{{
  "reply": "noi dung tra loi cho nguoi dung",
  "actions": []
}}

Action hop le (chi khi can dieu khien):
- {{"type":"classroom_device","room_id":"A101","device":"light|fan|door|mode","state":"on|off|open|closed|auto|manual"}}
- {{"type":"parking_gate","gate":"open|closed|deny","node_id":"parking-01"}}
- {{"type":"pool_control","gate":"open|closed" | null,"sprayer":"on|off" | null}}
- {{"type":"garden_control","node_id":"garden-01","auto_mode":true/false|null,"pump":"on|off"|null,"soil_threshold":number|null}}
- {{"type":"node_command","node_id":"...","cmd":"...","params":{{}}}}

Khong tao action nguy hiem hoac khong nam trong danh sach tren. Neu khong can dieu khien, actions la [].
"""


def _extract_json_object(text: str) -> dict[str, Any]:
    text = (text or "").strip()
    if not text:
        raise ValueError("empty")
    try:
        obj = json.loads(text)
        if isinstance(obj, dict):
            return obj
    except json.JSONDecodeError:
        pass
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        obj = json.loads(text[start : end + 1])
        if isinstance(obj, dict):
            return obj
    raise ValueError("invalid json")


async def _call_gemini(settings: Any, contents: list[dict[str, Any]], system_prompt: str) -> str:
    api_key = (settings.gemini_api_key or "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="Chua cau hinh GEMINI_API_KEY tren server")
    model = (settings.gemini_model or "gemini-2.0-flash").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 800,
            "responseMimeType": "application/json",
        },
    }
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(url, params={"key": api_key}, json=body)
    except httpx.HTTPError as exc:
        log.warning("Gemini request failed: %s", exc)
        raise HTTPException(status_code=502, detail="Khong ket noi duoc Gemini API") from exc

    if resp.status_code >= 400:
        detail = "Gemini API loi"
        try:
            err = resp.json().get("error", {})
            msg = err.get("message")
            if isinstance(msg, str) and msg:
                detail = f"Gemini API loi: {msg[:200]}"
        except Exception:
            pass
        raise HTTPException(status_code=502, detail=detail)

    data = resp.json()
    candidates = data.get("candidates") or []
    if not candidates:
        raise HTTPException(status_code=502, detail="Gemini khong tra ve ket qua")
    parts = (((candidates[0] or {}).get("content") or {}).get("parts") or [])
    text = "".join(p.get("text", "") for p in parts if isinstance(p, dict))
    if not text.strip():
        raise HTTPException(status_code=502, detail="Gemini tra ve noi dung rong")
    return text


def _execute_action(action: dict[str, Any], db: Session, ctx: AppContext, user: m.AuthAccount) -> ActionResult:
    if user.role not in _CONTROLLER_ROLES:
        return ActionResult(action=action, ok=False, message="Tai khoan khong co quyen dieu khien")

    atype = str(action.get("type") or "")
    try:
        if atype == "classroom_device":
            room_id = str(action.get("room_id") or "A101").upper()
            device = str(action.get("device") or "")
            state = str(action.get("state") or "")
            if device not in {"light", "fan", "door", "mode"}:
                return ActionResult(action=action, ok=False, message="Thiet bi classroom khong hop le")
            row = db.get(m.ClassroomState, room_id)
            if row is None:
                return ActionResult(action=action, ok=False, message=f"Khong tim thay phong {room_id}")
            node_id = row.node_id or f"classroom_{room_id.lower()}"
            cmd = {"cmd": device, "state": state, "source": "ai_assistant"}
            if device == "mode" and state in {"auto", "manual"}:
                cmd["mode"] = state
            ok = send_command(ctx, db, node_id, cmd, source="ai_assistant")
            return ActionResult(action=action, ok=ok, message="Da gui lenh classroom" if ok else "Gui lenh classroom that bai")

        if atype == "parking_gate":
            gate = str(action.get("gate") or "")
            if gate not in {"open", "closed", "deny"}:
                return ActionResult(action=action, ok=False, message="Trang thai cong xe khong hop le")
            node_id = str(action.get("node_id") or "parking-01")
            ok = send_command(ctx, db, node_id, {"cmd": "gate", "state": gate}, source="ai_assistant")
            return ActionResult(action=action, ok=ok, message="Da gui lenh cong bai xe" if ok else "Gui lenh bai xe that bai")

        if atype == "pool_control":
            gate = action.get("gate")
            sprayer = action.get("sprayer")
            if gate is None and sprayer is None:
                return ActionResult(action=action, ok=False, message="Thieu gate/sprayer")
            node_id = "pool-01"
            commands: list[dict[str, Any]] = []
            if gate in {"open", "closed"}:
                from ..settings_store import set_setting

                set_setting(db, "pool_gate_status", gate)
                commands.append({"cmd": "gate", "state": gate})
            if sprayer in {"on", "off"}:
                from ..settings_store import set_setting

                set_setting(db, "pool_sprayer_state", sprayer)
                commands.append({"cmd": "sprayer", "state": sprayer})
            if not commands:
                return ActionResult(action=action, ok=False, message="Lenh ho boi khong hop le")
            db.commit()
            ok = all(send_command(ctx, db, node_id, c, source="ai_assistant") for c in commands)
            return ActionResult(action=action, ok=ok, message="Da gui lenh ho boi" if ok else "Gui lenh ho boi that bai")

        if atype == "garden_control":
            node_id = str(action.get("node_id") or "garden-01")
            from ..rules import get_garden_config

            cfg = get_garden_config(db, node_id)
            commands: list[dict[str, Any]] = []
            soil_threshold = action.get("soil_threshold")
            if soil_threshold is not None:
                cfg.soil_threshold = float(soil_threshold)
            auto_mode = action.get("auto_mode")
            if auto_mode is not None:
                cfg.mode = "auto" if bool(auto_mode) else "manual"
            pump = action.get("pump")
            if pump in {"on", "off"}:
                cfg.mode = "manual"
                cfg.pump_state = pump
                commands.append({"cmd": "pump", "state": pump, "mode": "manual", "reason": "AI assistant"})
            db.commit()
            ok = True
            for cmd in commands:
                ok = send_command(ctx, db, node_id, cmd, source="ai_assistant") and ok
            if not commands:
                ctx.mqtt.publish(
                    f"campus/control/{node_id}",
                    {"node_id": node_id, "cmd": "config", "mode": cfg.mode, "soil_threshold": float(cfg.soil_threshold or 0), "timestamp": now().isoformat(timespec="seconds")},
                )
            return ActionResult(action=action, ok=ok, message="Da cap nhat dieu khien vuon")

        if atype == "node_command":
            node_id = str(action.get("node_id") or "").strip()
            cmd = str(action.get("cmd") or "").strip()
            params = action.get("params") if isinstance(action.get("params"), dict) else {}
            if not node_id or not cmd:
                return ActionResult(action=action, ok=False, message="node_command thieu node_id/cmd")
            ok = send_command(ctx, db, node_id, {"cmd": cmd, **params}, source="ai_assistant")
            return ActionResult(action=action, ok=ok, message="Da gui lenh node" if ok else "Gui lenh node that bai")

        return ActionResult(action=action, ok=False, message=f"Action khong duoc ho tro: {atype}")
    except Exception as exc:
        log.exception("Assistant action failed: %s", action)
        return ActionResult(action=action, ok=False, message=f"Loi thuc thi action: {exc}")


@router.post("/chat")
async def assistant_chat(
    payload: ChatIn,
    db: Session = Depends(get_db),
    ctx: AppContext = Depends(get_ctx),
    user: m.AuthAccount = Depends(get_current_user),
) -> dict[str, Any]:
    can_control = user.role in _CONTROLLER_ROLES
    context = _build_context(db, ctx)
    system_prompt = _system_prompt(context, can_control)

    contents: list[dict[str, Any]] = []
    for item in payload.history[-_MAX_HISTORY:]:
        role = "user" if item.role == "user" else "model"
        contents.append({"role": role, "parts": [{"text": item.content}]})
    contents.append({"role": "user", "parts": [{"text": payload.message}]})

    raw = await _call_gemini(ctx.settings, contents, system_prompt)
    try:
        parsed = _extract_json_object(raw)
    except Exception:
        parsed = {"reply": raw.strip(), "actions": []}

    reply = str(parsed.get("reply") or "").strip() or "Xin loi, minh chua tao duoc phan hoi phu hop."
    actions = parsed.get("actions") if isinstance(parsed.get("actions"), list) else []

    results: list[ActionResult] = []
    if can_control:
        for action in actions[:5]:
            if isinstance(action, dict):
                results.append(_execute_action(action, db, ctx, user))
    elif actions:
        reply = f"{reply}\n\nBan khong co quyen dieu khien thiet bi, nen minh chi tra loi thong tin."

    return {
        "reply": reply,
        "actions": [r.model_dump() for r in results],
        "can_control": can_control,
        "model": ctx.settings.gemini_model,
    }
