"""Unit tests for the Engine 1 tr6_fee_challan_summary.html Jinja2 template."""

from pathlib import Path
from jinja2 import Environment, FileSystemLoader, select_autoescape


TEMPLATES_DIR = Path(__file__).resolve().parents[2] / "backend" / "app" / "templates"


def _get_jinja_env() -> Environment:
    return Environment(
        loader=FileSystemLoader(str(TEMPLATES_DIR)),
        autoescape=select_autoescape(["html", "xml"]),
    )


def _sample_context_import_class_d() -> dict:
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


def _sample_context_domestic_class_c() -> dict:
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
        },
        "device": {
            "brand_name": "SurgeFlo IV Cannula System",
            "generic_name": "Intravenous Catheter",
            "device_type": "MEDICAL_DEVICE",
            "risk_class": "CLASS_C",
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


def test_fee_challan_md14_class_d_import_automatic_calculation():
    """Verifies MD-14 Class D statutory fee calculation (USD 3000 site + USD 500/model @ 83.50)."""
    env = _get_jinja_env()
    template = env.get_template("tr6_fee_challan_summary.html")

    context = _sample_context_import_class_d()
    form_data = {
        "bharatkosh_txn_id": "NTRP-2026-10294821",
        "bank_reference": "SBI-EPAY-9921402",
        "transaction_date": "2026-10-22",
        "exchange_rate": 83.50,
        "amount_in_words": "Indian Rupees Three Lakhs Seventy-Five Thousand Seven Hundred Fifty Only",
    }

    html = template.render(context=context, form_data=form_data)

    # Header and Title
    assert "Statutory Fee Challan &amp; BharatKosh Payment Summary" in html
    assert "Treasury Rule 6 (TR-6) Pro-Forma" in html
    assert "CDSCO Form MD-14" in html

    # Treasury & Accounting Classification
    assert "0210 &ndash; Medical and Public Health" in html
    assert "0210041040100" in html
    assert "204123" in html  # DDO Code
    assert "040711" in html  # PAO Code
    assert "NTRP-2026-10294821" in html
    assert "SBI-EPAY-9921402" in html

    # Second Schedule Math (Class D: $3,000 + 3 * $500 = $4,500 * 83.50 = 375,750)
    assert "USD 3,000" in html
    assert "USD 500 / model" in html
    assert "USD 4,500" in html
    assert "375,750.00" in html
    assert "Three Lakhs Seventy-Five Thousand" in html

    # Device & Models Particulars
    assert "CardioTrack Pacemaker Lead System" in html
    assert "CT-PL-052" in html
    assert "CT-PL-065" in html
    assert "Technoparkstrasse 1, 8005 Zurich" in html

    # Statutory Undertaking & Signatures
    assert "Consolidated Fund of India" in html
    assert "Dr. Rajesh Sharma" in html


def test_fee_challan_md7_class_c_domestic_calculation():
    """Verifies MD-7 Class C statutory fee calculation (Site INR 50k + Insp INR 50k + 4 models @ 1k = 104k)."""
    env = _get_jinja_env()
    template = env.get_template("tr6_fee_challan_summary.html")

    context = _sample_context_domestic_class_c()
    form_data = {
        "bharatkosh_txn_id": "NTRP-DOM-772190",
        "bank_reference": "HDFC-NTRP-5521",
        "amount_in_words": "Indian Rupees One Lakh Four Thousand Only",
    }

    html = template.render(context=context, form_data=form_data)

    # Document Header
    assert "Statutory Fee Challan &amp; BharatKosh Payment Summary" in html
    assert "CDSCO Form MD-7" in html

    # Second Schedule Domestic Fee Breakdown
    assert "Domestic Manufacturing Site Licence Fee" in html
    assert "CDSCO Statutory Manufacturing Site Inspection Fee" in html
    assert "INR 50,000.00" in html
    assert "INR 1,000.00 / model" in html
    assert "104,000.00" in html
    assert "One Lakh Four Thousand Only" in html

    # Covered facility and models
    assert "SurgeFlo IV Cannula System" in html
    assert "SF-16G" in html
    assert "SF-22G" in html
    assert "Gurugram Manufacturing Campus Unit-1" in html
    assert "Shri Arvind Mehta" in html


def test_fee_challan_custom_line_items_override():
    """Verifies custom fee items in form_data supersede default mathematical calculations."""
    env = _get_jinja_env()
    template = env.get_template("tr6_fee_challan_summary.html")

    context = _sample_context_import_class_d()
    form_data = {
        "bharatkosh_txn_id": "NTRP-CUSTOM-001",
        "fee_items": [
            {
                "description": "Retention Fee for Form MD-15 Import Licence",
                "citation": "Second Schedule Item 1(iv)",
                "quantity": 1,
                "unit_rate": "USD 1,000",
                "amount_inr": 83500.00,
            },
            {
                "description": "Post-Approval Major Change Evaluation Fee",
                "citation": "Rule 38 read with Second Schedule Item 5",
                "quantity": 1,
                "unit_rate": "USD 500",
                "amount_inr": 41750.00,
            },
        ],
        "amount_in_words": "Indian Rupees One Lakh Twenty-Five Thousand Two Hundred Fifty Only",
    }

    html = template.render(context=context, form_data=form_data)

    assert "Retention Fee for Form MD-15 Import Licence" in html
    assert "Post-Approval Major Change Evaluation Fee" in html
    assert "83,500.00" in html
    assert "41,750.00" in html
    assert "NTRP-CUSTOM-001" in html


def test_fee_challan_md14_class_b_import_calculation():
    """Verifies MD-14 Class B statutory calculation applies lower rate (USD 1,000 site + USD 50/model)."""
    env = _get_jinja_env()
    template = env.get_template("tr6_fee_challan_summary.html")

    context = _sample_context_import_class_d()
    context["device"]["risk_class"] = "CLASS_B"
    context["device"]["model_variants"] = ["MOD-B-01", "MOD-B-02"]

    form_data = {
        "exchange_rate": 83.50,
    }

    html = template.render(context=context, form_data=form_data)

    # Class B rates: USD 1,000 + 2 * USD 50 = USD 1,100 * 83.50 = INR 91,850.00
    assert "USD 1,000" in html
    assert "USD 50 / model" in html
    assert "USD 1,100" in html
    assert "91,850.00" in html
