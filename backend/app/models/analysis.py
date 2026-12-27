from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


ANALYSES_COLLECTION = "analyses"


def build_analysis_document(
    analysis_id: str,
    farmer_id: str,
    crop_type: str,
    plant_part: str,
    uploaded_image_path: str,
    detected_disease: str,
    disease_status: str,
    severity: str,
    confidence_score: float,
    visible_symptoms: str,
    possible_causes: str,
    preventive_measures: str,
    recommended_actions: str,
    model_used: Optional[str] = None,
    raw_label: Optional[str] = None,
    top_predictions: Optional[List[Dict[str, Any]]] = None,
    uncertain: bool = False,
    prediction_note: str = "",
    image_base64: Optional[str] = None,
    created_at: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Construct a MongoDB document for the `analyses` collection."""
    return {
        "analysis_id": analysis_id,
        "farmer_id": farmer_id,
        "user_id": farmer_id,
        "crop_type": crop_type,
        "plant_part": plant_part,
        "uploaded_image_path": uploaded_image_path,
        "detected_disease": detected_disease,
        "disease_status": disease_status,
        "severity": severity,
        "confidence_score": round(float(confidence_score), 4),
        "visible_symptoms": visible_symptoms,
        "possible_causes": possible_causes,
        "preventive_measures": preventive_measures,
        "recommended_actions": recommended_actions,
        "model_used": model_used,
        "raw_label": raw_label,
        "top_predictions": top_predictions or [],
        "uncertain": uncertain,
        "prediction_note": prediction_note,
        "image_base64": image_base64,
        "created_at": created_at or datetime.now(timezone.utc),
    }
