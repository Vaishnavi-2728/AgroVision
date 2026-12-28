def test_prometheus_metrics_endpoint_exposes_http_metrics_without_pii(auth_client):
    # Generate sample requests with different status codes
    health_resp = auth_client.get("/health")
    assert health_resp.status_code == 200

    unauth_resp = auth_client.get("/api/crops")
    assert unauth_resp.status_code == 401

    metrics_resp = auth_client.get("/metrics")
    assert metrics_resp.status_code == 200
    assert "text/plain" in metrics_resp.headers.get("content-type", "")

    body = metrics_resp.text
    assert "http_requests_total" in body
    assert "http_request_duration_seconds" in body
    assert 'handler="/health"' in body
    assert 'status="200"' in body
    assert 'handler="/api/crops"' in body
    assert 'status="401"' in body

    # Ensure no PII / secrets / self-scraping noise
    assert "JWT_SECRET_KEY" not in body
    assert "GROQ_API_KEY" not in body
    assert "WEATHER_API_KEY" not in body
    assert 'handler="/metrics"' not in body


def test_registered_users_gauge_updates_on_registration_without_pii(auth_client):
    import importlib
    from app.utils import metrics as metrics_module

    # Reloading module must not raise duplicate collector registration errors
    importlib.reload(metrics_module)

    reg_resp_1 = auth_client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Farmer One",
            "email": "metrics_user1@example.com",
            "password": "Password123!",
            "phone_number": "9999900001",
            "farm_location": "Guntur",
            "farm_size": "2 acres",
        },
    )
    assert reg_resp_1.status_code == 201

    metrics_resp_1 = auth_client.get("/metrics")
    assert metrics_resp_1.status_code == 200
    body_1 = metrics_resp_1.text
    assert "agrovision_registered_users_total 1.0" in body_1
    assert "metrics_user1@example.com" not in body_1
    assert "Test Farmer One" not in body_1
    assert "Password123!" not in body_1

    reg_resp_2 = auth_client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Farmer Two",
            "email": "metrics_user2@example.com",
            "password": "Password456!",
        },
    )
    assert reg_resp_2.status_code == 201

    metrics_resp_2 = auth_client.get("/metrics")
    assert metrics_resp_2.status_code == 200
    assert "agrovision_registered_users_total 2.0" in metrics_resp_2.text
    assert "metrics_user2@example.com" not in metrics_resp_2.text


def test_disease_model_and_llm_metrics_reflect_runtime_state(auth_client):
    from types import SimpleNamespace
    from app.utils.metrics import (
        refresh_llm_configured_metric,
        set_disease_model_loaded_metric,
    )

    # Disease model gauge tracks loaded vs unloaded
    set_disease_model_loaded_metric(False)
    resp_unloaded = auth_client.get("/metrics")
    assert resp_unloaded.status_code == 200
    assert "agrovision_disease_model_loaded 0.0" in resp_unloaded.text

    set_disease_model_loaded_metric(True)
    resp_loaded = auth_client.get("/metrics")
    assert resp_loaded.status_code == 200
    assert "agrovision_disease_model_loaded 1.0" in resp_loaded.text

    # LLM configured gauge tracks Groq configuration without exposing secrets
    refresh_llm_configured_metric(
        SimpleNamespace(
            llm_provider="groq",
            llm_api_key="",
            llm_api_base="https://api.groq.com/openai/v1",
            llm_model_id="qwen/qwen3.8-27b",
        )
    )
    resp_llm_missing = auth_client.get("/metrics")
    assert "agrovision_llm_configured 0.0" in resp_llm_missing.text

    fake_secret = "gsk_super_secret_test_value"
    refresh_llm_configured_metric(
        SimpleNamespace(
            llm_provider="groq",
            llm_api_key=fake_secret,
            llm_api_base="https://api.groq.com/openai/v1",
            llm_model_id="qwen/qwen3.8-27b",
        )
    )
    resp_llm_ok = auth_client.get("/metrics")
    assert "agrovision_llm_configured 1.0" in resp_llm_ok.text
    assert fake_secret not in resp_llm_ok.text
