"""Unit tests for Engine 2: Master Dossier Assembly Service (AssemblyService)."""

import pytest
import pymupdf

from app.schemas.dossier import DossierType
from app.services.dossier_manifest import (
    dossier_manifest_service,
    DMF_CHAPTER_SPECS,
    PMF_CHAPTER_SPECS,
)
from app.services.assembly_service import (
    AssemblyService,
    assembly_service,
    ChapterAssemblyPayload,
    AssemblyResult,
    DossierPart,
    NoEvidenceFoundError,
)
from app.services.pdf_compressor import CompressionTier, CDSCO_PORTAL_MAX_BYTES


def _create_sample_pdf(num_pages: int, title_text: str) -> bytes:
    """Helper creating an in-memory sample PDF with specified page count and text."""
    doc = pymupdf.open()
    for i in range(num_pages):
        page = doc.new_page(width=595.28, height=841.89)
        page.insert_text(
            (50, 100),
            f"{title_text} - Page {i + 1}",
            fontsize=14,
            fontname="helv",
            color=(0.1, 0.2, 0.4),
        )
        page.insert_text(
            (50, 140),
            "Technical verification data and laboratory test results conforming to MDR 2017.",
            fontsize=10,
            fontname="helv",
            color=(0.3, 0.3, 0.3),
        )
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def test_calculate_offsets_deterministic_math():
    """Verifies that Pass 1 offset calculation produces exact, non-overlapping page numbers."""
    spec_1 = dossier_manifest_service.get_chapter_by_code("DMF_1_0")
    spec_2 = dossier_manifest_service.get_chapter_by_code("DMF_2_0")
    spec_6 = dossier_manifest_service.get_chapter_by_code("DMF_6_1")

    payloads = [
        ChapterAssemblyPayload(spec=spec_1, page_count=3),
        ChapterAssemblyPayload(spec=spec_2, page_count=5),
        ChapterAssemblyPayload(spec=spec_6, page_count=10),
    ]

    toc_entries, front_pages, total_pages = assembly_service.calculate_offsets(
        payloads,
        estimated_front_pages=2,
    )

    assert front_pages == 2
    # Chapter 1 starts at page 3 (2 front pages + 1)
    assert toc_entries[0]["start_page"] == 3
    assert toc_entries[0]["page_count"] == 3

    # Chapter 2 starts at page 6 (3 + 3)
    assert toc_entries[1]["start_page"] == 6
    assert toc_entries[1]["page_count"] == 5

    # Chapter 6 starts at page 11 (6 + 5)
    assert toc_entries[2]["start_page"] == 11
    assert toc_entries[2]["page_count"] == 10

    # Total pages: 11 + 10 - 1 = 20
    assert total_pages == 20


def test_assemble_dmf_master_dossier():
    """Verifies complete Pass 2 assembly of a Device Master File (DMF).

    Checks Cover Page, dynamic TOC, sequential page stitching, Bates stamping,
    and hierarchical bookmark injection.
    """
    spec_1 = dossier_manifest_service.get_chapter_by_code("DMF_1_0")
    spec_2 = dossier_manifest_service.get_chapter_by_code("DMF_2_0")
    spec_6 = dossier_manifest_service.get_chapter_by_code("DMF_6_1")

    pdf_ch1 = _create_sample_pdf(2, "Chapter 1.0 Executive Summary")
    pdf_ch2 = _create_sample_pdf(4, "Chapter 2.0 Product Specifications")
    pdf_ch6 = _create_sample_pdf(3, "Chapter 6.1 Biocompatibility Report")

    payloads = [
        ChapterAssemblyPayload(
            spec=spec_1,
            document_titles=["Device Executive Summary.pdf"],
            document_streams=[pdf_ch1],
            page_count=2,
        ),
        ChapterAssemblyPayload(
            spec=spec_2,
            document_titles=["CAD Drawings and BOM.pdf"],
            document_streams=[pdf_ch2],
            page_count=4,
        ),
        ChapterAssemblyPayload(
            spec=spec_6,
            document_titles=["ISO 10993 Cytotoxicity Test.pdf"],
            document_streams=[pdf_ch6],
            page_count=3,
        ),
    ]

    context = {
        "submission": {
            "tracking_code": "SUB-2026-MD14-00412",
            "risk_class": "CLASS_C",
        },
        "pathway_code": "MD-14",
        "pathway_title": "Import Licence Application",
        "device": {
            "brand_name": "ApexFlow Vascular Stent",
            "generic_name": "Coronary Stent System",
        },
        "applicant": {
            "name": "MedLife India Private Limited",
            "address": "Plot 12, Okhla Industrial Area, Phase III, New Delhi 110020",
        },
        "manufacturer": {
            "name": "BioHealth AG",
            "address": "Bahnhofstrasse 45, 8001 Zurich",
            "country": "Switzerland",
        },
        "site": {
            "name": "BioHealth AG Manufacturing Site",
            "address": "Bahnhofstrasse 45, 8001 Zurich, Switzerland",
        },
        "signatory_name": "Dr. Ramesh Gupta",
        "signatory_designation": "Director Regulatory Affairs",
    }

    result = assembly_service.assemble_from_payloads(
        dossier_type=DossierType.DMF,
        context=context,
        chapter_payloads=payloads,
        bates_prefix="DMF",
        include_cover_toc=True,
    )

    assert isinstance(result, AssemblyResult)
    assert result.dossier_type == DossierType.DMF
    assert result.bates_prefix == "DMF"
    assert result.bates_start == "DMF-0001"

    # Front matter is 2 pages (1 Cover + 1 TOC), chapters: 2 + 4 + 3 = 9 pages -> total 11 pages
    assert result.total_pages == 11
    assert result.bates_end == "DMF-0011"
    assert result.file_size_bytes > 5000
    assert len(result.sha256_hash) == 64
    assert result.chapters_included == ["DMF_1_0", "DMF_2_0", "DMF_6_1"]

    # --- Verify Binary PyMuPDF Properties ---
    with pymupdf.open(stream=result.pdf_bytes, filetype="pdf") as assembled_doc:
        assert len(assembled_doc) == 11

        # Check Page 1 (Cover Page text)
        page_1_text = assembled_doc[0].get_text()
        assert "CENTRAL DRUGS STANDARD CONTROL ORGANIZATION" in page_1_text or "Government of India" in page_1_text
        assert "DMF-0001" in page_1_text

        # Check Page 2 (TOC text)
        page_2_text = assembled_doc[1].get_text()
        assert "Table of Contents" in page_2_text or "TABLE OF CONTENTS" in page_2_text
        assert "Executive Summary" in page_2_text
        assert "Biocompatibility" in page_2_text

        # Check Bates stamping on the last page
        last_page_text = assembled_doc[10].get_text()
        assert "DMF-0011" in last_page_text
        assert "Page 11 of 11" in last_page_text
        assert "SUB-2026-MD14-00412" in last_page_text

        # Check Hierarchical Bookmark Outline (TOC)
        toc = assembled_doc.get_toc()
        assert len(toc) >= 5

        # Bookmark structure: [level, title, page_number]
        assert toc[0][0] == 1
        assert "Cover Page" in toc[0][1]
        assert toc[0][2] == 1

        assert toc[1][0] == 1
        assert "Table of Contents" in toc[1][1]
        assert toc[1][2] == 2

        # Chapter 1.0 at page 3
        assert toc[2][0] == 1
        assert "1.0" in toc[2][1]
        assert toc[2][2] == 3

        # Chapter 2.0 at page 5 (3 + 2 pages)
        assert toc[3][0] == 1
        assert "2.0" in toc[3][1]
        assert toc[3][2] == 5

        # Chapter 6.1 (Sub-clause level 2) at page 9 (5 + 4 pages)
        assert toc[4][0] == 2
        assert "6.1" in toc[4][1]
        assert toc[4][2] == 9


def test_assemble_pmf_master_dossier():
    """Verifies assembling a Plant Master File (PMF) per Fourth Schedule Part II."""
    spec_pmf1 = dossier_manifest_service.get_chapter_by_code("PMF_1_0")
    spec_pmf5 = dossier_manifest_service.get_chapter_by_code("PMF_4_1")

    pdf_site = _create_sample_pdf(3, "PMF Chapter 1.0 Facility Overview")
    pdf_cleanroom = _create_sample_pdf(5, "PMF Chapter 5.0 Cleanroom Layouts")

    payloads = [
        ChapterAssemblyPayload(
            spec=spec_pmf1,
            document_titles=["Site Overview.pdf"],
            document_streams=[pdf_site],
            page_count=3,
        ),
        ChapterAssemblyPayload(
            spec=spec_pmf5,
            document_titles=["Class 7 Cleanroom Blueprint.pdf"],
            document_streams=[pdf_cleanroom],
            page_count=5,
        ),
    ]

    context = {
        "submission": {"tracking_code": "SUB-2026-MD7-00912"},
        "pathway_code": "MD-7",
        "pathway_title": "Manufacturing Licence Application",
        "device": {"generic_name": "Diagnostic Imaging System"},
        "applicant": {"name": "Apex Diagnostics Ltd"},
        "manufacturer": {"name": "Apex Diagnostics Ltd", "address": "MIDC Industrial Area, Pune"},
        "site": {"name": "Pune Plant Unit 1", "address": "MIDC, Pune, Maharashtra"},
    }

    result = assembly_service.assemble_from_payloads(
        dossier_type=DossierType.PMF,
        context=context,
        chapter_payloads=payloads,
        bates_prefix="PMF",
        include_cover_toc=True,
    )

    assert result.dossier_type == DossierType.PMF
    assert result.bates_prefix == "PMF"
    assert result.bates_start == "PMF-0001"
    # 2 front matter pages + 3 + 5 = 10 pages
    assert result.total_pages == 10
    assert result.bates_end == "PMF-0010"
    assert "Part II" in result.statutory_schedule

    with pymupdf.open(stream=result.pdf_bytes, filetype="pdf") as doc:
        assert len(doc) == 10
        assert "PMF-0010" in doc[9].get_text()
        assert "SUB-2026-MD7-00912" in doc[9].get_text()


def test_assemble_empty_payloads_raises_error():
    """Verifies that calling assembly with no valid chapter pages raises NoEvidenceFoundError."""
    with pytest.raises(NoEvidenceFoundError) as exc_info:
        assembly_service.assemble_from_payloads(
            dossier_type=DossierType.DMF,
            context={},
            chapter_payloads=[],
        )
    assert "No satisfied chapters" in str(exc_info.value)


def test_assemble_split_dossier_tier_3_separation():
    """Verifies Tier 3 Split Strategy separates Core Technical Dossier and discrete Annexures."""
    spec_1 = dossier_manifest_service.get_chapter_by_code("DMF_1_0")
    spec_2 = dossier_manifest_service.get_chapter_by_code("DMF_2_0")
    spec_6 = dossier_manifest_service.get_chapter_by_code("DMF_6_1")

    pdf_ch1 = _create_sample_pdf(2, "Chapter 1.0 Executive Summary")
    pdf_ch2 = _create_sample_pdf(3, "Chapter 2.0 Product Specifications")
    pdf_ch6 = _create_sample_pdf(4, "Chapter 6.1 Biocompatibility Testing")

    payloads = [
        ChapterAssemblyPayload(
            spec=spec_1,
            document_titles=["Device Executive Summary.pdf"],
            document_streams=[pdf_ch1],
            page_count=2,
        ),
        ChapterAssemblyPayload(
            spec=spec_2,
            document_titles=["Technical Specs.pdf"],
            document_streams=[pdf_ch2],
            page_count=3,
        ),
        ChapterAssemblyPayload(
            spec=spec_6,
            document_titles=["ISO 10993 Cytotoxicity Assay.pdf"],
            document_streams=[pdf_ch6],
            page_count=4,
        ),
    ]

    context = {
        "submission": {"tracking_code": "SUB-2026-MD14-00888", "risk_class": "CLASS_C"},
        "pathway_code": "MD-14",
        "pathway_title": "Commercial Import Licence",
        "device": {"brand_name": "ApexHeart Valve", "generic_name": "Prosthetic Valve"},
        "applicant": {"name": "MedLife India Ltd", "address": "New Delhi"},
        "manufacturer": {"name": "BioValve AG", "address": "Zurich, Switzerland"},
        "site": {"name": "BioValve AG Plant", "address": "Zurich"},
    }

    # Execute Tier 3 split assembly
    result = assembly_service.assemble_from_payloads(
        dossier_type=DossierType.DMF,
        context=context,
        chapter_payloads=payloads,
        bates_prefix="DMF",
        include_cover_toc=True,
        force_split=True,
    )

    assert isinstance(result, AssemblyResult)
    assert result.is_split is True
    assert result.compression_tier == CompressionTier.TIER_3_STATUTORY_SPLIT
    assert result.is_under_threshold is True
    assert len(result.parts) == 2  # 1 Core + 1 Discrete Annexure (6.1)

    # Core: 2 front-matter pages (Cover + TOC) + 2 pages Ch1 + 3 pages Ch2 = 7 pages
    core_part = result.parts[0]
    assert core_part.is_core is True
    assert core_part.part_name == "Core Technical Dossier"
    assert core_part.filename == "Master_DMF_Core.pdf"
    assert core_part.total_pages == 7
    assert core_part.bates_start == "DMF-0001"
    assert core_part.bates_end == "DMF-0007"
    assert core_part.chapters_included == ["DMF_1_0", "DMF_2_0"]

    # Discrete Annexure: 4 pages (Chapter 6.1)
    # Global continuous pages: starts at page 8 (DMF-0008), ends at page 11 (DMF-0011)
    annex_part = result.parts[1]
    assert annex_part.is_core is False
    assert "Annexure 6.1" in annex_part.part_name
    assert "Annexure_6_1" in annex_part.filename
    assert annex_part.total_pages == 4
    assert annex_part.bates_start == "DMF-0008"
    assert annex_part.bates_end == "DMF-0011"
    assert annex_part.chapters_included == ["DMF_6_1"]

    # Global total pages across all files
    assert result.total_pages == 11
    assert result.bates_start == "DMF-0001"
    assert result.bates_end == "DMF-0011"

    # --- Verify Core Document Content & Bookmarks ---
    with pymupdf.open(stream=core_part.pdf_bytes, filetype="pdf") as core_doc:
        assert len(core_doc) == 7
        cover_text = core_doc[0].get_text()
        assert "Multi-Part Technical Submission" in cover_text or "Multi-Part Filing" in cover_text

        toc_text = core_doc[1].get_text()
        assert "Table of Contents" in toc_text or "TABLE OF CONTENTS" in toc_text
        assert "Annexure 6.1" in toc_text

        # Core last page Bates footer
        last_core_text = core_doc[6].get_text()
        assert "DMF-0007 | Page 7 of 11 (Core Dossier)" in last_core_text

    # --- Verify Annexure Document Continuous Stamping ---
    with pymupdf.open(stream=annex_part.pdf_bytes, filetype="pdf") as annex_doc:
        assert len(annex_doc) == 4
        # First page of annexure is global page 8
        first_annex_text = annex_doc[0].get_text()
        assert "DMF-0008 | Page 8 of 11 (Annexure 6.1)" in first_annex_text
        assert "Annexure 6.1" in first_annex_text

        # Last page of annexure is global page 11
        last_annex_text = annex_doc[3].get_text()
        assert "DMF-0011 | Page 11 of 11 (Annexure 6.1)" in last_annex_text


def test_assemble_split_pmf_dossier():
    """Verifies Tier 3 Split Strategy on Plant Master File (PMF)."""
    spec_pmf1 = dossier_manifest_service.get_chapter_by_code("PMF_1_0")
    spec_pmf5 = dossier_manifest_service.get_chapter_by_code("PMF_4_1")

    pdf_p1 = _create_sample_pdf(3, "Plant Overview")
    pdf_p5 = _create_sample_pdf(5, "Cleanroom Blueprints")

    payloads = [
        ChapterAssemblyPayload(spec=spec_pmf1, document_streams=[pdf_p1], page_count=3),
        ChapterAssemblyPayload(spec=spec_pmf5, document_streams=[pdf_p5], page_count=5),
    ]

    context = {
        "submission": {"tracking_code": "SUB-2026-MD7-00333"},
        "pathway_code": "MD-7",
        "applicant": {"name": "Test Plant India"},
        "manufacturer": {"name": "Test Plant India"},
    }

    result = assembly_service.assemble_split_dossier(
        dossier_type=DossierType.PMF,
        context=context,
        chapter_payloads=payloads,
        bates_prefix="PMF",
    )

    assert result.is_split is True
    assert len(result.parts) == 2
    assert result.parts[0].filename == "Master_PMF_Core.pdf"
    assert "PMF" in result.parts[0].bates_start
    assert all(p.is_under_threshold for p in result.parts)


def test_assemble_converts_non_pdf_image_and_docx_streams():
    """Verifies Engine 2 auto-converts raw PNG images and .docx streams to PDF before merge."""
    import io
    from PIL import Image
    from app.services.generator_service import generator_service

    spec_dmf6 = dossier_manifest_service.get_chapter_by_code("DMF_6_0")
    assert spec_dmf6 is not None

    # Raw PNG bytes (would fail pymupdf insert_pdf without auto-conversion)
    img_buf = io.BytesIO()
    Image.new("RGB", (200, 120), color=(240, 248, 255)).save(img_buf, format="PNG")
    png_bytes = img_buf.getvalue()

    # Engine 1 Word .docx bytes
    docx_res = generator_service.generate_document(
        "power_of_attorney_proforma",
        {
            "submission": {"tracking_code": "SUB-2026-NONPDF"},
            "applicant": {"legal_name": "Apex India"},
            "manufacturer": {"legal_name": "MedTech GmbH"},
            "device": {"brand_name": "Test Stent"},
        },
        {},
    )

    payloads = [
        ChapterAssemblyPayload(
            spec=spec_dmf6,
            document_titles=["Label_Artwork_Raw.png", "Power_of_Attorney.docx"],
            document_streams=[png_bytes, docx_res.content_bytes],
            page_count=2,
        )
    ]

    result = assembly_service.assemble_from_payloads(
        dossier_type=DossierType.DMF,
        context={"submission": {"tracking_code": "SUB-2026-NONPDF"}},
        chapter_payloads=payloads,
        bates_prefix="DMF",
    )

    assert result.total_pages >= 4
    with pymupdf.open(stream=result.pdf_bytes, filetype="pdf") as assembled:
        assert assembled.is_pdf
        assert len(assembled) == result.total_pages


