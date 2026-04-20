"""Signal state route — /api/v1/updateSignal"""
from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel
from datetime import datetime

router = APIRouter()

class SignalStateResponse(BaseModel):
    intersection_id: str
    timestamp: str
    lanes: list
    green_times: dict

@router.get("/updateSignal/{intersection_id}")
async def get_signal_state(intersection_id: str, request: Request):
    """Get current computed signal state (green times, phase) for an intersection."""
    controller = request.app.state.signal_controller
    if intersection_id not in controller.configs:
        raise HTTPException(status_code=404, detail="Intersection not found")
    state = await controller.compute_and_update(intersection_id)
    return state

@router.get("/signals")
async def list_intersections(request: Request):
    """List all registered intersections with their config."""
    controller = request.app.state.signal_controller
    return {
        "intersections": [
            {
                "id": cfg.intersection_id,
                "name": cfg.name,
                "lat": cfg.lat,
                "lng": cfg.lng,
                "lanes": cfg.lane_ids,
                "min_green": cfg.min_green,
                "max_green": cfg.max_green,
                "cycle_budget": cfg.cycle_budget,
            }
            for cfg in controller.configs.values()
        ]
    }
