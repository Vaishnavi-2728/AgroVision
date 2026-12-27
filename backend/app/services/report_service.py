import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from pymongo import DESCENDING

from app.ai.disease_model import disease_classifier
from app.config.settings import get_settings
from app.models.analysis import ANALYSES_COLLECTION
from app.models.report import REPORTS_COLLECTION, build_report_document
from app.models.user import USERS_COLLECTION
from app.schemas.report_schema import ReportGenerateRequest
from app.services.disease_service import format_analysis_response
from app.services.weather_service import get_weather_advisory
from app.utils.file_handler import safe_file_in_dir
from app.utils.pdf_generator import generate_report_pdf


def _resolve_date_bounds(
    date_range: str, start_date: Optional[str], end_date: Optional[str]
) -> Tuple[Optional[datetime], Optional[datetime]]:
    now = datetime.now(timezone.utc)
    if start_date or end_date:
        try:
            start = (
                datetime.strptime(start_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
                if start_date
                else None
            )
            end = (
                datetime.strptime(end_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
                + timedelta(days=1)
                if end_date
                else None
            )
            if start and end and start >= end:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"error": "invalid_date_range", "message": "Start date must precede end date."},
                )
            return start, end
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"error": "invalid_date", "message": "Dates must use YYYY-MM-DD format."},
            ) from exc

    lowered = date_range.lower()
    if "7" in lowered:
        return now - timedelta(days=7), now + timedelta(days=1)
    if "30" in lowered:
        return now - timedelta(days=30), now + timedelta(days=1)
    if "season" in lowered:
        return now - timedelta(days=180), now + timedelta(days=1)
    return None, None


def generate_agricultural_report(
    db: Any, farmer_id: str, payload: ReportGenerateRequest
) -> Dict[str, Any]:
    """Build a ReportLab PDF from real MongoDB analysis records and save report metadata."""
    query: Dict[str, Any] = {"farmer_id": farmer_id}
    if payload.crop and payload.crop.lower() != "all":
        query["crop_type"] = payload.crop

    start_dt, end_dt = _resolve_date_bounds(
        payload.date_range, payload.start_date, payload.end_date
    )
    if start_dt or end_dt:
        date_filter: Dict[str, datetime] = {}
        if start_dt:
            date_filter["$gte"] = start_dt
        if end_dt:
            date_filter["$lt"] = end_dt
        query["created_at"] = date_filter

    raw_records = list(
        db[ANALYSES_COLLECTION].find(query).sort("created_at", DESCENDING)
    )
    if payload.analysis_id:
        idx = next(
            (i for i, r in enumerate(raw_records) if r.get("analysis_id") == payload.analysis_id),
            None,
        )
        if idx is not None and idx > 0:
            raw_records.insert(0, raw_records.pop(idx))
        elif idx is None:
            selected = db[ANALYSES_COLLECTION].find_one(
                {"analysis_id": payload.analysis_id, "farmer_id": farmer_id}
            )
            if selected:
                raw_records.insert(0, selected)

    if not raw_records:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "no_analysis_records",
                "message": (
                    f"No analysis records found for crop '{payload.crop}' "
                    f"within '{payload.date_range}'. Run an analysis first."
                ),
            },
        )

    farmer_doc = db[USERS_COLLECTION].find_one({"farmer_id": farmer_id}) or {
        "farmer_id": farmer_id,
        "full_name": "Farmer",
        "farm_location": "",
        "farm_size": "",
        "phone_number": "",
    }

    summary = {
        "total": len(raw_records),
        "healthy": sum(1 for r in raw_records if r.get("disease_status") == "Healthy"),
        "diseased": sum(1 for r in raw_records if r.get("disease_status") == "Diseased"),
        "uncertain": sum(1 for r in raw_records if r.get("disease_status") == "Uncertain"),
    }

    weather_snapshot = None
    if (
        payload.report_type == "Complete Agricultural Report"
        and farmer_doc.get("farm_location")
    ):
        try:
            weather_snapshot = get_weather_advisory(farmer_doc["farm_location"])
        except HTTPException:
            # Weather service optional during report export; never fabricate weather
            weather_snapshot = None

    references = disease_classifier.catalog.sources
    report_id = f"AV-{datetime.now(timezone.utc).year}-{uuid.uuid4().hex[:6].upper()}"

    try:
        pdf_path = generate_report_pdf(
            report_id=report_id,
            report_type=payload.report_type,
            crop_type=payload.crop,
            date_range=payload.date_range,
            farmer=farmer_doc,
            records=raw_records,
            summary=summary,
            weather_snapshot=weather_snapshot,
            references=references,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail={
                "error": "report_generation_failed",
                "message": f"Failed to generate PDF report: {exc}",
            },
        ) from exc

    analysis_ids = [r["analysis_id"] for r in raw_records]
    report_doc = build_report_document(
        report_id=report_id,
        farmer_id=farmer_id,
        report_type=payload.report_type,
        crop_type=payload.crop,
        date_range=payload.date_range,
        analysis_ids=analysis_ids,
        report_file_path=f"/generated_reports/{pdf_path.name}",
        summary=summary,
    )
    db[REPORTS_COLLECTION].insert_one(report_doc)

    formatted_records = [format_analysis_response(r) for r in raw_records]
    return {
        "reportId": report_id,
        "reportType": payload.report_type,
        "crop": payload.crop,
        "dateRange": payload.date_range,
        "generatedAt": report_doc["generated_at"].strftime("%Y-%m-%d"),
        "farmerName": farmer_doc.get("full_name", "Farmer"),
        "location": farmer_doc.get("farm_location", ""),
        "farmSize": farmer_doc.get("farm_size", ""),
        "summary": summary,
        "primaryRecord": formatted_records[0],
        "records": formatted_records,
        "references": references,
        "report_id": report_id,
        "farmer_id": farmer_id,
        "report_file_path": report_doc["report_file_path"],
        "download_url": f"/api/reports/{report_id}/download",
        "analysis_ids": analysis_ids,
        "created_at": report_doc["generated_at"],
    }


def list_reports(db: Any, farmer_id: str) -> List[Dict[str, Any]]:
    docs = list(
        db[REPORTS_COLLECTION]
        .find({"farmer_id": farmer_id})
        .sort("generated_at", DESCENDING)
    )
    return [
        {
            "report_id": d["report_id"],
            "reportId": d["report_id"],
            "farmer_id": d["farmer_id"],
            "report_type": d["report_type"],
            "reportType": d["report_type"],
            "crop_type": d["crop_type"],
            "crop": d["crop_type"],
            "date_range": d["date_range"],
            "dateRange": d["date_range"],
            "analysis_ids": d.get("analysis_ids", []),
            "summary": d.get("summary", {}),
            "report_file_path": d.get("report_file_path", ""),
            "download_url": f"/api/reports/{d['report_id']}/download",
            "generated_at": d["generated_at"],
        }
        for d in docs
    ]


def get_report_by_id(db: Any, farmer_id: str, report_id: str) -> Dict[str, Any]:
    doc = db[REPORTS_COLLECTION].find_one(
        {"report_id": report_id, "farmer_id": farmer_id}
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "report_not_found",
                "message": f"Report '{report_id}' was not found.",
            },
        )
    return {
        "report_id": doc["report_id"],
        "reportId": doc["report_id"],
        "farmer_id": doc["farmer_id"],
        "report_type": doc["report_type"],
        "reportType": doc["report_type"],
        "crop_type": doc["crop_type"],
        "crop": doc["crop_type"],
        "date_range": doc["date_range"],
        "dateRange": doc["date_range"],
        "analysis_ids": doc.get("analysis_ids", []),
        "summary": doc.get("summary", {}),
        "report_file_path": doc.get("report_file_path", ""),
        "download_url": f"/api/reports/{doc['report_id']}/download",
        "generated_at": doc["generated_at"],
    }


def get_report_pdf_path(db: Any, farmer_id: str, report_id: str) -> Path:
    doc = db[REPORTS_COLLECTION].find_one(
        {"report_id": report_id, "farmer_id": farmer_id}
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "error": "report_not_found",
                "message": f"Report '{report_id}' was not found.",
            },
        )

    settings = get_settings()
    filename = Path(doc.get("report_file_path", f"{report_id}.pdf")).name
    pdf_path = safe_file_in_dir(settings.report_path, filename)
    if not pdf_path.exists():
        analysis_ids = doc.get("analysis_ids") or []
        raw_records = [
            rec
            for aid in analysis_ids
            for rec in [db[ANALYSES_COLLECTION].find_one({"analysis_id": aid, "farmer_id": farmer_id})]
            if rec is not None
        ]
        if not raw_records:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "error": "report_file_missing",
                    "message": f"Generated PDF file for report '{report_id}' was not found on disk.",
                },
            )
        farmer_doc = db[USERS_COLLECTION].find_one({"farmer_id": farmer_id}) or {
            "farmer_id": farmer_id,
            "full_name": "Farmer",
            "farm_location": "",
            "farm_size": "",
            "phone_number": "",
        }
        pdf_path = generate_report_pdf(
            report_id=report_id,
            report_type=doc.get("report_type", "Plant Disease Detection Report"),
            crop_type=doc.get("crop_type", "All"),
            date_range=doc.get("date_range", "Last 30 Days"),
            farmer=farmer_doc,
            records=raw_records,
            summary=doc.get("summary") or {"total": len(raw_records), "healthy": 0, "diseased": 0, "uncertain": 0},
            references=disease_classifier.catalog.sources,
        )
    return pdf_path
