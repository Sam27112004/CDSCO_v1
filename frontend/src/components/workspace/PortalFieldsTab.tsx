"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  FileText,
  Save,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  ExternalLink,
  Loader2,
  Building,
  Cpu,
  Layers,
  FlaskConical,
  Activity,
  Lock,
  ArrowLeft,
  ArrowRight,
  Columns,
  List,
  SlidersHorizontal,
  ClipboardCheck,
} from "lucide-react";
import {
  Submission,
  DeviceCategory,
  CDSCOApplicationFields,
  ModelVariant,
} from "@/types/regulatory";
import { useUpdateSubmission } from "@/hooks/useSubmissions";

const VIEW_MODE_STORAGE_KEY = "cdsco_form_view_mode";

export interface PortalGuideMetadata {
  partId: string;
  title: string;
  whatItIs: string;
  whyNeeded: string;
  citation: string;
  sugamLocation: string;
  tips: string[];
  connectedSlots: Array<{ slotId: string; label: string }>;
}

interface PortalSubPart {
  id: "treasury" | "legal_site" | "device_specs" | "model_matrix" | "tech_predicates" | "review";
  shortTitle: string;
  title: string;
  subtitle: string;
  guide: PortalGuideMetadata;
}

interface PortalFieldsTabProps {
  submission: Submission;
  pathwayCode: string;
  deviceCategory: DeviceCategory;
  onNavigateToSlot?: (slotId: string) => void;
  onActiveGuideChange?: (guide: PortalGuideMetadata) => void;
}

function buildInitialFormData(submission: Submission): CDSCOApplicationFields {
  const initial =
    (submission.regulatory_context?.portal_fields as CDSCOApplicationFields) || {};

  return {
    filing_modality: initial.filing_modality || submission.filing_modality || "FRESH",
    bharatkosh_challan_no: initial.bharatkosh_challan_no || "",
    payment_date: initial.payment_date || "",
    fee_amount_inr: initial.fee_amount_inr || 0,
    bank_reference_no: initial.bank_reference_no || "",

    indian_agent_name: initial.indian_agent_name || "",
    wholesale_licence_no: initial.wholesale_licence_no || "",
    wholesale_licence_validity: initial.wholesale_licence_validity || "",
    poa_execution_date: initial.poa_execution_date || "",
    foreign_mfr_name: initial.foreign_mfr_name || "",
    foreign_mfr_country: initial.foreign_mfr_country || "USA",
    foreign_site_address: initial.foreign_site_address || "",

    domestic_mfr_name: initial.domestic_mfr_name || "",
    mfg_premises_address: initial.mfg_premises_address || "",
    cleanroom_area_sqm: initial.cleanroom_area_sqm || 0,
    production_incharge_name: initial.production_incharge_name || "",
    qa_incharge_name: initial.qa_incharge_name || "",
    inhouse_lab_available: initial.inhouse_lab_available ?? true,

    generic_name:
      initial.generic_name ||
      (submission.regulatory_context?.device_family_name as string) ||
      "",
    brand_name: initial.brand_name || "",
    intended_use: initial.intended_use || "",
    intended_patient_population:
      initial.intended_patient_population || "Adult patients",
    anatomical_site: initial.anatomical_site || "",
    material_of_construction: initial.material_of_construction || "",
    shelf_life_months: initial.shelf_life_months || 36,
    storage_temperature_min: initial.storage_temperature_min || 15,
    storage_temperature_max: initial.storage_temperature_max || 30,
    storage_conditions_text:
      initial.storage_conditions_text ||
      "Store in cool, dry place. Protect from moisture.",
    is_single_use: initial.is_single_use ?? true,
    reuse_cycles_max: initial.reuse_cycles_max || 0,

    model_variants:
      initial.model_variants && initial.model_variants.length > 0
        ? initial.model_variants
        : [
            {
              model_number: "MD-01-A",
              model_name: "Standard Model",
              dimension_spec: "10mm x 150mm",
              pack_size: "1 Unit per Box",
              accessories_included: "None",
            },
          ],

    is_sterile:
      initial.is_sterile ?? Boolean(submission.regulatory_context?.is_sterile),
    sterilization_method: initial.sterilization_method || "ETHYLENE_OXIDE",
    sterility_assurance_level: initial.sterility_assurance_level || "10^-6",
    sterilization_facility_address: initial.sterilization_facility_address || "",
    packaging_barrier_system:
      initial.packaging_barrier_system ||
      "Tyvek Pouch with Heat-Sealed Polyethylene Barrier",

    contains_software:
      initial.contains_software ??
      Boolean(submission.regulatory_context?.contains_software),
    software_version: initial.software_version || "v1.0.0",
    software_safety_class: initial.software_safety_class || "CLASS_B",
    target_operating_system:
      initial.target_operating_system || "Embedded Microcontroller / Windows 11",
    cloud_hosted: initial.cloud_hosted ?? false,
    cybersecurity_standard_applied:
      initial.cybersecurity_standard_applied || "IEC 81001-5-1 / UL 2900",

    contains_medicinal_substance:
      initial.contains_medicinal_substance ??
      Boolean(submission.regulatory_context?.contains_medicinal_substance),
    drug_inn_name: initial.drug_inn_name || "",
    drug_pharmacopoeial_grade: initial.drug_pharmacopoeial_grade || "IP",
    drug_quantity_per_device: initial.drug_quantity_per_device || "",
    drug_intended_action: initial.drug_intended_action || "",
    drug_source_manufacturer: initial.drug_source_manufacturer || "",

    contains_animal_tissue:
      initial.contains_animal_tissue ??
      Boolean(submission.regulatory_context?.contains_animal_tissue),
    animal_species: initial.animal_species || "BOVINE",
    tissue_type_harvested: initial.tissue_type_harvested || "",
    tse_bse_risk_category:
      initial.tse_bse_risk_category || "CATEGORY_C_NO_DETECTABLE_INFECTIVITY",
    geographical_origin_country: initial.geographical_origin_country || "Australia",
    viral_inactivation_method: initial.viral_inactivation_method || "",

    target_analyte: initial.target_analyte || "",
    ivd_test_principle: initial.ivd_test_principle || "RAPID_LATERAL_FLOW",
    specimen_matrix: initial.specimen_matrix || ["SERUM", "PLASMA"],
    calibrator_traceability: initial.calibrator_traceability || "",
    open_vial_stability_days: initial.open_vial_stability_days || 30,
    compatible_instruments: initial.compatible_instruments || "",
  };
}

export function PortalFieldsTab({
  submission,
  pathwayCode,
  deviceCategory,
  onNavigateToSlot,
  onActiveGuideChange,
}: PortalFieldsTabProps) {
  const updateMutation = useUpdateSubmission();
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showPredicateOverrides, setShowPredicateOverrides] = useState(false);

  // Split Steps (Default) vs All on One Page toggle (shared localStorage key)
  const [viewMode, setViewMode] = useState<"SPLIT" | "ONE_PAGE">("SPLIT");
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (saved === "SPLIT" || saved === "ONE_PAGE") {
        setViewMode(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleViewModeChange = (mode: "SPLIT" | "ONE_PAGE") => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };

  const [formData, setFormData] = useState<CDSCOApplicationFields>(() =>
    buildInitialFormData(submission)
  );

  const isImport = pathwayCode === "MD-14";
  const isIVD = deviceCategory === "IVD";
  const hasActivePredicates = Boolean(
    formData.is_sterile ||
      formData.contains_software ||
      formData.contains_medicinal_substance ||
      formData.contains_animal_tissue ||
      isIVD
  );

  const subParts = useMemo<PortalSubPart[]>(() => {
    const predicateSlots: Array<{ slotId: string; label: string }> = [];
    const predicateTips: string[] = [];

    if (formData.is_sterile) {
      predicateSlots.push({
        slotId: "10.6.3",
        label: "Sterilization Validation (ISO 11135 / 11137)",
      });
      predicateTips.push(
        "Sterility Assurance Level (10^-6 SAL) and sterilization method must match your validation report."
      );
    }
    if (formData.contains_software) {
      predicateSlots.push({
        slotId: "10.6.4",
        label: "Software Lifecycle & Cybersecurity (IEC 62304)",
      });
      predicateTips.push(
        "Software build version and safety class must match your IEC 62304 architecture summary."
      );
    }
    if (formData.contains_medicinal_substance) {
      predicateSlots.push({
        slotId: "10.6.6",
        label: "Medicinal Substance / Drug-Device Dossier",
      });
      predicateTips.push(
        "Declare exact INN name, pharmacopoeial grade, and active drug quantity per device unit."
      );
    }
    if (formData.contains_animal_tissue) {
      predicateSlots.push({
        slotId: "10.6.5",
        label: "Animal Origin Tissue TSE/BSE Risk & Viral Inactivation",
      });
      predicateTips.push(
        "Document species, geographical origin, and validated viral inactivation steps under ISO 22442."
      );
    }
    if (isIVD) {
      predicateSlots.push({
        slotId: "8.5",
        label: "IVD Analytical Performance Dossier",
      });
      predicateTips.push(
        "Specify target analyte, assay methodology, and open-vial working stability."
      );
    }

    const parts: PortalSubPart[] = [
      {
        id: "treasury",
        shortTitle: "Treasury & Modality",
        title: "Application Modality & Bharatkosh Fee Verification",
        subtitle: "Government fee payment receipt details from NTRP Bharatkosh.",
        guide: {
          partId: "treasury",
          title: "Part 1: Applicant Modality & Fee Challan",
          whatItIs:
            "Your application filing type (Fresh, Endorsement, Retention) and official NTRP Bharatkosh payment receipt details.",
          whyNeeded:
            "CDSCO verifies Treasury Challan UTR numbers directly against Bharatkosh before scrutinizing technical dossiers.",
          citation: "MDR 2017 Second Schedule (Fee Structure)",
          sugamLocation: "SUGAM Form -> Payment & Fee Details Tab",
          tips: [
            "Ensure the Filing Modality matches your Covering Letter subject line.",
            "Double-check the exact 13+ digit Bharatkosh Challan Number and bank UTR.",
          ],
          connectedSlots: [
            { slotId: "2.0", label: "TR-6 / Bharatkosh Fee Challan" },
          ],
        },
      },
      {
        id: "legal_site",
        shortTitle: isImport ? "Agent & Foreign Site" : "Domestic Mfg Site",
        title: isImport
          ? "Authorized Indian Agent & Foreign Manufacturer Site"
          : "Domestic Manufacturing Premises & Qualified Staff",
        subtitle: isImport
          ? "Importer wholesale licence and overseas factory particulars under Rule 34."
          : "Domestic manufacturing premises and Rule 26 Production/QA technical leads.",
        guide: {
          partId: "legal_site",
          title: isImport
            ? "Part 2: Authorized Agent & Overseas Factory"
            : "Part 2: Domestic Factory & Technical Staff",
          whatItIs: isImport
            ? "Registered particulars of the Indian Importer and the actual foreign manufacturing factory."
            : "Manufacturing facility address, cleanroom area, and named Rule 26 Production and QA in-charges.",
          whyNeeded:
            "Legal names and factory addresses entered in SUGAM must match your Power of Attorney, Free Sale Certificate, and ISO 13485 certificate word-for-word.",
          citation: isImport
            ? "MDR 2017 Rule 34 & Rule 36"
            : "MDR 2017 Rule 20 & Rule 26",
          sugamLocation: "SUGAM Form -> Applicant & Manufacturing Site Tab",
          tips: isImport
            ? [
                "Wholesale Drug Licence (Form 20B/21B or MD-42) must stay valid for at least 6 months.",
                "Factory address must match the ISO 13485 scope address verbatim.",
              ]
            : [
                "Named Production and QA Heads must be distinct qualified individuals per Rule 26.",
                "Ensure cleanroom sq m area matches your Site Master Layout (Slot 6.4).",
              ],
          connectedSlots: isImport
            ? [
                { slotId: "4.0", label: "Power of Attorney (Rule 34)" },
                { slotId: "5.0", label: "Wholesale Drug Licence" },
                { slotId: "9.0", label: "ISO 13485 Quality Certificate" },
              ]
            : [
                { slotId: "6.2", label: "Technical Staff Organogram" },
                { slotId: "6.4", label: "Manufacturing Premises Layout" },
              ],
        },
      },
      {
        id: "device_specs",
        shortTitle: "Device Identity",
        title: "Core Device Identity & Statutory Intended Use",
        subtitle:
          "Official nomenclature, intended use, construction materials, shelf life, and storage limits.",
        guide: {
          partId: "device_specs",
          title: "Part 3: Core Device Identity on SUGAM",
          whatItIs:
            "Generic name, commercial brand name, IFU intended use, shelf life, storage temperature, and materials of construction.",
          whyNeeded:
            "Generic Name and Intended Use entered here are reused across generated statutory pro-formas and must align word-for-word with your IFU and Covering Letter.",
          citation: "MDR 2017 Fourth Schedule Part II",
          sugamLocation: "SUGAM Form -> Device Particulars Tab",
          tips: [
            "Claimed Shelf Life in months cannot exceed the stability study duration in DMF.",
            "List every patient-contacting Material of Construction evaluated in ISO 10993.",
          ],
          connectedSlots: [
            { slotId: "1.0", label: "Covering Letter & Device Schedule" },
            { slotId: "10.1", label: "Executive Summary" },
            { slotId: "10.6.2", label: "ISO 10993 Biocompatibility" },
          ],
        },
      },
      {
        id: "model_matrix",
        shortTitle: "Model Variants",
        title: "Model Matrix & Catalogue Numbers",
        subtitle:
          "Every model, dimension, and pack size included under this device family licence.",
        guide: {
          partId: "model_matrix",
          title: "Part 4: Model & Catalogue Matrix",
          whatItIs:
            "Itemized schedule of all model numbers, dimensions, pack sizes, and accessories covered by this application.",
          whyNeeded:
            "CDSCO licences are issued strictly per listed catalogue/model numbers. Unlisted sizes cannot be cleared at customs.",
          citation: "MDR 2017 Fourth Schedule Device Schedule",
          sugamLocation: "SUGAM Form -> Model / Accessories Table",
          tips: [
            "Cross-check every model number against your Free Sale Certificate and Covering Letter.",
            "Include sizes, dimensions, and exact pack configurations.",
          ],
          connectedSlots: [
            { slotId: "7.0", label: "Free Sale Certificate (Country of Origin)" },
            { slotId: "1.0", label: "Covering Letter Schedule" },
          ],
        },
      },
    ];

    if (hasActivePredicates) {
      parts.push({
        id: "tech_predicates",
        shortTitle: "Tech & Clinical Specs",
        title: "Applicable Technology & Clinical Characteristics",
        subtitle:
          "Only showing specialized sections activated by your device profile (other irrelevant sections stay hidden).",
        guide: {
          partId: "tech_predicates",
          title: "Part 5: Conditional Technology Specs",
          whatItIs:
            "Targeted technical particulars for Sterile, Software/AI, Drug-Device, Animal Tissue, or IVD attributes active on this submission.",
          whyNeeded:
            "CDSCO triggers specialized technical scrutiny and test-report cross-checks based on these exact parameters.",
          citation: "MDR 2017 Fourth Schedule Part III / Appendix III",
          sugamLocation: "SUGAM Form -> Conditional Technical Attributes",
          tips:
            predicateTips.length > 0
              ? predicateTips
              : [
                  "Verify values match your technical validation test reports.",
                ],
          connectedSlots: predicateSlots,
        },
      });
    }

    parts.push({
      id: "review",
      shortTitle: "Review & Sync",
      title: "Review & Confirm SUGAM Web-Form Data",
      subtitle:
        "Verify key particulars before moving to Master Dossier assembly or live portal entry.",
      guide: {
        partId: "review",
        title: "Final Review & Cross-Check",
        whatItIs:
          "Complete summary of all SUGAM portal inputs saved to your submission workspace.",
        whyNeeded:
          "Once confirmed, these particulars automatically stay synchronized with your generated pro-formas and final dossier checklist.",
        citation: "MDR 2017 Pre-Submission Readiness",
        sugamLocation: "SUGAM Online Portal -> Final Declaration Preview",
        tips: [
          "Verify brand name, generic name, shelf life, and total model variant count.",
          "Click any earlier locked part badge to make edits anytime.",
        ],
        connectedSlots: [
          { slotId: "1.0", label: "Covering Letter" },
          { slotId: "2.0", label: "Fee Challan" },
        ],
      },
    });

    return parts;
  }, [
    formData.is_sterile,
    formData.contains_software,
    formData.contains_medicinal_substance,
    formData.contains_animal_tissue,
    hasActivePredicates,
    isImport,
    isIVD,
  ]);

  const [activePartIndex, setActivePartIndex] = useState<number>(0);
  const [lockedPartIds, setLockedPartIds] = useState<string[]>([]);

  // Clamp activePartIndex if conditional tech_predicates disappears dynamically
  const safeActiveIndex = Math.min(activePartIndex, Math.max(0, subParts.length - 1));
  const currentPart = subParts[safeActiveIndex];

  // Sync Right Guide Drawer whenever active part / mode changes
  useEffect(() => {
    if (!onActiveGuideChange || !currentPart) return;
    if (viewMode === "ONE_PAGE") {
      onActiveGuideChange({
        partId: "all",
        title: "SUGAM Web-Form Entry Guide (All Parts)",
        whatItIs:
          "Structured metadata values copied into the live SUGAM online portal tabs (Treasury, Applicant/Site, Device Specs, Model Matrix, and Conditional Specs).",
        whyNeeded:
          "Generic names, intended use, and shelf life entered here are reused automatically in generated pro-formas so everything matches word-for-word.",
        citation: "MDR 2017 Fourth Schedule",
        sugamLocation: "SUGAM MD-Online Portal -> All Application Tabs",
        tips: [
          "Click Save Application Fields anytime to persist progress to the backend.",
          "Switch back to Split Steps mode if you prefer completing one section at a time.",
        ],
        connectedSlots: [
          { slotId: "1.0", label: "Covering Letter & Schedule" },
          { slotId: "2.0", label: "Fee Challan" },
          { slotId: "7.0", label: "Free Sale Certificate" },
        ],
      });
    } else {
      onActiveGuideChange(currentPart.guide);
    }
  }, [currentPart, viewMode, onActiveGuideChange]);

  const handleFieldChange = (key: keyof CDSCOApplicationFields, value: unknown) => {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
    setSaveSuccess(false);
    setSaveError(null);
  };

  const handleAddVariant = () => {
    const newVariant: ModelVariant = {
      model_number: `MOD-${(formData.model_variants?.length || 0) + 1}`,
      model_name: "Variant",
      dimension_spec: "",
      pack_size: "1 Unit",
      accessories_included: "",
    };
    setFormData((prev) => ({
      ...prev,
      model_variants: [...(prev.model_variants || []), newVariant],
    }));
    setSaveSuccess(false);
  };

  const handleRemoveVariant = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      model_variants: (prev.model_variants || []).filter((_, i) => i !== index),
    }));
    setSaveSuccess(false);
  };

  const handleVariantChange = (
    index: number,
    field: keyof ModelVariant,
    value: string
  ) => {
    const updated = [...(formData.model_variants || [])];
    updated[index] = { ...updated[index], [field]: value };
    setFormData((prev) => ({
      ...prev,
      model_variants: updated,
    }));
    setSaveSuccess(false);
  };

  const persistPortalFields = async (): Promise<boolean> => {
    try {
      setSaveError(null);
      await updateMutation.mutateAsync({
        id: submission.id,
        device_family_name:
          formData.brand_name ||
          formData.generic_name ||
          (submission.regulatory_context?.device_family_name as string),
        regulatory_context: {
          ...(submission.regulatory_context || {}),
          is_sterile: formData.is_sterile,
          contains_software: formData.contains_software,
          contains_medicinal_substance: formData.contains_medicinal_substance,
          contains_animal_tissue: formData.contains_animal_tissue,
          portal_fields: formData,
        },
      });
      setSaveSuccess(true);
      return true;
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to save portal fields";
      setSaveError(msg);
      return false;
    }
  };

  const handleLockAndContinue = async () => {
    if (!currentPart) return;
    const saved = await persistPortalFields();
    if (!saved) return;

    setLockedPartIds((prev) =>
      prev.includes(currentPart.id) ? prev : [...prev, currentPart.id]
    );
    if (safeActiveIndex < subParts.length - 1) {
      setActivePartIndex(safeActiveIndex + 1);
    }
  };

  const handleJumpAndUnlock = (targetIndex: number) => {
    const target = subParts[targetIndex];
    if (!target) return;
    setLockedPartIds((prev) => prev.filter((id) => id !== target.id));
    setActivePartIndex(targetIndex);
  };

  const isPartVisible = (partId: PortalSubPart["id"]) =>
    viewMode === "ONE_PAGE" || currentPart?.id === partId;

  const renderSlotBadge = (slotId: string, label: string) => (
    <div
      key={slotId}
      className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/80 px-2.5 py-1 text-xs"
    >
      <span className="font-mono font-bold text-blue-700 bg-blue-100 px-1 rounded">
        Slot {slotId}
      </span>
      <span className="text-blue-900 font-medium text-[11px]">{label}</span>
      {onNavigateToSlot && (
        <button
          type="button"
          onClick={() => onNavigateToSlot(slotId)}
          className="text-blue-600 hover:text-blue-800 ml-0.5 inline-flex items-center"
          title={`Open Slot ${slotId}`}
        >
          <ExternalLink className="h-3 w-3" />
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-5 pb-12">
      {/* Top Banner + Split / All-on-One-Page View Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
            SUGAM Web-Form Details
          </span>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">
            {viewMode === "SPLIT" && currentPart
              ? `Part ${safeActiveIndex + 1} of ${subParts.length}: ${currentPart.title}`
              : "Application Particulars & Statutory Specifications"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {viewMode === "SPLIT" && currentPart
              ? currentPart.subtitle
              : "All applicable SUGAM portal fields displayed on one page."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {saveSuccess && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
          {saveError && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-700">
              <AlertCircle className="h-3.5 w-3.5" />
              {saveError}
            </span>
          )}

          {/* Split Steps | One Page Toggle */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => handleViewModeChange("SPLIT")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors ${
                viewMode === "SPLIT"
                  ? "bg-white text-blue-700 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Columns className="h-3.5 w-3.5" />
              <span>Split Steps</span>
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange("ONE_PAGE")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors ${
                viewMode === "ONE_PAGE"
                  ? "bg-white text-blue-700 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>All on One Page</span>
            </button>
          </div>

          {viewMode === "ONE_PAGE" && (
            <button
              type="button"
              onClick={persistPortalFields}
              disabled={updateMutation.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  <span>Save All Fields</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Sub-Part Progression Pills (Split Mode) */}
      {viewMode === "SPLIT" && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center gap-2 overflow-x-auto">
          {subParts.map((part, idx) => {
            const isLocked = lockedPartIds.includes(part.id);
            const isActive = idx === safeActiveIndex;
            return (
              <React.Fragment key={part.id}>
                <button
                  type="button"
                  onClick={() => handleJumpAndUnlock(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? "border-blue-600 bg-blue-50 text-blue-800"
                      : isLocked
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {isLocked ? (
                    <Lock className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                        isActive
                          ? "bg-blue-600 text-white"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {idx + 1}
                    </span>
                  )}
                  <span>{part.shortTitle}</span>
                </button>
                {idx < subParts.length - 1 && (
                  <span className="text-slate-300 text-xs select-none">-&gt;</span>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* PART 1: APPLICATION MODALITY & BHARATKOSH TREASURY */}
      {isPartVisible("treasury") && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-600" />
                <span>Part 1: Application Particulars &amp; Treasury Verification</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Government fee payment verification through NTRP Bharatkosh portal.
              </p>
            </div>
            {renderSlotBadge("2.0", "Fee Challan")}
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Filing Modality <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.filing_modality}
                onChange={(e) => handleFieldChange("filing_modality", e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="FRESH">Fresh Application</option>
                <option value="ENDORSEMENT">Endorsement / Model Addition</option>
                <option value="RETENTION">Retention / Licence Renewal</option>
                <option value="POST_APPROVAL_CHANGE">Post-Approval Change</option>
              </select>
              <p className="text-[11px] text-slate-400 mt-1">
                Must match Covering Letter pro-forma.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Bharatkosh Challan Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.bharatkosh_challan_no || ""}
                onChange={(e) =>
                  handleFieldChange("bharatkosh_challan_no", e.target.value)
                }
                placeholder="e.g. 0411260001234"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                NTRP transaction ID printed on receipt.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Payment Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={formData.payment_date || ""}
                onChange={(e) => handleFieldChange("payment_date", e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Date funds debited via Bharatkosh.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Statutory Fee Amount (INR) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={formData.fee_amount_inr || 0}
                onChange={(e) =>
                  handleFieldChange("fee_amount_inr", Number(e.target.value))
                }
                placeholder="e.g. 150000"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Statutory fee per Second Schedule.
              </p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Bank Reference / UTR Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.bank_reference_no || ""}
                onChange={(e) =>
                  handleFieldChange("bank_reference_no", e.target.value)
                }
                placeholder="e.g. SBIN00012345678"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Bank gateway confirmation reference.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* PART 2: LEGAL ENTITY & MANUFACTURING SITE DETAILS */}
      {isPartVisible("legal_site") && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Building className="h-4 w-4 text-blue-600" />
                <span>Part 2: Legal Entity &amp; Manufacturing Site Details</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isImport
                  ? "Authorized Indian Agent and Foreign Manufacturer particulars under Rule 34."
                  : "Domestic manufacturing site and approved technical staff under Rule 20 & 26."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isImport ? (
                <>
                  {renderSlotBadge("4.0", "Power of Attorney")}
                  {renderSlotBadge("5.0", "Wholesale Licence")}
                  {renderSlotBadge("9.0", "ISO 13485 QMS")}
                </>
              ) : (
                <>
                  {renderSlotBadge("6.2", "Personnel Organogram")}
                  {renderSlotBadge("6.4", "Premises Layout")}
                </>
              )}
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
            {isImport ? (
              <>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Authorized Indian Agent Legal Name{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.indian_agent_name || ""}
                    onChange={(e) =>
                      handleFieldChange("indian_agent_name", e.target.value)
                    }
                    placeholder="e.g. Apex Healthcare Private Limited"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Must match Form 20B/21B wholesale licence.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Wholesale Drug Licence Number{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.wholesale_licence_no || ""}
                    onChange={(e) =>
                      handleFieldChange("wholesale_licence_no", e.target.value)
                    }
                    placeholder="e.g. MH-MZ2-123456 / Form 20B"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Form 20B, 21B, or MD-42 registration.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Licence Validity / Retention Date{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.wholesale_licence_validity || ""}
                    onChange={(e) =>
                      handleFieldChange("wholesale_licence_validity", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Must be active for at least 6 months.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Power of Attorney Execution Date{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.poa_execution_date || ""}
                    onChange={(e) =>
                      handleFieldChange("poa_execution_date", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Notarized and apostilled execution date.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Legal Foreign Manufacturer Name{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.foreign_mfr_name || ""}
                    onChange={(e) =>
                      handleFieldChange("foreign_mfr_name", e.target.value)
                    }
                    placeholder="e.g. Medtronic Inc. / Boston Scientific Corp."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Must match Free Sale Certificate &amp; ISO 13485.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Country of Legal Manufacturer{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.foreign_mfr_country || ""}
                    onChange={(e) =>
                      handleFieldChange("foreign_mfr_country", e.target.value)
                    }
                    placeholder="e.g. United States, Germany, Japan"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Issuing country of Origin FSC.
                  </p>
                </div>

                <div className="md:col-span-2 lg:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Actual Manufacturing Site Physical Address{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={formData.foreign_site_address || ""}
                    onChange={(e) =>
                      handleFieldChange("foreign_site_address", e.target.value)
                    }
                    placeholder="Full street address, city, state, postal code, and country of the factory where the device is manufactured."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Must match ISO 13485 certificate scope address verbatim.
                  </p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Domestic Manufacturing Entity Name{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.domestic_mfr_name || ""}
                    onChange={(e) =>
                      handleFieldChange("domestic_mfr_name", e.target.value)
                    }
                    placeholder="e.g. Hindustan Meditech Devices Ltd."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Registered domestic corporate entity.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Total Certified Cleanroom Area (sq m){" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={formData.cleanroom_area_sqm || 0}
                    onChange={(e) =>
                      handleFieldChange("cleanroom_area_sqm", Number(e.target.value))
                    }
                    placeholder="e.g. 250"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    ISO Class 7 / Class 8 validated area.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Production In-Charge (Rule 26){" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.production_incharge_name || ""}
                    onChange={(e) =>
                      handleFieldChange("production_incharge_name", e.target.value)
                    }
                    placeholder="e.g. Dr. Rajesh Sharma, B.Pharm, 8 yrs exp"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Approved qualified production personnel.
                  </p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Quality Assurance In-Charge (Rule 26){" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.qa_incharge_name || ""}
                    onChange={(e) =>
                      handleFieldChange("qa_incharge_name", e.target.value)
                    }
                    placeholder="e.g. Anjali Nair, M.Sc Microbiology"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Independent QA head per MDR 2017.
                  </p>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Manufacturing Facility Physical Address{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={formData.mfg_premises_address || ""}
                    onChange={(e) =>
                      handleFieldChange("mfg_premises_address", e.target.value)
                    }
                    placeholder="Plot number, industrial estate, city, district, state, pin code."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Must match registered industrial land lease.
                  </p>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* PART 3: CORE DEVICE IDENTITY & SPECIFICATIONS */}
      {isPartVisible("device_specs") && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-600" />
                <span>Part 3: Core Device Identity &amp; Physical Specifications</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Statutory clinical indications, patient contact materials, shelf life, and storage requirements.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {renderSlotBadge("1.0", "Covering Letter")}
              {renderSlotBadge("10.1", "Executive Summary")}
              {renderSlotBadge("10.6.2", "Biocompatibility")}
            </div>
          </div>

          <div className="p-6 space-y-5 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Generic / Common Device Name{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.generic_name || ""}
                  onChange={(e) =>
                    handleFieldChange("generic_name", e.target.value)
                  }
                  placeholder="e.g. Coronary Drug-Eluting Stent"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Official CDSCO classified device nomenclature.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Brand / Proprietary Trade Name{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.brand_name || ""}
                  onChange={(e) => handleFieldChange("brand_name", e.target.value)}
                  placeholder="e.g. Xience Sierra / Promus Premier"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-semibold"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Commercial name on product carton artwork.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Claimed Shelf Life (Months){" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  value={formData.shelf_life_months || 36}
                  onChange={(e) =>
                    handleFieldChange("shelf_life_months", Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Substantiated by Slot 10.6.7 stability data.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Target Patient Population <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.intended_patient_population || ""}
                  onChange={(e) =>
                    handleFieldChange("intended_patient_population", e.target.value)
                  }
                  placeholder="e.g. Adult patients (18+ years)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Adult, pediatric, neonatal, or geriatric.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Target Anatomical Site / Tissue{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.anatomical_site || ""}
                  onChange={(e) =>
                    handleFieldChange("anatomical_site", e.target.value)
                  }
                  placeholder="e.g. Native coronary arteries, femoral bone"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Anatomical application site.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Temperature Range (°C) <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={formData.storage_temperature_min || 0}
                    onChange={(e) =>
                      handleFieldChange(
                        "storage_temperature_min",
                        Number(e.target.value)
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 text-center"
                  />
                  <span className="text-slate-400 font-bold">to</span>
                  <input
                    type="number"
                    value={formData.storage_temperature_max || 30}
                    onChange={(e) =>
                      handleFieldChange(
                        "storage_temperature_max",
                        Number(e.target.value)
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 text-center"
                  />
                  <span className="text-slate-500 font-medium">°C</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Matches packaging label markings.
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  Statutory Intended Use Statement{" "}
                  <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={formData.intended_use || ""}
                  onChange={(e) =>
                    handleFieldChange("intended_use", e.target.value)
                  }
                  placeholder="Detailed statutory clinical intended use as stated in the Instructions for Use (IFU)."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Must align verbatim with Slot 10.4 IFU booklet.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Material of Construction (MOC){" "}
                  <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={formData.material_of_construction || ""}
                  onChange={(e) =>
                    handleFieldChange("material_of_construction", e.target.value)
                  }
                  placeholder="e.g. Cobalt Chromium L605, Titanium Ti-6Al-4V ELI"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Must correspond to ISO 10993 in Slot 10.6.2.
                </p>
              </div>
            </div>

            {/* Subtle predicate adjustment expander (keeps irrelevant tech toggles hidden unless requested) */}
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowPredicateOverrides((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-blue-700 transition-colors"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>
                  {showPredicateOverrides
                    ? "Hide special attribute toggles"
                    : "Need to adjust device attributes (Sterile, Software, Drug, Animal Tissue)?"}
                </span>
              </button>

              {showPredicateOverrides && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.is_sterile)}
                      onChange={(e) =>
                        handleFieldChange("is_sterile", e.target.checked)
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Device is Supplied Sterile</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.contains_software)}
                      onChange={(e) =>
                        handleFieldChange("contains_software", e.target.checked)
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Includes Embedded Software / SaMD</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.contains_medicinal_substance)}
                      onChange={(e) =>
                        handleFieldChange(
                          "contains_medicinal_substance",
                          e.target.checked
                        )
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Contains Medicinal / Drug Component</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.contains_animal_tissue)}
                      onChange={(e) =>
                        handleFieldChange(
                          "contains_animal_tissue",
                          e.target.checked
                        )
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Contains Animal Origin Tissue</span>
                  </label>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* PART 4: MODEL MATRIX / VARIANT TABLE */}
      {isPartVisible("model_matrix") && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Cpu className="h-4 w-4 text-blue-600" />
                <span>Part 4: Model Matrix &amp; Product Variant Table</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Every model and catalogue number listed here must appear in the Free Sale Certificate and Covering Letter.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {renderSlotBadge("7.0", "Free Sale Certificate")}

              <button
                type="button"
                onClick={handleAddVariant}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Model Variant</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Model / Cat No.
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Variant Name
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Dimensional Specs
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Pack Size
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Accessories
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {(formData.model_variants || []).map((variant, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-slate-50/60 transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={variant.model_number}
                        onChange={(e) =>
                          handleVariantChange(idx, "model_number", e.target.value)
                        }
                        placeholder="e.g. MOD-101"
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-mono"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={variant.model_name}
                        onChange={(e) =>
                          handleVariantChange(idx, "model_name", e.target.value)
                        }
                        placeholder="e.g. Standard 2.5mm"
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={variant.dimension_spec}
                        onChange={(e) =>
                          handleVariantChange(
                            idx,
                            "dimension_spec",
                            e.target.value
                          )
                        }
                        placeholder="e.g. 2.5mm x 18mm"
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={variant.pack_size}
                        onChange={(e) =>
                          handleVariantChange(idx, "pack_size", e.target.value)
                        }
                        placeholder="e.g. 1 Unit / Box"
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <input
                        type="text"
                        value={variant.accessories_included || ""}
                        onChange={(e) =>
                          handleVariantChange(
                            idx,
                            "accessories_included",
                            e.target.value
                          )
                        }
                        placeholder="e.g. Guidewire, Dilator"
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(idx)}
                        disabled={(formData.model_variants?.length || 0) <= 1}
                        className="text-slate-400 hover:text-red-600 disabled:opacity-30 p-1"
                        title="Remove variant"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* PART 5 (CONDITIONAL): ONLY ACTIVE TECHNOLOGY & CLINICAL PREDICATES */}
      {hasActivePredicates && isPartVisible("tech_predicates") && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-600" />
              <span>Part 5: Conditional Technology &amp; Clinical Specifications</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing only sections activated by your product profile. Non-applicable technology rules stay hidden.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {formData.is_sterile && (
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Sterility &amp; Barrier Packaging
                  </span>
                  {renderSlotBadge("10.6.3", "Sterilization Validation")}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs border-t border-slate-100">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Sterilization Method
                    </label>
                    <select
                      value={formData.sterilization_method}
                      onChange={(e) =>
                        handleFieldChange("sterilization_method", e.target.value)
                      }
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    >
                      <option value="ETHYLENE_OXIDE">
                        Ethylene Oxide (EO Gas - ISO 11135)
                      </option>
                      <option value="GAMMA_IRRADIATION">
                        Gamma Irradiation (Cobalt-60 - ISO 11137)
                      </option>
                      <option value="ELECTRON_BEAM">
                        Electron Beam (E-Beam - ISO 11137)
                      </option>
                      <option value="STEAM_AUTOCLAVE">
                        Moist Heat / Steam (ISO 17665)
                      </option>
                      <option value="ASEPTIC_PROCESSING">
                        Aseptic Processing (ISO 13408)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Sterility Assurance Level (SAL)
                    </label>
                    <input
                      type="text"
                      value={formData.sterility_assurance_level || "10^-6"}
                      onChange={(e) =>
                        handleFieldChange(
                          "sterility_assurance_level",
                          e.target.value
                        )
                      }
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs font-mono"
                    />
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Statutory standard: 10^-6 SAL.
                    </p>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Sterile Barrier Packaging System
                    </label>
                    <input
                      type="text"
                      value={formData.packaging_barrier_system || ""}
                      onChange={(e) =>
                        handleFieldChange(
                          "packaging_barrier_system",
                          e.target.value
                        )
                      }
                      placeholder="e.g. Tyvek / Mylar heat-sealed pouch"
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {formData.contains_software && (
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Embedded Software / SaMD Lifecycle
                  </span>
                  {renderSlotBadge("10.6.4", "IEC 62304 Software File")}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs border-t border-slate-100">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Software Build Version
                    </label>
                    <input
                      type="text"
                      value={formData.software_version || ""}
                      onChange={(e) =>
                        handleFieldChange("software_version", e.target.value)
                      }
                      placeholder="e.g. v2.4.1 (Build 108)"
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      IEC 62304 Safety Classification
                    </label>
                    <select
                      value={formData.software_safety_class}
                      onChange={(e) =>
                        handleFieldChange("software_safety_class", e.target.value)
                      }
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    >
                      <option value="CLASS_A">
                        Class A: No injury or damage to health possible
                      </option>
                      <option value="CLASS_B">
                        Class B: Non-serious injury possible
                      </option>
                      <option value="CLASS_C">
                        Class C: Death or serious injury possible
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Cybersecurity Standard
                    </label>
                    <input
                      type="text"
                      value={formData.cybersecurity_standard_applied || ""}
                      onChange={(e) =>
                        handleFieldChange(
                          "cybersecurity_standard_applied",
                          e.target.value
                        )
                      }
                      placeholder="e.g. IEC 81001-5-1 / UL 2900"
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {formData.contains_medicinal_substance && (
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Medicinal / Drug-Device Combination
                  </span>
                  {renderSlotBadge("10.6.6", "Medicinal Substance Dossier")}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs border-t border-slate-100">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Active Drug INN Name
                    </label>
                    <input
                      type="text"
                      value={formData.drug_inn_name || ""}
                      onChange={(e) =>
                        handleFieldChange("drug_inn_name", e.target.value)
                      }
                      placeholder="e.g. Everolimus / Paclitaxel"
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Pharmacopoeial Standard
                    </label>
                    <select
                      value={formData.drug_pharmacopoeial_grade}
                      onChange={(e) =>
                        handleFieldChange(
                          "drug_pharmacopoeial_grade",
                          e.target.value
                        )
                      }
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    >
                      <option value="IP">Indian Pharmacopoeia (IP)</option>
                      <option value="USP">United States Pharmacopeia (USP)</option>
                      <option value="EP">European Pharmacopoeia (EP)</option>
                      <option value="BP">British Pharmacopoeia (BP)</option>
                      <option value="IN_HOUSE">
                        In-House Quality Specification
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Quantity per Unit
                    </label>
                    <input
                      type="text"
                      value={formData.drug_quantity_per_device || ""}
                      onChange={(e) =>
                        handleFieldChange(
                          "drug_quantity_per_device",
                          e.target.value
                        )
                      }
                      placeholder="e.g. 100 mcg / stent"
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {formData.contains_animal_tissue && (
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Animal Origin Tissue (ISO 22442 / TSE-BSE Control)
                  </span>
                  {renderSlotBadge("10.6.5", "Animal Tissue Risk File")}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs border-t border-slate-100">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Animal Species
                    </label>
                    <select
                      value={formData.animal_species}
                      onChange={(e) =>
                        handleFieldChange("animal_species", e.target.value)
                      }
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    >
                      <option value="BOVINE">Bovine (Cattle)</option>
                      <option value="PORCINE">Porcine (Pig)</option>
                      <option value="OVINE">Ovine (Sheep)</option>
                      <option value="EQUINE">Equine (Horse)</option>
                      <option value="AVIAN">Avian / Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Tissue Type Harvested
                    </label>
                    <input
                      type="text"
                      value={formData.tissue_type_harvested || ""}
                      onChange={(e) =>
                        handleFieldChange("tissue_type_harvested", e.target.value)
                      }
                      placeholder="e.g. Pericardium, Dermal Collagen"
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Geographical Origin
                    </label>
                    <input
                      type="text"
                      value={formData.geographical_origin_country || ""}
                      onChange={(e) =>
                        handleFieldChange(
                          "geographical_origin_country",
                          e.target.value
                        )
                      }
                      placeholder="e.g. Australia / New Zealand"
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {isIVD && (
              <div className="rounded-xl border border-purple-200 bg-purple-50/20 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="h-4 w-4 text-purple-600" />
                    <span className="text-xs font-bold text-slate-900">
                      In Vitro Diagnostic (IVD) Specific Parameters
                    </span>
                  </div>
                  {renderSlotBadge("8.5", "Analytical Performance Dossier")}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs border-t border-purple-100">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Target Analyte / Biomarker
                    </label>
                    <input
                      type="text"
                      value={formData.target_analyte || ""}
                      onChange={(e) =>
                        handleFieldChange("target_analyte", e.target.value)
                      }
                      placeholder="e.g. Hepatitis B Surface Antigen (HBsAg)"
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Methodology / Assay Principle
                    </label>
                    <select
                      value={formData.ivd_test_principle}
                      onChange={(e) =>
                        handleFieldChange("ivd_test_principle", e.target.value)
                      }
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    >
                      <option value="RAPID_LATERAL_FLOW">
                        Rapid Lateral Flow Immunochromatography
                      </option>
                      <option value="ELISA">
                        Enzyme-Linked Immunosorbent Assay (ELISA)
                      </option>
                      <option value="CLIA">
                        Chemiluminescent Immunoassay (CLIA)
                      </option>
                      <option value="REAL_TIME_RT_PCR">
                        Real-Time RT-PCR / Nucleic Acid Testing
                      </option>
                      <option value="FLOW_CYTOMETRY">Flow Cytometry</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Open-Vial / Working Stability (Days)
                    </label>
                    <input
                      type="number"
                      value={formData.open_vial_stability_days || 30}
                      onChange={(e) =>
                        handleFieldChange(
                          "open_vial_stability_days",
                          Number(e.target.value)
                        )
                      }
                      className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* FINAL PART: REVIEW & CONFIRM (Shown in Split Mode) */}
      {viewMode === "SPLIT" && currentPart?.id === "review" && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-emerald-600" />
                <span>Review &amp; Confirm All Portal Particulars</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Confirm summary details below. Click any step pill above to edit earlier answers.
              </p>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Application &amp; Treasury
              </div>
              <div className="font-semibold text-slate-900">
                {formData.filing_modality} Filing
              </div>
              <div className="text-slate-600">
                Challan: {formData.bharatkosh_challan_no || "Not entered yet"} • Fee: INR{" "}
                {Number(formData.fee_amount_inr || 0).toLocaleString()}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {isImport ? "Agent & Foreign Site" : "Domestic Mfg Site"}
              </div>
              <div className="font-semibold text-slate-900">
                {isImport
                  ? formData.foreign_mfr_name || "Foreign manufacturer not set"
                  : formData.domestic_mfr_name || "Domestic entity not set"}
              </div>
              <div className="text-slate-600">
                {isImport
                  ? `Agent: ${formData.indian_agent_name || "Not entered"}`
                  : `QA Head: ${formData.qa_incharge_name || "Not entered"}`}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Core Device Identity
              </div>
              <div className="font-semibold text-slate-900">
                {formData.brand_name || formData.generic_name || "Device name not set"}
              </div>
              <div className="text-slate-600">
                Shelf Life: {formData.shelf_life_months || 36} months • Storage:{" "}
                {formData.storage_temperature_min ?? 15}°C to{" "}
                {formData.storage_temperature_max ?? 30}°C
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Variants &amp; Activated Rules
              </div>
              <div className="font-semibold text-slate-900">
                {(formData.model_variants || []).length} Model Variant(s) listed
              </div>
              <div className="text-slate-600">
                {[
                  formData.is_sterile && "Sterile",
                  formData.contains_software && "Software/SaMD",
                  formData.contains_medicinal_substance && "Drug Component",
                  formData.contains_animal_tissue && "Animal Tissue",
                  isIVD && "IVD",
                ]
                  .filter(Boolean)
                  .join(" • ") || "Standard non-sterile device profile"}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Split-Mode Footer Navigation with Immediate Backend Save & Lock */}
      {viewMode === "SPLIT" && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={safeActiveIndex === 0 || updateMutation.isPending}
            onClick={() => handleJumpAndUnlock(safeActiveIndex - 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Unlock Previous</span>
          </button>

          <button
            type="button"
            onClick={handleLockAndContinue}
            disabled={updateMutation.isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            {updateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving &amp; Locking...</span>
              </>
            ) : safeActiveIndex < subParts.length - 1 ? (
              <>
                <Lock className="h-3.5 w-3.5" />
                <span>Save, Lock &amp; Continue</span>
                <ArrowRight className="h-4 w-4" />
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Save &amp; Confirm All Portal Fields</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
