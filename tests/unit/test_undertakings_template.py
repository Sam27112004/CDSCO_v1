"""Unit tests for the Engine 1 non_commercial_undertaking.html and fifth_schedule_undertaking.html Jinja2 templates."""

from pathlib import Path
from jinja2 import Environment, FileSystemLoader, select_autoescape


TEMPLATES_DIR = Path(__file__).resolve().parents[2] / "backend" / "app" / "templates"


def _get_jinja_env() -> Environment:
    return Environment(
        loader=FileSystemLoader(str(TEMPLATES_DIR)),
        autoescape=select_autoescape(["html", "xml"]),
    )


def _sample_context_import() -> dict:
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


def _sample_context_domestic() -> dict:
    return {
        "applicant": {
            "legal_name": "Hindustan Medical Devices Pvt Ltd",
            "registered_address": "Sector 24, Phase II, Industrial Estate, Gurugram, Haryana - 122050",
            "state": "Haryana",
            "wholesale_licence_number": "HAR-MFG-MD-2024-0091",
            "signatory_name": "Shri Arvind Mehta",
            "signatory_designation": "Managing Director",
        },
        "manufacturer": {
            "legal_name": "Hindustan Medical Devices Pvt Ltd",
            "site_name": "Gurugram Manufacturing Campus Unit-1",
            "site_address": "Plot 101, Sector 24, Industrial Estate, Gurugram, Haryana - 122050",
            "country": "India",
            "site_registration_number": "MFG/MD/2024/000188",
            "signatory_name": "Shri Arvind Mehta",
            "signatory_designation": "Managing Director",
        },
        "device": {
            "brand_name": "SurgeFlo IV Cannula System",
            "generic_name": "Intravenous Catheter",
            "device_type": "MEDICAL_DEVICE",
            "risk_class": "CLASS_B",
            "intended_use": "Peripheral intravenous catheterization for fluid infusion.",
            "model_variants": ["SF-16G", "SF-18G", "SF-20G", "SF-22G"],
            "is_sterile": True,
            "contains_software": False,
            "has_animal_origin": False,
        },
        "submission": {
            "tracking_code": "SUB-2026-MD7-00912",
            "application_code": "MD-7",
            "submission_date": "2026-11-05",
        },
    }


def test_non_commercial_undertaking_synthetic_default():
    """Verifies non_commercial_undertaking renders non-animal origin & TSE/BSE freedom for synthetic devices."""
    env = _get_jinja_env()
    template = env.get_template("non_commercial_undertaking.html")

    context = _sample_context_import()
    form_data = {
        "undertaking_number": "UT-BSE-2026-001",
        "materials_composition": "Medical-grade Silicone Elastomer and 316L Stainless Steel",
        "place": "Zurich",
    }

    html = template.render(context=context, form_data=form_data)

    # Document Header & Title
    assert "Statutory Undertaking: Non-Animal Origin &amp; TSE/BSE Freedom" in html
    assert "Fourth Schedule Part III" in html

    # Letterhead & Entity Identification
    assert "BioSensors International AG" in html
    assert "Apex MedTech Private Limited" in html
    assert "CardioTrack Pacemaker Lead System" in html
    assert "CT-PL-052" in html
    assert "CT-PL-065" in html

    # Non-Animal Origin Clauses
    assert "Complete Absence of Biological Tissues" in html
    assert "Zero Animal-Derived Derivatives" in html
    assert "Absence of Prion / TSE / BSE Risk" in html
    assert "NIL (0.00%) &ndash; Completely Synthetic / Inorganic" in html
    assert "Medical-grade Silicone Elastomer and 316L Stainless Steel" in html

    # Signatory Block
    assert "Dr. Markus Weber" in html
    assert "Zurich" in html


def test_non_commercial_undertaking_animal_tissue_mode():
    """Verifies non_commercial_undertaking renders biological safety & ISO 22442 matrix when animal tissue is used."""
    env = _get_jinja_env()
    template = env.get_template("non_commercial_undertaking.html")

    context = _sample_context_import()
    context["device"]["has_animal_origin"] = True

    form_data = {
        "undertaking_number": "UT-BIO-2026-881",
        "biological_materials": [
            {
                "material_name": "Bovine Pericardium Membrane",
                "species": "Bovine (Bos taurus)",
                "origin_country": "Australia (WOAH Negligible BSE Risk)",
                "clearance_method": "Alkaline prion extraction, glutaraldehyde cross-linking per ISO 22442-3",
            },
            {
                "material_name": "Porcine Submucosa Matrix",
                "species": "Porcine (Sus domesticus)",
                "origin_country": "New Zealand (WOAH Negligible Risk)",
                "clearance_method": "Peracetic acid sterilization and viral inactivation",
            },
        ],
    }

    html = template.render(context=context, form_data=form_data)

    # Biological safety header
    assert "Statutory Undertaking: Biological Safety &amp; TSE/BSE Controls" in html
    assert "ISO 22442" in html
    assert "Negligible BSE Risk" in html

    # Biological materials matrix table
    assert "Bovine Pericardium Membrane" in html
    assert "Bovine (Bos taurus)" in html
    assert "Australia (WOAH Negligible BSE Risk)" in html
    assert "Porcine Submucosa Matrix" in html
    assert "Peracetic acid sterilization" in html


def test_non_commercial_undertaking_test_license_mode():
    """Verifies non_commercial_undertaking renders Rule 31 & 40 non-commercial prohibitions for test licences."""
    env = _get_jinja_env()
    template = env.get_template("non_commercial_undertaking.html")

    context = _sample_context_import()
    context["submission"]["application_code"] = "MD-16"

    form_data = {
        "undertaking_number": "UT-TEST-MD16-04",
        "test_quantity": "25 Finished Units",
        "testing_facility": "National Institute of Biologicals (NIB), Noida",
    }

    html = template.render(context=context, form_data=form_data)

    # Test licence header & rules
    assert "Statutory Undertaking: Non-Commercial Test &amp; Evaluation" in html
    assert "Rule 40 (Form MD-16/17)" in html
    assert "Absolute Prohibition of Commercial Sale" in html
    assert "25 Finished Units" in html
    assert "National Institute of Biologicals (NIB), Noida" in html


def test_fifth_schedule_undertaking_cla_route():
    """Verifies fifth_schedule_undertaking renders CLA address and all 10 QMS clauses for Class C/D (MD-7)."""
    env = _get_jinja_env()
    template = env.get_template("fifth_schedule_undertaking.html")

    context = _sample_context_domestic()
    context["device"]["risk_class"] = "CLASS_C"
    context["submission"]["application_code"] = "MD-7"

    form_data = {
        "undertaking_number": "QMS-UT-2026-092",
        "quality_manual_ref": "HMD-QM-2026-REV3",
        "cleanroom_classes": "ISO Class 7 (Assembly) & ISO Class 8 (Molding)",
        "iso_certificate_number": "ISO 13485:2016 Cert No. 994821",
        "iso_certifying_body": "TÜV SÜD South Asia Pvt Ltd",
        "notified_body_name": "Intertek India Pvt Ltd (CDSCO-NB-004)",
        "qa_head_name": "Dr. Vivek Saxena",
        "qa_head_designation": "Head - Quality Assurance & Regulatory Compliance",
    }

    html = template.render(context=context, form_data=form_data)

    # Document Header & CLA Addressee
    assert "Statutory Undertaking: Quality Management System Compliance" in html
    assert "Fifth Schedule of the Medical Devices Rules, 2017" in html
    assert "The Central Licensing Authority (CLA)" in html
    assert "Drugs Controller General of India (DCGI)" in html
    assert "FDA Bhawan, Kotla Road, New Delhi" in html

    # Entity & Facility Info
    assert "Hindustan Medical Devices Pvt Ltd" in html
    assert "Gurugram Manufacturing Campus Unit-1" in html
    assert "SurgeFlo IV Cannula System" in html
    assert "SF-16G" in html

    # Fifth Schedule Clauses
    assert "Quality Management System Documentation (Clause 2 &amp; 3)" in html
    assert "HMD-QM-2026-REV3" in html
    assert "Competent Technical Personnel (Clause 5 &amp; Rule 26)" in html
    assert "Cleanroom &amp; Environmental Controls (Annexure A of Fifth Schedule)" in html
    assert "ISO Class 7 (Assembly) &amp; ISO Class 8 (Molding)" in html
    assert "Design &amp; Development Controls and Risk Management (Clause 6.3)" in html
    assert "Control of Non-Conforming Products &amp; CAPA (Clause 7)" in html

    # Certifications Table & Signatures
    assert "ISO 13485:2016 Cert No. 994821" in html
    assert "TÜV SÜD South Asia Pvt Ltd" in html
    assert "Intertek India Pvt Ltd (CDSCO-NB-004)" in html
    assert "Dr. Vivek Saxena" in html
    assert "Head - Quality Assurance &amp; Regulatory Compliance" in html


def test_fifth_schedule_undertaking_sla_route():
    """Verifies fifth_schedule_undertaking renders State Licensing Authority addressee for Class A/B (MD-3)."""
    env = _get_jinja_env()
    template = env.get_template("fifth_schedule_undertaking.html")

    context = _sample_context_domestic()
    context["device"]["risk_class"] = "CLASS_B"
    context["submission"]["application_code"] = "MD-3"

    form_data = {
        "undertaking_number": "QMS-UT-SLA-2026-01",
    }

    html = template.render(context=context, form_data=form_data)

    assert "The State Licensing Authority (SLA)" in html
    assert "Government of Haryana, India" in html
    assert "The Central Licensing Authority (CLA)" not in html
