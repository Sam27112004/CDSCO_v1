"""Unit tests for Engine 2 Asynchronous Dossier Job Runner (Task 2.5.1)."""

import uuid
import pytest
import pymupdf
from fastapi import BackgroundTasks
from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.models.application_definition import ApplicationDefinition
from app.models.evidence import EvidenceDocument, EvidenceLink
from app.models.job import BackgroundJob
from app.models.submission import Submission
from app.models.submission_entity import SubmissionEntity
from app.schemas.dossier import DossierType
from app.schemas.job import JobStatus, JobType
from app.services.assembly_service import AssemblyService
from app.services.job_runner import DossierJobRunner
from app.services.storage import LocalStorageProvider


def _make_sample_pdf(text: str = "Sample Regulatory Evidence") -> bytes:
    doc = pymupdf.open()
    page = doc.new_page(width=595.28, height=841.89)
    page.insert_text((50, 100), text, fontsize=12)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


async def _create_submission_with_evidence(
    db_session,
    storage: LocalStorageProvider,
    attach_evidence: bool = True,
) -> Submission:
    """Helper creating a committed Submission (and optional chapter evidence) for worker tests."""
    res = await db_session.execute(
        select(ApplicationDefinition).where(ApplicationDefinition.code == "MD-14")
    )
    app_def = res.scalar_one_or_none()
    if app_def is None:
        app_def = ApplicationDefinition(
            id=uuid.uuid4(),
            code="MD-14",
            title="Application for Import Licence (Form MD-14)",
            version="2017",
            schema_payload={},
        )
        db_session.add(app_def)
        await db_session.flush()

    sub = Submission(
        id=uuid.uuid4(),
        application_definition_id=app_def.id,
        tracking_code=f"SUB-JOB-{uuid.uuid4().hex[:8]}",
        filing_modality="FRESH",
        device_category="MEDICAL_DEVICE",
        risk_class="CLASS_C",
        status="IN_PREPARATION",
        regulatory_context={
            "is_sterile": False,
            "portal_fields": {
                "brand_name": "ApexFlow Stent",
                "generic_name": "Coronary Stent",
            },
        },
    )
    db_session.add(sub)
    await db_session.flush()

    if attach_evidence:
        pdf_bytes = _make_sample_pdf("Chapter 1.0 Executive Summary Evidence")
        rel_path = f"submissions/{sub.id}/raw/ch1.pdf"
        storage.save_file(pdf_bytes, rel_path)

        doc = EvidenceDocument(
            id=uuid.uuid4(),
            submission_id=sub.id,
            document_title="Executive Summary.pdf",
            original_filename="Executive_Summary.pdf",
            storage_path=rel_path,
            mime_type="application/pdf",
            file_size_bytes=len(pdf_bytes),
            page_count=1,
            extracted_metadata={},
        )
        entity = SubmissionEntity(
            id=uuid.uuid4(),
            submission_id=sub.id,
            slot_id="DMF_1_0",
            slot_title="DMF Chapter 1.0",
            fulfillment_mode="UPLOAD",
            status="SATISFIED",
            form_values={},
        )
        db_session.add(doc)
        db_session.add(entity)
        await db_session.flush()

        link = EvidenceLink(
            id=uuid.uuid4(),
            submission_id=sub.id,
            evidence_document_id=doc.id,
            submission_entity_id=entity.id,
            dossier_chapter="DMF_1_0",
        )
        db_session.add(link)

    await db_session.commit()
    return sub


@pytest.mark.asyncio
async def test_create_and_execute_assembly_job_success(tmp_path):
    """Verifies non-blocking job creation, execution, artifact persistence, and COMPLETED stats."""
    storage = LocalStorageProvider(base_dir=tmp_path)
    runner = DossierJobRunner(
        session_factory=AsyncSessionLocal,
        storage_provider=storage,
        assembly_svc=AssemblyService(storage_provider=storage),
    )

    async with AsyncSessionLocal() as db:
        sub = await _create_submission_with_evidence(db, storage, attach_evidence=True)
        job = await runner.create_assembly_job(
            db=db,
            submission_id=sub.id,
            dossier_type=DossierType.DMF,
            bates_prefix="DMF",
        )
        assert job.status == JobStatus.PENDING.value
        assert job.progress_percent == 0
        assert job.job_type == JobType.DOSSIER_ASSEMBLY.value
        assert job.metadata_payload["dossier_type"] == "DMF"
        job_id = job.id
        sub_id = sub.id

    # Execute worker runner (simulating FastAPI BackgroundTasks execution)
    completed_job = await runner.execute_assembly_job(job_id)

    assert completed_job is not None
    assert completed_job.status == JobStatus.COMPLETED.value
    assert completed_job.progress_percent == 100
    assert completed_job.completed_at is not None
    assert completed_job.error_message is None
    assert completed_job.artifact_path is not None

    # Verify physical PDF artifact was persisted to storage
    resolved = storage.resolve_full_path(completed_job.artifact_path)
    assert resolved.is_file()
    with pymupdf.open(str(resolved)) as pdf_doc:
        assert len(pdf_doc) == completed_job.metadata_payload["total_pages"]

    # Verify compression & pagination metadata
    meta = completed_job.metadata_payload
    assert meta["stage"] == "COMPLETED"
    assert meta["bates_prefix"] == "DMF"
    assert meta["bates_start"] == "DMF-0001"
    assert meta["is_under_threshold"] is True
    assert len(meta["parts"]) == 1
    assert meta["parts"][0]["is_core"] is True

    # Cleanup test submission
    async with AsyncSessionLocal() as db:
        s = await db.get(Submission, sub_id)
        if s:
            await db.delete(s)
            await db.commit()


@pytest.mark.asyncio
async def test_execute_assembly_job_records_failure_when_no_evidence(tmp_path):
    """Verifies that assembly failures transition job status to FAILED with error_message."""
    storage = LocalStorageProvider(base_dir=tmp_path)
    runner = DossierJobRunner(
        session_factory=AsyncSessionLocal,
        storage_provider=storage,
        assembly_svc=AssemblyService(storage_provider=storage),
    )

    async with AsyncSessionLocal() as db:
        sub = await _create_submission_with_evidence(db, storage, attach_evidence=False)
        job = await runner.create_assembly_job(
            db=db,
            submission_id=sub.id,
            dossier_type=DossierType.DMF,
        )
        job_id = job.id
        sub_id = sub.id

    failed_job = await runner.execute_assembly_job(job_id)

    assert failed_job is not None
    assert failed_job.status == JobStatus.FAILED.value
    assert failed_job.completed_at is not None
    assert failed_job.error_message is not None
    assert "No satisfied chapters" in failed_job.error_message
    assert failed_job.metadata_payload["stage"] == "FAILED"

    async with AsyncSessionLocal() as db:
        s = await db.get(Submission, sub_id)
        if s:
            await db.delete(s)
            await db.commit()


@pytest.mark.asyncio
async def test_execute_assembly_job_missing_id_returns_none(tmp_path):
    """Verifies graceful handling when a non-existent job UUID is passed to the worker."""
    storage = LocalStorageProvider(base_dir=tmp_path)
    runner = DossierJobRunner(
        session_factory=AsyncSessionLocal,
        storage_provider=storage,
    )
    result = await runner.execute_assembly_job(uuid.uuid4())
    assert result is None


@pytest.mark.asyncio
async def test_fastapi_background_tasks_integration(tmp_path):
    """Verifies that FastAPI BackgroundTasks schedules and runs the async assembly worker."""
    storage = LocalStorageProvider(base_dir=tmp_path)
    runner = DossierJobRunner(
        session_factory=AsyncSessionLocal,
        storage_provider=storage,
        assembly_svc=AssemblyService(storage_provider=storage),
    )

    async with AsyncSessionLocal() as db:
        sub = await _create_submission_with_evidence(db, storage, attach_evidence=True)
        job = await runner.create_assembly_job(
            db=db,
            submission_id=sub.id,
            dossier_type=DossierType.DMF,
            force_split=False,
        )
        job_id = job.id
        sub_id = sub.id

    bg_tasks = BackgroundTasks()
    bg_tasks.add_task(runner.execute_assembly_job, job_id)
    await bg_tasks()

    async with AsyncSessionLocal() as db:
        polled = await runner.get_job(db, job_id)
        assert polled is not None
        assert polled.status == JobStatus.COMPLETED.value
        assert polled.progress_percent == 100

        s = await db.get(Submission, sub_id)
        if s:
            await db.delete(s)
            await db.commit()
