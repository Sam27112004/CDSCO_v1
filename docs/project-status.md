# CDSCO Medical Device Dossier Builder - Live Engineering Status

**Governing Rule:** [.agents/rules/implementation-workflow.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/.agents/rules/implementation-workflow.md)  
**Implementation Roadmap:** [06_TEAM_DISTRIBUTION_AND_SEQUENTIAL_WORKFLOW.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/06_TEAM_DISTRIBUTION_AND_SEQUENTIAL_WORKFLOW.md)  
**Verification Baseline:** [07_SYSTEM_VERIFICATION_AND_TEST_TRACEABILITY.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/07_SYSTEM_VERIFICATION_AND_TEST_TRACEABILITY.md)  

---

## Current Status Snapshot

* **Current Active Phase:** Phase 2: Document Generation & Dossier Assembly (Engine 1 & 2)
* **Last Completed Sub-Task:** Task 2.1.1c: Author `declaration_of_conformity.html` Jinja2 template (Slot 8.3 MD-14) on Legal Manufacturer letterhead with Sole Responsibility statement, Notified Body details, applied standards, and unit tests (2026-11-12).
* **Next Active Sub-Task:** Task 2.1.1d: Author `non_commercial_undertaking.html` and `fifth_schedule_undertaking.html` Jinja2 templates (Slot 10.13 / Slot 7.1).

---

## Phase 1: Platform Core, Data Ingestion & Workspace Shell

### Task 1.1: Backend Project Scaffolding & Database Tier
- [x] **1.1.1:** Initialize Python 3.11+ FastAPI project structure with async SQLAlchemy 2.0, Pydantic v2, and Alembic configuration.
- [x] **1.1.2:** Author and execute Alembic migrations for core PostgreSQL tables:
  - `application_definitions`
  - `profiles`
  - `submissions`
  - `submission_entities`
  - `evidence_documents`
  - `evidence_links`
  - `validation_issues`
  - `background_jobs`
- [x] **1.1.3:** Create GIN indexes on `application_definitions.schema_payload` and `submissions.regulatory_context`.

### Task 1.2: Application Definition & Slot Blueprint Service
- [x] **1.2.1:** Author declarative JSON schema blueprint fixture for Form MD-14 (36 discrete upload slots).
- [x] **1.2.2:** Author declarative JSON schema blueprint fixture for Form MD-7 (48 discrete upload slots).
- [x] **1.2.3:** Build `DefinitionService` to load blueprints and resolve statutory slot hierarchies.
- [x] **1.2.4:** Build `RulesEngine` predicate evaluator to activate/deactivate slots based on `regulatory_context`.

### Task 1.3: Abstract Storage Provider Architecture
- [x] **1.3.1:** Define `StorageProvider` abstract base interface (`save_file`, `get_file_stream`, `delete_file`, `get_file_url`).
- [x] **1.3.2:** Implement `LocalStorageProvider` writing to `./storage/submissions/{id}/...`.
- [x] **1.3.3:** Implement `S3StorageProvider` interface (`boto3`) for AWS S3, Cloudflare R2, or MinIO.
- [x] **1.3.4:** Implement SHA-256 cryptographic checksum calculation on all incoming file streams.

### Task 1.4: Evidence Ingestion & Document Service
- [x] **1.4.1:** Build `POST /api/v1/submissions/{id}/evidence/upload` endpoint (multipart/form-data).
- [x] **1.4.2:** Integrate PyMuPDF (`fitz`) to inspect uploaded PDFs: extract page count, byte size, PDF version.
- [x] **1.4.3:** Build `POST /api/v1/submissions/{id}/evidence/link` endpoint to associate files with slots.
- [x] **1.4.4:** Build `GET /api/v1/evidence/{document_id}/stream` with HTTP byte-range support.
- [x] **1.4.5:** Build `DocumentConverter` service auto-converting images (JPG, PNG, WebP, TIFF, BMP) and Word (`.docx`) to standardized PDFs on upload.

### Task 1.5: Frontend Workspace Shell (Next.js 14 / TypeScript)
- [x] **1.5.1:** Initialize Next.js 14 App Router project with Tailwind CSS and Lucide Icons.
- [x] **1.5.2:** Configure TanStack React Query v5 for server-side state synchronization.
- [x] **1.5.3:** Build Portfolio Dashboard view (`/`) showing active submissions and readiness progress.
- [x] **1.5.4:** Build Setup Wizard view (`/submissions/new`) capturing Pathway, Modality, Class, and Profiles.
- [x] **1.5.5:** Build Split-Screen Workspace (`/submissions/[id]`):
  - Left Pane: 36-48 Slot Checklist Tree with color-coded badges (Muted, Amber, Blue, Green, Red).
  - Center Pane: Entity Workspace Controller rendering 8-point regulatory guidance card.
- [x] **1.5.6:** Build `FileUploadDropzone` supporting drag-and-drop PDF uploads with progress indicators.
- [x] **1.5.7:** Integrate PDF.js viewer modal allowing in-browser document verification without downloading.
- [x] **1.5.8:** Research and author formal CDSCO portal web-form field specifications mapping dynamic field sets by pathway (Form MD-14 vs MD-7) and context constraints (Sterility, Software, Drug, Tissue, IVD) with connected statutory slot relationships.
- [x] **1.5.9:** Implement Submission Deletion (`DELETE /api/v1/submissions/{id}`) in frontend UI across Dashboard table and Workspace header with confirmation modal.
- [x] **1.5.10:** Build backend `PATCH /api/v1/submissions/{id}` endpoint and Pydantic schema to persist updated application fields in `regulatory_context`.
- [x] **1.5.11:** Build `PortalFieldsTab` in Next.js workspace with pathway-conditional field sets, connected statutory requirement badges (linking fields to checklist slots), and real-time persistence.
- [x] **1.5.12:** Wizard Enhancement: Enforce mandatory Device Family Title, implement entity profile deduplication and LRU rolling capacity buffer (capped at 6 entries per category with stale eviction), and provide dual-mode profile selection (Directory vs Direct Entry).

---

## Phase 2: Document Generation & Dossier Assembly (Engine 1 & 2)

### Task 2.1: Engine 1 – Statutory Jinja2 Templates & Pro-Formas
- [x] **2.1.1a:** Author shared statutory A4 print CSS layout (`_base_statutory.html`) and `covering_letter.html` Jinja2 template (Slot 1.0 - Import & Domestic routes).
- [x] **2.1.1b:** Author `essential_principles.html` Jinja2 template (Slot 10.8 MD-14 / Slot 8.8 MD-7 - 15 Clauses of Fourth Schedule Appendix II).
- [x] **2.1.1c:** Author `declaration_of_conformity.html` Jinja2 template (Slot 8.3 MD-14 - Manufacturer Sole Responsibility DoC).
- [x] **2.1.1d:** Author `non_commercial_undertaking.html` and `fifth_schedule_undertaking.html` Jinja2 templates (Slot 10.13 / Slot 7.1).
- [x] **2.1.1e:** Author `tr6_fee_challan_summary.html` Jinja2 template (Slot 2.0 - Second Schedule BharatKosh Fee Summary).
- [x] **2.1.2:** Author docxtpl Microsoft Word (`.docx`) template for legal stamp-paper pro-forma:
  - `power_of_attorney_proforma.docx` (Slot 4.0)

### Task 2.2: Engine 1 – Guided Form Questionnaire Pipeline
- [x] **2.2.1:** Build `GeneratorService` executing Jinja2 context merge and WeasyPrint headless PDF compilation.
- [x] **2.2.2:** Build `POST /api/v1/submissions/{id}/slots/{slot_id}/generate` endpoint.
- [x] **2.2.3:** Build `DynamicFormRenderer` component in Next.js using React Hook Form and Zod schemas.
- [x] **2.2.4:** Implement Dual Fulfillment Toggle (Option A: Upload vs Option B: Generate) in UI.

### Task 2.3: Engine 2 – Master Dossier Assembly & Bates Stamping (DMF & PMF)
- [x] **2.3.1:** Define Fourth Schedule statutory chapter sequence models (DMF Part III and PMF Part II).
- [x] **2.3.2:** Build `AssemblyService` using PyMuPDF (`pymupdf`):
  - Calculate Two-Pass page offsets.
  - Compile Cover Page & dynamic Table of Contents (`dossier_cover_toc.html`).
  - Sequential PDF merge.
  - Continuous Bates stamping (`{prefix}-{page:04d} | Page {page} of {total}`).
  - Hierarchical outline bookmark injection.

### Task 2.4: Engine 2 – Strict 10MB Portal Threshold Downsampling Loop
- [x] **2.4.1:** Implement pikepdf lossless stream deflation and object table cleanup.
- [x] **2.4.2:** Implement PIL raster image downsampling to 150 DPI JPEG (80% quality).
- [x] **2.4.3:** Implement Tier 3 Split Strategy (Core Dossier $\le 5\text{MB}$ + discrete Annexures $\le 10\text{MB}$).

### Task 2.5: Assembly Console UI & Asynchronous Job Status
- [x] **2.5.1:** Configure FastAPI `BackgroundTasks` / worker runner for non-blocking assembly execution.
- [x] **2.5.2:** Build `POST /api/v1/submissions/{id}/dossiers/{type}/assemble` returning 202 Accepted `{ job_id }`.
- [x] **2.5.3:** Build `GET /api/v1/jobs/{job_id}` endpoint for polling assembly status and compression stats.
- [x] **2.5.4:** Build Assembly Center view in Next.js with chapter tree, Bates configuration, and 10MB Threshold Gauge.

### Task 2.6: UI/UX Rework (Guided Questionnaire & Uncluttered Journey Workspace — Ref: `03.5_UI_UX`)
- [ ] **2.6.1:** Redesign Pre-Workspace Onboarding (`/submissions/new`) into a 6-question plain-language questionnaire (one question per screen, click-driven cards, smart statutory constraints, and tailored launch summary).
- [ ] **2.6.2:** Rework `/submissions/[id]` into the Clean Journey Workspace Layout (Horizontal Top Journey Bar with free stage-click + Next/Prev + Jump-to-Step popover, header readiness pill, form-only center canvas, and collapsible Right Guide Drawer open by default on desktop with state persisted).
- [ ] **2.6.3:** Refactor Docassemble-style Guided Form Generation (`DynamicFormRenderer`) to use sequential Split Step-by-Step Sub-Parts with Lock & Advance progression (compiling PDF on final lock) plus a `Split Steps | All on One Page` View Mode toggle.
- [ ] **2.6.4:** Refactor `PortalFieldsTab` (SUGAM Web-Form Details) into sequential Split Step-by-Step Sub-Parts with immediate backend persistence on each sub-part lock, conditional section hiding, Right Guide synchronization, and `Split Steps | One Page` toggle.
- [ ] **2.6.5:** Streamline `AssemblyCenterTab` (DMF/PMF Builder) into a Chapter-by-Chapter Horizontal Journey Bar paired with the collapsible Right Guide Drawer and 10MB Threshold Gauge, plus a reusable linked-document Evidence Vault view (zero backend changes).
- [ ] **2.6.6:** Align Submissions Dashboard (`/`) and global top navigation with `03.5` Screen 1 (plain-language stage table, `Start Guided Filing`, summary strip, and low-clutter cards).

---

## Phase 3: Regulatory Intelligence, SUGAM Co-Pilot & Production

### Task 3.0: Multi-Pathway Blueprint Expansion (Remaining MD & IVD Forms)
- [ ] **3.0.1:** Author declarative JSON schema blueprint fixtures in `backend/app/fixtures/blueprints/` from official CDSCO checklists in `md/` and `ivd/`:
  - Form MD-8 (Loan Licence Class C & D — `md/ReportChecklist_5.pdf`)
  - Form MD-3 (Manufacturing Licence Class A & B — `md/ReportChecklist_2.pdf`)
  - Form MD-4 (Loan Licence Class A & B — `md/ReportChecklist_3.pdf`)
  - Form MD-12 & MD-16 (Test Manufacture & Import Licences — MDR 2017 Rules 31 & 40)
  - IVD Appendix III specialized blueprints (`ivd/ReportChecklistIVD_*.pdf`)
- [ ] **3.0.2:** Register new blueprints in `DefinitionService`, extend `PortalFieldsTab` with pathway-conditional fields, and enable `isAvailable: true` in `PATHWAY_OPTIONS` (`frontend/src/app/submissions/new/page.tsx`).
- [ ] **3.0.3:** Verify via integration tests (`pytest`) that all newly unlocked forms execute on Engine 1, Engine 2, and the Validation Engine without core engine code changes.

### Task 3.1: Continuous Pre-Submission Validation Engine
- [ ] **3.1.1:** Build `ValidationService` evaluating multi-tier statutory rules (Blockers, Errors, Warnings, Info).
- [ ] **3.1.2:** Build `GET /api/v1/submissions/{id}/validation-report` endpoint.
- [ ] **3.1.3:** Wire automatic validation triggers on file upload, slot update, or link deletion.
- [ ] **3.1.4:** Update global submission state machine (`IN_PREPARATION`, `VALIDATION_BLOCKED`, `SUBMISSION_READY`).

### Task 3.2: Slide-Out Validation Diagnostics Drawer
- [ ] **3.2.1:** Build `ValidationDrawer` component in Next.js.
- [ ] **3.2.2:** Render issue cards grouped by severity with 1-click "Fix Issue" button.

### Task 3.3: Interactive SUGAM Live Portal Filing Co-Pilot
- [ ] **3.3.1:** Build `SugamGuideService` mapping satisfied entities to 5 CDSCO portal tabs.
- [ ] **3.3.2:** Build `GET /api/v1/submissions/{id}/sugam-guide` endpoint.
- [ ] **3.3.3:** Build `SugamGuideModal` in Next.js with 1-click copy and verified $\le 10\text{MB}$ downloads.

### Task 3.4: Standardized Offline ZIP Package Exporter
- [ ] **3.4.1:** Build `POST /api/v1/submissions/{id}/export-handoff` endpoint with numbered folders and `manifest.json`.
- [ ] **3.4.2:** Add "Export Complete ZIP Archive" button to topbar and dashboard.

### Task 3.5: Production Hardening & Dockerization
- [ ] **3.5.1:** Configure `S3StorageProvider` for production.
- [ ] **3.5.2:** Implement auto-save debouncing (500ms).
- [ ] **3.5.3:** Author multi-stage `Dockerfile.backend` and `Dockerfile.frontend`.
- [ ] **3.5.4:** Author `docker-compose.prod.yml` (PostgreSQL 15, Redis, Backend, Frontend).
- [ ] **3.5.5:** Execute full End-to-End User Acceptance Test (UAT).
