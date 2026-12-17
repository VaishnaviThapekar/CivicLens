from fastapi.testclient import TestClient

from app.main import app
from app.db.store import db_store
from app.models.schemas import Complaint, ComplaintCategory, PriorityLevel, ComplaintStatus, LocationData
from app.services.geo_intelligence import (
    WARD_BOUNDARIES,
    parse_wkt_polygon,
    point_in_polygon,
    get_ward_boundaries_geojson,
    resolve_geolocation,
)

client = TestClient(app)


def test_point_in_polygon_containment():
    ring_w63 = parse_wkt_polygon(WARD_BOUNDARIES["Ward 63"]["postgis_wkt"])
    assert len(ring_w63) >= 4
    assert point_in_polygon(19.9975, 73.7898, ring_w63) is True
    assert point_in_polygon(19.9850, 73.7650, ring_w63) is False

    # Coordinates inside Ward 18 polygon resolve directly to Ward 18 without preferred_ward
    loc = resolve_geolocation(19.9850, 73.7650)
    assert loc.ward == "Ward 18"
    assert loc.location_status == "RESOLVED"


def test_ward_boundaries_geojson_collection_and_endpoint():
    comp = Complaint(
        id="c-geo-v14-1",
        tracking_number="CL-GEO-001",
        title="Drainage block",
        description="GeoJSON count check",
        category=ComplaintCategory.DRAINAGE_FLOODING,
        priority=PriorityLevel.P2,
        priority_reason="Ward test",
        status=ComplaintStatus.SUBMITTED,
        location=LocationData(lat=19.9850, lng=73.7650, ward="Ward 18"),
    )
    db_store.add_complaint(comp)
    try:
        fc = get_ward_boundaries_geojson()
        assert fc["type"] == "FeatureCollection"
        assert len(fc["features"]) == len(WARD_BOUNDARIES)
        w18 = next(f for f in fc["features"] if f["properties"]["ward_id"] == "Ward 18")
        assert w18["geometry"]["type"] == "Polygon"
        assert w18["properties"]["complaint_count"] >= 1

        res = client.get("/api/intelligence/wards/geojson")
        assert res.status_code == 200
        body = res.json()
        assert body["type"] == "FeatureCollection"
        assert len(body["features"]) >= 4
    finally:
        db_store.delete_complaint("c-geo-v14-1")
