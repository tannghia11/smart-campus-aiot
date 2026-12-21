"""Smart Campus AIoT Master - ung dung FastAPI + MQTT + MySQL."""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .api import assistant as api_assistant
from .api import auth as api_auth
from .api import classroom as api_classroom
from .api import dashboard as api_dashboard
from .api import garden as api_garden
from .api import parking as api_parking
from .api import pool as api_pool
from .api import settings as api_settings
from .api import system as api_system
from .api import users as api_users
from .config import get_settings
from .context import AppContext
from .database import init_db, ping_db, session_scope, warm_pool
from .dispatch import register_handlers
from .mqtt_bus import MQTTBus
from .rules import check_offline_nodes
from .topics import SUBSCRIBE_ALL
from .ws_manager import ConnectionManager

BASE_DIR = Path(__file__).resolve().parent.parent
DASHBOARD_DIR = BASE_DIR / "dashboard"

class _AsciiFormatter(logging.Formatter):
    """Canh chong log co dau TVT lam lo tren Windows console."""

    def format(self, record: logging.LogRecord) -> str:
        return super().format(record).encode("ascii", "replace").decode("ascii")


logging.basicConfig(
    level=logging.INFO,
    handlers=[logging.StreamHandler()],
    format="%(asctime)s | %(levelname)-7s | %(name)-18s | %(message)s",
    datefmt="%H:%M:%S",
)
for _h in logging.getLogger().handlers:
    _h.setFormatter(_AsciiFormatter("%(asctime)s | %(levelname)-7s | %(name)-18s | %(message)s", "%H:%M:%S"))
log = logging.getLogger("campus.main")


# ---------------------------------------------------------------------------
# Vong lap nen: quet thiet bi mat ket noi
# ---------------------------------------------------------------------------
async def _offline_watchdog(ctx: AppContext, interval: int) -> None:
    while True:
        try:
            await asyncio.sleep(interval)
            await asyncio.to_thread(_scan_offline, ctx)
        except asyncio.CancelledError:
            raise
        except Exception:
            log.exception("Loi trong watchdog")


def _scan_offline(ctx: AppContext) -> None:
    with session_scope() as db:
        check_offline_nodes(ctx, db)


# ---------------------------------------------------------------------------
# Startup / Shutdown
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    log.info("=" * 62)
    log.info("  %s", settings.app_name)
    log.info("  Database : mysql://%s:%s/%s", settings.db_host, settings.db_port, settings.db_name)
    log.info("  MQTT     : %s:%s", settings.mqtt_host, settings.mqtt_port)
    log.info("=" * 62)

    if not ping_db():
        log.error(
            "Khong ket noi duoc MySQL. Hay chay: python tools/init_db.py (hoac import db/schema.sql)"
        )
    if settings.auto_create_tables:
        try:
            init_db()
        except Exception:
            log.exception("Khong the tu dong tao bang")
    # Lam am pool de request dau tien (nhat la GET /api/dashboard mo 6 session)
    # khong phai bat tay TLS 6 lan.
    warm_pool(6)

    ws = ConnectionManager()
    mqtt = MQTTBus(settings)
    ctx = AppContext(settings=settings, mqtt=mqtt, ws=ws, loop=asyncio.get_running_loop())
    ctx.started_at = datetime.now()
    app.state.ctx = ctx

    register_handlers(mqtt, ctx)

    def on_state_change(connected: bool, error: str | None) -> None:
        ctx.push("mqtt.status", {"connected": connected, "error": error})
        if connected:
            mqtt.subscribe(SUBSCRIBE_ALL)

    mqtt.on_state_change = on_state_change
    mqtt.start()

    watchdog = asyncio.create_task(_offline_watchdog(ctx, 15))
    log.info("Master da khoi dong. Dashboard: http://127.0.0.1:%s", settings.app_port)

    try:
        yield
    finally:
        log.info("Dang tat Master...")
        watchdog.cancel()
        mqtt.stop()
        log.info("Da dong ket noi. Cam on!")


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Smart Campus AIoT Master API",
    description=(
        "Trung tam dieu phoi he sinh thai Smart Campus AIoT phan tan: "
        "thu thap du lieu ESP32 qua MQTT, luu MySQL, hien thi Dashboard thoi gian thuc."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_system.router)
app.include_router(api_system.ws_router)
app.include_router(api_dashboard.router)
app.include_router(api_auth.router)
app.include_router(api_users.router)
app.include_router(api_settings.router)
app.include_router(api_parking.router)
app.include_router(api_pool.router)
app.include_router(api_garden.router)
app.include_router(api_classroom.router)
app.include_router(api_assistant.router)


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    return FileResponse(DASHBOARD_DIR / "index.html")


@app.get("/favicon.ico", include_in_schema=False)
def favicon() -> JSONResponse:
    return JSONResponse(status_code=204, content=None)


if DASHBOARD_DIR.exists():
    app.mount("/assets", StaticFiles(directory=DASHBOARD_DIR / "assets"), name="assets")
    # Font Nunito cho dashboard (dashboard/Nunito/*.ttf - khai bao @font-face trong app.css)
    if (DASHBOARD_DIR / "Nunito").exists():
        app.mount("/fonts", StaticFiles(directory=DASHBOARD_DIR / "Nunito"), name="fonts")


if __name__ == "__main__":
    import uvicorn

    _s = get_settings()
    uvicorn.run(
        "backend.main:app",
        host=_s.app_host,
        port=_s.app_port,
        reload=False,
        log_level="info",
    )
