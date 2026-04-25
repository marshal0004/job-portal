"""
WebSocket Connection Manager.

Manages active WebSocket connections per user with support for multiple
connections per user, heartbeat/ping-pong, and auto-cleanup of stale
connections.
"""

from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Set

from fastapi import WebSocket
import structlog

from app.core.config import settings

logger = structlog.get_logger()


@dataclass(unsafe_hash=True)
class ConnectionMeta:
    """Metadata tracked per WebSocket connection."""

    websocket: WebSocket = field(hash=False, compare=False)
    connected_at: float = field(default_factory=time.monotonic)
    user_agent: Optional[str] = None
    last_pong: float = field(default_factory=time.monotonic, hash=False, compare=False)


class WebSocketConnectionManager:
    """
    Central manager for all active WebSocket connections.

    Features
    --------
    * Multiple connections per user (up to ``MAX_CONNECTIONS_PER_USER``).
    * Heartbeat / ping-pong tracking.
    * Auto-cleanup of stale connections that miss heartbeats.
    * Thread-safe via asyncio Lock.
    """

    def __init__(self) -> None:
        # user_id -> set of ConnectionMeta
        self._connections: Dict[int, Set[ConnectionMeta]] = {}
        self._lock = asyncio.Lock()
        self._heartbeat_task: Optional[asyncio.Task] = None
        self._stale_threshold: float = (
            settings.WS_HEARTBEAT_INTERVAL * 3
        )  # 3 missed heartbeats

    # ------------------------------------------------------------------
    # Lifecycle
    # ------------------------------------------------------------------

    async def start_heartbeat(self) -> None:
        """Start the periodic heartbeat checker."""
        if self._heartbeat_task is None or self._heartbeat_task.done():
            self._heartbeat_task = asyncio.create_task(self._heartbeat_loop())
            logger.info("ws_heartbeat_started", interval=settings.WS_HEARTBEAT_INTERVAL)

    async def stop_heartbeat(self) -> None:
        """Stop the heartbeat checker."""
        if self._heartbeat_task and not self._heartbeat_task.done():
            self._heartbeat_task.cancel()
            try:
                await self._heartbeat_task
            except asyncio.CancelledError:
                pass
            logger.info("ws_heartbeat_stopped")

    # ------------------------------------------------------------------
    # Connection management
    # ------------------------------------------------------------------

    async def connect(
        self,
        user_id: int,
        websocket: WebSocket,
        user_agent: Optional[str] = None,
    ) -> bool:
        """
        Register a new WebSocket connection for *user_id*.

        Returns ``True`` if the connection was accepted, ``False`` if the
        per-user connection limit was reached.
        """
        async with self._lock:
            max_conn = settings.WS_MAX_CONNECTIONS_PER_USER
            current = self._connections.get(user_id, set())

            if len(current) >= max_conn:
                # Close the oldest connection to make room
                oldest = min(current, key=lambda m: m.connected_at)
                try:
                    await oldest.websocket.close(code=4001, reason="Connection limit reached")
                except Exception:
                    pass
                current.discard(oldest)
                logger.info(
                    "ws_evicted_oldest_connection",
                    user_id=user_id,
                    max_connections=max_conn,
                )

            meta = ConnectionMeta(
                websocket=websocket,
                user_agent=user_agent,
            )
            current.add(meta)
            self._connections[user_id] = current

        logger.info(
            "ws_connected",
            user_id=user_id,
            total_connections=len(self._connections.get(user_id, set())),
        )
        return True

    async def disconnect(self, user_id: int, websocket: WebSocket) -> None:
        """Remove a specific WebSocket connection for *user_id*."""
        async with self._lock:
            conns = self._connections.get(user_id, set())
            to_remove: Optional[ConnectionMeta] = None
            for meta in conns:
                if meta.websocket is websocket:
                    to_remove = meta
                    break

            if to_remove:
                conns.discard(to_remove)
                if not conns:
                    del self._connections[user_id]

        logger.info(
            "ws_disconnected",
            user_id=user_id,
            remaining_connections=len(self._connections.get(user_id, set())),
        )

    async def disconnect_all(self, user_id: int) -> int:
        """Disconnect all connections for a user. Returns count of closed connections."""
        async with self._lock:
            conns = self._connections.pop(user_id, set())
            count = 0
            for meta in conns:
                try:
                    await meta.websocket.close(code=1000, reason="Server shutdown")
                    count += 1
                except Exception:
                    pass
        if count:
            logger.info("ws_disconnected_all", user_id=user_id, count=count)
        return count

    # ------------------------------------------------------------------
    # Message sending
    # ------------------------------------------------------------------

    async def send_to_user(self, user_id: int, message: Dict[str, Any]) -> int:
        """
        Send a JSON message to **all** active connections for *user_id*.

        Returns the number of connections the message was delivered to.
        Connections that fail to receive are silently removed.
        """
        conns = list(self._connections.get(user_id, set()))
        delivered = 0
        stale: List[ConnectionMeta] = []

        for meta in conns:
            try:
                await meta.websocket.send_json(message)
                delivered += 1
            except Exception:
                stale.append(meta)

        if stale:
            async with self._lock:
                current = self._connections.get(user_id, set())
                for meta in stale:
                    current.discard(meta)
                if not current:
                    self._connections.pop(user_id, None)
            logger.warning(
                "ws_pruned_stale_on_send",
                user_id=user_id,
                pruned=len(stale),
            )

        return delivered

    async def broadcast(self, message: Dict[str, Any]) -> int:
        """
        Broadcast a JSON message to **all** connected users.

        Returns total delivery count across all connections.
        """
        total = 0
        for user_id in list(self._connections.keys()):
            total += await self.send_to_user(user_id, message)
        return total

    # ------------------------------------------------------------------
    # Presence / status helpers
    # ------------------------------------------------------------------

    def is_online(self, user_id: int) -> bool:
        """Check whether a user has at least one active connection."""
        return user_id in self._connections and len(self._connections[user_id]) > 0

    def online_user_ids(self) -> List[int]:
        """Return list of user IDs that are currently online."""
        return [
            uid
            for uid, conns in self._connections.items()
            if conns
        ]

    def connection_count(self, user_id: int) -> int:
        """Return number of active connections for a user."""
        return len(self._connections.get(user_id, set()))

    def total_connections(self) -> int:
        """Return total number of active connections across all users."""
        return sum(len(conns) for conns in self._connections.values())

    # ------------------------------------------------------------------
    # Heartbeat
    # ------------------------------------------------------------------

    async def record_pong(self, user_id: int, websocket: WebSocket) -> None:
        """Record that a pong was received for a connection."""
        for meta in self._connections.get(user_id, set()):
            if meta.websocket is websocket:
                meta.last_pong = time.monotonic()
                break

    async def _heartbeat_loop(self) -> None:
        """Periodically send pings and prune stale connections."""
        while True:
            try:
                await asyncio.sleep(settings.WS_HEARTBEAT_INTERVAL)
                await self._send_pings()
                await self._cleanup_stale()
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                logger.error("ws_heartbeat_error", error=str(exc))

    async def _send_pings(self) -> None:
        """Send a ping message to all active connections."""
        for user_id, conns in list(self._connections.items()):
            for meta in list(conns):
                try:
                    await meta.websocket.send_json({"type": "ping"})
                except Exception:
                    pass

    async def _cleanup_stale(self) -> None:
        """Remove connections that haven't responded to pings within the threshold."""
        now = time.monotonic()
        stale: List[tuple] = []

        for user_id, conns in list(self._connections.items()):
            for meta in list(conns):
                if now - meta.last_pong > self._stale_threshold:
                    stale.append((user_id, meta))

        if not stale:
            return

        async with self._lock:
            for user_id, meta in stale:
                conns = self._connections.get(user_id, set())
                if meta in conns:
                    conns.discard(meta)
                    try:
                        await meta.websocket.close(code=4002, reason="Heartbeat timeout")
                    except Exception:
                        pass
                if not conns:
                    self._connections.pop(user_id, None)

        logger.info("ws_cleaned_stale", count=len(stale))


# ---------------------------------------------------------------------------
# Singleton instance
# ---------------------------------------------------------------------------

ws_manager = WebSocketConnectionManager()
