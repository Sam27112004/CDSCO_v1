"""API integration tests for POST /api/v1/submissions/{id}/dossiers/{type}/assemble (Task 2.5.2)."""

import io
import uuid
import pytest
import pymupdf
from httpx import AsyncClient

from app.core.database import AsyncSessionLocal
from app.models.job import BackgroundJob
from app.schemas.job import JobStatus


def _make_sample_pdf(text: str = "Chapter 1.0 Technical Evidence") -> bytes:
    doc = pymupdf.open()
    page = doc.new_page(width=595.28, height=841.89)
    page.insert_text((50, 100), text, fontsize=12)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


@pytest.mark.asyncio
async def test_assemble_dmf_dossier_returns_202_and_executes_background_job(async_client: AsyncClient):
    """Verifies POST /assemble queues a job, returns 202 Accepted { job_id }, and completes assembly."""
    # 1. Create Submission (MD-14)
    sub_res = await async_client.post(
        "/api/v1/submissions",
        json={
            "pathway_code": "MD-14",
            "filing_modality": "FRESH",
            "device_category": "MEDICAL_DEVICE",
            "risk_class": "CLASS_C",
            "device_family_name": "ApexPulse Monitor",
        },
    )
    assert sub_res.status_code == 201
    submission_id = sub_res.json()["id"]

    # 2. Upload PDF Evidence & Link to Chapter DMF_1_0
    pdf_bytes = _make_sample_pdf("ApexPulse Monitor - Chapter 1.0 Executive Summary")
    up_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/evidence/upload",
        data={"document_title": "Executive Summary"},
        files={"file": ("exec_summary.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
    )
    assert up_res.status_code == 201
    doc_id = up_res.json()["id"]

    link_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/evidence/link",
        json={
            "document_id": doc_id,
            "slot_id": "1.0",
            "dossier_chapter": "DMF_1_0",
        },
    )
    assert link_res.status_code == 201

    # 2b. Verify GET /dossiers/DMF/manifest reflects attached chapter evidence
    man_res = await async_client.get(
        f"/api/v1/submissions/{submission_id}/dossiers/DMF/manifest"
    )
    assert man_res.status_code == 200
    man_data = man_res.json()
    assert man_data["dossier_type"] == "DMF"
    assert man_data["satisfied_chapters_count"] >= 1
    ch1 = next(c for c in man_data["chapters"] if c["code"] == "DMF_1_0")
    assert ch1["satisfied"] is True
    assert doc_id in ch1["attached_document_ids"]

    # 3. Call POST /api/v1/submissions/{id}/dossiers/DMF/assemble
    asm_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/dossiers/DMF/assemble",
        json={"bates_prefix": "APEX", "include_cover_toc": True},
    )
    assert asm_res.status_code == 202
    data = asm_res.json()

    assert "job_id" in data
    assert data["submission_id"] == submission_id
    assert data["dossier_type"] == "DMF"
    assert data["status"] == "PENDING"
    assert data["job_type"] == "DOSSIER_ASSEMBLY"
    assert data["bates_prefix"] == "APEX"
    assert data["status_url"] == f"/api/v1/jobs/{data['job_id']}"

    # 4. Verify BackgroundTasks completed the job in the database
    job_uuid = uuid.UUID(data["job_id"])
    async with AsyncSessionLocal() as db:
        job = await db.get(BackgroundJob, job_uuid)
        assert job is not None
        assert job.status == JobStatus.COMPLETED.value
        assert job.progress_percent == 100
        assert job.artifact_path is not None
        assert job.metadata_payload["bates_prefix"] == "APEX"
        assert job.metadata_payload["total_pages"] >= 3

    # Cleanup
    del_res = await async_client.delete(f"/api/v1/submissions/{submission_id}")
    assert del_res.status_code == 204


@pytest.mark.asyncio
async def test_assemble_pmf_case_insensitive_route_returns_202(async_client: AsyncClient):
    """Verifies lowercase 'pmf' in URL path normalizes to PMF and returns 202 Accepted."""
    sub_res = await async_client.post(
        "/api/v1/submissions",
        json={
            "pathway_code": "MD-7",
            "filing_modality": "FRESH",
            "device_category": "MEDICAL_DEVICE",
            "risk_class": "CLASS_C",
        },
    )
    assert sub_res.status_code == 201
    submission_id = sub_res.json()["id"]

    asm_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/dossiers/pmf/assemble",
    )
    assert asm_res.status_code == 202
    data = asm_res.json()
    assert data["dossier_type"] == "PMF"
    assert data["bates_prefix"] == "PMF"
    assert "job_id" in data

    # Because no chapters had evidence attached, worker gracefully transitions job to FAILED
    job_uuid = uuid.UUID(data["job_id"])
    async with AsyncSessionLocal() as db:
        job = await db.get(BackgroundJob, job_uuid)
        assert job is not None
        assert job.status == JobStatus.FAILED.value
        assert "No satisfied chapters" in (job.error_message or "")

    await async_client.delete(f"/api/v1/submissions/{submission_id}")


@pytest.mark.asyncio
async def test_assemble_invalid_dossier_type_returns_400(async_client: AsyncClient):
    """Verifies unsupported dossier type returns 400 Bad Request."""
    fake_id = str(uuid.uuid4())
    res = await async_client.post(
        f"/api/v1/submissions/{fake_id}/dossiers/UNKNOWN/assemble",
    )
    assert res.status_code == 400
    assert "Unsupported dossier type" in res.json()["detail"]


@pytest.mark.asyncio
async def test_assemble_missing_submission_returns_404(async_client: AsyncClient):
    """Verifies non-existent submission returns 404 Not Found."""
    missing_id = str(uuid.uuid4())
    res = await async_client.post(
        f"/api/v1/submissions/{missing_id}/dossiers/DMF/assemble",
    )
    assert res.status_code == 404
    assert "not found" in res.json()["detail"].lower()
