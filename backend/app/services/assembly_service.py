"""Engine 2: Master Dossier Assembly Service for CDSCO Fourth Schedule Technical Dossiers (DMF & PMF).

Executes the Two-Pass Assembly Pipeline:
1. Pass 1: Pre-scan & deterministic mathematical offset calculation across chapter PDFs.
2. Intermediate Step: Synthesis of the statutory Cover Page and Dynamic Table of Contents.
3. Pass 2: Binary sequential merge via PyMuPDF (fitz).
4. Continuous running Bates margin stamping ({bates_prefix}-{page:04d} | Page {page} of {total}).
5. Hierarchical bookmark outline injection (doc.set_toc).
"""

import io
import logging
import math
from pathlib import Path
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import List, Dict, Optional, Any, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

import pymupdf
from PIL import Image
from jinja2 import Environment, FileSystemLoader, select_autoescape

from app.models.submission import Submission
from app.models.evidence import EvidenceDocument, EvidenceLink
from app.schemas.dossier import DossierType, ChapterSpecification, DossierManifestResponse
from app.services.document_converter import DocumentConverter
from app.services.dossier_manifest import (
    dossier_manifest_service,
    DMF_CHAPTER_SPECS,
    PMF_CHAPTER_SPECS,
)
from app.services.generator_service import (
    GeneratorService,
    generator_service,
    TEMPLATES_DIR,
)
from app.services.storage import StorageProvider, calculate_sha256, get_storage_provider
from app.services.pdf_compressor import (
    pdf_compressor,
    CompressionTier,
    TARGET_CORE_DOSSIER_MAX_BYTES,
    CDSCO_PORTAL_MAX_BYTES,
)

logger = logging.getLogger(__name__)


class AssemblyError(Exception):
    """Base exception for Engine 2 Master Dossier Assembly errors."""

    pass


class NoEvidenceFoundError(AssemblyError):
    """Raised when an assembly is requested but no satisfied evidence files exist for the dossier."""

    pass


class ChapterAssemblyError(AssemblyError):
    """Raised when an individual chapter binary cannot be parsed or merged."""

    pass


@dataclass
class ChapterAssemblyPayload:
    """In-memory payload representing an individual chapter ready for merge."""

    spec: ChapterSpecification
    document_titles: List[str] = field(default_factory=list)
    document_streams: List[bytes] = field(default_factory=list)
    page_count: int = 0
    start_page: int = 0


@dataclass
class DossierPart:
    """Represents an individual physical PDF file of an assembled dossier."""

    part_name: str
    filename: str
    file_size_bytes: int
    sha256_hash: str
    pdf_bytes: bytes = field(repr=False)
    total_pages: int
    bates_start: str
    bates_end: str
    chapters_included: List[str]
    is_core: bool = False
    is_under_threshold: bool = True


@dataclass
class AssemblyResult:
    """Structured result returned by Engine 2 Master Dossier Assembly."""

    dossier_type: DossierType
    dossier_title: str
    statutory_schedule: str
    bates_prefix: str
    total_pages: int
    bates_start: str
    bates_end: str
    file_size_bytes: int
    sha256_hash: str
    pdf_bytes: bytes
    toc_entries: List[Dict[str, Any]]
    chapters_included: List[str]
    engine_used: str = "pymupdf_assembly"
    compression_tier: CompressionTier = CompressionTier.TIER_0_RAW
    is_under_threshold: bool = True
    bytes_saved: int = 0
    is_split: bool = False
    parts: List[DossierPart] = field(default_factory=list)
    generated_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


class AssemblyService:
    """Core Engine 2 service assembling master dossiers per MDR 2017 Fourth Schedule."""

    def __init__(
        self,
        templates_dir=None,
        storage_provider: Optional[StorageProvider] = None,
    ):
        self.templates_dir = templates_dir or TEMPLATES_DIR
        self._storage_provider = storage_provider
        self._jinja_env = Environment(
            loader=FileSystemLoader(str(self.templates_dir)),
            autoescape=select_autoescape(["html", "xml"]),
        )

    @property
    def storage(self) -> StorageProvider:
        """Lazily resolves the configured storage provider."""
        if self._storage_provider is None:
            self._storage_provider = get_storage_provider()
        return self._storage_provider

    def _ensure_pdf_bytes(
        self,
        raw_bytes: bytes,
        filename: str = "",
        mime_type: str = "",
    ) -> Tuple[bytes, int]:
        """Verifies a binary stream is a valid PDF or converts image/DOCX streams in memory."""
        if not raw_bytes:
            raise ChapterAssemblyError("Empty document binary encountered during dossier assembly.")

        # Fast path: verify genuine PDF binary directly
        if raw_bytes.startswith(b"%PDF"):
            try:
                with pymupdf.open(stream=raw_bytes, filetype="pdf") as pdoc:
                    if pdoc.is_pdf and len(pdoc) > 0:
                        return raw_bytes, len(pdoc)
            except Exception:
                pass

        # Fallback path: convert DOCX, images (even if mislabeled as .pdf), or MuPDF-readable streams
        ext = Path(filename).suffix.lower()
        converted_bytes: Optional[bytes] = None

        if (
            ext == ".docx"
            or "wordprocessingml" in (mime_type or "").lower()
            or raw_bytes.startswith(b"PK\x03\x04")
        ):
            conv = DocumentConverter.convert_to_pdf(io.BytesIO(raw_bytes), "document.docx")
            converted_bytes = conv.pdf_stream.read()
        elif ext and ext != ".pdf" and DocumentConverter.is_supported(filename):
            conv = DocumentConverter.convert_to_pdf(io.BytesIO(raw_bytes), filename)
            converted_bytes = conv.pdf_stream.read()
        else:
            # Inspect actual binary signature for misnamed raster images
            try:
                with Image.open(io.BytesIO(raw_bytes)) as img:
                    img_fmt = (img.format or "PNG").lower()
                conv = DocumentConverter.convert_to_pdf(io.BytesIO(raw_bytes), f"image.{img_fmt}")
                converted_bytes = conv.pdf_stream.read()
            except Exception:
                with pymupdf.open(stream=raw_bytes) as src_doc:
                    converted_bytes = src_doc.pdf_bytes() if src_doc.is_pdf else src_doc.convert_to_pdf()

        if not converted_bytes:
            raise ChapterAssemblyError(f"Failed to convert '{filename or 'document'}' into PDF.")

        with pymupdf.open(stream=converted_bytes, filetype="pdf") as pdoc:
            if not pdoc.is_pdf or len(pdoc) == 0:
                raise ChapterAssemblyError(f"Converted stream for '{filename or 'document'}' is not a valid PDF.")
            return converted_bytes, len(pdoc)

    def _normalize_chapter_payloads(
        self,
        chapter_payloads: List[ChapterAssemblyPayload],
    ) -> List[ChapterAssemblyPayload]:
        """Normalizes chapter streams so non-PDF bytes are converted before Pass 1 offset math."""
        active_chapters: List[ChapterAssemblyPayload] = []
        for ch in chapter_payloads:
            if ch.page_count <= 0 and not ch.document_streams:
                continue

            normalized_streams: List[bytes] = []
            computed_pages = 0
            needs_recount = False

            for idx, doc_bytes in enumerate(ch.document_streams):
                title = ch.document_titles[idx] if idx < len(ch.document_titles) else f"{ch.spec.code}_{idx + 1}"
                if doc_bytes.startswith(b"%PDF"):
                    normalized_streams.append(doc_bytes)
                else:
                    try:
                        pdf_bytes, pages = self._ensure_pdf_bytes(doc_bytes, title)
                        normalized_streams.append(pdf_bytes)
                        computed_pages += pages
                        needs_recount = True
                    except Exception as exc:
                        raise ChapterAssemblyError(
                            f"Failed normalizing binary for chapter {ch.spec.code} ({ch.spec.title}): {exc}"
                        ) from exc

            if (needs_recount or ch.page_count <= 0) and normalized_streams:
                # Count PDF streams accurately when any stream in this chapter was converted
                total_pages = 0
                for stream_bytes in normalized_streams:
                    with pymupdf.open(stream=stream_bytes, filetype="pdf") as pdoc:
                        total_pages += len(pdoc)
                ch.page_count = total_pages
            ch.document_streams = normalized_streams

            if ch.page_count > 0:
                active_chapters.append(ch)
        return active_chapters

    def calculate_offsets(
        self,
        chapters: List[ChapterAssemblyPayload],
        estimated_front_pages: int = 2,
    ) -> Tuple[List[Dict[str, Any]], int, int]:
        """Pass 1: Computes deterministic starting page numbers and Bates numbers for every chapter.

        Returns:
            (toc_entries, front_matter_pages, total_pages)
        """
        # Minimum front matter: Page 1 is Cover Page, Pages 2.. are Table of Contents
        num_chapters = len(chapters)
        # Approximate 22 chapter entries per TOC page
        toc_page_count = max(1, math.ceil(num_chapters / 22))
        front_pages = max(estimated_front_pages, 1 + toc_page_count)

        current_page = front_pages + 1
        toc_entries: List[Dict[str, Any]] = []

        for ch in chapters:
            ch.start_page = current_page
            entry = {
                "code": ch.spec.code,
                "chapter_number": ch.spec.chapter_number,
                "title": ch.spec.title,
                "statutory_citation": ch.spec.statutory_citation,
                "level": ch.spec.level,
                "parent_code": ch.spec.parent_code,
                "start_page": current_page,
                "page_count": ch.page_count,
                "document_titles": ch.document_titles,
            }
            toc_entries.append(entry)
            current_page += ch.page_count

        total_pages = current_page - 1
        return toc_entries, front_pages, total_pages

    def render_cover_and_toc(
        self,
        dossier_type: DossierType,
        context: Dict[str, Any],
        toc_entries: List[Dict[str, Any]],
        total_pages: int,
        bates_prefix: str,
    ) -> Tuple[bytes, int]:
        """Synthesizes the statutory Cover Page and Table of Contents using Jinja2 and PDF compilation.

        Returns:
            (pdf_bytes, actual_page_count)
        """
        template = self._jinja_env.get_template("dossier_cover_toc.html")

        dossier_title = (
            "Device Master File (DMF)"
            if dossier_type == DossierType.DMF
            else "Plant Master File (PMF)"
        )
        statutory_schedule = (
            "MDR 2017 Fourth Schedule Part III"
            if dossier_type == DossierType.DMF
            else "MDR 2017 Fourth Schedule Part II"
        )

        render_context = dict(context)
        # Ensure safe defaults for nested dictionaries
        render_context.setdefault("device", {})
        render_context.setdefault("applicant", {})
        render_context.setdefault("manufacturer", {})
        render_context.setdefault("site", {})
        render_context.setdefault("submission", {})

        render_context.update({
            "dossier_title": dossier_title,
            "statutory_schedule": statutory_schedule,
            "bates_prefix": bates_prefix,
            "total_pages": total_pages,
            "toc_entries": toc_entries,
            "assembly_date": datetime.now(timezone.utc).strftime("%d-%B-%Y"),
        })

        html_content = template.render(context=render_context)
        pdf_bytes, _ = generator_service.compile_pdf(html_content)

        # Inspect actual rendered page count with PyMuPDF
        with pymupdf.open(stream=pdf_bytes, filetype="pdf") as doc:
            actual_page_count = len(doc)

        return pdf_bytes, actual_page_count

    def stamp_bates_and_headers(
        self,
        doc: pymupdf.Document,
        bates_prefix: str,
        tracking_code: str,
    ) -> None:
        """Applies running top statutory headers and continuous bottom Bates margins on every page."""
        total_pages = len(doc)

        for i in range(total_pages):
            page_num = i + 1
            page = doc[i]
            rect = page.rect

            # 1. Top Running Header
            header_text = f"CDSCO Statutory Technical Dossier - MDR 2017 Fourth Schedule | {tracking_code}"
            page.insert_text(
                pymupdf.Point(40, 24),
                header_text,
                fontsize=7.5,
                fontname="helv",
                color=(0.4, 0.45, 0.5),
            )

            # 2. Bottom Running Bates Footer (Right Aligned)
            bates_text = f"{bates_prefix}-{page_num:04d} | Page {page_num} of {total_pages}"
            text_len = pymupdf.get_text_length(bates_text, fontname="helv", fontsize=8.5)
            x_pos = max(40, rect.width - 40 - text_len)
            y_pos = rect.height - 20

            page.insert_text(
                pymupdf.Point(x_pos, y_pos),
                bates_text,
                fontsize=8.5,
                fontname="helv",
                color=(0.15, 0.2, 0.25),
            )

    def inject_bookmarks(
        self,
        doc: pymupdf.Document,
        dossier_title: str,
        toc_entries: List[Dict[str, Any]],
    ) -> None:
        """Injects a hierarchical PDF bookmark outline tree for navigation in Adobe Acrobat or web viewers."""
        bookmarks = [
            [1, f"{dossier_title} - Cover Page", 1],
            [1, "Table of Contents & Pagination Index", 2],
        ]

        for entry in toc_entries:
            level = entry.get("level", 1)
            title = f"Chapter {entry['chapter_number']}: {entry['title']}"
            start_page = entry.get("start_page", 1)
            bookmarks.append([level, title, start_page])

        doc.set_toc(bookmarks)

    def assemble_from_payloads(
        self,
        dossier_type: DossierType,
        context: Dict[str, Any],
        chapter_payloads: List[ChapterAssemblyPayload],
        bates_prefix: Optional[str] = None,
        include_cover_toc: bool = True,
        optimize_portal_threshold: bool = True,
        force_split: bool = False,
    ) -> AssemblyResult:
        """Pass 2: Assembles a master dossier from pre-loaded chapter payload streams."""
        prefix = bates_prefix or (
            "DMF" if dossier_type == DossierType.DMF else "PMF"
        )
        dossier_title = (
            "Device Master File (DMF)"
            if dossier_type == DossierType.DMF
            else "Plant Master File (PMF)"
        )
        statutory_schedule = (
            "MDR 2017 Fourth Schedule Part III"
            if dossier_type == DossierType.DMF
            else "MDR 2017 Fourth Schedule Part II"
        )
        tracking_code = str(context.get("submission", {}).get("tracking_code") or context.get("tracking_code") or "CDSCO-FILING")

        active_chapters = self._normalize_chapter_payloads(chapter_payloads)
        if not active_chapters:
            raise NoEvidenceFoundError(f"No satisfied chapters with valid PDF pages provided for {dossier_title}")

        # --- PASS 1: Offsets Calculation ---
        estimated_front = 2 if include_cover_toc else 0
        toc_entries, front_pages, total_pages = self.calculate_offsets(
            active_chapters,
            estimated_front_pages=estimated_front,
        )

        cover_toc_bytes: Optional[bytes] = None
        if include_cover_toc:
            # Render Cover & TOC
            cover_toc_bytes, actual_front = self.render_cover_and_toc(
                dossier_type=dossier_type,
                context=context,
                toc_entries=toc_entries,
                total_pages=total_pages,
                bates_prefix=prefix,
            )

            # Re-calibrate if actual front page count differed from estimate
            if actual_front != front_pages:
                toc_entries, front_pages, total_pages = self.calculate_offsets(
                    active_chapters,
                    estimated_front_pages=actual_front,
                )
                cover_toc_bytes, _ = self.render_cover_and_toc(
                    dossier_type=dossier_type,
                    context=context,
                    toc_entries=toc_entries,
                    total_pages=total_pages,
                    bates_prefix=prefix,
                )

        # --- PASS 2: Binary Merge via PyMuPDF ---
        master_doc = pymupdf.open()

        # 1. Insert Cover & TOC
        if cover_toc_bytes:
            with pymupdf.open(stream=cover_toc_bytes, filetype="pdf") as front_doc:
                master_doc.insert_pdf(front_doc)

        # 2. Insert Chapter Binaries in Strict Statutory Sequence
        for ch in active_chapters:
            for doc_bytes in ch.document_streams:
                try:
                    with pymupdf.open(stream=doc_bytes, filetype="pdf") as part_doc:
                        master_doc.insert_pdf(part_doc)
                except Exception as e:
                    raise ChapterAssemblyError(
                        f"Failed merging binary for chapter {ch.spec.code} ({ch.spec.title}): {str(e)}"
                    ) from e

        # 3. Apply Continuous Running Bates Stamping
        self.stamp_bates_and_headers(
            master_doc,
            bates_prefix=prefix,
            tracking_code=tracking_code,
        )

        # 4. Inject Hierarchical Outline Bookmarks
        if include_cover_toc:
            self.inject_bookmarks(
                master_doc,
                dossier_title=dossier_title,
                toc_entries=toc_entries,
            )

        # 5. Serialize Master PDF
        pdf_bytes = master_doc.tobytes(deflate=True, clean=True)
        final_total_pages = len(master_doc)
        master_doc.close()

        # 6. Apply Strict 10MB Portal Threshold Optimization (Task 2.4)
        compression_tier = CompressionTier.TIER_0_RAW
        bytes_saved = 0
        is_under_threshold = True

        if optimize_portal_threshold:
            comp_result = pdf_compressor.optimize_for_portal(pdf_bytes)
            pdf_bytes = comp_result.pdf_bytes
            compression_tier = comp_result.tier_applied
            bytes_saved = comp_result.bytes_saved
            is_under_threshold = comp_result.is_under_threshold

            # Gate 3 (Tier 3): If still exceeding 10.0 MB after Tier 2, or if force_split requested
            if not is_under_threshold or force_split:
                return self.assemble_split_dossier(
                    dossier_type=dossier_type,
                    context=context,
                    chapter_payloads=chapter_payloads,
                    bates_prefix=bates_prefix,
                )
        elif force_split:
            return self.assemble_split_dossier(
                dossier_type=dossier_type,
                context=context,
                chapter_payloads=chapter_payloads,
                bates_prefix=bates_prefix,
            )

        sha256_hash = calculate_sha256(pdf_bytes)
        bates_start = f"{prefix}-0001"
        bates_end = f"{prefix}-{final_total_pages:04d}"
        chapters_included = [ch.spec.code for ch in active_chapters]

        single_part = DossierPart(
            part_name=dossier_title,
            filename=f"Master_{dossier_type.value}.pdf",
            file_size_bytes=len(pdf_bytes),
            sha256_hash=sha256_hash,
            pdf_bytes=pdf_bytes,
            total_pages=final_total_pages,
            bates_start=bates_start,
            bates_end=bates_end,
            chapters_included=chapters_included,
            is_core=True,
            is_under_threshold=is_under_threshold,
        )

        return AssemblyResult(
            dossier_type=dossier_type,
            dossier_title=dossier_title,
            statutory_schedule=statutory_schedule,
            bates_prefix=prefix,
            total_pages=final_total_pages,
            bates_start=bates_start,
            bates_end=bates_end,
            file_size_bytes=len(pdf_bytes),
            sha256_hash=sha256_hash,
            pdf_bytes=pdf_bytes,
            toc_entries=toc_entries,
            chapters_included=chapters_included,
            compression_tier=compression_tier,
            is_under_threshold=is_under_threshold,
            bytes_saved=bytes_saved,
            is_split=False,
            parts=[single_part],
        )

    def assemble_split_dossier(
        self,
        dossier_type: DossierType,
        context: Dict[str, Any],
        chapter_payloads: List[ChapterAssemblyPayload],
        bates_prefix: Optional[str] = None,
        core_max_bytes: int = TARGET_CORE_DOSSIER_MAX_BYTES,
        annexure_max_bytes: int = CDSCO_PORTAL_MAX_BYTES,
    ) -> AssemblyResult:
        """Tier 3: Assembles a multi-part split dossier for files exceeding portal limits.

        Partitions chapters into:
        1. Core Technical Dossier (root narratives, specifications, executive summaries <= 5MB)
        2. Discrete Standalone Annexures (heavy lab test reports, validation assays <= 10MB each)

        Maintains continuous, sequential Bates numbering and running page numbers across
        the entire submission filing. Synthesizes a unified Table of Contents in the Core
        Dossier with cross-referenced filing part badges.
        """
        prefix = bates_prefix or (
            "DMF" if dossier_type == DossierType.DMF else "PMF"
        )
        dossier_title = (
            "Device Master File (DMF)"
            if dossier_type == DossierType.DMF
            else "Plant Master File (PMF)"
        )
        statutory_schedule = (
            "MDR 2017 Fourth Schedule Part III"
            if dossier_type == DossierType.DMF
            else "MDR 2017 Fourth Schedule Part II"
        )
        tracking_code = str(context.get("submission", {}).get("tracking_code") or context.get("tracking_code") or "CDSCO-FILING")

        active_chapters = self._normalize_chapter_payloads(chapter_payloads)
        if not active_chapters:
            raise NoEvidenceFoundError(f"No satisfied chapters with valid PDF pages provided for {dossier_title}")

        # 1. Partition chapters into Core vs Discrete Annexures
        core_payloads: List[ChapterAssemblyPayload] = []
        annexure_payloads: List[ChapterAssemblyPayload] = []

        for ch in active_chapters:
            total_bytes = sum(len(b) for b in ch.document_streams)
            # Level 2 sub-clauses (test reports) or chapters with payload > 2MB become standalone annexures
            if ch.spec.level > 1 or total_bytes > 2 * 1024 * 1024:
                annexure_payloads.append(ch)
            else:
                core_payloads.append(ch)

        # Ensure we have at least one annexure if split was engaged
        if not annexure_payloads and len(active_chapters) > 1:
            sorted_candidates = sorted(
                [c for c in active_chapters if c.spec.chapter_number != "1.0"],
                key=lambda c: sum(len(b) for b in c.document_streams),
                reverse=True,
            )
            if sorted_candidates:
                annexure_payloads.append(sorted_candidates[0])
                core_payloads = [c for c in active_chapters if c not in annexure_payloads]

        # Ensure core retains at least one chapter
        if not core_payloads and annexure_payloads:
            core_payloads.append(annexure_payloads.pop(0))

        # 2. Continuous Two-Pass Offset Math across all parts
        # Pass 1: Estimate 2 front-matter pages in Core (Cover + TOC)
        front_pages = 2
        running_page = 1 + front_pages
        toc_entries: List[Dict[str, Any]] = []

        for ch in core_payloads:
            ch.start_page = running_page
            toc_entries.append({
                "code": ch.spec.code,
                "chapter_number": ch.spec.chapter_number,
                "title": ch.spec.title,
                "statutory_citation": ch.spec.statutory_citation,
                "level": ch.spec.level,
                "parent_code": ch.spec.parent_code,
                "start_page": ch.start_page,
                "page_count": ch.page_count,
                "part_name": "Core Technical Dossier",
                "is_annexure": False,
                "document_titles": ch.document_titles,
            })
            running_page += ch.page_count

        for ch in annexure_payloads:
            ch.start_page = running_page
            part_name = f"Annexure {ch.spec.chapter_number}"
            toc_entries.append({
                "code": ch.spec.code,
                "chapter_number": ch.spec.chapter_number,
                "title": ch.spec.title,
                "statutory_citation": ch.spec.statutory_citation,
                "level": ch.spec.level,
                "parent_code": ch.spec.parent_code,
                "start_page": ch.start_page,
                "page_count": ch.page_count,
                "part_name": part_name,
                "is_annexure": True,
                "document_titles": ch.document_titles,
            })
            running_page += ch.page_count

        global_total_pages = running_page - 1

        # 3. Render Cover & TOC
        split_context = dict(context)
        split_context.update({
            "is_split": True,
            "parts_count": 1 + len(annexure_payloads),
            "annexures_count": len(annexure_payloads),
        })

        cover_toc_bytes, actual_front = self.render_cover_and_toc(
            dossier_type=dossier_type,
            context=split_context,
            toc_entries=toc_entries,
            total_pages=global_total_pages,
            bates_prefix=prefix,
        )

        if actual_front != front_pages:
            diff = actual_front - front_pages
            for entry in toc_entries:
                entry["start_page"] += diff
            for ch in core_payloads:
                ch.start_page += diff
            for ch in annexure_payloads:
                ch.start_page += diff
            global_total_pages += diff
            front_pages = actual_front

            cover_toc_bytes, _ = self.render_cover_and_toc(
                dossier_type=dossier_type,
                context=split_context,
                toc_entries=toc_entries,
                total_pages=global_total_pages,
                bates_prefix=prefix,
            )

        # 4. Compile & Stamp Core Part
        core_doc = pymupdf.open()
        with pymupdf.open(stream=cover_toc_bytes, filetype="pdf") as fdoc:
            core_doc.insert_pdf(fdoc)

        for ch in core_payloads:
            for dbytes in ch.document_streams:
                with pymupdf.open(stream=dbytes, filetype="pdf") as pdoc:
                    core_doc.insert_pdf(pdoc)

        core_pages_count = len(core_doc)
        for i in range(core_pages_count):
            global_page = i + 1
            page = core_doc[i]
            rect = page.rect

            # Top Header
            header_text = f"CDSCO Statutory Technical Dossier - MDR 2017 Fourth Schedule | {tracking_code} | Core Dossier"
            page.insert_text(
                pymupdf.Point(40, 24),
                header_text,
                fontsize=7.5,
                fontname="helv",
                color=(0.4, 0.45, 0.5),
            )

            # Bottom Bates Footer
            bates_text = f"{prefix}-{global_page:04d} | Page {global_page} of {global_total_pages} (Core Dossier)"
            text_len = pymupdf.get_text_length(bates_text, fontname="helv", fontsize=8.5)
            x_pos = max(40, rect.width - 40 - text_len)
            y_pos = rect.height - 20
            page.insert_text(
                pymupdf.Point(x_pos, y_pos),
                bates_text,
                fontsize=8.5,
                fontname="helv",
                color=(0.15, 0.2, 0.25),
            )

        # Inject bookmarks for Core
        core_bookmarks = [
            [1, f"{dossier_title} - Cover Page", 1],
            [1, "Table of Contents & Multi-Part Index", 2],
        ]
        for entry in toc_entries:
            if not entry.get("is_annexure"):
                core_bookmarks.append([entry["level"], f"Chapter {entry['chapter_number']}: {entry['title']}", entry["start_page"]])
            else:
                core_bookmarks.append([entry["level"], f"Annexure {entry['chapter_number']}: {entry['title']} (See Separate File)", entry["start_page"]])

        core_doc.set_toc(core_bookmarks)
        raw_core_bytes = core_doc.tobytes(deflate=True, clean=True)
        core_doc.close()

        opt_core_res = pdf_compressor.optimize_for_portal(raw_core_bytes)
        final_core_bytes = opt_core_res.pdf_bytes
        core_sha256 = calculate_sha256(final_core_bytes)

        core_part = DossierPart(
            part_name="Core Technical Dossier",
            filename=f"Master_{dossier_type.value}_Core.pdf",
            file_size_bytes=len(final_core_bytes),
            sha256_hash=core_sha256,
            pdf_bytes=final_core_bytes,
            total_pages=core_pages_count,
            bates_start=f"{prefix}-0001",
            bates_end=f"{prefix}-{core_pages_count:04d}",
            chapters_included=[c.spec.code for c in core_payloads],
            is_core=True,
            is_under_threshold=len(final_core_bytes) <= core_max_bytes,
        )

        parts: List[DossierPart] = [core_part]

        # 5. Compile & Stamp Each Discrete Annexure Part
        for ch in annexure_payloads:
            annex_doc = pymupdf.open()
            for dbytes in ch.document_streams:
                with pymupdf.open(stream=dbytes, filetype="pdf") as pdoc:
                    annex_doc.insert_pdf(pdoc)

            annex_pages_count = len(annex_doc)
            start_p = ch.start_page
            for j in range(annex_pages_count):
                global_p = start_p + j
                page = annex_doc[j]
                rect = page.rect

                header_text = (
                    f"CDSCO Statutory Technical Dossier - MDR 2017 Fourth Schedule | "
                    f"{tracking_code} | Annexure {ch.spec.chapter_number}"
                )
                page.insert_text(
                    pymupdf.Point(40, 24),
                    header_text,
                    fontsize=7.5,
                    fontname="helv",
                    color=(0.4, 0.45, 0.5),
                )

                bates_text = (
                    f"{prefix}-{global_p:04d} | Page {global_p} of {global_total_pages} "
                    f"(Annexure {ch.spec.chapter_number})"
                )
                text_len = pymupdf.get_text_length(bates_text, fontname="helv", fontsize=8.5)
                x_pos = max(40, rect.width - 40 - text_len)
                y_pos = rect.height - 20
                page.insert_text(
                    pymupdf.Point(x_pos, y_pos),
                    bates_text,
                    fontsize=8.5,
                    fontname="helv",
                    color=(0.15, 0.2, 0.25),
                )

            annex_doc.set_toc([
                [1, f"Annexure {ch.spec.chapter_number}: {ch.spec.title}", 1]
            ])
            raw_annex_bytes = annex_doc.tobytes(deflate=True, clean=True)
            annex_doc.close()

            opt_annex_res = pdf_compressor.optimize_for_portal(raw_annex_bytes)
            final_annex_bytes = opt_annex_res.pdf_bytes
            annex_sha256 = calculate_sha256(final_annex_bytes)

            clean_ch_num = ch.spec.chapter_number.replace(".", "_")
            clean_title = "".join(c if c.isalnum() else "_" for c in ch.spec.title).strip("_")
            filename = f"Annexure_{clean_ch_num}_{clean_title[:30]}.pdf"

            annex_part = DossierPart(
                part_name=f"Annexure {ch.spec.chapter_number} - {ch.spec.title}",
                filename=filename,
                file_size_bytes=len(final_annex_bytes),
                sha256_hash=annex_sha256,
                pdf_bytes=final_annex_bytes,
                total_pages=annex_pages_count,
                bates_start=f"{prefix}-{start_p:04d}",
                bates_end=f"{prefix}-{start_p + annex_pages_count - 1:04d}",
                chapters_included=[ch.spec.code],
                is_core=False,
                is_under_threshold=len(final_annex_bytes) <= annexure_max_bytes,
            )
            parts.append(annex_part)

        # 6. Return Multi-Part AssemblyResult
        return AssemblyResult(
            dossier_type=dossier_type,
            dossier_title=dossier_title,
            statutory_schedule=statutory_schedule,
            bates_prefix=prefix,
            total_pages=global_total_pages,
            bates_start=f"{prefix}-0001",
            bates_end=f"{prefix}-{global_total_pages:04d}",
            file_size_bytes=core_part.file_size_bytes,
            sha256_hash=core_part.sha256_hash,
            pdf_bytes=core_part.pdf_bytes,
            toc_entries=toc_entries,
            chapters_included=[c.spec.code for c in active_chapters],
            compression_tier=CompressionTier.TIER_3_STATUTORY_SPLIT,
            is_under_threshold=all(p.is_under_threshold for p in parts),
            bytes_saved=sum(p.file_size_bytes for p in parts),
            is_split=True,
            parts=parts,
        )

    async def assemble_submission_dossier(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        dossier_type: DossierType,
        bates_prefix: Optional[str] = None,
        include_cover_toc: bool = True,
        optimize_portal_threshold: bool = True,
        force_split: bool = False,
    ) -> AssemblyResult:
        """Assembles a complete Fourth Schedule technical dossier directly from an active database submission."""
        # 1. Fetch Submission with Profiles, Entities, and Evidence Links
        query = (
            select(Submission)
            .where(Submission.id == submission_id)
            .options(
                selectinload(Submission.applicant_profile),
                selectinload(Submission.manufacturer_profile),
                selectinload(Submission.site_profile),
                selectinload(Submission.application_definition),
                selectinload(Submission.entities),
                selectinload(Submission.evidence_documents),
                selectinload(Submission.evidence_links).selectinload(EvidenceLink.document),
            )
        )
        res = await db.execute(query)
        submission = res.scalar_one_or_none()
        if not submission:
            raise AssemblyError(f"Submission '{submission_id}' not found")

        # 2. Build Context for Cover Page from GeneratorService
        base_ctx = generator_service.resolve_submission_context(submission)
        app_def = submission.application_definition
        app_ctx = base_ctx.get("applicant", {})
        mfg_ctx = base_ctx.get("manufacturer", {})
        dev_ctx = base_ctx.get("device", {})
        sub_ctx = base_ctx.get("submission", {})

        context: Dict[str, Any] = {
            "submission": {
                "tracking_code": sub_ctx.get("tracking_code", submission.tracking_code),
                "risk_class": dev_ctx.get("risk_class", submission.risk_class),
            },
            "pathway_code": sub_ctx.get("application_code", getattr(app_def, "code", "MD-14") if app_def else "MD-14"),
            "pathway_title": getattr(app_def, "title", "Statutory Application") if app_def else "Statutory Application",
            "device": dev_ctx,
            "applicant": {
                "name": app_ctx.get("legal_name", "Authorized Applicant"),
                "address": app_ctx.get("registered_address", ""),
            },
            "manufacturer": {
                "name": mfg_ctx.get("legal_name", "Legal Manufacturer"),
                "address": mfg_ctx.get("site_address", ""),
                "country": mfg_ctx.get("country", ""),
            },
            "site": {
                "name": mfg_ctx.get("site_name") or mfg_ctx.get("legal_name", "Manufacturing Site"),
                "address": mfg_ctx.get("site_address", ""),
            },
            "signatory_name": app_ctx.get("signatory_name", "Authorized Signatory"),
            "signatory_designation": app_ctx.get("signatory_designation", "Director / Regulatory Affairs"),
        }

        # 3. Resolve Applicable Chapters
        manifest = dossier_manifest_service.resolve_manifest(
            dossier_type=dossier_type,
            submission_context=submission.regulatory_context,
        )
        applicable_specs = [
            dossier_manifest_service.get_chapter_by_code(item.code)
            for item in manifest.chapters
            if item.is_applicable
        ]

        # 4. Map Evidence Documents to Chapter Codes
        chapter_docs_map: Dict[str, List[EvidenceDocument]] = {}
        for link in submission.evidence_links:
            doc = link.document
            if not doc:
                continue

            # Direct mapping via link.dossier_chapter
            target_chapter = link.dossier_chapter
            if not target_chapter:
                # Fallback: check submission entity slot blueprint
                entity = next((e for e in submission.entities if e.id == link.submission_entity_id), None)
                if entity:
                    target_chapter = getattr(entity, "chapter", None)

            if target_chapter == "PMF_ALL" and dossier_type == DossierType.PMF:
                target_chapter = "PMF_1_0"

            if target_chapter:
                chapter_docs_map.setdefault(target_chapter, []).append(doc)

        # 5. Load Chapter Streams
        chapter_payloads: List[ChapterAssemblyPayload] = []

        for spec in applicable_specs:
            if not spec:
                continue

            docs = chapter_docs_map.get(spec.code, [])
            streams: List[bytes] = []
            titles: List[str] = []
            page_count = 0

            for doc in docs:
                try:
                    stream = self.storage.get_file_stream(doc.storage_path)
                    raw_bytes = stream.read()
                    pdf_bytes, doc_pages = self._ensure_pdf_bytes(
                        raw_bytes,
                        filename=doc.original_filename or "",
                        mime_type=doc.mime_type or "",
                    )
                    streams.append(pdf_bytes)
                    titles.append(doc.document_title or doc.original_filename)
                    page_count += doc_pages
                except Exception as exc:
                    logger.warning(
                        "Skipping unreadable or unconvertible evidence document %s (%s) in chapter %s: %s",
                        doc.id,
                        doc.original_filename,
                        spec.code,
                        exc,
                    )

            if streams:
                payload = ChapterAssemblyPayload(
                    spec=spec,
                    document_titles=titles,
                    document_streams=streams,
                    page_count=page_count,
                )
                chapter_payloads.append(payload)

        # 6. Execute Assembly
        return self.assemble_from_payloads(
            dossier_type=dossier_type,
            context=context,
            chapter_payloads=chapter_payloads,
            bates_prefix=bates_prefix,
            include_cover_toc=include_cover_toc,
            optimize_portal_threshold=optimize_portal_threshold,
            force_split=force_split,
        )


# Global singleton instance
assembly_service = AssemblyService()
