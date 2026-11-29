"""AppContext - gom cac thanh phan dung chung cho handler va API."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import datetime

from .config import Settings
from .mqtt_bus import MQTTBus
from .ws_manager import ConnectionManager


@dataclass
class AppContext:
    settings: Settings
    mqtt: MQTTBus
    ws: ConnectionManager
    loop: asyncio.AbstractEventLoop | None = None
    started_at: datetime = field(default_factory=datetime.now)

    def push(self, event: str, data: object) -> None:
        """Day su kien realtime xuong Dashboard (an toan tu thread MQTT)."""
        if self.loop is not None:
            self.ws.broadcast_threadsafe(self.loop, event, data)
