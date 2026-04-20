"""
Adaptive Traffic Signal Optimization System - Backend Server
============================================================
FastAPI server providing REST + WebSocket APIs for real-time
traffic signal control and monitoring.
"""

import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Optional

import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from api.routes import density, signals, analytics, override, simulation
from api.websocket_manager import ConnectionManager
from core.signal_controller import SignalController
from core.traffic_monitor import TrafficMonitor
from db.database import init_db, get_db
from utils.logger import setup_logger

# ── Logging ─────────────────────────────────────────────────────────────────
logger = setup_logger("main", level=logging.INFO)

# ── Global State ─────────────────────────────────────────────────────────────
ws_manager = ConnectionManager()
signal_controller = SignalController()
traffic_monitor = TrafficMonitor()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: startup and shutdown hooks."""
    logger.info("🚦 Adaptive Traffic Signal System starting up...")
    await init_db()
    # Start background signal control loop
    task = asyncio.create_task(signal_control_loop())
    app.state.control_task = task
    logger.info("✅ System ready — Signal control loop active")
    yield
    # Shutdown
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
    logger.info("🛑 System shut down cleanly")


# ── FastAPI App ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="Adaptive Traffic Signal Optimization API",
    description="""
    AI-powered traffic signal management system using computer vision
    and reinforcement learning for smart city infrastructure.
    Developed for Chandigarh Smart City Initiative.
    """,
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

# ── Middleware ────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# ── Attach shared state to app ────────────────────────────────────────────────
app.state.ws_manager = ws_manager
app.state.signal_controller = signal_controller
app.state.traffic_monitor = traffic_monitor

# ── Register Routers ─────────────────────────────────────────────────────────
app.include_router(density.router,    prefix="/api/v1", tags=["Density"])
app.include_router(signals.router,    prefix="/api/v1", tags=["Signals"])
app.include_router(analytics.router,  prefix="/api/v1", tags=["Analytics"])
app.include_router(override.router,   prefix="/api/v1", tags=["Override"])
app.include_router(simulation.router, prefix="/api/v1", tags=["Simulation"])


# ── WebSocket Endpoint ────────────────────────────────────────────────────────
@app.websocket("/ws/traffic/{intersection_id}")
async def traffic_websocket(websocket: WebSocket, intersection_id: str):
    """
    Real-time traffic data stream per intersection.
    Pushes signal states, density updates, and alerts every 500ms.
    """
    await ws_manager.connect(websocket, intersection_id)
    logger.info(f"WebSocket client connected to intersection: {intersection_id}")
    try:
        while True:
            # Client can send manual override commands via WebSocket
            data = await websocket.receive_text()
            message = json.loads(data)
            if message.get("type") == "override":
                await signal_controller.apply_manual_override(
                    intersection_id=intersection_id,
                    lane_id=message["lane_id"],
                    duration=message["duration"],
                )
                await ws_manager.broadcast_to_intersection(
                    intersection_id,
                    {"type": "override_confirmed", "payload": message},
                )
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, intersection_id)
        logger.info(f"WebSocket client disconnected from: {intersection_id}")


# ── Background Signal Control Loop ───────────────────────────────────────────
async def signal_control_loop():
    """
    Core real-time loop: reads density, computes timings, pushes updates.
    Runs at 500ms intervals for near-real-time responsiveness.
    """
    while True:
        try:
            intersections = signal_controller.get_active_intersections()
            for intersection_id in intersections:
                state = await signal_controller.compute_and_update(intersection_id)
                if state:
                    await ws_manager.broadcast_to_intersection(
                        intersection_id,
                        {
                            "type": "state_update",
                            "timestamp": datetime.utcnow().isoformat(),
                            "payload": state,
                        },
                    )
        except Exception as e:
            logger.error(f"Signal control loop error: {e}", exc_info=True)
        await asyncio.sleep(0.5)


# ── Health Check ──────────────────────────────────────────────────────────────
@app.get("/health", tags=["System"])
async def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "active_intersections": len(signal_controller.get_active_intersections()),
        "connected_clients": ws_manager.get_connection_count(),
        "version": "1.0.0",
    }


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", 8000)),
        reload=os.getenv("ENV", "production") == "development",
        workers=int(os.getenv("WORKERS", 1)),
        log_level="info",
    )
