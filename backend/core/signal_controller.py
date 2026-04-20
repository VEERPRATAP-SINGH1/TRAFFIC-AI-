"""
Signal Controller — Core Decision Engine
=========================================
Implements adaptive signal timing using:
  1. Rule-based heuristics (primary)
  2. Reinforcement Learning agent (advanced, opt-in)

The controller manages per-intersection state machines and
integrates with the ML density pipeline to compute green-time
allocations in real time.
"""

import asyncio
import json
import logging
import time
from dataclasses import dataclass, asdict, field
from enum import Enum
from typing import Dict, List, Optional, Tuple

import numpy as np

from utils.logger import setup_logger

logger = setup_logger("signal_controller")


# ── Signal Phase Enum ─────────────────────────────────────────────────────────
class SignalPhase(str, Enum):
    RED    = "RED"
    YELLOW = "YELLOW"
    GREEN  = "GREEN"


# ── Lane and Intersection Models ──────────────────────────────────────────────
@dataclass
class LaneState:
    lane_id: str
    direction: str           # N, S, E, W, NE, NW, SE, SW
    vehicle_count: int = 0
    density: float = 0.0     # vehicles / lane_capacity  [0.0 – 1.0]
    queue_length: float = 0.0  # metres
    avg_speed: float = 0.0   # km/h
    signal: SignalPhase = SignalPhase.RED
    green_time_remaining: float = 0.0
    emergency_detected: bool = False
    last_updated: float = field(default_factory=time.time)

    def to_dict(self):
        d = asdict(self)
        d["signal"] = self.signal.value
        return d


@dataclass
class IntersectionConfig:
    intersection_id: str
    name: str
    lat: float
    lng: float
    lane_ids: List[str]
    lane_capacity: int = 20        # vehicles per lane (default)
    min_green: float = 10.0        # seconds
    max_green: float = 90.0        # seconds
    yellow_duration: float = 3.0   # seconds
    all_red_clearance: float = 2.0 # seconds
    cycle_budget: float = 120.0    # total cycle time (seconds)


# ── Timing Formula ────────────────────────────────────────────────────────────
class AdaptiveTimingEngine:
    """
    Computes green-time per lane based on density ratios.

    Algorithm:
        1. Compute density weight for each lane: w_i = density_i^α
        2. Normalize weights: w_i_norm = w_i / Σ w_j
        3. Allocate green time: g_i = max(min_green, w_i_norm × budget)
        4. Clip to [min_green, max_green]
        5. Prioritize emergency lanes (override to max_green)
    """

    def __init__(self, alpha: float = 1.4):
        self.alpha = alpha  # exponent > 1 amplifies high-density lanes

    def compute_green_times(
        self,
        lanes: List[LaneState],
        config: IntersectionConfig,
    ) -> Dict[str, float]:
        """Return {lane_id: green_seconds} allocation."""

        # Emergency vehicle → that lane gets max green immediately
        emergency_lanes = [l for l in lanes if l.emergency_detected]
        if emergency_lanes:
            result = {l.lane_id: config.min_green for l in lanes}
            for el in emergency_lanes:
                result[el.lane_id] = config.max_green
            return result

        densities = np.array([max(l.density, 0.01) for l in lanes])

        # Weighted density (amplify differences)
        weights = densities ** self.alpha

        # Reserve yellow + all-red time from budget
        overhead_per_phase = config.yellow_duration + config.all_red_clearance
        usable_budget = config.cycle_budget - (overhead_per_phase * len(lanes))
        usable_budget = max(usable_budget, config.min_green * len(lanes))

        # Proportional allocation
        weight_sum = weights.sum()
        if weight_sum == 0:
            norm_weights = np.ones(len(lanes)) / len(lanes)
        else:
            norm_weights = weights / weight_sum

        green_times = norm_weights * usable_budget

        # Clip to [min, max]
        green_times = np.clip(green_times, config.min_green, config.max_green)

        return {lane.lane_id: float(gt) for lane, gt in zip(lanes, green_times)}


# ── Phase Sequencer ───────────────────────────────────────────────────────────
class PhaseSequencer:
    """
    Manages the RED→GREEN→YELLOW→RED cycle for an intersection.
    Supports:
    - Sequential phases (one lane green at a time)
    - Protected turn phases
    - Manual override injection
    """

    def __init__(self, config: IntersectionConfig):
        self.config = config
        self.phase_index = 0          # which lane is currently active
        self.phase_start_time = time.time()
        self.current_green_duration = config.min_green
        self.phase = SignalPhase.GREEN
        self.override: Optional[Tuple[str, float]] = None  # (lane_id, duration)

    def apply_override(self, lane_id: str, duration: float):
        """Inject a manual override for next cycle."""
        self.override = (lane_id, duration)
        logger.info(f"Override queued: lane={lane_id}, duration={duration}s")

    def tick(
        self,
        lanes: List[LaneState],
        green_times: Dict[str, float],
    ) -> List[LaneState]:
        """Advance the phase sequencer and return updated lane states."""
        now = time.time()
        elapsed = now - self.phase_start_time
        lane_ids = self.config.lane_ids
        active_lane_id = lane_ids[self.phase_index % len(lane_ids)]

        # Determine current phase duration
        if self.override and self.override[0] == active_lane_id:
            phase_duration = self.override[1]
        else:
            phase_duration = green_times.get(active_lane_id, self.config.min_green)

        # Phase transition logic
        if self.phase == SignalPhase.GREEN and elapsed >= phase_duration:
            self.phase = SignalPhase.YELLOW
            self.phase_start_time = now
        elif self.phase == SignalPhase.YELLOW and elapsed >= self.config.yellow_duration:
            self.phase = SignalPhase.RED
            self.phase_start_time = now
            self.phase_index = (self.phase_index + 1) % len(lane_ids)
            active_lane_id = lane_ids[self.phase_index]
            if self.override and self.override[0] == active_lane_id:
                self.override = None  # consume override
            asyncio.create_task(self._all_red_pause())
        elif self.phase == SignalPhase.RED:
            # After all-red clearance, switch to GREEN
            if elapsed >= self.config.all_red_clearance:
                self.phase = SignalPhase.GREEN
                self.phase_start_time = now
                active_lane_id = lane_ids[self.phase_index % len(lane_ids)]

        # Assign signal states to all lanes
        for lane in lanes:
            if lane.lane_id == active_lane_id:
                lane.signal = self.phase
                remaining = phase_duration - elapsed if self.phase == SignalPhase.GREEN else 0
                lane.green_time_remaining = max(0.0, remaining)
            else:
                lane.signal = SignalPhase.RED
                lane.green_time_remaining = 0.0

        return lanes

    async def _all_red_pause(self):
        """Brief all-red clearance interval before next green."""
        await asyncio.sleep(self.config.all_red_clearance)


# ── Main Signal Controller ────────────────────────────────────────────────────
class SignalController:
    """
    Orchestrates multiple intersections.
    Integrates density data from the ML pipeline, computes timing,
    and maintains the phase state machine for each intersection.
    """

    CHANDIGARH_INTERSECTIONS = [
        IntersectionConfig(
            intersection_id="CHD-001",
            name="Madhya Marg × Sector 17",
            lat=30.7414, lng=76.7682,
            lane_ids=["N", "S", "E", "W"],
            lane_capacity=22,
            min_green=12, max_green=80, cycle_budget=120,
        ),
        IntersectionConfig(
            intersection_id="CHD-002",
            name="Jan Marg × Sector 22",
            lat=30.7333, lng=76.7794,
            lane_ids=["N", "S", "E", "W"],
            lane_capacity=18,
            min_green=10, max_green=75, cycle_budget=110,
        ),
        IntersectionConfig(
            intersection_id="CHD-003",
            name="Udyog Path × Sector 34",
            lat=30.7221, lng=76.7685,
            lane_ids=["N", "S", "E", "W"],
            lane_capacity=20,
            min_green=10, max_green=90, cycle_budget=120,
        ),
        IntersectionConfig(
            intersection_id="CHD-004",
            name="Himalaya Marg × Sector 43",
            lat=30.7071, lng=76.7843,
            lane_ids=["N", "S", "E", "W"],
            lane_capacity=25,
            min_green=15, max_green=90, cycle_budget=130,
        ),
    ]

    def __init__(self):
        self.configs: Dict[str, IntersectionConfig] = {}
        self.lanes: Dict[str, Dict[str, LaneState]] = {}  # {int_id: {lane_id: LaneState}}
        self.sequencers: Dict[str, PhaseSequencer] = {}
        self.timing_engine = AdaptiveTimingEngine()
        self.simulation_mode = True  # starts in simulation mode
        self._init_intersections()

    def _init_intersections(self):
        for cfg in self.CHANDIGARH_INTERSECTIONS:
            self.configs[cfg.intersection_id] = cfg
            self.lanes[cfg.intersection_id] = {
                lid: LaneState(lane_id=lid, direction=lid)
                for lid in cfg.lane_ids
            }
            self.sequencers[cfg.intersection_id] = PhaseSequencer(cfg)
        logger.info(f"Initialized {len(self.configs)} intersections")

    def get_active_intersections(self) -> List[str]:
        return list(self.configs.keys())

    def update_density(self, intersection_id: str, density_data: Dict):
        """Called by ML pipeline to push fresh density readings."""
        if intersection_id not in self.lanes:
            return
        for lane_id, metrics in density_data.items():
            if lane_id in self.lanes[intersection_id]:
                lane = self.lanes[intersection_id][lane_id]
                lane.vehicle_count = metrics.get("count", 0)
                lane.density = min(metrics.get("density", 0.0), 1.0)
                lane.queue_length = metrics.get("queue_length", 0.0)
                lane.avg_speed = metrics.get("avg_speed", 0.0)
                lane.emergency_detected = metrics.get("emergency", False)
                lane.last_updated = time.time()

    async def compute_and_update(self, intersection_id: str) -> Optional[Dict]:
        """Main per-cycle computation — called by control loop."""
        if intersection_id not in self.configs:
            return None

        config = self.configs[intersection_id]
        lanes = list(self.lanes[intersection_id].values())

        if self.simulation_mode:
            self._inject_simulation_data(intersection_id)

        green_times = self.timing_engine.compute_green_times(lanes, config)
        updated_lanes = self.sequencers[intersection_id].tick(lanes, green_times)

        return {
            "intersection_id": intersection_id,
            "intersection_name": config.name,
            "simulation_mode": self.simulation_mode,
            "lanes": [l.to_dict() for l in updated_lanes],
            "green_times": green_times,
            "cycle_budget": config.cycle_budget,
        }

    async def apply_manual_override(
        self, intersection_id: str, lane_id: str, duration: float
    ):
        """Apply operator-issued manual override."""
        if intersection_id in self.sequencers:
            cfg = self.configs[intersection_id]
            duration = max(cfg.min_green, min(duration, cfg.max_green))
            self.sequencers[intersection_id].apply_override(lane_id, duration)
            logger.info(f"Manual override applied: {intersection_id} lane={lane_id} duration={duration}s")

    def _inject_simulation_data(self, intersection_id: str):
        """Generate realistic simulated traffic density for demo/testing."""
        import random, math
        hour = time.localtime().tm_hour
        # Peak hours: 8-10 AM and 5-8 PM
        peak_factor = 1.0
        if 8 <= hour <= 10 or 17 <= hour <= 20:
            peak_factor = 1.6
        elif 12 <= hour <= 14:
            peak_factor = 1.2

        directions = ["N", "S", "E", "W"]
        t = time.time()
        for i, lane_id in enumerate(self.configs[intersection_id].lane_ids):
            # Sinusoidal variation per lane for realism
            base = 0.3 + 0.2 * math.sin(t / 30 + i * 1.5)
            noise = random.uniform(-0.08, 0.08)
            density = max(0.0, min(1.0, base * peak_factor + noise))
            count = int(density * self.configs[intersection_id].lane_capacity)
            if lane_id in self.lanes[intersection_id]:
                self.lanes[intersection_id][lane_id].density = density
                self.lanes[intersection_id][lane_id].vehicle_count = count
                self.lanes[intersection_id][lane_id].queue_length = count * 5.5  # ~5.5m/vehicle
                self.lanes[intersection_id][lane_id].avg_speed = max(0, 40 * (1 - density) + random.uniform(-5, 5))
