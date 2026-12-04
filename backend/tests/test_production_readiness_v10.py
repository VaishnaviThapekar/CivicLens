import json
from pathlib import Path
from unittest.mock import patch
import jwt
from fastapi.testclient import TestClient

from app.main import app
from app.routes import auth
from app.db.store import DataStore, db_store
from app.db.session import SessionLocal
from app.db.models import ComplaintModel, UserModel
from app.models.schemas import (
    Complaint,
    ComplaintCategory,
    PriorityLevel,
    ComplaintStatus,
    LocationData,
)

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


def test_google_oauth_strict_rejection_in_production_mode(monkeypatch):
    prev_demo = auth.DEMO_MODE
    auth.DEMO_MODE = False
    try:
        # 1. Empty payload rejected (no default citizen login)
        res_empty = client.post("/api/auth/oauth/google")
        assert res_empty.status_code == 401

        # 2. Mock/test token strings rejected in production
        for tok in ["valid_google_oauth_token_signature", "test_token_12345", "mock_oauth_token_123"]:
            res_mock = client.post("/api/auth/google", json={"id_token": tok, "email": "admin@civiclens.org"})
            assert res_mock.status_code == 401

        # 3. Unverified JWT with forged Google issuer rejected when tokeninfo fails
        forged_jwt = jwt.encode({"iss": "https://accounts.google.com", "email": "admin@civiclens.org"}, "attacker_key", algorithm="HS256")
        with patch("urllib.request.urlopen", side_effect=RuntimeError("tokeninfo rejected")):
            res_forged = client.post("/api/auth/google", json={"id_token": forged_jwt})
        assert res_forged.status_code == 401

        # 4. Unverified email rejected
        unverified_claims = {
            "iss": "https://accounts.google.com",
            "email": "unverified@gmail.com",
            "email_verified": "false",
        }
        with patch("urllib.request.urlopen", return_value=_MockHTTPResponse(unverified_claims)):
            res_unverified = client.post("/api/auth/google", json={"id_token": "real_oidc_token_12345"})
        assert res_unverified.status_code == 401

        # 5. Audience mismatch rejected when GOOGLE_CLIENT_ID is configured
        monkeypatch.setenv("GOOGLE_CLIENT_ID", "expected-client-id.apps.googleusercontent.com")
        wrong_aud_claims = {
            "iss": "https://accounts.google.com",
            "email": "user@gmail.com",
            "email_verified": "true",
            "aud": "other-app.apps.googleusercontent.com",
            "exp": "9999999999",
        }
        with patch("urllib.request.urlopen", return_value=_MockHTTPResponse(wrong_aud_claims)):
            res_aud = client.post("/api/auth/google", json={"id_token": "real_oidc_token_12345"})
        assert res_aud.status_code == 401

        # 6. Valid audience, issuer, expiry, and verified email succeeds
        valid_claims = {
            "iss": "https://accounts.google.com",
            "email": "verified.citizen@gmail.com",
            "email_verified": "true",
            "name": "Verified Citizen",
            "aud": "expected-client-id.apps.googleusercontent.com",
            "exp": "9999999999",
        }
        with patch("urllib.request.urlopen", return_value=_MockHTTPResponse(valid_claims)):
            res_ok = client.post("/api/auth/google", json={"id_token": "real_oidc_token_12345"})
        assert res_ok.status_code == 200
        body = res_ok.json()
        assert body["user"]["email"] == "verified.citizen@gmail.com"
        assert "password_hash" not in body["user"]
        assert "password_salt" not in body["user"]
    finally:
        auth.DEMO_MODE = prev_demo


def test_user_password_salt_and_sql_persistence_across_restart():
    email = "sql.persisted.user@civiclens.org"
    auth.USERS_DB.pop(email, None)
    db = SessionLocal()
    try:
        db.query(UserModel).filter(UserModel.email == email).delete()
        db.commit()
    finally:
        db.close()

    res_reg = client.post("/api/auth/register", json={
        "email": email,
        "password": "StrongPassword!2026",
        "full_name": "SQL Persisted User",
    })
    assert res_reg.status_code == 200

    # Simulate process restart: evict from in-memory USERS_DB and db_store caches
    auth.USERS_DB.pop(email, None)
    db_store.users.pop(email, None)
    db_store.user_passwords.pop(email, None)
    db_store._load_from_sql()

    res_login = client.post("/api/auth/login", json={
        "email": email,
        "password": "StrongPassword!2026",
    })
    assert res_login.status_code == 200
    token = res_login.json()["access_token"]

    res_profile = client.get("/api/auth/profile", headers={"Authorization": f"Bearer {token}"})
    assert res_profile.status_code == 200
    assert res_profile.json()["profile"]["email"] == email
    assert "password_hash" not in res_profile.json()["profile"]
    assert "password_salt" not in res_profile.json()["profile"]


def test_complaint_sql_sync_and_hydration(tmp_path):
    comp = Complaint(
        id="c-sql-sync-001",
        tracking_number="CL-SQL-2026-001",
        title="Broken water main SQL persistence check",
        description="Leakage persisted across restarts in SQLAlchemy store",
        category=ComplaintCategory.WATER_LEAKAGE,
        priority=PriorityLevel.P1,
        priority_reason="Critical infrastructure leak",
        status=ComplaintStatus.SUBMITTED,
        location=LocationData(lat=19.9975, lng=73.7898, ward="Ward 63"),
        submitted_by_email="citizen@civiclens.org",
    )
    db_store.add_complaint(comp)

    # Hydrate into a fresh DataStore instance with no JSON file present
    empty_json_path = tmp_path / "nonexistent_store.json"
    reloaded = DataStore(persistence_file=empty_json_path, enable_sql=True)
    reloaded_comp = reloaded.get_complaint_by_id("c-sql-sync-001")
    assert reloaded_comp is not None
    assert reloaded_comp.tracking_number == "CL-SQL-2026-001"
    assert reloaded_comp.title == "Broken water main SQL persistence check"

    # Cleanup test record
    db_store.delete_complaint("c-sql-sync-001")


def test_postgres_driver_pinned_in_requirements():
    req_path = Path(__file__).parent.parent / "requirements.txt"
    content = req_path.read_text(encoding="utf-8")
    assert "sqlalchemy==" in content
    assert "psycopg2-binary==" in content
