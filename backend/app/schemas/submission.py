"""Pydantic schemas for statutory CDSCO submission workspaces."""

from datetime import datetime
from typing import Any, Dict, List, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field

from app.schemas.evidence import EvidenceDocumentResponse


class SubmissionCreate(BaseModel):
    """Payload to initialize a new statutory CDSCO submission."""

    pathway_code: str = Field(
        ...,
        description="Statutory pathway code (e.g. 'MD-14', 'MD-7', 'MD-8')",
        example="MD-14",
    )
    filing_modality: str = Field(
        default="FRESH",
        description="Filing modality: FRESH, RENEWAL, POST_APPROVAL_CHANGE, ENDORSEMENT",
    )
    device_category: str = Field(
        default="MEDICAL_DEVICE",
        description="Device category: MEDICAL_DEVICE or IVD",
    )
    risk_class: str = Field(
        ...,
        description="Statutory risk classification: CLASS_A, CLASS_B, CLASS_C, CLASS_D",
        example="CLASS_C",
    )
    device_family_name: Optional[str] = Field(
        default=None,
        description="Commercial or generic medical device family title",
        example="Orthopedic Pedicle Screw System",
    )
    regulatory_context: Dict[str, Any] = Field(
        default_factory=dict,
        description="Dynamic applicability context (e.g. is_sterile, contains_software)",
    )
    applicant_profile_id: Optional[uuid.UUID] = None
    manufacturer_profile_id: Optional[uuid.UUID] = None
    site_profile_id: Optional[uuid.UUID] = None


class SubmissionUpdate(BaseModel):
    """Payload for partial updates to an active submission workspace and regulatory context."""

    device_family_name: Optional[str] = Field(
        default=None,
        description="Updated commercial or generic device family title",
        example="Bio-Resorbable Coronary Stent System",
    )
    filing_modality: Optional[str] = Field(
        default=None,
        description="Updated filing modality: FRESH, RENEWAL, POST_APPROVAL_CHANGE, ENDORSEMENT",
    )
    risk_class: Optional[str] = Field(
        default=None,
        description="Updated risk classification: CLASS_A, CLASS_B, CLASS_C, CLASS_D",
    )
    status: Optional[str] = Field(
        default=None,
        description="Updated submission workflow status",
    )
    regulatory_context: Optional[Dict[str, Any]] = Field(
        default=None,
        description="Dynamic portal form inputs and regulatory predicate flags",
    )
    applicant_profile_id: Optional[uuid.UUID] = None
    manufacturer_profile_id: Optional[uuid.UUID] = None
    site_profile_id: Optional[uuid.UUID] = None


class SubmissionSummaryResponse(BaseModel):
    """High-level summary of a submission workspace for portfolio dashboards."""

    id: uuid.UUID
    tracking_code: str
    pathway_code: str
    pathway_title: str
    filing_modality: str
    device_category: str
    risk_class: str
    device_family_name: Optional[str] = None
    status: str
    regulatory_context: Dict[str, Any] = Field(default_factory=dict)
    total_slots: int = 0
    satisfied_slots: int = 0
    missing_slots: int = 0
    progress_percent: int = 0
    blockers_count: int = 0
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class SubmissionEntityResponse(BaseModel):
    """Statutory slot within an active submission workspace."""

    id: uuid.UUID
    submission_id: uuid.UUID
    slot_id: str
    slot_title: str
    fulfillment_mode: str
    fulfillment_modes: List[str] = Field(default_factory=lambda: ["UPLOAD"])
    template_key: Optional[str] = None
    status: str
    form_values: Optional[Dict[str, Any]] = None
    category: Optional[str] = None
    chapter: Optional[str] = None
    is_mandatory: bool = True
    guidance: Optional[Dict[str, Any]] = None
    evidence_links: List[Dict[str, Any]] = Field(default_factory=list)
    updated_at: datetime

    class Config:
        from_attributes = True


class SubmissionDetailResponse(SubmissionSummaryResponse):
    """Detailed submission workspace view including all slot entities and vault documents."""

    entities: List[SubmissionEntityResponse] = Field(default_factory=list)
    evidence_documents: List[EvidenceDocumentResponse] = Field(default_factory=list)

    class Config:
        from_attributes = True


class SlotGenerateRequest(BaseModel):
    """Request payload for Engine 1 statutory form generation."""

    template_key: Optional[str] = Field(
        default=None,
        description="Explicit template key override. If omitted, resolved from slot blueprint.",
    )
    form_values: Dict[str, Any] = Field(
        default_factory=dict,
        description="Questionnaire form field values.",
    )

    model_config = ConfigDict(extra="allow")

    def get_merged_values(self) -> Dict[str, Any]:
        """Extracts values whether passed inside form_values or top-level."""
        data = dict(self.form_values)
        if self.model_extra:
            for k, v in self.model_extra.items():
                if k not in data:
                    data[k] = v
        if self.template_key:
            data["template_key"] = self.template_key
        return data


class SlotGenerateResponse(BaseModel):
    """Response payload returned when a statutory document is generated for a slot."""

    model_config = ConfigDict(from_attributes=True)

    document_id: uuid.UUID = Field(description="Unique identifier of the generated EvidenceDocument")
    submission_id: uuid.UUID = Field(description="Parent submission identifier")
    slot_id: str = Field(description="Checklist slot identifier (e.g. '1.0', '10.8')")
    slot_title: str = Field(description="Statutory title of the checklist slot")
    status: str = Field(default="SATISFIED", description="Updated fulfillment status of the slot")
    fulfillment_mode: str = Field(default="GENERATE", description="Fulfillment mode set to GENERATE")
    template_key: str = Field(description="Template key used to render the document")
    original_filename: str = Field(description="Generated filename")
    download_url: str = Field(description="Direct URL to stream or download the generated document")
    mime_type: str = Field(description="Document MIME type (PDF or DOCX)")
    file_size_bytes: int = Field(description="Binary size in bytes")
    page_count: int = Field(description="Page count of the generated document")
    sha256_hash: str = Field(description="Cryptographic SHA-256 digest of the document")
    engine_used: str = Field(description="Compilation engine utilized (weasyprint, pymupdf_story, docxtpl)")
    generated_at: datetime = Field(description="Timestamp of document compilation")
