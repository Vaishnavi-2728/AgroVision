from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


ReportType = Literal[
    "Plant Disease Detection Report",
    "Crop Analysis Report",
    "Complete Agricultural Report",
]


class ReportGenerateRequest(BaseModel):
    crop: str = Field(default="All", max_length=60)
    report_type: ReportType = "Plant Disease Detection Report"
    date_range: str = Field(default="Last 30 Days", max_length=80)
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    analysis_id: Optional[str] = Field(default=None, max_length=80)


class ReportSummaryStats(BaseModel):
    total: int
    healthy: int
    diseased: int
    uncertain: int = 0


class ReportResponse(BaseModel):
    # Frontend-compatible keys
    reportId: str
    reportType: str
    crop: str
    dateRange: str
    generatedAt: str
    farmerName: str
    location: str
    farmSize: str
    summary: ReportSummaryStats
    primaryRecord: Optional[Dict[str, Any]] = None
    records: List[Dict[str, Any]] = Field(default_factory=list)
    references: List[str] = Field(default_factory=list)

    # Backend metadata keys
    report_id: str
    farmer_id: str
    report_file_path: str
    download_url: str
    analysis_ids: List[str] = Field(default_factory=list)
    created_at: datetime
