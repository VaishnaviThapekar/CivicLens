import json
from datetime import datetime, timedelta, timezone
from unittest.mock import patch
from fastapi.testclient import TestClient

from app.main import app
from app.models.schemas import Complaint, ComplaintCategory, PriorityLevel, ComplaintStatus, LocationData
from app.services import predictive_ai
from app.services.predictive_ai import (
    generate_predictive_risks,
    detect_emerging_anomalies,
    fetch_live_weather_forecast,
)

client = TestClient(app)


def _sample_complaint(cid: str, ward: str, cat: ComplaintCategory, hours_ago: int = 1) -> Complaint:
    ts = (datetime.now(timezone.utc) - timedelta(hours=hours_ago)).isoformat()
    return Complaint(
        id=cid,
        tracking_number=f"CL-{cid.upper()}",
        title=f"Issue {cid}",
        description="Predictive test complaint",
        category=cat,
        priority=PriorityLevel.P2,
        priority_reason="Test",
        status=ComplaintStatus.SUBMITTED,
        location=LocationData(lat=19.9975, lng=73.7898, ward=ward),
        created_at=ts,
    )


def test_weather_forecast_boosts_waterlogging_and_waste_risk():
    complaints = [_sample_complaint("c-w63-1", "Ward 63", ComplaintCategory.DRAINAGE_FLOODING)]
    dry_risks = generate_predictive_risks(
        complaints=complaints,
        weather_data={"rainfall_mm": 0.0, "temp_c": 26.0, "source": "baseline"},
    )
    rainy_risks = generate_predictive_risks(
        complaints=complaints,
        weather_data={"rainfall_mm": 50.0, "temp_c": 36.0, "source": "open-meteo-live"},
    )
    assert rainy_risks[0].probability > dry_risks[0].probability
    assert "50.0mm" in rainy_risks[0].trigger_factors[0]
    assert rainy_risks[2].probability > dry_risks[2].probability


def test_dynamic_ward_dominant_category_hazard():
    complaints = [
        _sample_complaint("c-w99-1", "Ward 99", ComplaintCategory.STREETLIGHT_ELECTRICAL),
        _sample_complaint("c-w99-2", "Ward 99", ComplaintCategory.STREETLIGHT_ELECTRICAL),
    ]
    risks = generate_predictive_risks(complaints=complaints, weather_data={"rainfall_mm": 0.0, "temp_c": 28.0})
    w99 = next(r for r in risks if r.ward == "Ward 99")
    assert "Streetlight & Electrical" in w99.hazard_type
    assert w99.probability >= 0.50


def test_open_meteo_live_weather_fetch(monkeypatch):
    monkeypatch.delenv("PYTEST_CURRENT_TEST", raising=False)
    monkeypatch.setenv("ENABLE_LIVE_WEATHER", "true")
    predictive_ai._WEATHER_CACHE["ts"] = 0.0
    predictive_ai._WEATHER_CACHE["data"] = None

    class _Resp:
        status = 200

        def read(self):
            return json.dumps({
                "daily": {
                    "precipitation_sum": [32.4],
                    "temperature_2m_max": [31.2],
                }
            }).encode("utf-8")

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    with patch("urllib.request.urlopen", return_value=_Resp()):
        res = fetch_live_weather_forecast()

    assert res["rainfall_mm"] == 32.4
    assert res["temp_c"] == 31.2
    assert res["source"] == "open-meteo-live"


def test_anomalies_velocity_and_endpoint():
    complaints = [
        _sample_complaint("c-v1", "Ward 63", ComplaintCategory.DRAINAGE_FLOODING, hours_ago=2),
        _sample_complaint("c-v2", "Ward 63", ComplaintCategory.DRAINAGE_FLOODING, hours_ago=72),
    ]
    anom = detect_emerging_anomalies(
        today_reports_count=2,
        baseline_daily_norm=5,
        weather_data={"rainfall_mm": 25.0, "temp_c": 28.0, "source": "open-meteo-live"},
        complaints=complaints,
    )
    assert anom["recent_24h_velocity"] == 1
    assert anom["weather_correlation"]["drainage_clog_index"] == "HIGH"
    assert anom["weather_correlation"]["weather_source"] == "open-meteo-live"

    res = client.get("/api/intelligence/anomalies")
    assert res.status_code == 200
    body = res.json()
    assert "recent_24h_velocity" in body
    assert "weather_source" in body["weather_correlation"]
