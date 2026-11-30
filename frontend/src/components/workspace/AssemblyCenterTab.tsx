"use client";

import React, { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
  History,
  Loader2,
  Play,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Sparkles,
  Tag,
} from "lucide-react";
import {
  useAssembleDossier,
  useDossierManifest,
  useJobStatus,
  useSubmissionJobs,
} from "@/hooks/useDossierAssembly";
import { ThresholdGauge } from "@/components/workspace/ThresholdGauge";
import {
  findMatchingEntityForChapter,
  formatFileSize,
} from "@/lib/evidence-vault";
import {
  BackgroundJobResponse,
  ChapterManifestItem,
  DossierPartMetadata,
  DossierType,
  SubmissionEntity,
} from "@/types/regulatory";

const PdfViewerModal = dynamic(
  () =>
    import("@/components/workspace/PdfViewerModal").then(
      (m) => m.PdfViewerModal
    ),
  { ssr: false }
);

export interface AssemblyCenterTabProps {
  submissionId: string;
  trackingCode: string;
  entities?: SubmissionEntity[];
  onNavigateToChecklist?: () => void;
  onNavigateToSlot?: (slotId: string) => void;
}

export function AssemblyCenterTab({
  submissionId,
  trackingCode,
  entities = [],
  onNavigateToChecklist,
  onNavigateToSlot,
}: AssemblyCenterTabProps) {
  const [dossierType, setDossierType] = useState<DossierType>("DMF");
  const [batesPrefix, setBatesPrefix] = useState<string>("DMF");
  const [includeCoverToc, setIncludeCoverToc] = useState<boolean>(true);
  const [optimizeThreshold, setOptimizeThreshold] = useState<boolean>(true);
  const [forceSplit, setForceSplit] = useState<boolean>(false);
  const [showMissingChapters, setShowMissingChapters] = useState<boolean>(false);

  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [previewPart, setPreviewPart] = useState<{
    part: DossierPartMetadata;
    url: string;
  } | null>(null);

  const {
    data: manifest,
    isLoading: isLoadingManifest,
    refetch: refetchManifest,
  } = useDossierManifest(submissionId, dossierType);

  const { data: jobHistory } = useSubmissionJobs(submissionId);
  const assembleMutation = useAssembleDossier();

  useEffect(() => {
    if (!activeJobId && jobHistory && jobHistory.length > 0) {
      const matchingJob = jobHistory.find(
        (j) =>
          (j.compression_stats?.dossier_type ||
            (j.metadata_payload?.dossier_type as string | undefined)) ===
          dossierType
      );
      if (matchingJob) {
        setActiveJobId(matchingJob.id);
      }
    }
  }, [activeJobId, jobHistory, dossierType]);

  const { data: polledJob } = useJobStatus(activeJobId, submissionId);

  const missingChapters: ChapterManifestItem[] = useMemo(
    () =>
      (manifest?.chapters || []).filter((ch) => ch.is_applicable && !ch.satisfied),
    [manifest]
  );

  const handleSwitchDossierType = (nextType: DossierType) => {
    setDossierType(nextType);
    setBatesPrefix(nextType);
    setShowMissingChapters(false);
    const matching = jobHistory?.find(
      (j) =>
        (j.compression_stats?.dossier_type ||
          (j.metadata_payload?.dossier_type as string | undefined)) === nextType
    );
    setActiveJobId(matching ? matching.id : null);
  };

  const handleTriggerAssembly = async () => {
    try {
      const cleanPrefix = batesPrefix.trim().toUpperCase() || dossierType;
      const accepted = await assembleMutation.mutateAsync({
        submissionId,
        dossierType,
        options: {
          bates_prefix: cleanPrefix,
          include_cover_toc: includeCoverToc,
          optimize_portal_threshold: optimizeThreshold,
          force_split: forceSplit,
        },
      });
      setActiveJobId(accepted.job_id);
    } catch (err) {
      console.error("Failed to queue dossier assembly:", err);
    }
  };

  const isJobRunning =
    assembleMutation.isPending ||
    polledJob?.status === "PENDING" ||
    polledJob?.status === "RUNNING";

  const satisfiedCount = manifest?.satisfied_chapters_count ?? 0;
  const applicableCount = manifest?.applicable_chapters_count ?? 0;

  const activeStats =
    polledJob?.status === "COMPLETED" ? polledJob.compression_stats : null;

  const filteredHistory: BackgroundJobResponse[] = useMemo(
    () =>
      (jobHistory || []).filter(
        (j) =>
          (j.compression_stats?.dossier_type ||
            (j.metadata_payload?.dossier_type as string | undefined)) ===
          dossierType
      ),
    [jobHistory, dossierType]
  );

  return (
    <div className="space-y-5 pb-12">
      {/* Compile Header + DMF/PMF Mode Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-blue-700">
            <BookOpen className="h-4 w-4" />
            <span>Compile &amp; Export ({trackingCode})</span>
          </div>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">
            {dossierType === "DMF"
              ? "Device Master File (DMF) Compiler"
              : "Plant Master File (PMF) Compiler"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Merges your uploaded {dossierType} files into one indexed, Bates-numbered PDF under the 10.0 MB SUGAM limit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleSwitchDossierType("DMF")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                dossierType === "DMF"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              DMF (Device)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchDossierType("PMF")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                dossierType === "PMF"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              PMF (Plant)
            </button>
          </div>

          <button
            type="button"
            onClick={() => refetchManifest()}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-50"
            title="Refresh readiness"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Source Readiness Strip (no duplicate full chapter checklist) */}
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            {isLoadingManifest ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                <span className="text-slate-500">Checking attached {dossierType} chapters...</span>
              </>
            ) : satisfiedCount === applicableCount && applicableCount > 0 ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span className="font-semibold text-emerald-800">
                  All {applicableCount} applicable {dossierType} sections are attached and ready to compile.
                </span>
              </>
            ) : (
              <span className="text-slate-700">
                <strong className="text-slate-900">
                  {satisfiedCount} of {applicableCount}
                </strong>{" "}
                applicable {dossierType} sections attached in your filing steps.
              </span>
            )}
          </div>

          {missingChapters.length > 0 && (
            <button
              type="button"
              onClick={() => setShowMissingChapters((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
            >
              <span>{missingChapters.length} Missing</span>
              {showMissingChapters ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {showMissingChapters && missingChapters.length > 0 && (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/70">
            {missingChapters.map((ch) => {
              const matched = findMatchingEntityForChapter(ch, entities);
              return (
                <div
                  key={ch.code}
                  className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                >
                  <span className="text-slate-700 truncate">
                    <strong className="font-mono">{ch.chapter_number}</strong>{" "}
                    {ch.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (matched && onNavigateToSlot) {
                        onNavigateToSlot(matched.slot_id);
                      } else {
                        onNavigateToChecklist?.();
                      }
                    }}
                    className="shrink-0 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700"
                  >
                    Upload in Step
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bates & Optimization Settings + Trigger */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Bates Numbering &amp; 10.0 MB Optimization
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-700">
            <Tag className="h-3 w-3 text-blue-600" />
            Stamp: {batesPrefix.trim().toUpperCase() || dossierType}-0001
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="bates-prefix-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Bates Stamp Prefix
            </label>
            <input
              id="bates-prefix-input"
              type="text"
              maxLength={16}
              value={batesPrefix}
              onChange={(e) => setBatesPrefix(e.target.value.toUpperCase())}
              placeholder={dossierType}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Stamped on bottom-right margin of every compiled page.
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={includeCoverToc}
                onChange={(e) => setIncludeCoverToc(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>
                <strong className="text-slate-800 block">
                  Statutory Cover Page &amp; Table of Contents
                </strong>
                <span className="text-[11px] text-slate-500">
                  Auto-generated index &amp; PDF bookmark outline
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={optimizeThreshold}
                onChange={(e) => setOptimizeThreshold(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>
                <strong className="text-slate-800 block">
                  10.0 MB SUGAM Size Optimization
                </strong>
                <span className="text-[11px] text-slate-500">
                  Compresses images &amp; splits automatically if over 10.0 MB
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={forceSplit}
                onChange={(e) => setForceSplit(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>
                <strong className="text-slate-800 block">
                  Split Core + Annexures
                </strong>
                <span className="text-[11px] text-slate-500">
                  Separate bulky test reports into annexure PDFs
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <span className="text-xs text-slate-500">
            {satisfiedCount === 0 ? (
              <span className="text-amber-700 font-medium">
                Attach at least one {dossierType} file in your filing steps before compiling.
              </span>
            ) : (
              <span>
                Ready to compile{" "}
                <strong className="text-slate-900">{satisfiedCount}</strong>{" "}
                attached {dossierType} section{satisfiedCount === 1 ? "" : "s"}.
              </span>
            )}
          </span>

          <button
            type="button"
            onClick={handleTriggerAssembly}
            disabled={isJobRunning || satisfiedCount === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 transition-colors"
          >
            {isJobRunning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Compiling {dossierType}...</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>Compile Master {dossierType}</span>
              </>
            )}
          </button>
        </div>

        {assembleMutation.isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
            <span>{assembleMutation.error.message}</span>
          </div>
        )}
      </div>

      {/* Live Polling Banner */}
      {polledJob && polledJob.status !== "COMPLETED" && (
        <div
          className={`rounded-2xl border p-4 shadow-xs space-y-2.5 ${
            polledJob.status === "FAILED"
              ? "border-red-200 bg-red-50"
              : "border-blue-200 bg-blue-50/60"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span
              className={
                polledJob.status === "FAILED" ? "text-red-900" : "text-blue-900"
              }
            >
              {polledJob.status === "FAILED"
                ? "Assembly Job Failed"
                : `Compiling ${dossierType} (${polledJob.compression_stats?.stage || polledJob.status})`}
            </span>
            <span className="font-mono text-slate-700">
              {polledJob.progress_percent}%
            </span>
          </div>

          {polledJob.status === "FAILED" ? (
            <p className="text-xs text-red-700">
              {polledJob.error_message ||
                "An unexpected error occurred during compilation."}
            </p>
          ) : (
            <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{
                  width: `${Math.max(8, polledJob.progress_percent)}%`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* 10.0 MB SUGAM Portal Threshold Gauge */}
      <ThresholdGauge stats={activeStats} />

      {/* Compiled Output Artifacts */}
      {polledJob?.status === "COMPLETED" && activeStats && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Compiled Dossier Artifacts
              </h3>
            </div>
            {activeStats.sha256_hash && (
              <span className="font-mono text-[10px] text-slate-500">
                SHA-256: {activeStats.sha256_hash.slice(0, 12)}...
              </span>
            )}
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
            {activeStats.parts.map((part, idx) => {
              const dlUrl =
                part.download_url ||
                `/api/v1/jobs/${polledJob.id}/download?part_index=${idx}`;
              const inlineUrl = `${dlUrl}${dlUrl.includes("?") ? "&" : "?"}inline=true`;

              return (
                <div
                  key={`${part.filename}-${idx}`}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3.5 bg-white hover:bg-slate-50/70"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        part.is_core
                          ? "bg-blue-100 text-blue-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {part.part_name}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                          {part.bates_start} - {part.bates_end}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span className="font-mono">{part.filename}</span>
                        <span>•</span>
                        <span>{part.total_pages} pages</span>
                        <span>•</span>
                        <span
                          className={`font-semibold ${
                            part.is_under_threshold
                              ? "text-emerald-700"
                              : "text-red-600"
                          }`}
                        >
                          {formatFileSize(part.file_size_bytes)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewPart({ part, url: inlineUrl })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5 text-blue-600" />
                      <span>Preview</span>
                    </button>
                    <a
                      href={dlUrl}
                      download={part.filename}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Builds */}
      {filteredHistory.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <History className="h-3.5 w-3.5" />
            <span>Recent {dossierType} Builds</span>
          </div>
          <div className="space-y-2">
            {filteredHistory.slice(0, 5).map((job) => (
              <button
                key={job.id}
                type="button"
                onClick={() => setActiveJobId(job.id)}
                className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                  activeJobId === job.id
                    ? "border-blue-300 bg-blue-50/50"
                    : "border-slate-100 bg-slate-50/40 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      job.status === "COMPLETED"
                        ? "bg-emerald-100 text-emerald-800"
                        : job.status === "FAILED"
                        ? "bg-red-100 text-red-700"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {job.status}
                  </span>
                  <span className="font-mono text-[11px] text-slate-700 truncate">
                    {job.compression_stats?.bates_start
                      ? `${job.compression_stats.bates_start} to ${job.compression_stats.bates_end}`
                      : job.id.slice(0, 8)}
                  </span>
                </div>

                <div className="text-[11px] text-slate-500 shrink-0">
                  {job.compression_stats?.file_size_bytes
                    ? formatFileSize(job.compression_stats.file_size_bytes)
                    : `${job.progress_percent}%`}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {previewPart && (
        <PdfViewerModal
          isOpen={Boolean(previewPart)}
          onClose={() => setPreviewPart(null)}
          documentId={polledJob?.id || "assembled-dossier"}
          documentTitle={previewPart.part.part_name}
          originalFilename={previewPart.part.filename}
          fileSizeBytes={previewPart.part.file_size_bytes}
          pageCount={previewPart.part.total_pages}
          sha256={previewPart.part.sha256_hash}
          streamUrlOverride={previewPart.url}
        />
      )}
    </div>
  );
}
