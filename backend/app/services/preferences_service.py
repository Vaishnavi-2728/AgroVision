from typing import Any, Dict

from fastapi import HTTPException, status

from app.models.preferences import PREFERENCES_COLLECTION, build_preferences_document
from app.models.user import USERS_COLLECTION, build_user_document
from app.schemas.preferences_schema import (
    FrontendUserPreferencesPayload,
    PreferencesUpdateRequest,
)
from app.schemas.user_schema import UserProfileUpdate
from app.utils.file_handler import hash_password, verify_password


def _ensure_default_user(db: Any, farmer_id: str) -> Dict[str, Any]:
    existing = db[USERS_COLLECTION].find_one({"farmer_id": farmer_id})
    if existing:
        return existing
    doc = build_user_document(
        farmer_id=farmer_id,
        full_name="Farmer",
        phone_number="",
        email=None,
        farm_location="",
        farm_size="",
    )
    db[USERS_COLLECTION].insert_one(doc)
    return doc


def _ensure_default_preferences(db: Any, farmer_id: str) -> Dict[str, Any]:
    existing = db[PREFERENCES_COLLECTION].find_one({"farmer_id": farmer_id})
    if existing:
        return existing
    doc = build_preferences_document(farmer_id=farmer_id)
    db[PREFERENCES_COLLECTION].insert_one(doc)
    return doc


def get_farmer_profile(db: Any, farmer_id: str) -> Dict[str, Any]:
    doc = _ensure_default_user(db, farmer_id)
    return {
        "farmer_id": doc["farmer_id"],
        "full_name": doc.get("full_name", "Farmer"),
        "phone_number": doc.get("phone_number", ""),
        "email": doc.get("email"),
        "farm_location": doc.get("farm_location", ""),
        "farm_size": doc.get("farm_size", ""),
        "created_at": doc.get("created_at"),
    }


def update_farmer_profile(
    db: Any, farmer_id: str, payload: UserProfileUpdate
) -> Dict[str, Any]:
    _ensure_default_user(db, farmer_id)
    db[USERS_COLLECTION].update_one(
        {"farmer_id": farmer_id},
        {
            "$set": {
                "full_name": payload.full_name,
                "phone_number": payload.phone_number,
                "email": str(payload.email).lower(),
                "farm_location": payload.farm_location,
                "farm_size": payload.farm_size,
            }
        },
    )
    return get_farmer_profile(db, farmer_id)


def get_preferences(db: Any, farmer_id: str) -> Dict[str, Any]:
    doc = _ensure_default_preferences(db, farmer_id)
    return {
        "farmer_id": doc["farmer_id"],
        "preferred_language": doc.get("preferred_language", "en"),
        "voice_speed": str(doc.get("voice_speed", "1")),
        "weather_notifications": bool(doc.get("weather_notifications", True)),
        "disease_notifications": bool(doc.get("disease_notifications", True)),
        "weekly_summary_notifications": bool(doc.get("weekly_summary_notifications", False)),
    }


def update_preferences(
    db: Any, farmer_id: str, payload: PreferencesUpdateRequest
) -> Dict[str, Any]:
    _ensure_default_preferences(db, farmer_id)
    db[PREFERENCES_COLLECTION].update_one(
        {"farmer_id": farmer_id},
        {
            "$set": {
                "preferred_language": payload.preferred_language,
                "voice_speed": str(payload.voice_speed),
                "weather_notifications": payload.weather_notifications,
                "disease_notifications": payload.disease_notifications,
                "weekly_summary_notifications": payload.weekly_summary_notifications,
            }
        },
    )
    return get_preferences(db, farmer_id)


def get_frontend_user_preferences(db: Any, farmer_id: str) -> Dict[str, Any]:
    """Combined profile + preferences shape matching frontend Settings & AppContext."""
    profile = get_farmer_profile(db, farmer_id)
    prefs = get_preferences(db, farmer_id)
    return {
        "farmer_id": farmer_id,
        "name": profile["full_name"],
        "phone": profile["phone_number"],
        "email": profile["email"] or "",
        "location": profile["farm_location"],
        "farmSize": profile["farm_size"],
        "language": prefs["preferred_language"],
        "voiceRate": prefs["voice_speed"],
        "notifications": {
            "weatherAlerts": prefs["weather_notifications"],
            "diseaseAlerts": prefs["disease_notifications"],
            "weeklyReports": prefs["weekly_summary_notifications"],
        },
    }


def update_frontend_user_preferences(
    db: Any, farmer_id: str, payload: FrontendUserPreferencesPayload
) -> Dict[str, Any]:
    _ensure_default_user(db, farmer_id)
    _ensure_default_preferences(db, farmer_id)

    user_updates: Dict[str, Any] = {}
    if payload.name is not None:
        user_updates["full_name"] = payload.name.strip()
    if payload.phone is not None:
        user_updates["phone_number"] = payload.phone.strip()
    if payload.email is not None:
        user_updates["email"] = str(payload.email).lower()
    if payload.location is not None:
        user_updates["farm_location"] = payload.location.strip()
    if payload.farmSize is not None:
        user_updates["farm_size"] = payload.farmSize.strip()

    if user_updates:
        db[USERS_COLLECTION].update_one({"farmer_id": farmer_id}, {"$set": user_updates})

    db[PREFERENCES_COLLECTION].update_one(
        {"farmer_id": farmer_id},
        {
            "$set": {
                "preferred_language": payload.language,
                "voice_speed": str(payload.voiceRate),
                "weather_notifications": payload.notifications.weatherAlerts,
                "disease_notifications": payload.notifications.diseaseAlerts,
                "weekly_summary_notifications": payload.notifications.weeklyReports,
            }
        },
    )
    return get_frontend_user_preferences(db, farmer_id)


def change_user_password(
    db: Any, farmer_id: str, current_password: str, new_password: str
) -> Dict[str, str]:
    user = _ensure_default_user(db, farmer_id)
    stored_hash = user.get("password_hash")
    if stored_hash and not verify_password(current_password, stored_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "invalid_password",
                "message": "Current password is incorrect.",
            },
        )
    db[USERS_COLLECTION].update_one(
        {"farmer_id": farmer_id},
        {"$set": {"password_hash": hash_password(new_password)}},
    )
    return {"message": "Password updated successfully."}
