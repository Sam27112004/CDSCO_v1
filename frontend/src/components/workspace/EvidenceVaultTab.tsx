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
import { useLinkEvidence, useUnlinkEvidence } from "@/hooks/useEvidence";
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

  const [searchQuery, setSearchQuery] = useState("");
  const [previewDoc, setPreviewDoc] = useState<VaultDocumentEntry | null>(null);
  const [linkingDocId, setLinkingDocId] = useState<string | null>(null);
  const [targetEntityIdForLink, setTargetEntityIdForLink] = useState<string>("");
  const [showUploadPanel, setShowUploadPanel] = useState(false);

  const defaultUploadTarget = useMemo(() => {
    const missing = entities.find(
      (e) => (e.evidence_links?.length || 0) === 0
    );
    return missing?.id || entities[0]?.id || "";
  }, [entities]);

  const [uploadTargetEntityId, setUploadTargetEntityId] = useState<string>("");
  const selectedUploadEntity = useMemo(() => {
    const targetId = uploadTargetEntityId || defaultUploadTarget;
    return entities.find((e) => e.id === targetId) || entities[0];
  }, [entities, uploadTargetEntityId, defaultUploadTarget]);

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
    const linkedIds = new Set(doc.links.map((l) => l.entityId));
    const firstUnlinked = entities.find((e) => !linkedIds.has(e.id));
    setTargetEntityIdForLink(firstUnlinked?.id || entities[0]?.id || "");
  };

  const handleConfirmLink = async (doc: VaultDocumentEntry) => {
    if (!targetEntityIdForLink) return;
    const targetEntity = entities.find((e) => e.id === targetEntityIdForLink);
    try {
      await linkMutation.mutateAsync({
        submissionId: submission.id,
        evidenceDocumentId: doc.documentId,
        submissionEntityId: targetEntityIdForLink,
        dossierChapter: targetEntity?.chapter,
      });
      setLinkingDocId(null);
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
            Reusable Linked Documents ({vaultDocs.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload documents once and link them across multiple checklist steps or dossier chapters.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowUploadPanel((v) => !v)}
          disabled={entities.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50 transition-colors shrink-0"
        >
          {showUploadPanel ? (
            <>
              <X className="h-3.5 w-3.5" />
              <span>Close Upload Panel</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span>Upload &amp; Link New File</span>
            </>
          )}
        </button>
      </div>

      {/* Inline Upload & Link Drawer (Respects API boundary: uploads link to a selected requirement) */}
      {showUploadPanel && selectedUploadEntity && (
        <div className="rounded-2xl border border-blue-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                <UploadCloud className="h-4 w-4" />
                <span>Upload File &amp; Attach to Requirement</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Select the primary requirement step this file satisfies. You can reuse it across other steps right after.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target Requirement Step
            </label>
            <select
              value={selectedUploadEntity.id}
              onChange={(e) => setUploadTargetEntityId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              {entities.map((ent) => (
                <option key={ent.id} value={ent.id}>
                  Slot {ent.slot_id} - {ent.slot_title}
                  {(ent.evidence_links?.length || 0) > 0 ? " (Already Satisfied)" : " (Pending)"}
                </option>
              ))}
            </select>
          </div>

          <FileUploadDropzone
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
            placeholder="Search by document title, filename, or slot ID..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="text-xs text-slate-500 font-medium">
          <strong className="text-slate-900">{vaultDocs.length}</strong> unique{" "}
          {vaultDocs.length === 1 ? "document" : "documents"} •{" "}
          <strong className="text-slate-900">{totalLinksCount}</strong> active slot{" "}
          {totalLinksCount === 1 ? "link" : "links"} across{" "}
          <strong className="text-slate-900">{entities.length}</strong> requirements
        </div>
      </div>

      {/* Documents List / Table */}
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
              ? "Upload or generate statutory documents in Guided Filing Steps or click 'Upload & Link New File' above."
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

            return (
              <div key={doc.documentId} className="p-4 sm:p-5 space-y-3 hover:bg-slate-50/40 transition-colors">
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
                      <span>Verify PDF</span>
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
                        <span>Reuse in Step</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Expandable Linked Requirement Tags */}
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Used In ({doc.links.length}):
                  </span>
                  {doc.links.map((ref) => (
                    <span
                      key={ref.linkId}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 pl-2.5 pr-1.5 py-0.5 text-[11px] font-semibold text-emerald-800"
                    >
                      {onNavigateToSlot ? (
                        <button
                          type="button"
                          onClick={() => onNavigateToSlot(ref.slotId)}
                          className="hover:underline"
                          title={`Jump to Slot ${ref.slotId}`}
                        >
                          Slot {ref.slotId}: {ref.slotTitle}
                        </button>
                      ) : (
                        <span>
                          Slot {ref.slotId}: {ref.slotTitle}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleUnlink(ref.linkId)}
                        disabled={unlinkMutation.isPending}
                        className="rounded-full p-0.5 text-emerald-700 hover:bg-red-100 hover:text-red-700 transition-colors"
                        title="Detach from this slot"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>

                {/* Inline Link-to-Another-Step Selector */}
                {isLinkingThis && availableTargets.length > 0 && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <select
                      value={targetEntityIdForLink}
                      onChange={(e) => setTargetEntityIdForLink(e.target.value)}
                      className="flex-1 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                    >
                      {availableTargets.map((ent) => (
                        <option key={ent.id} value={ent.id}>
                          Slot {ent.slot_id} - {ent.slot_title}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleConfirmLink(doc)}
                        disabled={linkMutation.isPending || !targetEntityIdForLink}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                      >
                        {linkMutation.isPending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Link2 className="h-3.5 w-3.5" />
                        )}
                        <span>Attach Here</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLinkingDocId(null)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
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
