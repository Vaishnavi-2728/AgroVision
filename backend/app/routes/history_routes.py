import math
from typing import Any, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from app.config.database import get_database
from app.config.settings import get_settings
from app.models.user import USERS_COLLECTION
from app.schemas.analysis_schema import AnalysisResponse, SaveAnalysisRequest
from app.services.disease_service import get_analysis_by_id
from app.services.history_service import (
    delete_analysis,
    get_dashboard_summary,
    list_analyses,
    save_analysis_from_frontend,
)
from app.services.weather_service import get_weather_advisory

router = APIRouter(tags=["History & Dashboard"])


@router.get("/api/dashboard")
def dashboard_overview(
    db: Any = Depends(get_database),
):
    """Return aggregated statistics from MongoDB, recent analyses, and live weather."""
    settings = get_settings()
    farmer_id = settings.default_farmer_id
    user = db[USERS_COLLECTION].find_one({"farmer_id": farmer_id}) or {}
    location = user.get("farm_location") or "Kanuru, Andhra Pradesh"

    weather_data = None
    weather_error = None
    try:
        weather_data = get_weather_advisory(location)
    except HTTPException as exc:
        weather_error = exc.detail

    summary = get_dashboard_summary(db=db, farmer_id=farmer_id, weather_data=weather_data)
    if weather_error:
        summary["weather_error"] = weather_error
    return summary


@router.get("/api/history", response_model=List[AnalysisResponse])
def get_history(
    response: Response,
    crop: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    date: Optional[str] = Query(default=None, description="YYYY-MM-DD"),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=200),
    db: Any = Depends(get_database),
):
    """
    Return saved analysis records as a JSON array (compatible with the React frontend)
    with pagination metadata exposed via X-* response headers.
    """
    settings = get_settings()
    items, total = list_analyses(
        db=db,
        farmer_id=settings.default_farmer_id,
        crop=crop,
        disease_status=status,
        date=date,
        search=search,
        page=page,
        limit=limit,
    )
    total_pages = max(1, math.ceil(total / limit)) if total else 1
    response.headers["X-Total-Count"] = str(total)
    response.headers["X-Page"] = str(page)
    response.headers["X-Limit"] = str(limit)
    response.headers["X-Total-Pages"] = str(total_pages)
    return items


@router.post("/api/history", response_model=AnalysisResponse)
def save_history_record(
    payload: SaveAnalysisRequest,
    db: Any = Depends(get_database),
):
    """Save or confirm persistence of an analysis record from the frontend."""
    settings = get_settings()
    return save_analysis_from_frontend(
        db=db,
        farmer_id=settings.default_farmer_id,
        payload=payload,
    )


@router.get("/api/history/{analysis_id}", response_model=AnalysisResponse)
def get_history_item(
    analysis_id: str,
    db: Any = Depends(get_database),
):
    """Retrieve full details for a single saved analysis record."""
    settings = get_settings()
    return get_analysis_by_id(
        db=db,
        farmer_id=settings.default_farmer_id,
        analysis_id=analysis_id,
    )


@router.delete("/api/history/{analysis_id}")
def delete_history_item(
    analysis_id: str,
    db: Any = Depends(get_database),
):
    """Delete an analysis record and its uploaded file (if local)."""
    settings = get_settings()
    return delete_analysis(
        db=db,
        farmer_id=settings.default_farmer_id,
        analysis_id=analysis_id,
    )
