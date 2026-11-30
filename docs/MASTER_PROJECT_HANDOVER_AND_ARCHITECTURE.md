# CDSCO Medical Device Submission Dossier Builder
## Comprehensive Master Project Handover, Architecture & Engineering Compendium

> **Document Status:** Active Master Engineering Guide & Knowledge Transfer  
> **Target Audience:** Incoming Software Engineers, System Architects, Regulatory Affairs Specialists, and Project Reviewers  
> **Regulatory Basis:** India Medical Device Rules, 2017 (MDR 2017) as amended under the Drugs & Cosmetics Act, 1940  
> **Last Updated:** November 2026 (Phase 2 100% Complete — Engine 1, Engine 2 & Guided UI/UX Rework; 218 Backend Tests)

---

## 1. Executive Summary & Domain Primer

### 1.1 What is This Platform?
The **CDSCO Medical Device Submission Dossier Builder** is a specialized regulatory compliance and automated document engineering platform. It is engineered to assist medical device manufacturers, importers, and Authorized Indian Agents (AIAs) in preparing, validating, generating, and assembling complete, audit-proof regulatory applications prior to uploading them onto the Central Drugs Standard Control Organization (CDSCO) **SUGAM / MD-Portal**.

### 1.2 The Real-World Regulatory Problem
Under the Medical Device Rules, 2017 (MDR 2017), medical devices and in-vitro diagnostics (IVDs) marketed in India must be licensed by either the **Central Licensing Authority (CLA / DCGI)** or the respective **State Licensing Authority (SLA)**.

Filing an application involves assembling between **36 and 48 discrete statutory documents**, including:
- Statutory application forms (Form MD-14 for import, Form MD-7 for domestic manufacturing).
- Legal authorizations (Statutory Power of Attorney on non-judicial stamp paper, Wholesale Drug Licences Forms 20B/21B).
- Treasury challans (TR-6 BharatKosh receipts reconciling fees under Head of Account `0210041040100`).
- Technical dossiers organized under the Fourth Schedule:
  - **Device Master File (DMF - Part III):** Comprehensive design, biocompatibility, risk management (ISO 14971), clinical evaluation, and software validation documentation.
  - **Plant Master File (PMF - Part II):** Detailed manufacturing site layouts, cleanroom HVAC validations (ISO 14644), water system validations, and quality control capabilities.
  - **Essential Principles Checklist (Appendix II):** A statutory 15-clause matrix certifying conformity to harmonized safety and performance standards.

#### Critical Industry Pain Points Today:
1. **High Scrutiny Rejection Rate:** Regulatory filings are routinely issued Query Notices or rejected outright because of formatting errors, mismatched device nomenclature between the covering letter and Power of Attorney, missing statutory clauses, or unaligned fee calculations.
2. **The Strict 10.0 MB SUGAM Portal Ceiling:** The Indian government's SUGAM web portal enforces a hard **10MB upload limit** per statutory slot. Manufacturers routinely struggle with large, high-resolution scanned test reports and Device Master Files that exceed this limit.
3. **Fragmented File Management:** Regulatory affairs teams manage hundreds of unstructured PDFs across local drives and email threads, leading to version control failures and missing signatures.
4. **Complex Jurisdictional Routing:** Severe confusion exists between Central Licensing Authority (CLA strictly regulates Class C & D devices, import MD-14, and loan MD-8) and State Licensing Authority (SLA strictly regulates domestic Class A & B devices under MD-3/MD-4). Filing to the wrong authority results in forfeited statutory fees and months of delay.

### 1.3 The Platform Solution
This platform replaces fragmented manual workflows with a deterministic, multi-engine software system:
- **Intelligent Scaffolding:** Evaluates statutory licensing rules and automatically generates a customized 36-48 slot checklist based on the selected application form, risk class, and device technology predicates (sterile, software, animal tissue, measuring function).
- **Dual Fulfillment:** Allows applicants to either upload verified pre-existing documents (Option A) or automatically generate standardized statutory documents using a guided questionnaire pipeline (Option B - Engine 1).
- **Engine 1 (Statutory Document Generation):** Directly compiles legally binding covering letters, Essential Principles checklists, Declarations of Conformity, undertakings, and Word-based Power of Attorney pro-formas from structured regulatory context.
- **Engine 2 (Master Dossier Assembly):** Automatically stitches multi-chapter Device Master Files and Plant Master Files, injects continuous sequential Bates numbering, compiles dynamic two-pass Tables of Contents, and runs a compression pipeline to guarantee all outputs strictly respect the 10MB portal threshold.
- **Continuous Pre-Flight Validation:** Scans the submission against multi-tier statutory validation rules (Blockers, Errors, Warnings) to ensure zero rejections before the user uploads to the live government portal.

---

## 2. Core Architectural Principles & Philosophy

### 2.1 The 3-Engine Architecture
The platform is organized into three decoupled, complementary engines:

```
+----------------------------------------------------------------------------------------------------+
|                                    PLATFORM ARCHITECTURE OVERVIEW                                  |
+----------------------------------------------------------------------------------------------------+
|                                                                                                    |
|  [ FRONTEND: Next.js 14 / TypeScript / Tailwind CSS / React Hook Form / Zod / React Query ]        |
|     |                                                                                              |
|     +---> Submissions Dashboard (Summary Strip, Plain-Language Stage Table, Start Guided Filing)    |
|     +---> 6-Question Onboarding Questionnaire (/submissions/new, Smart Constraints, Profile Cards) |
|     +---> Clean Journey Workspace (Horizontal Top Journey Bar, Form Canvas, Right Guide Drawer)     |
|     +---> Split / One-Page Forms (DynamicFormRenderer & PortalFieldsTab with Lock & Advance)        |
|     +---> Chapter-by-Chapter Assembly Center (DMF/PMF Journey Bar, Bates Config, 10MB Gauge)        |
|     +---> Evidence Vault & PDF.js Viewer (Single-Click Slot Reuse, RFC 7233 Byte-Range Stream)    |
|                                                                                                    |
+----------------------------------------------------------------------------------------------------+
                                               | (REST API via HTTP / JSON)
+----------------------------------------------------------------------------------------------------+
|  [ BACKEND: FastAPI / Python 3.11+ / Async SQLAlchemy 2.0 / PostgreSQL 15 / Alembic ]              |
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  | ENGINE 1: Statutory Pro-Forma Generation                                                    |  |
|  | - Context Resolver: Extracts submission context, profiles, and slot questionnaire inputs    |  |
|  | - PDF Pipeline: Jinja2 + WeasyPrint (with transparent PyMuPDF Story fallback on Windows)     |  |
|  | - Word Pipeline: docxtpl + python-docx (2.5" stamp-paper top clearance for legal apostille)   |  |
|  | - Supported Documents: Covering Letter, Essential Principles, DoC, Fee Challan, Undertakings |  |
|  +----------------------------------------------------------------------------------------------+  |
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  | ENGINE 2: Master Dossier Assembly & Compression                                              |  |
|  | - Chapter Tree Sequencer: Fourth Schedule DMF (Part III) & PMF (Part II)                    |  |
|  | - PyMuPDF Assembler: Two-pass page offset calculation, Cover Page & Dynamic TOC generation   |  |
|  | - Bates Stamper: Continuous numbering ({prefix}-{page:04d} | Page {page} of {total})        |  |
|  | - 10MB Portal Threshold Downsampling: pikepdf stream deflation + PIL 150 DPI Lanczos resize   |  |
|  +----------------------------------------------------------------------------------------------+  |
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  | VALIDATION ENGINE: Continuous Pre-Flight Scrutiny                                            |  |
|  | - Multi-tier statutory rule evaluation: Blockers (prevent filing), Errors, Warnings, Info   |  |
|  | - Profile completeness, Wholesale Licence validity, BharatKosh reconciliation              |  |
|  | - Global State Machine: IN_PREPARATION -> VALIDATION_BLOCKED -> SUBMISSION_READY              |  |
|  +----------------------------------------------------------------------------------------------+  |
|                                                                                                    |
|  +----------------------------------------------------------------------------------------------+  |
|  | STORAGE & VAULT TIER                                                                         |  |
|  | - Pluggable Storage Provider Interface (LocalStorageProvider & S3StorageProvider)            |  |
|  | - RFC 7233 Partial Content Byte-Range Streaming (`/api/v1/evidence/documents/{id}/stream`)    |  |
|  | - Cryptographic SHA-256 Digest Hashing and PyMuPDF Metadata Inspection                       |  |
|  +----------------------------------------------------------------------------------------------+  |
+----------------------------------------------------------------------------------------------------+
```

### 2.2 Why We Explicitly Do NOT Use OCR (And Why OCR is an Anti-Pattern)
A common inquiry from software engineers or academic reviewers is: *"Why not use OCR (Optical Character Recognition) to extract text from scanned documents?"*

In medical device regulatory software, **relying on OCR is a critical anti-pattern**. The platform deliberately omits OCR for the following reasons:

1. **The Evidentiary and Legal Scrutiny Barrier:**
   CDSCO scrutiny officers do not evaluate raw text transcriptions; they evaluate **legal proof**—official circular seals, wet-ink signatures, Class 3 Digital Signatures (DSC), foreign apostilles, and non-judicial stamp papers. OCR extracts plain text, discarding the legal artifact. Re-rendering a document from OCR plain text destroys its legal validity.
2. **Probabilistic Errors vs Zero-Tolerance Regulatory Threshold:**
   OCR engines are probabilistic (heuristic pattern matchers). Even at 99% accuracy, a 1% error rate on catalogue numbers (`OF-BP-01` vs `OF-8P-01`), expiry dates, or dimensions causes immediate rejection by CDSCO scrutiny officers or consignment seizure at Indian customs ports.
3. **Severe File Size Inflation vs the 10MB Portal Ceiling:**
   Running OCR on scanned documents embeds hidden XML bounding boxes and uncompressed font layers that bloat PDF file sizes by 30% to 150%, directly violating the CDSCO SUGAM portal's 10.0 MB threshold.
4. **Operational Fragility on Complex Legal Documents:**
   Scanned regulatory evidence includes photocopied Indian stamp papers, skewed multi-column Japanese/German test certificates, and purple ink stamps stamped directly across text. OCR on such documents yields garbled text requiring continuous human intervention.
5. **The Deterministic Architecture (The Superior Solution):**
   Instead of guessing text from noisy scans via OCR, the platform captures structured, typed data upfront via strict Zod and Pydantic schemas. It compiles pristine digital vector PDFs (100% accurate, crystal-clear text, under 200 KB) for generated documents, and stores uploaded scanned certificates as unaltered, cryptographically hashed legal artifacts.

---

## 3. Regulatory Domain & Statutory Taxonomy

To understand or extend this project, any engineer must understand the core statutory framework of the **Medical Device Rules, 2017 (MDR 2017)**:

### 3.1 Risk Classification & Jurisdiction Matrix
All medical devices and IVDs in India are classified into four risk classes based on First Schedule parameters:

| Risk Class | Risk Level | Example Devices | Licensing Authority | Statutory Application Form |
| :--- | :--- | :--- | :--- | :--- |
| **Class A** | Low Risk | Surgical dressings, alcohol swabs, manual wheelchairs | State Licensing Authority (SLA) | Form MD-3 (Mfg) / Form MD-4 (Loan) |
| **Class B** | Low-Moderate Risk | Hypodermic needles, blood pressure cuffs, suction catheters | State Licensing Authority (SLA) | Form MD-3 (Mfg) / Form MD-4 (Loan) |
| **Class C** | Moderate-High Risk | Hemodialysis machines, bone fixation plates, infusion pumps | Central Licensing Authority (CLA / DCGI) | Form MD-7 (Mfg) / Form MD-8 (Loan) |
| **Class D** | High Risk | Coronary drug-eluting stents, heart valves, implantable pacemakers | Central Licensing Authority (CLA / DCGI) | Form MD-7 (Mfg) / Form MD-8 (Loan) |
| **Any Class (Import)** | Any Risk Class | Any medical device or IVD manufactured overseas | Central Licensing Authority (CLA / DCGI) | Form MD-14 (Import) |

> [!IMPORTANT]
> **Statutory Constraint Enforced by Setup Wizard:**
> Form MD-14 (Import) and Form MD-7 (Domestic Class C & D) are strictly regulated by the Central Licensing Authority (CLA). Domestic Class A & B cannot be filed under Form MD-7; they must be filed under Form MD-3 with the State Licensing Authority. The Setup Wizard enforces this rule at the UI level.

### 3.2 The Statutory Application Streams

| Form Code | Statutory Title & Legal Description | MDR 2017 Rule | Target Authority | Blueprint Slot Count |
| :--- | :--- | :--- | :--- | :--- |
| **Form MD-14** | Application for Grant of Import Licence for Medical Device | Rule 34 | Central Licensing Authority (CLA) | **36 Slots** (`backend/app/fixtures/blueprints/form_md_14.json`) |
| **Form MD-7** | Application for Grant of Licence to Manufacture Class C or D | Rule 20 | Central Licensing Authority (CLA) | **48 Slots** (`backend/app/fixtures/blueprints/form_md_7.json`) |
| **Form MD-3** | Application for Grant of Licence to Manufacture Class A or B | Rule 20 | State Licensing Authority (SLA) | 32 Slots (Scheduled Phase 3) |
| **Form MD-4** | Application for Grant of Loan Licence to Manufacture Class A or B | Rule 20 | State Licensing Authority (SLA) | 30 Slots (Scheduled Phase 3) |
| **Form MD-8** | Application for Grant of Loan Licence to Manufacture Class C or D | Rule 20 | Central Licensing Authority (CLA) | 44 Slots (Scheduled Phase 3) |
| **Form MD-12** | Application for Licence to Manufacture for Test, Evaluation, Demonstration | Rule 31 | State/Central Authority | 18 Slots (Scheduled Phase 3) |
| **Form MD-16** | Application for Licence to Import for Test, Evaluation, Demonstration | Rule 40 | Central Licensing Authority (CLA) | 18 Slots (Scheduled Phase 3) |

### 3.3 The Fourth Schedule Technical Dossiers (DMF & PMF)
The Fourth Schedule of MDR 2017 specifies the exact technical contents required for medical devices:
- **Part II - Plant Master File (PMF):** Required for all manufacturing facilities (both domestic sites and overseas sites). Divided into statutory chapters: General Information, Personnel & Staffing, Quality Management System, Premises & HVAC Cleanrooms, Production Equipment, and Water System Validation.
- **Part III - Device Master File (DMF):** Required for each device family. Divided into statutory chapters: Device Description & Product Specifications, Design & Development Verification, Risk Management File (ISO 14971), Manufacturing Process Validation, Biocompatibility & Pre-Clinical Testing (ISO 10993), Clinical Evaluation Report (CER), Instructions for Use (IFU) & Labelling (Rule 44), and Post-Market Surveillance (PMS).
- **Appendix II - Essential Principles Checklist:** A statutory 15-clause matrix detailing conformity to safety, electrical, biological, software, and clinical standards.

### 3.4 Statutory Fee Schedule (Second Schedule & BharatKosh)
All statutory fees in India are deposited via the government's BharatKosh portal under the dedicated accounting classification:
- **Major Head:** `0210` (Medical and Public Health)
- **Sub-Major Head:** `04` (Public Health)
- **Minor Head:** `104` (Fees and Fines)
- **Accounting Code:** `0210041040100`
- **PAO Code:** `021004` (PAO Health & Family Welfare, New Delhi)
- **DDO Code:** `202071` (CDSCO Headquarters, New Delhi)

Statutory fee schedules calculate dynamically based on:
- **Import (Form MD-14):**
  - High Risk (Class C & D): \$3,000 for manufacturing site + \$1,000 for first model + \$500 per additional model variant.
  - Moderate Risk (Class B): \$2,000 for site + \$1,000 for first model + \$500 per additional variant.
  - Low Risk (Class A): \$1,000 for site + \$50 for distinct category + \$10 per variant.
- **Domestic Manufacturing (Form MD-7):**
  - INR 50,000 site fee + INR 50,000 inspection fee + INR 1,000 per distinct model variant.

---

## 4. Complete Technology Stack

### 4.1 Backend Architecture
- **Language & Runtime:** Python 3.11+
- **API Framework:** FastAPI 0.110+ (Asynchronous ASGI framework, OpenAPI documentation)
- **ORM & Database Client:** SQLAlchemy 2.0 (Full async mode via `ext.asyncio`, `AsyncSession`) with `asyncpg` driver
- **Database Engine:** PostgreSQL 15 (UUID primary keys, JSONB for flexible context, GIN indexing)
- **Database Migrations:** Alembic (programmatic migrations with `render_as_batch=False`)
- **PDF & Document Processing:**
  - `pymupdf` (PyMuPDF / `fitz` 2.0+): Lightning-fast PDF inspection, byte extraction, stream reading, and programmatic rendering via `pymupdf.Story`.
  - `weasyprint` (64.0+): Headless HTML+CSS to PDF compilation engine using Cairo/Pango typography.
  - `docxtpl` (0.20.0+) & `python-docx`: Microsoft Word templating engine using Jinja2 syntax within `.docx` XML trees.
  - `pikepdf`: Low-level PDF stream manipulation, object table compression, and lossless deflation.
  - `pillow` (PIL): High-performance raster image resizing and Lanczos downsampling.
- **Data Validation & Typing:** Pydantic V2 (`BaseModel`, `Field`, `ConfigDict(from_attributes=True)`)

### 4.2 Frontend Architecture
- **Framework:** Next.js 14 (App Router architecture with React Server Components and Client Components)
- **Language:** TypeScript 5.x (Strict typing, no implicit any)
- **Styling:** Tailwind CSS 3.4+ (Custom design system, slate/blue/emerald palette, responsive layouts)
- **State Management & Server Cache:** `@tanstack/react-query` V5 (Automatic cache invalidation on mutations)
- **Forms & Client Validation:**
  - `react-hook-form` 7.x: High-performance form state management with `useFieldArray` for clause matrices.
  - `zod` 4.x: Schema validation library integrated via `@hookform/resolvers/zod`.
- **Icons:** `lucide-react` (Crisp, modern iconography, strictly zero emojis)

### 4.3 Infrastructure & DevOps
- **Containerization:** Multi-stage `Dockerfile` and `docker-compose.yml`
- **Database Port:** Standardized on port `5433` (preventing collisions with local Windows PostgreSQL instances on `5432`)
- **Storage Subsystem:** Pluggable `StorageProvider` abstract interface supporting both local filesystem storage (`./storage/submissions/{id}/`) and AWS S3/MinIO.

---

## 5. Database Schema & Data Models

The relational schema is defined across 8 core models in `backend/app/models/`:

```mermaid
erDiagram
    APPLICATION_DEFINITIONS ||--o{ SUBMISSIONS : "defines blueprint for"
    PROFILES ||--o{ SUBMISSIONS : "applicant"
    PROFILES ||--o{ SUBMISSIONS : "manufacturer"
    PROFILES ||--o{ SUBMISSIONS : "site"
    SUBMISSIONS ||--o{ SUBMISSION_ENTITIES : "contains (36-48 slots)"
    SUBMISSIONS ||--o{ EVIDENCE_DOCUMENTS : "stores in vault"
    SUBMISSIONS ||--o{ EVIDENCE_LINKS : "links"
    SUBMISSIONS ||--o{ VALIDATION_ISSUES : "evaluates"
    SUBMISSIONS ||--o{ BACKGROUND_JOBS : "executes"
    SUBMISSION_ENTITIES ||--o{ EVIDENCE_LINKS : "satisfied by"
    EVIDENCE_DOCUMENTS ||--o{ EVIDENCE_LINKS : "referenced by"

    SUBMISSIONS {
        uuid id PK
        uuid application_definition_id FK
        string tracking_code UK
        string filing_modality
        string device_category
        string risk_class
        string status
        jsonb regulatory_context
        uuid applicant_profile_id FK
        uuid manufacturer_profile_id FK
        uuid site_profile_id FK
        datetime created_at
        datetime updated_at
    }

    SUBMISSION_ENTITIES {
        uuid id PK
        uuid submission_id FK
        string slot_id
        string slot_title
        string fulfillment_mode
        string status
        jsonb form_values
        datetime updated_at
    }

    EVIDENCE_DOCUMENTS {
        uuid id PK
        uuid submission_id FK
        string document_title
        string original_filename
        string storage_path
        string mime_type
        integer file_size_bytes
        integer page_count
        jsonb extracted_metadata
        datetime uploaded_at
    }

    EVIDENCE_LINKS {
        uuid id PK
        uuid submission_id FK
        uuid evidence_document_id FK
        uuid submission_entity_id FK
        string dossier_chapter
        datetime created_at
    }

    PROFILES {
        uuid id PK
        string profile_type
        string name
        jsonb data_payload
        datetime created_at
    }
```

### 5.1 Key Model Behaviors & Foreign Keys
1. **`Submissions` (`submissions`):**
   - Central parent entity representing an active application.
   - `tracking_code`: Unique identifier formatted as `SUB-{year}-{pathway}-{random6}-{hex4}` (e.g. `SUB-2026-MD14-884120-4F1A`).
   - `regulatory_context`: Flexible JSONB payload holding `portal_fields` (brand name, intended use, fee challan details, Indian agent, foreign manufacturer, model variants array).
   - `status`: Global lifecycle state (`DRAFT`, `IN_REVIEW`, `VALIDATION_BLOCKED`, `SUBMISSION_READY`, `SUBMITTED`, `APPROVED`, `QUERIED`).
2. **`SubmissionEntities` (`submission_entities`):**
   - Discrete tracked statutory slots (36 slots for MD-14, 48 slots for MD-7).
   - Composite unique constraint: `UniqueConstraint("submission_id", "slot_id")`.
   - `fulfillment_mode`: Set to `"UPLOAD"` (manual file) or `"GENERATE"` (Engine 1 compiled).
   - `status`: Set to `"MISSING"`, `"IN_PROGRESS"`, or `"SATISFIED"`.
   - `form_values`: JSONB storing questionnaire field values used for Engine 1 generation.
3. **`EvidenceDocuments` (`evidence_documents`):**
   - Binary files stored in the vault.
   - `extracted_metadata`: Stores cryptographic `sha256`, `pdf_version`, `page_dimensions` array, and `engine_used`.
4. **`EvidenceLinks` (`evidence_links`):**
   - Many-to-many junction attaching an evidence document to a statutory slot.
   - Supports assigning a document to a specific `dossier_chapter` (e.g. `DMF_CH02_DEVICE_DESCRIPTION`).
5. **`Profiles` (`profiles`):**
   - Reusable statutory entities across submissions (`APPLICANT`, `FOREIGN_MANUFACTURER`, `MANUFACTURING_SITE`, `AUTHORIZED_AGENT`).
   - Stores wholesale drug licence numbers (Forms 20B/21B), addresses, and authorized signatories.

---

## 6. Document Generation Engine (Engine 1)

### 6.1 Architecture & Workflow
Engine 1 is responsible for **automated statutory pro-forma compilation**. Instead of requiring applicants to manually author Word documents and risk formatting errors, Engine 1 merges structured regulatory context into pre-designed statutory templates.

```mermaid
sequenceDiagram
    autonumber
    actor User as RA Specialist
    participant FE as DynamicFormRenderer (Next.js)
    participant API as POST /slots/{slot_id}/generate
    participant GS as GeneratorService (Python)
    participant DB as PostgreSQL Database
    participant FS as StorageProvider (Disk)

    User->>FE: Fills Guided Questionnaire & Clicks "Generate"
    FE->>API: Dispatches { template_key, form_values }
    API->>GS: generator_service.generate_and_fulfill_slot(db, submission_id, slot_id, ...)
    GS->>DB: Resolves Submission, Profiles, Blueprint & Context
    alt PDF Template (Jinja2 HTML)
        GS->>GS: Renders Jinja2 Template to HTML+CSS
        GS->>GS: Compiles PDF (WeasyPrint / PyMuPDF Story Fallback)
    else Word Pro-Forma (Power of Attorney)
        GS->>GS: Renders Word Template via docxtpl
        GS->>GS: Preserves 2.5" Stamp Paper Clearance & Schedule A Table
    end
    GS->>FS: Saves compiled binary to storage/submissions/{id}/
    GS->>DB: Creates EvidenceDocument + EvidenceLink
    GS->>DB: Updates SubmissionEntity (status='SATISFIED', fulfillment_mode='GENERATE')
    GS-->>API: Returns SlotGenerateResponse
    API-->>FE: 201 Created (document_id, sha256, page_count, download_url)
    FE->>User: Displays Success Banner + Instant "Verify in Browser" Button
```

### 6.2 The Seven Statutory Document Templates
All templates reside in `backend/app/templates/`:

1. **`_base_statutory.html`:** Shared A4 print stylesheet. Enforces strict CDSCO typography (Times New Roman / Arial, 1.25 line-height, exact 25.4mm margins, statutory header with Emblem/Title, running page numbers `Page X of Y`).
2. **`covering_letter.html` (Slot 1.0 MD-14 & MD-7):** Statutory petition addressed to the Central/State Licensing Authority detailing filing modality, statutory fees, applicant particulars, and list of enclosures.
3. **`essential_principles.html` (Slot 10.8 MD-14 / Slot 8.8 MD-7):** Official 15-clause checklist (MDR 2017 Fourth Schedule Appendix II). Renders a tabular matrix of Clause Number, Title, Applicability (Yes/No), Applied Harmonized Standards, Reference Documents, and Justification for non-applicability.
4. **`declaration_of_conformity.html` (Slot 8.3 MD-14):** Formal manufacturer legal attestation declaring sole responsibility and conformity with Indian MDR 2017 standards.
5. **`non_commercial_undertaking.html` (Slot 10.13 MD-14 / Slot 8.13 MD-7):** Legal undertaking under Rules 31 & 40 guaranteeing that devices imported or manufactured for testing, evaluation, or demonstration will not be sold commercially.
6. **`fifth_schedule_undertaking.html` (Slot 7.1 MD-7):** Domestic manufacturer undertaking committing to strict compliance with the Quality Management System (QMS) requirements of the Fifth Schedule.
7. **`tr6_fee_challan_summary.html` (Slot 2.0 MD-14 / Slot 3.0 MD-7):** Treasury fee reconciliation summary breaking down site fees, inspection fees, model variant calculations, and BharatKosh transaction references under accounting code `0210041040100`.
8. **`power_of_attorney_proforma.docx` (Slot 4.0 MD-14):** Authored using `docxtpl` for Microsoft Word. Features an exact **2.5-inch top margin clearance on page 1** to accommodate physical non-judicial stamp paper or overseas consular apostille seals. Iterates over model variants dynamically (`{%tr for variant in context.device.model_variants %}`) and includes formal notarial attestation clauses.

### 6.3 Dual-Engine PDF Fallback (Production & Local Parity)
In `backend/app/services/generator_service.py`:
- In Docker/Linux production, `GeneratorService` uses `weasyprint` for pixel-perfect typography.
- On Windows development machines lacking native GTK3/Cairo C-libraries (`libgobject-2.0-0.dll`), `weasyprint` raises an `OSError`.
- `GeneratorService` automatically catches this exception and seamlessly falls back to `pymupdf.Story`, parsing the rendered HTML/CSS and laying it out into exact A4 portrait pages (`pymupdf.Rect(42.5, 56.7, 595.28 - 42.5, 841.89 - 56.7)`) in memory. This guarantees that all unit and integration tests run identically across Windows, macOS, and Linux without external GTK3 installers.

---

## 7. Master Dossier Assembly Engine (Engine 2)

Engine 2 is implemented across `assembly_service.py`, `dossier_manifest.py`, `pdf_compressor.py`, and `job_runner.py`, exposed asynchronously via `POST /api/v1/submissions/{id}/dossiers/{type}/assemble` and `GET /api/v1/jobs/{job_id}`, and operated through the Chapter-by-Chapter `AssemblyCenterTab` UI.

### 7.1 Objective: Assembling Master Dossiers
While Engine 1 generates discrete statutory letters, Engine 2 aggregates hundreds of disparate documents into the unified master dossiers required by CDSCO:
- **Device Master File (DMF - Part III):** Up to 8 discrete statutory chapters.
- **Plant Master File (PMF - Part II):** Up to 6 discrete statutory chapters.

### 7.2 The Two-Pass Bates Stamping Algorithm
CDSCO scrutiny guidelines mandate that assembled technical dossiers feature **continuous sequential pagination (Bates stamping)** so officers can cross-reference findings during formal hearings.

Engine 2 uses `pymupdf` (`fitz`) to execute a two-pass assembly:
1. **Pass 1 (Pre-Scan):**
   - Iterates through all satisfied chapter slots in statutory sequence.
   - Measures page counts for each chapter document.
   - Calculates the exact page count of the dynamic Cover Page and Table of Contents (TOC).
   - Generates exact page offsets for every chapter and annexure.
2. **Pass 2 (Assembly & Stamping):**
   - Synthesizes the Cover Page and dynamic TOC with exact hyperlink bookmarks and page numbers.
   - Appends each chapter document into a single unified PyMuPDF document stream.
   - Applies continuous Bates stamps at the bottom right corner of every page:
     $$\text{Bates Stamp: } \{\text{prefix}\} - \{\text{page}:04d\} \quad (\text{e.g., } \texttt{DMF-0042 | Page 42 of 185})$$
   - Injects hierarchical PDF outline bookmarks (`doc.set_toc(...)`) for instant navigation in Adobe Acrobat or browser viewers.

### 7.3 The 10.0 MB Strict Portal Ceiling Downsampling Loop
To guarantee that the assembled dossier never exceeds the CDSCO SUGAM portal's 10MB upload limit, Engine 2 executes a 3-tier compression loop:

```
[ Assembled Raw Master PDF ]
             |
             v
   [ File Size <= 10.0 MB? ] ---- YES ----> [ Return Assembled Dossier ]
             |
            NO
             v
+-----------------------------------------------------------------------------------+
| TIER 1: pikepdf Lossless Stream Deflation                                          |
| - Decompress & re-compress uncompressed streams with FlateDecode (Level 9)        |
| - Remove unreferenced XRef objects, orphan metadata, and duplicate fonts          |
+-----------------------------------------------------------------------------------+
             |
             v
   [ File Size <= 10.0 MB? ] ---- YES ----> [ Return Assembled Dossier ]
             |
            NO
             v
+-----------------------------------------------------------------------------------+
| TIER 2: PIL Raster Image Downsampling & Re-Encoding                               |
| - Extract all raster images embedded in the PDF via PyMuPDF                       |
| - If image resolution > 150 DPI: resample using high-quality Lanczos filter       |
| - Re-encode as JPEG with 80% quality (retaining legal readability)                |
| - Replace image streams in-place in the PDF document                              |
+-----------------------------------------------------------------------------------+
             |
             v
   [ File Size <= 10.0 MB? ] ---- YES ----> [ Return Assembled Dossier ]
             |
            NO
             v
+-----------------------------------------------------------------------------------+
| TIER 3: Statutory Split Strategy                                                  |
| - Splits dossier into Core Technical Dossier (<= 5.0 MB)                          |
| - Separates high-volume test reports into discrete Annexures (each <= 10.0 MB)    |
| - Updates Table of Contents with multi-part cross-references                      |
+-----------------------------------------------------------------------------------+
```

---

## 8. Directory Structure & Key Files Map

```
c:\Users\Sam\Documents\MyData\Projects\CDSCO_new\
├── backend/                               # Python FastAPI Backend
│   ├── alembic/                           # Database migration scripts
│   │   ├── versions/                      # Versioned DDL migration scripts
│   │   └── env.py                         # Alembic async migration environment
│   ├── app/
│   │   ├── api/v1/                        # RESTful API Route Handlers
│   │   │   ├── evidence.py                # File upload, streaming, and linking endpoints
│   │   │   ├── jobs.py                    # Asynchronous assembly job polling & download endpoints
│   │   │   ├── profiles.py                # Applicant & Manufacturer profile management
│   │   │   ├── router.py                  # Aggregated API v1 router
│   │   │   └── submissions.py             # Submissions CRUD, slot generation, & dossier assembly
│   │   ├── core/
│   │   │   ├── config.py                  # Pydantic BaseSettings (env, database URL, limits)
│   │   │   └── database.py                # Async engine & sessionmaker (PostgreSQL)
│   │   ├── fixtures/
│   │   │   └── blueprints/                # Statutory Declarative JSON Blueprints
│   │   │       ├── form_md_14.json        # 36 slots for Import Medical Device
│   │   │       └── form_md_7.json         # 48 slots for Domestic Class C/D Manufacturing
│   │   ├── models/                        # SQLAlchemy 2.0 Declarative Models
│   │   │   ├── application_definition.py  # Regulatory form definitions & blueprints
│   │   │   ├── base.py                    # Base declarative class with UUIDMixin
│   │   │   ├── evidence.py                # EvidenceDocument & EvidenceLink vault models
│   │   │   ├── job.py                     # BackgroundJob tracking for async assembly
│   │   │   ├── profile.py                 # Reusable corporate profiles
│   │   │   ├── submission.py              # Parent submission model
│   │   │   ├── submission_entity.py       # Tracked checklist slots
│   │   │   └── validation.py              # Statutory pre-flight validation findings
│   │   ├── schemas/                       # Pydantic V2 Request & Response Schemas
│   │   │   ├── context.py                 # Regulatory context & portal field schemas
│   │   │   ├── definition.py              # Blueprint definition response schemas
│   │   │   ├── dossier.py                 # Dossier manifest & assembly configuration schemas
│   │   │   ├── evidence.py                # Upload, link, & stream schemas
│   │   │   ├── health.py                  # Health probe schema
│   │   │   ├── job.py                     # Async job status & compression stats schemas
│   │   │   ├── profile.py                 # Profile CRUD schemas
│   │   │   └── submission.py              # Submission & slot generation schemas
│   │   ├── services/                      # Core Business Logic Services
│   │   │   ├── assembly_service.py        # Engine 2 two-pass Bates assembly, TOC, & PDF merge
│   │   │   ├── definition_service.py      # Blueprint loading & DSL rule evaluation
│   │   │   ├── document_converter.py      # DOCX & Image to PDF conversion
│   │   │   ├── dossier_manifest.py        # Fourth Schedule DMF/PMF chapter resolver
│   │   │   ├── generator_service.py       # Engine 1 Jinja2/WeasyPrint/docxtpl generator
│   │   │   ├── job_runner.py              # BackgroundTasks worker orchestration
│   │   │   ├── pdf_compressor.py          # 3-tier 10MB SUGAM downsampling & split strategy
│   │   │   ├── pdf_inspector.py           # PyMuPDF stream & dimension inspection
│   │   │   ├── rules_engine.py            # Declarative applicability predicate evaluator
│   │   │   └── storage/                   # Pluggable StorageProvider package
│   │   │       ├── base.py                # Abstract storage interface
│   │   │       ├── checksum.py            # Streaming SHA-256 checksum utilities
│   │   │       ├── local.py               # LocalStorageProvider
│   │   │       └── s3.py                  # S3StorageProvider (boto3)
│   │   ├── templates/                     # Statutory Jinja2 & Word Templates
│   │   │   ├── _base_statutory.html       # Shared A4 print stylesheet
│   │   │   ├── covering_letter.html       # Slot 1.0 Statutory Covering Letter
│   │   │   ├── declaration_of_conformity.html # Slot 8.3 Manufacturer DoC
│   │   │   ├── dossier_cover_toc.html     # Engine 2 Dossier Cover Page & Dynamic TOC
│   │   │   ├── essential_principles.html  # Slot 10.8 Essential Principles 15-Clause Matrix
│   │   │   ├── fifth_schedule_undertaking.html # Slot 7.1 Domestic QMS Undertaking
│   │   │   ├── non_commercial_undertaking.html # Slot 10.13 Non-Commercial Undertaking
│   │   │   ├── power_of_attorney_proforma.docx # Slot 4.0 Statutory PoA (docxtpl)
│   │   │   └── tr6_fee_challan_summary.html # Slot 2.0 BharatKosh Fee Summary
│   │   └── main.py                        # FastAPI application instance, CORS, routes
│   ├── requirements.txt                   # Production Python dependencies
│   └── requirements-dev.txt               # Testing & linting dependencies (pytest, ruff)
│
├── frontend/                              # Next.js 14 Web Application
│   ├── src/
│   │   ├── app/                           # Next.js App Router Pages
│   │   │   ├── layout.tsx                 # Root layout with QueryProvider & Navbar
│   │   │   ├── page.tsx                   # Submissions Dashboard (summary strip, stage table)
│   │   │   └── submissions/
│   │   │       ├── new/page.tsx           # 6-Question Plain-Language Onboarding Questionnaire
│   │   │       └── [id]/
│   │   │           ├── loading.tsx        # Workspace route-transition loading spinner
│   │   │           └── page.tsx           # Focused Clean Journey Workspace (Journey + Guide)
│   │   ├── components/                    # Reusable React Components
│   │   │   ├── layout/                    # Navbar and global top navigation
│   │   │   ├── submissions/               # Status badges, deletion modals
│   │   │   └── workspace/                 # Workspace-specific components
│   │   │       ├── AssemblyCenterTab.tsx  # Direct DMF/PMF 10MB Compile & Export console
│   │   │       ├── ChecklistTree.tsx      # Legacy Phase 1 checklist tree (superseded by Journey Bar)
│   │   │       ├── DynamicFormRenderer.tsx # Engine 1 Guided Questionnaire + View Toggle
│   │   │       ├── EvidenceVaultTab.tsx   # Linked-document Evidence Vault & searchable reuse
│   │   │       ├── FileUploadDropzone.tsx # Drag-and-drop vault ingestion dropzone
│   │   │       ├── GuidanceCard.tsx       # Legacy guidance card (superseded by RightGuideDrawer)
│   │   │       ├── HorizontalJourneyBar.tsx # Unified Section Tabs, Progress Bar & Named Step Chips
│   │   │       ├── PdfViewerModal.tsx     # In-browser zero-dependency PDF viewer
│   │   │       ├── PortalFieldsTab.tsx    # SUGAM Web-Form Split Sub-Parts + Guide Sync
│   │   │       ├── RightGuideDrawer.tsx   # Collapsible contextual regulatory guide rail
│   │   │       ├── SlotActionArea.tsx     # Dual Fulfillment Toggle + Vault Reuse Picker
│   │   │       └── ThresholdGauge.tsx     # 10.0 MB SUGAM threshold visual gauge
│   │   ├── hooks/                         # Custom React Query Hooks
│   │   │   ├── useDossierAssembly.ts      # Engine 2 manifest, trigger, & job polling hooks
│   │   │   ├── useEvidence.ts             # Upload, link, and unlink mutations
│   │   │   ├── useHealth.ts               # Backend API health status probe hook
│   │   │   ├── useProfiles.ts             # Profile fetching hooks
│   │   │   ├── useSlotGeneration.ts       # Engine 1 generation mutation hook
│   │   │   └── useSubmissions.ts          # Submission CRUD and live query hooks
│   │   ├── lib/                           # Utility Libraries
│   │   │   ├── api-client.ts              # Type-safe fetch client with ApiError handling
│   │   │   ├── evidence-vault.ts          # Linked document deduplication & chapter helpers
│   │   │   ├── form-schemas.ts            # Zod validation schemas for all 7 templates
│   │   │   └── utils.ts                   # Shared formatting utilities
│   │   └── types/                         # TypeScript Domain Model Declarations
│   │       └── regulatory.ts              # Submissions, entities, dossier, job, & context types
│   ├── package.json                       # Next.js, React Hook Form, Zod, TanStack dependencies
│   └── tailwind.config.ts                 # Tailwind design system configuration
│
├── docs/                                  # Project Documentation Suite
│   ├── diagrams/                          # Architecture SVG/HTML diagrams
│   ├── technical_reference/               # Formal Engineering Specifications (01 through 08)
│   ├── 01_PROJECT_CONCEPT_AND_VISION.md   # High-level business pitch & vision
│   ├── 02_USER_REQUIREMENTS_AND_CAPABILITIES.md # Personas & Jobs-to-be-Done
│   ├── 03_UI_UX_DESIGN_AND_SCREEN_WALKTHROUGHS.md # Original Phase 1 baseline wireframes
│   ├── 03.5_UI_UX_DESIGN_AND_SCREEN_WALKTHROUGHS.md # Revised Guided Journey UI/UX baseline
│   ├── 04_CONCEPTUAL_SYSTEM_DESIGN.md     # Pre-implementation architectural blueprints
│   ├── 05_REGULATORY_FORMS_AND_DOSSIER_MATRIX.md # Comparative form matrices
│   ├── MASTER_PROJECT_HANDOVER_AND_ARCHITECTURE.md # THIS MASTER DOCUMENT
│   ├── PROJECT_DOCUMENTATION.md           # Consolidated project overview, walkthrough & media slots
│   ├── project-status.md                  # Granular task tracking & milestone checklist
│   └── README.md                          # Documentation index
│
├── storage/                               # Local file vault (created dynamically)
│   └── submissions/{submission_id}/       # Organized directories of uploaded/generated files
│
├── tests/                                 # Automated Test Suite (218 Backend Tests)
│   ├── api/                               # Integration API endpoint tests (FastAPI + httpx)
│   │   ├── test_dossier_assemble.py       # Engine 2 assembly trigger & download tests
│   │   ├── test_evidence_link.py          # Evidence linking & unlinking tests
│   │   ├── test_evidence_stream.py        # RFC 7233 byte-range streaming tests
│   │   ├── test_evidence_upload.py        # Multipart upload & conversion tests
│   │   ├── test_jobs.py                   # Async background job polling API tests
│   │   ├── test_profiles.py               # Profile CRUD tests
│   │   ├── test_slot_generate.py          # Engine 1 POST generation API tests
│   │   └── test_submissions.py           # Submissions CRUD & blueprint instantiation
│   └── unit/                              # Unit tests for domain logic & document engines
│       ├── test_assembly_service.py       # Engine 2 Bates assembly & bookmark unit tests
│       ├── test_checksum.py               # SHA-256 digest stream tests
│       ├── test_config.py                 # Application configuration tests
│       ├── test_covering_letter_template.py # Covering letter Jinja2 compilation
│       ├── test_declaration_of_conformity_template.py # DoC template compilation
│       ├── test_definition_service.py     # Blueprint loading & DSL rules
│       ├── test_document_converter.py     # Image & DOCX conversion unit tests
│       ├── test_dossier_manifest.py       # Fourth Schedule chapter resolver tests
│       ├── test_essential_principles_template.py # Essential principles 15 clauses
│       ├── test_fee_challan_template.py   # BharatKosh TR-6 fee calculations
│       ├── test_fixtures.py               # Blueprint JSON schema integrity tests
│       ├── test_generator_service.py      # GeneratorService execution & fallbacks
│       ├── test_health.py                 # Health endpoint schema test
│       ├── test_job_runner.py             # Async job lifecycle execution tests
│       ├── test_models.py                 # ORM model structure tests
│       ├── test_pdf_compressor.py         # 3-tier 10MB compression & split unit tests
│       ├── test_pdf_inspector.py          # PyMuPDF stream inspector tests
│       ├── test_power_of_attorney_template.py # Word docxtpl PoA compilation
│       ├── test_rules_engine.py           # Applicability predicate DSL tests
│       ├── test_storage.py                # LocalStorageProvider file ops
│       └── test_undertakings_template.py  # Non-commercial & Fifth Schedule templates
│
├── .env.example                           # Environment variable template for local setup
├── .gitignore                             # Git exclusion rules (.venv, node_modules, .next, storage, zips)
├── docker-compose.yml                     # Multi-service container orchestration (db, backend, frontend)
├── pytest.ini                             # Pytest configuration for backend API and unit suites
└── README.md                              # Root project quickstart guide
```

---

## 9. Developer Onboarding & Operational Playbook

### 9.1 Prerequisites
- **Operating System:** Windows, macOS, or Linux.
- **Python:** 3.11 or higher.
- **Node.js:** 18.x or 20.x (with `npm`).
- **PostgreSQL:** Version 15 or higher (or Docker).
- **Git:** Version 2.30+.

### 9.2 Running the Application

#### Option A: One-Command Docker Setup (Recommended)
From the project root:
```bash
docker compose up --build
```
This automatically boots:
- PostgreSQL 15 on port `5433` (container: `cdsco-postgres`).
- FastAPI backend on `http://localhost:8000` (Swagger docs: `http://localhost:8000/docs`).
- Next.js 14 frontend on `http://localhost:3000`.

#### Option B: Local Host Development Setup

**1. Start the Database Container:**
```powershell
docker run -d --name cdsco-postgres -p 5433:5432 -e POSTGRES_USER=cdsco_user -e POSTGRES_PASSWORD=cdsco_password -e POSTGRES_DB=cdsco_db postgres:15-alpine
```

**2. Setup & Run the Backend:**
```powershell
# In terminal 1 (project root):
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt -r requirements-dev.txt

# Run migrations:
alembic upgrade head

# Start FastAPI dev server:
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**3. Setup & Run the Frontend:**
```powershell
# In terminal 2:
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` in your web browser.

---

### 9.3 How to Run the Verification Test Suite

Every change to the codebase must pass all automated test suites before committing:

**1. Backend Automated Pytest Suite (218 Tests — requires PostgreSQL running on port 5433 for API tests):**
```powershell
# Run from repository root:
backend\.venv\Scripts\pytest -q
```
*Expected Output (with PostgreSQL container running on port 5433):* `218 passed`.

**2. Frontend TypeScript & Linting Checks:**
```powershell
cd frontend
npm run lint       # Must return: No ESLint warnings or errors
npx tsc --noEmit   # Must return 0 type errors
npm run build      # Must successfully compile and generate all Next.js static pages
```

---

### 9.4 Common Pitfalls & Solutions

1. **Database Port Conflict:**
   *Issue:* Trying to connect to port `5432` fails or connects to a local developer database.
   *Solution:* This project strictly uses port `5433` to prevent collisions with pre-installed PostgreSQL instances. Verify `.env` points to `postgresql+asyncpg://cdsco_user:cdsco_password@localhost:5433/cdsco_dossier_db`.
2. **WeasyPrint Windows GTK3 Cairo Error:**
   *Issue:* On Windows, WeasyPrint may raise `OSError: cannot load library 'gobject-2.0-0'`.
   *Solution:* You do NOT need to install GTK3. `GeneratorService` automatically detects this and falls back to `pymupdf.Story`, compiling the PDF cleanly in memory without breaking test runs or local development.
3. **Tracking Code Collision in Tests:**
   *Issue:* High-volume test runs previously failed with `duplicate key violates unique constraint submissions_tracking_code_key`.
   *Solution:* Always generate tracking codes using the 6-digit + hex suffix format (`SUB-{year}-{pathway}-{rand6}-{hex4}`) introduced in Task 2.2.3.
4. **docxtpl XML Table Tagging:**
   *Issue:* When editing Microsoft Word templates (`.docx`), table row loops must be written as `{%tr for item in items %}` and `{%tr endfor %}` placed in distinct table rows without a space between `%` and `tr`.

---

## 10. Comprehensive Documentation Suite Index

The project includes exhaustive documentation covering all aspects from business strategy to low-level byte streaming. Below is the directory of all reference files:

### 10.1 Primary Documentation & Product Suite (`docs/`)
- [PROJECT_DOCUMENTATION.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/PROJECT_DOCUMENTATION.md): Consolidated project report, workflow walkthrough (with prepared screenshot and demo video slots), API reference, and Phase 3 handover summary.
- [01_PROJECT_CONCEPT_AND_VISION.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/01_PROJECT_CONCEPT_AND_VISION.md): The executive vision, business case, core pain points in Indian medical device licensing, platform overview, and ROI.
- [02_USER_REQUIREMENTS_AND_CAPABILITIES.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/02_USER_REQUIREMENTS_AND_CAPABILITIES.md): Detailed user personas (Authorized Indian Agent, Foreign Legal Manufacturer, Lead RA Specialist), user stories, and Jobs-to-be-Done (JTBD).
- [03_UI_UX_DESIGN_AND_SCREEN_WALKTHROUGHS.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/03_UI_UX_DESIGN_AND_SCREEN_WALKTHROUGHS.md): Initial Phase 1 UI wireframe specification (Portfolio Dashboard, 3-Step Setup Wizard, Split-Screen Entity Workspace).
- [03.5_UI_UX_DESIGN_AND_SCREEN_WALKTHROUGHS.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/03.5_UI_UX_DESIGN_AND_SCREEN_WALKTHROUGHS.md): **Revised Active UI/UX Baseline** — Questionnaire-first onboarding, Clean Journey Workspace (Horizontal Top Journey Bar + Collapsible Right Guide Drawer), Split Step-by-Step Sub-Parts + One-Page Toggle, Chapter-by-Chapter DMF/PMF Builder, and Linked Evidence Vault.
- [04_CONCEPTUAL_SYSTEM_DESIGN.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/04_CONCEPTUAL_SYSTEM_DESIGN.md): Conceptual architectural models created during product inception: data components, conditional checklist trees, and pre-submission checks.
- [05_REGULATORY_FORMS_AND_DOSSIER_MATRIX.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/05_REGULATORY_FORMS_AND_DOSSIER_MATRIX.md): Detailed comparative regulatory matrices across all 7 MDR 2017 application streams, statutory checklists, and Fourth Schedule DMF/PMF structures.

### 10.2 Technical Engineering Reference Suite (`docs/technical_reference/`)
- [01_PROJECT_CHARTER_AND_SCOPE.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/01_PROJECT_CHARTER_AND_SCOPE.md): Formal engineering charter, jurisdictional boundaries, regulatory standards (ISO 13485, ISO 14971, IEC 60601), and project acceptance criteria.
- [02_USER_REQUIREMENTS_SPECIFICATION_URS.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/02_USER_REQUIREMENTS_SPECIFICATION_URS.md): Formal engineering requirements specification detailing functional requirements (UR-01 through UR-09) prioritized by MoSCoW.
- [03_SYSTEM_ARCHITECTURE_AND_DATA_FLOW.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/03_SYSTEM_ARCHITECTURE_AND_DATA_FLOW.md): Multi-engine system architecture, sequence diagrams, operational topologies, and state machines.
- [04_ENGINEERING_AND_DATA_MODEL_SPEC.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/04_ENGINEERING_AND_DATA_MODEL_SPEC.md): Relational database DDL, JSON schemas, declarative DSL rule engine structure, RESTful API endpoint contracts, and validation issue severities.
- [05_DOCUMENT_ENGINES_AND_FULFILLMENT_LOGIC.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/05_DOCUMENT_ENGINES_AND_FULFILLMENT_LOGIC.md): Comprehensive document landscape, Engine 1 template structures, Engine 2 two-pass Bates stamping algorithm, and 10MB downsampling loops.
- [06_TEAM_DISTRIBUTION_AND_SEQUENTIAL_WORKFLOW.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/06_TEAM_DISTRIBUTION_AND_SEQUENTIAL_WORKFLOW.md): 3-Phase sequential engineering roadmap, Work Breakdown Structure (WBS), and phase gate criteria.
- [07_SYSTEM_VERIFICATION_AND_TEST_TRACEABILITY.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/07_SYSTEM_VERIFICATION_AND_TEST_TRACEABILITY.md): Complete Requirements Traceability Matrix (RTM) linking requirements to unit and integration test suites.
- [08_CDSCO_PORTAL_WEBFORM_FIELDS_SPECIFICATION.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference/08_CDSCO_PORTAL_WEBFORM_FIELDS_SPECIFICATION.md): Complete field-by-field reverse engineering of the official CDSCO SUGAM web portal tabs (Applicant Info, Manufacturing Sites, Device Details, Model Matrix, Fee Payments).

### 10.3 Live Tracking & Milestones
- [project-status.md](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/project-status.md): The live single source of truth tracking every atomic sub-task across Phase 1, Phase 2, and Phase 3.

---

## 11. Implementation Roadmap & What Remains

The project follows a strict 3-Phase sequential workflow:

### Phase 1: Platform Core, Ingestion & Workspace Shell - 100% COMPLETE
- [x] Database scaffolding & Alembic migrations (Task 1.1)
- [x] Statutory blueprints for Form MD-14 & Form MD-7 (Task 1.2)
- [x] Pluggable Storage Provider (Local & S3) (Task 1.3)
- [x] Evidence Ingestion Service with RFC 7233 byte-range streaming & auto-conversion (Task 1.4)
- [x] Next.js 14 Workspace UI (Dashboard, Setup Wizard, Workspace, Dropzone, PDF.js Modal) (Task 1.5)
- [x] Profile Management (Applicant, Foreign Manufacturer, Indian Agent, Domestic Site) (Task 1.6)

### Phase 2: Document Generation & Master Dossier Assembly - 100% COMPLETE
- [x] **Task 2.1: Statutory Jinja2 & Word Templates**
  - [x] `covering_letter.html` (Import & Domestic routes)
  - [x] `essential_principles.html` (15 clauses of Appendix II)
  - [x] `declaration_of_conformity.html` (Manufacturer DoC)
  - [x] `non_commercial_undertaking.html` & `fifth_schedule_undertaking.html`
  - [x] `tr6_fee_challan_summary.html` (BharatKosh Fee Summary)
  - [x] `power_of_attorney_proforma.docx` (docxtpl with 2.5" stamp-paper clearance)
- [x] **Task 2.2: Engine 1 Guided Form Questionnaire Pipeline**
  - [x] `GeneratorService` with context resolution & WeasyPrint/PyMuPDF fallback (Task 2.2.1)
  - [x] `POST /api/v1/submissions/{id}/slots/{slot_id}/generate` endpoint (Task 2.2.2)
  - [x] `DynamicFormRenderer` component with React Hook Form & Zod schemas (Task 2.2.3)
  - [x] Dual Fulfillment Toggle (Option A: Upload vs Option B: Generate) in UI (Task 2.2.4)
- [x] **Task 2.3: Engine 2 Master Dossier Assembly & Bates Stamping (DMF & PMF)**
  - [x] Define Fourth Schedule statutory chapter sequence models (DMF Part III & PMF Part II) (Task 2.3.1)
  - [x] Build `AssemblyService` using PyMuPDF (Two-pass page offsets, Cover Page, Dynamic TOC, sequential merge, continuous Bates stamping `{prefix}-{page:04d}`) (Task 2.3.2)
- [x] **Task 2.4: Strict 10MB Portal Threshold Downsampling Loop**
  - [x] pikepdf lossless stream deflation and unreferenced object cleanup (Task 2.4.1)
  - [x] PIL raster image downsampling to 150 DPI JPEG at 80% quality (Task 2.4.2)
  - [x] Tier 3 Statutory Split Strategy (Core Technical Dossier $\le 5\text{MB}$ + discrete Annexures $\le 10\text{MB}$) (Task 2.4.3)
- [x] **Task 2.5: Assembly Console UI & Asynchronous Job Status**
  - [x] Configure FastAPI `BackgroundTasks` runner for non-blocking assembly (Task 2.5.1)
  - [x] Build `POST /api/v1/submissions/{id}/dossiers/{type}/assemble` (returns 202 Accepted `{ job_id }`) (Task 2.5.2)
  - [x] Build `GET /api/v1/jobs/{job_id}` polling endpoint for progress & compression stats (Task 2.5.3)
  - [x] Build Assembly Center UI view in Next.js (chapter tree, Bates config, 10MB threshold gauge) (Task 2.5.4)
- [x] **Task 2.6: UI/UX Rework (Ref: `docs/03.5_UI_UX_DESIGN_AND_SCREEN_WALKTHROUGHS.md`)**
  - [x] 2.6.1: Redesign `/submissions/new` into 6-question plain-language onboarding questionnaire
  - [x] 2.6.2: Rework `/submissions/[id]` with Horizontal Top Journey Bar, Form-Only Canvas, and collapsible Right Guide Drawer
  - [x] 2.6.3: Upgrade Docassemble `DynamicFormRenderer` with sequential Split Sub-Parts (Lock & Advance) + `Split | One Page` toggle
  - [x] 2.6.4: Upgrade `PortalFieldsTab` with sequential Split Sub-Parts (Lock & Advance) + `Split | One Page` toggle
  - [x] 2.6.5: Streamline `AssemblyCenterTab` into Chapter-by-Chapter Journey Bar + linked-document Evidence Vault view
  - [x] 2.6.6: Align Submissions Dashboard (`/`) and global navigation with `03.5` Screen 1

### Phase 3: Regulatory Intelligence, SUGAM Co-Pilot & Production Hardening - SCHEDULED
- [ ] **Task 3.0:** Multi-Pathway Blueprints (Form MD-3, MD-4, MD-8, MD-12, MD-16, IVDs)
- [ ] **Task 3.1:** Continuous Pre-Submission Validation Engine (Multi-tier statutory rules: Blockers, Errors, Warnings)
- [ ] **Task 3.2:** Slide-Out Validation Diagnostics Drawer UI
- [ ] **Task 3.3:** Interactive SUGAM Live Portal Filing Co-Pilot (5-tab mapping, 1-click clipboard)
- [ ] **Task 3.4:** Standardized Offline ZIP Package Exporter (`manifest.json` and numbered folders)
- [ ] **Task 3.5:** Production Hardening (S3StorageProvider, Docker Compose production profiling)

---

## 12. Conclusion & Handover Affirmation

This document, combined with the detailed technical specifications in [`docs/technical_reference/`](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/docs/technical_reference) and the automated test suite in [`tests/`](file:///c:/Users/Sam/Documents/MyData/Projects/CDSCO_new/tests/), provides complete architectural, regulatory, and technical self-sufficiency.

Any incoming developer or engineering lead has everything required to continue immediately from **Phase 3 Task 3.0.1 (Multi-Pathway Blueprint Expansion: Form MD-8, MD-3, MD-4, MD-12, MD-16, IVD)** with zero ambiguity.
