from typing import Any, Dict


PREFERENCES_COLLECTION = "preferences"


def build_preferences_document(
    farmer_id: str,
    preferred_language: str = "en",
    voice_speed: str = "1",
    weather_notifications: bool = True,
    disease_notifications: bool = True,
    weekly_summary_notifications: bool = False,
) -> Dict[str, Any]:
    """Construct a MongoDB document for the `preferences` collection."""
    return {
        "farmer_id": farmer_id,
        "user_id": farmer_id,
        "preferred_language": preferred_language,
        "voice_speed": str(voice_speed),
        "weather_notifications": bool(weather_notifications),
        "disease_notifications": bool(disease_notifications),
        "weekly_summary_notifications": bool(weekly_summary_notifications),
    }
