"""Diem khoi dong Smart Campus AIoT Master.

Chay:
    python run.py
"""

from __future__ import annotations

import uvicorn

from backend.config import get_settings


def main() -> None:
    s = get_settings()
    print("=" * 60)
    print(f"  {s.app_name}")
    print(f"  Dashboard : http://127.0.0.1:{s.app_port}")
    print(f"  API Docs  : http://127.0.0.1:{s.app_port}/docs")
    print(f"  MySQL     : {s.db_host}:{s.db_port}/{s.db_name}")
    print(f"  MQTT      : {s.mqtt_host}:{s.mqtt_port}")
    print("=" * 60)
    uvicorn.run(
        "backend.main:app",
        host=s.app_host,
        port=s.app_port,
        reload=False,
        log_level="info",
    )


if __name__ == "__main__":
    main()
