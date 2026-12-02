# Team Contributions & Project Challenges
## CDSCO Medical Device Submission Dossier Builder

---

## 1. Team Overview & Role Distribution

Our team of three collaborated on domain research from the ground up and divided execution across core implementation, UI/UX & architecture, and testing & documentation:

| Team Member | Primary Responsibilities | Key Deliverables |
| :--- | :--- | :--- |
| **Samarth Swami** | **Core Implementation & Regulatory Research** | End-to-end full-stack development across FastAPI backend, PostgreSQL/Alembic data tier, Engine 1 document generation (`GeneratorService`), Engine 2 Master Dossier assembly & 10 MB optimization (`AssemblyService`, `PdfCompressor`), Next.js workspace integration, and regulatory research. |
| **Roshesh Timburkar** | **UI/UX Design, System Architecture & Research** | System architecture design (multi-engine separation, data flow, storage abstraction), user journey and screen flows (6-question plain-language onboarding, Option-B collapsible section workspace, Right Guide Drawer, Evidence Vault UX), and regulatory workflow research. |
| **Pravin Patange** | **Testing, Documentation & Research** | Automated test verification & manual QA validation across filing workflows, preparing and structuring the project documentation suite (product specs, technical references, handover guides), and regulatory checklist research. |

### Shared Team Effort
- **Joint Domain & Regulatory Research:** All three team members worked together to study India's **Medical Devices Rules, 2017 (MDR 2017)**, official CDSCO checklists, Fourth Schedule DMF/PMF structures, and live **CDSCO SUGAM / MD-Online** portal behavior.

---

## 2. Key Challenges Faced & How We Solved Them

### A. Research Challenges (Primary Hurdle)
1. **Lack of Existing Research or Developer References:**
   - Unlike general e-commerce or healthcare apps, there is very little public technical documentation, open-source tooling, or structured engineering research on automating Indian CDSCO medical device submissions.
   - We had to build our domain understanding directly from statutory text (MDR 2017), official CDSCO PDF checklists (`md/` and `ivd/`), and live SUGAM portal requirements.
2. **Translating Unstructured Statutory Checklists into Conditional Logic:**
   - Official checklists are written as static legal PDFs (36 to 48 items) where requirements change depending on whether a device is sterile, contains software, includes medicinal substances, or uses animal tissue.
   - Mapping those legal conditions into clean, reusable rules (`is_sterile`, `contains_software`, etc.) and separating Central vs. State authority rules (`MD-14` / `MD-7` vs. `MD-3` / `MD-4`) required careful team cross-checking.
3. **Identifying Real Causes of Portal Rejections:**
   - Determining why filings get queried or rejected by CDSCO reviewers—such as mismatched device names/model variants across letters and portal forms, missing stamp-paper margins on Powers of Attorney, or exceeding file size caps—took extensive regulatory analysis before writing code.

### B. Implementation & Design Challenges ("Why We Built It This Way")
1. **Avoiding OCR on Scanned Legal Documents:**
   - *Challenge:* Early on, we evaluated whether to use OCR to extract text from uploaded certificates and re-generate documents.
   - *Decision:* We deliberately excluded OCR because CDSCO requires legally binding artifacts (wet-ink signatures, corporate seals, apostilles, and stamp papers), and even a 1% OCR misread on a model number or licence ID causes immediate rejection. Instead, we capture structured data upfront, generate clean vector PDFs/`.docx` files (Engine 1), and store uploaded scans unaltered with SHA-256 verification.
2. **Meeting the Strict 10.0 MB SUGAM Upload Limit:**
   - *Challenge:* Compiled Device Master Files (DMF) and Plant Master Files (PMF) combine dozens of test reports and scans, frequently exceeding SUGAM's hard 10.0 MB per-file cap.
   - *Decision:* We built a 3-tier optimization cascade in Engine 2—starting with lossless compression, moving to controlled 150 DPI image downsampling if needed, and automatically splitting oversized dossiers into a Core Dossier (`<= 5 MB`) plus numbered Annexures (`<= 10 MB`) while maintaining continuous Bates page numbers.
3. **Keeping a Complex 48-Step Regulatory Form Simple to Use:**
   - *Challenge:* Regulatory checklists are inherently dense; our initial multi-column workspace UI showed too much information at once and felt overwhelming for form filling.
   - *Decision:* We iteratively simplified the experience into a 6-question plain-language onboarding flow, an Option-B workspace with a slim single-line header bar, a collapsible ~240px Left Section Accordion (expanding only the active section), a minimal center form header, and a collapsible Right Guide Drawer for on-demand regulatory help.
4. **Consistent Document & Preview Rendering Across Environments:**
   - *Challenge:* Word templates (like Power of Attorney requiring a 2.5-inch top margin for Indian non-judicial stamp paper) and multi-table statutory PDFs needed to render cleanly without text overlaps or broken previews on both Windows development machines and Linux Docker containers.
   - *Decision:* We standardized print layouts with an automatic WeasyPrint-to-PyMuPDF fallback for PDFs and added on-the-fly `?format=pdf` inline conversion for `.docx` files so users can verify every generated file directly inside the browser before moving to the next step.
