from unittest.mock import patch

from app.ai.llm_service import build_rag_system_prompt


def test_new_user_has_no_hardcoded_kanuru_location(client):
    resp = client.get("/api/user/preferences", headers={"X-Farmer-Id": "farmer-new-001"})
    assert resp.status_code == 200
    assert resp.json()["location"] == ""


def test_per_user_location_isolation_and_assistant_prompt(auth_client):
    reg_a = auth_client.post(
        "/api/auth/register",
        json={
            "full_name": "User A",
            "email": "a@agrovision.in",
            "password": "passwordA123",
            "farm_location": "Vijayawada",
        },
    )
    assert reg_a.status_code == 201
    headers_a = {"Authorization": f"Bearer {reg_a.json()['access_token']}"}

    reg_b = auth_client.post(
        "/api/auth/register",
        json={
            "full_name": "User B",
            "email": "b@agrovision.in",
            "password": "passwordB123",
            "farm_location": "Guntur",
        },
    )
    assert reg_b.status_code == 201
    headers_b = {"Authorization": f"Bearer {reg_b.json()['access_token']}"}

    # Verify User A and User B keep separate locations
    assert auth_client.get("/api/user/preferences", headers=headers_a).json()["location"] == "Vijayawada"
    assert auth_client.get("/api/user/preferences", headers=headers_b).json()["location"] == "Guntur"

    # Verify assistant uses User A's saved location even if payload.location is omitted
    with patch("app.services.assistant_service.vector_store.search", return_value=[]), patch(
        "app.services.assistant_service.generate_rag_response",
        return_value="Advice for Vijayawada.",
    ) as mock_llm:
        chat_a = auth_client.post(
            "/api/assistant/chat",
            headers=headers_a,
            json={"message": "What should I spray?", "language": "en"},
        )
    assert chat_a.status_code == 200
    assert mock_llm.call_args.kwargs["location"] == "Vijayawada"

    # Verify User B's explicit location is passed through
    with patch("app.services.assistant_service.vector_store.search", return_value=[]), patch(
        "app.services.assistant_service.generate_rag_response",
        return_value="Advice for Guntur.",
    ) as mock_llm_b:
        chat_b = auth_client.post(
            "/api/assistant/chat",
            headers=headers_b,
            json={"message": "What should I spray?", "language": "en", "location": "Guntur"},
        )
    assert chat_b.status_code == 200
    assert mock_llm_b.call_args.kwargs["location"] == "Guntur"

    # Verify chat histories are isolated per user
    sess_a = auth_client.get("/api/assistant/sessions", headers=headers_a).json()
    sess_b = auth_client.get("/api/assistant/sessions", headers=headers_b).json()
    assert len(sess_a) == 1 and "Vijayawada" in sess_a[0]["messages"][1]["text"]
    assert len(sess_b) == 1 and "Guntur" in sess_b[0]["messages"][1]["text"]


def test_empty_location_prompt_instructs_not_to_assume_kanuru():
    prompt = build_rag_system_prompt(language="en", location="", retrieved=[])
    assert "Not specified" in prompt
    assert "Do NOT assume, guess, or mention any default city or location" in prompt
