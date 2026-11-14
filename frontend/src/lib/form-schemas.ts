import { z } from "zod";
import { Submission, SubmissionEntity } from "@/types/regulatory";

export interface EssentialPrinciplesClauseData {
  clause_id: string;
  number: string;
  title: string;
  applicable: boolean;
  method_of_conformity: string;
  identity_of_documents: string;
  justification?: string;
}

export const DEFAULT_ESSENTIAL_PRINCIPLES_CLAUSES: EssentialPrinciplesClauseData[] = [
  {
    clause_id: "1",
    number: "1",
    title: "General requirements - Safe design, construction, and clinical effectiveness",
    applicable: true,
    method_of_conformity: "ISO 13485:2016, ISO 14971:2019",
    identity_of_documents: "Risk Management File RMF-001, Design History File DHF-001",
    justification: "",
  },
  {
    clause_id: "2",
    number: "2",
    title: "Chemical, physical and biological properties (Material safety & biocompatibility)",
    applicable: true,
    method_of_conformity: "ISO 10993-1:2018, USP Class VI",
    identity_of_documents: "Biocompatibility Assessment Report BIO-2024-01",
    justification: "",
  },
  {
    clause_id: "3",
    number: "3",
    title: "Infection and microbial contamination (Sterility & packaging integrity)",
    applicable: true,
    method_of_conformity: "ISO 11135:2014, ISO 11607-1:2019",
    identity_of_documents: "Sterilization Validation Report STR-001, Packaging Integrity Report",
    justification: "",
  },
  {
    clause_id: "4",
    number: "4",
    title: "Manufacturing and environmental properties (Particle release, cleanroom control)",
    applicable: true,
    method_of_conformity: "ISO 14644-1:2015 Class 7 Cleanroom",
    identity_of_documents: "Cleanroom Validation & Particle Count Log CR-2024",
    justification: "",
  },
  {
    clause_id: "5",
    number: "5",
    title: "Devices with a measuring function (Accuracy & calibration limits)",
    applicable: false,
    method_of_conformity: "",
    identity_of_documents: "",
    justification: "Device has no diagnostic or therapeutic measuring function.",
  },
  {
    clause_id: "6",
    number: "6",
    title: "Protection against radiation (Ionizing and non-ionizing radiation safety)",
    applicable: false,
    method_of_conformity: "",
    identity_of_documents: "",
    justification: "Device does not emit or utilize ionizing or non-ionizing radiation.",
  },
  {
    clause_id: "7",
    number: "7",
    title: "Requirements for medical devices connected to or equipped with an energy source",
    applicable: false,
    method_of_conformity: "",
    identity_of_documents: "",
    justification: "Passive device not connected to or equipped with an electrical or external energy source.",
  },
  {
    clause_id: "8",
    number: "8",
    title: "Medical devices incorporating software and standalone software (SaMD)",
    applicable: false,
    method_of_conformity: "",
    identity_of_documents: "",
    justification: "Device contains no programmed logic, firmware, or standalone software.",
  },
  {
    clause_id: "9",
    number: "9",
    title: "Medical devices incorporating a substance considered to be a medicinal product",
    applicable: false,
    method_of_conformity: "",
    identity_of_documents: "",
    justification: "Device does not incorporate any drug, medicinal substance, or active pharmaceutical ingredient.",
  },
  {
    clause_id: "10",
    number: "10",
    title: "Medical devices incorporating materials of biological origin (Animal tissue/cells)",
    applicable: false,
    method_of_conformity: "",
    identity_of_documents: "",
    justification: "Synthetically manufactured without any tissues or derivatives of animal or human origin.",
  },
  {
    clause_id: "11",
    number: "11",
    title: "Protection against mechanical risks (Vibration, noise, structural integrity)",
    applicable: true,
    method_of_conformity: "ASTM F88, Tensile & Burst Pressure Tests",
    identity_of_documents: "Mechanical Safety Verification Report MECH-2024-01",
    justification: "",
  },
  {
    clause_id: "12",
    number: "12",
    title: "Protection against risks posed to patient by supplied energy or substances",
    applicable: false,
    method_of_conformity: "",
    identity_of_documents: "",
    justification: "Device does not supply energy, gases, or liquids to the patient body.",
  },
  {
    clause_id: "13",
    number: "13",
    title: "Protection against risks posed to patient for self-testing or self-administration",
    applicable: false,
    method_of_conformity: "",
    identity_of_documents: "",
    justification: "Restricted to qualified medical professionals in healthcare institutions.",
  },
  {
    clause_id: "14",
    number: "14",
    title: "Information supplied by the manufacturer (Statutory Labelling & IFU under Rule 44)",
    applicable: true,
    method_of_conformity: "ISO 15223-1:2021, CDSCO MDR 2017 Rule 44",
    identity_of_documents: "Artwork Spec ART-001, Instructions for Use IFU-001 Rev B",
    justification: "",
  },
  {
    clause_id: "15",
    number: "15",
    title: "Performance evaluation and clinical investigation (Clinical Evaluation Report)",
    applicable: true,
    method_of_conformity: "MDR 2017 Chapter VII, MEDDEV 2.7/1 Rev 4",
    identity_of_documents: "Clinical Evaluation Report CER-2024-V2",
    justification: "",
  },
];

export const coveringLetterSchema = z.object({
  letter_date: z.string().min(1, "Date is required"),
  subject: z.string().min(5, "Subject line is required"),
  signatory_name: z.string().min(2, "Signatory name is required"),
  signatory_designation: z.string().min(2, "Designation is required"),
  signatory_email: z.string().email("Valid email required").optional().or(z.literal("")),
  signatory_phone: z.string().optional().or(z.literal("")),
  enclosures_text: z.string().optional().or(z.literal("")),
});

export const clauseSchema = z.object({
  clause_id: z.string(),
  number: z.string(),
  title: z.string(),
  applicable: z.boolean(),
  method_of_conformity: z.string().optional().default(""),
  identity_of_documents: z.string().optional().default(""),
  justification: z.string().optional().default(""),
});

export const essentialPrinciplesSchema = z.object({
  clauses: z.array(clauseSchema),
  signatory_name: z.string().min(2, "Signatory name is required"),
  signatory_designation: z.string().min(2, "Signatory designation is required"),
});

export const declarationOfConformitySchema = z.object({
  declaration_date: z.string().min(1, "Date is required"),
  declaration_place: z.string().min(2, "Place is required"),
  standards_applied: z.string().min(5, "Standards applied is required (e.g. ISO 13485:2016)"),
  conformity_route: z.string().min(5, "Conformity route is required"),
  signatory_name: z.string().min(2, "Authorized signatory name is required"),
  signatory_title: z.string().min(2, "Signatory title is required"),
});

export const nonCommercialUndertakingSchema = z.object({
  purpose: z.string().min(3, "Purpose is required"),
  quantity: z.string().min(1, "Quantity / Samples count is required"),
  target_lab_or_institution: z.string().min(3, "Testing laboratory or institution is required"),
  undertaking_text: z.string().min(10, "Declaration text is required"),
  signatory_name: z.string().min(2, "Signatory name is required"),
  signatory_designation: z.string().min(2, "Designation is required"),
});

export const fifthScheduleUndertakingSchema = z.object({
  qms_standard: z.string().min(3, "QMS Standard is required"),
  compliance_statement: z.string().min(10, "Compliance declaration is required"),
  signatory_name: z.string().min(2, "Signatory name is required"),
  signatory_designation: z.string().min(2, "Designation is required"),
});

export const feeChallanSchema = z.object({
  bharatkosh_challan_no: z.string().min(5, "BharatKosh Challan No is required"),
  payment_date: z.string().min(1, "Payment date is required"),
  fee_amount_inr: z.coerce.number().positive("Fee amount must be greater than zero"),
  bank_reference_no: z.string().optional().or(z.literal("")),
  head_of_account: z.string().min(5, "Accounting classification code is required"),
  ddo_code: z.string().min(2, "DDO Code is required"),
  pao_code: z.string().min(2, "PAO Code is required"),
  signatory_name: z.string().min(2, "Signatory name is required"),
});

export const powerOfAttorneySchema = z.object({
  execution_date: z.string().min(1, "Execution date is required"),
  execution_place: z.string().min(2, "Execution place/city is required"),
  notary_name: z.string().optional().or(z.literal("")),
  notary_registration_no: z.string().optional().or(z.literal("")),
  authorized_signatory_manufacturer: z.string().min(2, "Manufacturer signatory is required"),
  authorized_signatory_agent: z.string().min(2, "Indian agent signatory is required"),
});

export const genericFormSchema = z.object({
  signatory_name: z.string().min(2, "Signatory name is required"),
  signatory_designation: z.string().min(2, "Designation is required"),
  notes: z.string().optional().or(z.literal("")),
});

export type CoveringLetterFormData = z.infer<typeof coveringLetterSchema>;
export type EssentialPrinciplesFormData = z.infer<typeof essentialPrinciplesSchema>;
export type DeclarationOfConformityFormData = z.infer<typeof declarationOfConformitySchema>;
export type NonCommercialUndertakingFormData = z.infer<typeof nonCommercialUndertakingSchema>;
export type FifthScheduleUndertakingFormData = z.infer<typeof fifthScheduleUndertakingSchema>;
export type FeeChallanFormData = z.infer<typeof feeChallanSchema>;
export type PowerOfAttorneyFormData = z.infer<typeof powerOfAttorneySchema>;
export type GenericFormData = z.infer<typeof genericFormSchema>;

export function getSchemaForTemplate(templateKey?: string | null) {
  switch (templateKey) {
    case "covering_letter":
      return coveringLetterSchema;
    case "essential_principles":
      return essentialPrinciplesSchema;
    case "declaration_of_conformity":
      return declarationOfConformitySchema;
    case "non_commercial_undertaking":
      return nonCommercialUndertakingSchema;
    case "fifth_schedule_undertaking":
      return fifthScheduleUndertakingSchema;
    case "tr6_fee_challan_summary":
      return feeChallanSchema;
    case "power_of_attorney_proforma":
      return powerOfAttorneySchema;
    default:
      return genericFormSchema;
  }
}

export function getDefaultFormValues(
  templateKey: string | null | undefined,
  submission: Submission,
  entity: SubmissionEntity
): Record<string, unknown> {
  const existing = (entity.form_values as Record<string, unknown>) || {};
  const portalFields = (submission.regulatory_context?.portal_fields || {}) as Record<string, unknown>;
  const today = new Date().toISOString().split("T")[0];

  const defaultSignatory =
    (portalFields.qa_incharge_name as string) ||
    (portalFields.production_incharge_name as string) ||
    (portalFields.indian_agent_name as string) ||
    "Authorized Signatory";

  const defaultDesignation = "Authorized Regulatory Signatory";

  switch (templateKey) {
    case "covering_letter":
      return {
        letter_date: existing.letter_date || today,
        subject:
          existing.subject ||
          `Application for grant of ${
            submission.filing_modality === "RENEWAL" ? "Renewal of " : ""
          }Licence under Medical Device Rules, 2017 for ${
            portalFields.brand_name || portalFields.generic_name || "Medical Device"
          }`,
        signatory_name: existing.signatory_name || defaultSignatory,
        signatory_designation: existing.signatory_designation || defaultDesignation,
        signatory_email: existing.signatory_email || "",
        signatory_phone: existing.signatory_phone || "",
        enclosures_text: existing.enclosures_text || "",
      };

    case "essential_principles": {
      const existingClauses = (existing.clauses as EssentialPrinciplesClauseData[]) || [];
      const clauses =
        existingClauses.length === DEFAULT_ESSENTIAL_PRINCIPLES_CLAUSES.length
          ? existingClauses
          : DEFAULT_ESSENTIAL_PRINCIPLES_CLAUSES;

      return {
        clauses,
        signatory_name: existing.signatory_name || defaultSignatory,
        signatory_designation: existing.signatory_designation || defaultDesignation,
      };
    }

    case "declaration_of_conformity":
      return {
        declaration_date: existing.declaration_date || today,
        declaration_place:
          existing.declaration_place ||
          (portalFields.foreign_mfr_country as string) ||
          "New Delhi, India",
        standards_applied:
          existing.standards_applied ||
          "ISO 13485:2016, ISO 14971:2019, IEC 60601-1:2020, ISO 10993-1:2018",
        conformity_route:
          existing.conformity_route ||
          "Fourth Schedule Part I & Appendix II of Medical Device Rules, 2017",
        signatory_name: existing.signatory_name || defaultSignatory,
        signatory_title: existing.signatory_title || defaultDesignation,
      };

    case "non_commercial_undertaking":
      return {
        purpose:
          existing.purpose ||
          "Testing, Laboratory Evaluation, and CDSCO Regulatory Licence Application",
        quantity: existing.quantity || "5 Units",
        target_lab_or_institution:
          existing.target_lab_or_institution ||
          "Central Drugs Testing Laboratory (CDTL) / NIB / Approved Government Testing Laboratory",
        undertaking_text:
          existing.undertaking_text ||
          "We hereby solemnly undertake that the quantities of the device specified herein are intended exclusively for testing, evaluation, or demonstration purposes and will not under any circumstance be commercialized or sold in the Indian market.",
        signatory_name: existing.signatory_name || defaultSignatory,
        signatory_designation: existing.signatory_designation || defaultDesignation,
      };

    case "fifth_schedule_undertaking":
      return {
        qms_standard:
          existing.qms_standard ||
          "Medical Device Rules 2017 Fifth Schedule (Quality Management System) & ISO 13485:2016",
        compliance_statement:
          existing.compliance_statement ||
          "We solemnly declare and undertake that our manufacturing facility complies fully with the Quality Management System specified in the Fifth Schedule of the Medical Device Rules, 2017, and standard operating procedures are enforced for all manufacturing, testing, and packaging operations.",
        signatory_name: existing.signatory_name || defaultSignatory,
        signatory_designation: existing.signatory_designation || defaultDesignation,
      };

    case "tr6_fee_challan_summary":
      return {
        bharatkosh_challan_no:
          existing.bharatkosh_challan_no ||
          (portalFields.bharatkosh_challan_no as string) ||
          "",
        payment_date:
          existing.payment_date ||
          (portalFields.payment_date as string) ||
          today,
        fee_amount_inr:
          existing.fee_amount_inr ||
          (portalFields.fee_amount_inr as number) ||
          250000,
        bank_reference_no:
          existing.bank_reference_no ||
          (portalFields.bank_reference_no as string) ||
          "",
        head_of_account:
          existing.head_of_account || "0210041040100 (Medical and Public Health)",
        ddo_code: existing.ddo_code || "202071 (CDSCO HQ DDO)",
        pao_code: existing.pao_code || "021004 (PAO Health & Family Welfare)",
        signatory_name: existing.signatory_name || defaultSignatory,
      };

    case "power_of_attorney_proforma":
      return {
        execution_date:
          existing.execution_date ||
          (portalFields.poa_execution_date as string) ||
          today,
        execution_place:
          existing.execution_place ||
          (portalFields.foreign_mfr_country as string) ||
          "New Delhi",
        notary_name: existing.notary_name || "Public Notary",
        notary_registration_no: existing.notary_registration_no || "NOT-REG-2024",
        authorized_signatory_manufacturer:
          existing.authorized_signatory_manufacturer ||
          (portalFields.foreign_mfr_name as string) ||
          "Managing Director (Manufacturer)",
        authorized_signatory_agent:
          existing.authorized_signatory_agent ||
          (portalFields.indian_agent_name as string) ||
          "Authorized Indian Agent Signatory",
      };

    default:
      return {
        signatory_name: existing.signatory_name || defaultSignatory,
        signatory_designation: existing.signatory_designation || defaultDesignation,
        notes: existing.notes || "",
      };
  }
}
