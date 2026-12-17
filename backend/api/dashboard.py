"""REST API - endpoint tong hop cho Dashboard.

Truoc day trang Tong quan goi 6 endpoint rieng (status, nodes, parking, pool,
classroom, alerts) => trinh duyet phai mo 6 ket noi TLS/CORS den Render va cho
endpoint cham nhat (~2s). Endpoint nay tra ve tat ca trong 1 request va chay 6
khoi song song tren thread rieng (moi khoi 1 session DB rieng).

Thoi gian phan hoi ~ khoi cham nhat, thay vi tong cua 6 request.
"""

from __future__ import annotations

import asyncio
import logging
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


async def _gather(ctx: AppContext) -> dict[str, Any]:
    blocks: dict[str, Callable[[Session], Any]] = {
        "status": lambda db: system_status(db, ctx),
        "nodes": lambda db: list_nodes(db),
        "parking": lambda db: parking_summary(db, ctx),
        "pool": lambda db: pool_summary(db, ctx),
        "classroom": lambda db: get_classroom_state(DASHBOARD_ROOM_ID, db),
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
    results = await asyncio.gather(
        *(asyncio.to_thread(_run, name, blocks[name]) for name in names)
    )
    return dict(zip(names, results))


@router.get("/api/dashboard")
async def dashboard(ctx: AppContext = Depends(get_ctx)) -> dict:
    return await _gather(ctx)


@router.get("/api/dashboard/garden")
async def dashboard_garden(ctx: AppContext = Depends(get_ctx)) -> dict:
    """Khoi phu: garden summary chay song song voi dashboard khi can."""
    return await asyncio.to_thread(_run, "garden", lambda db: garden_summary(db, ctx))
