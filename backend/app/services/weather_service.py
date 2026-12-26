from collections import Counter, defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List

import httpx
from fastapi import HTTPException, status

from app.config.settings import get_settings


def _map_owm_icon(weather_main: str, description: str) -> str:
    main = weather_main.lower()
    desc = description.lower()
    if "thunder" in main or "heavy" in desc or "shower" in desc:
        return "cloud-showers"
    if "rain" in main or "drizzle" in main:
        return "cloud-rain"
    if "clear" in main:
        return "sun"
    if "few clouds" in desc or "scattered clouds" in desc or "partly" in desc:
        return "cloud-sun"
    if "cloud" in main or "mist" in main or "fog" in main or "haze" in main:
        return "cloud"
    return "cloud-sun"


def _short_location(display_name: str) -> str:
    parts = [p.strip() for p in display_name.split(",") if p.strip()]
    if len(parts) <= 1:
        return display_name
    if parts[1].lower() == "andhra pradesh":
        return f"{parts[0]}, AP"
    return f"{parts[0]}, {parts[1]}"


def _build_advisories(
    current: Dict[str, Any], forecast: List[Dict[str, Any]]
) -> Dict[str, Dict[str, str]]:
    humidity = current["humidity"]
    wind_kmh = current["windSpeed"]
    rain_prob = current["rainProb"]
    tomorrow_rain = forecast[1]["rain"] if len(forecast) > 1 else rain_prob

    # Spray advisory
    if wind_kmh > 15:
        spray = {
            "title": "Spray Advisory: High Wind — Delay Spraying",
            "description": (
                f"Current wind speed is {wind_kmh} km/h, which increases spray drift. "
                "Wait for calmer conditions (<15 km/h), ideally early morning (6:00–8:30 AM)."
            ),
        }
    elif rain_prob >= 50:
        spray = {
            "title": "Spray Advisory: Rain Risk — Postpone Foliar Sprays",
            "description": (
                f"Rain probability is {rain_prob}%. Delay foliar fungicides or insecticides "
                "to avoid wash-off loss."
            ),
        }
    else:
        spray = {
            "title": "Spray Advisory: Favorable Early Morning Window",
            "description": (
                f"Current wind ({wind_kmh} km/h) and rain probability ({rain_prob}%) are suitable "
                "for calm early-morning spraying. Avoid midday heat."
            ),
        }

    # Irrigation advisory
    if max(rain_prob, tomorrow_rain) >= 50:
        irrigation = {
            "title": "Irrigation Advisory: Reduce Watering Before Rain",
            "description": (
                f"Elevated rain probability ({max(rain_prob, tomorrow_rain)}%) expected. "
                "Reduce drip or furrow irrigation duration to prevent root waterlogging."
            ),
        }
    elif current["temp"] >= 33 and humidity < 55:
        irrigation = {
            "title": "Irrigation Advisory: Higher Evaporation Demand",
            "description": (
                f"Warm ({current['temp']}°C) and dry ({humidity}% humidity) weather increases "
                "crop water loss. Irrigate early morning or late evening at root level."
            ),
        }
    else:
        irrigation = {
            "title": "Irrigation Advisory: Maintain Regular Schedule",
            "description": (
                "Current rainfall probability is moderate-to-low. Continue regular soil-moisture-"
                "guided irrigation, preferring drip lines early in the morning."
            ),
        }

    # Humidity & Fungal risk
    if humidity >= 80:
        fungal = {
            "title": "Fungal Risk: High Humidity Alert",
            "description": (
                f"Humidity is {humidity}%. Inspect Rice, Tomato, and Wheat leaves closely for "
                "blast, blight, mildew, or rust symptoms."
            ),
        }
        humidity_adv = {
            "title": "Humidity Advisory: Prolonged Leaf Wetness",
            "description": (
                f"Relative humidity is elevated at {humidity}%. Avoid overhead evening irrigation "
                "and improve canopy airflow where possible."
            ),
        }
    else:
        fungal = {
            "title": "Fungal Risk: Low to Moderate",
            "description": (
                f"Humidity is {humidity}%. Continue routine twice-weekly field scouting and avoid "
                "excessive nitrogen fertilization."
            ),
        }
        humidity_adv = {
            "title": "Humidity Advisory: Within Normal Range",
            "description": f"Current relative humidity is {humidity}%.",
        }

    # Fertilizer advisory
    if max(rain_prob, tomorrow_rain) >= 60:
        fertilizer = {
            "title": "Fertilizer Advisory: Defer Surface Top-Dressing",
            "description": (
                "High chance of rainfall may leach surface-applied urea and soluble nutrients. "
                "Postpone top-dressing until heavy showers pass."
            ),
        }
    else:
        fertilizer = {
            "title": "Fertilizer Advisory: Suitable Conditions",
            "description": (
                "Apply split nutrient doses based on soil-test guidance and water in lightly "
                "when soil is slightly moist."
            ),
        }

    # Rainfall preparation
    if max(rain_prob, tomorrow_rain) >= 50:
        rainfall = {
            "title": "Rainfall Preparation: Check Field Drainage",
            "description": (
                "Clear drainage channels in low-lying vegetable and paddy bunds to prevent "
                "waterlogging and collar rot."
            ),
        }
    else:
        rainfall = {
            "title": "Rainfall Preparation: Dry Conditions Expected",
            "description": "No immediate heavy rainfall risk indicated in the current forecast window.",
        }

    return {
        "spray": spray,
        "irrigation": irrigation,
        "humidity": humidity_adv,
        "fungal_risk": fungal,
        "fertilizer": fertilizer,
        "rainfall": rainfall,
    }


def _fetch_openweather(location: str) -> Dict[str, Any]:
    settings = get_settings()
    api_key = settings.weather_api_key.strip()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "weather_api_not_configured",
                "message": (
                    "WEATHER_API_KEY is not configured in backend/.env. Add an OpenWeatherMap "
                    "API key to fetch live weather and agricultural advisories."
                ),
            },
        )

    base = settings.weather_api_base_url.rstrip("/")
    try:
        with httpx.Client(timeout=10.0) as client:
            geo_resp = client.get(
                f"{base}/geo/1.0/direct",
                params={"q": location, "limit": 1, "appid": api_key},
            )
            geo_resp.raise_for_status()
            geo_results = geo_resp.json()

            if not geo_results:
                # Fallback to direct city name query if comma-separated location wasn't matched
                city_only = location.split(",")[0].strip()
                geo_resp = client.get(
                    f"{base}/geo/1.0/direct",
                    params={"q": city_only, "limit": 1, "appid": api_key},
                )
                geo_resp.raise_for_status()
                geo_results = geo_resp.json()

            if not geo_results:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={
                        "error": "location_not_found",
                        "message": f"Weather location '{location}' could not be geocoded.",
                    },
                )

            place = geo_results[0]
            lat, lon = place["lat"], place["lon"]
            display_parts = [place.get("name"), place.get("state"), place.get("country")]
            full_location = ", ".join(p for p in display_parts if p)

            cur_resp = client.get(
                f"{base}/data/2.5/weather",
                params={"lat": lat, "lon": lon, "units": "metric", "appid": api_key},
            )
            cur_resp.raise_for_status()
            cur_json = cur_resp.json()

            fc_resp = client.get(
                f"{base}/data/2.5/forecast",
                params={"lat": lat, "lon": lon, "units": "metric", "appid": api_key},
            )
            fc_resp.raise_for_status()
            fc_json = fc_resp.json()
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "weather_service_error",
                "message": f"OpenWeatherMap API returned status {exc.response.status_code}.",
            },
        ) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "weather_service_unavailable",
                "message": f"Failed to reach OpenWeatherMap API: {exc}",
            },
        ) from exc

    # Aggregate 3-hourly forecast slots into daily summaries (never fabricating extra days)
    buckets: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for slot in fc_json.get("list", []):
        dt = datetime.fromtimestamp(slot["dt"], tz=timezone.utc)
        buckets[dt.strftime("%Y-%m-%d")].append(slot)

    forecast_days: List[Dict[str, Any]] = []
    for date_key in sorted(buckets.keys())[:7]:
        slots = buckets[date_key]
        dt = datetime.strptime(date_key, "%Y-%m-%d")
        temps_max = [s["main"]["temp_max"] for s in slots]
        temps_min = [s["main"]["temp_min"] for s in slots]
        hums = [s["main"]["humidity"] for s in slots]
        pops = [s.get("pop", 0.0) * 100 for s in slots]
        conditions = Counter(s["weather"][0]["main"] for s in slots if s.get("weather"))
        dominant_main = conditions.most_common(1)[0][0] if conditions else "Clouds"
        rep_slot = slots[len(slots) // 2]
        rep_desc = (
            rep_slot["weather"][0]["description"].title()
            if rep_slot.get("weather")
            else dominant_main
        )
        forecast_days.append(
            {
                "day": dt.strftime("%a"),
                "date": dt.strftime("%b %d"),
                "icon": _map_owm_icon(dominant_main, rep_desc),
                "condition": rep_desc,
                "max": int(round(max(temps_max))),
                "min": int(round(min(temps_min))),
                "rain": int(round(max(pops))),
                "hum": int(round(sum(hums) / len(hums))),
            }
        )

    cur_weather = cur_json["weather"][0] if cur_json.get("weather") else {}
    cur_main = cur_json.get("main", {})
    wind_ms = float(cur_json.get("wind", {}).get("speed", 0.0))
    first_pop = forecast_days[0]["rain"] if forecast_days else 0

    current = {
        "temp": int(round(cur_main.get("temp", 0))),
        "feelsLike": int(round(cur_main.get("feels_like", cur_main.get("temp", 0)))),
        "condition": cur_weather.get("description", cur_weather.get("main", "Unknown")).title(),
        "icon": _map_owm_icon(
            cur_weather.get("main", ""), cur_weather.get("description", "")
        ),
        "humidity": int(round(cur_main.get("humidity", 0))),
        "windSpeed": int(round(wind_ms * 3.6)),
        "rainProb": int(first_pop),
        "minTemp": int(round(cur_main.get("temp_min", cur_main.get("temp", 0)))),
        "maxTemp": int(round(cur_main.get("temp_max", cur_main.get("temp", 0)))),
    }

    advisories = _build_advisories(current, forecast_days)
    days_count = len(forecast_days)
    note = ""
    if days_count < 7:
        note = (
            f"OpenWeatherMap free 5-day/3-hour endpoint returned {days_count} calendar days. "
            "No additional days were fabricated."
        )

    return {
        "location": full_location or location,
        "shortLocation": _short_location(full_location or location),
        "current": current,
        "alert": advisories["fungal_risk"],
        "advisories": advisories,
        "forecast": forecast_days,
        "forecast_days_available": days_count,
        "source": "OpenWeatherMap Live API",
        "note": note,
    }


def get_current_weather(location: str) -> Dict[str, Any]:
    data = _fetch_openweather(location)
    return {
        "location": data["location"],
        "shortLocation": data["shortLocation"],
        "current": data["current"],
        "source": data["source"],
    }


def get_weather_forecast(location: str) -> Dict[str, Any]:
    data = _fetch_openweather(location)
    return {
        "location": data["location"],
        "forecast": data["forecast"],
        "forecast_days_available": data["forecast_days_available"],
        "source": data["source"],
        "note": data["note"],
    }


def get_weather_advisory(location: str) -> Dict[str, Any]:
    return _fetch_openweather(location)
