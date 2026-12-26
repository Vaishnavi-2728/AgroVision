from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


MonitoringStatus = Literal[
    "Not Monitored",
    "Healthy",
    "Improving",
    "Stable",
    "Worsening",
    "Needs Attention",
]


class CropCreateRequest(BaseModel):
    crop_name: str = Field(..., min_length=1, max_length=120)
    crop_type: str = Field(..., min_length=1, max_length=60)
    variety: str = Field(default="", max_length=120)
    planting_date: str = Field(..., min_length=4, max_length=30)
    field_name: str = Field(..., min_length=1, max_length=120)
    field_location: str = Field(..., min_length=1, max_length=180)
    area_cultivated: str = Field(default="", max_length=80)
    notes: str = Field(default="", max_length=1000)

    @field_validator(
        "crop_name",
        "crop_type",
        "variety",
        "planting_date",
        "field_name",
        "field_location",
        "area_cultivated",
        "notes",
    )
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class CropUpdateRequest(BaseModel):
    crop_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    crop_type: Optional[str] = Field(default=None, min_length=1, max_length=60)
    variety: Optional[str] = Field(default=None, max_length=120)
    planting_date: Optional[str] = Field(default=None, min_length=4, max_length=30)
    field_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    field_location: Optional[str] = Field(default=None, min_length=1, max_length=180)
    area_cultivated: Optional[str] = Field(default=None, max_length=80)
    notes: Optional[str] = Field(default=None, max_length=1000)


class CropResponse(BaseModel):
    crop_id: str
    farmer_id: str
    crop_name: str
    crop_type: str
    variety: str = ""
    planting_date: str
    field_name: str
    field_location: str
    area_cultivated: str = ""
    notes: str = ""
    thumbnail_url: str = ""
    latest_disease: Optional[str] = None
    latest_status: Optional[str] = None
    latest_severity: Optional[str] = None
    latest_confidence: Optional[int] = None
    last_monitored_at: Optional[datetime] = None
    monitoring_status: str = "Not Monitored"
    record_count: int = 0
    created_at: datetime
    updated_at: datetime


class MonitoringRecordResponse(BaseModel):
    record_id: str
    crop_id: str
    user_id: str
    image_url: str
    uploaded_image_path: str
    captured_at: datetime
    analyzed_at: datetime
    crop_name: str
    crop_type: str
    plant_part: str
    detected_disease: str
    disease_status: str
    confidence: int = Field(..., ge=0, le=100)
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    severity: str
    symptoms: str
    possible_causes: str
    preventive_measures: str
    recommendations: str
    analysis_result: Dict[str, Any] = Field(default_factory=dict)
    model_used: Optional[str] = None
    raw_label: Optional[str] = None
    uncertain: bool = False
    prediction_note: str = ""
    change_from_previous: str = ""


class CropDetailResponse(BaseModel):
    crop: CropResponse
    latest_record: Optional[MonitoringRecordResponse] = None


class CropDashboardStats(BaseModel):
    total_crops: int
    crops_requiring_attention: int
    healthy_crops: int
    total_monitoring_records: int
    crops_improving: int
    crops_deteriorating: int


class CropDashboardResponse(BaseModel):
    stats: CropDashboardStats
    crops: List[CropResponse]


class TrendPoint(BaseModel):
    record_id: str
    analyzed_at: datetime
    date_label: str
    detected_disease: str
    disease_status: str
    severity: str
    severity_rank: Optional[int] = None
    confidence: int
    image_url: str


class CropTrendsResponse(BaseModel):
    crop_id: str
    crop_name: str
    crop_type: str
    overall_status: str
    methodology: str
    previous_diagnosis: Optional[str] = None
    current_diagnosis: Optional[str] = None
    previous_severity: Optional[str] = None
    current_severity: Optional[str] = None
    progression_summary: str
    disease_changed: bool = False
    points: List[TrendPoint] = Field(default_factory=list)


class CompareRecordsResponse(BaseModel):
    crop_id: str
    crop_name: str
    previous_record: MonitoringRecordResponse
    latest_record: MonitoringRecordResponse
    severity_comparison: str
    diagnosis_comparison: str
    explanation: str
