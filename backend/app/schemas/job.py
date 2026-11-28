"""Pydantic schemas and enums for asynchronous background jobs."""

import uuid
from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


from app.schemas.dossier import DossierType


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
    download_url: Optional[str] = None


class CompressionStatsResponse(BaseModel):
    """Structured telemetry describing dossier pagination, Bates range, and 10MB threshold compliance."""

    dossier_type: Optional[str] = None
    dossier_title: Optional[str] = None
    statutory_schedule: Optional[str] = None
    stage: Optional[str] = None
    bates_prefix: Optional[str] = None
    bates_start: Optional[str] = None
    bates_end: Optional[str] = None
    total_pages: int = 0
    file_size_bytes: int = 0
    threshold_bytes: int = 10485760
    threshold_percent: float = 0.0
    bytes_saved: int = 0
    compression_tier: Optional[str] = None
    is_under_threshold: bool = True
    is_split: bool = False
    sha256_hash: Optional[str] = None
    chapters_included: List[str] = Field(default_factory=list)
    toc_entries: List[Dict[str, Any]] = Field(default_factory=list)
    parts: List[DossierPartMetadata] = Field(default_factory=list)


class BackgroundJobResponse(BaseModel):
    """API response schema for polling asynchronous job status and compression metrics."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    submission_id: uuid.UUID
    job_type: str
    status: str
    progress_percent: int
    artifact_path: Optional[str] = None
    download_url: Optional[str] = None
    metadata_payload: Dict[str, Any] = Field(default_factory=dict)
    compression_stats: CompressionStatsResponse = Field(default_factory=CompressionStatsResponse)
    error_message: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None


class AssemblyJobAcceptedResponse(BaseModel):
    """202 Accepted response payload returned when dossier assembly is queued."""

    job_id: uuid.UUID = Field(description="Unique identifier of the queued BackgroundJob")
    submission_id: uuid.UUID = Field(description="Target submission workspace identifier")
    dossier_type: DossierType = Field(description="Dossier type being compiled (DMF or PMF)")
    status: str = Field(default=JobStatus.PENDING.value, description="Initial job lifecycle status")
    job_type: str = Field(default=JobType.DOSSIER_ASSEMBLY.value, description="Job category")
    bates_prefix: str = Field(description="Assigned continuous Bates prefix")
    status_url: str = Field(description="Polling endpoint URL for tracking progress and compression stats")
    created_at: datetime = Field(description="Timestamp when job was queued")
