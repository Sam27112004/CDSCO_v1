"""API integration tests for POST /api/v1/submissions/{id}/slots/{slot_id}/generate."""

import uuid
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_generate_covering_letter_slot_pdf(async_client: AsyncClient):
    """Verifies generating Slot 1.0 creates a valid PDF, stores evidence, and marks slot SATISFIED."""
    # 1. Create Profiles
    applicant_payload = {
        "profile_type": "APPLICANT",
        "name": "MedLife India Private Limited",
        "data_payload": {
            "registered_address": "Plot 12, Okhla Industrial Area, Phase III, New Delhi 110020",
            "wholesale_licence_number": "DL-OKH-2024-9912",
            "signatory_name": "Dr. Ramesh Gupta",
            "signatory_designation": "Director",
        },
    }
    app_res = await async_client.post("/api/v1/profiles", json=applicant_payload)
    assert app_res.status_code == 201
    applicant_id = app_res.json()["id"]

    mfg_payload = {
        "profile_type": "FOREIGN_MANUFACTURER",
        "name": "BioHealth AG",
        "data_payload": {
            "site_address": "Bahnhofstrasse 45, 8001 Zurich, Switzerland",
            "country": "Switzerland",
            "site_registration_number": "CH-MED-88120",
            "signatory_name": "Hans Schneider",
            "signatory_designation": "Managing Director",
        },
    }
    mfg_res = await async_client.post("/api/v1/profiles", json=mfg_payload)
    assert mfg_res.status_code == 201
    mfg_id = mfg_res.json()["id"]

    # 2. Create Submission (MD-14)
    sub_payload = {
        "pathway_code": "MD-14",
        "filing_modality": "FRESH",
        "device_category": "MEDICAL_DEVICE",
        "risk_class": "CLASS_D",
        "device_family_name": "BioFlow Vascular Stent System",
        "applicant_profile_id": applicant_id,
        "manufacturer_profile_id": mfg_id,
        "regulatory_context": {
            "is_sterile": True,
            "portal_fields": {
                "brand_name": "BioFlow Vascular Stent System",
                "generic_name": "Coronary Stent",
                "model_variants": ["BF-ST-25", "BF-ST-30"],
            },
        },
    }
    sub_res = await async_client.post("/api/v1/submissions", json=sub_payload)
    assert sub_res.status_code == 201
    submission_id = sub_res.json()["id"]

    # 3. Call Generate Endpoint for Slot 1.0 (Covering Letter)
    gen_payload = {
        "covering_letter_number": "CL-2026-TEST-001",
        "modality": "FRESH",
    }
    gen_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/slots/1.0/generate",
        json=gen_payload,
    )
    assert gen_res.status_code == 201
    gen_data = gen_res.json()

    # 4. Verify Generation Response
    assert gen_data["slot_id"] == "1.0"
    assert gen_data["status"] == "SATISFIED"
    assert gen_data["fulfillment_mode"] == "GENERATE"
    assert gen_data["mime_type"] == "application/pdf"
    assert gen_data["original_filename"].endswith(".pdf")
    assert gen_data["page_count"] >= 1
    assert gen_data["file_size_bytes"] > 0
    assert len(gen_data["sha256_hash"]) == 64
    assert gen_data["download_url"].startswith("/api/v1/evidence/")

    # 5. Verify Workspace Slot State updated
    workspace_res = await async_client.get(f"/api/v1/submissions/{submission_id}")
    assert workspace_res.status_code == 200
    workspace = workspace_res.json()

    slot_1 = next(e for e in workspace["entities"] if e["slot_id"] == "1.0")
    assert slot_1["status"] == "SATISFIED"
    assert slot_1["fulfillment_mode"] == "GENERATE"
    assert len(slot_1["evidence_links"]) == 1
    assert slot_1["evidence_links"][0]["evidence_document_id"] == gen_data["document_id"]

    # 6. Stream and verify generated binary
    stream_res = await async_client.get(gen_data["download_url"])
    assert stream_res.status_code == 200
    assert stream_res.content.startswith(b"%PDF")


@pytest.mark.asyncio
async def test_generate_power_of_attorney_slot_docx(async_client: AsyncClient):
    """Verifies generating Slot 4.0 creates a valid DOCX file, stores evidence, and marks slot SATISFIED."""
    # 1. Create Submission (MD-14)
    sub_payload = {
        "pathway_code": "MD-14",
        "filing_modality": "FRESH",
        "device_category": "MEDICAL_DEVICE",
        "risk_class": "CLASS_C",
        "device_family_name": "OrthoFix Bone Plate System",
        "regulatory_context": {
            "is_sterile": False,
            "portal_fields": {
                "brand_name": "OrthoFix Bone Plate",
                "generic_name": "Bone Plate",
                "model_variants": ["OF-BP-01", "OF-BP-02"],
            },
        },
    }
    sub_res = await async_client.post("/api/v1/submissions", json=sub_payload)
    assert sub_res.status_code == 201
    submission_id = sub_res.json()["id"]

    # 2. Call Generate Endpoint for Slot 4.0 (Power of Attorney)
    gen_payload = {
        "validity_years": "5 (Five)",
        "execution_date": "2026-11-15",
    }
    gen_res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/slots/4.0/generate",
        json=gen_payload,
    )
    assert gen_res.status_code == 201
    gen_data = gen_res.json()

    # 3. Assertions
    assert gen_data["slot_id"] == "4.0"
    assert gen_data["status"] == "SATISFIED"
    assert gen_data["fulfillment_mode"] == "GENERATE"
    assert gen_data["mime_type"] == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    assert gen_data["original_filename"].endswith(".docx")
    assert gen_data["engine_used"] == "docxtpl"
    assert gen_data["file_size_bytes"] > 5000

    # 4. Stream and verify DOCX binary (PK zip signature)
    stream_res = await async_client.get(gen_data["download_url"])
    assert stream_res.status_code == 200
    assert stream_res.content.startswith(b"PK")


@pytest.mark.asyncio
async def test_generate_slot_invalid_submission_id_returns_404(async_client: AsyncClient):
    """Verifies that attempting generation on non-existent submission returns 404."""
    random_id = uuid.uuid4()
    res = await async_client.post(
        f"/api/v1/submissions/{random_id}/slots/1.0/generate",
        json={},
    )
    assert res.status_code == 404
    assert "not found" in res.json()["detail"].lower()


@pytest.mark.asyncio
async def test_generate_slot_invalid_slot_id_returns_404(async_client: AsyncClient):
    """Verifies that requesting an invalid or unconfigured slot returns 404."""
    # Create submission
    sub_payload = {
        "pathway_code": "MD-14",
        "filing_modality": "FRESH",
        "device_category": "MEDICAL_DEVICE",
        "risk_class": "CLASS_B",
        "device_family_name": "Test Device",
    }
    sub_res = await async_client.post("/api/v1/submissions", json=sub_payload)
    submission_id = sub_res.json()["id"]

    res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/slots/99.99_invalid/generate",
        json={},
    )
    assert res.status_code == 404


@pytest.mark.asyncio
async def test_generate_slot_unsupported_slot_returns_400(async_client: AsyncClient):
    """Verifies that generating for an upload-only slot with no template returns 400."""
    # Create submission
    sub_payload = {
        "pathway_code": "MD-14",
        "filing_modality": "FRESH",
        "device_category": "MEDICAL_DEVICE",
        "risk_class": "CLASS_B",
        "device_family_name": "Test Device",
    }
    sub_res = await async_client.post("/api/v1/submissions", json=sub_payload)
    submission_id = sub_res.json()["id"]

    # Slot 7.1 in MD-14 is "Free Sale Certificate from Country of Origin", strictly UPLOAD only
    res = await async_client.post(
        f"/api/v1/submissions/{submission_id}/slots/7.1/generate",
        json={},
    )
    assert res.status_code == 400
    assert "no statutory template configured" in res.json()["detail"].lower()
