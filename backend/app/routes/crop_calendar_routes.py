from typing import Any, List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse

from app.config.database import get_database
from app.schemas.crop_calendar_schema import (
    CalendarAskRequest,
    CalendarAskResponse,
    CalendarDashboardResponse,
    CalendarEventCompleteRequest,
    CalendarEventConfirmRequest,
    CalendarEventRescheduleRequest,
    CalendarEventResponse,
    CalendarEventUpdateRequest,
    CalendarGenerateRequest,
    CropCalendarDetailResponse,
)
from app.services.crop_calendar_service import (
    ask_calendar_assistant,
    complete_calendar_event,
    confirm_past_calendar_event,
    delete_calendar_event,
    generate_calendar_for_crop,
    generate_crop_calendar_pdf,
    get_calendar_dashboard,
    get_crop_calendar,
    get_due_today_activities,
    get_upcoming_activities,
    reschedule_calendar_event,
    update_calendar_event,
)
from app.utils.auth import get_current_user_id

router = APIRouter(prefix="/api/calendar", tags=["Crop Calendar"])


@router.get("/dashboard", response_model=CalendarDashboardResponse)
def calendar_dashboard(
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Return Crop Calendar KPIs, per-crop calendar cards, and in-app reminders."""
    return get_calendar_dashboard(db=db, user_id=current_user_id)


@router.get("/upcoming", response_model=List[CalendarEventResponse])
def upcoming_activities(
    days: int = Query(default=14, ge=1, le=90),
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """List upcoming and due-today crop activities for the authenticated user."""
    return get_upcoming_activities(db=db, user_id=current_user_id, days=days)


@router.get("/due-today", response_model=List[CalendarEventResponse])
def due_today_activities(
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """List crop activities due today for the authenticated user."""
    return get_due_today_activities(db=db, user_id=current_user_id)


@router.post("/crops/{crop_id}/generate", response_model=CropCalendarDetailResponse)
def generate_crop_calendar(
    crop_id: str,
    payload: Optional[CalendarGenerateRequest] = None,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Generate or regenerate a personalized agricultural calendar for a registered crop."""
    return generate_calendar_for_crop(
        db=db,
        user_id=current_user_id,
        crop_id=crop_id,
        payload=payload,
    )


@router.get("/crops/{crop_id}", response_model=CropCalendarDetailResponse)
def read_crop_calendar(
    crop_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Retrieve a specific crop's schedule and live weather-based advisories."""
    return get_crop_calendar(db=db, user_id=current_user_id, crop_id=crop_id)


@router.post("/crops/{crop_id}/ask", response_model=CalendarAskResponse)
def ask_about_crop_calendar(
    crop_id: str,
    payload: CalendarAskRequest,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Ask Qwen3.8-27B + FAISS RAG crop-specific questions grounded in this calendar."""
    return ask_calendar_assistant(
        db=db,
        user_id=current_user_id,
        crop_id=crop_id,
        payload=payload,
    )


@router.get("/crops/{crop_id}/report")
def download_crop_calendar_pdf(
    crop_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Generate and download a ReportLab PDF schedule for a registered crop."""
    pdf_path, report_id = generate_crop_calendar_pdf(
        db=db,
        user_id=current_user_id,
        crop_id=crop_id,
    )
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=f"{report_id}.pdf",
    )


@router.put("/events/{event_id}", response_model=CalendarEventResponse)
def edit_calendar_event(
    event_id: str,
    payload: CalendarEventUpdateRequest,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Update details or farmer notes for a scheduled calendar activity."""
    return update_calendar_event(
        db=db,
        user_id=current_user_id,
        event_id=event_id,
        payload=payload,
    )


@router.patch("/events/{event_id}/reschedule", response_model=CalendarEventResponse)
def reschedule_activity(
    event_id: str,
    payload: CalendarEventRescheduleRequest,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Reschedule an activity to new start/end dates."""
    return reschedule_calendar_event(
        db=db,
        user_id=current_user_id,
        event_id=event_id,
        payload=payload,
    )


@router.post("/events/{event_id}/complete", response_model=CalendarEventResponse)
def mark_activity_completed(
    event_id: str,
    payload: Optional[CalendarEventCompleteRequest] = None,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Mark an activity as completed with optional farmer notes."""
    return complete_calendar_event(
        db=db,
        user_id=current_user_id,
        event_id=event_id,
        payload=payload,
    )


@router.post("/events/{event_id}/confirm", response_model=CalendarEventResponse)
def confirm_past_activity_status(
    event_id: str,
    payload: CalendarEventConfirmRequest,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Confirm a past-stage activity as completed, skipped, or still pending."""
    return confirm_past_calendar_event(
        db=db,
        user_id=current_user_id,
        event_id=event_id,
        action=payload.action,
        farmer_notes=payload.farmer_notes,
    )


@router.delete("/events/{event_id}")
def remove_calendar_event(
    event_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Delete a calendar activity belonging to the authenticated user."""
    return delete_calendar_event(db=db, user_id=current_user_id, event_id=event_id)
