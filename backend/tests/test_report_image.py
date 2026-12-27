from pathlib import Path
from unittest.mock import patch

from PIL import Image
import io

from app.config.settings import get_settings


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (120, 80), color=(46, 139, 87))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_pdf_report_embeds_actual_uploaded_image_even_after_ephemeral_disk_wipe(auth_client):
    reg = auth_client.post(
        "/api/auth/register",
        json={
            "full_name": "PDF Farmer",
            "email": "pdf-farmer@example.com",
            "password": "securepassword123",
            "farm_location": "Vijayawada",
        },
    )
    assert reg.status_code == 201, reg.text
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    mock_pred = {
        "detected_crop": "Tomato",
        "detected_part": "Leaf",
        "detected_disease": "Early Blight",
        "disease_status": "Diseased",
        "severity": "Moderate",
        "confidence_score": 0.91,
        "visible_symptoms": "Dark concentric rings.",
        "possible_causes": "Alternaria solani.",
        "preventive_measures": "Prune lower leaves.",
        "recommended_actions": "Inspect neighboring plants.",
        "model_used": "sarang-sketch/sarox-agriDetect",
        "raw_label": "tomato|leaf|early_blight",
        "uncertain": False,
        "prediction_note": "Test prediction.",
        "top_predictions": [],
    }

    with patch("app.services.disease_service.disease_classifier.predict", return_value=mock_pred):
        an_resp = auth_client.post(
            "/api/disease-detection/analyze",
            headers=headers,
            data={"crop": "Tomato", "plant_part": "Leaf"},
            files={"image": ("tomato-leaf.png", _make_png_bytes(), "image/png")},
        )
    assert an_resp.status_code == 200, an_resp.text
    analysis_id = an_resp.json()["analysis_id"]
    uploaded_rel = an_resp.json()["uploaded_image_path"]
    filename = Path(uploaded_rel).name

    # Simulate ephemeral Render restart wiping uploads/ directory
    settings = get_settings()
    local_upload = settings.upload_path / filename
    if local_upload.exists():
        local_upload.unlink()

    # Uploaded image URL should still be served via MongoDB base64 fallback
    img_resp = auth_client.get(f"/uploads/{filename}", headers=headers)
    assert img_resp.status_code == 200

    # Generate PDF report targeting that specific analysis_id
    gen_resp = auth_client.post(
        "/api/reports/generate",
        headers=headers,
        json={
            "crop": "Tomato",
            "report_type": "Plant Disease Detection Report",
            "date_range": "Last 30 Days",
            "analysis_id": analysis_id,
        },
    )
    assert gen_resp.status_code == 200, gen_resp.text
    report_id = gen_resp.json()["report_id"]

    # Simulate ephemeral Render restart wiping generated_reports/ directory too
    pdf_file = settings.report_path / f"{report_id}.pdf"
    if pdf_file.exists():
        pdf_file.unlink()

    dl_resp = auth_client.get(f"/api/reports/{report_id}/download", headers=headers)
    assert dl_resp.status_code == 200
    assert dl_resp.headers["content-type"] == "application/pdf"
    assert dl_resp.content.startswith(b"%PDF")
    # ReportLab embeds JPEG image XObjects with /Subtype /Image
    assert b"/Subtype /Image" in dl_resp.content
