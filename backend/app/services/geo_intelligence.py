import re
from typing import Dict, Any, Optional, List, Tuple
from app.models.schemas import LocationData
from app.services.duplicate_detector import calculate_haversine_distance_meters

WARD_BOUNDARIES = {
    "Ward 63": {
        "city": "Nashik",
        "ward_name": "Ward 63 (College Road)",
        "zone": "Zone 4",
        "road_name": "College Road Main Arterial",
        "nearest_landmark": "Near City Campus Gate 2",
        "centroid_lat": 19.9975,
        "centroid_lng": 73.7898,
        "postgis_wkt": "POLYGON((73.7850 19.9950, 73.7950 19.9950, 73.7950 20.0050, 73.7850 20.0050, 73.7850 19.9950))"
    },
    "Ward 12": {
        "city": "Nashik",
        "ward_name": "Ward 12 (MG Road Market)",
        "zone": "Zone 1",
        "road_name": "MG Road Main Corridor",
        "nearest_landmark": "Central Market Complex",
        "centroid_lat": 20.0030,
        "centroid_lng": 73.7830,
        "postgis_wkt": "POLYGON((73.7780 19.9980, 73.7880 19.9980, 73.7880 20.0080, 73.7780 20.0080, 73.7780 19.9980))"
    },
    "Ward 45": {
        "city": "Nashik",
        "ward_name": "Ward 45 (Gangapur Road)",
        "zone": "Zone 2",
        "road_name": "Gangapur Road Avenue",
        "nearest_landmark": "Opposite High School Complex",
        "centroid_lat": 19.9930,
        "centroid_lng": 73.7750,
        "postgis_wkt": "POLYGON((73.7700 19.9880, 73.7800 19.9880, 73.7800 19.9980, 73.7700 19.9980, 73.7700 19.9880))"
    },
    "Ward 18": {
        "city": "Nashik",
        "ward_name": "Ward 18 (Indira Nagar)",
        "zone": "Zone 3",
        "road_name": "Indira Nagar Ring Road",
        "nearest_landmark": "Near Municipal Water Tank",
        "centroid_lat": 19.9850,
        "centroid_lng": 73.7650,
        "postgis_wkt": "POLYGON((73.7600 19.9800, 73.7700 19.9800, 73.7700 19.9900, 73.7600 19.9900, 73.7600 19.9800))"
    }
}


def parse_wkt_polygon(wkt: str) -> List[List[float]]:
    """Parses a PostGIS WKT POLYGON string into GeoJSON [lng, lat] ring coordinates."""
    match = re.search(r"POLYGON\(\(([^)]+)\)\)", wkt)
    if not match:
        return []
    coords: List[List[float]] = []
    for pair in match.group(1).split(","):
        parts = pair.strip().split()
        if len(parts) >= 2:
            coords.append([float(parts[0]), float(parts[1])])
    return coords


def point_in_polygon(lat: float, lng: float, ring: List[List[float]]) -> bool:
    """Ray-casting Point-in-Polygon containment check against [lng, lat] GeoJSON ring."""
    if len(ring) < 3:
        return False
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        intersects = ((yi > lat) != (yj > lat)) and (
            lng < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-12) + xi
        )
        if intersects:
            inside = not inside
        j = i
    return inside


def get_ward_boundaries_geojson(complaints: Optional[List[Any]] = None) -> Dict[str, Any]:
    """Exports ward boundaries as an RFC 7946 GeoJSON FeatureCollection with live incident counts."""
    if complaints is None:
        try:
            from app.db.store import db_store
            complaints = db_store.get_all_complaints()
        except Exception:
            complaints = []

    counts: Dict[str, int] = {}
    for c in complaints:
        w = getattr(getattr(c, "location", None), "ward", None)
        if w:
            counts[w] = counts.get(w, 0) + 1

    features = []
    for ward_id, data in WARD_BOUNDARIES.items():
        ring = parse_wkt_polygon(data["postgis_wkt"])
        features.append({
            "type": "Feature",
            "id": ward_id,
            "properties": {
                "ward_id": ward_id,
                "ward_name": data["ward_name"],
                "zone": data["zone"],
                "city": data["city"],
                "centroid": [data["centroid_lng"], data["centroid_lat"]],
                "complaint_count": counts.get(ward_id, 0),
            },
            "geometry": {
                "type": "Polygon",
                "coordinates": [ring],
            },
        })

    return {
        "type": "FeatureCollection",
        "name": "CivicLens_Municipal_Ward_Boundaries",
        "features": features,
    }


def resolve_geolocation(lat: float, lng: float, preferred_ward: Optional[str] = None) -> LocationData:
    """
    Point-in-Polygon & Proximity Geospatial Reverse Geocoding Engine.
    Checks true polygon containment first, then falls back to closest ward centroid.
    Safeguards against silent default fallback if location is missing/unknown.
    """
    if lat == 0.0 and lng == 0.0:
        return LocationData(
            lat=0.0,
            lng=0.0,
            address="GPS Unavailable — Pending Location Selection",
            city="Nashik",
            ward="UNKNOWN",
            zone="UNASSIGNED",
            road_name="Unspecified Road",
            nearest_landmark="Pending Citizen Input",
            location_status="UNKNOWN",
            postgis_geometry="ST_SetSRID(ST_Point(0, 0), 4326)"
        )

    matched_ward_key = preferred_ward if preferred_ward in WARD_BOUNDARIES else None

    if not matched_ward_key:
        for w_key, data in WARD_BOUNDARIES.items():
            ring = parse_wkt_polygon(data["postgis_wkt"])
            if point_in_polygon(lat, lng, ring):
                matched_ward_key = w_key
                break

    if not matched_ward_key:
        min_dist = float("inf")
        closest_w = "Ward 63"
        for w_key, data in WARD_BOUNDARIES.items():
            dist = calculate_haversine_distance_meters(lat, lng, data["centroid_lat"], data["centroid_lng"])
            if dist < min_dist:
                min_dist = dist
                closest_w = w_key
        matched_ward_key = closest_w

    boundary = WARD_BOUNDARIES[matched_ward_key]

    return LocationData(
        lat=round(lat, 6),
        lng=round(lng, 6),
        address=f"{boundary['road_name']}, {boundary['ward_name']}, {boundary['city']}",
        city=boundary["city"],
        ward=matched_ward_key,
        zone=boundary["zone"],
        road_name=boundary["road_name"],
        nearest_landmark=boundary["nearest_landmark"],
        location_status="RESOLVED",
        postgis_geometry=f"ST_SetSRID(ST_Point({round(lng, 6)}, {round(lat, 6)}), 4326)"
    )
