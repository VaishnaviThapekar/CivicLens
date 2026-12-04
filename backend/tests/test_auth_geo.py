import io
import json
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app
from app.services.geo_intelligence import resolve_geolocation

client = TestClient(app)


class _MockHTTPResponse:
    def __init__(self, payload: dict, status: int = 200):
        self.status = status
        self._body = json.dumps(payload).encode("utf-8")

    def read(self):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def test_login_auth():
    payload = {"email": "citizen@civiclens.org", "password": "password123"}
    res = client.post("/api/auth/login", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["user"]["role"] == "Citizen"


def test_google_oauth():
    mock_claims = {
        "iss": "https://accounts.google.com",
        "email": "citizen@civiclens.org",
        "email_verified": "true",
        "name": "Alex Morgan",
    }
    with patch("urllib.request.urlopen", return_value=_MockHTTPResponse(mock_claims)):
        res = client.post("/api/auth/oauth/google", json={"id_token": "real_signed_google_oidc_token_123"})
    assert res.status_code == 200
    assert "access_token" in res.json()
    assert "password_hash" not in res.json()["user"]


def test_otp_flow():
    from app.routes import auth
    prev_demo = auth.DEMO_MODE
    auth.DEMO_MODE = True
    try:
        res_send = client.post("/api/auth/otp/send", json={"phone": "+91 98765 43210"})
        assert res_send.status_code == 200
        res_verify = client.post("/api/auth/otp/verify", json={"phone": "+91 98765 43210", "otp": "123456"})
        assert res_verify.status_code == 200
    finally:
        auth.DEMO_MODE = prev_demo


def test_geolocation_intelligence():
    loc = resolve_geolocation(19.9975, 73.7898, "Ward 63")
    assert loc.city == "Nashik"
    assert loc.ward == "Ward 63"
    assert "ST_SetSRID" in loc.postgis_geometry
