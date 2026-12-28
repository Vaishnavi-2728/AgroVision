from datetime import date, timedelta
from unittest.mock import patch

from fastapi import HTTPException


def _register_user(auth_client, *, full_name: str, email: str, password: str, location: str):
    resp = auth_client.post(
        "/api/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": password,
            "farm_location": location,
        },
    )
    assert resp.status_code == 201, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_calendar_requires_authentication(auth_client):
    assert auth_client.get("/api/calendar/dashboard").status_code == 401
    assert auth_client.get("/api/calendar/upcoming").status_code == 401
    assert auth_client.get("/api/calendar/due-today").status_code == 401


def test_crop_calendar_full_lifecycle_and_user_isolation(auth_client):
    headers_a = _register_user(
        auth_client,
        full_name="Farmer Alice",
        email="cal-alice@example.com",
        password="alicepassword123",
        location="Vijayawada, Andhra Pradesh",
    )
    headers_b = _register_user(
        auth_client,
        full_name="Farmer Bob",
        email="cal-bob@example.com",
        password="bobpassword123",
        location="Guntur",
    )

    planting_dt = (date.today() - timedelta(days=22)).isoformat()
    crop_resp = auth_client.post(
        "/api/crops",
        headers=headers_a,
        json={
            "crop_name": "Alice Kharif Paddy",
            "crop_type": "Rice",
            "variety": "BPT-5204",
            "planting_date": planting_dt,
            "field_name": "North Block",
            "field_location": "Vijayawada, Andhra Pradesh",
            "area_cultivated": "2.5 Acres",
        },
    )
    assert crop_resp.status_code == 201, crop_resp.text
    crop_id = crop_resp.json()["crop_id"]

    # 1. Dashboard should automatically show 1 active calendar
    dash_a = auth_client.get("/api/calendar/dashboard", headers=headers_a)
    assert dash_a.status_code == 200, dash_a.text
    assert dash_a.json()["total_active_calendars"] == 1
    assert len(dash_a.json()["crops"]) == 1
    assert dash_a.json()["crops"][0]["has_calendar"] is True

    # 2. Fetch crop calendar with mocked live weather advisory
    mock_weather = {
        "location": "Vijayawada, Andhra Pradesh",
        "current": {"temperature_c": 34, "condition": "Scattered Showers", "humidity": 82, "wind_kmh": 14},
        "forecast": [
            {"day": "Today", "date": date.today().isoformat(), "high": 39, "low": 26, "humidity": 82, "windKmh": 22, "rainProb": 75, "condition": "Scattered Showers"}
        ],
    }
    with patch("app.services.crop_calendar_service.get_weather_advisory", return_value=mock_weather):
        cal_a = auth_client.get(f"/api/calendar/crops/{crop_id}", headers=headers_a)
    assert cal_a.status_code == 200, cal_a.text
    cal_data = cal_a.json()
    assert len(cal_data["events"]) == 10
    assert cal_data["events"][0]["growth_stage"] == "Land Preparation"
    assert cal_data["events"][0]["status"] == "needs_confirmation"
    assert "ANGRAU" in cal_data["events"][0]["source"]
    assert cal_data["weather_available"] is True
    assert len(cal_data["weather_advisories"]) >= 1

    # 3. Graceful degradation when weather service fails
    with patch(
        "app.services.crop_calendar_service.get_weather_advisory",
        side_effect=HTTPException(status_code=503, detail="Weather key missing"),
    ):
        cal_no_weather = auth_client.get(f"/api/calendar/crops/{crop_id}", headers=headers_a)
    assert cal_no_weather.status_code == 200
    assert cal_no_weather.json()["weather_available"] is False

    # 4. Complete an activity with farmer notes
    first_event_id = cal_data["events"][0]["event_id"]
    comp_resp = auth_client.post(
        f"/api/calendar/events/{first_event_id}/complete",
        headers=headers_a,
        json={"farmer_notes": "Puddled main field cleanly."},
    )
    assert comp_resp.status_code == 200, comp_resp.text
    assert comp_resp.json()["status"] == "completed"
    assert comp_resp.json()["farmer_notes"] == "Puddled main field cleanly."

    # 5. Reschedule second activity
    second_event_id = cal_data["events"][1]["event_id"]
    new_start = (date.today() + timedelta(days=3)).isoformat()
    resched_resp = auth_client.patch(
        f"/api/calendar/events/{second_event_id}/reschedule",
        headers=headers_a,
        json={"scheduled_start_date": new_start, "farmer_notes": "Shifted by 3 days"},
    )
    assert resched_resp.status_code == 200, resched_resp.text
    assert resched_resp.json()["scheduled_start_date"] == new_start

    # 6. Edit third activity
    third_event_id = cal_data["events"][2]["event_id"]
    edit_resp = auth_client.put(
        f"/api/calendar/events/{third_event_id}",
        headers=headers_a,
        json={"farmer_notes": "Checked nursery drainage."},
    )
    assert edit_resp.status_code == 200
    assert edit_resp.json()["farmer_notes"] == "Checked nursery drainage."

    # 7. Ask crop-specific AI assistant (RAG + Qwen mocked)
    with patch("app.services.crop_calendar_service.vector_store.search", return_value=[]), patch(
        "app.services.crop_calendar_service.generate_rag_response",
        return_value="Inspect seedlings for blast and maintain shallow moisture.",
    ):
        ask_resp = auth_client.post(
            f"/api/calendar/crops/{crop_id}/ask",
            headers=headers_a,
            json={"question": "What should I do at my current crop growth stage?", "language": "en"},
        )
    assert ask_resp.status_code == 200, ask_resp.text
    assert ask_resp.json()["is_ai_generated"] is True
    assert "Inspect seedlings" in ask_resp.json()["answer"]

    # 8. Download PDF report
    with patch(
        "app.services.crop_calendar_service.get_weather_advisory",
        side_effect=HTTPException(status_code=503, detail="No weather"),
    ):
        pdf_resp = auth_client.get(f"/api/calendar/crops/{crop_id}/report", headers=headers_a)
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF")

    # 9. Verify User B has 0 calendars and cannot access User A's crop calendar or events
    dash_b = auth_client.get("/api/calendar/dashboard", headers=headers_b)
    assert dash_b.status_code == 200
    assert dash_b.json()["total_active_calendars"] == 0
    assert dash_b.json()["crops"] == []

    assert auth_client.get(f"/api/calendar/crops/{crop_id}", headers=headers_b).status_code == 404
    assert auth_client.post(f"/api/calendar/crops/{crop_id}/generate", headers=headers_b).status_code == 404
    assert auth_client.get(f"/api/calendar/crops/{crop_id}/report", headers=headers_b).status_code == 404
    assert (
        auth_client.post(
            f"/api/calendar/events/{first_event_id}/complete",
            headers=headers_b,
            json={"farmer_notes": "Hijack"},
        ).status_code
        == 404
    )
    assert (
        auth_client.patch(
            f"/api/calendar/events/{second_event_id}/reschedule",
            headers=headers_b,
            json={"scheduled_start_date": new_start},
        ).status_code
        == 404
    )
    assert auth_client.delete(f"/api/calendar/events/{third_event_id}", headers=headers_b).status_code == 404


def test_tomato_calendar_does_not_restart_from_nursery_and_preserves_progress(auth_client):
    from datetime import datetime as real_datetime, timezone as real_tz

    headers = _register_user(
        auth_client,
        full_name="Tomato Farmer",
        email="tomato-stage@example.com",
        password="tomatopassword123",
        location="Guntur, Andhra Pradesh",
    )

    class _FixedDatetime(real_datetime):
        @classmethod
        def now(cls, tz=None):
            base = real_datetime(2026, 12, 28, 10, 0, 0, tzinfo=real_tz.utc)
            return base if tz is None else base.astimezone(tz)

    with patch("app.services.crop_calendar_service.datetime", _FixedDatetime), patch(
        "app.services.crop_calendar_service.get_weather_advisory",
        side_effect=HTTPException(status_code=503, detail="Weather skipped"),
    ):
        crop_resp = auth_client.post(
            "/api/crops",
            headers=headers,
            json={
                "crop_name": "Guntur Tomato Plot",
                "crop_type": "Tomato",
                "variety": "Arka Rakshak",
                "planting_date": "2026-12-01",
                "field_name": "East Plot",
                "field_location": "Guntur, Andhra Pradesh",
            },
        )
        assert crop_resp.status_code == 201, crop_resp.text
        crop_id = crop_resp.json()["crop_id"]

        cal_resp = auth_client.get(f"/api/calendar/crops/{crop_id}", headers=headers)
        assert cal_resp.status_code == 200, cal_resp.text
        data = cal_resp.json()

        # On 2026-12-28 (Day 27 from 2026-12-01), Tomato must be in Vegetative Growth, NOT Nursery
        assert data["crop"]["planting_date"] == "2026-12-01"
        assert data["crop"]["current_growth_stage"] == "Vegetative Growth"
        assert data["crop"]["overdue_count"] == 0

        by_stage = {e["growth_stage"]: e for e in data["events"]}
        assert by_stage["Land Preparation"]["status"] == "needs_confirmation"
        assert by_stage["Nursery & Transplanting"]["status"] == "needs_confirmation"
        assert by_stage["Vegetative Growth"]["status"] == "due_today"

        # Farmer confirms Land Prep as skipped and Nursery as completed
        skip_resp = auth_client.post(
            f"/api/calendar/events/{by_stage['Land Preparation']['event_id']}/confirm",
            headers=headers,
            json={"action": "skipped", "farmer_notes": "Done before syncing"},
        )
        assert skip_resp.status_code == 200 and skip_resp.json()["status"] == "skipped"

        comp_resp = auth_client.post(
            f"/api/calendar/events/{by_stage['Nursery & Transplanting']['event_id']}/confirm",
            headers=headers,
            json={"action": "completed", "farmer_notes": "Transplanted Dec 1"},
        )
        assert comp_resp.status_code == 200 and comp_resp.json()["status"] == "completed"

        # Updating crop details / regenerating must preserve completed & skipped progress
        upd_resp = auth_client.put(
            f"/api/crops/{crop_id}",
            headers=headers,
            json={"variety": "Arka Rakshak F1"},
        )
        assert upd_resp.status_code == 200

        cal_after = auth_client.get(f"/api/calendar/crops/{crop_id}", headers=headers).json()
        after_by_stage = {e["growth_stage"]: e for e in cal_after["events"]}
        assert after_by_stage["Land Preparation"]["status"] == "skipped"
        assert after_by_stage["Nursery & Transplanting"]["status"] == "completed"
        assert cal_after["crop"]["current_growth_stage"] == "Vegetative Growth"
