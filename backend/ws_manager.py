"""Quan ly ket noi WebSocket de day du lieu realtime xuong Dashboard."""

from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket
from starlette.websockets import WebSocketState

log = logging.getLogger("campus.ws")


def utcnow_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


class ConnectionManager:
    def __init__(self) -> None:
        self._connections: set[WebSocket] = set()
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections.add(websocket)
        log.info("Dashboard ket noi (%d online)", len(self._connections))

    async def disconnect(self, websocket: WebSocket) -> None:
        async with self._lock:
            self._connections.discard(websocket)
        log.info("Dashboard ngat (%d online)", len(self._connections))

    @property
    def count(self) -> int:
        return len(self._connections)

    async def send(self, websocket: WebSocket, event: str, data: Any) -> None:
        if websocket.client_state is not WebSocketState.CONNECTED:
            return
        try:
            await websocket.send_text(
                json.dumps(
                    {"type": event, "ts": utcnow_iso(), "data": data},
                    ensure_ascii=False,
                    default=str,
                )
            )
        except Exception:
            await self.disconnect(websocket)

    async def broadcast(self, event: str, data: Any) -> None:
        if not self._connections:
            return
        payload = json.dumps(
            {"type": event, "ts": utcnow_iso(), "data": data},
            ensure_ascii=False,
            default=str,
        )
        dead: list[WebSocket] = []
        for ws in list(self._connections):
            if ws.client_state is not WebSocketState.CONNECTED:
                dead.append(ws)
                continue
            try:
                await ws.send_text(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            await self.disconnect(ws)

    def broadcast_threadsafe(self, loop: asyncio.AbstractEventLoop, event: str, data: Any) -> None:
        """Dung khi goi tu thread cua paho-mqtt (khong phai event loop)."""
        if loop is None or loop.is_closed():
            return
        asyncio.run_coroutine_threadsafe(self.broadcast(event, data), loop)
