"use client";

import React, { useState, useEffect } from "react";
import { useForm, useFieldArray, Resolver } from "react-hook-form";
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
  HelpCircle,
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

  // Template key resolution: prefer entity property, then existing form_values
  const templateKey =
    entity.template_key ||
    (entity.form_values?.template_key as string) ||
    "covering_letter";

  const schema = getSchemaForTemplate(templateKey);
  const defaultValues = getDefaultFormValues(templateKey, submission, entity);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DynamicFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<DynamicFormValues>,
    defaultValues,
  });

  // Re-initialize when slot or entity changes
  useEffect(() => {
    reset(getDefaultFormValues(templateKey, submission, entity));
    setGenerationResult(null);
  }, [entity, templateKey, submission, reset]);

  // Special Field Array handler for Essential Principles clauses
  const { fields: clauseFields } = useFieldArray({
    control,
    name: "clauses",
  });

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
        return "Statutory Covering Letter (Rule 34 / Rule 20)";
      case "essential_principles":
        return "Essential Principles Checklist (Fourth Schedule Appendix II)";
      case "declaration_of_conformity":
        return "Declaration of Conformity (MDR 2017 Sole Responsibility)";
      case "non_commercial_undertaking":
        return "Non-Commercial Use Undertaking (Rule 31/40 Test Evaluation)";
      case "fifth_schedule_undertaking":
        return "Fifth Schedule Quality Management System Undertaking";
      case "tr6_fee_challan_summary":
        return "TR-6 BharatKosh Fee Summary Challan (Second Schedule)";
      case "power_of_attorney_proforma":
        return "Power of Attorney Statutory Pro-Forma (First Schedule Part I)";
      default:
        return "Statutory Document Generator";
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
      {/* Engine 1 Header Banner */}
      <div className="border-b border-slate-100 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
                <Sparkles className="h-3.5 w-3.5" />
                Engine 1 Generator
              </span>
              <span className="text-xs font-medium text-slate-500 font-mono">
                {templateKey}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1">
              {getTemplateDisplayName(templateKey)}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Guided questionnaire pipeline compiling statutory documents formatted for CDSCO scrutiny.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Output:</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
              {templateKey === "power_of_attorney_proforma" ? "DOCX (Word)" : "PDF (A4 Print)"}
            </span>
          </div>
        </div>
      </div>

      {/* Generation Success Notification Banner */}
      {generationResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-emerald-600 p-2 text-white">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-emerald-950">
                  Document Compiled and Fulfilled Successfully
                </h4>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Slot <span className="font-semibold">{generationResult.slot_id}</span> is now satisfied and linked in your submission vault.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-emerald-700">
                  <span className="font-mono bg-white/80 px-2 py-0.5 rounded border border-emerald-200">
                    {generationResult.original_filename}
                  </span>
                  <span>•</span>
                  <span>{Math.round(generationResult.file_size_bytes / 1024)} KB</span>
                  <span>•</span>
                  <span>{generationResult.page_count} {generationResult.page_count === 1 ? "page" : "pages"}</span>
                  <span>•</span>
                  <span className="font-mono text-emerald-600">Engine: {generationResult.engine_used}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {generationResult.mime_type === "application/pdf" && (
                <button
                  type="button"
                  onClick={() => setIsPreviewOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-2xs hover:bg-emerald-50 transition-colors"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Verify</span>
                </button>
              )}
              <a
                href={generationResult.download_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-emerald-800 transition-colors"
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
              {generateMutation.error?.message || "An unexpected error occurred during document compilation."}
            </p>
          </div>
        </div>
      )}

      {/* Guided Questionnaire Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* TEMPLATE 1: COVERING LETTER */}
        {templateKey === "covering_letter" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Letter Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  {...register("letter_date")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                {errors.letter_date && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.letter_date.message)}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Subject Line <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("subject")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                {errors.subject && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.subject.message)}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Authorized Signatory Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_name")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                {errors.signatory_name && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.signatory_name.message)}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Signatory Designation <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_designation")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                {errors.signatory_designation && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.signatory_designation.message)}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  {...register("signatory_email")}
                  placeholder="regulatory@company.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Contact Phone
                </label>
                <input
                  type="text"
                  {...register("signatory_phone")}
                  placeholder="+91-XXXXXXXXXX"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Additional Enclosures or Notes
              </label>
              <textarea
                rows={3}
                {...register("enclosures_text")}
                placeholder="List any specialized annexures, affidavits, or test certificates enclosed with this application..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        )}

        {/* TEMPLATE 2: ESSENTIAL PRINCIPLES CHECKLIST (APPENDIX II) */}
        {templateKey === "essential_principles" && (
          <div className="space-y-6">
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs text-blue-900 flex items-start gap-2.5">
              <Shield className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Statutory Clause Matrix (Fourth Schedule Appendix II)</p>
                <p className="text-blue-800 mt-0.5">
                  Review all 15 Essential Principles clauses. For applicable clauses, identify the applied harmonized standard and technical test report. For non-applicable clauses, provide a clear statutory justification.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {clauseFields.map((field, index) => {
                const clauseTitle =
                  DEFAULT_ESSENTIAL_PRINCIPLES_CLAUSES[index]?.title || `Clause ${index + 1}`;

                return (
                  <div
                    key={field.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 transition-colors hover:bg-slate-50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700 font-mono">
                          {index + 1}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {clauseTitle}
                          </p>
                          <input type="hidden" {...register(`clauses.${index}.clause_id`)} />
                          <input type="hidden" {...register(`clauses.${index}.number`)} />
                          <input type="hidden" {...register(`clauses.${index}.title`)} />
                        </div>
                      </div>

                      <label className="flex items-center gap-2 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          {...register(`clauses.${index}.applicable`)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-xs font-semibold text-slate-700">
                          Applicable
                        </span>
                      </label>
                    </div>

                    {/* Conditional inputs depending on applicability */}
                    <div className="pt-2 border-t border-slate-200/60 grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Harmonized Standard or Method Applied
                        </label>
                        <input
                          type="text"
                          {...register(`clauses.${index}.method_of_conformity`)}
                          placeholder="e.g. ISO 13485:2016, ISO 10993-1:2018"
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Identity of Technical Document / Test Report
                        </label>
                        <input
                          type="text"
                          {...register(`clauses.${index}.identity_of_documents`)}
                          placeholder="e.g. Test Report TR-2024-001, DHF Chapter 4"
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Justification (Mandatory if marked Not Applicable)
                        </label>
                        <input
                          type="text"
                          {...register(`clauses.${index}.justification`)}
                          placeholder="Provide statutory justification if clause is not applicable to this device..."
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Signatory Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_name")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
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
        )}

        {/* TEMPLATE 3: DECLARATION OF CONFORMITY */}
        {templateKey === "declaration_of_conformity" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Declaration Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  {...register("declaration_date")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Place of Execution <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("declaration_place")}
                  placeholder="e.g. Tokyo, Japan / New Delhi, India"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Conformity Route <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register("conformity_route")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Harmonized Standards Applied <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                {...register("standards_applied")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Authorized Signatory Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_name")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Signatory Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_title")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* TEMPLATE 4: NON-COMMERCIAL UNDERTAKING */}
        {templateKey === "non_commercial_undertaking" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Purpose of Test Batch <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("purpose")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Quantity / Sample Pack Size <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("quantity")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Target Testing Laboratory / Healthcare Institution <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register("target_lab_or_institution")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Non-Commercial Undertaking Statement <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                {...register("undertaking_text")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Signatory Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_name")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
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
        )}

        {/* TEMPLATE 5: FIFTH SCHEDULE UNDERTAKING */}
        {templateKey === "fifth_schedule_undertaking" && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Quality Management System Standard <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register("qms_standard")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Compliance Commitment Declaration <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                {...register("compliance_statement")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Signatory Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_name")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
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
        )}

        {/* TEMPLATE 6: TR-6 FEE CHALLAN SUMMARY */}
        {templateKey === "tr6_fee_challan_summary" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  BharatKosh Challan Reference No <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("bharatkosh_challan_no")}
                  placeholder="BK-2024-XXXXXX"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
                {errors.bharatkosh_challan_no && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.bharatkosh_challan_no.message)}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Payment Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  {...register("payment_date")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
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
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Accounting Head <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("head_of_account")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  DDO Code <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("ddo_code")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  PAO Code <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("pao_code")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Authorized Signatory Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register("signatory_name")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* TEMPLATE 7: POWER OF ATTORNEY PRO-FORMA */}
        {templateKey === "power_of_attorney_proforma" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
              <FileText className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Microsoft Word (.docx) Legal Stamp Paper Output</p>
                <p className="text-amber-800 mt-0.5">
                  This pro-forma compiles with a 2.5-inch top margin clearance designed for printing directly onto First Schedule non-judicial stamp paper in India or execution via foreign apostille / consular legalization.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Execution Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  {...register("execution_date")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Execution Place / City <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("execution_place")}
                  placeholder="e.g. Frankfurt, Germany"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Notary Public Name
                </label>
                <input
                  type="text"
                  {...register("notary_name")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Notary Registration Number
                </label>
                <input
                  type="text"
                  {...register("notary_registration_no")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Manufacturer Signatory Name & Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("authorized_signatory_manufacturer")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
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
        )}

        {/* FALLBACK / GENERIC FORM */}
        {![
          "covering_letter",
          "essential_principles",
          "declaration_of_conformity",
          "non_commercial_undertaking",
          "fifth_schedule_undertaking",
          "tr6_fee_challan_summary",
          "power_of_attorney_proforma",
        ].includes(templateKey) && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Signatory Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_name")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Signatory Designation <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register("signatory_designation")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Notes
              </label>
              <textarea
                rows={3}
                {...register("notes")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Submit Action Button */}
        <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <HelpCircle className="h-4 w-4 text-slate-400" />
            <span>Values will be merged into official CDSCO layout and saved to slot evidence.</span>
          </div>

          <button
            type="submit"
            disabled={generateMutation.isPending || isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 transition-all cursor-pointer"
          >
            {generateMutation.isPending || isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Compiling Document...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate Statutory Document</span>
              </>
            )}
          </button>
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
