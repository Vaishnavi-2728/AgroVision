from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

CalendarEventStatus = Literal[
    "upcoming",
    "due_today",
    "overdue",
    "completed",
    "skipped",
    "needs_confirmation",
]


class CalendarGenerateRequest(BaseModel):
    season: Optional[str] = Field(default=None, max_length=60)
    expected_duration_days: Optional[int] = Field(default=None, ge=30, le=365)
    planting_date: Optional[str] = Field(default=None, max_length=32)
    variety: Optional[str] = Field(default=None, max_length=80)
    field_location: Optional[str] = Field(default=None, max_length=120)
    regenerate: bool = False


class CalendarEventUpdateRequest(BaseModel):
    activity_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=1000)
    why_important: Optional[str] = Field(default=None, max_length=1000)
    growth_stage: Optional[str] = Field(default=None, max_length=120)
    scheduled_start_date: Optional[str] = Field(default=None, max_length=32)
    scheduled_end_date: Optional[str] = Field(default=None, max_length=32)
    instructions: Optional[str] = Field(default=None, max_length=2000)
    precautions: Optional[str] = Field(default=None, max_length=2000)
    farmer_notes: Optional[str] = Field(default=None, max_length=2000)


class CalendarEventRescheduleRequest(BaseModel):
    scheduled_start_date: str = Field(..., min_length=8, max_length=32)
    scheduled_end_date: Optional[str] = Field(default=None, max_length=32)
    farmer_notes: Optional[str] = Field(default=None, max_length=2000)


class CalendarEventCompleteRequest(BaseModel):
    farmer_notes: Optional[str] = Field(default=None, max_length=2000)


class CalendarEventConfirmRequest(BaseModel):
    action: Literal["completed", "skipped", "pending"]
    farmer_notes: Optional[str] = Field(default=None, max_length=2000)


class CalendarAskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1500)
    event_id: Optional[str] = None
    language: str = Field(default="en", max_length=16)


class CalendarEventResponse(BaseModel):
    event_id: str
    crop_id: str
    user_id: str
    crop_name: str
    crop_type: str
    variety: str = ""
    season: str = ""
    field_location: str = ""
    activity_name: str
    description: str
    why_important: str
    growth_stage: str
    stage_order: int = 1
    scheduled_start_date: str
    scheduled_end_date: str
    status: CalendarEventStatus
    instructions: str
    precautions: str
    source: str
    is_estimated: bool = False
    is_ai_suggested: bool = False
    farmer_confirmed_pending: bool = False
    completed_at: Optional[datetime] = None
    skipped_at: Optional[datetime] = None
    farmer_notes: str = ""
    created_at: datetime
    updated_at: datetime


class CropCalendarCard(BaseModel):
    crop_id: str
    crop_name: str
    crop_type: str
    variety: str = ""
    planting_date: str
    field_name: str = ""
    field_location: str = ""
    thumbnail_url: Optional[str] = None
    season: str = ""
    current_growth_stage: str = "Not Generated"
    progress_pct: int = 0
    completed_events: int = 0
    total_events: int = 0
    due_today_count: int = 0
    overdue_count: int = 0
    upcoming_count: int = 0
    skipped_count: int = 0
    needs_confirmation_count: int = 0
    has_calendar: bool = False
    calendar_status: str = "Not Generated"
    next_activity: Optional[CalendarEventResponse] = None


class CalendarReminderItem(BaseModel):
    event_id: str
    crop_id: str
    crop_name: str
    activity_name: str
    growth_stage: str
    scheduled_start_date: str
    scheduled_end_date: str
    status: CalendarEventStatus
    urgency: str
    priority: Literal["High", "Medium", "Normal"] = "Normal"


class CalendarDashboardResponse(BaseModel):
    total_active_calendars: int
    due_today_count: int
    upcoming_count: int
    overdue_count: int
    completed_count: int
    crops: List[CropCalendarCard]
    reminders: List[CalendarReminderItem]


class CalendarWeatherAdvisoryItem(BaseModel):
    severity: Literal["info", "warning", "alert"]
    title: str
    message: str
    forecast_date: str
    weather_summary: str
    related_activity: Optional[str] = None
    suggested_dates: List[str] = Field(default_factory=list)


class CropCalendarDetailResponse(BaseModel):
    crop: CropCalendarCard
    events: List[CalendarEventResponse]
    weather_available: bool = False
    weather_note: str = ""
    weather_location: str = ""
    weather_advisories: List[CalendarWeatherAdvisoryItem] = Field(default_factory=list)
    weather_snapshot: Optional[Dict[str, Any]] = None


class CalendarAskResponse(BaseModel):
    answer: str
    crop_id: str
    crop_name: str
    current_growth_stage: str
    is_ai_generated: bool = True
    disclaimer: str
    references: List[str] = Field(default_factory=list)
