import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import HTTPException, UploadFile, status

from app.ai.disease_model import (
    ModelUnavailableError,
    UnsupportedPlantPartError,
    disease_classifier,
)
from app.config.settings import get_settings
from app.models.analysis import ANALYSES_COLLECTION, build_analysis_document
from app.schemas.analysis_schema import SUPPORTED_CROPS, SUPPORTED_PARTS
from app.utils.file_handler import encode_image_for_db, validate_and_save_image


def format_analysis_response(doc: Dict[str, Any]) -> Dict[str, Any]:
    """Convert a MongoDB `analyses` document into a unified API response."""
    settings = get_settings()
    created_at = doc.get("created_at") or datetime.now(timezone.utc)
    if isinstance(created_at, datetime):
        date_str = created_at.strftime("%Y-%m-%d")
        created_iso = created_at
    else:
        date_str = str(created_at)[:10]
        created_iso = datetime.now(timezone.utc)

    conf_score = float(doc.get("confidence_score", 0.0))
    conf_pct = round(max(0.0, min(1.0, conf_score)) * 100, 1)

    raw_image_path = str(doc.get("uploaded_image_path", ""))
    image_url = (
        f"{settings.backend_url.rstrip('/')}{raw_image_path}"
        if raw_image_path.startswith("/uploads/")
        else raw_image_path
    )

    return {
        # Frontend-compatible keys
        "id": doc["analysis_id"],
        "crop": doc["crop_type"],
        "part": doc["plant_part"],
        "disease": doc["detected_disease"],
        "status": doc["disease_status"],
        "severity": doc.get("severity", "Unknown"),
        "confidence": conf_pct,
        "date": date_str,
        "image": image_url,
        "symptoms": doc.get("visible_symptoms", ""),
        "causes": doc.get("possible_causes", ""),
        "preventive": doc.get("preventive_measures", ""),
        "actions": doc.get("recommended_actions", ""),
        # Canonical backend keys
        "analysis_id": doc["analysis_id"],
        "farmer_id": doc.get("farmer_id", ""),
        "crop_type": doc["crop_type"],
        "plant_part": doc["plant_part"],
        "uploaded_image_path": raw_image_path,
        "detected_disease": doc["detected_disease"],
        "disease_status": doc["disease_status"],
        "confidence_score": round(conf_score, 4),
        "visible_symptoms": doc.get("visible_symptoms", ""),
        "possible_causes": doc.get("possible_causes", ""),
        "preventive_measures": doc.get("preventive_measures", ""),
        "recommended_actions": doc.get("recommended_actions", ""),
        "model_used": doc.get("model_used"),
        "raw_label": doc.get("raw_label"),
        "top_predictions": doc.get("top_predictions", []),
        "possible_conditions": doc.get("possible_conditions", []),
        "uncertain": bool(doc.get("uncertain", False)),
        "confidence_warning": doc.get(
            "confidence_warning",
            (
                "Low confidence – Please upload a clearer image for better results. Visual verification is recommended."
                if doc.get("uncertain")
                else ""
            ),
        ),
        "prediction_note": doc.get("prediction_note", ""),
        "created_at": created_iso,
    }


def _normalize_crop(crop: str) -> str:
    cleaned = crop.strip().title()
    if cleaned not in SUPPORTED_CROPS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "unsupported_crop",
                "message": (
                    f"Crop '{crop}' is not supported. Supported crops: "
                    f"{', '.join(SUPPORTED_CROPS)}."
                ),
            },
        )
    return cleaned


def _normalize_part(plant_part: str) -> str:
    cleaned = plant_part.strip().title()
    if cleaned not in SUPPORTED_PARTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "unsupported_plant_part",
                "message": (
                    f"Plant part '{plant_part}' is not supported. Supported parts: "
                    f"{', '.join(SUPPORTED_PARTS)}."
                ),
            },
        )
    return cleaned


def analyze_plant_image(
    db: Any,
    farmer_id: str,
    upload: UploadFile,
    crop: str,
    plant_part: str,
) -> Dict[str, Any]:
    """Validate upload, run Sarox AgriDetector ONNX inference, persist to MongoDB."""
    norm_crop = _normalize_crop(crop)
    norm_part = _normalize_part(plant_part)

    saved_path, public_url, rgb_image = validate_and_save_image(upload)

    try:
        prediction = disease_classifier.predict(rgb_image, norm_crop, norm_part)
    except UnsupportedPlantPartError as exc:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "error": "unsupported_plant_part_for_model",
                "message": str(exc),
                "supported_parts": list(exc.supported_parts),
            },
        ) from exc
    except ValueError as exc:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "invalid_image_content",
                "message": str(exc),
            },
        ) from exc
    except ModelUnavailableError as exc:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "model_unavailable",
                "message": str(exc),
                "model_id": exc.model_id,
            },
        ) from exc

    analysis_id = f"AV-{uuid.uuid4().hex[:6].upper()}"
    doc = build_analysis_document(
        analysis_id=analysis_id,
        farmer_id=farmer_id,
        crop_type=prediction.get("detected_crop") or norm_crop,
        plant_part=prediction.get("detected_part") or norm_part,
        uploaded_image_path=public_url,
        detected_disease=prediction["detected_disease"],
        disease_status=prediction["disease_status"],
        severity=prediction["severity"],
        confidence_score=prediction["confidence_score"],
        visible_symptoms=prediction["visible_symptoms"],
        possible_causes=prediction["possible_causes"],
        preventive_measures=prediction["preventive_measures"],
        recommended_actions=prediction["recommended_actions"],
        model_used=prediction.get("model_used"),
        raw_label=prediction.get("raw_label"),
        top_predictions=prediction.get("top_predictions"),
        uncertain=prediction.get("uncertain", False),
        prediction_note=prediction.get("prediction_note", ""),
        image_base64=encode_image_for_db(rgb_image),
    )
    doc["possible_conditions"] = prediction.get("possible_conditions", [])
    doc["confidence_warning"] = prediction.get("confidence_warning", "")

    db[ANALYSES_COLLECTION].insert_one(doc)
    return format_analysis_response(doc)


def assess_plant_images(
    uploads: List[UploadFile],
) -> Dict[str, Any]:
    """Validate multiple photos of the same plant and run Sarox assess_plant()."""
    if not uploads:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "no_images", "message": "Provide at least one plant image."},
        )
    if len(uploads) > 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "too_many_images", "message": "Maximum 6 photos per plant assessment."},
        )

    pil_images = []
    saved_paths = []
    try:
        for upload in uploads:
            saved_path, _url, rgb_image = validate_and_save_image(upload)
            saved_paths.append(saved_path)
            pil_images.append(rgb_image)
        return disease_classifier.assess_multiple(pil_images)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "invalid_image_content", "message": str(exc)},
        ) from exc
    except ModelUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error": "model_unavailable", "message": str(exc), "model_id": exc.model_id},
        ) from exc
    finally:
        for p in saved_paths:
            p.unlink(missing_ok=True)


def get_analysis_by_id(db: Any, farmer_id: str, analysis_id: str) -> Dict[str, Any]:
    doc = db[ANALYSES_COLLECTION].find_one(
        {"analysis_id": analysis_id, "farmer_id": farmer_id}
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "analysis_not_found",
                "message": f"Analysis record '{analysis_id}' was not found.",
            },
        )
    return format_analysis_response(doc)
