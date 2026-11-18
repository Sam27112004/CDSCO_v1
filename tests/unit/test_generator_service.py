"""Unit tests for Engine 1 GeneratorService (Task 2.2.1)."""

import io
import uuid
from pathlib import Path
import pytest
import pytest_asyncio
from sqlalchemy import select

from app.models.application_definition import ApplicationDefinition
from app.models.evidence import EvidenceDocument, EvidenceLink
from app.models.profile import Profile
from app.models.submission import Submission
from app.models.submission_entity import SubmissionEntity
from app.services.generator_service import (
    DOCX_MIME,
    PDF_MIME,
    TEMPLATE_MAP,
    CompilationError,
    GenerationResult,
    GeneratorService,
    TemplateNotFoundError,
    generator_service,
)
from app.services.storage import LocalStorageProvider


def _sample_context() -> dict:
    return {
        "applicant": {
            "legal_name": "Apex MedTech Private Limited",
            "registered_address": "Plot 42, Okhla Industrial Area, New Delhi, 110020",
            "wholesale_licence_number": "DL-OKH-2023-004218",
            "signatory_name": "Dr. Rajesh Sharma",
            "signatory_designation": "Director & Authorized Indian Agent",
            "state": "Delhi",
            "contact_email": "regulatory@apexmedtech.in",
            "contact_phone": "+91-11-45678900",
            "cin": "U33110DL2020PTC361234",
            "constitution_type": "Private Limited Company",
        },
        "manufacturer": {
            "legal_name": "BioSensors International AG",
            "site_name": "Zurich Cleanroom Campus",
            "site_address": "Technoparkstrasse 1, 8005 Zurich, Switzerland",
            "country": "Switzerland",
            "site_registration_number": "CH-MFG-2018-9921",
            "signatory_name": "Dr. Markus Weber",
            "signatory_designation": "VP Global Regulatory Affairs",
        },
        "device": {
            "brand_name": "CardioTrack Pacemaker Lead System",
            "generic_name": "Implantable Cardiac Pacing Lead",
            "device_type": "MEDICAL_DEVICE",
            "risk_class": "CLASS_D",
            "intended_use": "Transvenous pacing and sensing of cardiac chambers.",
            "model_variants": ["CT-PL-052", "CT-PL-058", "CT-PL-065"],
            "is_sterile": True,
            "sterilization_method": "Ethylene Oxide (EO)",
            "shelf_life_months": 36,
            "contains_software": False,
            "has_animal_origin": False,
        },
        "submission": {
            "tracking_code": "SUB-2026-MD14-00412",
            "application_code": "MD-14",
            "filing_modality": "FRESH",
            "submission_date": "2026-10-22",
        },
    }


def test_generator_service_template_catalog():
    """Verifies all statutory templates are mapped and present in TEMPLATE_MAP."""
    assert len(TEMPLATE_MAP) == 8
    expected_keys = [
        "covering_letter",
        "essential_principles",
        "declaration_of_conformity",
        "non_commercial_undertaking",
        "fifth_schedule_undertaking",
        "tr6_fee_challan_summary",
        "power_of_attorney_proforma",
        "dossier_cover_toc",
    ]
    for key in expected_keys:
        assert key in TEMPLATE_MAP
        target_file = generator_service.templates_dir / TEMPLATE_MAP[key]
        assert target_file.exists(), f"Template file '{target_file}' missing from templates dir"


def test_generate_pdf_covering_letter():
    """Verifies GeneratorService compiles covering_letter.html to a valid A4 PDF."""
    context = _sample_context()
    form_data = {
        "covering_letter_number": "CL-2026-001",
        "modality": "FRESH",
    }

    result = generator_service.generate_document("covering_letter", context, form_data)

    assert isinstance(result, GenerationResult)
    assert result.template_key == "covering_letter"
    assert result.mime_type == PDF_MIME
    assert result.file_name == "SUB-2026-MD14-00412_covering_letter.pdf"
    assert result.content_bytes.startswith(b"%PDF")
    assert result.file_size_bytes == len(result.content_bytes)
    assert len(result.sha256_hash) == 64
    assert result.page_count >= 1
    assert result.engine_used in ["weasyprint", "pymupdf_story"]
    assert result.rendered_html is not None
    assert "Apex MedTech Private Limited" in result.rendered_html


def test_generate_all_statutory_pdf_templates():
    """Verifies every HTML statutory template in Engine 1 compiles successfully into a valid PDF."""
    context = _sample_context()
    html_keys = [
        "covering_letter",
        "essential_principles",
        "declaration_of_conformity",
        "non_commercial_undertaking",
        "fifth_schedule_undertaking",
        "tr6_fee_challan_summary",
    ]

    for key in html_keys:
        res = generator_service.generate_document(key, context, {})
        assert res.mime_type == PDF_MIME, f"Failed for {key}"
        assert res.content_bytes.startswith(b"%PDF"), f"Invalid PDF header for {key}"
        assert res.file_size_bytes > 1000, f"File unexpectedly small for {key}"
        assert res.page_count >= 1, f"Zero pages compiled for {key}"


def test_generate_docx_power_of_attorney():
    """Verifies GeneratorService compiles power_of_attorney_proforma.docx using docxtpl."""
    context = _sample_context()
    form_data = {
        "validity_years": "5 (Five)",
        "execution_date": "2026-10-22",
    }

    result = generator_service.generate_document("power_of_attorney_proforma", context, form_data)

    assert isinstance(result, GenerationResult)
    assert result.template_key == "power_of_attorney_proforma"
    assert result.mime_type == DOCX_MIME
    assert result.file_name == "SUB-2026-MD14-00412_power_of_attorney_proforma.docx"
    assert result.file_size_bytes > 5000
    assert result.engine_used == "docxtpl"
    assert result.page_count == 1
    assert result.rendered_html is None


def test_unknown_template_key_raises_error():
    """Verifies that requesting an unregistered template key raises TemplateNotFoundError."""
    context = _sample_context()
    with pytest.raises(TemplateNotFoundError):
        generator_service.generate_document("invalid_statutory_key", context, {})


def test_resolve_submission_context_deep_merge():
    """Verifies that resolve_submission_context correctly blends profiles and regulatory_context."""
    applicant_prof = Profile(
        id=uuid.uuid4(),
        profile_type="APPLICANT",
        name="Sun Pharma MedTech Ltd",
        data_payload={
            "registered_address": "Sun House, Goregaon, Mumbai, 400063",
            "wholesale_licence_number": "MH-MUM-2023-994",
            "signatory_name": "Mr. Dilip Shanghvi",
            "signatory_designation": "Managing Director",
            "state": "Maharashtra",
        },
    )

    mfg_prof = Profile(
        id=uuid.uuid4(),
        profile_type="FOREIGN_MANUFACTURER",
        name="Medtronic Inc",
        data_payload={
            "site_address": "710 Medtronic Parkway, Minneapolis, MN 55432, USA",
            "country": "United States",
            "site_registration_number": "US-FDA-10029",
            "signatory_name": "Geoff Martha",
            "signatory_designation": "CEO & Chairman",
        },
    )

    sub = Submission(
        id=uuid.uuid4(),
        application_definition_id=uuid.uuid4(),
        tracking_code="SUB-2026-MD14-SUN01",
        filing_modality="FRESH",
        device_category="MEDICAL_DEVICE",
        risk_class="CLASS_D",
        status="DRAFT",
        regulatory_context={
            "is_sterile": True,
            "contains_software": True,
            "has_animal_origin": False,
            "device_family_name": "Coronary Drug-Eluting Stent System",
            "portal_fields": {
                "generic_name": "Biolimus A9 Eluting Coronary Stent",
                "brand_name": "BioMatrix Alpha",
                "model_variants": ["BM-225-08", "BM-250-12", "BM-300-18"],
                "shelf_life_months": 24,
            },
        },
        applicant_profile=applicant_prof,
        manufacturer_profile=mfg_prof,
        site_profile=None,
    )

    ctx = generator_service.resolve_submission_context(sub)

    # Applicant
    assert ctx["applicant"]["legal_name"] == "Sun Pharma MedTech Ltd"
    assert ctx["applicant"]["registered_address"] == "Sun House, Goregaon, Mumbai, 400063"
    assert ctx["applicant"]["wholesale_licence_number"] == "MH-MUM-2023-994"

    # Manufacturer
    assert ctx["manufacturer"]["legal_name"] == "Medtronic Inc"
    assert ctx["manufacturer"]["country"] == "United States"
    assert ctx["manufacturer"]["site_registration_number"] == "US-FDA-10029"

    # Device
    assert ctx["device"]["brand_name"] == "BioMatrix Alpha"
    assert ctx["device"]["generic_name"] == "Biolimus A9 Eluting Coronary Stent"
    assert ctx["device"]["model_variants"] == ["BM-225-08", "BM-250-12", "BM-300-18"]
    assert ctx["device"]["is_sterile"] is True
    assert ctx["device"]["contains_software"] is True

    # Submission
    assert ctx["submission"]["tracking_code"] == "SUB-2026-MD14-SUN01"


@pytest.mark.asyncio
async def test_generate_and_fulfill_slot_transaction(db_session, tmp_path):
    """Verifies transactional generate_and_fulfill_slot creates EvidenceDocument, EvidenceLink and marks SATISFIED."""
    # Setup local storage for testing in tmp_path
    storage = LocalStorageProvider(base_dir=tmp_path / "storage")

    # 1. Fetch or create ApplicationDefinition for MD-14
    stmt_def = select(ApplicationDefinition).where(ApplicationDefinition.code == "MD-14")
    res_def = await db_session.execute(stmt_def)
    app_def = res_def.scalar_one_or_none()
    if not app_def:
        app_def = ApplicationDefinition(
            id=uuid.uuid4(),
            code="MD-14",
            title="Application for Import Licence (Form MD-14)",
            version="2017",
            schema_payload={},
        )
        db_session.add(app_def)
        await db_session.flush()

    # 2. Create Submission
    sub = Submission(
        id=uuid.uuid4(),
        application_definition_id=app_def.id,
        tracking_code=f"SUB-GEN-{uuid.uuid4().hex[:6]}",
        filing_modality="FRESH",
        device_category="MEDICAL_DEVICE",
        risk_class="CLASS_C",
        status="DRAFT",
        regulatory_context={
            "is_sterile": False,
            "portal_fields": {
                "brand_name": "Test Catheter System",
                "generic_name": "Catheter",
                "model_variants": ["TC-01", "TC-02"],
            },
        },
    )
    db_session.add(sub)
    await db_session.flush()

    # 3. Create SubmissionEntity for Slot 1.0
    entity = SubmissionEntity(
        id=uuid.uuid4(),
        submission_id=sub.id,
        slot_id="1.0",
        slot_title="Covering Letter",
        fulfillment_mode="UPLOAD",
        status="MISSING",
        form_values={},
    )
    db_session.add(entity)
    await db_session.commit()

    # 4. Execute generate_and_fulfill_slot
    form_values = {
        "template_key": "covering_letter",
        "covering_letter_number": "CL-TEST-88",
    }
    evidence_doc, updated_entity = await generator_service.generate_and_fulfill_slot(
        db=db_session,
        submission_id=sub.id,
        slot_id="1.0",
        form_values=form_values,
        storage_provider=storage,
    )

    # 5. Assertions on returned and refreshed database entities
    assert updated_entity.status == "SATISFIED"
    assert updated_entity.fulfillment_mode == "GENERATE"
    assert updated_entity.form_values["generated_document_id"] == str(evidence_doc.id)
    assert updated_entity.form_values["covering_letter_number"] == "CL-TEST-88"

    assert evidence_doc.document_title == "Covering Letter"
    assert evidence_doc.mime_type == PDF_MIME
    assert evidence_doc.page_count >= 1
    assert evidence_doc.file_size_bytes > 0

    # Verify physical file stored on storage provider
    resolved_path = storage.resolve_full_path(evidence_doc.storage_path)
    assert resolved_path.is_file()
    with storage.get_file_stream(evidence_doc.storage_path) as stream:
        stored_bytes = stream.read()
    assert stored_bytes.startswith(b"%PDF")
