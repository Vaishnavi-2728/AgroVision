from typing import Any, List

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse

from app.config.database import get_database
from app.schemas.report_schema import ReportGenerateRequest, ReportResponse
from app.services.report_service import (
    generate_agricultural_report,
    get_report_by_id,
    get_report_pdf_path,
    list_reports,
)
from app.utils.auth import get_current_user_id

router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.post("/generate", response_model=ReportResponse)
def generate_report(
    payload: ReportGenerateRequest,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Generate a ReportLab PDF report from actual MongoDB analysis records."""
    return generate_agricultural_report(
        db=db,
        farmer_id=current_user_id,
        payload=payload,
    )


@router.get("", response_model=List[dict])
def get_all_reports(
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """List metadata for all previously generated reports."""
    return list_reports(db=db, farmer_id=current_user_id)


@router.get("/{report_id}")
def get_single_report(
    report_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Retrieve metadata for a specific report."""
    return get_report_by_id(
        db=db,
        farmer_id=current_user_id,
        report_id=report_id,
    )


@router.get("/{report_id}/download")
def download_report_pdf(
    report_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Download the generated ReportLab PDF file."""
    pdf_path = get_report_pdf_path(
        db=db,
        farmer_id=current_user_id,
        report_id=report_id,
    )
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=f"{report_id}.pdf",
    )
