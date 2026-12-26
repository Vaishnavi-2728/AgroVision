from typing import Dict, List

from pydantic import BaseModel


class AdvisoryItem(BaseModel):
    title: str
    description: str


class CurrentWeatherData(BaseModel):
    temp: int
    feelsLike: int
    condition: str
    icon: str
    humidity: int
    windSpeed: int
    rainProb: int
    minTemp: int
    maxTemp: int


class ForecastDay(BaseModel):
    day: str
    date: str
    icon: str
    condition: str
    max: int
    min: int
    rain: int
    hum: int


class WeatherAdvisoryResponse(BaseModel):
    location: str
    shortLocation: str
    current: CurrentWeatherData
    alert: AdvisoryItem
    advisories: Dict[str, AdvisoryItem]
    forecast: List[ForecastDay]
    forecast_days_available: int
    source: str
    note: str = ""
