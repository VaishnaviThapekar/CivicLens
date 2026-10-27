import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect, APIRouter, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from datetime import datetime
from typing import Optional

from app.routes import complaints, verification, officer, intelligence, supervisor, auth, docs_export
from app.routes.auth import require_role, get_current_user_email
from app.services.pdf_export import generate_audit_report
from app.services.websocket_manager import manager
from app.db.store import db_store
from app.db.session import init_db
from app.middleware.security_health import (
    SecurityHeadersMiddleware,
    RateLimitMiddleware,
    get_system_metrics_data,
    generate_prometheus_metrics
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize database schema & seed initial accounts if empty
    try:
        init_db()
    except Exception as e:
        print(f"Database initialization warning: {e}")
    yield
    # Shutdown: Safely flush active in-memory collections to disk
    try:
        db_store._save_to_disk()
    except Exception as e:
        print(f"Datastore shutdown flush notice: {e}")

app = FastAPI(
    title="CivicLens — AI-Powered Civic Intelligence API",
    description="Multimodal Civic Grievance Processing, Geospatial Incident Clustering, and AI Resolution Verification Engine.",
    version="1.4.0",
    lifespan=lifespan
)

# Mount Security Headers & Rate Limiting Middlewares
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)

# Secure CORS middleware configuration for production & local clients
custom_origins = os.getenv("CORS_ORIGINS", "").split(",") if os.getenv("CORS_ORIGINS") else []
ALLOWED_ORIGINS = list(set([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "https://civiclens.vercel.app"
] + [o.strip() for o in custom_origins if o.strip()]))

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Include standard API Routers (/api)
app.include_router(auth.router)
app.include_router(complaints.router)
app.include_router(verification.router)
app.include_router(officer.router)
app.include_router(intelligence.router)
app.include_router(supervisor.router)
app.include_router(docs_export.router)

# API v1 Versioning Prefix Alias (/api/v1)
v1_router = APIRouter(prefix="/api/v1")
v1_router.include_router(auth.router)
v1_router.include_router(complaints.router)
v1_router.include_router(verification.router)
v1_router.include_router(officer.router)
v1_router.include_router(intelligence.router)
v1_router.include_router(supervisor.router)
v1_router.include_router(docs_export.router)
app.include_router(v1_router)

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: Optional[str] = None):
    # Enforce WebSocket JWT token authentication
    effective_token = token
    if not effective_token:
        auth_hdr = websocket.headers.get("authorization") or websocket.headers.get("sec-websocket-protocol")
        if auth_hdr:
            effective_token = auth_hdr.replace("Bearer ", "").strip()

    if not effective_token:
        await websocket.close(code=4001, reason="Unauthorized connection: Authentication token required")
        return

    try:
        user_email = get_current_user_email(f"Bearer {effective_token}")
    except Exception:
        await websocket.close(code=4001, reason="Unauthorized connection: Invalid or expired token")
        return

    await manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            # Echo ping / heartbeat
            await websocket.send_json({"type": "HEARTBEAT_ACK", "time": datetime.now().isoformat(), "user": user_email})
    except WebSocketDisconnect:
        manager.disconnect(websocket)

@app.get("/api/complaints/{complaint_id}/audit-dossier")
@app.get("/api/v1/complaints/{complaint_id}/audit-dossier")
def get_complaint_audit_dossier(
    complaint_id: str,
    user: dict = Depends(require_role("Supervisor", "Administrator"))
):
    complaint = db_store.get_complaint_by_id(complaint_id)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return generate_audit_report(complaint)

@app.get("/health")
@app.get("/api/health")
@app.get("/api/v1/health")
def health_check():
    return get_system_metrics_data(db_store)

@app.get("/metrics")
@app.get("/api/metrics")
@app.get("/api/v1/metrics")
def metrics_exporter():
    content = generate_prometheus_metrics(db_store)
    return PlainTextResponse(content=content, media_type="text/plain; version=0.0.4")

@app.get("/")
def root_status():
    return {
        "status": "online",
        "system": "CivicLens AI Engine",
        "api_versions": ["/api", "/api/v1"],
        "features": [
            "Multimodal NLP Intent Extraction & Sentiment Urgency",
            "Computer Vision Infrastructure Defect Detection",
            "Geospatial Incident Clustering (DBSCAN / Haversine)",
            "AI Resolution Verification & Anti-Fraud Evidence Matching",
            "Predictive Civic Risk Forecasting",
            "WebSocket Real-Time Live Status Broadcaster",
            "Supervisor Audit & Contractor SLA Escalation",
            "CPGRAMS Dossier Export Engine",
            "Prometheus Metrics & Health Exporter",
            "OpenAPI 3.0 & Postman Collection Exporter"
        ]
    }
