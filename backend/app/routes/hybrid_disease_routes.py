
import uuid
import logging
from functools import lru_cache
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile

from app.ai.disease_model import disease_classifier
from app.config.database import get_database
from app.config.settings import get_settings
from app.models.analysis import (
    ANALYSES_COLLECTION,
    build_analysis_document,
)
from app.utils.auth import get_current_user_id
from app.utils.file_handler import encode_image_for_db, validate_and_save_image


router = APIRouter(tags=["Hybrid Disease Detection"])
logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_hybrid_disease_model():
    """Load the optional model only when its endpoints are used."""
    try:
        from app.ai.hybrid_disease_model import hybrid_disease_model

        return hybrid_disease_model
    except Exception as exc:
        logger.exception("Hybrid disease model could not be initialized")
        raise HTTPException(
            status_code=503, detail="Hybrid disease model is unavailable."
        ) from exc


@router.get("/api/disease-hybrid/models")
def hybrid_model_status():
    return get_hybrid_disease_model().get_status()


@router.post("/api/disease-hybrid/analyze")
def analyze_hybrid_disease(
    image: UploadFile = File(...),
    crop: Optional[str] = Form(default=None),
    plant_part: str = Form(default="Leaf"),
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    # 1. Validate and save uploaded image
    saved_path, image_url, rgb_image = validate_and_save_image(image)

    # 2. Run Hybrid prediction filtered by crop and plant_part
    hybrid_disease_model = get_hybrid_disease_model()
    try:
        result = hybrid_disease_model.predict(rgb_image, crop=crop, plant_part=plant_part)

    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Hybrid disease model prediction failed: {str(exc)}",
        ) from exc

    # 3. Determine prediction status (never force mismatched crop/part)
    is_healthy = "healthy" in result["disease"].lower()
    if result.get("no_matching_class"):
        disease_status = "No Matching Class"
    elif result["uncertain"]:
        disease_status = "Low Confidence"
    elif is_healthy:
        disease_status = "Healthy"
    else:
        disease_status = "Diseased"

    # 4. Look up verified symptoms/prevention from knowledge base when available
    kb_entry = (
        disease_classifier.catalog.lookup(
            crop=result["crop"],
            raw_class_id=result["raw_label"],
            condition=result["disease"],
        )
        if result.get("raw_label")
        else None
    )
    symptoms = (
        result["confidence_warning"]
        if result.get("no_matching_class")
        else (
            kb_entry["visible_symptoms"]
            if kb_entry
            else f"Top predicted class is {result['crop']} – {result['disease']}."
        )
    )
    causes = (
        kb_entry["possible_causes"]
        if kb_entry
        else (
            result["prediction_note"]
            if result.get("no_matching_class")
            else "Refer to local plant pathology guidance for crop-specific cause verification."
        )
    )
    preventive = (
        kb_entry["preventive_measures"]
        if kb_entry
        else "Maintain field hygiene, proper spacing, and balanced irrigation; verify visually before treatment."
    )
    actions = (
        kb_entry["recommended_actions"]
        if kb_entry
        else "Consult an agricultural extension officer for visual confirmation before spraying."
    )
    severity = (
        "Unknown"
        if result.get("no_matching_class")
        else (
            kb_entry.get("severity", "Low" if is_healthy else "Moderate")
            if kb_entry
            else ("Low" if is_healthy else "Moderate")
        )
    )

    # 5. Prepare MongoDB document
    settings = get_settings()
    analysis_id = str(uuid.uuid4())

    document = build_analysis_document(
        analysis_id=analysis_id,
        farmer_id=current_user_id,
        crop_type=result["crop"],
        plant_part="Leaf",
        uploaded_image_path=image_url,
        detected_disease=result["disease"],
        disease_status=disease_status,
        severity=severity,
        confidence_score=result["confidence"],
        visible_symptoms=symptoms,
        possible_causes=causes,
        preventive_measures=preventive,
        recommended_actions=actions,
        model_used=result["model_used"],
        raw_label=result["raw_label"],
        top_predictions=result["top_predictions"],
        image_base64=encode_image_for_db(rgb_image),
        uncertain=result["uncertain"],
        prediction_note=result["prediction_note"],
        created_at=datetime.now(timezone.utc),
    )

    # 6. Save to MongoDB
    try:
        db[ANALYSES_COLLECTION].insert_one(document)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not save analysis to database: {str(exc)}",
        ) from exc

    public_image_url = (
        f"{settings.backend_url.rstrip('/')}{image_url}"
        if str(image_url).startswith("/uploads/")
        else image_url
    )

    # 7. Return API response
    return {
        "id": analysis_id,
        "analysis_id": analysis_id,
        "crop": result["crop"],
        "part": plant_part,
        "disease": result["disease"],
        "status": disease_status,
        "severity": severity,
        "confidence": round(result["confidence"] * 100, 1),
        "confidence_score": result["confidence"],
        "uncertain": result["uncertain"],
        "confidence_warning": result.get("confidence_warning", ""),
        "prediction_note": result["prediction_note"],
        "model_used": result["model_used"],
        "raw_label": result["raw_label"],
        "image": public_image_url,
        "symptoms": symptoms,
        "causes": causes,
        "preventive": preventive,
        "actions": actions,
        "top_predictions": result["top_predictions"][:3],
        "created_at": document["created_at"].isoformat(),
    }
