"""Statutory chapter sequence definitions and manifest resolution for Fourth Schedule technical dossiers.

Under the Medical Devices Rules, 2017 (MDR 2017):
- Fourth Schedule Part III defines the complete Device Master File (DMF).
- Fourth Schedule Part II defines the complete Plant Master File (PMF).

This service provides deterministic, strictly ordered chapter sequences and evaluates
device technology predicates (sterility, software, animal tissue, medicinal substances).
"""

from typing import List, Dict, Optional, Tuple, Any
from app.schemas.dossier import (
    DossierType,
    ChapterSpecification,
    ChapterManifestItem,
    DossierManifestResponse,
)

# ---------------------------------------------------------------------------
# Fourth Schedule Part III: Device Master File (DMF) Chapter Specifications
# ---------------------------------------------------------------------------
DMF_CHAPTER_SPECS: List[ChapterSpecification] = [
    ChapterSpecification(
        code="DMF_1_0",
        dossier_type=DossierType.DMF,
        chapter_number="1.0",
        title="Executive Summary and Device Description",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 1",
        level=1,
        parent_code=None,
        order_index=1,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Comprehensive device overview, generic name, brand name, intended use, indications, contraindications, and patient population.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_2_0",
        dossier_type=DossierType.DMF,
        chapter_number="2.0",
        title="Product Specifications and Engineering Drawings",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 2",
        level=1,
        parent_code=None,
        order_index=2,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Engineering schematics, dimensional blueprints, raw materials identification, and complete Bill of Materials (BOM).",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_3_0",
        dossier_type=DossierType.DMF,
        chapter_number="3.0",
        title="Device Design Philosophy and Equivalence Analysis",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 3",
        level=1,
        parent_code=None,
        order_index=3,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Design inputs, design outputs, predicate device comparison matrix, and substantial equivalence rationale.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_4_0",
        dossier_type=DossierType.DMF,
        chapter_number="4.0",
        title="Manufacturing Processes and In-Process Quality Controls (IPQC)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 4",
        level=1,
        parent_code=None,
        order_index=4,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Manufacturing flow diagram, critical in-process quality control gates, environmental controls, and batch release criteria.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_5_0",
        dossier_type=DossierType.DMF,
        chapter_number="5.0",
        title="Risk Analysis and Management File (ISO 14971)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 5 & ISO 14971",
        level=1,
        parent_code=None,
        order_index=5,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Risk management plan, hazard identification, FMEA/FMECA, risk mitigation controls, residual risk evaluation, and benefit-risk determination.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_0",
        dossier_type=DossierType.DMF,
        chapter_number="6.0",
        title="Design Verification and Validation Studies (Master Summary)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6",
        level=1,
        parent_code=None,
        order_index=6,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Master synthesis and narrative overview of all technical verification, testing, and validation studies conducted.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_1",
        dossier_type=DossierType.DMF,
        chapter_number="6.1",
        title="Biocompatibility Evaluation Studies (ISO 10993 Series)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.1 & ISO 10993-1",
        level=2,
        parent_code="DMF_6_0",
        order_index=7,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Biological safety assessment including cytotoxicity, sensitization, irritation, acute systemic toxicity, and hemocompatibility.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_2_OVERVIEW",
        dossier_type=DossierType.DMF,
        chapter_number="6.2",
        title="Animal Origin Material Safety Evaluation (ISO 22442)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.2 & ISO 22442",
        level=2,
        parent_code="DMF_6_0",
        order_index=8,
        is_mandatory=False,
        applicability_predicate="contains_animal_tissue",
        description="Sourcing of tissues/derivatives of animal origin, TSE/BSE risk mitigation, geographical sourcing, and viral inactivation validation.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_2",
        dossier_type=DossierType.DMF,
        chapter_number="6.3",
        title="Medicinal Substance & Drug Component Interaction Safety",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.3 & Rule 3(h)",
        level=2,
        parent_code="DMF_6_0",
        order_index=9,
        is_mandatory=False,
        applicability_predicate="contains_medicinal_substance",
        description="Drug-device interaction safety, release kinetics, pharmacopoeial grade (IP/BP/USP), and active pharmaceutical ingredient compatibility.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_3",
        dossier_type=DossierType.DMF,
        chapter_number="6.4",
        title="Sterilization Process Validation & Sterile Barrier Integrity",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.4 & ISO 11135/ISO 11137",
        level=2,
        parent_code="DMF_6_0",
        order_index=10,
        is_mandatory=False,
        applicability_predicate="is_sterile",
        description="Sterilization validation reports (EO, Gamma, E-beam, or Steam) proving a Sterility Assurance Level (SAL) of 10^-6.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_4",
        dossier_type=DossierType.DMF,
        chapter_number="6.5",
        title="Software Lifecycle & Cybersecurity Validation (IEC 62304)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.5 & IEC 62304",
        level=2,
        parent_code="DMF_6_0",
        order_index=11,
        is_mandatory=False,
        applicability_predicate="contains_software",
        description="Software architecture, safety classification (A/B/C), verification & validation protocols, and cybersecurity vulnerability management.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_5",
        dossier_type=DossierType.DMF,
        chapter_number="6.6",
        title="Usability and Human Factors Engineering (IEC 62366-1)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.6 & IEC 62366-1",
        level=2,
        parent_code="DMF_6_0",
        order_index=12,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Usability engineering file, use-related hazard analysis, formative evaluations, and summative user interface validation.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_6",
        dossier_type=DossierType.DMF,
        chapter_number="6.7",
        title="Electrical Safety and Electromagnetic Compatibility (IEC 60601)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.7 & IEC 60601 Series",
        level=2,
        parent_code="DMF_6_0",
        order_index=13,
        is_mandatory=False,
        applicability_predicate="is_powered",
        description="Basic safety, essential performance, dielectric withstand, leakage current, and electromagnetic emissions/immunity test reports.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_7",
        dossier_type=DossierType.DMF,
        chapter_number="6.8",
        title="Pre-Clinical Bench Testing & Mechanical Performance Verification",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.8",
        level=2,
        parent_code="DMF_6_0",
        order_index=14,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Mechanical endurance, tensile strength, burst pressure, fatigue resistance, and functional performance bench testing.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_8",
        dossier_type=DossierType.DMF,
        chapter_number="6.9",
        title="Clinical Evidence and Clinical Evaluation Report (CER)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.9 & Chapter VII",
        level=2,
        parent_code="DMF_6_0",
        order_index=15,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Comprehensive clinical literature appraisal, clinical trial evaluation, investigation waiver justification, and benefit-risk profile.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_9",
        dossier_type=DossierType.DMF,
        chapter_number="6.10",
        title="Real-Time and Accelerated Stability / Shelf-Life Verification",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.10 & ASTM F1980",
        level=2,
        parent_code="DMF_6_0",
        order_index=16,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Real-time and accelerated aging study data establishing physical, chemical, and packaging integrity over the designated shelf-life.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_10",
        dossier_type=DossierType.DMF,
        chapter_number="6.11",
        title="Packaging Validation & Sterile Barrier System (ISO 11607)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.11 & ISO 11607-1/2",
        level=2,
        parent_code="DMF_6_0",
        order_index=17,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Seal strength (ASTM F88), dye penetration barrier testing (ASTM F1929), and transit simulation distribution testing (ASTM D4169).",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_6_11",
        dossier_type=DossierType.DMF,
        chapter_number="6.12",
        title="Batch Release Protocols & Certificates of Analysis (CoA)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 6.12",
        level=2,
        parent_code="DMF_6_0",
        order_index=18,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Complete quality testing results, inspection protocols, and Certificates of Analysis (CoA) for three consecutive production/test batches.",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_7_0",
        dossier_type=DossierType.DMF,
        chapter_number="7.0",
        title="Post-Market Surveillance (PMS) Plan & Vigilance System",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 7 & Rule 86",
        level=1,
        parent_code=None,
        order_index=19,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Post-market data collection protocols, adverse event reporting timelines, corrective action procedures, and periodic safety update reports (PSUR).",
        default_bates_prefix="DMF",
    ),
    ChapterSpecification(
        code="DMF_8_0",
        dossier_type=DossierType.DMF,
        chapter_number="8.0",
        title="Statutory Device Labelling, Artwork & Instructions for Use (Rule 44)",
        statutory_citation="MDR 2017 Fourth Schedule Part III, Clause 8 & Rule 44",
        level=1,
        parent_code=None,
        order_index=20,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Primary packaging labels, secondary carton artwork, sterile packaging symbols (ISO 15223-1), and comprehensive Instructions for Use (IFU).",
        default_bates_prefix="DMF",
    ),
]

# ---------------------------------------------------------------------------
# Fourth Schedule Part II: Plant Master File (PMF) Chapter Specifications
# ---------------------------------------------------------------------------
PMF_CHAPTER_SPECS: List[ChapterSpecification] = [
    ChapterSpecification(
        code="PMF_1_0",
        dossier_type=DossierType.PMF,
        chapter_number="1.0",
        title="General Information & Manufacturing Facility Overview",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 1",
        level=1,
        parent_code=None,
        order_index=1,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Site name, registered address, GPS coordinates, statutory contact details, corporate ownership, and site registration certificate.",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_2_0",
        dossier_type=DossierType.PMF,
        chapter_number="2.0",
        title="Manufacturing Operations & Licensed Device Scope",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 2",
        level=1,
        parent_code=None,
        order_index=2,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Brief description of manufacturing operations, medical device families produced, and contracted or outsourced manufacturing stages.",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_2_1",
        dossier_type=DossierType.PMF,
        chapter_number="3.0",
        title="Quality Management System (QMS & Fifth Schedule)",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 3 & Fifth Schedule",
        level=1,
        parent_code=None,
        order_index=3,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Quality manual outline, management review policies, document control SOPs, supplier evaluation, and ISO 13485 certification.",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_4_0",
        dossier_type=DossierType.PMF,
        chapter_number="4.0",
        title="Personnel & Organizational Structure (Rule 26)",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 4 & Rule 26",
        level=1,
        parent_code=None,
        order_index=4,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Site organogram, qualifications of Production In-Charge and Quality Assurance In-Charge, and personnel hygiene SOPs.",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_4_1",
        dossier_type=DossierType.PMF,
        chapter_number="5.0",
        title="Premises & Cleanroom Architectural Layouts",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 5",
        level=1,
        parent_code=None,
        order_index=5,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Master architectural plans, certified ISO Class 7/Class 8 cleanrooms, material flow, personnel flow, and gowning airlocks.",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_5_0",
        dossier_type=DossierType.PMF,
        chapter_number="6.0",
        title="HVAC Cleanroom Air Handling & Environmental Control (ISO 14644)",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 6 & ISO 14644-1",
        level=1,
        parent_code=None,
        order_index=6,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="HVAC schematics, pressure differential cascades, air changes per hour (ACPH) validation, and HEPA filter integrity (DOP/PAO).",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_6_0",
        dossier_type=DossierType.PMF,
        chapter_number="7.0",
        title="Water Purification Systems & Validation",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 7",
        level=1,
        parent_code=None,
        order_index=7,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Water generation and distribution P&ID diagram (RO/EDI/WFI), microbial testing logs, conductivity limits, and sanitization validation.",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_7_0",
        dossier_type=DossierType.PMF,
        chapter_number="8.0",
        title="Major Equipment Register, Qualification (DQ/IQ/OQ/PQ) & Calibration",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 8",
        level=1,
        parent_code=None,
        order_index=8,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Master production equipment register, installation/operational/performance qualifications (IQ/OQ/PQ), and Calibration Master Plan.",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_8_0",
        dossier_type=DossierType.PMF,
        chapter_number="9.0",
        title="Sanitation, Cleaning Regimens & Contamination Control",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 9",
        level=1,
        parent_code=None,
        order_index=9,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Cleanroom surface disinfection protocols, pest control schedules, gowning laundering validation, and particulate monitoring records.",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_9_0",
        dossier_type=DossierType.PMF,
        chapter_number="10.0",
        title="Internal Quality Audits & CAPA System",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 10",
        level=1,
        parent_code=None,
        order_index=10,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Self-inspection audit program, non-conformance logging, Corrective and Preventive Action (CAPA) tracking, and root cause analysis.",
        default_bates_prefix="PMF",
    ),
    ChapterSpecification(
        code="PMF_10_0",
        dossier_type=DossierType.PMF,
        chapter_number="11.0",
        title="Waste Disposal & Environmental Health Safety (EHS)",
        statutory_citation="MDR 2017 Fourth Schedule Part II, Clause 11",
        level=1,
        parent_code=None,
        order_index=11,
        is_mandatory=True,
        applicability_predicate="ALWAYS_TRUE",
        description="Bio-medical and chemical hazardous waste disposal protocols, state pollution control board authorizations, and environmental safety procedures.",
        default_bates_prefix="PMF",
    ),
]


class DossierManifestService:
    """Service resolving deterministic Fourth Schedule chapter manifests and evaluating predicates."""

    def __init__(self):
        self._dmf_map: Dict[str, ChapterSpecification] = {s.code: s for s in DMF_CHAPTER_SPECS}
        self._pmf_map: Dict[str, ChapterSpecification] = {s.code: s for s in PMF_CHAPTER_SPECS}

    def get_all_specifications(self, dossier_type: DossierType) -> List[ChapterSpecification]:
        """Returns all chapter specifications in statutory sort order for a dossier type."""
        specs = DMF_CHAPTER_SPECS if dossier_type == DossierType.DMF else PMF_CHAPTER_SPECS
        return sorted(specs, key=lambda s: s.order_index)

    def get_chapter_by_code(self, code: str) -> Optional[ChapterSpecification]:
        """Looks up a chapter specification by unique code across DMF and PMF."""
        if code in self._dmf_map:
            return self._dmf_map[code]
        if code in self._pmf_map:
            return self._pmf_map[code]
        return None

    def evaluate_applicability(
        self,
        spec: ChapterSpecification,
        submission_context: Optional[Dict[str, Any]] = None,
    ) -> Tuple[bool, str]:
        """Evaluates whether a chapter specification applies to the given regulatory context.

        Returns (is_applicable: bool, reason: str).
        """
        predicate = spec.applicability_predicate or "ALWAYS_TRUE"

        if predicate == "ALWAYS_TRUE" or spec.is_mandatory:
            return True, "Mandatory statutory chapter under Fourth Schedule"

        ctx = submission_context or {}
        portal_fields = ctx.get("portal_fields", {}) if isinstance(ctx, dict) else {}

        def check_bool(key: str) -> bool:
            return bool(ctx.get(key) or portal_fields.get(key))

        if predicate == "is_sterile":
            is_sterile = check_bool("is_sterile")
            return (
                is_sterile,
                "Mandatory because device is labeled as sterile"
                if is_sterile
                else "Exempt: Device is non-sterile",
            )

        if predicate == "contains_software":
            contains_software = check_bool("contains_software")
            return (
                contains_software,
                "Mandatory because device incorporates programmed software or firmware"
                if contains_software
                else "Exempt: Device contains no software, firmware, or SaMD",
            )

        if predicate == "contains_animal_tissue":
            contains_tissue = check_bool("contains_animal_tissue")
            return (
                contains_tissue,
                "Mandatory because device incorporates animal tissue or biological derivatives"
                if contains_tissue
                else "Exempt: Device is synthetically manufactured without animal origin materials",
            )

        if predicate == "contains_medicinal_substance":
            contains_drug = check_bool("contains_medicinal_substance")
            return (
                contains_drug,
                "Mandatory because device incorporates an active pharmaceutical drug or medicinal substance"
                if contains_drug
                else "Exempt: Device does not incorporate any drug or medicinal substance",
            )

        if predicate == "is_powered":
            is_powered = check_bool("is_powered") or check_bool("is_electrical")
            return (
                is_powered,
                "Mandatory because device requires an external or internal electrical power source"
                if is_powered
                else "Exempt: Passive mechanical device with no electrical components",
            )

        # Default fallback
        return True, "Applicable under general submission requirements"

    def resolve_manifest(
        self,
        dossier_type: DossierType,
        submission_context: Optional[Dict[str, Any]] = None,
        satisfied_chapters: Optional[Dict[str, List[str]]] = None,
    ) -> DossierManifestResponse:
        """Resolves the complete active manifest of chapters for a given submission.

        Filters by applicability predicates and cross-references satisfied evidence links.
        """
        specs = self.get_all_specifications(dossier_type)
        satisfied_map = satisfied_chapters or {}

        items: List[ChapterManifestItem] = []
        applicable_count = 0
        satisfied_count = 0

        for spec in specs:
            is_applicable, reason = self.evaluate_applicability(spec, submission_context)
            attached_docs = satisfied_map.get(spec.code, [])
            is_satisfied = len(attached_docs) > 0

            if is_applicable:
                applicable_count += 1
                if is_satisfied:
                    satisfied_count += 1

            items.append(
                ChapterManifestItem(
                    code=spec.code,
                    dossier_type=spec.dossier_type,
                    chapter_number=spec.chapter_number,
                    title=spec.title,
                    statutory_citation=spec.statutory_citation,
                    level=spec.level,
                    parent_code=spec.parent_code,
                    order_index=spec.order_index,
                    is_mandatory=spec.is_mandatory,
                    is_applicable=is_applicable,
                    applicability_reason=reason,
                    description=spec.description,
                    default_bates_prefix=spec.default_bates_prefix,
                    satisfied=is_satisfied,
                    attached_document_ids=attached_docs,
                )
            )

        dossier_title = (
            "Device Master File (DMF)"
            if dossier_type == DossierType.DMF
            else "Plant Master File (PMF)"
        )
        statutory_schedule = (
            "MDR 2017 Fourth Schedule Part III"
            if dossier_type == DossierType.DMF
            else "MDR 2017 Fourth Schedule Part II"
        )

        return DossierManifestResponse(
            dossier_type=dossier_type,
            dossier_title=dossier_title,
            statutory_schedule=statutory_schedule,
            total_chapters_count=len(items),
            applicable_chapters_count=applicable_count,
            satisfied_chapters_count=satisfied_count,
            chapters=items,
        )


# Global singleton instance
dossier_manifest_service = DossierManifestService()
