import asyncio
import logging
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """In-process WebSocket rooms keyed by MegaBatch code.

    Routes are synchronous, so they schedule broadcasts onto the event loop
    captured when the app starts via notify().
    """

    def __init__(self) -> None:
        self.rooms: dict[str, set[WebSocket]] = {}
        self.loop: asyncio.AbstractEventLoop | None = None

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self.loop = loop

    async def connect(self, websocket: WebSocket, code: str) -> None:
        await websocket.accept()
        self.rooms.setdefault(code, set()).add(websocket)

    def disconnect(self, websocket: WebSocket, code: str) -> None:
        room = self.rooms.get(code)
        if room is not None:
            room.discard(websocket)
            if not room:
                self.rooms.pop(code, None)

    async def broadcast(self, code: str, message: dict[str, Any]) -> None:
        for websocket in list(self.rooms.get(code, set())):
            try:
                await websocket.send_json(message)
            except Exception:  # noqa: BLE001 - dead socket, drop it
                self.disconnect(websocket, code)

    def notify(self, code: str, message: dict[str, Any]) -> None:
        if self.loop is None or self.loop.is_closed():
            return
        try:
            asyncio.run_coroutine_threadsafe(self.broadcast(code, message), self.loop)
        except RuntimeError:
            logger.debug("Could not schedule websocket broadcast", exc_info=True)


manager = ConnectionManager()
