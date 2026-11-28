"""API integration tests for GET /api/v1/jobs/{job_id}, download, and job history (Task 2.5.3)."""

import hashlib
import io
import uuid
import pytest
import pymupdf
from httpx import AsyncClient

from app.services.pdf_compressor import CDSCO_PORTAL_MAX_BYTES


def _make_sample_pdf(text: str = "Technical Verification Record") -> bytes:
    doc = pymupdf.open()
    page = doc.new_page(width=595.28, height=841.89)
    page.insert_text((50, 100), text, fontsize=12)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


@pytest.mark.asyncio
async def test_poll_job_status_compression_stats_and_download(async_client: AsyncClient):
    """Verifies GET /jobs/{job_id} returns compression telemetry and GET /download streams valid PDF."""
    # 1. Create Submission + Evidence + Chapter Link
    sub_res = await async_client.post(
        "/api/v1/submissions",
        json={
            "pathway_code": "MD-14",
            "filing_modality": "FRESH",
            "device_category": "MEDICAL_DEVICE",
            "risk_class": "CLASS_C",
            "device_family_name": "MedCath Diagnostic",
        },
    )
    assert sub_res.status_code == 201
    submission_id = sub_res.json()["id"]

    pdf_bytes = _make_sample_pdf("Chapter 1.0 Executive Summary")
    up_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/evidence/upload",
        data={"document_title": "Exec Summary"},
        files={"file": ("exec.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
    )
    assert up_res.status_code == 201
    doc_id = up_res.json()["id"]

    link_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/evidence/link",
        json={"document_id": doc_id, "slot_id": "1.0", "dossier_chapter": "DMF_1_0"},
    )
    assert link_res.status_code == 201

    # 2. Trigger Assembly (202 Accepted)
    asm_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/dossiers/DMF/assemble",
        json={"bates_prefix": "CATH"},
    )
    assert asm_res.status_code == 202
    job_id = asm_res.json()["job_id"]

    # 3. Poll GET /api/v1/jobs/{job_id}
    poll_res = await async_client.get(f"/api/v1/jobs/{job_id}")
    assert poll_res.status_code == 200
    job_data = poll_res.json()

    assert job_data["id"] == job_id
    assert job_data["submission_id"] == submission_id
    assert job_data["status"] == "COMPLETED"
    assert job_data["progress_percent"] == 100
    assert job_data["download_url"] == f"/api/v1/jobs/{job_id}/download"

    stats = job_data["compression_stats"]
    assert stats["dossier_type"] == "DMF"
    assert stats["bates_prefix"] == "CATH"
    assert stats["bates_start"] == "CATH-0001"
    assert stats["total_pages"] >= 3
    assert stats["file_size_bytes"] > 0
    assert stats["threshold_bytes"] == CDSCO_PORTAL_MAX_BYTES
    assert 0.0 < stats["threshold_percent"] < 100.0
    assert stats["is_under_threshold"] is True
    assert stats["compression_tier"] in ("TIER_0_RAW", "TIER_1_LOSSLESS")
    assert len(stats["parts"]) == 1
    assert stats["parts"][0]["download_url"] == f"/api/v1/jobs/{job_id}/download?part_index=0"

    # 4. Download Assembled PDF (attachment & inline)
    dl_res = await async_client.get(job_data["download_url"])
    assert dl_res.status_code == 200
    assert dl_res.headers["content-type"] == "application/pdf"
    assert "attachment" in dl_res.headers["content-disposition"]
    assert dl_res.content.startswith(b"%PDF")
    assert len(dl_res.content) == stats["file_size_bytes"]
    assert hashlib.sha256(dl_res.content).hexdigest() == stats["sha256_hash"]

    inline_res = await async_client.get(f"{job_data['download_url']}?inline=true")
    assert inline_res.status_code == 200
    assert "inline" in inline_res.headers["content-disposition"]

    # 5. Out-of-range part index returns 400
    bad_part = await async_client.get(f"{job_data['download_url']}?part_index=9")
    assert bad_part.status_code == 400

    # 6. List submission jobs endpoint returns this job
    hist_res = await async_client.get(f"/api/v1/submissions/{submission_id}/jobs")
    assert hist_res.status_code == 200
    jobs_list = hist_res.json()
    assert len(jobs_list) == 1
    assert jobs_list[0]["id"] == job_id

    await async_client.delete(f"/api/v1/submissions/{submission_id}")


@pytest.mark.asyncio
async def test_poll_split_job_downloads_multiple_parts(async_client: AsyncClient):
    """Verifies Tier 3 force_split creates downloadable Core and discrete Annexure parts."""
    sub_res = await async_client.post(
        "/api/v1/submissions",
        json={
            "pathway_code": "MD-14",
            "filing_modality": "FRESH",
            "device_category": "MEDICAL_DEVICE",
            "risk_class": "CLASS_D",
        },
    )
    submission_id = sub_res.json()["id"]

    # Link Chapter 1.0 (Level 1 -> Core) and Chapter 6.1 (Level 2 -> Annexure)
    for idx, (slot_id, chapter, title) in enumerate(
        [
            ("1.0", "DMF_1_0", "Core Summary"),
            ("10.1", "DMF_6_1", "Biocompatibility Lab Report"),
        ]
    ):
        pdf = _make_sample_pdf(f"Evidence {idx}: {title}")
        up = await async_client.post(
            f"/api/v1/submissions/{submission_id}/evidence/upload",
            data={"document_title": title},
            files={"file": (f"ch_{idx}.pdf", io.BytesIO(pdf), "application/pdf")},
        )
        assert up.status_code == 201
        link = await async_client.post(
            f"/api/v1/submissions/{submission_id}/evidence/link",
            json={
                "document_id": up.json()["id"],
                "slot_id": slot_id,
                "dossier_chapter": chapter,
            },
        )
        assert link.status_code == 201

    asm_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/dossiers/DMF/assemble",
        json={"force_split": True},
    )
    assert asm_res.status_code == 202
    job_id = asm_res.json()["job_id"]

    poll_res = await async_client.get(f"/api/v1/jobs/{job_id}")
    assert poll_res.status_code == 200
    stats = poll_res.json()["compression_stats"]
    assert stats["is_split"] is True
    assert stats["compression_tier"] == "TIER_3_STATUTORY_SPLIT"
    assert len(stats["parts"]) == 2

    # Verify both Core (index 0) and Annexure (index 1) stream cleanly
    for idx, part in enumerate(stats["parts"]):
        dl = await async_client.get(part["download_url"])
        assert dl.status_code == 200
        assert dl.content.startswith(b"%PDF")
        assert len(dl.content) == part["file_size_bytes"]

    await async_client.delete(f"/api/v1/submissions/{submission_id}")


@pytest.mark.asyncio
async def test_poll_failed_job_and_download_conflict(async_client: AsyncClient):
    """Verifies FAILED jobs expose error_message on poll and return 409 Conflict on download."""
    sub_res = await async_client.post(
        "/api/v1/submissions",
        json={
            "pathway_code": "MD-7",
            "filing_modality": "FRESH",
            "device_category": "MEDICAL_DEVICE",
            "risk_class": "CLASS_C",
        },
    )
    submission_id = sub_res.json()["id"]

    asm_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/dossiers/PMF/assemble",
    )
    job_id = asm_res.json()["job_id"]

    poll_res = await async_client.get(f"/api/v1/jobs/{job_id}")
    assert poll_res.status_code == 200
    data = poll_res.json()
    assert data["status"] == "FAILED"
    assert data["download_url"] is None
    assert "No satisfied chapters" in (data["error_message"] or "")

    dl_res = await async_client.get(f"/api/v1/jobs/{job_id}/download")
    assert dl_res.status_code == 409

    await async_client.delete(f"/api/v1/submissions/{submission_id}")


@pytest.mark.asyncio
async def test_poll_and_download_missing_job_returns_404(async_client: AsyncClient):
    """Verifies 404 Not Found for unknown job UUIDs."""
    missing_id = str(uuid.uuid4())
    res_poll = await async_client.get(f"/api/v1/jobs/{missing_id}")
    assert res_poll.status_code == 404

    res_dl = await async_client.get(f"/api/v1/jobs/{missing_id}/download")
    assert res_dl.status_code == 404
