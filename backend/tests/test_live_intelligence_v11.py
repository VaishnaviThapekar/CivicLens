from fastapi.testclient import TestClient

from app.main import app
from app.db.store import db_store
from app.models.schemas import (
    Complaint,
    ComplaintCategory,
    PriorityLevel,
    ComplaintStatus,
    LocationData,
)
from app.services.gamification import get_citizen_impact_stats, get_ward_leaderboard

client = TestClient(app)


def test_gamification_rewards_schema_clean_title_key():
    stats = get_citizen_impact_stats("citizen@civiclens.org", complaints=[])
    assert len(stats["rewards"]) == 2
    for reward in stats["rewards"]:
        assert "title" in reward
        assert "title-[#287C73]" not in reward
        assert "cost_karma" in reward


def test_dynamic_citizen_impact_and_leaderboard_endpoints():
    comp = Complaint(
        id="c-karma-test-01",
        tracking_number="CL-KARMA-01",
        title="Broken streetlight at corner",
        description="Streetlight dark for 3 days",
        category=ComplaintCategory.STREETLIGHT_ELECTRICAL,
        priority=PriorityLevel.P2,
        priority_reason="Night safety",
        status=ComplaintStatus.RESOLVED,
        location=LocationData(lat=19.9975, lng=73.7898, ward="Ward 63"),
        submitted_by_email="citizen@civiclens.org",
    )
    db_store.add_complaint(comp)
    try:
        res_impact = client.get("/api/intelligence/citizen-impact", params={"email": "citizen@civiclens.org"})
        assert res_impact.status_code == 200
        impact = res_impact.json()
        assert impact["user_email"] == "citizen@civiclens.org"
        assert impact["reports_logged"] >= 1
        assert impact["civic_karma_points"] > 150

        res_lb = client.get("/api/intelligence/leaderboard")
        assert res_lb.status_code == 200
        lb = res_lb.json()
        assert len(lb) >= 5
        assert lb[0]["rank"] == 1
        assert lb[0]["karma"] >= lb[1]["karma"]
    finally:
        db_store.delete_complaint("c-karma-test-01")
