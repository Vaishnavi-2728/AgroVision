from typing import Optional

from fastapi import APIRouter, Query

from app.config.database import get_optional_database
from app.config.settings import get_settings
from app.models.user import USERS_COLLECTION
from app.schemas.weather_schema import WeatherAdvisoryResponse
from app.services.weather_service import (
    get_current_weather,
    get_weather_advisory,
    get_weather_forecast,
)

router = APIRouter(prefix="/api/weather", tags=["Weather Advisory"])


def _resolve_location(location: Optional[str]) -> str:
    if location and location.strip():
        return location.strip()
    db = get_optional_database()
    if db is not None:
        settings = get_settings()
        user = db[USERS_COLLECTION].find_one({"farmer_id": settings.default_farmer_id})
        if user and user.get("farm_location"):
            return str(user["farm_location"])
    return "Kanuru, Andhra Pradesh"


@router.get("/current")
def current_weather(
    location: Optional[str] = Query(default=None, description="City/region name"),
):
    """Fetch live current weather from OpenWeatherMap."""
    return get_current_weather(_resolve_location(location))


@router.get("/forecast")
def weather_forecast(
    location: Optional[str] = Query(default=None, description="City/region name"),
):
    """Fetch live multi-day weather forecast from OpenWeatherMap."""
    return get_weather_forecast(_resolve_location(location))


@router.get("/advisory", response_model=WeatherAdvisoryResponse)
def weather_advisory(
    location: Optional[str] = Query(default=None, description="City/region name"),
):
    """Fetch live weather, forecast, and agricultural advisories."""
    return get_weather_advisory(_resolve_location(location))
