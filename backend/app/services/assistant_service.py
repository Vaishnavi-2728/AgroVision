import uuid
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, UploadFile, status
from pymongo import ASCENDING

from app.ai.llm_service import LLMServiceUnavailableError, generate_rag_response
from app.ai.vector_store import vector_store
from app.config.settings import get_settings
from app.models.chat import CHAT_HISTORY_COLLECTION, build_chat_document
from app.models.user import USERS_COLLECTION
from app.schemas.chat_schema import ChatRequest
from app.utils.file_handler import validate_and_save_image


def _format_time_label(dt: datetime) -> str:
    return dt.strftime("%I:%M %p").lstrip("0") or "12:00 AM"


def process_chat_message(
    db: Any,
    farmer_id: str,
    payload: ChatRequest,
    image_upload: Optional[UploadFile] = None,
) -> Dict[str, Any]:
    """
    Execute the complete RAG pipeline:
    User Question (+ optional image) -> BGE-M3 Embedding -> FAISS Similarity Search
    -> Retrieve Relevant Agricultural Docs -> Qwen3.8-27B -> Save in MongoDB.
    """
    settings = get_settings()
    conversation_id = (
        payload.conversation_id or payload.session_id or f"chat-{uuid.uuid4().hex[:10]}"
    )

    image_bytes: Optional[bytes] = None
    image_mime: str = "image/jpeg"
    saved_public_url: Optional[str] = None
    saved_abs_path = None

    if image_upload is not None:
        saved_abs_path, public_url, _ = validate_and_save_image(image_upload)
        image_bytes = saved_abs_path.read_bytes()
        image_mime = "image/png" if saved_abs_path.suffix.lower() == ".png" else "image/jpeg"
        saved_public_url = f"{settings.backend_url.rstrip('/')}{public_url}"

    db_turns = list(
        db[CHAT_HISTORY_COLLECTION]
        .find({"conversation_id": conversation_id, "farmer_id": farmer_id})
        .sort("timestamp", ASCENDING)
        .limit(10)
    )

    combined_history: List[Dict[str, str]] = []
    if db_turns:
        for turn in db_turns:
            combined_history.append({"role": "user", "content": turn["user_message"]})
            combined_history.append({"role": "assistant", "content": turn["ai_response"]})
    else:
        for item in payload.history:
            combined_history.append({"role": item.role, "content": item.content})

    # Use explicitly passed location first; otherwise check saved user farm_location in MongoDB
    effective_location = (payload.location or "").strip()
    if not effective_location:
        user_doc = db[USERS_COLLECTION].find_one({"farmer_id": farmer_id})
        if user_doc and user_doc.get("farm_location"):
            effective_location = str(user_doc["farm_location"]).strip()

    # BGE-M3 + FAISS similarity search
    retrieved = vector_store.search(payload.message)
    references = list(dict.fromkeys(f"{r.chunk.title} ({r.chunk.source})" for r in retrieved))
    grounded = len(retrieved) > 0

    try:
        reply = generate_rag_response(
            user_message=payload.message,
            language=payload.language,
            location=effective_location,
            history=combined_history,
            retrieved=retrieved,
            image_bytes=image_bytes,
            image_mime_type=image_mime,
            image_data_url=payload.image_url,
        )
    except LLMServiceUnavailableError as exc:
        if saved_abs_path is not None:
            saved_abs_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "llm_service_unavailable",
                "message": str(exc),
            },
        ) from exc

    title = db_turns[0].get("title") if db_turns else payload.message[:40]
    now = datetime.now(timezone.utc)
    doc = build_chat_document(
        conversation_id=conversation_id,
        farmer_id=farmer_id,
        user_message=payload.message,
        ai_response=reply,
        language=payload.language,
        title=title,
        references=references,
        grounded=grounded,
        image_path=saved_public_url or payload.image_url,
        model_used=settings.llm_model_id,
        timestamp=now,
    )
    db[CHAT_HISTORY_COLLECTION].insert_one(doc)

    return {
        "conversation_id": conversation_id,
        "session_id": conversation_id,
        "reply": reply,
        "message": reply,
        "language": payload.language,
        "grounded": grounded,
        "references": references,
        "image_path": saved_public_url or payload.image_url,
        "model_used": settings.llm_model_id,
        "timestamp": now,
    }


def list_chat_sessions(db: Any, farmer_id: str) -> List[Dict[str, Any]]:
    """Group MongoDB chat_history rows into conversation sessions matching the React UI."""
    docs = list(
        db[CHAT_HISTORY_COLLECTION]
        .find({"farmer_id": farmer_id})
        .sort("timestamp", ASCENDING)
    )

    grouped: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for doc in docs:
        grouped[doc["conversation_id"]].append(doc)

    sessions: List[Dict[str, Any]] = []
    for conv_id, turns in grouped.items():
        first = turns[0]
        last = turns[-1]
        messages: List[Dict[str, Any]] = []
        for idx, turn in enumerate(turns):
            ts = turn.get("timestamp")
            ts_label = _format_time_label(ts) if isinstance(ts, datetime) else ""
            messages.append(
                {
                    "id": f"{conv_id}-u-{idx}",
                    "role": "user",
                    "text": turn["user_message"],
                    "timestamp": ts_label,
                    "image_path": turn.get("image_path"),
                }
            )
            messages.append(
                {
                    "id": f"{conv_id}-a-{idx}",
                    "role": "ai",
                    "text": turn["ai_response"],
                    "timestamp": ts_label,
                    "image_path": None,
                }
            )
        last_ts = last.get("timestamp")
        sessions.append(
            {
                "id": conv_id,
                "conversation_id": conv_id,
                "title": first.get("title") or first["user_message"][:40],
                "updatedAt": last_ts.strftime("%Y-%m-%d")
                if isinstance(last_ts, datetime)
                else "",
                "_sort_ts": last_ts.replace(tzinfo=timezone.utc)
                if isinstance(last_ts, datetime) and last_ts.tzinfo is None
                else (
                    last_ts
                    if isinstance(last_ts, datetime)
                    else datetime.min.replace(tzinfo=timezone.utc)
                ),
                "messages": messages,
            }
        )

    sessions.sort(key=lambda s: s["_sort_ts"], reverse=True)
    for s in sessions:
        s.pop("_sort_ts", None)
    return sessions


def get_conversation_by_id(
    db: Any, farmer_id: str, conversation_id: str
) -> Dict[str, Any]:
    turns = list(
        db[CHAT_HISTORY_COLLECTION]
        .find({"conversation_id": conversation_id, "farmer_id": farmer_id})
        .sort("timestamp", ASCENDING)
    )
    if not turns:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "conversation_not_found",
                "message": f"Conversation '{conversation_id}' was not found.",
            },
        )

    first = turns[0]
    last = turns[-1]
    messages = []
    for idx, turn in enumerate(turns):
        ts = turn.get("timestamp")
        ts_label = _format_time_label(ts) if isinstance(ts, datetime) else ""
        messages.append(
            {
                "id": f"{conversation_id}-u-{idx}",
                "role": "user",
                "text": turn["user_message"],
                "timestamp": ts_label,
                "image_path": turn.get("image_path"),
            }
        )
        messages.append(
            {
                "id": f"{conversation_id}-a-{idx}",
                "role": "ai",
                "text": turn["ai_response"],
                "timestamp": ts_label,
                "image_path": None,
            }
        )
    last_ts = last.get("timestamp")
    return {
        "id": conversation_id,
        "conversation_id": conversation_id,
        "title": first.get("title") or first["user_message"][:40],
        "updatedAt": last_ts.strftime("%Y-%m-%d") if isinstance(last_ts, datetime) else "",
        "messages": messages,
    }


def delete_conversation(db: Any, farmer_id: str, conversation_id: str) -> Dict[str, Any]:
    result = db[CHAT_HISTORY_COLLECTION].delete_many(
        {"conversation_id": conversation_id, "farmer_id": farmer_id}
    )
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "conversation_not_found",
                "message": f"Conversation '{conversation_id}' was not found.",
            },
        )
    return {
        "deleted": True,
        "conversation_id": conversation_id,
        "messages_deleted": result.deleted_count,
    }
