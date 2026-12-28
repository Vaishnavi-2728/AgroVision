import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, UploadFile, status
from pymongo import ASCENDING, DESCENDING

from app.ai.disease_model import (
    ModelUnavailableError,
    UnsupportedPlantPartError,
    disease_classifier,
)
from app.config.settings import get_settings
from app.models.crop_monitoring import (
    CROPS_COLLECTION,
    MONITORING_RECORDS_COLLECTION,
    build_crop_document,
    build_monitoring_record_document,
)
from app.models.user import USERS_COLLECTION
from app.schemas.analysis_schema import SUPPORTED_CROPS
from app.schemas.crop_monitoring_schema import CropCreateRequest, CropUpdateRequest
from app.services.disease_service import _normalize_crop, _normalize_part
from app.utils.file_handler import encode_image_for_db, validate_and_save_image
from app.utils.pdf_generator import generate_crop_monitoring_pdf


SEVERITY_RANK: Dict[str, Optional[int]] = {
    "None": 0,
    "Low": 0,
    "Moderate": 1,
    "High": 2,
    "Critical": 3,
    "Unknown": None,
}


def _resolve_image_url(raw_path: str) -> str:
    settings = get_settings()
    if raw_path.startswith("/uploads/"):
        return f"{settings.backend_url.rstrip('/')}{raw_path}"
    return raw_path


def _format_crop(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "crop_id": doc["crop_id"],
        "farmer_id": doc.get("farmer_id", ""),
        "crop_name": doc["crop_name"],
        "crop_type": doc["crop_type"],
        "variety": doc.get("variety", ""),
        "planting_date": doc.get("planting_date", ""),
        "field_name": doc.get("field_name", ""),
        "field_location": doc.get("field_location", ""),
        "area_cultivated": doc.get("area_cultivated", ""),
        "notes": doc.get("notes", ""),
        "thumbnail_url": _resolve_image_url(str(doc.get("thumbnail_url", ""))),
        "latest_disease": doc.get("latest_disease"),
        "latest_status": doc.get("latest_status"),
        "latest_severity": doc.get("latest_severity"),
        "latest_confidence": doc.get("latest_confidence"),
        "last_monitored_at": doc.get("last_monitored_at"),
        "monitoring_status": doc.get("monitoring_status", "Not Monitored"),
        "record_count": int(doc.get("record_count", 0)),
        "created_at": doc.get("created_at") or datetime.now(timezone.utc),
        "updated_at": doc.get("updated_at") or datetime.now(timezone.utc),
    }


def _format_monitoring_record(doc: Dict[str, Any]) -> Dict[str, Any]:
    raw_path = str(doc.get("uploaded_image_path", ""))
    return {
        "record_id": doc["record_id"],
        "crop_id": doc["crop_id"],
        "user_id": doc.get("user_id") or doc.get("farmer_id", ""),
        "image_url": _resolve_image_url(raw_path),
        "uploaded_image_path": raw_path,
        "captured_at": doc.get("captured_at") or doc.get("analyzed_at"),
        "analyzed_at": doc.get("analyzed_at"),
        "crop_name": doc.get("crop_name", ""),
        "crop_type": doc.get("crop_type", ""),
        "plant_part": doc.get("plant_part", "Leaf"),
        "detected_disease": doc.get("detected_disease", ""),
        "disease_status": doc.get("disease_status", "Uncertain"),
        "confidence": int(doc.get("confidence", 0)),
        "confidence_score": float(doc.get("confidence_score", 0.0)),
        "severity": doc.get("severity", "Unknown"),
        "symptoms": doc.get("symptoms", ""),
        "possible_causes": doc.get("possible_causes", ""),
        "preventive_measures": doc.get("preventive_measures", ""),
        "recommendations": doc.get("recommendations", ""),
        "analysis_result": doc.get("analysis_result", {}),
        "model_used": doc.get("model_used"),
        "raw_label": doc.get("raw_label"),
        "uncertain": bool(doc.get("uncertain", False)),
        "prediction_note": doc.get("prediction_note", ""),
        "change_from_previous": doc.get("change_from_previous", ""),
    }


def _get_crop_doc_or_404(db: Any, farmer_id: str, crop_id: str) -> Dict[str, Any]:
    doc = db[CROPS_COLLECTION].find_one({"crop_id": crop_id, "farmer_id": farmer_id})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "crop_not_found",
                "message": f"Registered crop '{crop_id}' was not found.",
            },
        )
    return doc


def _severity_rank(record: Dict[str, Any]) -> Optional[int]:
    if record.get("disease_status") == "Healthy":
        return 0
    if record.get("disease_status") in ("Uncertain", "Unknown"):
        return None
    return SEVERITY_RANK.get(str(record.get("severity", "Unknown")), None)


def _compute_pair_comparison(
    previous: Dict[str, Any], latest: Dict[str, Any]
) -> Tuple[str, str, str, str, bool]:
    """
    Compare two chronological records (previous -> latest) without fabricating
    numeric health scores from AI prediction confidence.

    Returns: (overall_status, severity_comparison, diagnosis_comparison, explanation, disease_changed)
    """
    prev_disease = previous.get("detected_disease", "Unknown")
    curr_disease = latest.get("detected_disease", "Unknown")
    prev_status = previous.get("disease_status", "Uncertain")
    curr_status = latest.get("disease_status", "Uncertain")
    prev_sev = previous.get("severity", "Unknown")
    curr_sev = latest.get("severity", "Unknown")

    prev_rank = _severity_rank(previous)
    curr_rank = _severity_rank(latest)

    disease_changed = (
        prev_disease.lower() != curr_disease.lower()
        and prev_status not in ("Uncertain", "Unknown")
        and curr_status not in ("Uncertain", "Unknown")
    )

    diagnosis_comparison = f"{prev_disease} ({prev_status}) → {curr_disease} ({curr_status})"
    severity_comparison = f"{prev_sev} → {curr_sev}"

    if curr_status in ("Uncertain", "Unknown") or prev_status in ("Uncertain", "Unknown"):
        return (
            "Needs Attention",
            severity_comparison,
            diagnosis_comparison,
            (
                "One or both scans returned an Uncertain/Unknown result. Capture a clear daylight "
                "photo before concluding whether the crop improved or worsened."
            ),
            False,
        )

    if prev_status == "Healthy" and curr_status == "Healthy":
        return (
            "Healthy",
            severity_comparison,
            diagnosis_comparison,
            "Both scans indicate healthy foliage with no active disease detected.",
            False,
        )

    if prev_status == "Diseased" and curr_status == "Healthy":
        return (
            "Improving",
            severity_comparison,
            diagnosis_comparison,
            (
                f"Previous scan detected {prev_disease} ({prev_sev} severity); latest scan indicates "
                "Healthy tissue. Continue scouting to confirm sustained recovery."
            ),
            True,
        )

    if prev_status == "Healthy" and curr_status == "Diseased":
        return (
            "Worsening",
            severity_comparison,
            diagnosis_comparison,
            (
                f"Crop transitioned from Healthy to {curr_disease} ({curr_sev} severity). "
                "Promptly inspect the field and follow the latest recommendations."
            ),
            True,
        )

    # Both Diseased
    if disease_changed:
        return (
            "Needs Attention",
            severity_comparison,
            diagnosis_comparison,
            (
                f"Detected condition changed from {prev_disease} ({prev_sev}) to {curr_disease} "
                f"({curr_sev}). Because the identified condition changed, do not assume recovery; "
                "inspect the plot for new or co-occurring infections."
            ),
            True,
        )

    if prev_rank is not None and curr_rank is not None:
        if curr_rank < prev_rank:
            return (
                "Improving",
                severity_comparison,
                diagnosis_comparison,
                (
                    f"{curr_disease} severity category decreased from {prev_sev} to {curr_sev} "
                    "based on mapped disease severity."
                ),
                False,
            )
        if curr_rank > prev_rank:
            return (
                "Worsening",
                severity_comparison,
                diagnosis_comparison,
                (
                    f"{curr_disease} severity category increased from {prev_sev} to {curr_sev}."
                ),
                False,
            )
        return (
            "Stable",
            severity_comparison,
            diagnosis_comparison,
            (
                f"{curr_disease} remains at {curr_sev} severity across both scans. "
                "Continue scheduled treatment and monitoring."
            ),
            False,
        )

    return (
        "Needs Attention",
        severity_comparison,
        diagnosis_comparison,
        "Severity category could not be ranked for one of the scans; manual inspection advised.",
        disease_changed,
    )


def _derive_overall_status(records_newest_first: List[Dict[str, Any]]) -> Tuple[str, str, bool]:
    """Derive overall monitoring status from chronological history."""
    if not records_newest_first:
        return "Not Monitored", "No monitoring scans recorded yet.", False

    latest = records_newest_first[0]
    if len(records_newest_first) == 1:
        status_val = latest.get("disease_status", "Uncertain")
        disease = latest.get("detected_disease", "Unknown")
        sev = latest.get("severity", "Unknown")
        if status_val == "Healthy":
            return "Healthy", f"Baseline scan shows Healthy crop ({disease}).", False
        return (
            "Needs Attention",
            f"Baseline scan detected {disease} ({sev} severity). Add follow-up scans to track progression.",
            False,
        )

    previous = records_newest_first[1]
    overall, _sev_cmp, _diag_cmp, explanation, changed = _compute_pair_comparison(
        previous, latest
    )
    return overall, explanation, changed


def create_crop(db: Any, farmer_id: str, payload: CropCreateRequest) -> Dict[str, Any]:
    norm_crop_type = _normalize_crop(payload.crop_type)
    crop_id = f"CRP-{uuid.uuid4().hex[:6].upper()}"
    doc = build_crop_document(
        crop_id=crop_id,
        farmer_id=farmer_id,
        crop_name=payload.crop_name,
        crop_type=norm_crop_type,
        planting_date=payload.planting_date,
        field_name=payload.field_name,
        field_location=payload.field_location,
        variety=payload.variety,
        area_cultivated=payload.area_cultivated,
        notes=payload.notes,
    )
    db[CROPS_COLLECTION].insert_one(doc)
    try:
        from app.services.crop_calendar_service import generate_calendar_for_crop

        if payload.planting_date and payload.field_location:
            generate_calendar_for_crop(db=db, user_id=farmer_id, crop_id=crop_id)
    except Exception:
        # Keep crop registration resilient even if optional calendar generation cannot run yet
        pass
    return _format_crop(doc)


def list_crops(db: Any, farmer_id: str) -> List[Dict[str, Any]]:
    docs = list(
        db[CROPS_COLLECTION]
        .find({"farmer_id": farmer_id})
        .sort("created_at", DESCENDING)
    )
    return [_format_crop(d) for d in docs]


def get_crop_dashboard(db: Any, farmer_id: str) -> Dict[str, Any]:
    crops = list_crops(db, farmer_id)
    total_records = db[MONITORING_RECORDS_COLLECTION].count_documents({"farmer_id": farmer_id})
    attention_statuses = {"Worsening", "Needs Attention"}

    stats = {
        "total_crops": len(crops),
        "crops_requiring_attention": sum(
            1 for c in crops if c["monitoring_status"] in attention_statuses
        ),
        "healthy_crops": sum(1 for c in crops if c["monitoring_status"] == "Healthy"),
        "total_monitoring_records": total_records,
        "crops_improving": sum(1 for c in crops if c["monitoring_status"] == "Improving"),
        "crops_deteriorating": sum(1 for c in crops if c["monitoring_status"] == "Worsening"),
    }
    return {"stats": stats, "crops": crops}


def get_crop_detail(db: Any, farmer_id: str, crop_id: str) -> Dict[str, Any]:
    crop_doc = _get_crop_doc_or_404(db, farmer_id, crop_id)
    latest_doc = list(
        db[MONITORING_RECORDS_COLLECTION]
        .find({"crop_id": crop_id, "farmer_id": farmer_id})
        .sort("analyzed_at", DESCENDING)
        .limit(1)
    )
    return {
        "crop": _format_crop(crop_doc),
        "latest_record": _format_monitoring_record(latest_doc[0]) if latest_doc else None,
    }


def update_crop(
    db: Any, farmer_id: str, crop_id: str, payload: CropUpdateRequest
) -> Dict[str, Any]:
    _get_crop_doc_or_404(db, farmer_id, crop_id)
    updates: Dict[str, Any] = {"updated_at": datetime.now(timezone.utc)}

    data = payload.model_dump(exclude_none=True)
    if "crop_type" in data:
        data["crop_type"] = _normalize_crop(data["crop_type"])
    for k, v in data.items():
        updates[k] = v.strip() if isinstance(v, str) else v

    db[CROPS_COLLECTION].update_one(
        {"crop_id": crop_id, "farmer_id": farmer_id},
        {"$set": updates},
    )
    updated = _get_crop_doc_or_404(db, farmer_id, crop_id)
    if any(k in updates for k in ("planting_date", "crop_type", "variety", "field_location")):
        try:
            from app.models.crop_calendar import CROP_CALENDAR_EVENTS_COLLECTION
            from app.schemas.crop_calendar_schema import CalendarGenerateRequest
            from app.services.crop_calendar_service import generate_calendar_for_crop

            has_cal = db[CROP_CALENDAR_EVENTS_COLLECTION].find_one(
                {"crop_id": crop_id, "user_id": farmer_id}, {"_id": 1}
            )
            if has_cal:
                generate_calendar_for_crop(
                    db=db,
                    user_id=farmer_id,
                    crop_id=crop_id,
                    payload=CalendarGenerateRequest(regenerate=True),
                )
        except Exception:
            pass
    return _format_crop(updated)


def delete_crop(db: Any, farmer_id: str, crop_id: str) -> Dict[str, Any]:
    _get_crop_doc_or_404(db, farmer_id, crop_id)
    records = list(
        db[MONITORING_RECORDS_COLLECTION].find(
            {"crop_id": crop_id, "farmer_id": farmer_id}
        )
    )

    settings = get_settings()
    for rec in records:
        raw_path = str(rec.get("uploaded_image_path", ""))
        if raw_path.startswith("/uploads/"):
            candidate = settings.upload_path / Path(raw_path).name
            if settings.upload_path.resolve() in candidate.resolve().parents:
                candidate.unlink(missing_ok=True)

    db[MONITORING_RECORDS_COLLECTION].delete_many(
        {"crop_id": crop_id, "farmer_id": farmer_id}
    )
    from app.models.crop_calendar import CROP_CALENDAR_EVENTS_COLLECTION

    db[CROP_CALENDAR_EVENTS_COLLECTION].delete_many(
        {"crop_id": crop_id, "$or": [{"user_id": farmer_id}, {"farmer_id": farmer_id}]}
    )
    db[CROPS_COLLECTION].delete_one({"crop_id": crop_id, "farmer_id": farmer_id})
    return {
        "deleted": True,
        "crop_id": crop_id,
        "records_deleted": len(records),
    }


def add_monitoring_record(
    db: Any,
    farmer_id: str,
    crop_id: str,
    upload: UploadFile,
    plant_part: str = "Leaf",
    captured_at_raw: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Validate uploaded image, run existing Sarox AgriDetector ONNX pipeline,
    save monitoring record in MongoDB, and update parent crop summary & trend status.
    """
    crop_doc = _get_crop_doc_or_404(db, farmer_id, crop_id)
    norm_crop = _normalize_crop(crop_doc["crop_type"])
    norm_part = _normalize_part(plant_part)

    analyzed_at = datetime.now(timezone.utc)
    captured_at = analyzed_at
    if captured_at_raw and captured_at_raw.strip():
        try:
            parsed = datetime.fromisoformat(captured_at_raw.strip().replace("Z", "+00:00"))
            captured_at = parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
        except ValueError:
            try:
                captured_at = datetime.strptime(
                    captured_at_raw.strip()[:10], "%Y-%m-%d"
                ).replace(tzinfo=timezone.utc)
            except ValueError as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "error": "invalid_captured_at",
                        "message": "captured_at must be an ISO timestamp or YYYY-MM-DD date.",
                    },
                ) from exc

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
            detail={"error": "invalid_image_content", "message": str(exc)},
        ) from exc
    except ModelUnavailableError as exc:
        saved_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error": "model_unavailable", "message": str(exc)},
        ) from exc

    existing_records = list(
        db[MONITORING_RECORDS_COLLECTION]
        .find({"crop_id": crop_id, "farmer_id": farmer_id})
        .sort("analyzed_at", DESCENDING)
    )

    record_id = f"MON-{uuid.uuid4().hex[:6].upper()}"
    new_doc = build_monitoring_record_document(
        record_id=record_id,
        crop_id=crop_id,
        farmer_id=farmer_id,
        crop_name=crop_doc["crop_name"],
        crop_type=norm_crop,
        plant_part=prediction.get("detected_part") or norm_part,
        uploaded_image_path=public_url,
        captured_at=captured_at,
        analyzed_at=analyzed_at,
        detected_disease=prediction["detected_disease"],
        disease_status=prediction["disease_status"],
        confidence_score=prediction["confidence_score"],
        severity=prediction["severity"],
        symptoms=prediction["visible_symptoms"],
        possible_causes=prediction["possible_causes"],
        preventive_measures=prediction["preventive_measures"],
        recommendations=prediction["recommended_actions"],
        analysis_result=prediction,
        image_base64=encode_image_for_db(rgb_image),
    )

    if existing_records:
        _status, _sev_cmp, _diag_cmp, change_text, _changed = _compute_pair_comparison(
            existing_records[0], new_doc
        )
        new_doc["change_from_previous"] = change_text
    else:
        new_doc["change_from_previous"] = "Baseline monitoring scan recorded."

    db[MONITORING_RECORDS_COLLECTION].insert_one(new_doc)

    # Recompute overall crop monitoring status
    all_records = [new_doc] + existing_records
    overall_status, _summary, _changed = _derive_overall_status(all_records)

    db[CROPS_COLLECTION].update_one(
        {"crop_id": crop_id, "farmer_id": farmer_id},
        {
            "$set": {
                "thumbnail_url": public_url,
                "latest_disease": new_doc["detected_disease"],
                "latest_status": new_doc["disease_status"],
                "latest_severity": new_doc["severity"],
                "latest_confidence": new_doc["confidence"],
                "last_monitored_at": analyzed_at,
                "monitoring_status": overall_status,
                "record_count": len(all_records),
                "updated_at": analyzed_at,
            }
        },
    )

    return _format_monitoring_record(new_doc)


def get_crop_history(db: Any, farmer_id: str, crop_id: str) -> List[Dict[str, Any]]:
    _get_crop_doc_or_404(db, farmer_id, crop_id)
    docs = list(
        db[MONITORING_RECORDS_COLLECTION]
        .find({"crop_id": crop_id, "farmer_id": farmer_id})
        .sort("analyzed_at", DESCENDING)
    )
    return [_format_monitoring_record(d) for d in docs]


def get_crop_trends(db: Any, farmer_id: str, crop_id: str) -> Dict[str, Any]:
    crop_doc = _get_crop_doc_or_404(db, farmer_id, crop_id)
    newest_first = list(
        db[MONITORING_RECORDS_COLLECTION]
        .find({"crop_id": crop_id, "farmer_id": farmer_id})
        .sort("analyzed_at", DESCENDING)
    )
    chronological = list(reversed(newest_first))

    overall_status, progression_summary, disease_changed = _derive_overall_status(
        newest_first
    )

    previous_diag = (
        f"{newest_first[1]['detected_disease']} ({newest_first[1]['disease_status']})"
        if len(newest_first) >= 2
        else None
    )
    current_diag = (
        f"{newest_first[0]['detected_disease']} ({newest_first[0]['disease_status']})"
        if newest_first
        else None
    )
    previous_sev = newest_first[1].get("severity") if len(newest_first) >= 2 else None
    current_sev = newest_first[0].get("severity") if newest_first else None

    points = []
    for rec in chronological:
        analyzed = rec.get("analyzed_at")
        date_label = (
            analyzed.strftime("%b %d")
            if isinstance(analyzed, datetime)
            else str(analyzed)[:10]
        )
        points.append(
            {
                "record_id": rec["record_id"],
                "analyzed_at": analyzed,
                "date_label": date_label,
                "detected_disease": rec.get("detected_disease", ""),
                "disease_status": rec.get("disease_status", "Uncertain"),
                "severity": rec.get("severity", "Unknown"),
                "severity_rank": _severity_rank(rec),
                "confidence": int(rec.get("confidence", 0)),
                "image_url": _resolve_image_url(str(rec.get("uploaded_image_path", ""))),
            }
        )

    return {
        "crop_id": crop_id,
        "crop_name": crop_doc["crop_name"],
        "crop_type": crop_doc["crop_type"],
        "overall_status": overall_status,
        "methodology": (
            "Trend is determined from categorical disease status and mapped severity levels "
            "(Healthy/Low=0, Moderate=1, High=2, Critical=3). AI prediction confidence is "
            "displayed separately and is never used as a crop health percentage."
        ),
        "previous_diagnosis": previous_diag,
        "current_diagnosis": current_diag,
        "previous_severity": previous_sev,
        "current_severity": current_sev,
        "progression_summary": progression_summary,
        "disease_changed": disease_changed,
        "points": points,
    }


def compare_monitoring_records(
    db: Any,
    farmer_id: str,
    crop_id: str,
    record_a_id: Optional[str] = None,
    record_b_id: Optional[str] = None,
) -> Dict[str, Any]:
    crop_doc = _get_crop_doc_or_404(db, farmer_id, crop_id)
    records = list(
        db[MONITORING_RECORDS_COLLECTION]
        .find({"crop_id": crop_id, "farmer_id": farmer_id})
        .sort("analyzed_at", DESCENDING)
    )
    if len(records) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "insufficient_records_to_compare",
                "message": "At least two monitoring records are required for side-by-side comparison.",
            },
        )

    if record_a_id and record_b_id:
        by_id = {r["record_id"]: r for r in records}
        if record_a_id not in by_id or record_b_id not in by_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "error": "monitoring_record_not_found",
                    "message": "One or both selected monitoring records were not found for this crop.",
                },
            )
        rec_a, rec_b = by_id[record_a_id], by_id[record_b_id]
        # Order chronologically so previous is older and latest is newer
        if rec_a["analyzed_at"] <= rec_b["analyzed_at"]:
            previous_doc, latest_doc = rec_a, rec_b
        else:
            previous_doc, latest_doc = rec_b, rec_a
    else:
        latest_doc = records[0]
        previous_doc = records[1]

    _status, sev_cmp, diag_cmp, explanation, _changed = _compute_pair_comparison(
        previous_doc, latest_doc
    )
    return {
        "crop_id": crop_id,
        "crop_name": crop_doc["crop_name"],
        "previous_record": _format_monitoring_record(previous_doc),
        "latest_record": _format_monitoring_record(latest_doc),
        "severity_comparison": sev_cmp,
        "diagnosis_comparison": diag_cmp,
        "explanation": explanation,
    }


def generate_crop_report_pdf(db: Any, farmer_id: str, crop_id: str) -> Tuple[Path, str]:
    crop_doc = _get_crop_doc_or_404(db, farmer_id, crop_id)
    records = list(
        db[MONITORING_RECORDS_COLLECTION]
        .find({"crop_id": crop_id, "farmer_id": farmer_id})
        .sort("analyzed_at", DESCENDING)
    )
    trend_summary = get_crop_trends(db, farmer_id, crop_id)
    farmer_doc = db[USERS_COLLECTION].find_one({"farmer_id": farmer_id}) or {
        "farmer_id": farmer_id,
        "full_name": "Farmer",
    }
    report_id = f"CM-{crop_id}-{uuid.uuid4().hex[:5].upper()}"
    pdf_path = generate_crop_monitoring_pdf(
        report_id=report_id,
        crop=crop_doc,
        records=records,
        trend_summary=trend_summary,
        farmer=farmer_doc,
    )
    return pdf_path, report_id
