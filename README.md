# CivicLens — AI-Powered Civic Intelligence Platform

[![CI Pipeline](https://github.com/VaishnaviThapekar/CivicLens/actions/workflows/ci.yml/badge.svg)](https://github.com/VaishnaviThapekar/CivicLens/actions)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI_0.110-009688.svg?logo=fastapi)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js_14-black.svg?logo=next.js)](https://nextjs.org)
[![Python Tests](https://img.shields.io/badge/Unit_Tests-121_Passed-brightgreen.svg)](backend/tests)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

CivicLens turns citizen reports into verified, prioritized, intelligently routed municipal actions—and verifies whether reported civic problems were actually fixed using multimodal computer vision, spatial clustering, and automated evidence validation.

---

## 🌟 Core AI & Municipal Capabilities

1. **👁️ Multimodal Computer Vision**: Detects potholes, garbage dumps, clogged drains, water leaks, and broken streetlights directly from photos with dimension estimation, bounding boxes, and severity risk scoring.
2. **🗣️ Multilingual NLP & Sentiment Urgency**: Speech-to-text and intent parsing supporting **Marathi** (*"इथे रस्त्यावर खूप मोठा खड्डा आहे"*), **Hindi** (*"यहाँ सड़क पूरी तरह टूट गई है"*), and **English** with landmark proximity detection (schools, hospitals, transit hubs).
3. **📍 Spatial Incident Clustering (DBSCAN / Haversine)**: Merges dozens of independent citizen reports within a 500m radius into unified incident clusters, escalating $\ge 3$ reports to `P1 — Critical` priority to address systemic root causes.
4. **🔎 Closed-Loop Resolution Verification**: Compares the original grievance image (**BEFORE**) against ground officer evidence (**AFTER**) using perceptual hashing (dHash) and Structural Similarity (SSIM) to prevent fraudulent or recycled resolution submissions.
5. **💰 Material Quantifier & Repair Cost Estimator (₹ INR)**: Automatically calculates asphalt mix tonnage, gravel aggregate, PVC piping, crew team days, and municipal budget estimates based on defect category, area ($m^2$), and severity.
6. **🚁 Subsurface Thermal Leaks & Aerial Drone Feeds**: Ingests acoustic/infrared thermal telemetry and drone audit imagery for municipal infrastructure monitoring.
7. **🗳️ Participatory Budgeting & Citizen Governance**: Karma-weighted citizen voting on municipal ward capital projects and infrastructure upgrades.
8. **📑 Municipal Ward Audit PDF Dossier & CPGRAMS Export**: Formats printable municipal dossiers with ward SLA compliance metrics, spatial defect breakdown, and Central Government CPGRAMS-compliant exports.
9. **🛡️ Enterprise Security & Observability**:
   - OWASP security headers (`nosniff`, `DENY`, `XSS`, `HSTS`, `strict-origin`)
   - Sliding-window IP rate limiting with `Retry-After` headers
   - Prometheus metrics exporter (`/metrics`) and health telemetry (`/health`)
   - Role-Based Access Control (`Citizen`, `Officer`, `Supervisor`, `Administrator`)
   - Cryptographic PyJWT token authentication and OIDC verification

---

## 🏗️ System Architecture

```
civiclens/
├── .github/
│   └── workflows/ci.yml       # Automated GitHub Actions CI pipeline
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI entry point, middlewares & route registration
│   │   ├── models/schemas.py  # Pydantic data contracts & schemas
│   │   ├── db/
│   │   │   ├── models.py      # SQLAlchemy declarative ORM models
│   │   │   ├── session.py     # Database engine & session manager
│   │   │   └── store.py       # High-speed datastore persistence
│   │   ├── middleware/
│   │   │   └── security_health.py # OWASP headers, rate limiter & Prometheus metrics
│   │   ├── services/
│   │   │   ├── ai_vision.py       # Computer Vision, SSIM & dHash verification
│   │   │   ├── spatial_cluster.py # Haversine clustering & root-cause engine
│   │   │   ├── nlp_routing.py     # Multilingual NLP intent & sentiment engine
│   │   │   ├── material_quantifier.py # Material & repair budget estimator (₹ INR)
│   │   │   ├── thermal_leak_detector.py # Subsurface infrared acoustic leak analyzer
│   │   │   ├── participatory_budgeting.py # Karma-weighted citizen voting engine
│   │   │   ├── pdf_export.py      # Municipal Ward audit dossier generator
│   │   │   └── openapi_export.py  # OpenAPI 3.0 to Postman v2.1 collection converter
│   │   └── routes/
│   │       ├── auth.py            # RBAC JWT authentication, Google OAuth & OTP
│   │       ├── complaints.py      # Multimodal complaint CRUD & citizen actions
│   │       ├── verification.py    # AI Resolution evidence verification
│   │       ├── officer.py         # Field officer command queue & repair submissions
│   │       ├── supervisor.py      # SLA escalation, contractor scores & CPGRAMS
│   │       ├── intelligence.py    # Spatial clusters, thermal telemetry & material costs
│   │       └── docs_export.py     # OpenAPI & Postman export endpoints
│   ├── tests/                 # 117 automated unit test suite
│   ├── Dockerfile             # Production container image
│   └── requirements.txt       # Python dependencies
├── frontend/
│   ├── app/                   # Next.js 14 App Router (17 static routes)
│   │   ├── page.tsx           # CivicLens landing page
│   │   ├── citizen/page.tsx   # Citizen report portal & tracking
│   │   ├── officer/page.tsx   # Field officer verification queue
│   │   ├── supervisor/page.tsx# Supervisor SLA & contractor dashboard
│   │   ├── map/page.tsx       # Live geospatial incident map
│   │   └── analytics/page.tsx # Predictive civic intelligence
│   ├── lib/api.ts             # Typed API client with JWT support
│   └── Dockerfile             # Next.js multi-stage production container
├── docker-compose.yml         # Multi-container orchestration (Backend + Frontend + Postgres)
└── README.md
```

---

## 🚀 Quick Start Guide

### Option 1: Docker Compose (Recommended for Production)

Run the entire platform with PostgreSQL, FastAPI backend, and Next.js frontend:

```bash
docker compose up --build
```

- **Frontend App**: [http://localhost:3000](http://localhost:3000)
- **FastAPI Backend**: [http://localhost:8000](http://localhost:8000)
- **Interactive API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Prometheus Metrics**: [http://localhost:8000/metrics](http://localhost:8000/metrics)
- **Health Check**: [http://localhost:8000/health](http://localhost:8000/health)

---

### Option 2: Local Development Setup

#### 1. Backend Setup
```bash
cd backend
python -m venv venv
# Windows:
.\venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
python run.py
```

#### 2. Run Backend Unit Tests (121 Tests)
```bash
cd backend
python -m pytest tests/ -v
```

#### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

#### 4. Frontend Production Build
```bash
cd frontend
npm run build
```

---

## 📡 API Endpoints & Capabilities Reference

| Method | Endpoint | Description | Role / Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register new citizen account | Public |
| `POST` | `/api/auth/login` | Login with email/password to retrieve JWT | Public |
| `POST` | `/api/auth/otp/send` | Request phone verification OTP | Public |
| `POST` | `/api/auth/google` | Google OIDC verified token login | Public |
| `POST` | `/api/complaints` | Submit multimodal civic grievance | Citizen |
| `GET` | `/api/complaints` | Get public grievances (sanitized) | Public |
| `GET` | `/api/complaints/my` | Get user's submitted grievances | Authenticated |
| `POST` | `/api/verification/verify-resolution` | AI anti-fraud resolution verification | Officer |
| `GET` | `/api/intelligence/clusters` | Spatial clusters & root cause analysis | Supervisor / Admin |
| `GET` | `/api/intelligence/material-estimate/{id}` | Material & repair budget quantifier (₹ INR) | Authenticated |
| `GET` | `/api/intelligence/drone-audits` | Subsurface thermal & aerial drone audits | Supervisor / Admin |
| `GET` | `/api/intelligence/export-audit-pdf` | Printable municipal ward audit dossier | Supervisor / Admin |
| `POST` | `/api/supervisor/cpgrams/sync/{id}` | Central government CPGRAMS export | Supervisor / Admin |
| `GET` | `/api/docs/openapi.json` | Download full OpenAPI 3.0 specification | Public |
| `GET` | `/api/docs/postman-collection.json` | Export Postman Collection v2.1 | Public |
| `GET` | `/health` | Healthcheck & system uptime metrics | Public |
| `GET` | `/metrics` | Prometheus metrics exposition format | Public |

---

## ☁️ Cloud Deployment (Render + Vercel)

- **Backend + PostgreSQL (`render.yaml`)**: Connect the repository to [Render](https://render.com) as a Blueprint using [`render.yaml`](render.yaml). It provisions a managed PostgreSQL database (`civiclens-postgres`) and deploys the FastAPI Docker service (`civiclens-backend`) with `DEMO_MODE=false`, auto-generated `JWT_SECRET`, and `/health` health checks.
- **Frontend (`frontend/vercel.json`)**: Import the `frontend/` directory into [Vercel](https://vercel.com) (uses [`frontend/vercel.json`](frontend/vercel.json)) and configure:
  - `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com/api`
  - `NEXT_PUBLIC_WS_URL=wss://<your-render-service>.onrender.com/ws`

---

## 🧪 Testing & Verification Status

- **Backend Pytest**: **121 / 121 tests passing** (100% pass rate).
- **Frontend Next.js**: `npx tsc --noEmit` clean & **17 / 17 static routes** compiling cleanly without errors.
- **Continuous Integration**: GitHub Actions automated pipeline testing both backend and frontend on every commit.

---

## 📄 License
This project is licensed under the MIT License.
