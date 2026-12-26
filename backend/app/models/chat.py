from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


CHAT_HISTORY_COLLECTION = "chat_history"


def build_chat_document(
    conversation_id: str,
    farmer_id: str,
    user_message: str,
    ai_response: str,
    language: str = "en",
    title: Optional[str] = None,
    references: Optional[List[str]] = None,
    grounded: bool = False,
    image_path: Optional[str] = None,
    model_used: Optional[str] = None,
    timestamp: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Construct a MongoDB document for the `chat_history` collection."""
    return {
        "conversation_id": conversation_id,
        "farmer_id": farmer_id,
        "user_id": farmer_id,
        "title": (title or user_message[:40]).strip(),
        "user_message": user_message.strip(),
        "ai_response": ai_response.strip(),
        "language": language,
        "references": references or [],
        "grounded": grounded,
        "image_path": image_path,
        "model_used": model_used,
        "timestamp": timestamp or datetime.now(timezone.utc),
    }
