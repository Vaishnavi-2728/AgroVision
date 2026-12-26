import io
from pathlib import Path
from unittest.mock import patch

from PIL import Image

from app.models.analysis import ANALYSES_COLLECTION
from app.models.crop_monitoring import CROPS_COLLECTION


def _make_test_png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (64, 64), color=(34, 139, 34))
    img.save(buf, format="PNG")
    return buf.getvalue()


def _mock_sarox_prediction(*_args, **_kwargs):
    return {
        "detected_crop": "Tomato",
        "detected_part": "Leaf",
        "detected_disease": "Early Blight",
        "disease_status": "Diseased",
        "severity": "Moderate",
        "confidence_score": 0.88,
        "visible_symptoms": "Concentric dark rings on older leaves.",
        "possible_causes": "Alternaria solani fungal infection.",
        "preventive_measures": "Avoid overhead irrigation and space plants.",
        "recommended_actions": "Apply recommended fungicide and remove infected leaves.",
        "model_used": "sarang-sketch/sarox-agriDetect",
        "raw_label": "tomato|leaf|early_blight",
        "uncertain": False,
        "prediction_note": "Predicted by sarang-sketch/sarox-agriDetect.",
        "top_predictions": [
            {"label": "tomato|leaf|early_blight", "display_name": "Tomato - Early Blight", "confidence_score": 0.88},
        ],
    }


def _register_and_login(auth_client, *, full_name: str, email: str, password: str, location: str):
    reg = auth_client.post(
        "/api/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": password,
            "farm_location": location,
        },
    )
    assert reg.status_code == 201, reg.text
    token = reg.json()["access_token"]
    user = reg.json()["user"]
    return token, user


def test_unauthenticated_requests_are_rejected(auth_client):
    assert auth_client.get("/api/dashboard").status_code == 401
    assert auth_client.get("/api/history").status_code == 401
    assert auth_client.get("/api/crops").status_code == 401
    assert auth_client.get("/api/crops/dashboard").status_code == 401
    assert auth_client.get("/api/reports").status_code == 401
    assert auth_client.get("/api/assistant/sessions").status_code == 401
    assert auth_client.get("/api/user/preferences").status_code == 401
    assert auth_client.get("/uploads/nonexistent.png").status_code == 401


def test_two_user_complete_data_isolation_and_cross_account_denial(auth_client, fake_db):
    # Seed legacy unowned / default-farmer documents to confirm new users never see them
    fake_db[ANALYSES_COLLECTION].insert_one(
        {
            "analysis_id": "legacy-analysis-001",
            "farmer_id": "farmer-default-001",
            "crop_type": "Rice",
            "detected_disease": "Leaf Blast",
            "disease_status": "Diseased",
        }
    )
    fake_db[CROPS_COLLECTION].insert_one(
        {
            "crop_id": "CRP-LEGACY01",
            "farmer_id": "farmer-default-001",
            "crop_name": "Legacy Paddy",
            "crop_type": "Rice",
        }
    )

    token_a, user_a = _register_and_login(
        auth_client,
        full_name="Farmer Alice",
        email="alice@example.com",
        password="alicepassword123",
        location="Vijayawada",
    )
    headers_a = {"Authorization": f"Bearer {token_a}"}

    token_b, user_b = _register_and_login(
        auth_client,
        full_name="Farmer Bob",
        email="bob@example.com",
        password="bobpassword123",
        location="Guntur",
    )
    headers_b = {"Authorization": f"Bearer {token_b}"}

    assert user_a["farmer_id"] != user_b["farmer_id"]

    # User A creates 2 crops
    crop_a1 = auth_client.post(
        "/api/crops",
        headers=headers_a,
        json={
            "crop_name": "Alice Tomato North",
            "crop_type": "Tomato",
            "planting_date": "2026-10-01",
            "field_name": "North Plot",
            "field_location": "Vijayawada",
        },
    )
    assert crop_a1.status_code == 201, crop_a1.text
    crop_a1_id = crop_a1.json()["crop_id"]

    crop_a2 = auth_client.post(
        "/api/crops",
        headers=headers_a,
        json={
            "crop_name": "Alice Rice East",
            "crop_type": "Rice",
            "planting_date": "2026-10-05",
            "field_name": "East Plot",
            "field_location": "Vijayawada",
        },
    )
    assert crop_a2.status_code == 201, crop_a2.text

    img_bytes = _make_test_png_bytes()
    with patch("app.services.disease_service.disease_classifier.predict", side_effect=_mock_sarox_prediction):
        # User A uploads 2 plant images for disease detection
        an1 = auth_client.post(
            "/api/disease-detection/analyze",
            headers=headers_a,
            data={"crop": "Tomato", "plant_part": "Leaf"},
            files={"image": ("leaf1.png", img_bytes, "image/png")},
        )
        assert an1.status_code == 200, an1.text
        analysis_a1_id = an1.json()["analysis_id"]
        image_path_a1 = an1.json()["uploaded_image_path"]

        an2 = auth_client.post(
            "/api/disease-detection/analyze",
            headers=headers_a,
            data={"crop": "Tomato", "plant_part": "Leaf"},
            files={"image": ("leaf2.png", img_bytes, "image/png")},
        )
        assert an2.status_code == 200, an2.text

        # User A creates a crop monitoring record
        mon_a = auth_client.post(
            f"/api/crops/{crop_a1_id}/monitor",
            headers=headers_a,
            data={"plant_part": "Leaf"},
            files={"image": ("mon1.png", img_bytes, "image/png")},
        )
        assert mon_a.status_code == 201, mon_a.text

    # User A generates a report
    rep_a = auth_client.post(
        "/api/reports/generate",
        headers=headers_a,
        json={
            "crop": "Tomato",
            "report_type": "Crop Analysis Report",
            "date_range": "Last 30 Days",
        },
    )
    assert rep_a.status_code == 200, rep_a.text
    report_a_id = rep_a.json()["report_id"]

    # User A chats with AI assistant
    with patch("app.services.assistant_service.vector_store.search", return_value=[]), patch(
        "app.services.assistant_service.generate_rag_response",
        return_value="Apply copper fungicide.",
    ):
        chat_a = auth_client.post(
            "/api/assistant/chat",
            headers=headers_a,
            json={"message": "How do I treat early blight?", "language": "en", "location": "Vijayawada"},
        )
        assert chat_a.status_code == 200, chat_a.text
        conv_a_id = chat_a.json()["conversation_id"]

    # Verify User A sees their own uploaded image
    img_filename_a1 = Path(image_path_a1).name
    assert auth_client.get(f"/uploads/{img_filename_a1}", headers=headers_a).status_code == 200

    # --- Now verify User B has completely empty workspace ---
    dash_b = auth_client.get("/api/dashboard", headers=headers_b)
    assert dash_b.status_code == 200
    assert dash_b.json()["total_analyses"] == 0
    assert dash_b.json()["healthy_plants"] == 0
    assert dash_b.json()["disease_detections"] == 0
    assert dash_b.json()["recent_activity"] == []

    hist_b = auth_client.get("/api/history", headers=headers_b)
    assert hist_b.status_code == 200
    assert hist_b.json() == []

    crops_dash_b = auth_client.get("/api/crops/dashboard", headers=headers_b)
    assert crops_dash_b.status_code == 200
    assert crops_dash_b.json()["stats"]["total_crops"] == 0
    assert crops_dash_b.json()["stats"]["total_monitoring_records"] == 0
    assert crops_dash_b.json()["crops"] == []

    crops_b = auth_client.get("/api/crops", headers=headers_b)
    assert crops_b.status_code == 200
    assert crops_b.json() == []

    reports_b = auth_client.get("/api/reports", headers=headers_b)
    assert reports_b.status_code == 200
    assert reports_b.json() == []

    sessions_b = auth_client.get("/api/assistant/sessions", headers=headers_b)
    assert sessions_b.status_code == 200
    assert sessions_b.json() == []

    prefs_b = auth_client.get("/api/user/preferences", headers=headers_b)
    assert prefs_b.status_code == 200
    assert prefs_b.json()["email"] == "bob@example.com"
    assert prefs_b.json()["location"] == "Guntur"

    # --- Cross-account access attempts by User B (even with spoofed X-Farmer-Id header) ---
    spoofed_b_headers = {**headers_b, "X-Farmer-Id": user_a["farmer_id"]}
    assert auth_client.get(f"/api/crops/{crop_a1_id}", headers=spoofed_b_headers).status_code == 404
    assert auth_client.put(f"/api/crops/{crop_a1_id}", headers=spoofed_b_headers, json={"crop_name": "Hacked"}).status_code == 404
    assert auth_client.delete(f"/api/crops/{crop_a1_id}", headers=spoofed_b_headers).status_code == 404
    assert auth_client.post(
        f"/api/crops/{crop_a1_id}/monitor",
        headers=spoofed_b_headers,
        data={"plant_part": "Leaf"},
        files={"image": ("x.png", img_bytes, "image/png")},
    ).status_code == 404
    assert auth_client.get(f"/api/crops/{crop_a1_id}/history", headers=spoofed_b_headers).status_code == 404
    assert auth_client.get(f"/api/crops/{crop_a1_id}/trends", headers=spoofed_b_headers).status_code == 404
    assert auth_client.get(f"/api/crops/{crop_a1_id}/report", headers=spoofed_b_headers).status_code == 404

    assert auth_client.get(f"/api/history/{analysis_a1_id}", headers=spoofed_b_headers).status_code == 404
    assert auth_client.delete(f"/api/history/{analysis_a1_id}", headers=spoofed_b_headers).status_code == 404
    assert auth_client.get(f"/api/disease/{analysis_a1_id}", headers=spoofed_b_headers).status_code == 404

    assert auth_client.get(f"/api/reports/{report_a_id}", headers=spoofed_b_headers).status_code == 404
    assert auth_client.get(f"/api/reports/{report_a_id}/download", headers=spoofed_b_headers).status_code == 404

    assert auth_client.get(f"/api/assistant/history/{conv_a_id}", headers=spoofed_b_headers).status_code == 404
    assert auth_client.delete(f"/api/assistant/sessions/{conv_a_id}", headers=spoofed_b_headers).status_code == 404

    assert auth_client.get(f"/uploads/{img_filename_a1}", headers=spoofed_b_headers).status_code == 404
    assert auth_client.get("/api/history", headers=spoofed_b_headers).json() == []
