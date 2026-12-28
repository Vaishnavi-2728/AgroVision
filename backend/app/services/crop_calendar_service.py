import logging
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from pymongo import ASCENDING

from app.ai.llm_service import generate_rag_response
from app.ai.vector_store import vector_store
from app.models.crop_calendar import (
    CROP_CALENDAR_EVENTS_COLLECTION,
    build_calendar_event_document,
)
from app.models.crop_monitoring import CROPS_COLLECTION
from app.models.user import USERS_COLLECTION
from app.schemas.crop_calendar_schema import (
    CalendarAskRequest,
    CalendarEventCompleteRequest,
    CalendarEventRescheduleRequest,
    CalendarEventUpdateRequest,
    CalendarGenerateRequest,
)
from app.services.crop_calendar_knowledge import build_schedule_for_crop, infer_season
from app.services.weather_service import get_weather_advisory
from app.utils.pdf_generator import generate_calendar_report_pdf

logger = logging.getLogger(__name__)


def _parse_iso_date(raw: Optional[str], field_name: str = "date") -> date:
    val = (raw or "").strip()[:10]
    if not val:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "error": "missing_required_field",
                "message": f"Missing required {field_name}. Please provide {field_name} in YYYY-MM-DD format.",
            },
        )
    try:
        return date.fromisoformat(val)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "error": "invalid_date",
                "message": f"Invalid {field_name} '{raw}'. Expected YYYY-MM-DD.",
            },
        ) from exc


def _determine_current_growth_stage(
    crop_doc: Dict[str, Any],
    raw_events: List[Dict[str, Any]],
    today: Optional[date] = None,
) -> Tuple[str, Optional[int]]:
    """
    Determine the crop's actual current growth stage from its original planting_date
    and lifecycle event windows (never restarting from the first stage on sync).
    """
    planting_raw = str(crop_doc.get("planting_date") or "").strip()[:10]
    if not planting_raw:
        return "Stage Not Confirmed", None
    try:
        planting_dt = date.fromisoformat(planting_raw)
    except ValueError:
        return "Stage Not Confirmed", None

    if not raw_events:
        return "Stage Not Confirmed", None

    ref_today = today or datetime.now(timezone.utc).date()
    parsed: List[Tuple[date, date, int, str]] = []
    for ev in raw_events:
        try:
            s_dt = date.fromisoformat(str(ev.get("scheduled_start_date", ""))[:10])
            e_dt = date.fromisoformat(str(ev.get("scheduled_end_date", ""))[:10])
            order = int(ev.get("stage_order", 1))
            stage = str(ev.get("growth_stage") or "Stage Not Confirmed")
            parsed.append((s_dt, e_dt, order, stage))
        except ValueError:
            continue

    if not parsed:
        return "Stage Not Confirmed", None

    # 1. Stages whose scheduled window currently covers ref_today
    covering = [item for item in parsed if item[0] <= ref_today <= item[1]]
    if covering:
        # Prefer the most specific growth phase (narrowest date span, then stage_order)
        covering.sort(key=lambda item: ((item[1] - item[0]).days, item[2]))
        return covering[0][3], covering[0][2]

    # 2. Before planting date
    if ref_today < planting_dt:
        upcoming_pre = sorted(parsed, key=lambda item: (item[0], item[2]))
        return upcoming_pre[0][3], upcoming_pre[0][2]

    # 3. Between stages (gap) or after final harvest stage
    started = [item for item in parsed if item[0] <= ref_today]
    if started:
        max_end = max(item[1] for item in parsed)
        if ref_today > max_end:
            last = max(parsed, key=lambda item: (item[1], item[2]))
            return last[3], last[2] + 1
        latest_started = max(started, key=lambda item: (item[0], item[2]))
        return latest_started[3], latest_started[2]

    earliest = min(parsed, key=lambda item: (item[0], item[2]))
    return earliest[3], earliest[2]


def _compute_dynamic_status(
    doc: Dict[str, Any],
    today: Optional[date] = None,
    current_stage_order: Optional[int] = None,
) -> str:
    if doc.get("status") == "completed" or doc.get("completed_at") is not None:
        return "completed"
    if doc.get("status") == "skipped" or doc.get("skipped_at") is not None:
        return "skipped"
    ref_today = today or datetime.now(timezone.utc).date()
    try:
        start_d = date.fromisoformat(str(doc.get("scheduled_start_date", ""))[:10])
        end_d = date.fromisoformat(str(doc.get("scheduled_end_date", ""))[:10])
    except ValueError:
        return "upcoming"

    if end_d < ref_today:
        if doc.get("farmer_confirmed_pending"):
            return "overdue"
        stage_order = int(doc.get("stage_order", 1))
        # Earlier growth stages that have already passed should ask for confirmation
        # instead of falsely flagging the crop as overdue from Nursery/Land Prep.
        if current_stage_order is not None and stage_order < current_stage_order:
            return "needs_confirmation"
        return "overdue"
    if start_d <= ref_today <= end_d:
        return "due_today"
    return "upcoming"


def _format_event(
    doc: Dict[str, Any],
    today: Optional[date] = None,
    current_stage_order: Optional[int] = None,
) -> Dict[str, Any]:
    return {
        "event_id": doc["event_id"],
        "crop_id": doc["crop_id"],
        "user_id": doc.get("user_id") or doc.get("farmer_id", ""),
        "crop_name": doc.get("crop_name", ""),
        "crop_type": doc.get("crop_type", ""),
        "variety": doc.get("variety", ""),
        "season": doc.get("season", ""),
        "field_location": doc.get("field_location", ""),
        "activity_name": doc.get("activity_name", ""),
        "description": doc.get("description", ""),
        "why_important": doc.get("why_important", ""),
        "growth_stage": doc.get("growth_stage", ""),
        "stage_order": int(doc.get("stage_order", 1)),
        "scheduled_start_date": str(doc.get("scheduled_start_date", "")),
        "scheduled_end_date": str(doc.get("scheduled_end_date", "")),
        "status": _compute_dynamic_status(doc, today, current_stage_order),
        "instructions": doc.get("instructions", ""),
        "precautions": doc.get("precautions", ""),
        "source": doc.get("source", ""),
        "is_estimated": bool(doc.get("is_estimated", False)),
        "is_ai_suggested": bool(doc.get("is_ai_suggested", False)),
        "farmer_confirmed_pending": bool(doc.get("farmer_confirmed_pending", False)),
        "completed_at": doc.get("completed_at"),
        "skipped_at": doc.get("skipped_at"),
        "farmer_notes": doc.get("farmer_notes", ""),
        "created_at": doc.get("created_at") or datetime.now(timezone.utc),
        "updated_at": doc.get("updated_at") or datetime.now(timezone.utc),
    }


def _get_crop_for_user(db: Any, user_id: str, crop_id: str) -> Dict[str, Any]:
    crop = db[CROPS_COLLECTION].find_one(
        {"crop_id": crop_id, "$or": [{"user_id": user_id}, {"farmer_id": user_id}]}
    )
    if not crop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "crop_not_found",
                "message": f"Registered crop '{crop_id}' was not found.",
            },
        )
    return crop


def _get_event_for_user(db: Any, user_id: str, event_id: str) -> Dict[str, Any]:
    event = db[CROP_CALENDAR_EVENTS_COLLECTION].find_one(
        {"event_id": event_id, "$or": [{"user_id": user_id}, {"farmer_id": user_id}]}
    )
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "calendar_event_not_found",
                "message": f"Calendar activity '{event_id}' was not found.",
            },
        )
    return event


def _build_crop_card(
    crop_doc: Dict[str, Any],
    raw_events: List[Dict[str, Any]],
    today: Optional[date] = None,
) -> Dict[str, Any]:
    ref_today = today or datetime.now(timezone.utc).date()
    current_stage, current_stage_order = _determine_current_growth_stage(
        crop_doc, raw_events, ref_today
    )
    events = [_format_event(e, ref_today, current_stage_order) for e in raw_events]
    events.sort(key=lambda e: (e["scheduled_start_date"], e["stage_order"]))

    total = len(events)
    completed = sum(1 for e in events if e["status"] == "completed")
    skipped = sum(1 for e in events if e["status"] == "skipped")
    needs_confirmation = sum(1 for e in events if e["status"] == "needs_confirmation")
    due_today = sum(1 for e in events if e["status"] == "due_today")
    overdue = sum(1 for e in events if e["status"] == "overdue")
    upcoming = sum(1 for e in events if e["status"] == "upcoming")
    progress_pct = int(round(((completed + skipped) / total) * 100)) if total else 0

    next_activity = None
    calendar_status = "Stage Not Confirmed" if not str(crop_doc.get("planting_date") or "").strip() else "Not Generated"
    season = ""

    if events:
        season = events[0].get("season", "")
        due_now = [e for e in events if e["status"] == "due_today"]
        overdue_now = [e for e in events if e["status"] == "overdue"]
        upcoming_now = [e for e in events if e["status"] == "upcoming"]
        confirm_now = [e for e in events if e["status"] == "needs_confirmation"]

        if due_now:
            # Prefer current growth stage's active task over broad monitoring
            same_stage = [e for e in due_now if e["growth_stage"] == current_stage]
            next_activity = same_stage[0] if same_stage else due_now[0]
        elif overdue_now:
            next_activity = overdue_now[0]
        elif upcoming_now:
            next_activity = upcoming_now[0]
        elif confirm_now:
            next_activity = confirm_now[0]

        if current_stage == "Stage Not Confirmed":
            calendar_status = "Stage Not Confirmed"
        elif completed + skipped == total:
            calendar_status = "Completed"
        elif overdue > 0:
            calendar_status = "Overdue Activities"
        elif due_today > 0:
            calendar_status = "Due Today"
        elif needs_confirmation > 0:
            calendar_status = "Confirmation Needed"
        else:
            calendar_status = "On Track"

    return {
        "crop_id": crop_doc["crop_id"],
        "crop_name": crop_doc.get("crop_name", ""),
        "crop_type": crop_doc.get("crop_type", ""),
        "variety": crop_doc.get("variety") or "",
        "planting_date": str(crop_doc.get("planting_date", "")),
        "field_name": crop_doc.get("field_name", ""),
        "field_location": crop_doc.get("field_location", ""),
        "thumbnail_url": crop_doc.get("thumbnail_url"),
        "season": season,
        "current_growth_stage": current_stage,
        "progress_pct": progress_pct,
        "completed_events": completed,
        "total_events": total,
        "due_today_count": due_today,
        "overdue_count": overdue,
        "upcoming_count": upcoming,
        "skipped_count": skipped,
        "needs_confirmation_count": needs_confirmation,
        "has_calendar": total > 0,
        "calendar_status": calendar_status,
        "next_activity": next_activity,
    }


def generate_calendar_for_crop(
    db: Any,
    user_id: str,
    crop_id: str,
    payload: Optional[CalendarGenerateRequest] = None,
) -> Dict[str, Any]:
    crop_doc = _get_crop_for_user(db, user_id, crop_id)
    req = payload or CalendarGenerateRequest()

    # Always prefer the original planting_date from Crop Monitoring
    planting_raw = crop_doc.get("planting_date") or req.planting_date
    field_location = (req.field_location or crop_doc.get("field_location") or "").strip()
    crop_type = (crop_doc.get("crop_type") or "").strip()
    variety = (req.variety if req.variety is not None else crop_doc.get("variety")) or ""

    missing: List[str] = []
    if not crop_type:
        missing.append("crop_type")
    if not planting_raw:
        missing.append("planting_date")
    if not field_location:
        missing.append("field_location")
    if missing:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "error": "missing_crop_information",
                "message": (
                    "Stage Not Confirmed — cannot generate crop calendar without: "
                    + ", ".join(missing)
                    + ". Please update your crop details first."
                ),
            },
        )

    planting_dt = _parse_iso_date(str(planting_raw), "planting_date")

    existing_events = list(
        db[CROP_CALENDAR_EVENTS_COLLECTION].find({"crop_id": crop_id, "user_id": user_id})
    )
    if existing_events and not req.regenerate:
        return get_crop_calendar(db, user_id, crop_id)

    # Preserve existing farmer progress (completed, skipped, confirmed_pending, notes) on regenerate
    preserved_by_key: Dict[Tuple[str, str], Dict[str, Any]] = {}
    preserved_by_order: Dict[int, Dict[str, Any]] = {}
    if existing_events and req.regenerate:
        for old_ev in existing_events:
            snapshot = {
                "status": old_ev.get("status", "upcoming"),
                "completed_at": old_ev.get("completed_at"),
                "skipped_at": old_ev.get("skipped_at"),
                "farmer_confirmed_pending": bool(old_ev.get("farmer_confirmed_pending", False)),
                "farmer_notes": old_ev.get("farmer_notes", ""),
            }
            preserved_by_key[(str(old_ev.get("growth_stage", "")), str(old_ev.get("activity_name", "")))] = snapshot
            preserved_by_order[int(old_ev.get("stage_order", 0))] = snapshot
        db[CROP_CALENDAR_EVENTS_COLLECTION].delete_many(
            {"crop_id": crop_id, "user_id": user_id}
        )

    schedule = build_schedule_for_crop(
        crop_type=crop_type,
        planting_date=planting_dt,
        field_location=field_location,
        season=req.season,
        expected_duration_days=req.expected_duration_days,
    )

    today = datetime.now(timezone.utc).date()
    # Determine current stage order from the schedule itself so past-stage statuses are accurate
    pseudo_events = [
        {
            "scheduled_start_date": ev["scheduled_start_date"],
            "scheduled_end_date": ev["scheduled_end_date"],
            "stage_order": ev["stage_order"],
            "growth_stage": ev["growth_stage"],
        }
        for ev in schedule["events"]
    ]
    _stage_name, current_stage_order = _determine_current_growth_stage(
        {"planting_date": planting_dt.isoformat()}, pseudo_events, today
    )

    for ev in schedule["events"]:
        event_id = f"EVT-{uuid.uuid4().hex[:8].upper()}"
        prev_state = preserved_by_key.get(
            (ev["growth_stage"], ev["activity_name"])
        ) or preserved_by_order.get(int(ev["stage_order"]))

        doc = build_calendar_event_document(
            event_id=event_id,
            crop_id=crop_id,
            user_id=user_id,
            crop_name=crop_doc.get("crop_name", crop_type),
            crop_type=crop_type,
            variety=variety,
            season=schedule["season"],
            field_location=field_location,
            activity_name=ev["activity_name"],
            description=ev["description"],
            why_important=ev["why_important"],
            growth_stage=ev["growth_stage"],
            stage_order=ev["stage_order"],
            scheduled_start_date=ev["scheduled_start_date"],
            scheduled_end_date=ev["scheduled_end_date"],
            instructions=ev["instructions"],
            precautions=ev["precautions"],
            source=ev["source"],
            is_estimated=ev["is_estimated"],
            is_ai_suggested=False,
            status=prev_state["status"] if prev_state else "upcoming",
            farmer_confirmed_pending=prev_state["farmer_confirmed_pending"] if prev_state else False,
            completed_at=prev_state["completed_at"] if prev_state else None,
            skipped_at=prev_state["skipped_at"] if prev_state else None,
            farmer_notes=prev_state["farmer_notes"] if prev_state else "",
        )
        doc["status"] = _compute_dynamic_status(doc, today, current_stage_order)
        db[CROP_CALENDAR_EVENTS_COLLECTION].insert_one(doc)

    return get_crop_calendar(db, user_id, crop_id)


def _evaluate_weather_advisories(
    events: List[Dict[str, Any]],
    weather_data: Dict[str, Any],
) -> List[Dict[str, Any]]:
    advisories: List[Dict[str, Any]] = []
    forecast = weather_data.get("forecast") or []
    if not forecast:
        return advisories

    upcoming_or_due = [
        e for e in events if e.get("status") in ("due_today", "overdue", "upcoming")
    ]
    next_act_name = upcoming_or_due[0]["activity_name"] if upcoming_or_due else None

    favorable_dates = [
        str(d.get("date") or d.get("day") or "")
        for d in forecast
        if int(d.get("rainProb") or 0) < 40 and int(d.get("windKmh") or 0) < 18
    ][:3]

    for day in forecast[:4]:
        forecast_date = str(day.get("date") or day.get("day") or "")
        rain_prob = int(day.get("rainProb") or 0)
        high_temp = int(day.get("high") or 0)
        wind_kmh = int(day.get("windKmh") or 0)
        humidity = int(day.get("humidity") or 0)
        condition = str(day.get("condition") or "")
        summary_str = f"{high_temp}°C, {condition}, RH {humidity}%, Rain {rain_prob}%, Wind {wind_kmh} km/h"

        if rain_prob >= 70:
            advisories.append(
                {
                    "severity": "alert",
                    "title": "Heavy Rain / Waterlogging Watch",
                    "message": (
                        f"High rain probability ({rain_prob}%) forecast for {forecast_date}. "
                        "Inspect field drainage channels, postpone foliar spraying, and review planned irrigation."
                    ),
                    "forecast_date": forecast_date,
                    "weather_summary": summary_str,
                    "related_activity": next_act_name,
                    "suggested_dates": favorable_dates,
                }
            )
        elif rain_prob >= 45:
            advisories.append(
                {
                    "severity": "warning",
                    "title": "Rain Forecast Before Field Operations",
                    "message": (
                        f"Moderate rain probability ({rain_prob}%) on {forecast_date}. "
                        "Check soil moisture before irrigating and avoid spraying right before showers."
                    ),
                    "forecast_date": forecast_date,
                    "weather_summary": summary_str,
                    "related_activity": next_act_name,
                    "suggested_dates": favorable_dates,
                }
            )

        if high_temp >= 38:
            advisories.append(
                {
                    "severity": "warning",
                    "title": "High-Temperature Heat-Stress Precaution",
                    "message": (
                        f"Peak temperature of {high_temp}°C expected on {forecast_date}. "
                        "Perform transplanting, weeding, or spraying in early morning/evening and avoid midday moisture stress."
                    ),
                    "forecast_date": forecast_date,
                    "weather_summary": summary_str,
                    "related_activity": next_act_name,
                    "suggested_dates": favorable_dates,
                }
            )

        if wind_kmh >= 20:
            advisories.append(
                {
                    "severity": "info",
                    "title": "High Wind Drift Precaution",
                    "message": (
                        f"Wind speeds around {wind_kmh} km/h forecast on {forecast_date}. "
                        "Review timing of any foliar spray operations to avoid drift."
                    ),
                    "forecast_date": forecast_date,
                    "weather_summary": summary_str,
                    "related_activity": next_act_name,
                    "suggested_dates": favorable_dates,
                }
            )

    if not advisories and favorable_dates:
        first_day = forecast[0]
        advisories.append(
            {
                "severity": "info",
                "title": "Favorable Field Operation Window",
                "message": (
                    "Low rainfall and calm wind conditions expected. Suitable for scheduled weeding, "
                    "top-dressing, or morning foliar care."
                ),
                "forecast_date": str(first_day.get("date") or first_day.get("day") or ""),
                "weather_summary": (
                    f"{first_day.get('high', '--')}°C, {first_day.get('condition', '')}, "
                    f"Rain {first_day.get('rainProb', 0)}%, Wind {first_day.get('windKmh', 0)} km/h"
                ),
                "related_activity": next_act_name,
                "suggested_dates": favorable_dates,
            }
        )

    # Deduplicate by title keeping the earliest forecast date
    seen_titles = set()
    unique: List[Dict[str, Any]] = []
    for item in advisories:
        if item["title"] not in seen_titles:
            seen_titles.add(item["title"])
            unique.append(item)
    return unique[:5]


def get_crop_calendar(db: Any, user_id: str, crop_id: str) -> Dict[str, Any]:
    crop_doc = _get_crop_for_user(db, user_id, crop_id)
    raw_events = list(
        db[CROP_CALENDAR_EVENTS_COLLECTION]
        .find({"crop_id": crop_id, "user_id": user_id})
        .sort("scheduled_start_date", ASCENDING)
    )
    today = datetime.now(timezone.utc).date()
    _stage_name, current_stage_order = _determine_current_growth_stage(
        crop_doc, raw_events, today
    )
    events = [_format_event(e, today, current_stage_order) for e in raw_events]
    events.sort(key=lambda e: (e["scheduled_start_date"], e["stage_order"]))
    crop_card = _build_crop_card(crop_doc, raw_events, today)

    location = str(crop_doc.get("field_location") or "").strip()
    weather_available = False
    weather_note = ""
    weather_advisories: List[Dict[str, Any]] = []
    weather_snapshot: Optional[Dict[str, Any]] = None

    if location:
        try:
            weather_data = get_weather_advisory(location)
            weather_available = True
            weather_snapshot = weather_data.get("current")
            weather_advisories = _evaluate_weather_advisories(events, weather_data)
        except HTTPException as exc:
            detail = exc.detail
            weather_note = (
                detail.get("message")
                if isinstance(detail, dict)
                else str(detail or "Weather service unavailable.")
            )
        except Exception:
            weather_note = "Live weather service is temporarily unavailable."
    else:
        weather_note = "Set a field location on this crop to load local weather advisories."

    return {
        "crop": crop_card,
        "events": events,
        "weather_available": weather_available,
        "weather_note": weather_note,
        "weather_location": location,
        "weather_advisories": weather_advisories,
        "weather_snapshot": weather_snapshot,
    }


def get_calendar_dashboard(db: Any, user_id: str) -> Dict[str, Any]:
    crops = list(
        db[CROPS_COLLECTION]
        .find({"$or": [{"user_id": user_id}, {"farmer_id": user_id}]})
        .sort("created_at", -1)
    )
    all_events = list(
        db[CROP_CALENDAR_EVENTS_COLLECTION]
        .find({"$or": [{"user_id": user_id}, {"farmer_id": user_id}]})
        .sort("scheduled_start_date", ASCENDING)
    )

    events_by_crop: Dict[str, List[Dict[str, Any]]] = {}
    for ev in all_events:
        events_by_crop.setdefault(ev["crop_id"], []).append(ev)

    today = datetime.now(timezone.utc).date()
    cards: List[Dict[str, Any]] = []
    total_active = 0
    due_today_total = 0
    upcoming_total = 0
    overdue_total = 0
    completed_total = 0
    reminders: List[Dict[str, Any]] = []

    soon_cutoff = (today + timedelta(days=3)).isoformat()

    seen_reminder_keys = set()
    for crop_doc in crops:
        crop_events = events_by_crop.get(crop_doc["crop_id"], [])
        card = _build_crop_card(crop_doc, crop_events, today)
        cards.append(card)
        if card["has_calendar"]:
            total_active += 1
        due_today_total += card["due_today_count"]
        upcoming_total += card["upcoming_count"]
        overdue_total += card["overdue_count"]
        completed_total += card["completed_events"]

        _stage_name, stage_order = _determine_current_growth_stage(
            crop_doc, crop_events, today
        )
        for raw_ev in crop_events:
            ev = _format_event(raw_ev, today, stage_order)
            dedup_key = (ev["crop_id"], ev["activity_name"], ev["scheduled_start_date"])
            if dedup_key in seen_reminder_keys:
                continue
            if ev["status"] == "overdue":
                seen_reminder_keys.add(dedup_key)
                reminders.append({**ev, "urgency": "Overdue", "priority": "High"})
            elif ev["status"] == "due_today":
                seen_reminder_keys.add(dedup_key)
                reminders.append({**ev, "urgency": "Due Today", "priority": "Medium"})
            elif ev["status"] == "upcoming" and ev["scheduled_start_date"] <= soon_cutoff:
                seen_reminder_keys.add(dedup_key)
                reminders.append({**ev, "urgency": "Upcoming Soon", "priority": "Normal"})

    urgency_rank = {"Overdue": 0, "Due Today": 1, "Upcoming Soon": 2}
    reminders.sort(key=lambda r: (urgency_rank.get(r["urgency"], 3), r["scheduled_start_date"]))

    return {
        "total_active_calendars": total_active,
        "due_today_count": due_today_total,
        "upcoming_count": upcoming_total,
        "overdue_count": overdue_total,
        "completed_count": completed_total,
        "crops": cards,
        "reminders": reminders[:20],
    }


def get_upcoming_activities(db: Any, user_id: str, days: int = 14) -> List[Dict[str, Any]]:
    today = datetime.now(timezone.utc).date()
    end_cutoff = (today + timedelta(days=days)).isoformat()
    docs = list(
        db[CROP_CALENDAR_EVENTS_COLLECTION]
        .find({"$or": [{"user_id": user_id}, {"farmer_id": user_id}]})
        .sort("scheduled_start_date", ASCENDING)
    )
    items = []
    for d in docs:
        ev = _format_event(d, today)
        if ev["status"] in ("upcoming", "due_today") and ev["scheduled_start_date"] <= end_cutoff:
            items.append(ev)
    return items


def get_due_today_activities(db: Any, user_id: str) -> List[Dict[str, Any]]:
    today = datetime.now(timezone.utc).date()
    docs = list(
        db[CROP_CALENDAR_EVENTS_COLLECTION]
        .find({"$or": [{"user_id": user_id}, {"farmer_id": user_id}]})
        .sort("scheduled_start_date", ASCENDING)
    )
    return [_format_event(d, today) for d in docs if _compute_dynamic_status(d, today) == "due_today"]


def update_calendar_event(
    db: Any,
    user_id: str,
    event_id: str,
    payload: CalendarEventUpdateRequest,
) -> Dict[str, Any]:
    existing = _get_event_for_user(db, user_id, event_id)
    updates: Dict[str, Any] = {"updated_at": datetime.now(timezone.utc)}

    for field in (
        "activity_name",
        "description",
        "why_important",
        "growth_stage",
        "instructions",
        "precautions",
        "farmer_notes",
    ):
        val = getattr(payload, field)
        if val is not None:
            updates[field] = val.strip()

    if payload.scheduled_start_date is not None:
        start_d = _parse_iso_date(payload.scheduled_start_date, "scheduled_start_date")
        updates["scheduled_start_date"] = start_d.isoformat()
        if payload.scheduled_end_date is None and str(existing.get("scheduled_end_date", "")) < start_d.isoformat():
            updates["scheduled_end_date"] = start_d.isoformat()

    if payload.scheduled_end_date is not None:
        end_d = _parse_iso_date(payload.scheduled_end_date, "scheduled_end_date")
        start_check = updates.get("scheduled_start_date") or existing.get("scheduled_start_date", "")
        if start_check and end_d.isoformat() < str(start_check):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="scheduled_end_date cannot be earlier than scheduled_start_date.",
            )
        updates["scheduled_end_date"] = end_d.isoformat()

    db[CROP_CALENDAR_EVENTS_COLLECTION].update_one(
        {"event_id": event_id, "user_id": user_id},
        {"$set": updates},
    )
    updated = _get_event_for_user(db, user_id, event_id)
    return _format_event(updated)


def reschedule_calendar_event(
    db: Any,
    user_id: str,
    event_id: str,
    payload: CalendarEventRescheduleRequest,
) -> Dict[str, Any]:
    existing = _get_event_for_user(db, user_id, event_id)
    new_start = _parse_iso_date(payload.scheduled_start_date, "scheduled_start_date")

    if payload.scheduled_end_date:
        new_end = _parse_iso_date(payload.scheduled_end_date, "scheduled_end_date")
        if new_end < new_start:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="scheduled_end_date cannot be earlier than scheduled_start_date.",
            )
    else:
        # Preserve original activity duration
        try:
            old_start = date.fromisoformat(str(existing["scheduled_start_date"])[:10])
            old_end = date.fromisoformat(str(existing["scheduled_end_date"])[:10])
            span = max(0, (old_end - old_start).days)
        except Exception:
            span = 0
        new_end = new_start + timedelta(days=span)

    updates: Dict[str, Any] = {
        "scheduled_start_date": new_start.isoformat(),
        "scheduled_end_date": new_end.isoformat(),
        "updated_at": datetime.now(timezone.utc),
    }
    if existing.get("status") != "completed":
        updates["status"] = _compute_dynamic_status(
            {"scheduled_start_date": new_start.isoformat(), "scheduled_end_date": new_end.isoformat()}
        )
    if payload.farmer_notes is not None:
        updates["farmer_notes"] = payload.farmer_notes.strip()

    db[CROP_CALENDAR_EVENTS_COLLECTION].update_one(
        {"event_id": event_id, "user_id": user_id},
        {"$set": updates},
    )
    updated = _get_event_for_user(db, user_id, event_id)
    return _format_event(updated)


def complete_calendar_event(
    db: Any,
    user_id: str,
    event_id: str,
    payload: Optional[CalendarEventCompleteRequest] = None,
) -> Dict[str, Any]:
    existing = _get_event_for_user(db, user_id, event_id)
    now = datetime.now(timezone.utc)
    updates: Dict[str, Any] = {
        "status": "completed",
        "farmer_confirmed_pending": False,
        "completed_at": now,
        "skipped_at": None,
        "updated_at": now,
    }
    if payload and payload.farmer_notes is not None and payload.farmer_notes.strip():
        updates["farmer_notes"] = payload.farmer_notes.strip()
    elif existing.get("farmer_notes"):
        updates["farmer_notes"] = existing["farmer_notes"]

    db[CROP_CALENDAR_EVENTS_COLLECTION].update_one(
        {"event_id": event_id, "user_id": user_id},
        {"$set": updates},
    )
    updated = _get_event_for_user(db, user_id, event_id)
    return _format_event(updated)


def confirm_past_calendar_event(
    db: Any,
    user_id: str,
    event_id: str,
    action: str,
    farmer_notes: Optional[str] = None,
) -> Dict[str, Any]:
    """Allow the farmer to confirm a past-stage activity as completed, skipped, or still pending."""
    existing = _get_event_for_user(db, user_id, event_id)
    now = datetime.now(timezone.utc)
    updates: Dict[str, Any] = {"updated_at": now}

    if action == "completed":
        updates.update(
            {
                "status": "completed",
                "farmer_confirmed_pending": False,
                "completed_at": now,
                "skipped_at": None,
            }
        )
    elif action == "skipped":
        updates.update(
            {
                "status": "skipped",
                "farmer_confirmed_pending": False,
                "completed_at": None,
                "skipped_at": now,
            }
        )
    else:
        # "pending" -> farmer confirmed this past activity is still pending -> overdue
        updates.update(
            {
                "status": "overdue",
                "farmer_confirmed_pending": True,
                "completed_at": None,
                "skipped_at": None,
            }
        )

    if farmer_notes is not None and farmer_notes.strip():
        updates["farmer_notes"] = farmer_notes.strip()
    elif existing.get("farmer_notes"):
        updates["farmer_notes"] = existing["farmer_notes"]

    db[CROP_CALENDAR_EVENTS_COLLECTION].update_one(
        {"event_id": event_id, "user_id": user_id},
        {"$set": updates},
    )
    updated = _get_event_for_user(db, user_id, event_id)
    return _format_event(updated)


def delete_calendar_event(db: Any, user_id: str, event_id: str) -> Dict[str, Any]:
    _get_event_for_user(db, user_id, event_id)
    res = db[CROP_CALENDAR_EVENTS_COLLECTION].delete_one(
        {"event_id": event_id, "user_id": user_id}
    )
    return {"deleted": res.deleted_count > 0, "event_id": event_id}


def ask_calendar_assistant(
    db: Any,
    user_id: str,
    crop_id: str,
    payload: CalendarAskRequest,
) -> Dict[str, Any]:
    cal = get_crop_calendar(db, user_id, crop_id)
    crop = cal["crop"]
    events = cal["events"]

    selected_event = None
    if payload.event_id:
        selected_event = next((e for e in events if e["event_id"] == payload.event_id), None)

    upcoming_lines = [
        f"- {e['activity_name']} ({e['growth_stage']}, {e['scheduled_start_date']} to {e['scheduled_end_date']}, status: {e['status']})"
        for e in events
        if e["status"] in ("due_today", "overdue", "upcoming")
    ][:6]

    weather_context = "Weather unavailable."
    if cal["weather_available"] and cal["weather_snapshot"]:
        ws = cal["weather_snapshot"]
        weather_context = (
            f"Location {cal['weather_location']}: {ws.get('temperature_c')}°C, "
            f"{ws.get('condition')}, Humidity {ws.get('humidity')}%, Wind {ws.get('wind_kmh')} km/h."
        )

    event_context = ""
    if selected_event:
        event_context = (
            f"\nFocused Activity: {selected_event['activity_name']} ({selected_event['growth_stage']}, "
            f"{selected_event['scheduled_start_date']} to {selected_event['scheduled_end_date']}). "
            f"Instructions: {selected_event['instructions']} Precautions: {selected_event['precautions']}"
        )

    rag_query = f"{crop['crop_type']} {crop['current_growth_stage']} {payload.question}"
    docs = vector_store.search(rag_query, top_k=4)
    context_docs = list(docs)
    context_docs.insert(
        0,
        {
            "title": f"Crop Calendar Context — {crop['crop_name']} ({crop['crop_type']})",
            "source": "Verified Crop Calendar Schedule",
            "content": (
                f"Crop: {crop['crop_name']} ({crop['crop_type']}, variety: {crop['variety'] or 'Standard'}), "
                f"Planting date: {crop['planting_date']}, Season: {crop['season']}, "
                f"Current stage: {crop['current_growth_stage']}. "
                f"Weather: {weather_context}\n"
                f"Scheduled upcoming/due activities:\n" + ("\n".join(upcoming_lines) or "None")
                + event_context
                + "\nSTRICT RULE: Do NOT invent exact fertilizer quantities (kg/acre) or pesticide dosages. "
                "Keep verified schedule facts distinct from general AI advice."
            ),
        },
    )

    answer = generate_rag_response(
        question=payload.question,
        language=payload.language,
        location=crop.get("field_location", ""),
        context_docs=context_docs,
    )

    refs = [d.get("title") or d.get("source") for d in docs if d.get("title") or d.get("source")]
    return {
        "answer": answer,
        "crop_id": crop_id,
        "crop_name": crop["crop_name"],
        "current_growth_stage": crop["current_growth_stage"],
        "is_ai_generated": True,
        "disclaimer": (
            "AI-generated guidance using Qwen/Qwen3.8-27B and agricultural RAG documents. "
            "Verify chemical dosages and local advisories with an agricultural officer."
        ),
        "references": refs,
    }


def generate_crop_calendar_pdf(
    db: Any,
    user_id: str,
    crop_id: str,
) -> Tuple[Path, str]:
    cal = get_crop_calendar(db, user_id, crop_id)
    farmer = db[USERS_COLLECTION].find_one({"farmer_id": user_id}) or {
        "full_name": "Farmer",
        "farm_location": cal["crop"].get("field_location", ""),
    }
    report_id = f"CAL-{crop_id}-{uuid.uuid4().hex[:4].upper()}"
    pdf_path = generate_calendar_report_pdf(
        report_id=report_id,
        farmer=farmer,
        crop=cal["crop"],
        events=cal["events"],
        weather_advisories=cal.get("weather_advisories", []),
    )
    return pdf_path, report_id
