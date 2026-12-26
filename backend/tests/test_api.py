import io
from unittest.mock import patch

import numpy as np
from PIL import Image

from app.ai.disease_model import disease_classifier
from app.ai.llm_service import LLMServiceUnavailableError
from app.ai.vector_store import KnowledgeChunk, RetrievedChunk, VectorStore


def _make_png_bytes(color=(34, 139, 34), size=(128, 128)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format="PNG")
    return buf.getvalue()


# ============================================================
# 1. HEALTH & COMPATIBILITY TESTS
# ============================================================
def test_health_endpoint(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ai"]["disease_model"]["model_id"] == "sarang-sketch/sarox-agriDetect"
    assert body["ai"]["llm_model_id"] == "Qwen/Qwen3.8-27B"
    assert body["ai"]["embedding_model_id"] == "BAAI/bge-m3"
    assert body["ai"]["vector_store"]["dimension"] == 1024


def test_mongodb_unavailable_returns_503(fake_db):
    from fastapi.testclient import TestClient
    from app.config.database import db_manager
    from app.main import app

    app.dependency_overrides.clear()
    with patch.object(db_manager, "connect", return_value=False):
        old_db, old_conn = db_manager.db, db_manager.connected
        db_manager.db = None
        db_manager.connected = False
        try:
            with TestClient(app) as tc:
                resp = tc.get("/api/history")
                assert resp.status_code == 503
                assert resp.json()["error"] == "database_unavailable"
        finally:
            db_manager.db = old_db
            db_manager.connected = old_conn


# ============================================================
# 2. REAL SAROX AGRIDETECTOR ONNX MODEL TESTS
# ============================================================
def test_sarox_model_loading_and_registry(client):
    resp = client.get("/api/disease/models")
    assert resp.status_code == 200
    info = resp.json()["model"]
    assert info["model_id"] == "sarang-sketch/sarox-agriDetect"
    assert info["runtime"] == "onnxruntime"
    assert set(["Rice", "Tomato", "Cotton", "Chili", "Maize", "Wheat"]).issubset(
        set(info["supported_crops"])
    )


def test_sarox_real_unknown_image_handling(client):
    """Run real ONNX inference on a solid gray image; Sarox returns top candidate with Low Confidence warning."""
    resp = client.post(
        "/api/disease-detection/analyze",
        files={"image": ("blank.png", _make_png_bytes(color=(128, 128, 128)), "image/png")},
        data={"crop": "Rice", "plant_part": "Leaf"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["model_used"] == "sarang-sketch/sarox-agriDetect"
    assert body["uncertain"] is True
    assert body["status"] == "Low Confidence"
    assert body["disease"] != "Unknown / Not a Plant"
    assert body["disease"] != "Unknown / Uncertain"
    assert "Low confidence" in body["confidence_warning"]
    assert isinstance(body["top_predictions"], list) and len(body["top_predictions"]) >= 1

    # Clean up saved test upload & DB row
    client.delete(f"/api/history/{body['id']}")


def test_hybrid_model_all_38_classes_and_low_confidence(client):
    """Verify all 38 Hybrid classes format cleanly and low-confidence predictions return top-3 + warning."""
    from app.ai.hybrid_disease_model import hybrid_disease_model

    assert len(hybrid_disease_model.classes) == 38
    for raw_cls in hybrid_disease_model.classes:
        crop_name, disease_name = hybrid_disease_model._format_class_label(raw_cls)
        assert crop_name and disease_name

    mock_hybrid_result = {
        "crop": "Tomato",
        "disease": "Early Blight",
        "raw_label": "Tomato___Early_blight",
        "confidence": 0.425,
        "uncertain": True,
        "confidence_warning": (
            "Low confidence – Please upload a clearer image for better results. "
            "Visual verification is recommended before taking treatment action."
        ),
        "top_predictions": [
            {"label": "Tomato___Early_blight", "display_name": "Tomato - Early Blight", "confidence_score": 0.425},
            {"label": "Tomato___Late_blight", "display_name": "Tomato - Late Blight", "confidence_score": 0.312},
            {"label": "Tomato___healthy", "display_name": "Tomato - Healthy", "confidence_score": 0.183},
        ],
        "model_used": "Crop Disease Hybrid (ConvNeXt-Tiny + EfficientNetV2-S)",
        "prediction_note": "Low confidence (42.5% < 50% threshold).",
    }
    with patch.object(hybrid_disease_model, "predict", return_value=mock_hybrid_result):
        resp = client.post(
            "/api/disease-hybrid/analyze",
            files={"image": ("leaf.png", _make_png_bytes(), "image/png")},
            data={"crop": "Tomato", "plant_part": "Leaf"},
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["disease"] == "Early Blight"
    assert body["confidence"] == 42.5
    assert body["status"] == "Low Confidence"
    assert len(body["top_predictions"]) == 3
    assert "Low confidence" in body["confidence_warning"]
    client.delete(f"/api/history/{body['analysis_id']}")


def test_sarox_real_filters_strictly_by_selected_crop_and_part(client):
    """Selecting Tomato + Fruit must ONLY return tomato|fruit|* predictions, never Wheat/Leaf."""
    resp = client.post(
        "/api/disease-detection/analyze",
        files={"image": ("sample.png", _make_png_bytes((180, 40, 30)), "image/png")},
        data={"crop": "Tomato", "plant_part": "Fruit"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["crop"] == "Tomato"
    assert body["part"] == "Fruit"
    assert len(body["top_predictions"]) == 3
    for tp in body["top_predictions"]:
        assert tp["label"].startswith("tomato|fruit|")
    client.delete(f"/api/history/{body['id']}")


def test_sarox_real_no_matching_class_for_chili_leaf(client):
    """Sarox only has Chilli Fruit classes; requesting Chili + Leaf must return No Matching Class."""
    resp = client.post(
        "/api/disease-detection/analyze",
        files={"image": ("chili.png", _make_png_bytes((40, 140, 40)), "image/png")},
        data={"crop": "Chili", "plant_part": "Leaf"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "No Matching Class"
    assert body["disease"] == "No Matching Disease Found"
    assert body["top_predictions"] == []
    client.delete(f"/api/history/{body['id']}")


def test_hybrid_filters_unsupported_crop_and_non_leaf_part(client):
    """Hybrid only supports Leaf classes for its 14 crops; Tomato+Fruit and Rice+Leaf return No Matching Class."""
    with patch("app.ai.hybrid_disease_model.hybrid_disease_model.load", return_value=None):
        r_fruit = client.post(
            "/api/disease-hybrid/analyze",
            files={"image": ("tomato_fruit.png", _make_png_bytes((180, 40, 30)), "image/png")},
            data={"crop": "Tomato", "plant_part": "Fruit"},
        )
        assert r_fruit.status_code == 200
        assert r_fruit.json()["status"] == "No Matching Class"
        client.delete(f"/api/history/{r_fruit.json()['analysis_id']}")

        r_rice = client.post(
            "/api/disease-hybrid/analyze",
            files={"image": ("rice_leaf.png", _make_png_bytes((40, 150, 40)), "image/png")},
            data={"crop": "Rice", "plant_part": "Leaf"},
        )
        assert r_rice.status_code == 200
        assert r_rice.json()["status"] == "No Matching Class"
        client.delete(f"/api/history/{r_rice.json()['analysis_id']}")


def test_sarox_real_assess_plant_multi_image(client):
    """Run real Sarox assess_plant() across two images of the same plant."""
    resp = client.post(
        "/api/disease-detection/assess-plant",
        files=[
            ("images", ("img1.png", _make_png_bytes((120, 120, 120)), "image/png")),
            ("images", ("img2.png", _make_png_bytes((110, 110, 110)), "image/png")),
        ],
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["model_used"] == "sarang-sketch/sarox-agriDetect"
    assert body["status"] in ("unknown", "inconsistent", "success")


def test_disease_upload_validation(client):
    bad_fmt = client.post(
        "/api/disease-detection/analyze",
        files={"image": ("notes.txt", b"not an image", "text/plain")},
        data={"crop": "Rice", "plant_part": "Leaf"},
    )
    assert bad_fmt.status_code == 400
    assert bad_fmt.json()["error"] == "invalid_image_format"

    oversized = b"\x89PNG\r\n\x1a\n" + (b"0" * (10 * 1024 * 1024 + 10))
    too_big = client.post(
        "/api/disease-detection/analyze",
        files={"image": ("big.png", oversized, "image/png")},
        data={"crop": "Rice", "plant_part": "Leaf"},
    )
    assert too_big.status_code == 413
    assert too_big.json()["error"] == "file_too_large"

    bad_crop = client.post(
        "/api/disease-detection/analyze",
        files={"image": ("leaf.png", _make_png_bytes(), "image/png")},
        data={"crop": "Banana", "plant_part": "Leaf"},
    )
    assert bad_crop.status_code == 400
    assert bad_crop.json()["error"] == "unsupported_crop"


def test_disease_uncertain_and_success_persistence_mocked(client):
    """Mocked Sarox output verifying uncertain mapping and DB persistence/dashboard sync."""
    uncertain_pred = {
        "model_used": "sarang-sketch/sarox-agriDetect",
        "raw_label": None,
        "detected_crop": "Tomato",
        "detected_part": "Leaf",
        "detected_disease": "Unknown / Uncertain",
        "disease_status": "Uncertain",
        "severity": "Unknown",
        "confidence_score": 0.41,
        "visible_symptoms": "Uncertain",
        "possible_causes": "Low confidence",
        "preventive_measures": "Retake photo",
        "recommended_actions": "Consult agronomist",
        "uncertain": True,
        "top_predictions": [{"label": "tomato|leaf|early_blight", "confidence_score": 0.41}],
        "possible_conditions": [],
        "prediction_note": "Uncertain test",
    }
    with patch.object(disease_classifier, "predict", return_value=uncertain_pred):
        r1 = client.post(
            "/api/disease/analyze",
            files={"image": ("leaf.png", _make_png_bytes(), "image/png")},
            data={"crop": "Tomato", "plant_part": "Leaf"},
        )
    assert r1.status_code == 200
    assert r1.json()["uncertain"] is True
    assert r1.json()["status"] == "Uncertain"

    dash = client.get("/api/dashboard").json()
    assert dash["total_analyses"] == 1
    client.delete(f"/api/history/{r1.json()['id']}")


# ============================================================
# 3. FAISS 1024-DIM VECTOR STORE TESTS (BGE-M3 COMPATIBLE)
# ============================================================
def test_faiss_1024_index_creation_metadata_and_search(tmp_path):
    """Verify FAISS IndexFlatIP(1024) creation, metadata persistence, add_documents, and search."""
    vec_a = np.zeros((1024,), dtype="float32")
    vec_a[0] = 1.0
    vec_b = np.zeros((1024,), dtype="float32")
    vec_b[1] = 1.0

    def fake_embed_texts(texts, batch_size=16):
        out = []
        for t in texts:
            if "blast" in t.lower() or "rice" in t.lower():
                out.append(vec_a)
            else:
                out.append(vec_b)
        return np.asarray(out, dtype="float32")

    def fake_embed_query(query):
        return vec_a if "rice" in query.lower() or "blast" in query.lower() else vec_b

    store = VectorStore(expected_dim=1024)
    idx_file = tmp_path / "agrovision.index"
    meta_file = tmp_path / "agrovision.index.meta.json"

    with patch.object(store, "_index_files", return_value=(idx_file, meta_file)), patch(
        "app.ai.vector_store.embedding_service.embed_texts", side_effect=fake_embed_texts
    ), patch(
        "app.ai.vector_store.embedding_service.embed_query", side_effect=fake_embed_query
    ):
        docs = [
            KnowledgeChunk(
                doc_id="doc-rice-1",
                source="agronomy_guides.md",
                title="Rice Leaf Blast",
                text="Rice Leaf Blast causes spindle-shaped lesions in humid weather.",
                metadata={"crop": "Rice"},
            ),
            KnowledgeChunk(
                doc_id="doc-tomato-1",
                source="agronomy_guides.md",
                title="Tomato Irrigation",
                text="Tomato needs 25-38 mm weekly drip irrigation.",
                metadata={"crop": "Tomato"},
            ),
        ]
        added = store.add_documents(docs)
        assert added == 2
        assert idx_file.exists()
        assert meta_file.exists()

        hits = store.search("How to manage rice blast?", top_k=2, min_score=0.5)
        assert len(hits) == 1
        assert hits[0].chunk.doc_id == "doc-rice-1"
        assert hits[0].chunk.metadata["crop"] == "Rice"
        assert hits[0].score > 0.99


# ============================================================
# 4. QWEN3.8-27B TEXT & MULTIMODAL RAG CHATBOT TESTS (MOCKED LLM)
# ============================================================
def test_qwen_text_rag_and_mongodb_storage(client):
    sample_chunk = RetrievedChunk(
        chunk=KnowledgeChunk(
            doc_id="c1",
            source="agronomy_guides.md",
            title="Tomato Disease, Irrigation, and Care",
            text="Tomatoes require 25-38 mm per week via drip lines.",
        ),
        score=0.84,
    )
    with patch("app.services.assistant_service.vector_store.search", return_value=[sample_chunk]), patch(
        "app.services.assistant_service.generate_rag_response",
        return_value="Use early-morning drip irrigation (25-38 mm/week) for tomatoes.",
    ):
        resp = client.post(
            "/api/assistant/chat",
            json={
                "message": "How should I irrigate tomatoes?",
                "language": "en",
                "session_id": "qwen-conv-1",
                "location": "Kanuru, AP",
            },
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["grounded"] is True
    assert body["model_used"] == "Qwen/Qwen3.8-27B"
    assert len(body["references"]) == 1

    sessions = client.get("/api/assistant/sessions").json()
    assert len(sessions) == 1
    assert sessions[0]["conversation_id"] == "qwen-conv-1"


def test_qwen_multimodal_image_question(client):
    with patch("app.services.assistant_service.vector_store.search", return_value=[]), patch(
        "app.services.assistant_service.generate_rag_response",
        return_value="The attached leaf image shows yellowing along the margins.",
    ) as mock_llm:
        resp = client.post(
            "/api/assistant/chat/multimodal",
            data={
                "message": "What is wrong with this leaf?",
                "language": "en",
                "conversation_id": "qwen-mm-1",
                "location": "Kanuru, AP",
            },
            files={"image": ("leaf.png", _make_png_bytes(), "image/png")},
        )
    assert resp.status_code == 200
    body = resp.json()
    assert body["image_path"] is not None
    assert "yellowing" in body["reply"]
    assert mock_llm.call_args.kwargs["image_bytes"] is not None


def test_qwen_returns_503_without_api_key(client):
    with patch("app.services.assistant_service.vector_store.search", return_value=[]), patch(
        "app.services.assistant_service.generate_rag_response",
        side_effect=LLMServiceUnavailableError("LLM_API_KEY is not configured."),
    ):
        resp = client.post(
            "/api/assistant/chat",
            json={"message": "Hello", "language": "en"},
        )
    assert resp.status_code == 503
    assert resp.json()["error"] == "llm_service_unavailable"


# ============================================================
# 5. WEATHER, REPORTS PDF, & PREFERENCES TESTS
# ============================================================
def test_weather_returns_503_when_api_key_missing(client):
    with patch("app.services.weather_service.get_settings") as mock_settings:
        mock_settings.return_value.weather_api_key = ""
        resp = client.get("/api/weather/advisory?location=Kanuru")
    assert resp.status_code == 503
    assert resp.json()["error"] == "weather_api_not_configured"


def test_reports_generate_and_download_pdf(client):
    save_resp = client.post(
        "/api/history",
        json={
            "id": "AV-TEST01",
            "crop": "Rice",
            "part": "Leaf",
            "disease": "Leaf Blast",
            "status": "Diseased",
            "severity": "High",
            "confidence": 91,
            "symptoms": "Spindle-shaped spots.",
            "causes": "Magnaporthe oryzae.",
            "preventive": "Use resistant seed.",
            "actions": "Consult agriculture officer.",
        },
    )
    assert save_resp.status_code == 200

    gen_resp = client.post(
        "/api/reports/generate",
        json={"crop": "Rice", "report_type": "Crop Analysis Report", "date_range": "Last 30 Days"},
    )
    assert gen_resp.status_code == 200
    rep = gen_resp.json()
    dl_resp = client.get(rep["download_url"])
    assert dl_resp.status_code == 200
    assert dl_resp.headers["content-type"] == "application/pdf"
    assert dl_resp.content.startswith(b"%PDF")

    from app.config.settings import get_settings
    (get_settings().report_path / f"{rep['report_id']}.pdf").unlink(missing_ok=True)


def test_preferences_profile_and_password(client):
    prof_put = client.put(
        "/api/preferences/profile",
        json={
            "full_name": "Suresh Reddy",
            "phone_number": "+91 9876543210",
            "email": "suresh@agrovision.in",
            "farm_location": "Vijayawada, Andhra Pradesh",
            "farm_size": "6 Acres",
        },
    )
    assert prof_put.status_code == 200
    assert prof_put.json()["full_name"] == "Suresh Reddy"
