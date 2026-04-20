"""
WebSocket Connection Manager
============================
Manages active WebSocket connections grouped by intersection ID.
Supports targeted broadcasts and global broadcasts.
"""

import json
import logging
from collections import defaultdict
from typing import Dict, List, Any

from fastapi import WebSocket

from utils.logger import setup_logger

logger = setup_logger("ws_manager")


class ConnectionManager:
    """
    Thread-safe WebSocket connection registry.
    Groups connections by intersection_id so we can broadcast
    state updates only to clients watching a specific intersection.
    """

    def __init__(self):
        # {intersection_id: [WebSocket, ...]}
        self.active_connections: Dict[str, List[WebSocket]] = defaultdict(list)

    async def connect(self, websocket: WebSocket, intersection_id: str):
        await websocket.accept()
        self.active_connections[intersection_id].append(websocket)
        logger.debug(f"WS connect: {intersection_id} — total={self.get_connection_count()}")

    def disconnect(self, websocket: WebSocket, intersection_id: str):
        if intersection_id in self.active_connections:
            try:
                self.active_connections[intersection_id].remove(websocket)
            except ValueError:
                pass
        logger.debug(f"WS disconnect: {intersection_id}")

    async def broadcast_to_intersection(self, intersection_id: str, message: Any):
        """Send a JSON message to all clients watching this intersection."""
        payload = json.dumps(message, default=str)
        dead = []
        for ws in self.active_connections.get(intersection_id, []):
            try:
                await ws.send_text(payload)
            except Exception:
                dead.append(ws)
        # Clean up dead connections
        for ws in dead:
            self.disconnect(ws, intersection_id)

    async def broadcast_all(self, message: Any):
        """Broadcast to every connected client across all intersections."""
        for iid in list(self.active_connections.keys()):
            await self.broadcast_to_intersection(iid, message)

    def get_connection_count(self) -> int:
        return sum(len(v) for v in self.active_connections.values())
