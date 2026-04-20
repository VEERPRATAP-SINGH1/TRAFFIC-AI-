"""Manual Override Route — /api/v1/manualOverride"""
from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()

class OverrideRequest(BaseModel):
    intersection_id: str
    lane_id: str
    duration: float = Field(..., ge=5, le=180, description="Override green duration in seconds")
    reason: str = "Manual operator override"

@router.post("/manualOverride")
async def manual_override(payload: OverrideRequest, request: Request):
    """
    Issue a manual green-time override for a specific lane.
    Used by operators to handle incidents, VIP convoys, or emergencies.
    """
    controller = request.app.state.signal_controller
    if payload.intersection_id not in controller.configs:
        raise HTTPException(status_code=404, detail="Intersection not found")
    cfg = controller.configs[payload.intersection_id]
    if payload.lane_id not in cfg.lane_ids:
        raise HTTPException(status_code=400, detail=f"Lane {payload.lane_id} not found")
    await controller.apply_manual_override(
        payload.intersection_id, payload.lane_id, payload.duration
    )
    return {
        "status": "override_applied",
        "intersection_id": payload.intersection_id,
        "lane_id": payload.lane_id,
        "duration": payload.duration,
        "reason": payload.reason,
    }
