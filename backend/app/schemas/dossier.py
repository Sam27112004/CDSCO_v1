"""Pydantic schemas and domain data models for Fourth Schedule technical dossiers (DMF and PMF)."""

from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict


class DossierType(str, Enum):
    """Statutory dossier types defined under Fourth Schedule of MDR 2017."""

    DMF = "DMF"  # Device Master File (Fourth Schedule Part III)
    PMF = "PMF"  # Plant Master File (Fourth Schedule Part II)


class ChapterSpecification(BaseModel):
    """Specification of an individual chapter or sub-clause in the statutory dossier sequence."""

    model_config = ConfigDict(from_attributes=True)

    code: str = Field(description="Unique statutory chapter code (e.g. 'DMF_1_0', 'DMF_6_1', 'PMF_1_0')")
    dossier_type: DossierType = Field(description="Parent dossier type (DMF or PMF)")
    chapter_number: str = Field(description="Statutory chapter number string (e.g. '1.0', '6.1')")
    title: str = Field(description="Official statutory title per Fourth Schedule")
    statutory_citation: str = Field(description="Legal rule or standard reference citation")
    level: int = Field(default=1, description="Nesting level: 1 for root chapters, 2 for sub-clauses/annexures")
    parent_code: Optional[str] = Field(default=None, description="Parent chapter code if nested")
    order_index: int = Field(description="Deterministic integer sort order in the master dossier")
    is_mandatory: bool = Field(default=True, description="Whether chapter is mandatory for all applications")
    applicability_predicate: str = Field(
        default="ALWAYS_TRUE",
        description="Conditional predicate key ('ALWAYS_TRUE', 'is_sterile', 'contains_software', etc.)",
    )
    description: Optional[str] = Field(default=None, description="Regulatory scope and content guidance")
    default_bates_prefix: str = Field(default="DMF", description="Default Bates prefix applied to pages")


class ChapterManifestItem(BaseModel):
    """Active chapter item resolved for a specific submission context."""

    model_config = ConfigDict(from_attributes=True)

    code: str
    dossier_type: DossierType
    chapter_number: str
    title: str
    statutory_citation: str
    level: int
    parent_code: Optional[str] = None
    order_index: int
    is_mandatory: bool
    is_applicable: bool
    applicability_reason: str
    description: Optional[str] = None
    default_bates_prefix: str
    satisfied: bool = Field(default=False, description="Whether evidence has been attached to this chapter")
    attached_document_ids: List[str] = Field(default_factory=list)


class DossierManifestResponse(BaseModel):
    """Full resolved chapter sequence manifest for a technical dossier."""

    model_config = ConfigDict(from_attributes=True)

    dossier_type: DossierType
    dossier_title: str
    statutory_schedule: str
    total_chapters_count: int
    applicable_chapters_count: int
    satisfied_chapters_count: int
    chapters: List[ChapterManifestItem]
