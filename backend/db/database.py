"""
Database Layer — SQLAlchemy async + PostgreSQL
===============================================
Stores traffic logs, signal timing history, and density snapshots
for analytics, auditing, and ML training data collection.
"""

import os
from datetime import datetime
from typing import AsyncGenerator

from sqlalchemy import (
    Column, String, Float, Integer, Boolean, DateTime, JSON, Index, Text
)
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase

# ── Config ────────────────────────────────────────────────────────────────────
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+asyncpg://traffic:traffic@localhost:5432/traffic_signals"
)

engine = create_async_engine(DATABASE_URL, echo=False, pool_size=10, max_overflow=20)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


# ── Models ────────────────────────────────────────────────────────────────────
class TrafficLog(Base):
    """Per-frame vehicle detection snapshot."""
    __tablename__ = "traffic_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    intersection_id = Column(String(20), nullable=False, index=True)
    lane_id = Column(String(5), nullable=False)
    vehicle_count = Column(Integer, default=0)
    density = Column(Float, default=0.0)
    queue_length = Column(Float, default=0.0)
    avg_speed = Column(Float, default=0.0)
    emergency_detected = Column(Boolean, default=False)
    recorded_at = Column(DateTime, default=datetime.utcnow, index=True)
    raw_detections = Column(JSON, nullable=True)  # full YOLO output

    __table_args__ = (
        Index("idx_traffic_logs_intersection_time", "intersection_id", "recorded_at"),
    )


class SignalTimingLog(Base):
    """Records every signal phase transition and timing allocation."""
    __tablename__ = "signal_timing_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    intersection_id = Column(String(20), nullable=False, index=True)
    lane_id = Column(String(5), nullable=False)
    phase = Column(String(10), nullable=False)  # RED | YELLOW | GREEN
    duration_seconds = Column(Float, nullable=False)
    is_override = Column(Boolean, default=False)
    override_reason = Column(Text, nullable=True)
    green_time_allocated = Column(Float, nullable=True)
    started_at = Column(DateTime, default=datetime.utcnow, index=True)
    density_at_decision = Column(Float, nullable=True)


class SystemEvent(Base):
    """Audit log for system events: overrides, errors, config changes."""
    __tablename__ = "system_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    event_type = Column(String(50), nullable=False)  # override | error | config | startup
    intersection_id = Column(String(20), nullable=True, index=True)
    description = Column(Text)
    payload = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


# ── DB Lifecycle ──────────────────────────────────────────────────────────────
async def init_db():
    """Create all tables on startup (idempotent)."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency: yields an async DB session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
