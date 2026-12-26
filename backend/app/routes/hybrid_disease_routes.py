
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.ai.hybrid_disease_model import hybrid_disease_model
from app.config.database import get_database
from app.config.settings import get_settings
from app.models.analysis import (
    ANALYSES_COLLECTION,
    build_analysis_document,
)
from app.utils.file_handler import validate_and_save_image


router = APIRouter(tags=["Hybrid Disease Detection"])


@router.get("/api/disease-hybrid/models")
def hybrid_model_status():
    return hybrid_disease_model.get_status()


@router.post("/api/disease-hybrid/analyze")
def analyze_hybrid_disease(
    image: UploadFile = File(...),
    db: Any = Depends(get_database),
):
    # 1. Validate and save uploaded image
    saved_path, image_url, rgb_image = validate_and_save_image(image)

    # 2. Run Hybrid prediction
    try:
        result = hybrid_disease_model.predict(rgb_image)

    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Hybrid disease model prediction failed: {str(exc)}",
        ) from exc

    # 3. Determine prediction status
    if result["uncertain"]:
        disease_status = "Uncertain"
    elif "healthy" in result["disease"].lower():
        disease_status = "Healthy"
    else:
        disease_status = "Diseased"

    # 4. Prepare MongoDB document
    settings = get_settings()
    analysis_id = str(uuid.uuid4())

    document = build_analysis_document(
        analysis_id=analysis_id,
        farmer_id=settings.default_farmer_id,
        crop_type=result["crop"],
        plant_part="Leaf",
        uploaded_image_path=image_url,
        detected_disease=result["disease"],
        disease_status=disease_status,
        severity="Unknown",
        confidence_score=result["confidence"],
        visible_symptoms="Not identified by the Hybrid classification model.",
        possible_causes="Not identified by the Hybrid classification model.",
        preventive_measures="Please verify the prediction before taking action.",
        recommended_actions="Consult an agricultural expert if symptoms persist.",
        model_used=result["model_used"],
        raw_label=result["raw_label"],
        top_predictions=result["top_predictions"],
        uncertain=result["uncertain"],
        prediction_note=result["prediction_note"],
        created_at=datetime.now(timezone.utc),
    )

    # 5. Save to MongoDB
    try:
        db[ANALYSES_COLLECTION].insert_one(document)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not save analysis to database: {str(exc)}",
        ) from exc

    # 6. Return API response
    return {
        "analysis_id": analysis_id,
        "crop": result["crop"],
        "part": "Leaf",
        "disease": result["disease"],
        "status": disease_status,
        "severity": "Unknown",
        "confidence": round(result["confidence"] * 100, 2),
        "confidence_score": result["confidence"],
        "uncertain": result["uncertain"],
        "prediction_note": result["prediction_note"],
        "model_used": result["model_used"],
        "image": image_url,
        "top_predictions": result["top_predictions"],
        "created_at": document["created_at"].isoformat(),
    }
