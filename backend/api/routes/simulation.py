"""Simulation Mode Control — /api/v1/simulation"""
from fastapi import APIRouter, Request
from pydantic import BaseModel

router = APIRouter()

class SimulationConfig(BaseModel):
    enabled: bool
    scenario: str = "normal"  # normal | peak_morning | peak_evening | incident | green_wave

@router.post("/simulation/control")
async def control_simulation(cfg: SimulationConfig, request: Request):
    """Enable/disable simulation mode and set traffic scenario."""
    controller = request.app.state.signal_controller
    controller.simulation_mode = cfg.enabled
    return {"status": "ok", "simulation_mode": cfg.enabled, "scenario": cfg.scenario}

@router.get("/simulation/status")
async def simulation_status(request: Request):
    controller = request.app.state.signal_controller
    return {"simulation_mode": controller.simulation_mode}
