from typing import Any, List, Optional

from fastapi import APIRouter, Depends, File, Form, Header, UploadFile

from app.config.database import get_database
from app.config.settings import resolve_farmer_id
from app.schemas.chat_schema import ChatRequest, ChatResponse, ChatSessionSummary, LanguageCode
from app.services.assistant_service import (
    delete_conversation,
    get_conversation_by_id,
    list_chat_sessions,
    process_chat_message,
)

router = APIRouter(tags=["AI Assistant"])


@router.post("/api/assistant/chat", response_model=ChatResponse)
def chat_with_assistant(
    payload: ChatRequest,
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    """Answer an agricultural question using BGE-M3 + FAISS RAG + Qwen3.8-27B."""
    return process_chat_message(
        db=db,
        farmer_id=resolve_farmer_id(x_farmer_id),
        payload=payload,
    )


@router.post("/api/assistant/chat/multimodal", response_model=ChatResponse)
def chat_with_assistant_multimodal(
    message: str = Form(..., min_length=1, max_length=2000),
    language: LanguageCode = Form(default="en"),
    conversation_id: Optional[str] = Form(default=None),
    location: str = Form(default=""),
    image: Optional[UploadFile] = File(default=None, description="Optional JPG/PNG plant photo"),
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    """Answer a text or image-based agricultural question using Qwen3.8-27B."""
    payload = ChatRequest(
        message=message,
        language=language,
        conversation_id=conversation_id,
        location=location,
    )
    return process_chat_message(
        db=db,
        farmer_id=resolve_farmer_id(x_farmer_id),
        payload=payload,
        image_upload=image,
    )


@router.get("/api/assistant/sessions", response_model=List[ChatSessionSummary])
@router.get("/api/assistant/history", response_model=List[ChatSessionSummary])
def get_assistant_history(
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    """List saved AI assistant conversation sessions."""
    return list_chat_sessions(db=db, farmer_id=resolve_farmer_id(x_farmer_id))


@router.get("/api/assistant/history/{conversation_id}", response_model=ChatSessionSummary)
def get_assistant_conversation(
    conversation_id: str,
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    """Retrieve messages for a specific conversation."""
    return get_conversation_by_id(
        db=db,
        farmer_id=resolve_farmer_id(x_farmer_id),
        conversation_id=conversation_id,
    )


@router.delete("/api/assistant/sessions/{conversation_id}")
@router.delete("/api/assistant/history/{conversation_id}")
def delete_assistant_conversation(
    conversation_id: str,
    x_farmer_id: Optional[str] = Header(default=None, alias="X-Farmer-Id"),
    db: Any = Depends(get_database),
):
    """Delete a conversation and all of its messages from MongoDB."""
    return delete_conversation(
        db=db,
        farmer_id=resolve_farmer_id(x_farmer_id),
        conversation_id=conversation_id,
    )
