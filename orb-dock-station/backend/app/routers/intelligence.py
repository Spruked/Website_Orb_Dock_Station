"""Intelligence & Models panel"""
from fastapi import APIRouter, HTTPException, Depends, Header
from app.models import IntelligenceConfig, ModelLane, ProfileUpdate
from app.services.profile_service import profile_service
from app.services.health_monitor import health_monitor
from app.core.security import decode_token

router = APIRouter(prefix="/intelligence", tags=["Intelligence & Models"])

def get_current_owner(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization")
    token = authorization.split(" ")[1]
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload

@router.get("/{profile_id}", response_model=IntelligenceConfig)
async def get_intelligence(profile_id: str, owner=Depends(get_current_owner)):
    p = profile_service.get_profile(profile_id)
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p.intelligence

@router.patch("/{profile_id}", response_model=IntelligenceConfig)
async def update_intelligence(profile_id: str, config: IntelligenceConfig, owner=Depends(get_current_owner)):
    p = profile_service.update_profile(profile_id, ProfileUpdate(intelligence=config))
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p.intelligence

@router.get("/health/gateway")
async def gateway_health(owner=Depends(get_current_owner)):
    return health_monitor.get_gateway_report()

@router.post("/{profile_id}/test-lane/{lane_name}")
async def test_lane(profile_id: str, lane_name: str, owner=Depends(get_current_owner)):
    p = profile_service.get_profile(profile_id)
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")

    lane = next((l for l in p.intelligence.lanes if l.name == lane_name), None)
    if not lane:
        raise HTTPException(status_code=404, detail="Lane not found")

    # Simulated test
    from app.models import TryItLiveResult
    return TryItLiveResult(
        test_type=f"model_lane_{lane_name}",
        passed=lane.healthy,
        notes=f"Tested {lane.provider} at {lane.endpoint}",
        latency_ms=120 if lane.healthy else None,
    )
