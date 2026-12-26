from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field


LanguageCode = Literal["en", "te", "hi"]


class NotificationPreferences(BaseModel):
    weatherAlerts: bool = True
    diseaseAlerts: bool = True
    weeklyReports: bool = False


class PreferencesUpdateRequest(BaseModel):
    preferred_language: LanguageCode = "en"
    voice_speed: str = Field(default="1", max_length=16)
    weather_notifications: bool = True
    disease_notifications: bool = True
    weekly_summary_notifications: bool = False


class PreferencesResponse(BaseModel):
    farmer_id: str
    preferred_language: LanguageCode
    voice_speed: str
    weather_notifications: bool
    disease_notifications: bool
    weekly_summary_notifications: bool


class FrontendUserPreferencesPayload(BaseModel):
    """Combined profile + preferences payload used by the React Settings page."""

    name: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default="", max_length=30)
    email: Optional[EmailStr] = None
    location: Optional[str] = Field(default=None, max_length=180)
    farmSize: Optional[str] = Field(default="", max_length=60)
    language: LanguageCode = "en"
    voiceRate: str = Field(default="1", max_length=16)
    notifications: NotificationPreferences = Field(default_factory=NotificationPreferences)


class FrontendUserPreferencesResponse(BaseModel):
    farmer_id: str
    name: str
    phone: str
    email: str
    location: str
    farmSize: str
    language: LanguageCode
    voiceRate: str
    notifications: NotificationPreferences
