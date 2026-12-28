from datetime import datetime, timezone
from typing import Any, Dict, Optional


CROPS_COLLECTION = "crops"
MONITORING_RECORDS_COLLECTION = "monitoring_records"


def build_crop_document(
    crop_id: str,
    farmer_id: str,
    crop_name: str,
    crop_type: str,
    planting_date: str,
    field_name: str,
    field_location: str,
    variety: str = "",
    area_cultivated: str = "",
    notes: str = "",
    created_at: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Construct a MongoDB document for the `crops` collection."""
    now = created_at or datetime.now(timezone.utc)
    return {
        "crop_id": crop_id,
        "farmer_id": farmer_id,
        "user_id": farmer_id,
        "crop_name": crop_name.strip(),
        "crop_type": crop_type.strip(),
        "variety": variety.strip(),
        "planting_date": planting_date.strip(),
        "field_name": field_name.strip(),
        "field_location": field_location.strip(),
        "area_cultivated": area_cultivated.strip(),
        "notes": notes.strip(),
        "thumbnail_url": "",
        "latest_disease": None,
        "latest_status": None,
        "latest_severity": None,
        "latest_confidence": None,
        "last_monitored_at": None,
        "monitoring_status": "Not Monitored",
        "record_count": 0,
        "created_at": now,
        "updated_at": now,
    }


def build_monitoring_record_document(
    record_id: str,
    crop_id: str,
    farmer_id: str,
    crop_name: str,
    crop_type: str,
    plant_part: str,
    uploaded_image_path: str,
    captured_at: datetime,
    analyzed_at: datetime,
    detected_disease: str,
    disease_status: str,
    confidence_score: float,
    severity: str,
    symptoms: str,
    possible_causes: str,
    preventive_measures: str,
    recommendations: str,
    analysis_result: Dict[str, Any],
    change_from_previous: str = "",
    image_base64: Optional[str] = None,
) -> Dict[str, Any]:
    """Construct a MongoDB document for the `monitoring_records` collection."""
    conf_pct = int(round(max(0.0, min(1.0, float(confidence_score))) * 100))
    return {
        "record_id": record_id,
        "crop_id": crop_id,
        "farmer_id": farmer_id,
        "user_id": farmer_id,
        "crop_name": crop_name,
        "crop_type": crop_type,
        "plant_part": plant_part,
        "uploaded_image_path": uploaded_image_path,
        "captured_at": captured_at,
        "analyzed_at": analyzed_at,
        "detected_disease": detected_disease,
        "disease_status": disease_status,
        "confidence": conf_pct,
        "confidence_score": round(float(confidence_score), 4),
        "severity": severity,
        "symptoms": symptoms,
        "possible_causes": possible_causes,
        "preventive_measures": preventive_measures,
        "recommendations": recommendations,
        "analysis_result": analysis_result,
        "model_used": analysis_result.get("model_used"),
        "raw_label": analysis_result.get("raw_label"),
        "uncertain": bool(analysis_result.get("uncertain", False)),
        "prediction_note": analysis_result.get("prediction_note", ""),
        "change_from_previous": change_from_previous,
        "image_base64": image_base64,
    }
