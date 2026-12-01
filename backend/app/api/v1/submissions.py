"""Submissions Management REST API endpoints.

Handles creation, retrieval, and portfolio dashboard metrics for CDSCO statutory filings.
"""

from datetime import datetime, timezone
import random
import uuid
from typing import List

from fastapi import APIRouter, BackgroundTasks, Body, Depends, HTTPException, Path as UrlPath, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from sqlalchemy.orm.attributes import flag_modified

from app.core.database import get_db
from app.models.application_definition import ApplicationDefinition
from app.models.evidence import EvidenceLink
from app.models.submission import Submission
from app.models.submission_entity import SubmissionEntity
from app.schemas.dossier import DossierManifestResponse, DossierType
from app.schemas.job import AssemblyJobAcceptedResponse, AssemblyJobRequest
from app.schemas.submission import (
    SlotGenerateRequest,
    SlotGenerateResponse,
    SubmissionCreate,
    SubmissionDetailResponse,
    SubmissionSummaryResponse,
    SubmissionUpdate,
)
from app.services.definition_service import definition_service
from app.services.dossier_manifest import dossier_manifest_service
from app.services.generator_service import (
    CompilationError,
    ContextResolutionError,
    TemplateNotFoundError,
    generator_service,
)
from app.services.job_runner import job_runner, run_dossier_assembly_job
from app.services.storage import StorageProvider, get_storage_provider

router = APIRouter(prefix="/submissions", tags=["Submissions"])


def _slot_sort_key(slot_id: str, bp_order: dict[str, int]) -> tuple:
    """Orders checklist entities deterministically by blueprint sequence, then numeric slot_id."""
    if slot_id in bp_order:
        return (0, bp_order[slot_id], slot_id)
    parts = tuple(
        (0, int(p)) if p.isdigit() else (1, p)
        for p in slot_id.split(".")
    )
    return (1, 999999, parts)


def _build_detail_response(sub: Submission) -> SubmissionDetailResponse:
    """Builds deterministic SubmissionDetailResponse with sorted checklist entities."""
    summary = _build_summary_response(sub)
    blueprint_slots = (
        (sub.application_definition.schema_payload or {}).get("slots", [])
        if sub.application_definition
        else []
    )
    slot_map = {s["slot_id"]: s for s in blueprint_slots}
    bp_order = {s["slot_id"]: idx for idx, s in enumerate(blueprint_slots)}
    sorted_entities = sorted(
        sub.entities or [],
        key=lambda e: _slot_sort_key(e.slot_id, bp_order),
    )
    sorted_docs = sorted(
        sub.evidence_documents or [],
        key=lambda d: d.uploaded_at,
        reverse=True,
    )
    return SubmissionDetailResponse(
        **summary.model_dump(),
        entities=[
            _build_entity_response(e, slot_map)
            for e in sorted_entities
        ],
        evidence_documents=[
            {
                "id": doc.id,
                "submission_id": doc.submission_id,
                "document_title": doc.document_title,
                "original_filename": doc.original_filename,
                "storage_path": doc.storage_path,
                "mime_type": doc.mime_type,
                "file_size_bytes": doc.file_size_bytes,
                "page_count": doc.page_count,
                "extracted_metadata": _compact_link_metadata(doc.extracted_metadata),
                "uploaded_at": doc.uploaded_at,
            }
            for doc in sorted_docs
        ],
    )


def _compact_link_metadata(raw_meta: dict | None) -> dict:
    """Drops bulky per-page geometry arrays from slot link payloads for fast workspace loads."""
    if not isinstance(raw_meta, dict):
        return {}
    return {
        k: v
        for k, v in raw_meta.items()
        if k != "page_dimensions"
    }


def _build_entity_response(entity: SubmissionEntity, slot_map: dict) -> dict:
    """Helper formatting slot entity with blueprint regulatory guidance and evidence links."""
    slot_bp = slot_map.get(entity.slot_id, {})
    return {
        "id": entity.id,
        "submission_id": entity.submission_id,
        "slot_id": entity.slot_id,
        "slot_title": entity.slot_title,
        "fulfillment_mode": entity.fulfillment_mode,
        "fulfillment_modes": slot_bp.get("fulfillment_modes", ["UPLOAD"]),
        "template_key": slot_bp.get("template_key"),
        "status": entity.status,
        "form_values": entity.form_values or {},
        "category": slot_bp.get("category"),
        "chapter": slot_bp.get("chapter") or slot_bp.get("dossier_chapter"),
        "is_mandatory": slot_bp.get("is_mandatory", True),
        "guidance": slot_bp.get("guidance"),
        "evidence_links": [
            {
                "id": link.id,
                "submission_id": link.submission_id,
                "evidence_document_id": link.evidence_document_id,
                "submission_entity_id": link.submission_entity_id,
                "dossier_chapter": link.dossier_chapter,
                "created_at": link.created_at,
                "document_title": link.document.document_title if link.document else None,
                "original_filename": link.document.original_filename if link.document else None,
                "file_size_bytes": link.document.file_size_bytes if link.document else None,
                "page_count": link.document.page_count if link.document else None,
                "extracted_metadata": _compact_link_metadata(link.document.extracted_metadata) if link.document else {},
            }
            for link in (entity.evidence_links or [])
        ],
        "updated_at": entity.updated_at,
    }


def _build_summary_response(sub: Submission) -> SubmissionSummaryResponse:
    """Helper calculating progress percentages and slot counts for a submission."""
    entities = sub.entities or []
    issues = sub.validation_issues or []

    total_slots = len(entities)
    satisfied_slots = sum(1 for e in entities if e.status == "SATISFIED")
    missing_slots = total_slots - satisfied_slots
    progress_percent = int((satisfied_slots / total_slots) * 100) if total_slots > 0 else 0
    blockers_count = sum(1 for issue in issues if getattr(issue, "severity", "") == "BLOCKER")

    pathway_code = sub.application_definition.code if sub.application_definition else "UNKNOWN"
    pathway_title = sub.application_definition.title if sub.application_definition else "Statutory Application"

    device_family_name = None
    if isinstance(sub.regulatory_context, dict):
        device_family_name = sub.regulatory_context.get("device_family_name")

    return SubmissionSummaryResponse(
        id=sub.id,
        tracking_code=sub.tracking_code,
        pathway_code=pathway_code,
        pathway_title=pathway_title,
        filing_modality=sub.filing_modality,
        device_category=sub.device_category,
        risk_class=sub.risk_class,
        device_family_name=device_family_name,
        status=sub.status,
        regulatory_context=sub.regulatory_context or {},
        total_slots=total_slots,
        satisfied_slots=satisfied_slots,
        missing_slots=missing_slots,
        progress_percent=progress_percent,
        blockers_count=blockers_count,
        created_at=sub.created_at,
        updated_at=sub.updated_at,
    )


@router.get(
    "",
    response_model=List[SubmissionSummaryResponse],
    status_code=status.HTTP_200_OK,
    summary="List active submission workspaces",
)
async def list_submissions(
    db: AsyncSession = Depends(get_db),
) -> List[SubmissionSummaryResponse]:
    """Retrieves all submissions in the portfolio with high-level readiness metrics."""
    stmt = (
        select(Submission)
        .options(
            selectinload(Submission.application_definition),
            selectinload(Submission.entities),
            selectinload(Submission.validation_issues),
        )
        .order_by(Submission.updated_at.desc())
    )
    result = await db.execute(stmt)
    submissions = result.scalars().all()

    return [_build_summary_response(sub) for sub in submissions]


@router.post(
    "",
    response_model=SubmissionDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Initialize new statutory submission workspace",
)
async def create_submission(
    payload: SubmissionCreate,
    db: AsyncSession = Depends(get_db),
) -> SubmissionDetailResponse:
    """Initializes a new CDSCO submission, resolves the statutory pathway blueprint,

    and generates empty fulfillment slots for checklist tracking.
    """
    # 1. Lookup or synchronize ApplicationDefinition
    def_record = await definition_service.get_definition_from_db(db, payload.pathway_code)
    if not def_record:
        # Attempt synchronization if blueprints not yet seeded
        await definition_service.sync_blueprints_to_db(db)
        def_record = await definition_service.get_definition_from_db(db, payload.pathway_code)
        if not def_record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Regulatory pathway blueprint '{payload.pathway_code}' not recognized.",
            )

    # 2. Generate unique tracking code
    year = datetime.now(timezone.utc).year
    rand_suffix = f"{random.randint(100000, 999999)}-{uuid.uuid4().hex[:4].upper()}"
    tracking_code = f"SUB-{year}-{payload.pathway_code.replace('-', '')}-{rand_suffix}"

    # Merge device_family_name into regulatory_context
    context = dict(payload.regulatory_context)
    if payload.device_family_name:
        context["device_family_name"] = payload.device_family_name

    submission_id = uuid.uuid4()
    submission = Submission(
        id=submission_id,
        application_definition_id=def_record.id,
        tracking_code=tracking_code,
        filing_modality=payload.filing_modality,
        device_category=payload.device_category,
        risk_class=payload.risk_class,
        status="DRAFT",
        regulatory_context=context,
        applicant_profile_id=payload.applicant_profile_id,
        manufacturer_profile_id=payload.manufacturer_profile_id,
        site_profile_id=payload.site_profile_id,
    )
    db.add(submission)
    await db.flush()

    # 3. Instantiate SubmissionEntity slots from blueprint
    blueprint_data = def_record.schema_payload or {}
    slots_data = blueprint_data.get("slots", [])

    created_entities: List[SubmissionEntity] = []
    for slot in slots_data:
        entity = SubmissionEntity(
            id=uuid.uuid4(),
            submission_id=submission_id,
            slot_id=slot.get("slot_id", ""),
            slot_title=slot.get("title", ""),
            fulfillment_mode=slot.get("default_fulfillment_mode", "UPLOAD"),
            status="EMPTY",
            form_values={},
        )
        db.add(entity)
        created_entities.append(entity)

    await db.commit()

    # Re-query with eager relationships
    stmt = (
        select(Submission)
        .where(Submission.id == submission_id)
        .options(
            selectinload(Submission.application_definition),
            selectinload(Submission.entities)
            .selectinload(SubmissionEntity.evidence_links)
            .selectinload(EvidenceLink.document),
            selectinload(Submission.evidence_documents),
            selectinload(Submission.validation_issues),
        )
    )
    reloaded = (await db.execute(stmt)).scalar_one()
    return _build_detail_response(reloaded)


@router.get(
    "/{submission_id}",
    response_model=SubmissionDetailResponse,
    status_code=status.HTTP_200_OK,
    summary="Fetch submission workspace details and entities",
)
async def get_submission(
    submission_id: uuid.UUID = UrlPath(..., description="Target submission identifier"),
    db: AsyncSession = Depends(get_db),
) -> SubmissionDetailResponse:
    """Retrieves full submission details including all statutory checklist slots."""
    stmt = (
        select(Submission)
        .where(Submission.id == submission_id)
        .options(
            selectinload(Submission.application_definition),
            selectinload(Submission.entities)
            .selectinload(SubmissionEntity.evidence_links)
            .selectinload(EvidenceLink.document),
            selectinload(Submission.evidence_documents),
            selectinload(Submission.validation_issues),
        )
    )
    result = await db.execute(stmt)
    sub = result.scalar_one_or_none()
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Submission '{submission_id}' not found.",
        )

    return _build_detail_response(sub)


def _deep_merge_dict(target: dict, source: dict) -> dict:
    """Recursively merges source dict into target dict in-place."""
    for key, value in source.items():
        if isinstance(value, dict) and key in target and isinstance(target[key], dict):
            _deep_merge_dict(target[key], value)
        else:
            target[key] = value
    return target


@router.patch(
    "/{submission_id}",
    response_model=SubmissionDetailResponse,
    status_code=status.HTTP_200_OK,
    summary="Update submission workspace fields and regulatory context",
)
async def update_submission(
    payload: SubmissionUpdate,
    submission_id: uuid.UUID = UrlPath(..., description="Target submission identifier"),
    db: AsyncSession = Depends(get_db),
) -> SubmissionDetailResponse:
    """Updates fields or merges regulatory context / portal web-form values on a submission."""
    sub = await db.get(Submission, submission_id)
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Submission '{submission_id}' not found.",
        )

    # 1. Update basic scalar attributes
    if payload.filing_modality is not None:
        sub.filing_modality = payload.filing_modality
    if payload.risk_class is not None:
        sub.risk_class = payload.risk_class
    if payload.status is not None:
        sub.status = payload.status
    if payload.applicant_profile_id is not None:
        sub.applicant_profile_id = payload.applicant_profile_id
    if payload.manufacturer_profile_id is not None:
        sub.manufacturer_profile_id = payload.manufacturer_profile_id
    if payload.site_profile_id is not None:
        sub.site_profile_id = payload.site_profile_id

    # 2. Merge regulatory_context
    updated_context = dict(sub.regulatory_context or {})
    if payload.regulatory_context is not None:
        _deep_merge_dict(updated_context, payload.regulatory_context)
    if payload.device_family_name is not None:
        updated_context["device_family_name"] = payload.device_family_name

    sub.regulatory_context = updated_context
    flag_modified(sub, "regulatory_context")

    await db.commit()

    # 3. Reload eagerly with relationships
    stmt = (
        select(Submission)
        .where(Submission.id == submission_id)
        .options(
            selectinload(Submission.application_definition),
            selectinload(Submission.entities)
            .selectinload(SubmissionEntity.evidence_links)
            .selectinload(EvidenceLink.document),
            selectinload(Submission.evidence_documents),
            selectinload(Submission.validation_issues),
        )
    )
    result = await db.execute(stmt)
    reloaded = result.scalar_one()

    return _build_detail_response(reloaded)


@router.delete(
    "/{submission_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete submission workspace",
)
async def delete_submission(
    submission_id: uuid.UUID = UrlPath(..., description="Target submission identifier"),
    db: AsyncSession = Depends(get_db),
):
    """Deletes a submission workspace and cascades to all slots and evidence links."""
    sub = await db.get(Submission, submission_id)
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Submission '{submission_id}' not found.",
        )

    await db.delete(sub)
    await db.commit()
    return None


@router.post(
    "/{submission_id}/slots/{slot_id}/generate",
    response_model=SlotGenerateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate statutory document and fulfill checklist slot (Engine 1)",
)
async def generate_slot_document(
    submission_id: uuid.UUID = UrlPath(..., description="Target submission identifier"),
    slot_id: str = UrlPath(..., description="Target checklist slot identifier (e.g. '1.0', '10.8', '4.0')"),
    payload: SlotGenerateRequest = Body(default_factory=SlotGenerateRequest),
    db: AsyncSession = Depends(get_db),
    storage: StorageProvider = Depends(get_storage_provider),
) -> SlotGenerateResponse:
    """Generates a statutory document (PDF via WeasyPrint/PyMuPDF or DOCX via docxtpl),

    persists it into object storage, associates it with the slot entity,
    and transitions slot status to 'SATISFIED'.
    """
    form_values = payload.get_merged_values()

    try:
        evidence_doc, updated_entity = await generator_service.generate_and_fulfill_slot(
            db=db,
            submission_id=submission_id,
            slot_id=slot_id,
            form_values=form_values,
            storage_provider=storage,
        )
    except ContextResolutionError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except TemplateNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except CompilationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Document generation failed: {str(exc)}",
        ) from exc

    download_url = f"/api/v1/evidence/{evidence_doc.id}/stream"
    metadata = evidence_doc.extracted_metadata or {}

    return SlotGenerateResponse(
        document_id=evidence_doc.id,
        submission_id=submission_id,
        slot_id=slot_id,
        slot_title=updated_entity.slot_title,
        status=updated_entity.status,
        fulfillment_mode=updated_entity.fulfillment_mode,
        template_key=metadata.get("template_key", form_values.get("template_key", "statutory_document")),
        original_filename=evidence_doc.original_filename,
        download_url=download_url,
        mime_type=evidence_doc.mime_type,
        file_size_bytes=evidence_doc.file_size_bytes,
        page_count=evidence_doc.page_count,
        sha256_hash=metadata.get("sha256", ""),
        engine_used=metadata.get("engine", "engine1"),
        generated_at=evidence_doc.uploaded_at,
    )


@router.get(
    "/{submission_id}/dossiers/{dossier_type}/manifest",
    response_model=DossierManifestResponse,
    summary="Resolve Fourth Schedule chapter manifest & attachment readiness for a dossier",
)
async def get_dossier_manifest(
    submission_id: uuid.UUID = UrlPath(..., description="Target submission identifier"),
    dossier_type: str = UrlPath(..., description="Dossier type ('DMF' or 'PMF')"),
    db: AsyncSession = Depends(get_db),
) -> DossierManifestResponse:
    """Resolves active Fourth Schedule chapters for DMF or PMF, evaluating conditional

    applicability predicates and mapping currently linked evidence documents.
    """
    try:
        resolved_dossier_type = DossierType(dossier_type.strip().upper())
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported dossier type '{dossier_type}'. Must be 'DMF' or 'PMF'.",
        ) from exc

    stmt = (
        select(Submission)
        .where(Submission.id == submission_id)
        .options(selectinload(Submission.evidence_links))
    )
    res = await db.execute(stmt)
    submission = res.scalar_one_or_none()
    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Submission '{submission_id}' not found.",
        )

    satisfied_chapters: dict[str, list[str]] = {}
    for link in submission.evidence_links or []:
        if link.dossier_chapter:
            chapter_key = (
                "PMF_1_0"
                if link.dossier_chapter == "PMF_ALL"
                and resolved_dossier_type == DossierType.PMF
                else link.dossier_chapter
            )
            satisfied_chapters.setdefault(chapter_key, []).append(
                str(link.evidence_document_id)
            )

    return dossier_manifest_service.resolve_manifest(
        dossier_type=resolved_dossier_type,
        submission_context=submission.regulatory_context,
        satisfied_chapters=satisfied_chapters,
    )


@router.post(
    "/{submission_id}/dossiers/{dossier_type}/assemble",
    response_model=AssemblyJobAcceptedResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Queue asynchronous master dossier assembly job (Engine 2)",
)
async def assemble_dossier(
    background_tasks: BackgroundTasks,
    submission_id: uuid.UUID = UrlPath(..., description="Target submission identifier"),
    dossier_type: str = UrlPath(..., description="Dossier type ('DMF' or 'PMF')"),
    payload: AssemblyJobRequest = Body(default_factory=AssemblyJobRequest),
    db: AsyncSession = Depends(get_db),
) -> AssemblyJobAcceptedResponse:
    """Queues a non-blocking Master Dossier (DMF or PMF) compilation & 10MB optimization job.

    Immediately returns `202 Accepted` with `{ job_id }` while FastAPI `BackgroundTasks`
    executes Two-Pass Bates Stamping, Cover/TOC synthesis, and the 3-tier 10MB optimization
    cascade asynchronously.
    """
    try:
        resolved_dossier_type = DossierType(dossier_type.strip().upper())
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported dossier type '{dossier_type}'. Must be 'DMF' or 'PMF'.",
        ) from exc

    submission = await db.get(Submission, submission_id)
    if not submission:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Submission '{submission_id}' not found.",
        )

    job = await job_runner.create_assembly_job(
        db=db,
        submission_id=submission_id,
        dossier_type=resolved_dossier_type,
        bates_prefix=payload.bates_prefix,
        include_cover_toc=payload.include_cover_toc,
        optimize_portal_threshold=payload.optimize_portal_threshold,
        force_split=payload.force_split,
    )

    background_tasks.add_task(run_dossier_assembly_job, job.id)

    bates_prefix = (job.metadata_payload or {}).get(
        "bates_prefix",
        "DMF" if resolved_dossier_type == DossierType.DMF else "PMF",
    )

    return AssemblyJobAcceptedResponse(
        job_id=job.id,
        submission_id=submission_id,
        dossier_type=resolved_dossier_type,
        status=job.status,
        job_type=job.job_type,
        bates_prefix=bates_prefix,
        status_url=f"/api/v1/jobs/{job.id}",
        created_at=job.created_at,
    )
