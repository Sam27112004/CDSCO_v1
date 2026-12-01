"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import {
  FileText,
  FileCheck2,
  Trash2,
  AlertCircle,
  Eye,
  UploadCloud,
  Sparkles,
  Link2,
  Loader2,
  Search,
} from "lucide-react";
import { Submission, SubmissionEntity, EvidenceLink } from "@/types/regulatory";
import { useUnlinkEvidence, useLinkEvidence } from "@/hooks/useEvidence";
import { extractVaultDocuments, formatFileSize } from "@/lib/evidence-vault";
import { FileUploadDropzone } from "./FileUploadDropzone";

const DynamicFormRenderer = dynamic(
  () => import("./DynamicFormRenderer").then((m) => m.DynamicFormRenderer),
  { ssr: false }
);
const PdfViewerModal = dynamic(
  () => import("./PdfViewerModal").then((m) => m.PdfViewerModal),
  { ssr: false }
);

const SUPPORTED_GENERATE_TEMPLATES = new Set([
  "covering_letter",
  "essential_principles",
  "declaration_of_conformity",
  "non_commercial_undertaking",
  "fifth_schedule_undertaking",
  "tr6_fee_challan_summary",
  "power_of_attorney_proforma",
]);

interface SlotActionAreaProps {
  submission: Submission;
  submissionId?: string;
  entity: SubmissionEntity;
  onPreviewDocument?: (documentId: string) => void;
}

export function SlotActionArea({
  submission,
  submissionId,
  entity,
  onPreviewDocument,
}: SlotActionAreaProps) {
  const subId = submissionId || submission.id;
  const unlinkEvidence = useUnlinkEvidence();
  const linkEvidence = useLinkEvidence();
  const [previewLink, setPreviewLink] = useState<EvidenceLink | null>(null);
  const [vaultSearchQuery, setVaultSearchQuery] = useState<string>("");
  const [attachingDocId, setAttachingDocId] = useState<string | null>(null);

  const links = useMemo(
    () => entity.evidence_links || [],
    [entity.evidence_links]
  );
  const hasDocuments = links.length > 0;

  const reusableVaultDocs = useMemo(() => {
    const linkedDocIds = new Set(links.map((l) => l.evidence_document_id));
    return extractVaultDocuments(
      submission.entities || [],
      submission.evidence_documents
    ).filter((doc) => !linkedDocIds.has(doc.documentId));
  }, [links, submission.entities, submission.evidence_documents]);

  const filteredVaultDocs = useMemo(() => {
    const q = vaultSearchQuery.trim().toLowerCase();
    if (!q) return reusableVaultDocs;
    return reusableVaultDocs.filter(
      (doc) =>
        doc.documentTitle.toLowerCase().includes(q) ||
        doc.originalFilename.toLowerCase().includes(q) ||
        doc.links.some(
          (l) =>
            l.slotId.toLowerCase().includes(q) ||
            l.slotTitle.toLowerCase().includes(q)
        )
    );
  }, [reusableVaultDocs, vaultSearchQuery]);

  const handleLinkFromVault = async (docId: string) => {
    try {
      setAttachingDocId(docId);
      await linkEvidence.mutateAsync({
        submissionId: subId,
        evidenceDocumentId: docId,
        submissionEntityId: entity.id,
        dossierChapter: entity.chapter,
      });
      setVaultSearchQuery("");
    } catch (err) {
      console.error("Failed to attach document from Evidence Vault:", err);
    } finally {
      setAttachingDocId(null);
    }
  };

  const renderVaultReusePicker = () => {
    if (reusableVaultDocs.length === 0) return null;
    return (
      <div className="rounded-xl border border-slate-200 bg-white/90 p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-700">
            Or reuse existing document from Evidence Vault ({reusableVaultDocs.length})
          </span>
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={vaultSearchQuery}
              onChange={(e) => setVaultSearchQuery(e.target.value)}
              placeholder="Search vault documents..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-1 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {filteredVaultDocs.length === 0 ? (
          <p className="text-[11px] text-slate-500 py-1">
            No vault documents match &ldquo;{vaultSearchQuery}&rdquo;.
          </p>
        ) : (
          <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-100">
            {filteredVaultDocs.map((doc) => (
              <div
                key={doc.documentId}
                className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">
                    {doc.documentTitle}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    <span className="font-mono">{doc.originalFilename}</span> •{" "}
                    {formatFileSize(doc.fileSizeBytes)} • {doc.pageCount}{" "}
                    {doc.pageCount === 1 ? "pg" : "pgs"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleLinkFromVault(doc.documentId)}
                  disabled={linkEvidence.isPending}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-60 shrink-0"
                >
                  {attachingDocId === doc.documentId ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Link2 className="h-3 w-3" />
                  )}
                  <span>Attach</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Determine if this slot supports Engine 1 statutory document generation
  const resolvedTemplateKey =
    entity.template_key ||
    (entity.form_values?.template_key as string | undefined) ||
    null;
  const canGenerate = Boolean(
    resolvedTemplateKey && SUPPORTED_GENERATE_TEMPLATES.has(resolvedTemplateKey)
  );

  // Active fulfillment tab mode
  const [activeMode, setActiveMode] = useState<"UPLOAD" | "GENERATE">(() => {
    if (canGenerate && entity.fulfillment_mode === "GENERATE") {
      return "GENERATE";
    }
    if (canGenerate && !hasDocuments) {
      return "GENERATE";
    }
    return "UPLOAD";
  });

  // Re-sync mode ONLY when switching to a different checklist slot (preserve mode after generating/uploading)
  const prevSlotRef = useRef<string>(entity.id);
  useEffect(() => {
    if (prevSlotRef.current === entity.id) return;
    prevSlotRef.current = entity.id;
    if (canGenerate && entity.fulfillment_mode === "GENERATE") {
      setActiveMode("GENERATE");
    } else if (canGenerate && (!entity.evidence_links || entity.evidence_links.length === 0)) {
      setActiveMode("GENERATE");
    } else {
      setActiveMode("UPLOAD");
    }
  }, [entity.id, canGenerate, entity.fulfillment_mode, entity.evidence_links]);

  const handleUnlink = async (linkId: string) => {
    if (confirm("Are you sure you want to detach this document from this slot?")) {
      try {
        await unlinkEvidence.mutateAsync({
          submissionId: subId,
          linkId,
        });
      } catch (err) {
        console.error("Failed to detach evidence link:", err);
      }
    }
  };

  const handleOpenPreview = (link: EvidenceLink) => {
    setPreviewLink(link);
    if (onPreviewDocument) {
      onPreviewDocument(link.evidence_document_id);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
      {/* Header with Slot Status and Fulfillment Tag */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Provide Document for This Step
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Status:</span>
          {hasDocuments ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200">
              <FileCheck2 className="h-3.5 w-3.5" />
              Satisfied ({links.length} {links.length === 1 ? "file" : "files"})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700 border border-red-200">
              <AlertCircle className="h-3.5 w-3.5" />
              Missing Evidence
            </span>
          )}
        </div>
      </div>

      {/* Attached Documents in Vault */}
      {hasDocuments && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 block">
              Attached Documents in Vault ({links.length})
            </span>
            <span className="text-[11px] text-slate-500">
              Documents linked to this statutory checklist slot
            </span>
          </div>

          <div className="space-y-2">
            {links.map((link) => {
              const doc = link.evidence_document;
              const title = link.document_title || doc?.document_title || "Statutory Evidence";
              const filename = link.original_filename || doc?.original_filename || "document.pdf";
              const sizeBytes = link.file_size_bytes || doc?.file_size_bytes || 0;
              const sizeKB = sizeBytes > 0 ? Math.round(sizeBytes / 1024) : 0;
              const pages = link.page_count || doc?.page_count || 1;
              const engineUsed =
                (link.extracted_metadata?.engine_used as string) ||
                (doc?.extracted_metadata?.engine_used as string);

              return (
                <div
                  key={link.id}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors"
                >
                  <div
                    onClick={() => handleOpenPreview(link)}
                    className="flex items-center gap-3 min-w-0 cursor-pointer flex-1 mr-3 group"
                    title="Click to preview and verify document in browser"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-slate-900 truncate group-hover:text-blue-600 transition-colors">
                          {title}
                        </p>
                        {engineUsed ? (
                          <span className="inline-flex items-center gap-1 rounded bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700 border border-purple-200 shrink-0">
                            <Sparkles className="h-2.5 w-2.5" />
                            Engine 1 ({engineUsed})
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">
                            Uploaded File
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                        <span className="font-mono text-slate-600 truncate">{filename}</span>
                        <span>•</span>
                        <span>{sizeKB} KB</span>
                        <span>•</span>
                        <span>{pages} {pages === 1 ? "page" : "pages"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenPreview(link)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 transition-colors shadow-2xs"
                      title="Verify document in browser without downloading"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Verify</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleUnlink(link.id)}
                      disabled={unlinkEvidence.isPending}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Detach document from slot"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DUAL FULFILLMENT TOGGLE SECTION */}
      {canGenerate ? (
        <div className="space-y-4 pt-2 border-t border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                Fulfillment Route Selection
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                This statutory slot can be satisfied by manual upload or by automated generation.
              </p>
            </div>

            {/* Segmented Control Pill Toggle */}
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveMode("UPLOAD")}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  activeMode === "UPLOAD"
                    ? "bg-white text-slate-900 shadow-2xs border border-slate-200"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <UploadCloud className="h-3.5 w-3.5 text-slate-600" />
                <span>Option A: Upload File</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMode("GENERATE")}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  activeMode === "GENERATE"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>Option B: Generate Document</span>
              </button>
            </div>
          </div>

          {/* Render Active Route Body */}
          {activeMode === "UPLOAD" ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    {hasDocuments ? "Upload Additional Evidence File" : "Upload Pre-Existing Scanned or Signed Document"}
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Attach signed corporate letterheads, apostilled powers of attorney, or lab certificates.
                  </p>
                </div>
                <span className="rounded bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  PDF, DOCX, Images
                </span>
              </div>

              <FileUploadDropzone
                key={entity.id}
                submissionId={subId}
                entity={entity}
              />

              {renderVaultReusePicker()}
            </div>
          ) : (
            <DynamicFormRenderer
              submission={submission}
              entity={entity}
            />
          )}
        </div>
      ) : (
        /* Direct Upload Only (Slots with no statutory generation pro-forma) */
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                {hasDocuments ? "Attach Additional Statutory File" : "Upload Statutory Evidence File"}
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                Statutory evidence for this requirement must be provided as an official third-party document or certified report.
              </p>
            </div>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200">
              Direct Upload Only
            </span>
          </div>

          <FileUploadDropzone
            key={entity.id}
            submissionId={subId}
            entity={entity}
          />

          {renderVaultReusePicker()}
        </div>
      )}

      {/* In-Browser PDF.js Viewer Modal */}
      {previewLink && (
        <PdfViewerModal
          isOpen={!!previewLink}
          onClose={() => setPreviewLink(null)}
          documentId={previewLink.evidence_document_id}
          documentTitle={
            previewLink.document_title ||
            previewLink.evidence_document?.document_title ||
            "Statutory Evidence"
          }
          originalFilename={
            previewLink.original_filename ||
            previewLink.evidence_document?.original_filename
          }
          fileSizeBytes={
            previewLink.file_size_bytes ||
            previewLink.evidence_document?.file_size_bytes
          }
          pageCount={
            previewLink.page_count ||
            previewLink.evidence_document?.page_count
          }
          sha256={
            (previewLink.extracted_metadata?.sha256 as string) ||
            (previewLink.evidence_document?.extracted_metadata?.sha256 as string)
          }
          slotId={entity.slot_id}
        />
      )}
    </div>
  );
}
