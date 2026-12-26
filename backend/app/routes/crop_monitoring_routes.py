from typing import Any, List, Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import FileResponse

from app.config.database import get_database
from app.schemas.crop_monitoring_schema import (
    CompareRecordsResponse,
    CropCreateRequest,
    CropDashboardResponse,
    CropDetailResponse,
    CropResponse,
    CropTrendsResponse,
    CropUpdateRequest,
    MonitoringRecordResponse,
)
from app.services.crop_monitoring_service import (
    add_monitoring_record,
    compare_monitoring_records,
    create_crop,
    delete_crop,
    generate_crop_report_pdf,
    get_crop_dashboard,
    get_crop_detail,
    get_crop_history,
    get_crop_trends,
    list_crops,
    update_crop,
)
from app.utils.auth import get_current_user_id

router = APIRouter(prefix="/api/crops", tags=["Crop Monitoring"])


@router.get("/dashboard", response_model=CropDashboardResponse)
def crop_monitoring_dashboard(
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Return aggregated crop monitoring KPIs and registered crop cards."""
    return get_crop_dashboard(db=db, farmer_id=current_user_id)


@router.post("", response_model=CropResponse, status_code=201)
def register_crop(
    payload: CropCreateRequest,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Register a new crop for continuous health monitoring."""
    return create_crop(
        db=db,
        farmer_id=current_user_id,
        payload=payload,
    )


@router.get("", response_model=List[CropResponse])
def get_registered_crops(
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """List all registered crops for the current farmer."""
    return list_crops(db=db, farmer_id=current_user_id)


@router.get("/{crop_id}", response_model=CropDetailResponse)
def get_single_crop(
    crop_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Retrieve crop details and its latest monitoring diagnosis."""
    return get_crop_detail(
        db=db,
        farmer_id=current_user_id,
        crop_id=crop_id,
    )


@router.put("/{crop_id}", response_model=CropResponse)
def update_registered_crop(
    crop_id: str,
    payload: CropUpdateRequest,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Update metadata for a registered crop."""
    return update_crop(
        db=db,
        farmer_id=current_user_id,
        crop_id=crop_id,
        payload=payload,
    )


@router.delete("/{crop_id}")
def remove_registered_crop(
    crop_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Delete a registered crop, its monitoring records, and local uploaded images."""
    return delete_crop(
        db=db,
        farmer_id=current_user_id,
        crop_id=crop_id,
    )


@router.post("/{crop_id}/monitor", response_model=MonitoringRecordResponse, status_code=201)
def monitor_crop_image(
    crop_id: str,
    image: UploadFile = File(..., description="JPG or PNG plant image (max 10 MB)"),
    plant_part: str = Form(default="Leaf"),
    captured_at: Optional[str] = Form(default=None),
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Upload a plant image for a registered crop and run Sarox disease detection."""
    return add_monitoring_record(
        db=db,
        farmer_id=current_user_id,
        crop_id=crop_id,
        upload=image,
        plant_part=plant_part,
        captured_at_raw=captured_at,
    )


@router.get("/{crop_id}/history", response_model=List[MonitoringRecordResponse])
def crop_monitoring_history(
    crop_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Retrieve historical monitoring records for a crop, newest first."""
    return get_crop_history(
        db=db,
        farmer_id=current_user_id,
        crop_id=crop_id,
    )


@router.get("/{crop_id}/trends", response_model=CropTrendsResponse)
def crop_health_trends(
    crop_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Retrieve categorical severity and disease progression trends for a crop."""
    return get_crop_trends(
        db=db,
        farmer_id=current_user_id,
        crop_id=crop_id,
    )


@router.get("/{crop_id}/compare", response_model=CompareRecordsResponse)
def compare_crop_records(
    crop_id: str,
    record_a: Optional[str] = Query(default=None),
    record_b: Optional[str] = Query(default=None),
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Compare two monitoring records for the same crop side-by-side."""
    return compare_monitoring_records(
        db=db,
        farmer_id=current_user_id,
        crop_id=crop_id,
        record_a_id=record_a,
        record_b_id=record_b,
    )


@router.get("/{crop_id}/report")
def download_crop_monitoring_report(
    crop_id: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Generate and download a ReportLab PDF monitoring report for a registered crop."""
    pdf_path, report_id = generate_crop_report_pdf(
        db=db,
        farmer_id=current_user_id,
        crop_id=crop_id,
    )
    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=f"{report_id}.pdf",
    )
