"""Appearance & Motion panel"""
from fastapi import APIRouter, HTTPException, Depends, Header
from app.models import AppearanceConfig, ProfileUpdate, SpeedDoctrine, TryItLiveResult
from app.services.profile_service import profile_service
from app.core.security import decode_token

router = APIRouter(prefix="/appearance", tags=["Appearance & Motion"])

def get_current_owner(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization")
    token = authorization.split(" ")[1]
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload

@router.get("/{profile_id}", response_model=AppearanceConfig)
async def get_appearance(profile_id: str, owner=Depends(get_current_owner)):
    p = profile_service.get_profile(profile_id)
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p.appearance

@router.patch("/{profile_id}", response_model=AppearanceConfig)
async def update_appearance(profile_id: str, config: AppearanceConfig, owner=Depends(get_current_owner)):
    p = profile_service.update_profile(profile_id, ProfileUpdate(appearance=config))
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p.appearance

@router.get("/doctrine/speed")
async def speed_doctrine(owner=Depends(get_current_owner)):
    return {
        "doctrine": [
            {"name": SpeedDoctrine.GLIDE, "description": "Default smooth motion. Used always unless visitor signals urgency or runtime failure.", "editable": False},
            {"name": SpeedDoctrine.BRISK, "description": "Faster motion. Only on explicit visitor urgency signal.", "editable": False},
            {"name": SpeedDoctrine.URGENT, "description": "Rapid motion. Only on genuine runtime failure requiring attention.", "editable": False},
        ]
    }

@router.post("/{profile_id}/test-interruption", response_model=TryItLiveResult)
async def test_interruption(profile_id: str, owner=Depends(get_current_owner)):
    p = profile_service.get_profile(profile_id)
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")

    return TryItLiveResult(
        test_type="interruption",
        passed=p.speech.allow_interruption,
        notes=f"Interruption {'enabled' if p.speech.allow_interruption else 'disabled'} at sensitivity {p.speech.interruption_sensitivity}",
    )
