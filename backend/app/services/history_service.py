import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from pymongo import DESCENDING

from app.config.settings import get_settings
from app.models.analysis import ANALYSES_COLLECTION, build_analysis_document
from app.schemas.analysis_schema import SaveAnalysisRequest
from app.services.disease_service import format_analysis_response


def list_analyses(
    db: Any,
    farmer_id: str,
    crop: Optional[str] = None,
    disease_status: Optional[str] = None,
    date: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
) -> Tuple[List[Dict[str, Any]], int]:
    """Retrieve paginated, filtered analysis records from MongoDB."""
    query: Dict[str, Any] = {"farmer_id": farmer_id}

    if crop and crop.lower() != "all":
        query["crop_type"] = {"$regex": f"^{re.escape(crop.strip())}$", "$options": "i"}

    if disease_status and disease_status.lower() != "all":
        query["disease_status"] = {
            "$regex": f"^{re.escape(disease_status.strip())}$",
            "$options": "i",
        }

    if date:
        try:
            start = datetime.strptime(date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
            end = start + timedelta(days=1)
            query["created_at"] = {"$gte": start, "$lt": end}
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"error": "invalid_date", "message": "Date must use YYYY-MM-DD format."},
            ) from exc

    if search and search.strip():
        pattern = re.escape(search.strip())
        query["$or"] = [
            {"crop_type": {"$regex": pattern, "$options": "i"}},
            {"detected_disease": {"$regex": pattern, "$options": "i"}},
            {"analysis_id": {"$regex": pattern, "$options": "i"}},
        ]

    collection = db[ANALYSES_COLLECTION]
    total = collection.count_documents(query)
    skip = max(0, (page - 1) * limit)
    docs = list(collection.find(query).sort("created_at", DESCENDING).skip(skip).limit(limit))
    return [format_analysis_response(doc) for doc in docs], total


def save_analysis_from_frontend(
    db: Any, farmer_id: str, payload: SaveAnalysisRequest
) -> Dict[str, Any]:
    """Upsert an analysis record posted by the frontend's Save Analysis action."""
    analysis_id = (
        payload.analysis_id
        or payload.id
        or f"AV-{uuid.uuid4().hex[:6].upper()}"
    )
    existing = db[ANALYSES_COLLECTION].find_one(
        {"analysis_id": analysis_id, "farmer_id": farmer_id}
    )
    if existing:
        return format_analysis_response(existing)

    conf_score = (
        payload.confidence_score
        if payload.confidence_score is not None
        else ((payload.confidence or 0.0) / 100.0)
    )
    created_at = datetime.now(timezone.utc)
    if payload.date:
        try:
            created_at = datetime.strptime(payload.date, "%Y-%m-%d").replace(
                tzinfo=timezone.utc
            )
        except ValueError:
            pass

    doc = build_analysis_document(
        analysis_id=analysis_id,
        farmer_id=farmer_id,
        crop_type=payload.crop_type or payload.crop or "Unknown",
        plant_part=payload.plant_part or payload.part or "Leaf",
        uploaded_image_path=payload.uploaded_image_path or payload.image or "",
        detected_disease=payload.detected_disease or payload.disease or "Unknown",
        disease_status=payload.disease_status or payload.status or "Uncertain",
        severity=payload.severity,
        confidence_score=conf_score,
        visible_symptoms=payload.visible_symptoms or payload.symptoms or "",
        possible_causes=payload.possible_causes or payload.causes or "",
        preventive_measures=payload.preventive_measures or payload.preventive or "",
        recommended_actions=payload.recommended_actions or payload.actions or "",
        model_used=payload.model_used,
        prediction_note=payload.prediction_note,
        created_at=created_at,
    )
    db[ANALYSES_COLLECTION].insert_one(doc)
    return format_analysis_response(doc)


def delete_analysis(db: Any, farmer_id: str, analysis_id: str) -> Dict[str, Any]:
    doc = db[ANALYSES_COLLECTION].find_one_and_delete(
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

    img_path = doc.get("uploaded_image_path", "")
    if isinstance(img_path, str) and img_path.startswith("/uploads/"):
        settings = get_settings()
        candidate = settings.upload_path / Path(img_path).name
        if settings.upload_path.resolve() in candidate.resolve().parents:
            candidate.unlink(missing_ok=True)

    return {"deleted": True, "analysis_id": analysis_id}


def get_dashboard_summary(db: Any, farmer_id: str, weather_data: Any = None) -> Dict[str, Any]:
    """Compute real aggregated dashboard statistics directly from MongoDB."""
    collection = db[ANALYSES_COLLECTION]
    total = collection.count_documents({"farmer_id": farmer_id})
    healthy = collection.count_documents(
        {"farmer_id": farmer_id, "disease_status": "Healthy"}
    )
    diseased = collection.count_documents(
        {"farmer_id": farmer_id, "disease_status": "Diseased"}
    )
    recent_docs = list(
        collection.find({"farmer_id": farmer_id}).sort("created_at", DESCENDING).limit(5)
    )
    return {
        "total_analyses": total,
        "healthy_plants": healthy,
        "disease_detections": diseased,
        "recent_activity": [format_analysis_response(d) for d in recent_docs],
        "weather_summary": weather_data,
    }
