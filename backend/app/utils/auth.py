import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any, Dict, Optional

from fastapi import Depends, Header, HTTPException, Query, status

from app.config.database import get_database
from app.config.settings import get_settings
from app.models.user import USERS_COLLECTION

# Ephemeral fallback secret if JWT_SECRET_KEY is not set in .env
_RUNTIME_FALLBACK_SECRET = secrets.token_urlsafe(32)


def _get_jwt_secret() -> bytes:
    secret = get_settings().jwt_secret_key.strip() or _RUNTIME_FALLBACK_SECRET
    return secret.encode("utf-8")


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def create_access_token(user_id: str, email: str = "") -> str:
    """Create a signed HS256 JWT access token bound to `user_id`."""
    settings = get_settings()
    now = int(time.time())
    exp = now + max(1, settings.jwt_expire_minutes) * 60

    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": user_id,
        "email": email,
        "iat": now,
        "exp": exp,
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(_get_jwt_secret(), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Dict[str, Any]:
    """Validate HS256 JWT signature and expiration, returning the claims dict."""
    parts = token.strip().split(".")
    if len(parts) != 3:
        raise ValueError("Malformed token")

    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(_get_jwt_secret(), signing_input, hashlib.sha256).digest()
    actual_sig = _b64url_decode(sig_b64)
    if not hmac.compare_digest(expected_sig, actual_sig):
        raise ValueError("Invalid token signature")

    payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    if int(payload.get("exp", 0)) < int(time.time()):
        raise ValueError("Token expired")
    if not payload.get("sub"):
        raise ValueError("Missing subject claim")
    return payload


def _extract_bearer_token(
    authorization: Optional[str], query_token: Optional[str]
) -> Optional[str]:
    if authorization:
        scheme, _, creds = authorization.strip().partition(" ")
        if scheme.lower() == "bearer" and creds.strip():
            return creds.strip()
    if query_token and query_token.strip():
        return query_token.strip()
    return None


def get_current_user(
    authorization: Optional[str] = Header(default=None, alias="Authorization"),
    token: Optional[str] = Query(default=None),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    """Verify JWT and return the authenticated user document from MongoDB."""
    raw_token = _extract_bearer_token(authorization, token)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": "authentication_required",
                "message": "Authentication required. Please sign in.",
            },
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        claims = decode_access_token(raw_token)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": "invalid_token",
                "message": "Your session has expired or is invalid. Please sign in again.",
            },
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = str(claims["sub"])
    user = db[USERS_COLLECTION].find_one(
        {"$or": [{"farmer_id": user_id}, {"user_id": user_id}]}
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "error": "user_not_found",
                "message": "Authenticated user account no longer exists.",
            },
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_current_user_id(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> str:
    """Return the verified user ID from the authenticated MongoDB user."""
    return str(current_user.get("user_id") or current_user["farmer_id"])


def get_optional_user_id(
    authorization: Optional[str] = Header(default=None, alias="Authorization"),
) -> Optional[str]:
    """Extract verified user ID if a valid Bearer token is present; otherwise None."""
    raw_token = _extract_bearer_token(authorization, None)
    if not raw_token:
        return None
    try:
        claims = decode_access_token(raw_token)
        return str(claims["sub"])
    except Exception:
        return None
