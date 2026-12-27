import io
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from PIL import Image as PILImage, ImageOps

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.config.settings import get_settings


EMERALD = colors.HexColor("#059669")
EMERALD_DARK = colors.HexColor("#065f46")
EMERALD_LIGHT = colors.HexColor("#ecfdf5")
SLATE_800 = colors.HexColor("#1e293b")
SLATE_600 = colors.HexColor("#475569")
SLATE_200 = colors.HexColor("#e2e8f0")
SLATE_50 = colors.HexColor("#f8fafc")
ROSE_700 = colors.HexColor("#be123c")
AMBER_LIGHT = colors.HexColor("#fffbeb")


def _safe_text(value: Any) -> str:
    text = str(value if value is not None else "N/A")
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def _load_reportlab_image(
    record: Dict[str, Any],
    max_width_mm: float = 70.0,
    max_height_mm: float = 50.0,
) -> Optional[RLImage]:
    """
    Resolve an uploaded plant image from local disk (`settings.upload_path`) or
    MongoDB `image_base64` fallback, preserve aspect ratio, and return a ReportLab Image.
    """
    settings = get_settings()
    img_rel = str(record.get("uploaded_image_path") or "").strip()
    pil_img: Optional[PILImage.Image] = None

    # 1. Try local disk via canonical `/uploads/<filename>` or absolute path
    candidate_paths: List[Path] = []
    if img_rel:
        if img_rel.startswith("/uploads/"):
            candidate_paths.append((settings.upload_path / Path(img_rel).name).resolve())
        else:
            raw_p = Path(img_rel)
            if raw_p.is_absolute():
                candidate_paths.append(raw_p.resolve())
            else:
                candidate_paths.append((settings.upload_path / raw_p.name).resolve())

    for p in candidate_paths:
        if p.is_file():
            try:
                with PILImage.open(p) as opened:
                    pil_img = ImageOps.exif_transpose(opened).convert("RGB")
                break
            except Exception:
                pil_img = None

    # 2. Fallback to persisted MongoDB base64 image (survives ephemeral Render restarts)
    if pil_img is None and record.get("image_base64"):
        try:
            from app.utils.file_handler import decode_image_from_db

            raw_bytes = decode_image_from_db(str(record["image_base64"]))
            with PILImage.open(io.BytesIO(raw_bytes)) as opened:
                pil_img = ImageOps.exif_transpose(opened).convert("RGB")
        except Exception:
            pil_img = None

    if pil_img is None:
        return None

    orig_w, orig_h = pil_img.size
    if orig_w <= 0 or orig_h <= 0:
        return None

    max_w_pt = max_width_mm * mm
    max_h_pt = max_height_mm * mm
    scale = min(max_w_pt / orig_w, max_h_pt / orig_h)
    draw_w = orig_w * scale
    draw_h = orig_h * scale

    img_buf = io.BytesIO()
    pil_img.save(img_buf, format="JPEG", quality=90)
    img_buf.seek(0)
    return RLImage(img_buf, width=draw_w, height=draw_h)


def generate_report_pdf(
    report_id: str,
    report_type: str,
    crop_type: str,
    date_range: str,
    farmer: Dict[str, Any],
    records: List[Dict[str, Any]],
    summary: Dict[str, int],
    weather_snapshot: Optional[Dict[str, Any]] = None,
    references: Optional[List[str]] = None,
) -> Path:
    """
    Generate a professionally formatted PDF agricultural report using ReportLab
    and save it inside `generated_reports/`.
    """
    settings = get_settings()
    settings.ensure_directories()
    output_path = (settings.report_path / f"{report_id}.pdf").resolve()

    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"{report_type} - {report_id}",
        author="AgroVision AI",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "AVTitle",
        parent=styles["Heading1"],
        fontSize=20,
        textColor=EMERALD_DARK,
        spaceAfter=2,
    )
    subtitle_style = ParagraphStyle(
        "AVSubtitle",
        parent=styles["Normal"],
        fontSize=10,
        textColor=SLATE_600,
        spaceAfter=10,
    )
    section_style = ParagraphStyle(
        "AVSection",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=SLATE_800,
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "AVBody",
        parent=styles["Normal"],
        fontSize=9,
        textColor=SLATE_800,
        leading=13,
    )
    small_style = ParagraphStyle(
        "AVSmall",
        parent=styles["Normal"],
        fontSize=8,
        textColor=SLATE_600,
        leading=11,
    )

    story: List[Any] = []

    # Header
    generated_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    story.append(Paragraph("AgroVision AI", title_style))
    story.append(Paragraph(_safe_text(report_type), subtitle_style))

    meta_rows = [
        ["Report ID", _safe_text(report_id), "Generated Date", _safe_text(generated_str)],
        ["Farmer", _safe_text(farmer.get("full_name", "Farmer")), "Selected Crop", _safe_text(crop_type)],
        ["Location", _safe_text(farmer.get("farm_location", "N/A")), "Analysis Period", _safe_text(date_range)],
        ["Farm Size", _safe_text(farmer.get("farm_size", "N/A")), "Contact", _safe_text(farmer.get("phone_number", "N/A"))],
    ]
    meta_table = Table(meta_rows, colWidths=[28 * mm, 60 * mm, 32 * mm, 58 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), EMERALD_LIGHT),
                ("BACKGROUND", (2, 0), (2, -1), EMERALD_LIGHT),
                ("TEXTCOLOR", (0, 0), (-1, -1), SLATE_800),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(meta_table)
    story.append(Spacer(1, 10))

    # Summary Statistics
    story.append(Paragraph("Analysis Summary", section_style))
    stats_table = Table(
        [
            ["Total Analyses", "Healthy Plants", "Diseased Plants", "Uncertain"],
            [
                str(summary.get("total", 0)),
                str(summary.get("healthy", 0)),
                str(summary.get("diseased", 0)),
                str(summary.get("uncertain", 0)),
            ],
        ],
        colWidths=[44.5 * mm] * 4,
    )
    stats_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), EMERALD),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("FONTSIZE", (0, 1), (-1, 1), 13),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("BACKGROUND", (0, 1), (-1, 1), SLATE_50),
                ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(stats_table)

    # Detailed Findings
    story.append(Paragraph("Disease Detection Details", section_style))
    if records:
        detail_rows = [["ID", "Crop (Part)", "Detected Disease", "Status", "Severity", "Confidence", "Date"]]
        for rec in records:
            conf_pct = f"{int(round(float(rec.get('confidence_score', 0)) * 100))}%"
            created = rec.get("created_at")
            date_str = (
                created.strftime("%Y-%m-%d")
                if isinstance(created, datetime)
                else str(rec.get("date", ""))[:10]
            )
            detail_rows.append(
                [
                    _safe_text(rec.get("analysis_id", "")),
                    _safe_text(f"{rec.get('crop_type', '')} ({rec.get('plant_part', '')})"),
                    _safe_text(rec.get("detected_disease", "")),
                    _safe_text(rec.get("disease_status", "")),
                    _safe_text(rec.get("severity", "")),
                    conf_pct,
                    _safe_text(date_str),
                ]
            )
        detail_table = Table(
            detail_rows,
            colWidths=[22 * mm, 29 * mm, 42 * mm, 22 * mm, 21 * mm, 20 * mm, 22 * mm],
            repeatRows=1,
        )
        detail_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), EMERALD_DARK),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_50]),
                    ("GRID", (0, 0), (-1, -1), 0.4, SLATE_200),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(detail_table)
        story.append(Spacer(1, 8))

        # Featured primary analysis card + optional image
        primary = records[0]
        story.append(
            Paragraph(
                f"Featured Analysis: {_safe_text(primary.get('crop_type', ''))} – {_safe_text(primary.get('detected_disease', ''))}",
                section_style,
            )
        )

        rl_img = _load_reportlab_image(primary, max_width_mm=70.0, max_height_mm=50.0)
        if rl_img is not None:
            story.append(rl_img)
            story.append(Spacer(1, 6))

        guidance_rows = [
            ["Visible Symptoms", Paragraph(_safe_text(primary.get("visible_symptoms", "N/A")), body_style)],
            ["Possible Causes", Paragraph(_safe_text(primary.get("possible_causes", "N/A")), body_style)],
            ["Preventive Measures", Paragraph(_safe_text(primary.get("preventive_measures", "N/A")), body_style)],
            ["Recommended Actions", Paragraph(_safe_text(primary.get("recommended_actions", "N/A")), body_style)],
        ]
        guidance_table = Table(guidance_rows, colWidths=[40 * mm, 138 * mm])
        guidance_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, -1), EMERALD_LIGHT),
                    ("BACKGROUND", (0, 3), (1, 3), AMBER_LIGHT),
                    ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (0, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(guidance_table)

        note = primary.get("prediction_note", "")
        if note:
            story.append(Spacer(1, 4))
            story.append(Paragraph(f"<i>Note: {_safe_text(note)}</i>", small_style))

    # Optional Weather Context for Complete Agricultural Report
    if report_type == "Complete Agricultural Report" and weather_snapshot:
        story.append(Paragraph("Weather Advisory Context", section_style))
        cur = weather_snapshot.get("current", {})
        story.append(
            Paragraph(
                _safe_text(
                    f"Location: {weather_snapshot.get('location', 'N/A')} | "
                    f"Temp: {cur.get('temp', 'N/A')}°C ({cur.get('condition', 'N/A')}) | "
                    f"Humidity: {cur.get('humidity', 'N/A')}% | "
                    f"Wind: {cur.get('windSpeed', 'N/A')} km/h | "
                    f"Rain Prob: {cur.get('rainProb', 'N/A')}%"
                ),
                body_style,
            )
        )
        for adv_key in ("spray", "irrigation", "fungal_risk"):
            adv = weather_snapshot.get("advisories", {}).get(adv_key)
            if adv:
                story.append(
                    Paragraph(
                        f"<b>{_safe_text(adv.get('title', adv_key))}:</b> {_safe_text(adv.get('description', ''))}",
                        small_style,
                    )
                )

    # Disclaimer & References
    story.append(Spacer(1, 10))
    story.append(Paragraph("Disclaimer & References", section_style))
    story.append(
        Paragraph(
            "AI predictions are probabilistic decision-support indicators and do not replace certified "
            "agronomist or plant pathology laboratory diagnosis. Follow local agricultural extension "
            "guidelines and pesticide label instructions.",
            small_style,
        )
    )
    if references:
        story.append(Spacer(1, 4))
        for ref in references:
            story.append(Paragraph(f"• {_safe_text(ref)}", small_style))

    doc.build(story)
    return output_path


def generate_crop_monitoring_pdf(
    report_id: str,
    crop: Dict[str, Any],
    records: List[Dict[str, Any]],
    trend_summary: Dict[str, Any],
    farmer: Dict[str, Any],
) -> Path:
    """
    Generate a crop-specific monitoring ReportLab PDF containing crop details,
    monitoring history, images, disease detections, severity changes, and recommendations.
    """
    settings = get_settings()
    settings.ensure_directories()
    output_path = (settings.report_path / f"{report_id}.pdf").resolve()

    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"Crop Monitoring Report - {crop.get('crop_name', '')}",
        author="AgroVision AI",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "CMTitle",
        parent=styles["Heading1"],
        fontSize=19,
        textColor=EMERALD_DARK,
        spaceAfter=2,
    )
    subtitle_style = ParagraphStyle(
        "CMSubtitle",
        parent=styles["Normal"],
        fontSize=10,
        textColor=SLATE_600,
        spaceAfter=10,
    )
    section_style = ParagraphStyle(
        "CMSection",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=SLATE_800,
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "CMBody",
        parent=styles["Normal"],
        fontSize=9,
        textColor=SLATE_800,
        leading=13,
    )
    small_style = ParagraphStyle(
        "CMSmall",
        parent=styles["Normal"],
        fontSize=8,
        textColor=SLATE_600,
        leading=11,
    )

    story: List[Any] = []
    generated_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    story.append(Paragraph("AgroVision AI – Crop Monitoring Report", title_style))
    story.append(
        Paragraph(
            _safe_text(f"{crop.get('crop_name', '')} ({crop.get('crop_type', '')}) • Report {report_id}"),
            subtitle_style,
        )
    )

    meta_rows = [
        ["Crop ID", _safe_text(crop.get("crop_id", "")), "Generated", _safe_text(generated_str)],
        ["Crop Name", _safe_text(crop.get("crop_name", "")), "Crop Type", _safe_text(crop.get("crop_type", ""))],
        ["Variety", _safe_text(crop.get("variety") or "N/A"), "Planting Date", _safe_text(crop.get("planting_date", ""))],
        ["Field Name", _safe_text(crop.get("field_name", "")), "Location", _safe_text(crop.get("field_location", ""))],
        ["Farmer", _safe_text(farmer.get("full_name", "Farmer")), "Current Status", _safe_text(crop.get("monitoring_status", "Not Monitored"))],
    ]
    meta_table = Table(meta_rows, colWidths=[28 * mm, 60 * mm, 30 * mm, 60 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), EMERALD_LIGHT),
                ("BACKGROUND", (2, 0), (2, -1), EMERALD_LIGHT),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(meta_table)

    # Trend summary
    story.append(Paragraph("Health Trend & Severity Progression", section_style))
    story.append(
        Paragraph(
            f"<b>Overall Status:</b> {_safe_text(trend_summary.get('overall_status', 'Not Monitored'))}<br/>"
            f"<b>Progression:</b> {_safe_text(trend_summary.get('progression_summary', ''))}<br/>"
            f"<b>Methodology:</b> {_safe_text(trend_summary.get('methodology', ''))}",
            body_style,
        )
    )

    # Monitoring History Table
    story.append(Paragraph(f"Monitoring History ({len(records)} scans)", section_style))
    if not records:
        story.append(Paragraph("No monitoring scans have been recorded for this crop yet.", body_style))
    else:
        rows = [["Date", "Part", "Detected Disease", "Status", "Severity", "Confidence", "Change"]]
        for rec in records:
            analyzed = rec.get("analyzed_at")
            date_str = analyzed.strftime("%Y-%m-%d") if isinstance(analyzed, datetime) else str(analyzed)[:10]
            rows.append(
                [
                    _safe_text(date_str),
                    _safe_text(rec.get("plant_part", "")),
                    _safe_text(rec.get("detected_disease", "")),
                    _safe_text(rec.get("disease_status", "")),
                    _safe_text(rec.get("severity", "")),
                    f"{rec.get('confidence', 0)}%",
                    Paragraph(_safe_text(rec.get("change_from_previous") or "Baseline scan"), small_style),
                ]
            )
        hist_table = Table(
            rows,
            colWidths=[22 * mm, 16 * mm, 36 * mm, 20 * mm, 20 * mm, 18 * mm, 46 * mm],
            repeatRows=1,
        )
        hist_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), EMERALD_DARK),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_50]),
                    ("GRID", (0, 0), (-1, -1), 0.4, SLATE_200),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(hist_table)

        # Latest scan image & recommendations
        latest = records[0]
        story.append(Paragraph("Latest Scan Snapshot & Recommendations", section_style))
        img_rel = latest.get("uploaded_image_path", "")
        if img_rel and img_rel.startswith("/uploads/"):
            img_file = settings.upload_path / Path(img_rel).name
            if img_file.exists():
                try:
                    story.append(RLImage(str(img_file), width=60 * mm, height=42 * mm, kind="proportional"))
                    story.append(Spacer(1, 6))
                except Exception:
                    pass

        rec_rows = [
            ["Symptoms", Paragraph(_safe_text(latest.get("symptoms") or "N/A"), body_style)],
            ["Recommendations", Paragraph(_safe_text(latest.get("recommendations") or "N/A"), body_style)],
            ["Preventive Measures", Paragraph(_safe_text(latest.get("preventive_measures") or "N/A"), body_style)],
        ]
        rec_table = Table(rec_rows, colWidths=[38 * mm, 140 * mm])
        rec_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (0, -1), EMERALD_LIGHT),
                    ("BACKGROUND", (0, 1), (1, 1), AMBER_LIGHT),
                    ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (0, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(rec_table)

    story.append(Spacer(1, 10))
    story.append(
        Paragraph(
            "Disclaimer: AI predictions and confidence scores are probabilistic indicators and do not replace "
            "certified agronomist inspection or laboratory diagnostics.",
            small_style,
        )
    )
    doc.build(story)
    return output_path


def generate_calendar_report_pdf(
    *,
    report_id: str,
    farmer: Dict[str, Any],
    crop: Dict[str, Any],
    events: List[Dict[str, Any]],
    weather_advisories: Optional[List[Dict[str, Any]]] = None,
) -> Path:
    """Generate a ReportLab PDF schedule for a registered crop's Crop Calendar."""
    settings = get_settings()
    settings.ensure_directories()
    output_path = (settings.report_path / f"{report_id}.pdf").resolve()

    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
        title=f"AgroVision Crop Calendar - {crop.get('crop_name', '')}",
        author="AgroVision AI",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "CalTitle",
        parent=styles["Heading1"],
        fontSize=19,
        textColor=EMERALD_DARK,
        spaceAfter=2,
    )
    subtitle_style = ParagraphStyle(
        "CalSub",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=SLATE_600,
        spaceAfter=10,
    )
    section_style = ParagraphStyle(
        "CalSec",
        parent=styles["Heading2"],
        fontSize=11.5,
        textColor=SLATE_800,
        spaceBefore=10,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "CalBody",
        parent=styles["Normal"],
        fontSize=8.5,
        textColor=SLATE_800,
        leading=12,
    )
    small_style = ParagraphStyle(
        "CalSmall",
        parent=styles["Normal"],
        fontSize=8,
        textColor=SLATE_600,
        leading=11,
    )

    story: List[Any] = [
        Paragraph("AgroVision AI — Personalized Crop Calendar Report", title_style),
        Paragraph(
            f"Report ID: {_safe_text(report_id)} &nbsp;|&nbsp; Generated: "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
            subtitle_style,
        ),
    ]

    meta_rows = [
        ["Farmer", _safe_text(farmer.get("full_name") or "Farmer"), "Crop Name", _safe_text(crop.get("crop_name"))],
        ["Crop Type", _safe_text(crop.get("crop_type")), "Variety", _safe_text(crop.get("variety") or "Standard")],
        ["Planting Date", _safe_text(crop.get("planting_date")), "Season", _safe_text(crop.get("season") or "—")],
        ["Farm Location", _safe_text(crop.get("field_location") or farmer.get("farm_location")), "Current Stage", _safe_text(crop.get("current_growth_stage"))],
    ]
    meta_table = Table(meta_rows, colWidths=[28 * mm, 62 * mm, 28 * mm, 64 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), EMERALD_LIGHT),
                ("BACKGROUND", (2, 0), (2, -1), EMERALD_LIGHT),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, SLATE_200),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.extend([meta_table, Spacer(1, 8)])

    if weather_advisories:
        story.append(Paragraph("Current Weather-Based Advisories", section_style))
        for adv in weather_advisories[:4]:
            story.append(
                Paragraph(
                    f"<b>[{_safe_text(adv.get('severity', 'info')).upper()}] "
                    f"{_safe_text(adv.get('title'))}</b> "
                    f"({_safe_text(adv.get('forecast_date'))} — {_safe_text(adv.get('weather_summary'))}): "
                    f"{_safe_text(adv.get('message'))}",
                    body_style,
                )
            )
            story.append(Spacer(1, 3))

    story.append(Paragraph(f"Complete Crop Activity Schedule ({len(events)} Activities)", section_style))
    table_data: List[List[Any]] = [
        ["Stage", "Activity", "Dates", "Status", "Notes & Source"]
    ]
    for ev in events:
        dates_str = f"{ev.get('scheduled_start_date', '')} to {ev.get('scheduled_end_date', '')}"
        notes_part = ev.get("farmer_notes") or ev.get("instructions") or ""
        source_part = ev.get("source") or ""
        detail_html = f"{_safe_text(notes_part[:160])}<br/><i>Source: {_safe_text(source_part)}</i>"
        table_data.append(
            [
                Paragraph(_safe_text(ev.get("growth_stage")), body_style),
                Paragraph(f"<b>{_safe_text(ev.get('activity_name'))}</b>", body_style),
                Paragraph(_safe_text(dates_str), small_style),
                Paragraph(_safe_text(str(ev.get("status", "")).replace("_", " ").title()), body_style),
                Paragraph(detail_html, small_style),
            ]
        )

    sched_table = Table(
        table_data,
        colWidths=[28 * mm, 38 * mm, 32 * mm, 22 * mm, 62 * mm],
        repeatRows=1,
    )
    sched_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), EMERALD_DARK),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, SLATE_50]),
                ("GRID", (0, 0), (-1, -1), 0.4, SLATE_200),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.extend([sched_table, Spacer(1, 8)])
    story.append(
        Paragraph(
            "Note: Schedule dates are derived from ICAR / State Agricultural University lifecycle stages. "
            "Adjust field operations for local rainfall, soil moisture, and KVK / agronomist guidance.",
            small_style,
        )
    )
    doc.build(story)
    return output_path
