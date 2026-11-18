"""Engine 1: Guided Form Generator Pipeline.

Renders statutory Jinja2 templates (HTML to A4 PDF via WeasyPrint / PyMuPDF Story)
and official stamp-paper pro-formas (.docx via docxtpl). Handles contextual
profile/device metadata merging and automated slot fulfillment.
"""

import io
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional, Tuple, Union

import pymupdf
from jinja2 import Environment, FileSystemLoader, select_autoescape
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.evidence import EvidenceDocument, EvidenceLink
from app.models.profile import Profile
from app.models.submission import Submission
from app.models.submission_entity import SubmissionEntity
from app.services.definition_service import definition_service
from app.services.pdf_inspector import PDFInspector
from app.services.storage import StorageProvider, calculate_sha256, get_storage_provider


TEMPLATES_DIR = Path(__file__).resolve().parents[1] / "templates"

TEMPLATE_MAP: Dict[str, str] = {
    "covering_letter": "covering_letter.html",
    "essential_principles": "essential_principles.html",
    "declaration_of_conformity": "declaration_of_conformity.html",
    "non_commercial_undertaking": "non_commercial_undertaking.html",
    "fifth_schedule_undertaking": "fifth_schedule_undertaking.html",
    "tr6_fee_challan_summary": "tr6_fee_challan_summary.html",
    "power_of_attorney_proforma": "power_of_attorney_proforma.docx",
    "dossier_cover_toc": "dossier_cover_toc.html",
}

DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
PDF_MIME = "application/pdf"


class GeneratorError(Exception):
    """Base exception for Engine 1 form generation failures."""

    pass


class TemplateNotFoundError(GeneratorError):
    """Raised when the requested template key is unknown or missing on disk."""

    pass


class ContextResolutionError(GeneratorError):
    """Raised when required submission metadata or profiles cannot be resolved."""

    pass


class CompilationError(GeneratorError):
    """Raised when PDF or DOCX compilation fails."""

    pass


class GenerationResult(BaseModel):
    """Structured result returned by Engine 1 document compilation."""

    template_key: str
    file_name: str
    mime_type: str
    content_bytes: bytes
    file_size_bytes: int
    sha256_hash: str
    page_count: int
    engine_used: str
    rendered_html: Optional[str] = None


class GeneratorService:
    """Core Engine 1 service for statutory document compilation and slot fulfillment."""

    def __init__(
        self,
        templates_dir: Optional[Path] = None,
        storage_provider: Optional[StorageProvider] = None,
    ):
        self.templates_dir = templates_dir or TEMPLATES_DIR
        self._storage_provider = storage_provider
        self._jinja_env = Environment(
            loader=FileSystemLoader(str(self.templates_dir)),
            autoescape=select_autoescape(["html", "xml"]),
        )
        self._pdf_inspector = PDFInspector()

    @property
    def storage(self) -> StorageProvider:
        if self._storage_provider is None:
            self._storage_provider = get_storage_provider()
        return self._storage_provider

    def resolve_submission_context(self, submission: Submission) -> Dict[str, Any]:
        """Extracts and deeply merges applicant, manufacturer, device, and submission metadata.

        Ensures zero redundant entry by mapping setup wizard profiles and regulatory_context
        into the structured dictionary expected by Engine 1 Jinja2 templates.
        """
        reg_ctx = submission.regulatory_context or {}
        portal_fields = reg_ctx.get("portal_fields", {})

        # 1. Applicant Profile
        app_profile_data: Dict[str, Any] = {}
        if submission.applicant_profile and submission.applicant_profile.data_payload:
            app_profile_data = dict(submission.applicant_profile.data_payload)

        applicant_name = (
            portal_fields.get("applicant_name")
            or (submission.applicant_profile.name if submission.applicant_profile else None)
            or reg_ctx.get("applicant_name")
            or "Applicant Organization"
        )

        applicant_ctx = {
            "legal_name": applicant_name,
            "registered_address": app_profile_data.get("registered_address")
            or portal_fields.get("applicant_address")
            or "Registered Address on File",
            "wholesale_licence_number": app_profile_data.get("wholesale_licence_number")
            or portal_fields.get("wholesale_licence_number"),
            "signatory_name": app_profile_data.get("signatory_name")
            or portal_fields.get("applicant_signatory_name")
            or "Authorized Signatory",
            "signatory_designation": app_profile_data.get("signatory_designation")
            or portal_fields.get("applicant_signatory_designation")
            or "Director / Authorized Signatory",
            "cin": app_profile_data.get("cin") or portal_fields.get("cin"),
            "contact_email": app_profile_data.get("contact_email") or portal_fields.get("contact_email"),
            "contact_phone": app_profile_data.get("contact_phone") or portal_fields.get("contact_phone"),
            "state": app_profile_data.get("state") or portal_fields.get("state") or "Delhi",
            "constitution_type": app_profile_data.get("constitution_type") or "Private Limited Company",
        }

        # 2. Manufacturer Profile
        mfg_profile_data: Dict[str, Any] = {}
        if submission.manufacturer_profile and submission.manufacturer_profile.data_payload:
            mfg_profile_data = dict(submission.manufacturer_profile.data_payload)

        mfg_name = (
            portal_fields.get("manufacturer_name")
            or (submission.manufacturer_profile.name if submission.manufacturer_profile else None)
            or reg_ctx.get("manufacturer_name")
            or applicant_name
        )

        site_profile_data: Dict[str, Any] = {}
        if submission.site_profile and submission.site_profile.data_payload:
            site_profile_data = dict(submission.site_profile.data_payload)

        manufacturer_ctx = {
            "legal_name": mfg_name,
            "site_name": (submission.site_profile.name if submission.site_profile else None)
            or site_profile_data.get("site_name")
            or mfg_profile_data.get("site_name"),
            "site_address": site_profile_data.get("site_address")
            or mfg_profile_data.get("site_address")
            or portal_fields.get("manufacturing_site_address")
            or applicant_ctx["registered_address"],
            "country": mfg_profile_data.get("country") or portal_fields.get("country_of_origin") or "India",
            "site_registration_number": mfg_profile_data.get("site_registration_number")
            or site_profile_data.get("site_registration_number"),
            "signatory_name": mfg_profile_data.get("signatory_name")
            or portal_fields.get("manufacturer_signatory_name")
            or applicant_ctx["signatory_name"],
            "signatory_designation": mfg_profile_data.get("signatory_designation")
            or portal_fields.get("manufacturer_signatory_designation")
            or "Director / VP Regulatory Affairs",
        }

        # 3. Device Particulars
        brand_name = (
            portal_fields.get("brand_name")
            or reg_ctx.get("device_family_name")
            or "Medical Device Family"
        )
        generic_name = portal_fields.get("generic_name") or brand_name
        model_variants = (
            portal_fields.get("model_variants")
            or reg_ctx.get("model_variants")
            or ["Standard Catalog Configuration"]
        )
        if isinstance(model_variants, str):
            model_variants = [m.strip() for m in model_variants.split(",") if m.strip()]

        device_ctx = {
            "brand_name": brand_name,
            "generic_name": generic_name,
            "device_type": submission.device_category or "MEDICAL_DEVICE",
            "risk_class": submission.risk_class or "CLASS_C",
            "intended_use": portal_fields.get("intended_use")
            or reg_ctx.get("intended_use")
            or "Therapeutic or diagnostic medical application as specified in technical documentation.",
            "model_variants": model_variants,
            "is_sterile": reg_ctx.get("is_sterile", False),
            "sterilization_method": portal_fields.get("sterilization_method") or "Ethylene Oxide (EO)",
            "shelf_life_months": portal_fields.get("shelf_life_months", 36),
            "contains_software": reg_ctx.get("contains_software", False),
            "has_animal_origin": reg_ctx.get("has_animal_origin", False),
        }

        # 4. Submission Metadata
        app_code = "MD-14"
        if submission.application_definition:
            app_code = getattr(submission.application_definition, "code", "MD-14")

        sub_date = (
            submission.created_at.strftime("%Y-%m-%d")
            if hasattr(submission, "created_at") and submission.created_at
            else datetime.now(timezone.utc).strftime("%Y-%m-%d")
        )

        submission_ctx = {
            "tracking_code": submission.tracking_code,
            "application_code": app_code,
            "filing_modality": submission.filing_modality or "FRESH",
            "submission_date": sub_date,
        }

        return {
            "applicant": applicant_ctx,
            "manufacturer": manufacturer_ctx,
            "device": device_ctx,
            "submission": submission_ctx,
        }

    def render_html(self, template_key: str, context: Dict[str, Any], form_data: Dict[str, Any]) -> str:
        """Renders an HTML Jinja2 template with merged system context and form questionnaire data."""
        filename = TEMPLATE_MAP.get(template_key)
        if not filename or not filename.endswith(".html"):
            raise TemplateNotFoundError(f"Template key '{template_key}' is not an HTML template")

        template_path = self.templates_dir / filename
        if not template_path.exists():
            raise TemplateNotFoundError(f"Template file '{filename}' does not exist in {self.templates_dir}")

        try:
            template = self._jinja_env.get_template(filename)
            return template.render(context=context, form_data=form_data)
        except Exception as e:
            raise CompilationError(f"Jinja2 rendering error for '{template_key}': {str(e)}") from e

    def compile_pdf(self, html_content: str) -> Tuple[bytes, str]:
        """Compiles rendered HTML & CSS to an A4 PDF byte stream.

        Tries WeasyPrint first; if not installed or fails due to system library constraints
        (such as missing libgobject/Pango on Windows), automatically falls back to PyMuPDF Story.
        """
        # Attempt 1: WeasyPrint Headless Compiler
        try:
            import weasyprint

            pdf_bytes = weasyprint.HTML(string=html_content).write_pdf()
            return pdf_bytes, "weasyprint"
        except (ImportError, OSError):
            pass

        # Attempt 2: PyMuPDF Story Headless Engine (Pure In-Memory A4 Paged Media)
        try:
            story = pymupdf.Story(html_content)
            page_rect = pymupdf.Rect(0, 0, 595.28, 841.89)  # A4 Portrait dimensions in points
            # Margins: 20mm top/bottom (56.7 pt), 15mm left/right (42.5 pt)
            content_rect = pymupdf.Rect(42.5, 56.7, 595.28 - 42.5, 841.89 - 56.7)

            buf = io.BytesIO()
            writer = pymupdf.DocumentWriter(buf)
            more = 1
            while more:
                dev = writer.begin_page(page_rect)
                more, _ = story.place(content_rect)
                story.draw(dev)
                writer.end_page()
            writer.close()

            pdf_bytes = buf.getvalue()
            return pdf_bytes, "pymupdf_story"
        except Exception as e:
            raise CompilationError(f"Headless PDF compilation failed: {str(e)}") from e

    def compile_docx(self, template_key: str, context: Dict[str, Any], form_data: Dict[str, Any]) -> bytes:
        """Fills and compiles an official Microsoft Word (.docx) pro-forma template using docxtpl."""
        from docxtpl import DocxTemplate

        filename = TEMPLATE_MAP.get(template_key)
        if not filename or not filename.endswith(".docx"):
            raise TemplateNotFoundError(f"Template key '{template_key}' is not a DOCX template")

        template_path = self.templates_dir / filename
        if not template_path.exists():
            raise TemplateNotFoundError(f"Template file '{filename}' does not exist in {self.templates_dir}")

        try:
            tpl = DocxTemplate(str(template_path))
            merged_payload = {
                "context": context,
                "form_data": form_data,
            }
            tpl.render(merged_payload)

            buf = io.BytesIO()
            tpl.save(buf)
            return buf.getvalue()
        except Exception as e:
            raise CompilationError(f"docxtpl compilation error for '{template_key}': {str(e)}") from e

    def generate_document(
        self,
        template_key: str,
        context: Dict[str, Any],
        form_data: Optional[Dict[str, Any]] = None,
        custom_filename: Optional[str] = None,
    ) -> GenerationResult:
        """High-level document generation dispatcher.

        Compiles either PDF or DOCX based on the template taxonomy.
        """
        form_data = form_data or {}
        if template_key not in TEMPLATE_MAP:
            raise TemplateNotFoundError(
                f"Unknown template key '{template_key}'. Available: {list(TEMPLATE_MAP.keys())}"
            )

        template_filename = TEMPLATE_MAP[template_key]
        tracking = context.get("submission", {}).get("tracking_code", "DOC")

        if template_filename.endswith(".docx"):
            # DOCX Compilation
            content_bytes = self.compile_docx(template_key, context, form_data)
            mime_type = DOCX_MIME
            engine_used = "docxtpl"
            rendered_html = None
            page_count = 1
            file_name = custom_filename or f"{tracking}_{template_key}.docx"
        else:
            # HTML to PDF Compilation
            rendered_html = self.render_html(template_key, context, form_data)
            content_bytes, engine_used = self.compile_pdf(rendered_html)
            mime_type = PDF_MIME

            # Verify and inspect page count
            try:
                inspection = self._pdf_inspector.inspect(content_bytes)
                page_count = inspection.page_count
            except Exception:
                page_count = 1

            file_name = custom_filename or f"{tracking}_{template_key}.pdf"

        file_size = len(content_bytes)
        sha256 = calculate_sha256(content_bytes)

        return GenerationResult(
            template_key=template_key,
            file_name=file_name,
            mime_type=mime_type,
            content_bytes=content_bytes,
            file_size_bytes=file_size,
            sha256_hash=sha256,
            page_count=page_count,
            engine_used=engine_used,
            rendered_html=rendered_html,
        )

    async def generate_and_fulfill_slot(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        slot_id: str,
        form_values: Dict[str, Any],
        storage_provider: Optional[StorageProvider] = None,
    ) -> Tuple[EvidenceDocument, SubmissionEntity]:
        """Executes context merge, document compilation, storage write, and slot satisfaction.

        Mutates target submission_entities.status = 'SATISFIED' and binds the generated
        EvidenceDocument via an EvidenceLink.
        """
        # 1. Query Submission with Profiles & Definition
        stmt_sub = (
            select(Submission)
            .options(
                selectinload(Submission.application_definition),
                selectinload(Submission.applicant_profile),
                selectinload(Submission.manufacturer_profile),
                selectinload(Submission.site_profile),
            )
            .where(Submission.id == submission_id)
        )
        result_sub = await db.execute(stmt_sub)
        submission = result_sub.scalar_one_or_none()
        if not submission:
            raise ContextResolutionError(f"Submission with ID '{submission_id}' not found")

        # 2. Query SubmissionEntity
        stmt_entity = select(SubmissionEntity).where(
            SubmissionEntity.submission_id == submission_id,
            SubmissionEntity.slot_id == slot_id,
        )
        result_entity = await db.execute(stmt_entity)
        entity = result_entity.scalar_one_or_none()
        if not entity:
            raise ContextResolutionError(f"Slot entity '{slot_id}' not found for submission '{submission_id}'")

        # 3. Determine template_key from form_values or definition blueprint
        template_key = form_values.get("template_key")
        if not template_key:
            app_code = "MD-14"
            if submission.application_definition:
                app_code = getattr(submission.application_definition, "code", "MD-14")
            try:
                blueprint = definition_service.get_blueprint(app_code)
                slot_spec = definition_service.get_slot_by_id(blueprint, slot_id)
                if slot_spec and getattr(slot_spec, "template_key", None):
                    template_key = slot_spec.template_key
            except Exception:
                pass

        if not template_key:
            raise TemplateNotFoundError(f"No statutory template configured for slot '{slot_id}'")

        # 4. Resolve Context & Compile Document
        context = self.resolve_submission_context(submission)
        gen_result = self.generate_document(template_key, context, form_values)

        # 5. Save to Storage Provider
        store = storage_provider or self.storage
        storage_rel_path = f"submissions/{submission_id}/generated/{slot_id}_{gen_result.file_name}"
        store.save_file(gen_result.content_bytes, storage_rel_path)

        # 6. Upsert EvidenceDocument record
        stmt_doc = (
            select(EvidenceDocument)
            .join(EvidenceLink, EvidenceLink.evidence_document_id == EvidenceDocument.id)
            .where(
                EvidenceDocument.submission_id == submission_id,
                EvidenceLink.submission_entity_id == entity.id,
            )
        )
        existing_doc_res = await db.execute(stmt_doc)
        evidence_doc = existing_doc_res.scalar_one_or_none()

        if evidence_doc:
            evidence_doc.document_title = entity.slot_title
            evidence_doc.original_filename = gen_result.file_name
            evidence_doc.storage_path = storage_rel_path
            evidence_doc.mime_type = gen_result.mime_type
            evidence_doc.file_size_bytes = gen_result.file_size_bytes
            evidence_doc.page_count = gen_result.page_count
            evidence_doc.extracted_metadata = {
                "sha256": gen_result.sha256_hash,
                "engine": gen_result.engine_used,
                "generated_at": datetime.now(timezone.utc).isoformat(),
                "template_key": template_key,
            }
        else:
            evidence_doc = EvidenceDocument(
                id=uuid.uuid4(),
                submission_id=submission_id,
                document_title=entity.slot_title,
                original_filename=gen_result.file_name,
                storage_path=storage_rel_path,
                mime_type=gen_result.mime_type,
                file_size_bytes=gen_result.file_size_bytes,
                page_count=gen_result.page_count,
                extracted_metadata={
                    "sha256": gen_result.sha256_hash,
                    "engine": gen_result.engine_used,
                    "generated_at": datetime.now(timezone.utc).isoformat(),
                    "template_key": template_key,
                },
            )
            db.add(evidence_doc)
            await db.flush()

            # Create association link
            evidence_link = EvidenceLink(
                id=uuid.uuid4(),
                submission_id=submission_id,
                evidence_document_id=evidence_doc.id,
                submission_entity_id=entity.id,
                dossier_chapter=None,
            )
            db.add(evidence_link)

        # 7. Update SubmissionEntity fulfillment status
        entity.fulfillment_mode = "GENERATE"
        entity.status = "SATISFIED"
        # Deep merge new form_values
        current_values = dict(entity.form_values or {})
        current_values.update(form_values)
        current_values["generated_document_id"] = str(evidence_doc.id)
        current_values["template_key"] = template_key
        entity.form_values = current_values

        await db.commit()
        await db.refresh(evidence_doc)
        await db.refresh(entity)

        return evidence_doc, entity


# Global singleton instance
generator_service = GeneratorService()
