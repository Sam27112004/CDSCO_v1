"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Archive,
  Eye,
  FileText,
  Link2,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { Submission, SubmissionEntity } from "@/types/regulatory";
import {
  useDeleteEvidence,
  useLinkEvidence,
  useUnlinkEvidence,
} from "@/hooks/useEvidence";
import { extractVaultDocuments, formatFileSize, VaultDocumentEntry } from "@/lib/evidence-vault";
import { FileUploadDropzone } from "./FileUploadDropzone";

const PdfViewerModal = dynamic(
  () => import("./PdfViewerModal").then((m) => m.PdfViewerModal),
  { ssr: false }
);

export interface EvidenceVaultTabProps {
  submission: Submission;
  onNavigateToSlot?: (slotId: string) => void;
}

export function EvidenceVaultTab({
  submission,
  onNavigateToSlot,
}: EvidenceVaultTabProps) {
  const entities: SubmissionEntity[] = useMemo(
    () => submission.entities || [],
    [submission.entities]
  );

  const vaultDocs = useMemo(
    () => extractVaultDocuments(entities, submission.evidence_documents),
    [entities, submission.evidence_documents]
  );

  const linkMutation = useLinkEvidence();
  const unlinkMutation = useUnlinkEvidence();
  const deleteMutation = useDeleteEvidence();

  const [searchQuery, setSearchQuery] = useState("");
  const [previewDoc, setPreviewDoc] = useState<VaultDocumentEntry | null>(null);
  const [linkingDocId, setLinkingDocId] = useState<string | null>(null);
  const [confirmDeleteDocId, setConfirmDeleteDocId] = useState<string | null>(null);
  const [linkStepSearch, setLinkStepSearch] = useState("");
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [uploadStepSearch, setUploadStepSearch] = useState("");

  const [uploadTargetEntityId, setUploadTargetEntityId] = useState<string>("VAULT_ONLY");
  const selectedUploadEntity = useMemo(() => {
    if (uploadTargetEntityId === "VAULT_ONLY") return null;
    return entities.find((e) => e.id === uploadTargetEntityId) || null;
  }, [entities, uploadTargetEntityId]);

  const filteredUploadTargets = useMemo(() => {
    const q = uploadStepSearch.trim().toLowerCase();
    if (!q) return entities;
    return entities.filter(
      (e) =>
        e.slot_title.toLowerCase().includes(q) ||
        e.slot_id.toLowerCase().includes(q)
    );
  }, [entities, uploadStepSearch]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return vaultDocs;
    return vaultDocs.filter(
      (doc) =>
        doc.documentTitle.toLowerCase().includes(q) ||
        doc.originalFilename.toLowerCase().includes(q) ||
        doc.links.some(
          (l) =>
            l.slotId.toLowerCase().includes(q) ||
            l.slotTitle.toLowerCase().includes(q)
        )
    );
  }, [vaultDocs, searchQuery]);

  const totalLinksCount = useMemo(
    () => vaultDocs.reduce((sum, doc) => sum + doc.links.length, 0),
    [vaultDocs]
  );

  const handleOpenLinker = (doc: VaultDocumentEntry) => {
    setLinkingDocId(doc.documentId);
    setLinkStepSearch("");
  };

  const handleAttachToStep = async (
    doc: VaultDocumentEntry,
    targetEntity: SubmissionEntity
  ) => {
    try {
      await linkMutation.mutateAsync({
        submissionId: submission.id,
        evidenceDocumentId: doc.documentId,
        submissionEntityId: targetEntity.id,
        dossierChapter: targetEntity.chapter,
      });
      setLinkingDocId(null);
      setLinkStepSearch("");
    } catch (err) {
      console.error("Failed to link vault document:", err);
    }
  };

  const handleUnlink = async (linkId: string) => {
    try {
      await unlinkMutation.mutateAsync({
        submissionId: submission.id,
        linkId,
      });
    } catch (err) {
      console.error("Failed to detach link:", err);
    }
  };

  const handlePermanentDelete = async (documentId: string) => {
    try {
      await deleteMutation.mutateAsync({
        submissionId: submission.id,
        documentId,
      });
      setConfirmDeleteDocId(null);
      if (linkingDocId === documentId) {
        setLinkingDocId(null);
      }
    } catch (err) {
      console.error("Failed to permanently delete document:", err);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-blue-600">
            <Archive className="h-4 w-4" />
            <span>Evidence Vault</span>
          </div>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">
            Submission Document Repository ({vaultDocs.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload files once, attach or detach across checklist steps freely, and permanently delete only here.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowUploadPanel((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors shrink-0"
        >
          {showUploadPanel ? (
            <>
              <X className="h-3.5 w-3.5" />
              <span>Close Upload Panel</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span>Upload New File</span>
            </>
          )}
        </button>
      </div>

      {/* Inline Upload Drawer: Upload to Vault Only or Attach Directly to a Step */}
      {showUploadPanel && (
        <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-xs space-y-4">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
              <UploadCloud className="h-4 w-4" />
              <span>Upload to Evidence Vault</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Keep the file stored in your Vault for later, or optionally choose a step to attach right away.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                Attach Target:{" "}
                <strong className="text-blue-700">
                  {selectedUploadEntity
                    ? selectedUploadEntity.slot_title
                    : "Store in Vault Only (Attach Later)"}
                </strong>
              </span>
            </div>

            {entities.length > 0 && (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={uploadStepSearch}
                    onChange={(e) => setUploadStepSearch(e.target.value)}
                    placeholder="Optional: search a step to attach immediately..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setUploadTargetEntityId("VAULT_ONLY")}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                      uploadTargetEntityId === "VAULT_ONLY"
                        ? "bg-blue-50 text-blue-900 font-semibold"
                        : "hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <span>Store in Evidence Vault Only (Attach Later)</span>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      Vault Only
                    </span>
                  </button>

                  {filteredUploadTargets.map((ent) => {
                    const isSelected = ent.id === uploadTargetEntityId;
                    const isDone = (ent.evidence_links?.length || 0) > 0;
                    return (
                      <button
                        key={ent.id}
                        type="button"
                        onClick={() => setUploadTargetEntityId(ent.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                          isSelected
                            ? "bg-blue-50 text-blue-900 font-semibold"
                            : "hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span className="truncate">{ent.slot_title}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isDone
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {isDone ? "Done" : "Pending"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <FileUploadDropzone
            key={selectedUploadEntity?.id || "VAULT_ONLY"}
            submissionId={submission.id}
            entity={selectedUploadEntity}
            onUploadComplete={() => setShowUploadPanel(false)}
          />
        </div>
      )}

      {/* Search Bar & Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by document title, filename, or step..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="text-xs text-slate-500 font-medium">
          <strong className="text-slate-900">{vaultDocs.length}</strong> unique{" "}
          {vaultDocs.length === 1 ? "document" : "documents"} •{" "}
          <strong className="text-slate-900">{totalLinksCount}</strong> active step{" "}
          {totalLinksCount === 1 ? "link" : "links"}
        </div>
      </div>

      {/* Documents List */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
          <Archive className="h-8 w-8 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">
            {vaultDocs.length === 0
              ? "No documents in your Evidence Vault yet"
              : "No documents matched your search"}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {vaultDocs.length === 0
              ? "Upload or generate statutory documents in your filing steps or click 'Upload & Link New File' above."
              : "Try clearing the search query or searching by filename."}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden divide-y divide-slate-100">
          {filteredDocs.map((doc) => {
            const isLinkingThis = linkingDocId === doc.documentId;
            const linkedEntityIds = new Set(doc.links.map((l) => l.entityId));
            const availableTargets = entities.filter(
              (e) => !linkedEntityIds.has(e.id)
            );
            const stepQ = linkStepSearch.trim().toLowerCase();
            const matchingTargets = stepQ
              ? availableTargets.filter(
                  (e) =>
                    e.slot_title.toLowerCase().includes(stepQ) ||
                    e.slot_id.toLowerCase().includes(stepQ)
                )
              : availableTargets;

            return (
              <div
                key={doc.documentId}
                className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/40 transition-colors"
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  {/* Document Identity */}
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {doc.documentTitle}
                        </span>
                        {doc.engineUsed ? (
                          <span className="inline-flex items-center gap-1 rounded bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700 border border-purple-200">
                            <Sparkles className="h-2.5 w-2.5" />
                            Generated ({doc.engineUsed})
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            Uploaded File
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 flex-wrap">
                        <span className="font-mono text-slate-600 truncate">
                          {doc.originalFilename}
                        </span>
                        <span>•</span>
                        <span>{formatFileSize(doc.fileSizeBytes)}</span>
                        <span>•</span>
                        <span>
                          {doc.pageCount} {doc.pageCount === 1 ? "page" : "pages"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Eye className="h-3.5 w-3.5 text-blue-600" />
                      <span>Verify</span>
                    </button>

                    {availableTargets.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          isLinkingThis
                            ? setLinkingDocId(null)
                            : handleOpenLinker(doc)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 transition-colors"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        <span>
                          {doc.links.length > 0 ? "Reuse in Step" : "Attach to Step"}
                        </span>
                      </button>
                    )}

                    {confirmDeleteDocId === doc.documentId ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePermanentDelete(doc.documentId)}
                          disabled={deleteMutation.isPending}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60 transition-colors"
                        >
                          {deleteMutation.isPending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          <span>Confirm Delete</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDocId(null)}
                          disabled={deleteMutation.isPending}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDocId(doc.documentId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                        title="Permanently delete file from Evidence Vault"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Linked Requirement Tags */}
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Used In ({doc.links.length}):
                  </span>
                  {doc.links.length === 0 ? (
                    <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                      Unlinked — Stored in Vault
                    </span>
                  ) : (
                    doc.links.map((ref) => (
                      <span
                        key={ref.linkId}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 pl-2.5 pr-1.5 py-0.5 text-[11px] font-semibold text-emerald-800"
                      >
                        {onNavigateToSlot ? (
                          <button
                            type="button"
                            onClick={() => onNavigateToSlot(ref.slotId)}
                            className="hover:underline"
                            title={`Jump to ${ref.slotTitle}`}
                          >
                            {ref.slotTitle}
                          </button>
                        ) : (
                          <span>{ref.slotTitle}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleUnlink(ref.linkId)}
                          disabled={unlinkMutation.isPending}
                          className="rounded-full p-0.5 text-emerald-700 hover:bg-amber-100 hover:text-amber-900 transition-colors"
                          title="Detach from this step (file remains in Vault)"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* Searchable Inline Link-to-Another-Step Picker */}
                {isLinkingThis && availableTargets.length > 0 && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          autoFocus
                          value={linkStepSearch}
                          onChange={(e) => setLinkStepSearch(e.target.value)}
                          placeholder="Search steps to attach this file..."
                          className="w-full rounded-lg border border-blue-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setLinkingDocId(null)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Close
                      </button>
                    </div>

                    <div className="max-h-40 overflow-y-auto divide-y divide-blue-100 rounded-lg border border-blue-100 bg-white">
                      {matchingTargets.map((ent) => (
                        <div
                          key={ent.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-50"
                        >
                          <span className="truncate font-medium text-slate-800">
                            {ent.slot_title}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAttachToStep(doc, ent)}
                            disabled={linkMutation.isPending}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-60 shrink-0"
                          >
                            {linkMutation.isPending ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Link2 className="h-3 w-3" />
                            )}
                            <span>Attach</span>
                          </button>
                        </div>
                      ))}
                      {matchingTargets.length === 0 && (
                        <p className="p-3 text-center text-xs text-slate-400">
                          No steps match &ldquo;{linkStepSearch}&rdquo;.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <PdfViewerModal
          isOpen={Boolean(previewDoc)}
          onClose={() => setPreviewDoc(null)}
          documentId={previewDoc.documentId}
          documentTitle={previewDoc.documentTitle}
          originalFilename={previewDoc.originalFilename}
          fileSizeBytes={previewDoc.fileSizeBytes}
          pageCount={previewDoc.pageCount}
          sha256={previewDoc.sha256}
        />
      )}
    </div>
  );
}
