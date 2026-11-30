# CDSCO Medical Device Submission Dossier Builder

A full-stack regulatory workspace and automated document engineering platform built for **India's Medical Devices Rules, 2017 (MDR 2017)** and the **CDSCO SUGAM / MD-Online Portal**. It replaces manual folder curation and error-prone PDF wrangling with a guided filing workspace, automated statutory document compilation (**Engine 1**), and Fourth Schedule master dossier assembly under the 10.0 MB portal upload ceiling (**Engine 2**).

> [!IMPORTANT]
> **Documentation & Handover Entry Points**
> - **Full Project Documentation & Screen Walkthrough:** [`docs/PROJECT_DOCUMENTATION.md`](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/PROJECT_DOCUMENTATION.md)
> - **Master Engineering & Architecture Compendium:** [`docs/MASTER_PROJECT_HANDOVER_AND_ARCHITECTURE.md`](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/MASTER_PROJECT_HANDOVER_AND_ARCHITECTURE.md)
> - **Live Milestone & Phase 3 Roadmap Tracker:** [`docs/project-status.md`](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/project-status.md)

---

## Project Status

- **Phase 1 (Platform Core, Ingestion Vault & Workspace Shell):** 100% Complete
- **Phase 2 (Engine 1 Pro-Forma Generation, Engine 2 Master Dossier Assembly & Guided UI Rework):** 100% Complete
- **Phase 3 (Additional MD/IVD Pathway Blueprints, Pre-Flight Validation Engine, Live SUGAM Co-Pilot, ZIP Exporter & Production Hardening):** Scheduled for incoming team (see `docs/project-status.md`)
- **Automated Test Suite:** 218 backend tests (`tests/api/` and `tests/unit/`); Next.js ESLint, TypeScript (`tsc --noEmit`), and production build verified clean.

---

## Key Implemented Capabilities

1. **6-Question Guided Onboarding (`/submissions/new`):**
   - Plain-language questionnaire covering intended Indian activity (`MD-14` Commercial Import vs `MD-7` Domestic Class C/D Manufacturing), device category (`Medical Device` vs `IVD`) with automatic statutory risk constraints, Device Family naming, 4 yes/no applicability flags, reusable corporate profiles, and a tailored launch summary.
2. **Clean Collapsible Workspace (`/submissions/[id]`):**
   - Slim single-line header bar (`Tracking ID`, overall progress bar, `Portal Details`, `Compile 10MB`, `Evidence Vault`, `Guide` toggle) paired with a ~240px collapsible Left Section Accordion (`Legal & Setup`, `Certificates & QMS`, `Plant Master`, `Device Master`, `Undertakings`) where only the active section expands to display its progress bar and directly clickable step list, alongside the single-form center canvas and collapsible Right Guide Drawer.
3. **Engine 1 — Automated Statutory Document Generation:**
   - Dual fulfillment per slot (**Option A: Upload PDF/DOCX/Image** or **Option B: Generate via Guided Questions**) across 7 templates: Covering Letter, 15-Clause Essential Principles Checklist, Declaration of Conformity, Non-Commercial Undertaking, Fifth Schedule Undertaking, TR-6 BharatKosh Fee Summary, and Power of Attorney (`.docx` via `docxtpl` with 2.5" stamp-paper clearance and live in-browser PDF preview).
4. **Evidence Vault & Cross-Step Reuse:**
   - Deduplicated document repository with keyword search, instant byte-range PDF/DOCX preview (`?format=pdf`), and one-click cross-slot linking without duplicate uploads.
5. **Engine 2 — Master Dossier Assembly & 10.0 MB Optimization:**
   - Async `BackgroundTasks` compiler generating unified **Device Master File (DMF - Part III)** and **Plant Master File (PMF - Part II)** PDFs with dynamic Cover Page, Two-Pass Table of Contents, continuous Bates stamps (`{prefix}-{page:04d}`), outline bookmarks, and a 3-tier 10.0 MB optimization cascade (`pikepdf` deflation, 150 DPI Lanczos resampling, and Tier 3 Core + Annexure split) with a visual Threshold Gauge.

---

## Quickstart Guide

### Option A: Single-Command Docker Compose (Recommended)

```bash
docker compose up --build
```

Services started:
- **PostgreSQL 15 (`cdsco-postgres`):** Port `5433` (avoids local Windows PostgreSQL conflicts on `5432`)
- **FastAPI Backend:** `http://localhost:8000` (Swagger UI: `http://localhost:8000/docs`)
- **Next.js 14 Frontend:** `http://localhost:3000`

Stop containers:
```bash
docker compose down
```

### Option B: Local Host Development Setup (Windows PowerShell)

1. Copy `.env.example` to `.env` if needed, and start PostgreSQL on port `5433`:
   ```powershell
   docker compose up -d db
   ```
2. Run migrations and start the FastAPI backend:
   ```powershell
   cd backend
   .venv\Scripts\alembic upgrade head
   cd ..
   backend\.venv\Scripts\uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload
   ```
3. Start the Next.js frontend:
   ```powershell
   npm --prefix frontend run dev
   ```
   Open `http://localhost:3000`.

---

## Verification & Quality Checks

- **Backend Full Test Suite (218 tests — requires PostgreSQL running on port `5433`):**
  ```powershell
  backend\.venv\Scripts\pytest -q
  ```
- **Offline Unit Tests Only (without running PostgreSQL):**
  ```powershell
  backend\.venv\Scripts\pytest tests/unit -k "not (test_sync_blueprints_to_db_and_query or test_generate_and_fulfill_slot_transaction or test_job_runner)" -q
  ```
- **Frontend Lint, Typecheck & Build:**
  ```powershell
  npm --prefix frontend run lint
  Push-Location frontend; npx tsc --noEmit; Pop-Location
  npm --prefix frontend run build
  ```

---

## Documentation Index

See [`docs/README.md`](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/README.md) for the complete organized index across product docs, active UI/UX specifications, technical references (`01` through `08`), and engineering handover manuals.
