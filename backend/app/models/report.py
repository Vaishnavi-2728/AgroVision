from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


REPORTS_COLLECTION = "reports"


def build_report_document(
    report_id: str,
    farmer_id: str,
    report_type: str,
    crop_type: str,
    date_range: str,
    analysis_ids: List[str],
    report_file_path: str,
    summary: Optional[Dict[str, int]] = None,
    generated_at: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Construct a MongoDB document for the `reports` collection."""
    return {
        "report_id": report_id,
        "farmer_id": farmer_id,
        "user_id": farmer_id,
        "report_type": report_type,
        "crop_type": crop_type,
        "date_range": date_range,
        "analysis_ids": analysis_ids,
        "report_file_path": report_file_path,
        "summary": summary or {"total": len(analysis_ids), "healthy": 0, "diseased": 0},
        "generated_at": generated_at or datetime.now(timezone.utc),
    }
