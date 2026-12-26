from unittest.mock import patch

from app.ai.llm_service import build_rag_system_prompt


def test_new_user_has_no_hardcoded_kanuru_location(client):
    resp = client.get("/api/user/preferences", headers={"X-Farmer-Id": "farmer-new-001"})
    assert resp.status_code == 200
    assert resp.json()["location"] == ""


def test_per_user_location_isolation_and_assistant_prompt(client):
    # User A sets Vijayawada
    put_a = client.put(
        "/api/user/preferences",
        headers={"X-Farmer-Id": "farmer-a"},
        json={
            "name": "User A",
            "email": "a@agrovision.in",
            "location": "Vijayawada",
            "language": "en",
        },
    )
    assert put_a.status_code == 200

    # User B sets Guntur
    put_b = client.put(
        "/api/user/preferences",
        headers={"X-Farmer-Id": "farmer-b"},
        json={
            "name": "User B",
            "email": "b@agrovision.in",
            "location": "Guntur",
            "language": "en",
        },
    )
    assert put_b.status_code == 200

    # Verify User A and User B keep separate locations
    assert client.get("/api/user/preferences", headers={"X-Farmer-Id": "farmer-a"}).json()["location"] == "Vijayawada"
    assert client.get("/api/user/preferences", headers={"X-Farmer-Id": "farmer-b"}).json()["location"] == "Guntur"

    # Verify assistant uses User A's saved location even if payload.location is omitted
    with patch("app.services.assistant_service.vector_store.search", return_value=[]), patch(
        "app.services.assistant_service.generate_rag_response",
        return_value="Advice for Vijayawada.",
    ) as mock_llm:
        chat_a = client.post(
            "/api/assistant/chat",
            headers={"X-Farmer-Id": "farmer-a"},
            json={"message": "What should I spray?", "language": "en"},
        )
    assert chat_a.status_code == 200
    assert mock_llm.call_args.kwargs["location"] == "Vijayawada"

    # Verify User B's explicit location is passed through
    with patch("app.services.assistant_service.vector_store.search", return_value=[]), patch(
        "app.services.assistant_service.generate_rag_response",
        return_value="Advice for Guntur.",
    ) as mock_llm_b:
        chat_b = client.post(
            "/api/assistant/chat",
            headers={"X-Farmer-Id": "farmer-b"},
            json={"message": "What should I spray?", "language": "en", "location": "Guntur"},
        )
    assert chat_b.status_code == 200
    assert mock_llm_b.call_args.kwargs["location"] == "Guntur"

    # Verify chat histories are isolated per user
    sess_a = client.get("/api/assistant/sessions", headers={"X-Farmer-Id": "farmer-a"}).json()
    sess_b = client.get("/api/assistant/sessions", headers={"X-Farmer-Id": "farmer-b"}).json()
    assert len(sess_a) == 1 and "Vijayawada" in sess_a[0]["messages"][1]["text"]
    assert len(sess_b) == 1 and "Guntur" in sess_b[0]["messages"][1]["text"]


def test_empty_location_prompt_instructs_not_to_assume_kanuru():
    prompt = build_rag_system_prompt(language="en", location="", retrieved=[])
    assert "Not specified" in prompt
    assert "Do NOT assume, guess, or mention any default city or location" in prompt
