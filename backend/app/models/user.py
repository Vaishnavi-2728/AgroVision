from datetime import datetime, timezone
from typing import Any, Dict, Optional


USERS_COLLECTION = "users"


def build_user_document(
    farmer_id: str,
    full_name: str,
    phone_number: str = "",
    email: Optional[str] = None,
    farm_location: str = "",
    farm_size: str = "",
    password_hash: Optional[str] = None,
    created_at: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Construct a MongoDB document for the `users` collection."""
    doc: Dict[str, Any] = {
        "farmer_id": farmer_id,
        "user_id": farmer_id,
        "full_name": full_name.strip(),
        "phone_number": phone_number.strip(),
        "farm_location": farm_location.strip(),
        "farm_size": farm_size.strip(),
        "created_at": created_at or datetime.now(timezone.utc),
    }
    if email and email.strip():
        doc["email"] = email.strip().lower()
    if password_hash:
        doc["password_hash"] = password_hash
    return doc
