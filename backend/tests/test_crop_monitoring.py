import io
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from PIL import Image

from app.ai.disease_model import disease_classifier


def _make_png_bytes(color=(34, 139, 34), size=(128, 128)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="PNG")
    return buf.getvalue()


def test_crop_registration_update_and_dashboard(client):
    create_resp = client.post(
        "/api/crops",
        json={
            "crop_name": "North Paddy Plot",
            "crop_type": "Rice",
            "variety": "BPT-5204",
            "planting_date": "2026-11-15",
            "field_name": "Block A",
            "field_location": "Kanuru, Andhra Pradesh",
            "area_cultivated": "2.0 Acres",
            "notes": "Clay loam soil",
        },
    )
    assert create_resp.status_code == 201
    crop = create_resp.json()
    assert crop["crop_id"].startswith("CRP-")
    assert crop["monitoring_status"] == "Not Monitored"

    dash = client.get("/api/crops/dashboard").json()
    assert dash["stats"]["total_crops"] == 1
    assert len(dash["crops"]) == 1

    upd = client.put(
        f"/api/crops/{crop['crop_id']}",
        json={"notes": "Updated irrigation schedule"},
    )
    assert upd.status_code == 200
    assert upd.json()["notes"] == "Updated irrigation schedule"


def test_monitoring_rejects_invalid_image_format(client):
    crop = client.post(
        "/api/crops",
        json={
            "crop_name": "Test Plot",
            "crop_type": "Tomato",
            "planting_date": "2026-12-01",
            "field_name": "Plot B",
            "field_location": "Kanuru, AP",
        },
    ).json()

    resp = client.post(
        f"/api/crops/{crop['crop_id']}/monitor",
        files={"image": ("bad.txt", b"not an image", "text/plain")},
        data={"plant_part": "Leaf"},
    )
    assert resp.status_code == 400
    assert resp.json()["error"] == "invalid_image_format"


def test_monitoring_uses_real_sarox_pipeline_on_blank_image(client):
    crop = client.post(
        "/api/crops",
        json={
            "crop_name": "Real Sarox Check",
            "crop_type": "Rice",
            "planting_date": "2026-12-01",
            "field_name": "Plot C",
            "field_location": "Kanuru, AP",
        },
    ).json()

    resp = client.post(
        f"/api/crops/{crop['crop_id']}/monitor",
        files={"image": ("blank.png", _make_png_bytes((128, 128, 128)), "image/png")},
        data={"plant_part": "Leaf", "captured_at": "2026-12-20"},
    )
    assert resp.status_code == 201
    rec = resp.json()
    assert rec["crop_id"] == crop["crop_id"]
    assert rec["model_used"] == "sarang-sketch/sarox-agriDetect"
    assert rec["uncertain"] is True

    # Cleanup
    client.delete(f"/api/crops/{crop['crop_id']}")


def test_monitoring_history_trends_compare_pdf_and_cleanup(client):
    crop = client.post(
        "/api/crops",
        json={
            "crop_name": "Tomato Block 1",
            "crop_type": "Tomato",
            "planting_date": "2026-11-10",
            "field_name": "Drip Block",
            "field_location": "Kanuru, AP",
        },
    ).json()
    crop_id = crop["crop_id"]

    scan_1 = {
        "model_used": "sarang-sketch/sarox-agriDetect",
        "raw_label": "tomato|leaf|early_blight",
        "detected_crop": "Tomato",
        "detected_part": "Leaf",
        "detected_disease": "Early Blight",
        "disease_status": "Diseased",
        "severity": "High",
        "confidence_score": 0.89,
        "visible_symptoms": "Concentric rings on lower leaves.",
        "possible_causes": "Alternaria solani.",
        "preventive_measures": "Stake plants and mulch.",
        "recommended_actions": "Prune affected leaves.",
        "uncertain": False,
        "top_predictions": [],
        "possible_conditions": [],
        "prediction_note": "Scan 1",
    }
    scan_2 = {
        **scan_1,
        "raw_label": "tomato|leaf|healthy",
        "detected_disease": "Healthy",
        "disease_status": "Healthy",
        "severity": "Low",
        "confidence_score": 0.94,
        "visible_symptoms": "Clean green foliage.",
        "recommended_actions": "Continue routine monitoring.",
        "prediction_note": "Scan 2",
    }

    t1 = datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc)
    t2 = t1 + timedelta(days=5)

    with patch.object(disease_classifier, "predict", return_value=scan_1):
        r1 = client.post(
            f"/api/crops/{crop_id}/monitor",
            files={"image": ("scan1.png", _make_png_bytes((150, 80, 40)), "image/png")},
            data={"plant_part": "Leaf"},
        )
        assert r1.status_code == 201

    with patch.object(disease_classifier, "predict", return_value=scan_2):
        r2 = client.post(
            f"/api/crops/{crop_id}/monitor",
            files={"image": ("scan2.png", _make_png_bytes((40, 150, 60)), "image/png")},
            data={"plant_part": "Leaf"},
        )
        assert r2.status_code == 201

    # History is newest-first
    hist = client.get(f"/api/crops/{crop_id}/history").json()
    assert len(hist) == 2
    assert hist[0]["detected_disease"] == "Healthy"
    assert hist[1]["detected_disease"] == "Early Blight"

    # Trends reflect Diseased -> Healthy as Improving without using confidence as health %
    trends = client.get(f"/api/crops/{crop_id}/trends").json()
    assert trends["overall_status"] == "Improving"
    assert trends["disease_changed"] is True
    assert "never used as a crop health percentage" in trends["methodology"]

    # Side-by-side comparison
    cmp = client.get(
        f"/api/crops/{crop_id}/compare",
        params={"record_a": hist[1]["record_id"], "record_b": hist[0]["record_id"]},
    ).json()
    assert "Early Blight" in cmp["diagnosis_comparison"]
    assert "Healthy" in cmp["diagnosis_comparison"]

    # Dashboard KPIs
    dash = client.get("/api/crops/dashboard").json()
    assert dash["stats"]["crops_improving"] == 1
    assert dash["stats"]["total_monitoring_records"] == 2

    # PDF report export
    pdf_resp = client.get(f"/api/crops/{crop_id}/report")
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF")

    # Delete crop cleans up crop + monitoring records
    del_resp = client.delete(f"/api/crops/{crop_id}")
    assert del_resp.status_code == 200
    assert del_resp.json()["records_deleted"] == 2

    after = client.get(f"/api/crops/{crop_id}")
    assert after.status_code == 404
