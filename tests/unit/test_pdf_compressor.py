"""Unit tests for Engine 2 PDF Optimization & Downsampling Service (Task 2.4.1).

Verifies pikepdf lossless stream deflation, object table cleanup, bookmark preservation,
Bates stamp integrity, and CDSCO 10.0 MB portal threshold enforcement.
"""

import io
import pytest
import pymupdf

from app.services.pdf_compressor import (
    PdfCompressor,
    pdf_compressor,
    CompressionTier,
    CompressionResult,
    CompressionError,
    CorruptedPdfError,
    CDSCO_PORTAL_MAX_BYTES,
)
from app.services.assembly_service import (
    assembly_service,
    ChapterAssemblyPayload,
    AssemblyResult,
)
from app.schemas.dossier import DossierType
from app.services.dossier_manifest import dossier_manifest_service


def _create_uncompressed_test_pdf(pages: int = 10, repeat_text: int = 30) -> bytes:
    """Helper creating a PDF with multiple uncompressed text streams to test deflation."""
    doc = pymupdf.open()
    for i in range(pages):
        page = doc.new_page()
        for j in range(repeat_text):
            page.insert_text(
                pymupdf.Point(40, 40 + j * 18),
                f"Statutory Chapter {i}.{j}: MDR 2017 Fourth Schedule Part III Device Technical File Specification - Medical Device Rules 2017 CDSCO Filing",
                fontsize=8,
            )
    # Output with deflate=False to simulate raw/unoptimized incoming streams
    pdf_bytes = doc.tobytes(deflate=False)
    doc.close()
    return pdf_bytes


def _create_pdf_with_bookmarks_and_bates(pages: int = 3) -> bytes:
    """Helper creating a PDF with hierarchical outline bookmarks and Bates stamps."""
    doc = pymupdf.open()
    for i in range(pages):
        page = doc.new_page()
        page.insert_text(
            pymupdf.Point(50, 50),
            f"Chapter Content Page {i + 1} - MDR 2017 Part III",
            fontsize=10,
        )
        page.insert_text(
            pymupdf.Point(400, 800),
            f"DMF-{i+1:04d} | Page {i+1} of {pages}",
            fontsize=9,
        )

    toc = [
        [1, "Device Master File (DMF) - Cover Page", 1],
        [1, "Table of Contents & Pagination Index", 2],
        [1, "Chapter 1.0: Executive Summary & Description", 3],
    ]
    doc.set_toc(toc)
    pdf_bytes = doc.tobytes(deflate=True)
    doc.close()
    return pdf_bytes


def test_deflate_lossless_uncompressed_pdf_stream_savings():
    """Verifies that pikepdf lossless stream deflation reduces file size significantly."""
    raw_pdf = _create_uncompressed_test_pdf(pages=12, repeat_text=35)
    original_size = len(raw_pdf)

    # Force deflation to test Tier 1 on this sample
    result = pdf_compressor.deflate_lossless(raw_pdf, force_deflate=True)

    assert isinstance(result, CompressionResult)
    assert result.tier_applied == CompressionTier.TIER_1_LOSSLESS
    assert result.original_size_bytes == original_size
    assert result.compressed_size_bytes < original_size
    assert result.bytes_saved > 0
    assert result.savings_percent > 0.0
    assert result.is_under_threshold is True
    assert result.threshold_bytes == CDSCO_PORTAL_MAX_BYTES
    assert result.execution_time_ms > 0.0

    # Verify binary integrity using PyMuPDF
    with pymupdf.open(stream=result.pdf_bytes, filetype="pdf") as doc:
        assert len(doc) == 12
        text_page_1 = doc[0].get_text()
        assert "MDR 2017 Fourth Schedule" in text_page_1
        assert "CDSCO Filing" in text_page_1


def test_deflate_lossless_preserves_bookmarks_and_bates():
    """Verifies that pikepdf object stream generation preserves PDF outline bookmarks and Bates stamping 100%."""
    raw_pdf = _create_pdf_with_bookmarks_and_bates(pages=3)

    result = pdf_compressor.deflate_lossless(raw_pdf, force_deflate=True)

    assert result.tier_applied == CompressionTier.TIER_1_LOSSLESS

    with pymupdf.open(stream=result.pdf_bytes, filetype="pdf") as doc:
        assert len(doc) == 3

        # Check outline TOC
        toc = doc.get_toc()
        assert len(toc) == 3
        assert toc[0] == [1, "Device Master File (DMF) - Cover Page", 1]
        assert toc[1] == [1, "Table of Contents & Pagination Index", 2]
        assert toc[2] == [1, "Chapter 1.0: Executive Summary & Description", 3]

        # Check Bates stamping on page 1 and page 3
        p1_text = doc[0].get_text()
        assert "DMF-0001 | Page 1 of 3" in p1_text

        p3_text = doc[2].get_text()
        assert "DMF-0003 | Page 3 of 3" in p3_text


def test_deflate_lossless_safety_fallback_never_inflates():
    """Verifies that on a tiny dummy PDF, lossless deflation never inflates file size."""
    doc = pymupdf.open()
    p = doc.new_page()
    p.insert_text(pymupdf.Point(50, 50), "Tiny test")
    tiny_pdf = doc.tobytes(deflate=True)
    doc.close()

    result = pdf_compressor.deflate_lossless(tiny_pdf, force_deflate=True)

    assert result.compressed_size_bytes <= result.original_size_bytes
    assert result.bytes_saved >= 0


def test_corrupted_pdf_stream_raises_corrupted_pdf_error():
    """Verifies that invalid or corrupted bytes raise CorruptedPdfError."""
    with pytest.raises(CorruptedPdfError):
        pdf_compressor.deflate_lossless(b"")

    with pytest.raises(CorruptedPdfError):
        pdf_compressor.deflate_lossless(b"NOT_A_PDF_STREAM_HEADER")

    with pytest.raises(CorruptedPdfError):
        pdf_compressor.deflate_lossless(b"%PDF-1.7 Corrupted garbage byte sequence that cannot be parsed by qpdf")


def test_optimize_for_portal_gate_0_pass_directly():
    """Verifies that a PDF already <= 10MB passes through Gate 0 without recompression."""
    doc = pymupdf.open()
    doc.new_page()
    sample_bytes = doc.tobytes()
    doc.close()

    result = pdf_compressor.optimize_for_portal(sample_bytes)

    assert result.tier_applied == CompressionTier.TIER_0_RAW
    assert result.is_under_threshold is True
    assert result.bytes_saved == 0
    assert result.compressed_size_bytes == len(sample_bytes)
    assert result.pdf_bytes == sample_bytes


def test_optimize_for_portal_gate_1_tier_1_trigger():
    """Verifies that when a PDF exceeds threshold, Gate 1 engages Tier 1 lossless stream deflation."""
    # Instantiate compressor with an artificial threshold of 5 KB to trigger Gate 1
    custom_compressor = PdfCompressor(portal_max_bytes=5 * 1024)

    raw_pdf = _create_uncompressed_test_pdf(pages=8, repeat_text=25)
    assert len(raw_pdf) > 5 * 1024

    result = custom_compressor.optimize_for_portal(raw_pdf)

    assert result.tier_applied == CompressionTier.TIER_1_LOSSLESS
    assert result.bytes_saved > 0
    assert result.compressed_size_bytes < len(raw_pdf)


def test_assembly_service_portal_threshold_integration():
    """Verifies AssemblyService integrates with PdfCompressor and populates compression metadata."""
    spec_1 = dossier_manifest_service.get_chapter_by_code("DMF_1_0")
    raw_pdf = _create_uncompressed_test_pdf(pages=2, repeat_text=10)

    payload = ChapterAssemblyPayload(
        spec=spec_1,
        document_titles=["Device Summary.pdf"],
        document_streams=[raw_pdf],
        page_count=2,
    )

    context = {
        "submission": {"tracking_code": "SUB-2026-TEST"},
        "pathway_code": "MD-14",
        "device": {"brand_name": "Test Device"},
        "applicant": {"name": "Test Applicant"},
        "manufacturer": {"name": "Test Manufacturer"},
        "site": {"name": "Test Site"},
    }

    result = assembly_service.assemble_from_payloads(
        dossier_type=DossierType.DMF,
        context=context,
        chapter_payloads=[payload],
        include_cover_toc=False,
        optimize_portal_threshold=True,
    )

    assert isinstance(result, AssemblyResult)
    assert result.is_under_threshold is True
    assert result.compression_tier in [CompressionTier.TIER_0_RAW, CompressionTier.TIER_1_LOSSLESS]
    assert result.file_size_bytes == len(result.pdf_bytes)
