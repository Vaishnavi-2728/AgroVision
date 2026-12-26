from typing import Any, List

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse

from app.config.database import get_database
from app.config.settings import get_settings
from app.schemas.report_schema import ReportGenerateRequest, ReportResponse
from app.services.report_service import (
    generate_agricultural_report,
    get_report_by_id,
    get_report_pdf_path,
    list_reports,
)

router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.post("/generate", response_model=ReportResponse)
def generate_report(
    payload: ReportGenerateRequest,
    db: Any = Depends(get_database),
):
    """Generate a ReportLab PDF report from actual MongoDB analysis records."""
    settings = get_settings()
    return generate_agricultural_report(
        db=db,
        farmer_id=settings.default_farmer_id,
        payload=payload,
    )


@router.get("", response_model=List[dict])
def get_all_reports(
    db: Any = Depends(get_database),
):
    """List metadata for all previously generated reports."""
    settings = get_settings()
    return list_reports(db=db, farmer_id=settings.default_farmer_id)


@router.get("/{report_id}")
def get_single_report(
    report_id: str,
    db: Any = Depends(get_database),
):
    """Retrieve metadata for a specific report."""
    settings = get_settings()
    return get_report_by_id(
        db=db,
        farmer_id=settings.default_farmer_id,
        report_id=report_id,
    )


@router.get("/{report_id}/download")
def download_report_pdf(
    report_id: str,
    db: Any = Depends(get_database),
):
    """Download the generated ReportLab PDF file."""
    settings = get_settings()
    pdf_path = get_report_pdf_path(
        db=db,
        farmer_id=settings.default_farmer_id,
        report_id=report_id,
    )
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=f"{report_id}.pdf",
    )
