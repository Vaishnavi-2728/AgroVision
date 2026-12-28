import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.config.database import get_database
from app.models.preferences import PREFERENCES_COLLECTION, build_preferences_document
from app.models.user import USERS_COLLECTION, build_user_document
from app.schemas.user_schema import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    UserProfileResponse,
)
from app.utils.auth import create_access_token, get_current_user
from app.utils.file_handler import hash_password, verify_password
from app.utils.metrics import refresh_registered_users_metric

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _format_user(doc: dict) -> UserProfileResponse:
    return UserProfileResponse(
        farmer_id=str(doc.get("user_id") or doc["farmer_id"]),
        full_name=doc.get("full_name", "Farmer"),
        phone_number=doc.get("phone_number", ""),
        email=doc.get("email"),
        farm_location=doc.get("farm_location", ""),
        farm_size=doc.get("farm_size", ""),
        created_at=doc.get("created_at"),
    )


@router.post("/register", response_model=AuthResponse, status_code=201)
def register_user(
    payload: RegisterRequest,
    db: Any = Depends(get_database),
):
    """Create a brand-new isolated farmer account with its own unique user_id."""
    normalized_email = str(payload.email).strip().lower()
    existing = db[USERS_COLLECTION].find_one({"email": normalized_email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "error": "email_already_registered",
                "message": "An account with this email address already exists. Please sign in.",
            },
        )

    user_id = f"usr-{uuid.uuid4().hex[:12]}"
    user_doc = build_user_document(
        farmer_id=user_id,
        full_name=payload.full_name,
        phone_number=payload.phone_number,
        email=normalized_email,
        farm_location=payload.farm_location,
        farm_size=payload.farm_size,
        password_hash=hash_password(payload.password),
    )
    prefs_doc = build_preferences_document(farmer_id=user_id)

    db[USERS_COLLECTION].insert_one(user_doc)
    db[PREFERENCES_COLLECTION].insert_one(prefs_doc)
    refresh_registered_users_metric(db)

    token = create_access_token(user_id=user_id, email=normalized_email)
    return AuthResponse(
        access_token=token,
        user=_format_user(user_doc),
    )


@router.post("/login", response_model=AuthResponse)
def login_user(
    payload: LoginRequest,
    db: Any = Depends(get_database),
):
    """Authenticate a user by email or phone number and issue a signed JWT."""
    identifier = (payload.identifier or payload.email or "").strip()
    if not identifier:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "missing_credentials",
                "message": "Please enter your email address or phone number.",
            },
        )

    user_doc = db[USERS_COLLECTION].find_one(
        {
            "$or": [
                {"email": identifier.lower()},
                {"phone_number": identifier},
            ]
        }
    )
    if not user_doc or not user_doc.get("password_hash") or not verify_password(
        payload.password, user_doc["password_hash"]
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": "invalid_credentials",
                "message": "Invalid email/phone or password.",
            },
        )

    user_id = str(user_doc.get("user_id") or user_doc["farmer_id"])
    token = create_access_token(user_id=user_id, email=str(user_doc.get("email") or ""))
    return AuthResponse(
        access_token=token,
        user=_format_user(user_doc),
    )


@router.get("/me", response_model=UserProfileResponse)
def get_me(current_user: dict = Depends(get_current_user)):
    """Return the authenticated user's profile."""
    return _format_user(current_user)
