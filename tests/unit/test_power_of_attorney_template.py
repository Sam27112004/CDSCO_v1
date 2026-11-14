"""Unit tests for the Engine 1 power_of_attorney_proforma.docx docxtpl template."""

import io
from pathlib import Path
from docx import Document
from docxtpl import DocxTemplate


TEMPLATES_DIR = Path(__file__).resolve().parents[2] / "backend" / "app" / "templates"
POA_TEMPLATE_PATH = TEMPLATES_DIR / "power_of_attorney_proforma.docx"


def _sample_poa_context() -> dict:
    return {
        "applicant": {
            "legal_name": "Apex MedTech Private Limited",
            "registered_address": "Plot 42, Okhla Industrial Area, New Delhi, 110020",
            "wholesale_licence_number": "DL-OKH-2023-004218",
            "signatory_name": "Dr. Rajesh Sharma",
            "signatory_designation": "Director & Authorized Indian Agent",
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
            "contains_software": False,
            "has_animal_origin": False,
        },
        "submission": {
            "tracking_code": "SUB-2026-MD14-00412",
            "application_code": "MD-14",
            "submission_date": "2026-10-22",
        },
    }


def test_poa_template_file_exists():
    """Verifies that power_of_attorney_proforma.docx is present in the templates directory."""
    assert POA_TEMPLATE_PATH.exists(), f"Missing template at {POA_TEMPLATE_PATH}"
    assert POA_TEMPLATE_PATH.stat().st_size > 5000, "Template file unexpectedly small"


def test_poa_template_renders_statutory_content_and_models():
    """Verifies that docxtpl successfully parses, renders tags, and repeats model rows."""
    tpl = DocxTemplate(str(POA_TEMPLATE_PATH))
    context = _sample_poa_context()
    form_data = {
        "validity_years": "5 (Five)",
        "execution_date": "2026-10-22",
        "place": "New Delhi, India",
    }

    merged_data = {
        "context": context,
        "form_data": form_data,
    }

    tpl.render(merged_data)

    # Save to in-memory byte stream and verify
    buf = io.BytesIO()
    tpl.save(buf)
    buf.seek(0)

    rendered_doc = Document(buf)

    # Combine all paragraph text
    all_text = "\n".join([p.text for p in rendered_doc.paragraphs])

    # Title & Legal Headings
    assert "SPECIAL POWER OF ATTORNEY" in all_text
    assert "Rule 34(1) & the First Schedule (Part I)" in all_text

    # Parties (Principal and Attorney)
    assert "BioSensors International AG" in all_text
    assert "Switzerland" in all_text
    assert "Technoparkstrasse 1, 8005 Zurich" in all_text
    assert "Apex MedTech Private Limited" in all_text
    assert "DL-OKH-2023-004218" in all_text
    assert "Plot 42, Okhla Industrial Area" in all_text

    # Statutory Powers
    assert "Form MD-14" in all_text
    assert "BharatKosh Non-Tax Receipt Portal" in all_text
    assert "Materiovigilance Programme of India (MvPI)" in all_text
    assert "Essential Principles of Safety and Performance" in all_text

    # Collect table cell texts
    table_texts = []
    for table in rendered_doc.tables:
        for row in table.rows:
            table_texts.append(" | ".join([cell.text.strip() for cell in row.cells]))
    joined_table_text = "\n".join(table_texts)

    # Model Variants row repetition in Schedule A table
    assert "CT-PL-052" in joined_table_text
    assert "CT-PL-058" in joined_table_text
    assert "CT-PL-065" in joined_table_text

    # Signatures
    assert "Dr. Markus Weber" in joined_table_text
    assert "Dr. Rajesh Sharma" in joined_table_text
    assert "NOTARIAL ATTESTATION" in joined_table_text


def test_poa_template_renders_custom_form_data():
    """Verifies that custom form_data parameters like validity tenure render accurately."""
    tpl = DocxTemplate(str(POA_TEMPLATE_PATH))
    context = _sample_poa_context()
    form_data = {
        "validity_years": "3 (Three)",
        "execution_date": "2027-01-15",
    }

    tpl.render({"context": context, "form_data": form_data})

    buf = io.BytesIO()
    tpl.save(buf)
    buf.seek(0)

    rendered_doc = Document(buf)
    all_text = "\n".join([p.text for p in rendered_doc.paragraphs])

    assert "3 (Three) years" in all_text
