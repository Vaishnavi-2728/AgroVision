from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class UserProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=120)
    phone_number: str = Field(default="", max_length=30)
    email: EmailStr
    farm_location: str = Field(..., min_length=1, max_length=180)
    farm_size: str = Field(default="", max_length=60)

    @field_validator("full_name", "farm_location", "phone_number", "farm_size")
    @classmethod
    def strip_whitespace(cls, value: str) -> str:
        return value.strip()


class UserProfileResponse(BaseModel):
    farmer_id: str
    full_name: str
    phone_number: str = ""
    email: Optional[str] = None
    farm_location: str = ""
    farm_size: str = ""
    created_at: Optional[datetime] = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=256)
    new_password: str = Field(..., min_length=6, max_length=256)
