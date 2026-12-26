from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


SUPPORTED_CROPS = ("Rice", "Tomato", "Cotton", "Chili", "Maize", "Wheat")
SUPPORTED_PARTS = ("Leaf", "Stem", "Fruit", "Other")

CropType = Literal["Rice", "Tomato", "Cotton", "Chili", "Maize", "Wheat"]
PlantPart = Literal["Leaf", "Stem", "Fruit", "Other"]


class TopPrediction(BaseModel):
    label: str
    display_name: Optional[str] = None
    confidence_score: float = Field(..., ge=0.0, le=1.0)


class AnalysisResponse(BaseModel):
    # Frontend-compatible keys
    id: str
    crop: str
    part: str
    disease: str
    status: str
    severity: str
    confidence: float = Field(..., ge=0, le=100)
    date: str
    image: str
    symptoms: str
    causes: str
    preventive: str
    actions: str

    # Canonical backend / MongoDB keys
    analysis_id: str
    farmer_id: str
    crop_type: str
    plant_part: str
    uploaded_image_path: str
    detected_disease: str
    disease_status: str
    confidence_score: float = Field(..., ge=0.0, le=1.0)
    visible_symptoms: str
    possible_causes: str
    preventive_measures: str
    recommended_actions: str
    model_used: Optional[str] = None
    raw_label: Optional[str] = None
    top_predictions: List[TopPrediction] = Field(default_factory=list)
    possible_conditions: List[TopPrediction] = Field(default_factory=list)
    uncertain: bool = False
    confidence_warning: str = ""
    prediction_note: str = ""
    created_at: datetime


class PlantAssessmentResponse(BaseModel):
    """Multi-image plant-level assessment powered by Sarox assess_plant()."""

    status: str
    message: Optional[str] = None
    crop: Optional[str] = None
    crop_confidence: Optional[float] = None
    photo_agreement: Optional[float] = None
    plant_healthy_probability: Optional[float] = None
    possible_problems: List[Dict[str, Any]] = Field(default_factory=list)
    photos_used: int = 0
    photos_rejected_as_unknown: int = 0
    photos: List[Dict[str, Any]] = Field(default_factory=list)
    model_used: str
    recommended_guidance: Dict[str, str] = Field(default_factory=dict)


class SaveAnalysisRequest(BaseModel):
    """Accepts the record shape posted by the React frontend's Save Analysis button."""

    id: Optional[str] = None
    analysis_id: Optional[str] = None
    crop: Optional[str] = None
    crop_type: Optional[str] = None
    part: Optional[str] = None
    plant_part: Optional[str] = None
    disease: Optional[str] = None
    detected_disease: Optional[str] = None
    status: Optional[str] = None
    disease_status: Optional[str] = None
    severity: str = "Unknown"
    confidence: Optional[float] = Field(default=None, ge=0, le=100)
    confidence_score: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    image: Optional[str] = None
    uploaded_image_path: Optional[str] = None
    symptoms: Optional[str] = None
    visible_symptoms: Optional[str] = None
    causes: Optional[str] = None
    possible_causes: Optional[str] = None
    preventive: Optional[str] = None
    preventive_measures: Optional[str] = None
    actions: Optional[str] = None
    recommended_actions: Optional[str] = None
    date: Optional[str] = None
    model_used: Optional[str] = None
    prediction_note: str = ""
    extra: Optional[Dict[str, Any]] = None
