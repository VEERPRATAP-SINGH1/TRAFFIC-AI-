"""
/api/v1/getDensity — Vehicle Density Endpoints
===============================================
Returns real-time and historical lane density data.
"""

from datetime import datetime, timedelta
from typing import Dict, List, Optional

from fastapi import APIRouter, HTTPException, Request, Query
from pydantic import BaseModel

router = APIRouter()


class DensityResponse(BaseModel):
    intersection_id: str
    timestamp: str
    lanes: List[Dict]


class DensityUpdateRequest(BaseModel):
    intersection_id: str
    lane_data: Dict[str, Dict]  # {lane_id: {count, density, queue_length, avg_speed}}


@router.get("/getDensity/{intersection_id}", response_model=DensityResponse)
async def get_density(intersection_id: str, request: Request):
    """
    Get current vehicle density for all lanes at an intersection.
    Returns per-lane metrics: count, density [0-1], queue_length, avg_speed.
    """
    controller = request.app.state.signal_controller
    if intersection_id not in controller.configs:
        raise HTTPException(status_code=404, detail=f"Intersection {intersection_id} not found")

    lanes = list(controller.lanes[intersection_id].values())
    return DensityResponse(
        intersection_id=intersection_id,
        timestamp=datetime.utcnow().isoformat(),
        lanes=[l.to_dict() for l in lanes],
    )


@router.post("/updateDensity")
async def update_density(payload: DensityUpdateRequest, request: Request):
    """
    Push fresh density readings from the ML/CV pipeline.
    Called by the Python ML service after each frame analysis.
    """
    controller = request.app.state.signal_controller
    controller.update_density(payload.intersection_id, payload.lane_data)
    return {"status": "ok", "updated": list(payload.lane_data.keys())}


@router.get("/getDensity")
async def get_all_density(request: Request):
    """Get density snapshot across all active intersections."""
    controller = request.app.state.signal_controller
    result = {}
    for iid in controller.get_active_intersections():
        lanes = list(controller.lanes[iid].values())
        result[iid] = {
            "name": controller.configs[iid].name,
            "lanes": [l.to_dict() for l in lanes],
        }
    return {"timestamp": datetime.utcnow().isoformat(), "intersections": result}
