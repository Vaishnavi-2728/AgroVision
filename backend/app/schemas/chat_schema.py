from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


LanguageCode = Literal["en", "te", "hi"]


class ChatHistoryItem(BaseModel):
    role: Literal["user", "ai", "assistant", "system"]
    content: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    language: LanguageCode = "en"
    session_id: Optional[str] = None
    conversation_id: Optional[str] = None
    location: str = Field(default="", max_length=180)
    history: List[ChatHistoryItem] = Field(default_factory=list)
    image_url: Optional[str] = None


class ChatResponse(BaseModel):
    conversation_id: str
    session_id: str
    reply: str
    message: str
    language: LanguageCode
    grounded: bool
    references: List[str] = Field(default_factory=list)
    image_path: Optional[str] = None
    model_used: Optional[str] = None
    timestamp: datetime


class FrontendSessionMessage(BaseModel):
    id: str
    role: Literal["user", "ai"]
    text: str
    timestamp: str
    image_path: Optional[str] = None


class ChatSessionSummary(BaseModel):
    id: str
    conversation_id: str
    title: str
    updatedAt: str
    messages: List[FrontendSessionMessage]
