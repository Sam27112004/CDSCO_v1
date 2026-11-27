"""Pydantic schemas and enums for asynchronous background jobs."""

import uuid
from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class JobStatus(str, Enum):
    """Lifecycle states of an asynchronous background job."""

    PENDING = "PENDING"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class JobType(str, Enum):
    """Supported background job categories."""

    DOSSIER_ASSEMBLY = "DOSSIER_ASSEMBLY"
    PDF_COMPRESSION = "PDF_COMPRESSION"
    BULK_EXPORT = "BULK_EXPORT"


class AssemblyJobRequest(BaseModel):
    """Request payload for triggering asynchronous master dossier assembly."""

    bates_prefix: Optional[str] = Field(
        default=None,
        max_length=16,
        description="Custom Bates prefix (defaults to 'DMF' or 'PMF').",
    )
    include_cover_toc: bool = Field(
        default=True,
        description="Whether to prepend the statutory Cover Page and dynamic Table of Contents.",
    )
    optimize_portal_threshold: bool = Field(
        default=True,
        description="Whether to run the 3-tier 10.0 MB SUGAM portal threshold optimization loop.",
    )
    force_split: bool = Field(
        default=False,
        description="Force Tier 3 Statutory Split into Core Dossier (<=5MB) and discrete Annexures.",
    )


class DossierPartMetadata(BaseModel):
    """Metadata describing an individual stored PDF file produced by dossier assembly."""

    part_name: str
    filename: str
    storage_path: str
    file_size_bytes: int
    sha256_hash: str
    total_pages: int
    bates_start: str
    bates_end: str
    chapters_included: List[str] = Field(default_factory=list)
    is_core: bool = False
    is_under_threshold: bool = True


class BackgroundJobResponse(BaseModel):
    """API response schema for polling asynchronous job status and compression metrics."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    submission_id: uuid.UUID
    job_type: str
    status: str
    progress_percent: int
    artifact_path: Optional[str] = None
    metadata_payload: Dict[str, Any] = Field(default_factory=dict)
    error_message: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None
