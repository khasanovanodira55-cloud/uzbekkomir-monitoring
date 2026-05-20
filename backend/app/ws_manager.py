import asyncio
import json
import logging
from typing import Any, Set
from fastapi import WebSocket

log = logging.getLogger("ws")


class WSManager:
    """Pool of authenticated WebSocket connections + broadcast helper."""

    def __init__(self) -> None:
        self.active: Set[WebSocket] = set()
        self._lock = asyncio.Lock()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        async with self._lock:
            self.active.add(ws)
        log.info("WS connected. total=%d", len(self.active))

    async def disconnect(self, ws: WebSocket) -> None:
        async with self._lock:
            self.active.discard(ws)
        log.info("WS disconnected. total=%d", len(self.active))

    async def broadcast(self, event: str, data: Any) -> None:
        if not self.active:
            return
        payload = json.dumps({"event": event, "data": data}, default=str)
        dead: list[WebSocket] = []
        for ws in list(self.active):
            try:
                await ws.send_text(payload)
            except Exception:
                dead.append(ws)
        if dead:
            async with self._lock:
                for ws in dead:
                    self.active.discard(ws)


ws_manager = WSManager()
