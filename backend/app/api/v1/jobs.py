"""Background Jobs & Compiled Dossier Retrieval REST API endpoints.

Provides asynchronous job polling (`GET /api/v1/jobs/{job_id}`), compression telemetry
inspection, submission job history listing, and assembled PDF artifact streaming.
"""

import re
import uuid
from typing import BinaryIO, Generator, List

from fastapi import APIRouter, Depends, HTTPException, Path as UrlPath, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.job import BackgroundJob
from app.models.submission import Submission
from app.schemas.job import (
    BackgroundJobResponse,
    CompressionStatsResponse,
    DossierPartMetadata,
    JobStatus,
)
from app.services.job_runner import job_runner
from app.services.pdf_compressor import CDSCO_PORTAL_MAX_BYTES
from app.services.storage import StorageProvider, get_storage_provider

router = APIRouter(tags=["Background Jobs"])


def _stream_file_chunks(stream: BinaryIO, chunk_size: int = 65536) -> Generator[bytes, None, None]:
    """Yields chunks from a binary storage stream and closes it cleanly."""
    try:
        while True:
            chunk = stream.read(chunk_size)
            if not chunk:
                break
            yield chunk
    finally:
        try:
            stream.close()
        except Exception:
            pass


def _build_job_response(job: BackgroundJob) -> BackgroundJobResponse:
    """Formats a BackgroundJob row into a structured status + compression telemetry payload."""
    meta = dict(job.metadata_payload or {})
    is_completed = job.status == JobStatus.COMPLETED.value

    raw_parts = meta.get("parts") or []
    parts: List[DossierPartMetadata] = []
    for idx, p in enumerate(raw_parts):
        part_dict = dict(p)
        if is_completed:
            part_dict["download_url"] = f"/api/v1/jobs/{job.id}/download?part_index={idx}"
        parts.append(DossierPartMetadata(**part_dict))

    file_size_bytes = int(meta.get("file_size_bytes") or 0)
    threshold_bytes = CDSCO_PORTAL_MAX_BYTES
    threshold_percent = (
        round((file_size_bytes / threshold_bytes) * 100, 2)
        if file_size_bytes > 0
        else 0.0
    )

    stats = CompressionStatsResponse(
        dossier_type=meta.get("dossier_type"),
        dossier_title=meta.get("dossier_title"),
        statutory_schedule=meta.get("statutory_schedule"),
        stage=meta.get("stage"),
        bates_prefix=meta.get("bates_prefix"),
        bates_start=meta.get("bates_start"),
        bates_end=meta.get("bates_end"),
        total_pages=int(meta.get("total_pages") or 0),
        file_size_bytes=file_size_bytes,
        threshold_bytes=threshold_bytes,
        threshold_percent=threshold_percent,
        bytes_saved=int(meta.get("bytes_saved") or 0),
        compression_tier=meta.get("compression_tier"),
        is_under_threshold=bool(meta.get("is_under_threshold", True)),
        is_split=bool(meta.get("is_split", False)),
        sha256_hash=meta.get("sha256_hash"),
        chapters_included=list(meta.get("chapters_included") or []),
        toc_entries=list(meta.get("toc_entries") or []),
        parts=parts,
    )

    download_url = (
        f"/api/v1/jobs/{job.id}/download"
        if is_completed and job.artifact_path
        else None
    )

    return BackgroundJobResponse(
        id=job.id,
        submission_id=job.submission_id,
        job_type=job.job_type,
        status=job.status,
        progress_percent=job.progress_percent,
        artifact_path=job.artifact_path,
        download_url=download_url,
        metadata_payload=meta,
        compression_stats=stats,
        error_message=job.error_message,
        created_at=job.created_at,
        completed_at=job.completed_at,
    )


@router.get(
    "/jobs/{job_id}",
    response_model=BackgroundJobResponse,
    summary="Poll asynchronous job status and compression statistics",
)
async def get_job_status(
    job_id: uuid.UUID = UrlPath(..., description="Unique identifier of the background job"),
    db: AsyncSession = Depends(get_db),
) -> BackgroundJobResponse:
    """Returns real-time status, progress percentage, Bates ranges, and 10MB compression telemetry."""
    job = await job_runner.get_job(db, job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Job '{job_id}' not found.",
        )
    return _build_job_response(job)


@router.get(
    "/jobs/{job_id}/download",
    summary="Download or stream compiled dossier PDF artifact",
)
async def download_job_artifact(
    job_id: uuid.UUID = UrlPath(..., description="Unique identifier of the completed background job"),
    part_index: int = Query(0, ge=0, description="Zero-based index of the dossier part (0 for Core/Master PDF)"),
    inline: bool = Query(False, description="Render inline for in-browser PDF preview instead of attachment download"),
    db: AsyncSession = Depends(get_db),
    storage: StorageProvider = Depends(get_storage_provider),
):
    """Streams an assembled Master Dossier or discrete Tier 3 Annexure PDF from object storage."""
    job = await job_runner.get_job(db, job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Job '{job_id}' not found.",
        )

    if job.status != JobStatus.COMPLETED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Job '{job_id}' has not completed (current status: {job.status}).",
        )

    meta = job.metadata_payload or {}
    parts = meta.get("parts") or []

    if parts:
        if part_index >= len(parts):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Part index {part_index} out of range (total parts: {len(parts)}).",
            )
        target_part = parts[part_index]
        target_path = target_part.get("storage_path")
        raw_filename = target_part.get("filename") or f"dossier_{job_id}.pdf"
    else:
        if part_index != 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Part index {part_index} out of range.",
            )
        target_path = job.artifact_path
        raw_filename = f"Master_{meta.get('dossier_type', 'DOSSIER')}.pdf"

    if not target_path or not storage.exists(target_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Compiled artifact binary for job '{job_id}' was not found in storage.",
        )

    file_size = storage.get_file_size(target_path)
    safe_filename = re.sub(r"[^\w\.\-]", "_", raw_filename)
    disposition = "inline" if inline else "attachment"

    stream = storage.get_file_stream(target_path)
    return StreamingResponse(
        content=_stream_file_chunks(stream),
        status_code=status.HTTP_200_OK,
        headers={
            "Content-Length": str(file_size),
            "Content-Type": "application/pdf",
            "Content-Disposition": f'{disposition}; filename="{safe_filename}"',
        },
        media_type="application/pdf",
    )


@router.get(
    "/submissions/{submission_id}/jobs",
    response_model=List[BackgroundJobResponse],
    summary="List background assembly jobs for a submission",
)
async def list_submission_jobs(
    submission_id: uuid.UUID = UrlPath(..., description="Target submission identifier"),
    db: AsyncSession = Depends(get_db),
) -> List[BackgroundJobResponse]:
    """Returns all background assembly jobs associated with a submission, newest first."""
    submission = await db.get(Submission, submission_id)
    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Submission '{submission_id}' not found.",
        )

    stmt = (
        select(BackgroundJob)
        .where(BackgroundJob.submission_id == submission_id)
        .order_by(desc(BackgroundJob.created_at))
    )
    res = await db.execute(stmt)
    jobs = res.scalars().all()
    return [_build_job_response(j) for j in jobs]
