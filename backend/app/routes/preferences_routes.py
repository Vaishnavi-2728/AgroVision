from typing import Any, Optional

from fastapi import APIRouter, Depends, Header

from app.config.database import get_database
from app.config.settings import resolve_farmer_id
from app.schemas.preferences_schema import (
    FrontendUserPreferencesPayload,
    FrontendUserPreferencesResponse,
    PreferencesResponse,
    PreferencesUpdateRequest,
)
from app.schemas.user_schema import (
    ChangePasswordRequest,
    UserProfileResponse,
    UserProfileUpdate,
)
from app.services.preferences_service import (
    change_user_password,
    get_farmer_profile,
    get_frontend_user_preferences,
    get_preferences,
    update_farmer_profile,
    update_frontend_user_preferences,
    update_preferences,
)

router = APIRouter(tags=["Preferences & Profile"])


# ---------- REST endpoints from backend specification ----------
@router.get("/api/preferences/profile", response_model=UserProfileResponse)
def read_farmer_profile(
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    return get_farmer_profile(db=db, farmer_id=resolve_farmer_id(x_farmer_id))


@router.put("/api/preferences/profile", response_model=UserProfileResponse)
def write_farmer_profile(
    payload: UserProfileUpdate,
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    return update_farmer_profile(
        db=db,
        farmer_id=resolve_farmer_id(x_farmer_id),
        payload=payload,
    )


@router.get("/api/preferences", response_model=PreferencesResponse)
def read_preferences(
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    return get_preferences(db=db, farmer_id=resolve_farmer_id(x_farmer_id))


@router.put("/api/preferences", response_model=PreferencesResponse)
def write_preferences(
    payload: PreferencesUpdateRequest,
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    return update_preferences(
        db=db,
        farmer_id=resolve_farmer_id(x_farmer_id),
        payload=payload,
    )


# ---------- Combined endpoints matching existing React frontend ----------
@router.get("/api/user/preferences", response_model=FrontendUserPreferencesResponse)
def read_user_preferences(
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    return get_frontend_user_preferences(db=db, farmer_id=resolve_farmer_id(x_farmer_id))


@router.put("/api/user/preferences", response_model=FrontendUserPreferencesResponse)
def write_user_preferences(
    payload: FrontendUserPreferencesPayload,
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    return update_frontend_user_preferences(
        db=db,
        farmer_id=resolve_farmer_id(x_farmer_id),
        payload=payload,
    )


@router.post("/api/user/change-password")
def update_password(
    payload: ChangePasswordRequest,
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    return change_user_password(
        db=db,
        farmer_id=resolve_farmer_id(x_farmer_id),
        current_password=payload.current_password,
        new_password=payload.new_password,
    )


@router.post("/api/auth/logout")
def logout():
    """Stateless logout acknowledgement matching frontend Settings flow."""
    return {"success": True, "message": "Logged out successfully."}
