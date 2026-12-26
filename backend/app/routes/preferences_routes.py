from typing import Any

from fastapi import APIRouter, Depends

from app.config.database import get_database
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
from app.utils.auth import get_current_user_id

router = APIRouter(tags=["Preferences & Profile"])


# ---------- REST endpoints from backend specification ----------
@router.get("/api/preferences/profile", response_model=UserProfileResponse)
def read_farmer_profile(
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    return get_farmer_profile(db=db, farmer_id=current_user_id)


@router.put("/api/preferences/profile", response_model=UserProfileResponse)
def write_farmer_profile(
    payload: UserProfileUpdate,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    return update_farmer_profile(
        db=db,
        farmer_id=current_user_id,
        payload=payload,
    )


@router.get("/api/preferences", response_model=PreferencesResponse)
def read_preferences(
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    return get_preferences(db=db, farmer_id=current_user_id)


@router.put("/api/preferences", response_model=PreferencesResponse)
def write_preferences(
    payload: PreferencesUpdateRequest,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    return update_preferences(
        db=db,
        farmer_id=current_user_id,
        payload=payload,
    )


# ---------- Combined endpoints matching existing React frontend ----------
@router.get("/api/user/preferences", response_model=FrontendUserPreferencesResponse)
def read_user_preferences(
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    return get_frontend_user_preferences(db=db, farmer_id=current_user_id)


@router.put("/api/user/preferences", response_model=FrontendUserPreferencesResponse)
def write_user_preferences(
    payload: FrontendUserPreferencesPayload,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    return update_frontend_user_preferences(
        db=db,
        farmer_id=current_user_id,
        payload=payload,
    )


@router.post("/api/user/change-password")
def update_password(
    payload: ChangePasswordRequest,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    return change_user_password(
        db=db,
        farmer_id=current_user_id,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )


@router.post("/api/auth/logout")
def logout():
    """Stateless logout acknowledgement matching frontend Settings flow."""
    return {"success": True, "message": "Logged out successfully."}
