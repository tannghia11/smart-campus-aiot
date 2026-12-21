"""REST API - endpoint tong hop cho Dashboard.

Truoc day trang Tong quan goi 6 endpoint rieng (status, nodes, parking, pool,
classroom, alerts) => trinh duyet phai mo 6 ket noi TLS/CORS den Render va cho
endpoint cham nhat (~2s). Endpoint nay tra ve tat ca trong 1 request va chay 7
khoi song song tren thread rieng (moi khoi 1 session DB rieng).

21/12: bo sung khoi `garden` (truoc do trang Tong quan thieu o Garden, phai goi
rieng /api/dashboard/garden).

Thoi gian phan hoi ~ khoi cham nhat, thay vi tong cua 6 request.
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Callable

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..context import AppContext
from ..database import SessionLocal
from .classroom import get_classroom_state
from .deps import get_ctx
from .garden import garden_summary
from .parking import parking_summary
from .pool import pool_summary
from .system import list_alerts, list_nodes, system_status

router = APIRouter(tags=["Dashboard"])
log = logging.getLogger("campus.dashboard")

DASHBOARD_ROOM_ID = "A101"
DASHBOARD_ALERTS_LIMIT = 5


def _run(block: str, fn: Callable[[Session], Any]) -> Any:
    """Chay 1 khoi voi session DB rieng; loi cua 1 khoi khong lam hong ca trang."""
    db = SessionLocal()
    try:
        return fn(db)
    except Exception as exc:  # pragma: no cover - phu thuoc DB that
        log.warning("Dashboard block %s loi: %s", block, exc)
        return {"error": str(exc)}
    finally:
        db.close()


def _timed(block: str, fn: Callable[[Session], Any], timings: dict[str, float]) -> Any:
    started = time.perf_counter()
    try:
        return _run(block, fn)
    finally:
        timings[block] = round((time.perf_counter() - started) * 1000, 1)


async def _gather(ctx: AppContext) -> dict[str, Any]:
    blocks: dict[str, Callable[[Session], Any]] = {
        "status": lambda db: system_status(db, ctx),
        "nodes": lambda db: list_nodes(db),
        "parking": lambda db: parking_summary(db, ctx),
        "pool": lambda db: pool_summary(db, ctx),
        "classroom": lambda db: get_classroom_state(DASHBOARD_ROOM_ID, db),
        "garden": lambda db: garden_summary(db, ctx),
        "alerts": lambda db: list_alerts(
            level=None,
            subsystem=None,
            acknowledged=None,
            limit=DASHBOARD_ALERTS_LIMIT,
            offset=0,
            db=db,
        ),
    }
    names = list(blocks)
    timings: dict[str, float] = {}
    results = await asyncio.gather(
        *(asyncio.to_thread(_timed, name, blocks[name], timings) for name in names)
    )
    payload = dict(zip(names, results))
    payload["_timing_ms"] = timings
    return payload


# Dashboard duoc refetch sau moi dot telemetry (WS da gop 1.5s), nhieu tab van
# goi cung luc. Cache 2s de chi 1 request thuc su cham DB.
_CACHE_TTL_SECONDS = 2.0
_cache: dict[str, Any] = {"at": 0.0, "payload": None}
_cache_lock = asyncio.Lock()


@router.get("/api/dashboard")
async def dashboard(
    timing: bool = False, ctx: AppContext = Depends(get_ctx)
) -> dict:
    started = time.monotonic()
    cached = _cache["payload"]
    if not timing and cached is not None and started - float(_cache["at"]) < _CACHE_TTL_SECONDS:
        return cached

    async with _cache_lock:
        cached = _cache["payload"]
        if not timing and cached is not None and time.monotonic() - float(_cache["at"]) < _CACHE_TTL_SECONDS:
            return cached
        payload = await _gather(ctx)
        timings = payload.pop("_timing_ms", None)
        _cache["payload"] = payload
        _cache["at"] = time.monotonic()
        if timing and timings:
            return {**payload, "_timing_ms": timings}
        return payload


@router.get("/api/dashboard/garden")
async def dashboard_garden(ctx: AppContext = Depends(get_ctx)) -> dict:
    """Khoi phu: garden summary chay song song voi dashboard khi can."""
    return await asyncio.to_thread(_run, "garden", lambda db: garden_summary(db, ctx))
