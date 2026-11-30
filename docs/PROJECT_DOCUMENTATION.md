# CDSCO Medical Device Submission Dossier Builder
## Complete Project Documentation & Handover Guide

**Version:** 2.0 (Phase 1 & Phase 2 Complete)  
**Regulatory Domain:** India Medical Devices Rules, 2017 (MDR 2017) — CDSCO SUGAM / MD-Online Portal  
**Tech Stack:** Next.js 14 (TypeScript, Tailwind CSS, React Query, React Hook Form, Zod) + FastAPI (Python 3.11+, Async SQLAlchemy 2.0, PostgreSQL 15, PyMuPDF, WeasyPrint, `docxtpl`, `pikepdf`, Pillow)  

---

## Table of Contents

1. [Executive Summary & Problem Solved](#1-executive-summary--problem-solved)
2. [Working Application Walkthrough & Media Slots](#2-working-application-walkthrough--media-slots)
3. [System Architecture & Processing Engines](#3-system-architecture--processing-engines)
4. [Implemented REST API Reference](#4-implemented-rest-api-reference)
5. [Database & Storage Design](#5-database--storage-design)
6. [Developer Setup, Testing & Clean Handover Packaging](#6-developer-setup-testing--clean-handover-packaging)
7. [Phase 3 Handover Roadmap (Remaining Scope)](#7-phase-3-handover-roadmap-remaining-scope)

---

## 1. Executive Summary & Problem Solved

Preparing a regulatory filing under **India's Medical Devices Rules, 2017 (MDR 2017)** requires compiling 36 to 48 distinct legal certificates, technical declarations, Plant Master File (PMF) chapters, and Device Master File (DMF) evidence before uploading them manually into the government's **CDSCO SUGAM / MD-Online Portal**.

### Real-World Submission Challenges Addressed
- **Jurisdictional & Risk Classification Mistakes:** Domestic manufacturing of Class C & D devices falls under the Central Licensing Authority (**Form MD-7**), whereas Class A & B fall under State Licensing Authorities (**Form MD-3**); commercial import falls under **Form MD-14**. Misfiling forfeits government fees paid via BharatKosh.
- **High Rejection Rate from Document Mismatches:** Covering Letters, Powers of Attorney, Essential Principles Checklists (Appendix II), and SUGAM form fields frequently fail scrutiny due to mismatched device names, variant lists, or missing statutory clauses.
- **Strict 10.0 MB Upload Limit per File:** The SUGAM portal rejects PDF files larger than `10,485,760` bytes (`10.0 MB`), causing regulatory teams to manually split and compress multi-hundred-page DMF/PMF dossiers.
- **No OCR Anti-Pattern:** Regulatory authorities require legally binding artifacts (apostilled scans, corporate stamps, crisp vector statutory letters). The platform avoids error-prone OCR reconstruction and instead combines structured form capture with deterministic vector PDF/`docx` generation and unaltered cryptographically hashed evidence storage.

### Implemented Platform Scope (Phase 1 + Phase 2)
- **Guided 6-Question Onboarding & Rule-Evaluated Checklists:** Automatically tailors applicable slots for **Form MD-14 (36 blueprint slots)** and **Form MD-7 (48 blueprint slots)** using product risk and technical predicates (`is_sterile`, `contains_software`, `contains_medicinal_substance`, `contains_animal_tissue`, `IVD`).
- **Focused Clean-Journey Workspace:** Replaces dense multi-column sidebars with a unified section bar, horizontal progress bars, clickable named step chips, collapsible Right Guide Drawer, and persistent `SUGAM Details` forms.
- **Engine 1 (Statutory Document Generation):** Generates 7 official CDSCO document types on demand from live submission + profile context.
- **Evidence Vault & Cross-Step Reuse:** Single-upload deduplicated storage with byte-range in-browser PDF/Word preview and one-click cross-step linking.
- **Engine 2 (Master Dossier Assembly & 10.0 MB Optimization):** Non-blocking background job pipeline compiling Fourth Schedule DMF (Part III) and PMF (Part II) PDFs with cover page, dynamic TOC, continuous Bates stamping, outline bookmarks, and a 3-tier `<= 10.0 MB` compression/split cascade.

---

## 2. Working Application Walkthrough & Media Slots

> [!NOTE]
> **Media Insertion Guide:** Save captured screenshots (`1440x900` PNGs) under `docs/screenshots/` and the end-to-end screen recording under `docs/media/cdsco_demo_walkthrough.mp4` using the exact filenames below so every link in this documentation resolves automatically.

### Screen Recording (End-to-End Walkthrough)
- **Demo Video File:** [`docs/media/cdsco_demo_walkthrough.mp4`](docs/media/cdsco_demo_walkthrough.mp4) *(Pending capture — recommended 3–4 minute walkthrough covering Dashboard -> Onboarding -> Engine 1 PDF/DOCX Generation -> SUGAM Details -> Evidence Vault -> Compile & Export 10MB).*

---

### 2.1 Submissions Dashboard (`/`)
Displays live filings (`Total Filings`, `In Progress`, `Ready for SUGAM`, `Needs Attention`), interactive summary-strip filters, keyword/pathway filters, progress percentages, and plain-language stage tags (`1. Applicant & Fee Setup` through `Ready to File`).

- **Screenshot Slot:** `docs/screenshots/01_dashboard.png`
<!-- Uncomment when captured:
![Submissions Dashboard](screenshots/01_dashboard.png)
-->

---

### 2.2 6-Question Guided Onboarding (`/submissions/new`)
Collects application setup one question at a time with linear progress tracking and smart statutory guardrails:
1. Activity intent (`Form MD-14` vs `Form MD-7`) and modality (`Fresh`, `Endorsement`, `Renewal`, `Post-Approval Change`).
2. Product type (`Medical Device` vs `IVD`) and Risk Class (`Class A`–`D` with invalid classes disabled automatically per authority rules).
3. Device Family / Brand Name with plain-language helper guidance.
4. Four Yes/No device attribute toggles (Sterile, Software/AI, Drug component, Animal tissue).
5. Saved organization profile cards or manual company entry.
6. Tailored journey preview (`Start Guided Workspace` with persistent loading indicator and cache hydration).

- **Screenshot Slots:**
  - `docs/screenshots/02_onboarding_pathway_and_risk.png`
  - `docs/screenshots/03_onboarding_summary.png`
<!-- Uncomment when captured:
![Onboarding Pathway and Risk Selection](screenshots/02_onboarding_pathway_and_risk.png)
![Onboarding Launch Summary](screenshots/03_onboarding_summary.png)
-->

---

### 2.3 Unified Section Workspace & Guided Filing Steps (`/submissions/[id]`)
Keeps form controls uncluttered in the center canvas while moving statutory explanations into the collapsible **Right Guide Drawer** (`? Open Guide`):
- **Row 1 (Unified Section Bar):** Filing sections (`1. Legal & Setup`, `2. Certificates & QMS`, `3. Plant Master`, `4. Device Master`, `5. Undertakings`), `SUGAM Details`, `Compile & Export (10MB)`, `Evidence Vault`, plus searchable `All Steps` menu.
- **Row 2 (Active Section Progress Bar & Named Step Chips):** Live progress bar (`X/Y (%)`) and directly clickable step chips allowing instant navigation across both completed and pending steps.

- **Screenshot Slot:** `docs/screenshots/04_workspace_guided_steps.png`
<!-- Uncomment when captured:
![Unified Workspace and Guided Steps](screenshots/04_workspace_guided_steps.png)
-->

---

### 2.4 Engine 1 — Automated Document Generation & In-Browser Verification
Slots supporting dual fulfillment allow switching between **Upload File** and **Generate Document**:
- Generates clean A4 statutory PDFs (with PyMuPDF Story table layout aligned cleanly across Windows/Linux) and Word `.docx` Power of Attorney pro-formas (`2.5"` top stamp-paper margin clearance).
- Keeps confirmation and `Preview` / `Download` actions on screen after generation so the user can inspect the document inside the `PdfViewerModal` (including on-the-fly `?format=pdf` inline preview for `.docx`) before moving to the next step.

- **Screenshot Slots:**
  - `docs/screenshots/05_engine1_pdf_preview.png`
  - `docs/screenshots/06_engine1_docx_preview.png`
<!-- Uncomment when captured:
![Engine 1 Generated PDF Verification Modal](screenshots/05_engine1_pdf_preview.png)
![Power of Attorney Word Document Preview](screenshots/06_engine1_docx_preview.png)
-->

---

### 2.5 SUGAM Web-Form Details (`PortalFieldsTab`)
Captures structured portal inputs (`Treasury & Modality`, `Agent & Foreign Site` / `Domestic Mfg Site`, `Device Identity`, `Model Variants`, conditional `Tech & Clinical Specs`, and `Review & Sync`) with immediate backend persistence on `Save, Lock & Continue`, `Split Steps | All on One Page` view toggle, conditional predicate hiding, and live Right Guide slot links.

- **Screenshot Slot:** `docs/screenshots/07_sugam_webform_details.png`
<!-- Uncomment when captured:
![SUGAM Web-Form Details and Synchronized Guide](screenshots/07_sugam_webform_details.png)
-->

---

### 2.6 Evidence Vault & Cross-Step Reuse (`EvidenceVaultTab`)
Central deduplicated listing of all uploaded or generated documents in the submission, displaying file size, page count, active requirement links, inline PDF/DOCX verification, and searchable `Reuse in Step` / `Attach from Vault` controls.

- **Screenshot Slot:** `docs/screenshots/08_evidence_vault_reuse.png`
<!-- Uncomment when captured:
![Evidence Vault and Searchable Cross-Step Reuse](screenshots/08_evidence_vault_reuse.png)
-->

---

### 2.7 Compile & Export — 10.0 MB Master Dossier Compiler (`AssemblyCenterTab`)
Opens directly to **Device Master File (DMF)** and **Plant Master File (PMF)** compilation with source readiness status, continuous Bates prefix configuration, live job polling, **10.0 MB SUGAM Threshold Gauge**, and artifact preview/download.

- **Screenshot Slot:** `docs/screenshots/09_compile_and_10mb_gauge.png`
<!-- Uncomment when captured:
![Compile and Export 10MB Threshold Gauge](screenshots/09_compile_and_10mb_gauge.png)
-->

---

## 3. System Architecture & Processing Engines

```mermaid
flowchart LR
    FE["Next.js 14 Frontend<br/>(Dashboard, 6-Q Onboarding, Option-A Workspace)"]
    API["FastAPI v1 REST API<br/>(/api/v1/*)"]
    DB[("PostgreSQL 15<br/>(Port 5433)")]
    DISK[("StorageProvider<br/>(Local / S3)")]
    E1["Engine 1: GeneratorService<br/>(Jinja2 + WeasyPrint/PyMuPDF + docxtpl)"]
    E2["Engine 2: AssemblyService<br/>(2-Pass Bates + Cover/TOC + 10MB Loop)"]

    FE -->|HTTP/JSON & Byte-Range Stream| API
    API --> DB
    API --> DISK
    API --> E1
    API -->|FastAPI BackgroundTasks| E2
    E1 --> DISK
    E2 --> DISK
```

### 3.1 Engine 1 — Statutory Document Generator (`backend/app/services/generator_service.py`)
1. Merges submission metadata, linked corporate profiles (`INDIAN_AGENT`, `FOREIGN_MANUFACTURER`, `DOMESTIC_MANUFACTURER`, `MANUFACTURING_SITE`), `portal_fields`, and user form answers into a unified template context.
2. **HTML-to-PDF Templates (`backend/app/templates/`):**
   - `covering_letter.html`
   - `essential_principles.html` (15-clause Appendix II matrix)
   - `declaration_of_conformity.html`
   - `non_commercial_undertaking.html`
   - `fifth_schedule_undertaking.html`
   - `tr6_fee_challan_summary.html`
   - Compiles via WeasyPrint on Linux/Docker, falling back transparently to `pymupdf.Story` on Windows environments without native GTK3/Cairo libraries.
3. **Word Pro-Forma Template:** `power_of_attorney_proforma.docx` rendered via `docxtpl`, preserving the 2.5-inch top margin for Indian stamp-paper / apostille execution and rendering dynamic model variant rows.

### 3.2 Engine 2 — Master Dossier Assembly & 10.0 MB Loop
Implemented across `dossier_manifest.py`, `assembly_service.py`, `pdf_compressor.py`, and `job_runner.py`:
1. **Chapter Resolution (`dossier_manifest.py`):** Maps Fourth Schedule DMF (Part III) and PMF (Part II) chapter trees against `regulatory_context` applicability predicates and linked evidence documents.
2. **Two-Pass Bates & TOC Compilation (`assembly_service.py`):**
   - Pass 1 measures chapter page counts and `dossier_cover_toc.html` offset.
   - Pass 2 merges all attached chapter PDFs sequentially, generates exact TOC page hyperlinks and PDF outline bookmarks (`doc.set_toc`), and stamps continuous Bates pagination (`{PREFIX}-{NNNN} | Page {X} of {Y}`).
3. **3-Tier 10.0 MB Optimization Cascade (`pdf_compressor.py`):**
   - **Tier 0 (`TIER_0_RAW`):** Pass-through if naturally `<= 10.0 MB`.
   - **Tier 1 (`TIER_1_LOSSLESS`):** `pikepdf` stream deflation (`FlateDecode`) and unreferenced XRef object cleanup.
   - **Tier 2 (`TIER_2_RASTER_DOWNSAMPLING`):** PyMuPDF + Pillow Lanczos raster image resampling down to 150 DPI JPEG (80% quality).
   - **Tier 3 (`TIER_3_STATUTORY_SPLIT`):** Splits oversized dossiers into Core Technical Dossier (`<= 5.0 MB`) plus discrete Annexure PDFs (each `<= 10.0 MB`).

---

## 4. Implemented REST API Reference

All routes are mounted under `/api/v1` (`backend/app/api/v1/router.py`):

| Group | Method & Path | Purpose |
| :--- | :--- | :--- |
| **Health** | `GET /api/v1/health` | Verifies API and PostgreSQL DB connectivity |
| **Profiles** | `GET /api/v1/profiles`, `POST /api/v1/profiles` | Lists/auto-seeds and creates reusable company/site profiles |
| **Submissions** | `GET /api/v1/submissions`, `POST /api/v1/submissions` | Lists portfolio summaries; initializes new blueprint slots |
| **Workspace** | `GET /api/v1/submissions/{id}`, `PATCH /api/v1/submissions/{id}`, `DELETE /api/v1/submissions/{id}` | Retrieves sorted slot tree & links; merges `portal_fields`/`regulatory_context`; cascades delete |
| **Engine 1** | `POST /api/v1/submissions/{id}/slots/{slot_id}/generate` | Compiles statutory PDF/DOCX and links it to the slot |
| **Evidence** | `POST /api/v1/submissions/{id}/evidence/upload` | Validates (`<= 10.0 MB`), auto-converts DOCX/images to PDF on upload, inspects via PyMuPDF, hashes SHA-256 |
| **Evidence** | `POST /api/v1/submissions/{id}/evidence/link`, `DELETE /api/v1/submissions/{id}/evidence/links/{link_id}` | Links/unlinks vault documents across one or multiple slots/chapters |
| **Streaming** | `GET/HEAD /api/v1/evidence/{document_id}/stream` | Streams stored files with RFC 7233 HTTP 206 byte ranges; supports `?format=pdf` inline DOCX preview |
| **Engine 2** | `GET /api/v1/submissions/{id}/dossiers/{type}/manifest` | Resolves applicable DMF/PMF chapters and attached document IDs |
| **Engine 2** | `POST /api/v1/submissions/{id}/dossiers/{type}/assemble` | Queues non-blocking background assembly job (`202 Accepted` + `{ job_id }`) |
| **Jobs** | `GET /api/v1/jobs/{job_id}`, `GET /api/v1/jobs/{job_id}/download`, `GET /api/v1/submissions/{id}/jobs` | Polls compilation progress/compression stats; downloads Core or Split Annexure PDFs (`?part_index=&inline=`) |

---

## 5. Database & Storage Design

- **PostgreSQL 15 Models (`backend/app/models/`):**
  - `application_definition.py`: Declarative blueprint JSON payloads (`form_md_14.json`, `form_md_7.json`).
  - `profile.py`: Reusable Indian Agent, Foreign Manufacturer, Domestic Manufacturer, and Site profiles (rolling cap of 6 per type).
  - `submission.py` & `submission_entity.py`: Parent filing tracking code, JSONB `regulatory_context`, and individual checklist slot states.
  - `evidence.py`: `EvidenceDocument` (stored binary metadata, SHA-256, PyMuPDF page metrics) and `EvidenceLink` (many-to-many slot & chapter associations).
  - `job.py`: `BackgroundJob` tracking assembly status, progress percentage, Bates ranges, compression tier, and output parts.
  - `validation.py`: `ValidationIssue` table scaffolded for Phase 3 pre-flight diagnostics.
- **Pluggable Storage (`backend/app/services/storage/`):** `StorageProvider` abstract interface implemented by `LocalStorageProvider` (`./storage`) and `S3StorageProvider` (`boto3` interface).

---

## 6. Developer Setup, Testing & Clean Handover Packaging

### 6.1 Running via Docker Compose (Recommended)
```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend Swagger Docs: `http://localhost:8000/docs`
- PostgreSQL: host port `5433`

### 6.2 Running Locally (Windows PowerShell)
1. Copy `.env.example` to `.env`.
2. Start PostgreSQL container on port `5433`: `docker compose up -d db`
3. Apply migrations & launch FastAPI:
   ```powershell
   cd backend; .venv\Scripts\alembic upgrade head; cd ..
   backend\.venv\Scripts\uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload
   ```
4. Launch Next.js:
   ```powershell
   npm --prefix frontend run dev
   ```

### 6.3 Verification Commands
```powershell
# Backend full suite (218 tests — requires PostgreSQL on port 5433)
backend\.venv\Scripts\pytest -q

# Offline backend unit tests only (144 tests — no running DB required)
backend\.venv\Scripts\pytest tests/unit -k "not (test_sync_blueprints_to_db_and_query or test_generate_and_fulfill_slot_transaction or test_job_runner)" -q

# Frontend checks
npm --prefix frontend run lint
Push-Location frontend; npx tsc --noEmit; Pop-Location
npm --prefix frontend run build
```

### 6.4 Exporting a Clean Source Archive for Handover
Run `git archive` to create a clean source ZIP excluding `node_modules/`, `.venv/`, `.next/`, local `.env`, and runtime `storage/`:
```powershell
git archive --format=zip --output=CDSCO_Handover_v2.0.zip HEAD
```

---

## 7. Phase 3 Handover Roadmap (Remaining Scope)

Tracked cleanly in [`docs/project-status.md`](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/project-status.md) for the incoming development team:
- **Task 3.0:** Multi-pathway JSON blueprints (`Form MD-8`, `MD-3`, `MD-4`, `MD-12`, `MD-16`, and IVD equivalents).
- **Task 3.1 – 3.2:** Continuous Pre-Submission Validation Engine (Blocker/Error/Warning rule evaluators + Diagnostics Drawer UI).
- **Task 3.3:** Interactive 5-tab SUGAM Live Portal Co-Pilot with copyable mapped field values.
- **Task 3.4:** Standardized Offline Submission Archive Exporter (`ZIP` bundle with numbered statutory folders and `manifest.json`).
- **Task 3.5:** S3/MinIO integration verification and production Docker Compose hardening.
