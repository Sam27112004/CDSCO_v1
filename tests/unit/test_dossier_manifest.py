"""Unit tests for Fourth Schedule statutory chapter sequence models (DMF Part III and PMF Part II)."""

import pytest
from app.schemas.dossier import DossierType, ChapterSpecification, DossierManifestResponse
from app.services.dossier_manifest import (
    dossier_manifest_service,
    DMF_CHAPTER_SPECS,
    PMF_CHAPTER_SPECS,
)


def test_dmf_chapter_specifications_structure():
    """Verifies that Fourth Schedule Part III Device Master File (DMF) specifications are valid and ordered."""
    specs = DMF_CHAPTER_SPECS
    assert len(specs) == 20

    # 1. Verify strict deterministic ordering
    order_indices = [s.order_index for s in specs]
    assert order_indices == list(range(1, 21))

    # 2. Verify uniqueness of codes
    codes = [s.code for s in specs]
    assert len(codes) == len(set(codes))

    # 3. Verify all codes start with DMF_
    for s in specs:
        assert s.code.startswith("DMF_")
        assert s.dossier_type == DossierType.DMF
        assert s.default_bates_prefix == "DMF"
        assert s.statutory_citation.startswith("MDR 2017 Fourth Schedule Part III")

    # 4. Verify sub-clauses have parent_code DMF_6_0 and level 2
    sub_clauses = [s for s in specs if s.level == 2]
    assert len(sub_clauses) == 12  # 6.1 through 6.12
    for sc in sub_clauses:
        assert sc.parent_code == "DMF_6_0"


def test_pmf_chapter_specifications_structure():
    """Verifies that Fourth Schedule Part II Plant Master File (PMF) specifications are valid and ordered."""
    specs = PMF_CHAPTER_SPECS
    assert len(specs) == 11

    # 1. Verify strict deterministic ordering
    order_indices = [s.order_index for s in specs]
    assert order_indices == list(range(1, 12))

    # 2. Verify uniqueness of codes
    codes = [s.code for s in specs]
    assert len(codes) == len(set(codes))

    # 3. Verify all codes start with PMF_
    for s in specs:
        assert s.code.startswith("PMF_")
        assert s.dossier_type == DossierType.PMF
        assert s.default_bates_prefix == "PMF"
        assert s.statutory_citation.startswith("MDR 2017 Fourth Schedule Part II")
        assert s.level == 1
        assert s.is_mandatory is True


def test_lookup_chapter_by_code():
    """Verifies looking up specific chapters by statutory code."""
    # Lookup DMF root chapter
    dmf_1 = dossier_manifest_service.get_chapter_by_code("DMF_1_0")
    assert dmf_1 is not None
    assert dmf_1.chapter_number == "1.0"
    assert "Executive Summary" in dmf_1.title

    # Lookup DMF sub-clause
    dmf_biocompat = dossier_manifest_service.get_chapter_by_code("DMF_6_1")
    assert dmf_biocompat is not None
    assert dmf_biocompat.chapter_number == "6.1"
    assert "ISO 10993" in dmf_biocompat.title

    # Lookup PMF chapter
    pmf_cleanroom = dossier_manifest_service.get_chapter_by_code("PMF_5_0")
    assert pmf_cleanroom is not None
    assert pmf_cleanroom.chapter_number == "6.0"
    assert "HVAC" in pmf_cleanroom.title

    # Non-existent chapter
    assert dossier_manifest_service.get_chapter_by_code("INVALID_CODE") is None


def test_dmf_predicate_evaluation_non_sterile_device():
    """Verifies that a non-sterile device marks sterilization validation as exempt."""
    context = {
        "is_sterile": False,
        "contains_software": False,
        "contains_animal_tissue": False,
        "contains_medicinal_substance": False,
    }

    # Sterilization should be exempt
    spec_sterilization = dossier_manifest_service.get_chapter_by_code("DMF_6_3")
    assert spec_sterilization is not None
    is_applicable, reason = dossier_manifest_service.evaluate_applicability(spec_sterilization, context)
    assert is_applicable is False
    assert "non-sterile" in reason.lower()

    # Core chapters remain mandatory
    spec_desc = dossier_manifest_service.get_chapter_by_code("DMF_1_0")
    assert spec_desc is not None
    is_app_desc, _ = dossier_manifest_service.evaluate_applicability(spec_desc, context)
    assert is_app_desc is True


def test_dmf_predicate_evaluation_sterile_software_device():
    """Verifies that an active, sterile software-driven device includes conditional chapters."""
    context = {
        "portal_fields": {
            "is_sterile": True,
            "contains_software": True,
            "contains_animal_tissue": True,
            "contains_medicinal_substance": True,
            "is_powered": True,
        }
    }

    # Sterilization validation
    spec_steril = dossier_manifest_service.get_chapter_by_code("DMF_6_3")
    assert spec_steril is not None
    is_app, _ = dossier_manifest_service.evaluate_applicability(spec_steril, context)
    assert is_app is True

    # Software validation (IEC 62304)
    spec_sw = dossier_manifest_service.get_chapter_by_code("DMF_6_4")
    assert spec_sw is not None
    is_app, _ = dossier_manifest_service.evaluate_applicability(spec_sw, context)
    assert is_app is True

    # Animal tissue safety (ISO 22442)
    spec_animal = dossier_manifest_service.get_chapter_by_code("DMF_6_2_OVERVIEW")
    assert spec_animal is not None
    is_app, _ = dossier_manifest_service.evaluate_applicability(spec_animal, context)
    assert is_app is True

    # Medicinal substance
    spec_drug = dossier_manifest_service.get_chapter_by_code("DMF_6_2")
    assert spec_drug is not None
    is_app, _ = dossier_manifest_service.evaluate_applicability(spec_drug, context)
    assert is_app is True

    # Electrical safety (IEC 60601)
    spec_elec = dossier_manifest_service.get_chapter_by_code("DMF_6_6")
    assert spec_elec is not None
    is_app, _ = dossier_manifest_service.evaluate_applicability(spec_elec, context)
    assert is_app is True


def test_resolve_manifest_with_satisfied_documents():
    """Verifies resolving full manifest with satisfaction status linked to documents."""
    context = {"is_sterile": True}
    satisfied_chapters = {
        "DMF_1_0": ["doc-uuid-1"],
        "DMF_2_0": ["doc-uuid-2", "doc-uuid-3"],
    }

    manifest = dossier_manifest_service.resolve_manifest(
        dossier_type=DossierType.DMF,
        submission_context=context,
        satisfied_chapters=satisfied_chapters,
    )

    assert isinstance(manifest, DossierManifestResponse)
    assert manifest.dossier_type == DossierType.DMF
    assert manifest.total_chapters_count == 20
    assert manifest.satisfied_chapters_count == 2

    # Check specific chapter items in manifest
    chapter_1 = next(c for c in manifest.chapters if c.code == "DMF_1_0")
    assert chapter_1.satisfied is True
    assert chapter_1.attached_document_ids == ["doc-uuid-1"]

    chapter_2 = next(c for c in manifest.chapters if c.code == "DMF_2_0")
    assert chapter_2.satisfied is True
    assert len(chapter_2.attached_document_ids) == 2

    chapter_3 = next(c for c in manifest.chapters if c.code == "DMF_3_0")
    assert chapter_3.satisfied is False
    assert len(chapter_3.attached_document_ids) == 0


def test_resolve_pmf_manifest():
    """Verifies resolving the Plant Master File (PMF) manifest."""
    manifest = dossier_manifest_service.resolve_manifest(
        dossier_type=DossierType.PMF,
        submission_context={},
    )

    assert manifest.dossier_type == DossierType.PMF
    assert manifest.total_chapters_count == 11
    assert manifest.applicable_chapters_count == 11  # All PMF chapters mandatory under Fourth Schedule Part II
    assert "Part II" in manifest.statutory_schedule
