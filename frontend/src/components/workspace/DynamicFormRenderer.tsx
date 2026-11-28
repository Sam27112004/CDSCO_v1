"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useForm, useFieldArray, Resolver, FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  FileText,
  Sparkles,
  Download,
  Eye,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Shield,
  Lock,
  ArrowLeft,
  ArrowRight,
  Columns,
  List,
} from "lucide-react";
import {
  Submission,
  SubmissionEntity,
  SlotGenerateResponse,
} from "@/types/regulatory";
import {
  getSchemaForTemplate,
  getDefaultFormValues,
  DEFAULT_ESSENTIAL_PRINCIPLES_CLAUSES,
  EssentialPrinciplesClauseData,
} from "@/lib/form-schemas";
import { useGenerateSlotDocument } from "@/hooks/useSlotGeneration";
import { PdfViewerModal } from "./PdfViewerModal";

const VIEW_MODE_STORAGE_KEY = "cdsco_form_view_mode";

interface DynamicFormValues {
  clauses?: EssentialPrinciplesClauseData[];
  signatory_name?: string;
  signatory_designation?: string;
  signatory_title?: string;
  signatory_email?: string;
  signatory_phone?: string;
  letter_date?: string;
  subject?: string;
  enclosures_text?: string;
  declaration_date?: string;
  declaration_place?: string;
  standards_applied?: string;
  conformity_route?: string;
  purpose?: string;
  quantity?: string;
  target_lab_or_institution?: string;
  undertaking_text?: string;
  qms_standard?: string;
  compliance_statement?: string;
  bharatkosh_challan_no?: string;
  payment_date?: string;
  fee_amount_inr?: number;
  bank_reference_no?: string;
  head_of_account?: string;
  ddo_code?: string;
  pao_code?: string;
  execution_date?: string;
  execution_place?: string;
  notary_name?: string;
  notary_registration_no?: string;
  authorized_signatory_manufacturer?: string;
  authorized_signatory_agent?: string;
  notes?: string;
}

interface SubPartDefinition {
  id: string;
  title: string;
  fields: Array<FieldPath<DynamicFormValues>>;
}

function getSubPartsForTemplate(templateKey: string): SubPartDefinition[] {
  switch (templateKey) {
    case "covering_letter":
      return [
        { id: "letter", title: "Letter & Subject", fields: ["letter_date", "subject"] },
        {
          id: "signatory",
          title: "Signatory Details",
          fields: ["signatory_name", "signatory_designation", "signatory_email", "signatory_phone"],
        },
        { id: "enclosures", title: "Enclosures & Generate", fields: ["enclosures_text"] },
      ];
    case "essential_principles":
      return [
        { id: "ep_1_5", title: "Clauses 1–5 (General)", fields: ["clauses"] },
        { id: "ep_6_10", title: "Clauses 6–10 (Special)", fields: ["clauses"] },
        { id: "ep_11_15", title: "Clauses 11–15 (Clinical)", fields: ["clauses"] },
        { id: "ep_sign", title: "Signatory & Generate", fields: ["signatory_name", "signatory_designation"] },
      ];
    case "declaration_of_conformity":
      return [
        { id: "doc_exec", title: "Execution Details", fields: ["declaration_date", "declaration_place"] },
        { id: "doc_std", title: "Conformity & Standards", fields: ["conformity_route", "standards_applied"] },
        { id: "doc_sign", title: "Signatory & Generate", fields: ["signatory_name", "signatory_title"] },
      ];
    case "non_commercial_undertaking":
      return [
        {
          id: "ncu_batch",
          title: "Test Batch Purpose",
          fields: ["purpose", "quantity", "target_lab_or_institution"],
        },
        { id: "ncu_stmt", title: "Declaration Statement", fields: ["undertaking_text"] },
        { id: "ncu_sign", title: "Signatory & Generate", fields: ["signatory_name", "signatory_designation"] },
      ];
    case "fifth_schedule_undertaking":
      return [
        { id: "fs_qms", title: "QMS Commitment", fields: ["qms_standard", "compliance_statement"] },
        { id: "fs_sign", title: "Signatory & Generate", fields: ["signatory_name", "signatory_designation"] },
      ];
    case "tr6_fee_challan_summary":
      return [
        {
          id: "tr6_pay",
          title: "Challan & Fee",
          fields: ["bharatkosh_challan_no", "payment_date", "fee_amount_inr", "bank_reference_no"],
        },
        { id: "tr6_codes", title: "Treasury Codes", fields: ["head_of_account", "ddo_code", "pao_code"] },
        { id: "tr6_sign", title: "Signatory & Generate", fields: ["signatory_name"] },
      ];
    case "power_of_attorney_proforma":
      return [
        { id: "poa_exec", title: "Execution Details", fields: ["execution_date", "execution_place"] },
        { id: "poa_notary", title: "Notary Attestation", fields: ["notary_name", "notary_registration_no"] },
        {
          id: "poa_sign",
          title: "Dual Signatories & Generate",
          fields: ["authorized_signatory_manufacturer", "authorized_signatory_agent"],
        },
      ];
    default:
      return [
        { id: "gen_sign", title: "Signatory", fields: ["signatory_name", "signatory_designation"] },
        { id: "gen_notes", title: "Notes & Generate", fields: ["notes"] },
      ];
  }
}

interface DynamicFormRendererProps {
  submission: Submission;
  entity: SubmissionEntity;
  onGenerationComplete?: (result: SlotGenerateResponse) => void;
}

export function DynamicFormRenderer({
  submission,
  entity,
  onGenerationComplete,
}: DynamicFormRendererProps) {
  const generateMutation = useGenerateSlotDocument();
  const [generationResult, setGenerationResult] = useState<SlotGenerateResponse | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Split Steps (Default) vs All on One Page toggle (persisted)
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

  const templateKey =
    entity.template_key ||
    (entity.form_values?.template_key as string) ||
    "covering_letter";

  const subParts = useMemo(() => getSubPartsForTemplate(templateKey), [templateKey]);
  const [activePartIndex, setActivePartIndex] = useState<number>(0);
  const [lockedParts, setLockedParts] = useState<number[]>([]);

  const schema = getSchemaForTemplate(templateKey);
  const defaultValues = getDefaultFormValues(templateKey, submission, entity);

  const {
    register,
    control,
    trigger,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<DynamicFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<DynamicFormValues>,
    defaultValues,
  });

  // Reset form and stepper whenever slot changes
  useEffect(() => {
    reset(getDefaultFormValues(templateKey, submission, entity));
    setGenerationResult(null);
    setActivePartIndex(0);
    setLockedParts([]);
  }, [entity, templateKey, submission, reset]);

  const { fields: clauseFields } = useFieldArray({
    control,
    name: "clauses",
  });

  const watchedClauses = watch("clauses");
  const applicableClauseCount = useMemo(() => {
    if (!watchedClauses) return 0;
    return watchedClauses.filter((c) => c?.applicable).length;
  }, [watchedClauses]);

  const handleLockAndAdvance = async () => {
    const currentPart = subParts[activePartIndex];
    if (!currentPart) return;

    const isValid =
      currentPart.fields.length === 0
        ? true
        : await trigger(currentPart.fields, { shouldFocus: true });

    if (!isValid) return;

    setLockedParts((prev) =>
      prev.includes(activePartIndex) ? prev : [...prev, activePartIndex]
    );
    if (activePartIndex < subParts.length - 1) {
      setActivePartIndex(activePartIndex + 1);
    }
  };

  const handleUnlockAndJump = (idx: number) => {
    setLockedParts((prev) => prev.filter((p) => p < idx));
    setActivePartIndex(idx);
  };

  const onSubmit = async (values: DynamicFormValues) => {
    try {
      const response = await generateMutation.mutateAsync({
        submissionId: submission.id,
        slotId: entity.slot_id,
        payload: {
          template_key: templateKey,
          form_values: values as unknown as Record<string, unknown>,
        },
      });
      setLockedParts(subParts.map((_, i) => i));
      setGenerationResult(response);
      if (onGenerationComplete) {
        onGenerationComplete(response);
      }
    } catch (err) {
      console.error("Slot document generation failed:", err);
    }
  };

  const getTemplateDisplayName = (key: string) => {
    switch (key) {
      case "covering_letter":
        return "Statutory Covering Letter";
      case "essential_principles":
        return "Essential Principles Checklist (Appendix II)";
      case "declaration_of_conformity":
        return "Declaration of Conformity";
      case "non_commercial_undertaking":
        return "Non-Commercial Use Undertaking";
      case "fifth_schedule_undertaking":
        return "Fifth Schedule QMS Undertaking";
      case "tr6_fee_challan_summary":
        return "TR-6 BharatKosh Fee Summary";
      case "power_of_attorney_proforma":
        return "Power of Attorney Pro-Forma (.docx)";
      default:
        return "Guided Document Generator";
    }
  };

  const isPartVisible = (index: number) =>
    viewMode === "ONE_PAGE" || activePartIndex === index;

  const renderClauseBatch = (startIndex: number, endIndex: number) => (
    <div className="space-y-3">
      {clauseFields.slice(startIndex, endIndex).map((field, offset) => {
        const index = startIndex + offset;
        const clauseTitle =
          DEFAULT_ESSENTIAL_PRINCIPLES_CLAUSES[index]?.title || `Clause ${index + 1}`;
        const isApplicable = watchedClauses?.[index]?.applicable ?? true;

        return (
          <div
            key={field.id}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 font-mono">
                  {index + 1}
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">{clauseTitle}</p>
                  <input type="hidden" {...register(`clauses.${index}.clause_id`)} />
                  <input type="hidden" {...register(`clauses.${index}.number`)} />
                  <input type="hidden" {...register(`clauses.${index}.title`)} />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
                <input
                  type="checkbox"
                  {...register(`clauses.${index}.applicable`)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs font-semibold text-slate-700">Applicable</span>
              </label>
            </div>

            {isApplicable ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Standard / Method Applied
                  </label>
                  <input
                    type="text"
                    {...register(`clauses.${index}.method_of_conformity`)}
                    placeholder="e.g., ISO 13485:2016"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Supporting Report / Document
                  </label>
                  <input
                    type="text"
                    {...register(`clauses.${index}.identity_of_documents`)}
                    placeholder="e.g., Test Report TR-2024-01"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Reason Not Applicable
                </label>
                <input
                  type="text"
                  {...register(`clauses.${index}.justification`)}
                  placeholder="Brief justification why this clause does not apply..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const isLastPart = activePartIndex === subParts.length - 1;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-5 space-y-5">
      {/* Header + Split Steps / All on One Page View Mode Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 border border-blue-200">
              <Sparkles className="h-3 w-3" />
              Guided Generator
            </span>
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
              {templateKey === "power_of_attorney_proforma" ? "DOCX" : "A4 PDF"}
            </span>
          </div>
          <h3 className="text-sm font-bold text-slate-900 mt-1">
            {getTemplateDisplayName(templateKey)}
          </h3>
        </div>

        {/* View Mode Switcher */}
        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => handleViewModeChange("SPLIT")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
              viewMode === "SPLIT"
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Columns className="h-3.5 w-3.5" />
            <span>Split Steps</span>
          </button>
          <button
            type="button"
            onClick={() => handleViewModeChange("ONE_PAGE")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
              viewMode === "ONE_PAGE"
                ? "bg-blue-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>All on One Page</span>
          </button>
        </div>
      </div>

      {/* Sub-Part Progress Pills (Shown in Split Mode) */}
      {viewMode === "SPLIT" && (
        <div className="flex flex-wrap items-center gap-2">
          {subParts.map((part, idx) => {
            const isLocked = lockedParts.includes(idx);
            const isActive = activePartIndex === idx;
            const canClick = isLocked || idx <= activePartIndex;

            return (
              <button
                key={part.id}
                type="button"
                disabled={!canClick}
                onClick={() => {
                  if (canClick) handleUnlockAndJump(idx);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                  isActive
                    ? "border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600/20"
                    : isLocked
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    : "border-slate-200 bg-white text-slate-400 cursor-not-allowed"
                }`}
              >
                {isLocked ? (
                  <Lock className="h-3 w-3 text-emerald-600" />
                ) : (
                  <span className="font-mono text-[10px]">{idx + 1}.</span>
                )}
                <span>{part.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Generation Success Notification Banner */}
      {generationResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-emerald-600 p-2 text-white">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-emerald-950">
                  Document Compiled and Linked
                </h4>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-emerald-700">
                  <span className="font-mono bg-white/80 px-2 py-0.5 rounded border border-emerald-200">
                    {generationResult.original_filename}
                  </span>
                  <span>•</span>
                  <span>{Math.round(generationResult.file_size_bytes / 1024)} KB</span>
                  <span>•</span>
                  <span>
                    {generationResult.page_count}{" "}
                    {generationResult.page_count === 1 ? "page" : "pages"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {generationResult.mime_type === "application/pdf" && (
                <button
                  type="button"
                  onClick={() => setIsPreviewOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Preview</span>
                </button>
              )}
              <a
                href={generationResult.download_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Generation Error Alert */}
      {generateMutation.isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-red-900">Document Generation Failed</h4>
            <p className="text-xs text-red-700 mt-0.5">
              {generateMutation.error?.message ||
                "An unexpected error occurred during document compilation."}
            </p>
          </div>
        </div>
      )}

      {/* Guided Questionnaire Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* ================= COVERING LETTER ================= */}
        {templateKey === "covering_letter" && (
          <>
            <div className={isPartVisible(0) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 1: Letter Date &amp; Subject
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Letter Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    {...register("letter_date")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.letter_date && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.letter_date.message)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject Line <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("subject")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.subject && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.subject.message)}</p>
                  )}
                </div>
              </div>
            </div>

            <div className={isPartVisible(1) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 2: Who is Signing This Letter?
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Authorized Signatory Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_name")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.signatory_name && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.signatory_name.message)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Designation <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_designation")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.signatory_designation && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.signatory_designation.message)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    {...register("signatory_email")}
                    placeholder="regulatory@company.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    {...register("signatory_phone")}
                    placeholder="+91-XXXXXXXXXX"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className={isPartVisible(2) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 3: Additional Enclosures &amp; Final Draft
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Additional Enclosures or Notes (Optional)
                </label>
                <textarea
                  rows={3}
                  {...register("enclosures_text")}
                  placeholder="List any extra enclosures attached with this covering letter..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </>
        )}

        {/* ================= ESSENTIAL PRINCIPLES ================= */}
        {templateKey === "essential_principles" && (
          <>
            <div className={isPartVisible(0) ? "space-y-3" : "hidden"}>
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-900 flex items-center gap-2">
                <Shield className="h-4 w-4 text-blue-600 shrink-0" />
                <span>
                  <strong>Clauses 1–5 of 15:</strong> General safety, biocompatibility, sterility, and measuring properties.
                </span>
              </div>
              {renderClauseBatch(0, 5)}
            </div>

            <div className={isPartVisible(1) ? "space-y-3" : "hidden"}>
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-900 flex items-center gap-2">
                <Shield className="h-4 w-4 text-blue-600 shrink-0" />
                <span>
                  <strong>Clauses 6–10 of 15:</strong> Radiation, active power sources, software/AI, drug, and animal tissues.
                </span>
              </div>
              {renderClauseBatch(5, 10)}
            </div>

            <div className={isPartVisible(2) ? "space-y-3" : "hidden"}>
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-900 flex items-center gap-2">
                <Shield className="h-4 w-4 text-blue-600 shrink-0" />
                <span>
                  <strong>Clauses 11–15 of 15:</strong> Mechanical risks, self-testing, labelling (IFU), and clinical evaluation.
                </span>
              </div>
              {renderClauseBatch(10, 15)}
            </div>

            <div className={isPartVisible(3) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 4: Final Signatory &amp; Summary ({applicableClauseCount}/15 Applicable Clauses)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_name")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.signatory_name && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.signatory_name.message)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Designation <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_designation")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.signatory_designation && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.signatory_designation.message)}</p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= DECLARATION OF CONFORMITY ================= */}
        {templateKey === "declaration_of_conformity" && (
          <>
            <div className={isPartVisible(0) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 1: Execution Date &amp; Place
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Declaration Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    {...register("declaration_date")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.declaration_date && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.declaration_date.message)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Place of Execution <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("declaration_place")}
                    placeholder="e.g. Zurich, Switzerland"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.declaration_place && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.declaration_place.message)}</p>
                  )}
                </div>
              </div>
            </div>

            <div className={isPartVisible(1) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 2: Conformity Route &amp; Harmonized Standards
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Conformity Assessment Route <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("conformity_route")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
                {errors.conformity_route && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.conformity_route.message)}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Standards Applied <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  {...register("standards_applied")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
                {errors.standards_applied && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.standards_applied.message)}</p>
                )}
              </div>
            </div>

            <div className={isPartVisible(2) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 3: Authorized Signatory
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Authorized Signatory Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_name")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.signatory_name && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.signatory_name.message)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_title")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.signatory_title && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.signatory_title.message)}</p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= NON-COMMERCIAL UNDERTAKING ================= */}
        {templateKey === "non_commercial_undertaking" && (
          <>
            <div className={isPartVisible(0) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 1: Purpose &amp; Sample Batch Size
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Purpose of Test Batch <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("purpose")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.purpose && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.purpose.message)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantity / Samples <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("quantity")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.quantity && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.quantity.message)}</p>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Testing Lab or Institution <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("target_lab_or_institution")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
                {errors.target_lab_or_institution && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.target_lab_or_institution.message)}</p>
                )}
              </div>
            </div>

            <div className={isPartVisible(1) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 2: Non-Commercial Declaration Statement
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Undertaking Statement <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  {...register("undertaking_text")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
                {errors.undertaking_text && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.undertaking_text.message)}</p>
                )}
              </div>
            </div>

            <div className={isPartVisible(2) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 3: Authorized Signatory
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_name")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Designation <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_designation")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= FIFTH SCHEDULE UNDERTAKING ================= */}
        {templateKey === "fifth_schedule_undertaking" && (
          <>
            <div className={isPartVisible(0) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 1: Quality Management System Commitment
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  QMS Standard <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("qms_standard")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Compliance Commitment Declaration <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  {...register("compliance_statement")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className={isPartVisible(1) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 2: Authorized Signatory
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_name")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Designation <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_designation")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= TR-6 FEE CHALLAN SUMMARY ================= */}
        {templateKey === "tr6_fee_challan_summary" && (
          <>
            <div className={isPartVisible(0) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 1: BharatKosh Payment &amp; Amount
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    BharatKosh Challan Reference No <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("bharatkosh_challan_no")}
                    placeholder="BK-2026-XXXXXX"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.bharatkosh_challan_no && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.bharatkosh_challan_no.message)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    {...register("payment_date")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Statutory Fee Amount (INR) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    {...register("fee_amount_inr")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  {errors.fee_amount_inr && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.fee_amount_inr.message)}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bank Reference / UTR Number
                  </label>
                  <input
                    type="text"
                    {...register("bank_reference_no")}
                    placeholder="UTR-XXXX-XXXX"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className={isPartVisible(1) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 2: Treasury Accounting Classification
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Accounting Head <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("head_of_account")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    DDO Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("ddo_code")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PAO Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("pao_code")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className={isPartVisible(2) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 3: Authorized Signatory
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Signatory Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_name")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </>
        )}

        {/* ================= POWER OF ATTORNEY PRO-FORMA ================= */}
        {templateKey === "power_of_attorney_proforma" && (
          <>
            <div className={isPartVisible(0) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 flex items-start gap-2">
                <FileText className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Generates a Word (.docx) pro-forma formatted with a 2.5-inch top margin for First Schedule non-judicial stamp paper or apostille execution.
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Execution Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    {...register("execution_date")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Execution City / Place <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("execution_place")}
                    placeholder="e.g. Frankfurt, Germany"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className={isPartVisible(1) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 2: Notary Attestation (Optional)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Notary Public Name
                  </label>
                  <input
                    type="text"
                    {...register("notary_name")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Notary Registration Number
                  </label>
                  <input
                    type="text"
                    {...register("notary_registration_no")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className={isPartVisible(2) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Part 3: Dual Signatories
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Manufacturer Signatory Name &amp; Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("authorized_signatory_manufacturer")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Authorized Indian Agent Signatory <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("authorized_signatory_agent")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* ================= GENERIC FALLBACK FORM ================= */}
        {![
          "covering_letter",
          "essential_principles",
          "declaration_of_conformity",
          "non_commercial_undertaking",
          "fifth_schedule_undertaking",
          "tr6_fee_challan_summary",
          "power_of_attorney_proforma",
        ].includes(templateKey) && (
          <>
            <div className={isPartVisible(0) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_name")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signatory Designation <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("signatory_designation")}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className={isPartVisible(1) ? "space-y-4 rounded-xl border border-slate-200 bg-white p-4" : "hidden"}>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={3}
                  {...register("notes")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </>
        )}

        {/* Action Controls Footer: Lock & Advance OR Generate */}
        <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap">
          {viewMode === "SPLIT" && activePartIndex > 0 ? (
            <button
              type="button"
              onClick={() => handleUnlockAndJump(activePartIndex - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Edit Part {activePartIndex}</span>
            </button>
          ) : (
            <div className="text-[11px] text-slate-500">
              {viewMode === "SPLIT"
                ? `Part ${activePartIndex + 1} of ${subParts.length} • Answers lock step by step`
                : "One-Page Mode • All sections visible"}
            </div>
          )}

          {viewMode === "SPLIT" && !isLastPart ? (
            <button
              type="button"
              onClick={handleLockAndAdvance}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
            >
              <span>Save, Lock &amp; Continue</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={generateMutation.isPending || isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50 transition-all cursor-pointer"
            >
              {generateMutation.isPending || isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Compiling Document...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Lock &amp; Generate Document</span>
                </>
              )}
            </button>
          )}
        </div>
      </form>

      {/* In-Browser PDF.js Viewer Modal */}
      {generationResult && isPreviewOpen && (
        <PdfViewerModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          documentId={generationResult.document_id}
          documentTitle={generationResult.slot_title}
          originalFilename={generationResult.original_filename}
          fileSizeBytes={generationResult.file_size_bytes}
          pageCount={generationResult.page_count}
          sha256={generationResult.sha256_hash}
          slotId={generationResult.slot_id}
        />
      )}
    </div>
  );
}
