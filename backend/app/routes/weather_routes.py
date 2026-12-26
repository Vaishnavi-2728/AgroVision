from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config.database import get_optional_database
from app.models.user import USERS_COLLECTION
from app.schemas.weather_schema import WeatherAdvisoryResponse
from app.services.weather_service import (
    get_current_weather,
    get_weather_advisory,
    get_weather_forecast,
)
from app.utils.auth import get_optional_user_id

router = APIRouter(prefix="/api/weather", tags=["Weather Advisory"])


def _resolve_location(location: Optional[str], current_user_id: Optional[str] = None) -> str:
    if location and location.strip():
        return location.strip()
    db = get_optional_database()
    if db is not None and current_user_id:
        user = db[USERS_COLLECTION].find_one({"farmer_id": current_user_id})
        if user and user.get("farm_location"):
            return str(user["farm_location"])
    raise HTTPException(
        status_code=400,
        detail="Location is not specified. Please set your farm location in Settings or provide a location parameter.",
    )


@router.get("/current")
def current_weather(
    location: Optional[str] = Query(default=None, description="City/region name"),
    current_user_id: Optional[str] = Depends(get_optional_user_id),
):
    """Fetch live current weather from OpenWeatherMap."""
    return get_current_weather(_resolve_location(location, current_user_id))


@router.get("/forecast")
def weather_forecast(
    location: Optional[str] = Query(default=None, description="City/region name"),
    current_user_id: Optional[str] = Depends(get_optional_user_id),
):
    """Fetch live multi-day weather forecast from OpenWeatherMap."""
    return get_weather_forecast(_resolve_location(location, current_user_id))


@router.get("/advisory", response_model=WeatherAdvisoryResponse)
def weather_advisory(
    location: Optional[str] = Query(default=None, description="City/region name"),
    current_user_id: Optional[str] = Depends(get_optional_user_id),
):
    """Fetch live weather, forecast, and agricultural advisories."""
    return get_weather_advisory(_resolve_location(location, current_user_id))
