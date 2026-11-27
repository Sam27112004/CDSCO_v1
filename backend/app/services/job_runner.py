"""Asynchronous Background Job Runner for Non-Blocking Master Dossier Assembly.

Provides FastAPI BackgroundTasks integration backed by PostgreSQL `background_jobs`
persistence and pluggable `StorageProvider` artifact saving.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import AsyncSessionLocal
from app.models.job import BackgroundJob
from app.schemas.dossier import DossierType
from app.schemas.job import JobStatus, JobType
from app.services.assembly_service import (
    AssemblyError,
    AssemblyResult,
    AssemblyService,
    assembly_service,
)
from app.services.storage import StorageProvider, get_storage_provider

logger = logging.getLogger(__name__)


class DossierJobRunner:
    """Manages creation, execution, progress updates, and artifact storage for assembly jobs."""

    def __init__(
        self,
        session_factory: Optional[Callable[[], Any]] = None,
        storage_provider: Optional[StorageProvider] = None,
        assembly_svc: Optional[AssemblyService] = None,
    ) -> None:
        self._session_factory = session_factory or AsyncSessionLocal
        self._storage_provider = storage_provider
        self._assembly_svc = assembly_svc

    def _get_storage(self, override: Optional[StorageProvider] = None) -> StorageProvider:
        if override is not None:
            return override
        if self._storage_provider is not None:
            return self._storage_provider
        return get_storage_provider()

    def _get_assembly_service(
        self,
        storage: StorageProvider,
        override: Optional[AssemblyService] = None,
    ) -> AssemblyService:
        if override is not None:
            return override
        if self._assembly_svc is not None:
            return self._assembly_svc
        # Bind assembly service to the same storage provider so reads & writes match
        if storage is assembly_service._storage_provider:
            return assembly_service
        return AssemblyService(storage_provider=storage)

    async def create_assembly_job(
        self,
        db: AsyncSession,
        submission_id: uuid.UUID,
        dossier_type: DossierType,
        bates_prefix: Optional[str] = None,
        include_cover_toc: bool = True,
        optimize_portal_threshold: bool = True,
        force_split: bool = False,
    ) -> BackgroundJob:
        """Creates and persists a new PENDING dossier assembly job record."""
        prefix = bates_prefix or (
            "DMF" if dossier_type == DossierType.DMF else "PMF"
        )
        initial_metadata: Dict[str, Any] = {
            "dossier_type": dossier_type.value,
            "bates_prefix": prefix,
            "include_cover_toc": include_cover_toc,
            "optimize_portal_threshold": optimize_portal_threshold,
            "force_split": force_split,
            "stage": "QUEUED",
        }

        job = BackgroundJob(
            id=uuid.uuid4(),
            submission_id=submission_id,
            job_type=JobType.DOSSIER_ASSEMBLY.value,
            status=JobStatus.PENDING.value,
            progress_percent=0,
            metadata_payload=initial_metadata,
        )
        db.add(job)
        await db.commit()
        await db.refresh(job)
        return job

    async def get_job(
        self,
        db: AsyncSession,
        job_id: uuid.UUID,
    ) -> Optional[BackgroundJob]:
        """Fetches a background job by its UUID."""
        result = await db.execute(
            select(BackgroundJob).where(BackgroundJob.id == job_id)
        )
        return result.scalar_one_or_none()

    def _persist_assembled_parts(
        self,
        storage: StorageProvider,
        submission_id: uuid.UUID,
        job_id: uuid.UUID,
        result: AssemblyResult,
    ) -> tuple[Optional[str], List[Dict[str, Any]]]:
        """Writes all assembled PDF parts to storage and returns (primary_path, parts_metadata)."""
        parts_metadata: List[Dict[str, Any]] = []
        primary_artifact_path: Optional[str] = None

        for part in result.parts:
            rel_path = f"submissions/{submission_id}/assembled/{job_id}/{part.filename}"
            saved_path = storage.save_file(part.pdf_bytes, rel_path)
            if part.is_core or primary_artifact_path is None:
                primary_artifact_path = saved_path

            parts_metadata.append(
                {
                    "part_name": part.part_name,
                    "filename": part.filename,
                    "storage_path": saved_path,
                    "file_size_bytes": part.file_size_bytes,
                    "sha256_hash": part.sha256_hash,
                    "total_pages": part.total_pages,
                    "bates_start": part.bates_start,
                    "bates_end": part.bates_end,
                    "chapters_included": part.chapters_included,
                    "is_core": part.is_core,
                    "is_under_threshold": part.is_under_threshold,
                }
            )

        return primary_artifact_path, parts_metadata

    async def execute_assembly_job(
        self,
        job_id: uuid.UUID,
        session_factory: Optional[Callable[[], Any]] = None,
        storage_provider: Optional[StorageProvider] = None,
        assembly_svc: Optional[AssemblyService] = None,
    ) -> Optional[BackgroundJob]:
        """Executes a queued dossier assembly job inside an isolated async DB session.

        Designed for non-blocking invocation via FastAPI `BackgroundTasks`.
        Safely captures all errors and updates job status to FAILED without crashing
        the worker process.
        """
        factory = session_factory or self._session_factory
        storage = self._get_storage(storage_provider)
        svc = self._get_assembly_service(storage, assembly_svc)

        async with factory() as db:
            job = await self.get_job(db, job_id)
            if job is None:
                logger.warning(f"BackgroundJob '{job_id}' not found; skipping execution.")
                return None

            meta = dict(job.metadata_payload or {})
            dossier_type_str = meta.get("dossier_type", DossierType.DMF.value)
            bates_prefix = meta.get("bates_prefix")
            include_cover_toc = bool(meta.get("include_cover_toc", True))
            optimize_portal_threshold = bool(meta.get("optimize_portal_threshold", True))
            force_split = bool(meta.get("force_split", False))

            try:
                # 1. Transition to RUNNING
                job.status = JobStatus.RUNNING.value
                job.progress_percent = 15
                job.metadata_payload = {**meta, "stage": "ASSEMBLING_DOSSIER"}
                await db.commit()

                # 2. Execute Engine 2 Assembly + 10MB Optimization Cascade
                dossier_type = DossierType(dossier_type_str)
                result = await svc.assemble_submission_dossier(
                    db=db,
                    submission_id=job.submission_id,
                    dossier_type=dossier_type,
                    bates_prefix=bates_prefix,
                    include_cover_toc=include_cover_toc,
                    optimize_portal_threshold=optimize_portal_threshold,
                    force_split=force_split,
                )

                # 3. Persist artifacts to StorageProvider
                job.progress_percent = 80
                job.metadata_payload = {**meta, "stage": "PERSISTING_ARTIFACTS"}
                await db.commit()

                primary_path, parts_metadata = self._persist_assembled_parts(
                    storage=storage,
                    submission_id=job.submission_id,
                    job_id=job.id,
                    result=result,
                )

                # 4. Finalize COMPLETED state with full compression & pagination stats
                completed_meta = {
                    **meta,
                    "stage": "COMPLETED",
                    "dossier_type": result.dossier_type.value,
                    "dossier_title": result.dossier_title,
                    "statutory_schedule": result.statutory_schedule,
                    "bates_prefix": result.bates_prefix,
                    "total_pages": result.total_pages,
                    "bates_start": result.bates_start,
                    "bates_end": result.bates_end,
                    "file_size_bytes": result.file_size_bytes,
                    "sha256_hash": result.sha256_hash,
                    "compression_tier": result.compression_tier.value,
                    "is_under_threshold": result.is_under_threshold,
                    "bytes_saved": result.bytes_saved,
                    "is_split": result.is_split,
                    "chapters_included": result.chapters_included,
                    "toc_entries": result.toc_entries,
                    "parts": parts_metadata,
                }

                job.artifact_path = primary_path
                job.metadata_payload = completed_meta
                job.status = JobStatus.COMPLETED.value
                job.progress_percent = 100
                job.completed_at = datetime.now(timezone.utc)
                await db.commit()
                await db.refresh(job)

                logger.info(
                    f"BackgroundJob '{job.id}' COMPLETED ({result.dossier_type.value}, "
                    f"{result.total_pages} pages, {result.file_size_bytes} bytes, "
                    f"tier={result.compression_tier.value})."
                )
                return job

            except Exception as exc:
                logger.exception(f"BackgroundJob '{job_id}' FAILED: {str(exc)}")
                await db.rollback()
                # Re-fetch cleanly to record failure state
                failed_job = await self.get_job(db, job_id)
                if failed_job is not None:
                    fail_meta = dict(failed_job.metadata_payload or {})
                    fail_meta["stage"] = "FAILED"
                    failed_job.status = JobStatus.FAILED.value
                    failed_job.error_message = str(exc)
                    failed_job.metadata_payload = fail_meta
                    failed_job.completed_at = datetime.now(timezone.utc)
                    await db.commit()
                    await db.refresh(failed_job)
                return failed_job


# Singleton runner instance
job_runner = DossierJobRunner()


async def run_dossier_assembly_job(job_id: uuid.UUID) -> None:
    """FastAPI BackgroundTasks entrypoint for non-blocking dossier assembly."""
    await job_runner.execute_assembly_job(job_id)
