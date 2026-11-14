"""Script to generate the statutory power_of_attorney_proforma.docx template for CDSCO Form MD-14."""

import os
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls


def set_cell_background(cell, hex_color: str):
    tcPr = cell._element.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._element.get_or_add_tcPr()
    tcMar = parse_xml(f"""
        <w:tcMar {nsdecls("w")}>
            <w:top w:w="{top}" w:type="dxa"/>
            <w:bottom w:w="{bottom}" w:type="dxa"/>
            <w:left w:w="{left}" w:type="dxa"/>
            <w:right w:w="{right}" w:type="dxa"/>
        </w:tcMar>
    """)
    tcPr.append(tcMar)


def set_table_borders(table, color="CBD5E1", sz="4", val="single"):
    tblPr = table._element.xpath("w:tblPr")
    if tblPr:
        borders = parse_xml(f"""
            <w:tblBorders {nsdecls("w")}>
                <w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:left w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:right w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:insideV w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
            </w:tblBorders>
        """)
        tblPr[0].append(borders)


def build_poa_template(output_path: Path):
    doc = Document()

    # Page Setup: A4 with 1.0 inch margins
    for section in doc.sections:
        section.page_width = Inches(8.27)
        section.page_height = Inches(11.69)
        section.top_margin = Inches(1.0)
        section.bottom_margin = Inches(1.0)
        section.left_margin = Inches(1.0)
        section.right_margin = Inches(1.0)

    # Base typography
    normal_style = doc.styles["Normal"]
    font = normal_style.font
    font.name = "Arial"
    font.size = Pt(10)
    font.color.rgb = RGBColor(0x1F, 0x29, 0x37)

    # 1. Non-Judicial Stamp Paper Reserved Space (Top of Page 1)
    stamp_box = doc.add_table(rows=1, cols=1)
    stamp_box.alignment = WD_TABLE_ALIGNMENT.CENTER
    c_stamp = stamp_box.rows[0].cells[0]
    c_stamp.width = Inches(6.27)
    set_cell_background(c_stamp, "F8FAFC")
    set_cell_margins(c_stamp, top=350, bottom=350, left=180, right=180)
    p_stamp = c_stamp.paragraphs[0]
    p_stamp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_stamp = p_stamp.add_run(
        "[ SPACE RESERVED FOR NON-JUDICIAL STAMP PAPER (INDIA) / OVERSEAS NOTARIAL & APOSTILLE ATTESTATION ]\n"
        "(Minimum Stamp Value as per State Stamp Act, e.g., INR 100 / INR 500 in India, or Hague Apostille in Country of Origin)"
    )
    r_stamp.font.size = Pt(8.5)
    r_stamp.font.bold = True
    r_stamp.font.color.rgb = RGBColor(0x64, 0x74, 0x8B)

    doc.add_paragraph().paragraph_format.space_after = Pt(8)

    # 2. Document Title
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_before = Pt(4)
    p_title.paragraph_format.space_after = Pt(2)
    r_title = p_title.add_run("SPECIAL POWER OF ATTORNEY")
    r_title.font.size = Pt(14)
    r_title.font.bold = True
    r_title.font.color.rgb = RGBColor(0x0F, 0x17, 0x2A)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.space_before = Pt(0)
    p_sub.paragraph_format.space_after = Pt(14)
    r_sub = p_sub.add_run(
        "Prescribed under Rule 34(1) & the First Schedule (Part I) of the Medical Devices Rules, 2017"
    )
    r_sub.font.size = Pt(9)
    r_sub.font.italic = True
    r_sub.font.color.rgb = RGBColor(0x47, 0x55, 0x69)

    # 3. Legal Opening & Parties
    p_know = doc.add_paragraph()
    p_know.paragraph_format.space_after = Pt(6)
    r_know = p_know.add_run("KNOW ALL MEN BY THESE PRESENTS that:")
    r_know.font.bold = True

    p_parties = doc.add_paragraph()
    p_parties.paragraph_format.space_after = Pt(10)
    p_parties.paragraph_format.line_spacing = 1.25

    p_parties.add_run("We, ")
    r_mfg = p_parties.add_run("{{ context.manufacturer.legal_name | default('Legal Manufacturer Organization') }}")
    r_mfg.font.bold = True
    p_parties.add_run(", a corporation organized and existing under the laws of ")
    r_cntry = p_parties.add_run("{{ context.manufacturer.country | default('Country of Origin') }}")
    r_cntry.font.bold = True
    p_parties.add_run(", having its principal office and manufacturing facility at ")
    r_mfg_addr = p_parties.add_run("{{ context.manufacturer.site_address | default('Manufacturing Address on File') }}")
    r_mfg_addr.font.bold = True
    p_parties.add_run(" (hereinafter referred to as the ")
    p_parties.add_run("“PRINCIPAL”").font.bold = True
    p_parties.add_run(", which expression shall include its successors and assigns), represented herein by its authorized executive ")
    r_mfg_sig = p_parties.add_run("{{ context.manufacturer.signatory_name | default('Authorized Signatory') }}")
    r_mfg_sig.font.bold = True
    p_parties.add_run(" (")
    p_parties.add_run("{{ context.manufacturer.signatory_designation | default('Director / VP Regulatory Affairs') }}")
    p_parties.add_run(");\n\nDO HEREBY NOMINATE, CONSTITUTE, AND APPOINT:\n\n")

    r_agent = p_parties.add_run("{{ context.applicant.legal_name | default('Authorized Indian Agent Organization') }}")
    r_agent.font.bold = True
    p_parties.add_run(", a company incorporated under the laws of India, having its registered office at ")
    r_agent_addr = p_parties.add_run("{{ context.applicant.registered_address | default('Registered Office Address in India') }}")
    r_agent_addr.font.bold = True
    p_parties.add_run(", and holding valid Wholesale Licence / Registration Certificate No. ")
    r_wl = p_parties.add_run("{{ context.applicant.wholesale_licence_number | default('Wholesale Licence / MD-42 No.') }}")
    r_wl.font.bold = True
    p_parties.add_run(" issued by the State Licensing Authority (hereinafter referred to as the ")
    p_parties.add_run("“ATTORNEY” / “AUTHORIZED AGENT”").font.bold = True
    p_parties.add_run(", represented herein by ")
    r_agent_sig = p_parties.add_run("{{ context.applicant.signatory_name | default('Authorized Signatory') }}")
    r_agent_sig.font.bold = True
    p_parties.add_run(" (")
    p_parties.add_run("{{ context.applicant.signatory_designation | default('Director & Authorized Indian Agent') }}")
    p_parties.add_run("), as our true, lawful, and authorized regulatory agent in India for the purposes hereinafter set forth.")

    # 4. Recitals
    p_rec = doc.add_paragraph()
    p_rec.paragraph_format.space_before = Pt(8)
    p_rec.paragraph_format.space_after = Pt(6)
    p_rec.add_run("WHEREAS:").font.bold = True

    rec_items = [
        "The Principal is the legal and bona fide manufacturer of the medical device family specified in Schedule A hereunder;",
        "Under Rule 34(1) of the Medical Devices Rules, 2017, an overseas manufacturer having no registered place of business in India is legally mandated to appoint an Authorized Indian Agent having a valid wholesale licence or registration in India;",
        "The Attorney possesses the requisite regulatory infrastructure, valid wholesale drug licence, and qualified technical personnel to represent the Principal before the Central Licensing Authority (Drugs Controller General of India)."
    ]
    for item in rec_items:
        p_item = doc.add_paragraph(style="List Bullet")
        p_item.paragraph_format.space_after = Pt(3)
        p_item.add_run(item)

    # 5. Specific Statutory Powers
    p_pow = doc.add_paragraph()
    p_pow.paragraph_format.space_before = Pt(10)
    p_pow.paragraph_format.space_after = Pt(6)
    p_pow.add_run(
        "NOW KNOW YE AND THESE PRESENTS WITNESS that the Principal hereby confers upon the Attorney the following specific statutory powers and authorities:"
    ).font.bold = True

    powers = [
        (
            "1. Regulatory Applications & Dossier Submissions:",
            " To prepare, execute, sign, digitally authenticate, verify, and submit on behalf of the Principal all statutory online and offline applications in Form MD-14 (for grant of commercial Import Licence in Form MD-15) or Form MD-16 (for Test Import Licence in Form MD-17), together with the Device Master File (DMF), Plant Master File (PMF), Essential Principles Checklist, and clinical evaluation documentation, to the Central Licensing Authority (CDSCO)."
        ),
        (
            "2. Statutory Treasury Fee Remittance:",
            " To deposit and remit all statutory application, inspection, and verification fees into the Consolidated Fund of India via the BharatKosh Non-Tax Receipt Portal (NTRP) under Head of Account 0210, as prescribed in the Second Schedule of the Medical Devices Rules, 2017."
        ),
        (
            "3. Liaison & Regulatory Query Resolution:",
            " To represent the Principal in all technical clarifications, Subject Expert Committee (SEC) meetings, deficiency notices, and official proceedings before the Central Licensing Authority (DCGI) and Medical Device Officers."
        ),
        (
            "4. Receipt of Licences & Statutory Endorsements:",
            " To receive, hold, and endorse on behalf of the Principal official Import Licences (Form MD-15 / Form MD-17), retention approvals, and statutory letters issued under the Medical Devices Rules, 2017."
        ),
        (
            "5. Commercial Importation & Warehousing:",
            " To import, clear through Indian Customs, warehouse under validated temperature/humidity conditions, market, sell, and distribute the applied medical devices across India strictly in conformity with licence conditions."
        ),
        (
            "6. Post-Market Surveillance & Materiovigilance (MvPI):",
            " To act as the nodal Indian representative responsible for the Materiovigilance Programme of India (MvPI), to report any Serious Adverse Events (SAEs) or device malfunctions within statutory timelines (within 15 days of occurrence), and to coordinate Field Safety Corrective Actions (FSCA) or product recalls in coordination with CDSCO."
        ),
        (
            "7. Preservation of Statutory Records:",
            " To maintain and preserve complete batch distribution registers, complaint logbooks, and customer feedback documentation for not less than the statutory shelf-life retention period for inspection by CDSCO officers."
        )
    ]

    for title_pow, desc_pow in powers:
        p_p = doc.add_paragraph()
        p_p.paragraph_format.space_after = Pt(4)
        p_p.paragraph_format.line_spacing = 1.15
        p_p.add_run(title_pow).font.bold = True
        p_p.add_run(desc_pow)

    # 6. Statutory Undertakings (Fourth Schedule Part I)
    p_und = doc.add_paragraph()
    p_und.paragraph_format.space_before = Pt(10)
    p_und.paragraph_format.space_after = Pt(6)
    p_und.add_run(
        "STATUTORY UNDERTAKINGS BY THE PRINCIPAL (Fourth Schedule Part I):"
    ).font.bold = True

    und_clauses = [
        "We, the Principal, solemnly declare that the medical devices specified in Schedule A comply with the Essential Principles of Safety and Performance (Fourth Schedule Appendix II) and applicable ISO/BIS quality standards.",
        "We undertake to notify the Central Licensing Authority and the Attorney in writing within fifteen (15) days of any major design change, manufacturing site modification, formulation change, or overseas regulatory recall / alert.",
        "We affirm that this Power of Attorney shall remain valid and legally binding for a period of {{ form_data.validity_years | default('5 (Five)') }} years from the date of execution, or until revoked by mutual agreement with thirty (30) days prior written notice to the Central Licensing Authority (DCGI)."
    ]
    for u in und_clauses:
        p_u = doc.add_paragraph(style="List Bullet")
        p_u.paragraph_format.space_after = Pt(3)
        p_u.add_run(u)

    # 7. Schedule A: Medical Device Scope
    p_sch = doc.add_paragraph()
    p_sch.paragraph_format.space_before = Pt(14)
    p_sch.paragraph_format.space_after = Pt(6)
    r_sch = p_sch.add_run("SCHEDULE A: ENUMERATION OF MEDICAL DEVICES & APPLIED MODELS")
    r_sch.font.bold = True
    r_sch.font.size = Pt(11)

    kv_table = doc.add_table(rows=4, cols=2)
    kv_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(kv_table)

    kv_data = [
        ("Proprietary / Brand Name", "{{ context.device.brand_name | default('Medical Device Family') }}"),
        ("Generic Device Name", "{{ context.device.generic_name | default('Generic Medical Device') }}"),
        ("Risk Classification", "{{ context.device.risk_class | default('CLASS_C') }} (per First Schedule, MDR 2017)"),
        ("Intended Purpose / Indications", "{{ context.device.intended_use | default('Intended therapeutic/diagnostic use as per technical dossier.') }}")
    ]

    for idx, (label, val) in enumerate(kv_data):
        row = kv_table.rows[idx]
        c0, c1 = row.cells[0], row.cells[1]
        c0.width = Inches(2.2)
        c1.width = Inches(4.07)
        set_cell_background(c0, "F8FAFC")
        set_cell_margins(c0, top=60, bottom=60, left=100, right=100)
        set_cell_margins(c1, top=60, bottom=60, left=100, right=100)
        c0.paragraphs[0].add_run(label).font.bold = True
        c1.paragraphs[0].add_run(val)

    doc.add_paragraph().paragraph_format.space_after = Pt(4)

    # Models Table with docxtpl tr looping
    mod_table = doc.add_table(rows=1, cols=3)
    mod_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(mod_table)

    h_row = mod_table.rows[0]
    h_row.cells[0].width = Inches(0.8)
    h_row.cells[1].width = Inches(2.8)
    h_row.cells[2].width = Inches(2.67)

    for i, h_text in enumerate(["#", "Model / Catalog Number", "Device Description / Configuration"]):
        c = h_row.cells[i]
        set_cell_background(c, "F1F5F9")
        set_cell_margins(c, top=80, bottom=80, left=100, right=100)
        p = c.paragraphs[0]
        r = p.add_run(h_text)
        r.font.bold = True
        r.font.size = Pt(9)

    # Row 1: docxtpl tr loop start
    r_loop_start = mod_table.add_row()
    r_loop_start.cells[0].text = "{%tr for variant in context.device.model_variants %}"
    r_loop_start.cells[1].text = ""
    r_loop_start.cells[2].text = ""

    # Row 2: dynamic data cells
    r_data = mod_table.add_row()
    r_data.cells[0].width = Inches(0.8)
    r_data.cells[1].width = Inches(2.8)
    r_data.cells[2].width = Inches(2.67)
    for c in r_data.cells:
        set_cell_margins(c, top=60, bottom=60, left=100, right=100)

    p_d0 = r_data.cells[0].paragraphs[0]
    p_d0.add_run("{{ loop.index }}").font.size = Pt(9)

    p_d1 = r_data.cells[1].paragraphs[0]
    r_d1 = p_d1.add_run("{{ variant }}")
    r_d1.font.bold = True
    r_d1.font.size = Pt(9)

    p_d2 = r_data.cells[2].paragraphs[0]
    r_d2 = p_d2.add_run("Standard Catalog Configuration as per Device Master File")
    r_d2.font.size = Pt(8.5)

    # Row 3: docxtpl tr loop end
    r_loop_end = mod_table.add_row()
    r_loop_end.cells[0].text = "{%tr endfor %}"
    r_loop_end.cells[1].text = ""
    r_loop_end.cells[2].text = ""

    doc.add_paragraph().paragraph_format.space_after = Pt(12)

    # 8. Execution & Signatures Block
    p_inwit = doc.add_paragraph()
    p_inwit.paragraph_format.space_after = Pt(12)
    p_inwit.add_run("IN WITNESS WHEREOF, the Principal and the Attorney have executed these presents on this ")
    p_inwit.add_run("{{ form_data.execution_date | default(context.submission.submission_date, true) | default('Current Date', true) }}")
    p_inwit.add_run(".")

    sig_table = doc.add_table(rows=1, cols=2)
    sig_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    c_prin = sig_table.rows[0].cells[0]
    c_atty = sig_table.rows[0].cells[1]
    c_prin.width = Inches(3.13)
    c_atty.width = Inches(3.14)
    set_cell_margins(c_prin, top=100, bottom=100, left=100, right=100)
    set_cell_margins(c_atty, top=100, bottom=100, left=100, right=100)

    p_p_sig = c_prin.paragraphs[0]
    p_p_sig.paragraph_format.line_spacing = 1.2
    p_p_sig.add_run("EXECUTED & DELIVERED BY:\n").font.bold = True
    p_p_sig.add_run("For and on behalf of the Principal,\n")
    p_p_sig.add_run("{{ context.manufacturer.legal_name | default('Legal Manufacturer') }}\n\n\n\n").font.bold = True
    p_p_sig.add_run("____________________________________\n")
    p_p_sig.add_run("{{ context.manufacturer.signatory_name | default('Authorized Signatory') }}\n").font.bold = True
    p_p_sig.add_run("{{ context.manufacturer.signatory_designation | default('Managing Director / VP Regulatory') }}\n")
    p_p_sig.add_run("Date: {{ form_data.execution_date | default(context.submission.submission_date, true) }}\n")
    p_p_sig.add_run("Place: {{ context.manufacturer.country | default('Country of Origin') }}\n(Corporate Seal / Stamp)")

    p_a_sig = c_atty.paragraphs[0]
    p_a_sig.paragraph_format.line_spacing = 1.2
    p_a_sig.add_run("ACCEPTED & CONFIRMED BY:\n").font.bold = True
    p_a_sig.add_run("For and on behalf of the Attorney,\n")
    p_a_sig.add_run("{{ context.applicant.legal_name | default('Authorized Indian Agent') }}\n\n\n\n").font.bold = True
    p_a_sig.add_run("____________________________________\n")
    p_a_sig.add_run("{{ context.applicant.signatory_name | default('Authorized Signatory') }}\n").font.bold = True
    p_a_sig.add_run("{{ context.applicant.signatory_designation | default('Director & Authorized Indian Agent') }}\n")
    p_a_sig.add_run("Date: {{ form_data.execution_date | default(context.submission.submission_date, true) }}\n")
    p_a_sig.add_run("Place: {{ form_data.place | default('New Delhi, India') }}\n(Corporate Seal / Stamp)")

    doc.add_paragraph().paragraph_format.space_after = Pt(16)

    # 9. Notarial Attestation Certificate Box
    notary_box = doc.add_table(rows=1, cols=1)
    notary_box.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(notary_box, color="94A3B8", sz="6")
    c_not = notary_box.rows[0].cells[0]
    c_not.width = Inches(6.27)
    set_cell_background(c_not, "F8FAFC")
    set_cell_margins(c_not, top=150, bottom=150, left=150, right=150)

    p_not = c_not.paragraphs[0]
    p_not.paragraph_format.line_spacing = 1.2
    p_not.add_run("NOTARIAL ATTESTATION (COUNTRY OF ORIGIN):\n").font.bold = True
    p_not.add_run("State / Canton / Province of: {{ context.manufacturer.country | default('Country of Origin') }}\n")
    p_not.add_run("City of: ________________________\n\n")
    p_not.add_run(
        "On this _____ day of ____________, 2026, before me, the undersigned Notary Public, personally appeared "
    )
    p_not.add_run("{{ context.manufacturer.signatory_name | default('the Authorized Signatory') }}")
    p_not.add_run(
        ", known to me to be the person who executed the foregoing instrument, and acknowledged that he/she signed the same as his/her free and voluntary act for the uses and purposes therein set forth.\n\n\n"
    )
    p_not.add_run("____________________________________\t\t[ NOTARY PUBLIC OFFICIAL SEAL ]\n")
    p_not.add_run("Notary Public Signature & Registration Number\n")
    p_not.add_run("My Commission Expires: __________________")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    doc.save(str(output_path))
    print(f"Successfully generated: {output_path} ({os.path.getsize(output_path)} bytes)")


if __name__ == "__main__":
    target = Path(__file__).resolve().parents[1] / "backend" / "app" / "templates" / "power_of_attorney_proforma.docx"
    build_poa_template(target)
