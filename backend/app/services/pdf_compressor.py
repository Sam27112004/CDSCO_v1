"""Engine 2 PDF Optimization & Downsampling Service.

Implements the strict 10.0 MB portal threshold enforcement loop required for
CDSCO SUGAM (cdscomdonline.gov.in) submissions under the Medical Devices Rules, 2017.

Optimization Cascade:
- Tier 1: Lossless Stream Deflation & Object Table Cleanup (pikepdf / qpdf)
- Tier 2: 150 DPI Raster Downsampling & JPEG Re-Encoding (PIL + pikepdf) [Task 2.4.2]
- Tier 3: Core Technical Dossier + Indexed Annexures Splitting [Task 2.4.3]
"""

from __future__ import annotations

import io
import logging
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, Optional, Tuple, Union

import pikepdf
import pymupdf

logger = logging.getLogger(__name__)

# Statutory CDSCO SUGAM portal file size limit: 10.0 MB
CDSCO_PORTAL_MAX_BYTES: int = 10 * 1024 * 1024  # 10,485,760 bytes

# Target size for Core Technical Dossier in Tier 3 split: 5.0 MB
TARGET_CORE_DOSSIER_MAX_BYTES: int = 5 * 1024 * 1024  # 5,242,880 bytes


class CompressionTier(str, Enum):
    """Execution tiers for the CDSCO 10MB downsampling cascade."""

    TIER_0_RAW = "TIER_0_RAW"
    TIER_1_LOSSLESS = "TIER_1_LOSSLESS"
    TIER_2_RASTER_DOWNSAMPLING = "TIER_2_RASTER_DOWNSAMPLING"
    TIER_3_STATUTORY_SPLIT = "TIER_3_STATUTORY_SPLIT"


class CompressionError(Exception):
    """Base exception for PDF compression and optimization errors."""

    pass


class CorruptedPdfError(CompressionError):
    """Raised when the input PDF stream is damaged, encrypted, or invalid."""

    pass


@dataclass
class CompressionResult:
    """Structured result returned by the PDF optimization cascade."""

    original_size_bytes: int
    compressed_size_bytes: int
    bytes_saved: int
    savings_percent: float
    tier_applied: CompressionTier
    is_under_threshold: bool
    threshold_bytes: int = CDSCO_PORTAL_MAX_BYTES
    pdf_bytes: bytes = field(repr=False, default=b"")
    execution_time_ms: float = 0.0
    metadata: Dict[str, Any] = field(default_factory=dict)


class PdfCompressor:
    """Core Engine 2 service enforcing the statutory 10.0 MB upload ceiling."""

    def __init__(self, portal_max_bytes: int = CDSCO_PORTAL_MAX_BYTES):
        self.portal_max_bytes = portal_max_bytes

    def deflate_lossless(
        self,
        pdf_bytes: bytes,
        force_deflate: bool = True,
    ) -> CompressionResult:
        """Tier 1: Executes lossless stream deflation and object table cleanup via pikepdf.

        Decompresses and recompresses all internal streams using FlateDecode at maximum
        compression, removes unreferenced dictionary resources, and groups small objects
        into cross-reference object streams.

        Guarantees 100% preservation of visual quality, bookmarks, and Bates stamping.
        Never inflates file size on already-compressed files.

        Args:
            pdf_bytes: The raw PDF binary bytes to optimize.
            force_deflate: If True, executes deflation even if already <= 10MB.

        Returns:
            CompressionResult detailing byte savings and threshold status.
        """
        start_time = time.perf_counter()

        if not pdf_bytes or len(pdf_bytes) < 4:
            raise CorruptedPdfError("Empty or invalid PDF byte stream provided")

        if not pdf_bytes.startswith(b"%PDF-"):
            raise CorruptedPdfError("Input bytes do not represent a valid PDF (missing %PDF- header)")

        original_size = len(pdf_bytes)

        # If already within threshold and force_deflate is False, pass directly
        if original_size <= self.portal_max_bytes and not force_deflate:
            elapsed_ms = (time.perf_counter() - start_time) * 1000
            return CompressionResult(
                original_size_bytes=original_size,
                compressed_size_bytes=original_size,
                bytes_saved=0,
                savings_percent=0.0,
                tier_applied=CompressionTier.TIER_0_RAW,
                is_under_threshold=True,
                threshold_bytes=self.portal_max_bytes,
                pdf_bytes=pdf_bytes,
                execution_time_ms=elapsed_ms,
                metadata={"reason": "Already within statutory 10.0 MB portal threshold"},
            )

        try:
            # Open PDF with pikepdf from memory stream
            with pikepdf.Pdf.open(io.BytesIO(pdf_bytes)) as pdf:
                # Remove unreferenced objects, orphan fonts, and dangling dictionary keys
                pdf.remove_unreferenced_resources()

                output_buffer = io.BytesIO()
                # Save with maximum lossless stream compression and object streams
                pdf.save(
                    output_buffer,
                    compress_streams=True,
                    recompress_flate=True,
                    object_stream_mode=pikepdf.ObjectStreamMode.generate,
                    normalize_content=False,
                    preserve_pdfa=True,
                    min_version="1.5",
                )
                deflated_bytes = output_buffer.getvalue()

        except pikepdf.PdfError as e:
            logger.error(f"pikepdf stream deflation error: {str(e)}")
            raise CorruptedPdfError(f"Failed to parse or deflate PDF streams: {str(e)}") from e
        except Exception as e:
            logger.error(f"Unexpected error in lossless stream deflation: {str(e)}")
            raise CompressionError(f"Unexpected compression error: {str(e)}") from e

        # Safety check: On tiny dummy PDFs, pikepdf object streams may add overhead.
        # Ensure lossless optimization NEVER increases file size.
        if len(deflated_bytes) < original_size:
            final_bytes = deflated_bytes
            compressed_size = len(deflated_bytes)
            bytes_saved = original_size - compressed_size
            savings_percent = round((bytes_saved / original_size) * 100, 2)
        else:
            final_bytes = pdf_bytes
            compressed_size = original_size
            bytes_saved = 0
            savings_percent = 0.0

        elapsed_ms = (time.perf_counter() - start_time) * 1000
        is_under = compressed_size <= self.portal_max_bytes

        return CompressionResult(
            original_size_bytes=original_size,
            compressed_size_bytes=compressed_size,
            bytes_saved=bytes_saved,
            savings_percent=savings_percent,
            tier_applied=CompressionTier.TIER_1_LOSSLESS,
            is_under_threshold=is_under,
            threshold_bytes=self.portal_max_bytes,
            pdf_bytes=final_bytes,
            execution_time_ms=elapsed_ms,
            metadata={
                "object_stream_mode": "generate",
                "recompress_flate": True,
                "unreferenced_resources_removed": True,
            },
        )

    def optimize_for_portal(
        self,
        pdf_bytes: bytes,
    ) -> CompressionResult:
        """Executes the automated 3-tier CDSCO portal downsampling cascade.

        Cascade Flow:
        1. Gate 0: If <= 10.0 MB -> Return raw binary (Tier 0).
        2. Gate 1: If > 10.0 MB -> Execute Tier 1 (Lossless Stream Deflation).
                   If now <= 10.0 MB -> Return deflated binary.
        3. (Tier 2 & 3 extensions will be invoked if still > 10.0 MB).

        Args:
            pdf_bytes: Assembled dossier PDF binary.

        Returns:
            CompressionResult with resulting binary and optimization metrics.
        """
        if not pdf_bytes or len(pdf_bytes) < 4:
            raise CorruptedPdfError("Empty or invalid PDF byte stream provided")

        original_size = len(pdf_bytes)

        # Gate 0: Within portal limits
        if original_size <= self.portal_max_bytes:
            return CompressionResult(
                original_size_bytes=original_size,
                compressed_size_bytes=original_size,
                bytes_saved=0,
                savings_percent=0.0,
                tier_applied=CompressionTier.TIER_0_RAW,
                is_under_threshold=True,
                threshold_bytes=self.portal_max_bytes,
                pdf_bytes=pdf_bytes,
                execution_time_ms=0.0,
                metadata={"status": "Passed Gate 0 (<= 10MB)"},
            )

        # Gate 1: Tier 1 Lossless Deflation
        logger.info(
            f"Dossier size ({original_size} bytes) exceeds 10MB threshold. "
            "Engaging Tier 1 Lossless Stream Deflation."
        )
        tier1_result = self.deflate_lossless(pdf_bytes, force_deflate=True)

        if tier1_result.is_under_threshold:
            logger.info(
                f"Tier 1 Deflation succeeded in reaching portal limit: "
                f"{tier1_result.compressed_size_bytes} bytes "
                f"({tier1_result.savings_percent}% reduction)."
            )
            return tier1_result

        # If still > 10MB, return Tier 1 result for now (Tier 2 and 3 will cascade in Tasks 2.4.2 & 2.4.3)
        logger.warning(
            f"Dossier remains over 10MB after Tier 1 deflation: "
            f"{tier1_result.compressed_size_bytes} bytes. "
            "Pending Tier 2 raster downsampling."
        )
        return tier1_result


# Singleton instance for application-wide use
pdf_compressor = PdfCompressor()
