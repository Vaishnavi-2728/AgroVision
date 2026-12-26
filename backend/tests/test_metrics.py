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
