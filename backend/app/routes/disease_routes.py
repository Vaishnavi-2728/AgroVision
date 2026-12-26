from typing import Any, List

from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.ai.disease_model import disease_classifier
from app.config.database import get_database
from app.schemas.analysis_schema import AnalysisResponse, PlantAssessmentResponse
from app.services.disease_service import (
    analyze_plant_image,
    assess_plant_images,
    get_analysis_by_id,
)
from app.utils.auth import get_current_user_id

router = APIRouter(tags=["Disease Detection"])


@router.get("/api/disease/models")
def list_configured_models() -> dict:
    """Return Sarox AgriDetector status, supported crops, and supported plant parts."""
    return {"model": disease_classifier.get_model_status()}


@router.post("/api/disease-detection/analyze", response_model=AnalysisResponse)
@router.post("/api/disease/analyze", response_model=AnalysisResponse)
def analyze_disease(
    image: UploadFile = File(..., description="JPG or PNG plant image (max 10 MB)"),
    crop: str = Form(..., description="Rice, Tomato, Cotton, Chili, Maize, or Wheat"),
    plant_part: str = Form(default="Leaf", description="Leaf, Stem, Fruit, or Other"),
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Run plant disease classification using Sarox AgriDetector (ONNX Runtime)."""
    return analyze_plant_image(
        db=db,
        farmer_id=current_user_id,
        upload=image,
        crop=crop,
        plant_part=plant_part,
    )


@router.post("/api/disease-detection/assess-plant", response_model=PlantAssessmentResponse)
@router.post("/api/disease/assess-plant", response_model=PlantAssessmentResponse)
def assess_plant(
    images: List[UploadFile] = File(..., description="Up to 6 photos of the same plant"),
    _current_user_id: str = Depends(get_current_user_id),
):
    """Combine multiple photos (e.g. leaf, stem, fruit) of one plant via Sarox assess_plant()."""
    return assess_plant_images(images)


@router.get("/api/disease/{analysis_id}", response_model=AnalysisResponse)
def get_disease_analysis(
    analysis_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Fetch a single plant disease analysis record by ID."""
    return get_analysis_by_id(
        db=db,
        farmer_id=current_user_id,
        analysis_id=analysis_id,
    )
