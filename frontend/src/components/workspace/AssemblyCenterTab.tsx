"use client";

import React, { useState, useEffect, useMemo } from "react";
import dynamic from "next/dynamic";
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CircleDashed,
  Download,
  Eye,
  FileCheck2,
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
import type { PortalGuideMetadata } from "@/components/workspace/PortalFieldsTab";

const PdfViewerModal = dynamic(
  () => import("@/components/workspace/PdfViewerModal").then((m) => m.PdfViewerModal),
  { ssr: false }
);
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

export interface AssemblyCenterTabProps {
  submissionId: string;
  trackingCode: string;
  entities?: SubmissionEntity[];
  onNavigateToChecklist?: () => void;
  onNavigateToSlot?: (slotId: string) => void;
  onNavigateToVault?: () => void;
  onActiveGuideChange?: (guide: PortalGuideMetadata) => void;
}

interface ChapterGroup {
  key: string;
  rootChapter: ChapterManifestItem;
  items: ChapterManifestItem[];
  satisfiedCount: number;
  applicableCount: number;
}

function groupChaptersByRoot(chapters: ChapterManifestItem[]): ChapterGroup[] {
  const groups: ChapterGroup[] = [];
  const byCode = new Map<string, ChapterGroup>();

  for (const ch of chapters) {
    if (ch.level === 1 || !ch.parent_code) {
      const group: ChapterGroup = {
        key: ch.code,
        rootChapter: ch,
        items: [ch],
        satisfiedCount: ch.is_applicable && ch.satisfied ? 1 : 0,
        applicableCount: ch.is_applicable ? 1 : 0,
      };
      groups.push(group);
      byCode.set(ch.code, group);
    } else {
      const parent = byCode.get(ch.parent_code) || groups[groups.length - 1];
      if (parent) {
        parent.items.push(ch);
        if (ch.is_applicable) {
          parent.applicableCount += 1;
          if (ch.satisfied) parent.satisfiedCount += 1;
        }
      } else {
        const orphan: ChapterGroup = {
          key: ch.code,
          rootChapter: ch,
          items: [ch],
          satisfiedCount: ch.is_applicable && ch.satisfied ? 1 : 0,
          applicableCount: ch.is_applicable ? 1 : 0,
        };
        groups.push(orphan);
        byCode.set(ch.code, orphan);
      }
    }
  }

  return groups;
}

export function AssemblyCenterTab({
  submissionId,
  trackingCode,
  entities = [],
  onNavigateToChecklist,
  onNavigateToSlot,
  onNavigateToVault,
  onActiveGuideChange,
}: AssemblyCenterTabProps) {
  const [dossierType, setDossierType] = useState<DossierType>("DMF");
  const [batesPrefix, setBatesPrefix] = useState<string>("DMF");
  const [includeCoverToc, setIncludeCoverToc] = useState<boolean>(true);
  const [optimizeThreshold, setOptimizeThreshold] = useState<boolean>(true);
  const [forceSplit, setForceSplit] = useState<boolean>(false);

  const [activeStepKey, setActiveStepKey] = useState<string>("");
  const [selectedItemCode, setSelectedItemCode] = useState<string | null>(null);
  const [showExemptItems, setShowExemptItems] = useState<boolean>(false);

  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [previewPart, setPreviewPart] = useState<{
    part: DossierPartMetadata;
    url: string;
  } | null>(null);

  const {
    data: manifest,
    isLoading: isLoadingManifest,
    isError: isManifestError,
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

  const chapters: ChapterManifestItem[] = useMemo(
    () => manifest?.chapters || [],
    [manifest]
  );

  const chapterGroups = useMemo(() => {
    const allGroups = groupChaptersByRoot(chapters);
    return showExemptItems
      ? allGroups
      : allGroups.filter((g) => g.applicableCount > 0 || g.items.some((i) => i.is_applicable));
  }, [chapters, showExemptItems]);

  // Default initial active chapter once manifest loads; never override user's COMPILE selection
  useEffect(() => {
    if (chapterGroups.length > 0) {
      if (!activeStepKey) {
        setActiveStepKey(chapterGroups[0].key);
      } else if (
        activeStepKey !== "COMPILE" &&
        !chapterGroups.some((g) => g.key === activeStepKey)
      ) {
        setActiveStepKey(chapterGroups[0].key);
      }
    } else if (!isLoadingManifest && !activeStepKey) {
      setActiveStepKey("COMPILE");
    }
  }, [chapterGroups, activeStepKey, isLoadingManifest]);

  const activeGroup = useMemo(
    () => chapterGroups.find((g) => g.key === activeStepKey) || null,
    [chapterGroups, activeStepKey]
  );

  const activeGroupIndex = useMemo(
    () => chapterGroups.findIndex((g) => g.key === activeStepKey),
    [chapterGroups, activeStepKey]
  );

  const visibleGroupItems = useMemo(() => {
    if (!activeGroup) return [];
    return showExemptItems
      ? activeGroup.items
      : activeGroup.items.filter((ch) => ch.is_applicable);
  }, [activeGroup, showExemptItems]);

  const focusedClause = useMemo(() => {
    if (!activeGroup) return null;
    if (selectedItemCode) {
      const match = activeGroup.items.find((i) => i.code === selectedItemCode);
      if (match) return match;
    }
    return visibleGroupItems[0] || activeGroup.rootChapter;
  }, [activeGroup, selectedItemCode, visibleGroupItems]);

  // Sync Right Guide Drawer dynamically with active chapter item or Compile step
  useEffect(() => {
    if (!onActiveGuideChange) return;
    if (activeStepKey === "COMPILE" || !focusedClause) {
      onActiveGuideChange({
        partId: "compile",
        title: `${dossierType} Master Compilation & 10MB Check`,
        whatItIs:
          dossierType === "DMF"
            ? "Compiles your applicable Fourth Schedule Part III Device Master File chapters into a continuous Bates-stamped PDF under 10.0 MB."
            : "Compiles your Fourth Schedule Part II Plant Master File chapters into a continuous Bates-stamped PDF under 10.0 MB.",
        whyNeeded:
          "CDSCO examiners require sequential bookmarks, Table of Contents pagination, and strict adherence to SUGAM's 10.0 MB per-file upload ceiling.",
        citation:
          dossierType === "DMF"
            ? "MDR 2017 Fourth Schedule Part III"
            : "MDR 2017 Fourth Schedule Part II",
        sugamLocation: `SUGAM Online Portal -> Technical Documents -> ${dossierType}`,
        tips: [
          "Ensure all mandatory chapters show Satisfied before triggering compilation.",
          "Enable 10.0 MB Optimization Cascade for lossless stream deflation and automatic splitting if oversized.",
        ],
        connectedSlots: [],
      });
      return;
    }

    const matchedSlot = findMatchingEntityForChapter(focusedClause, entities);
    onActiveGuideChange({
      partId: focusedClause.code,
      title: `Chapter ${focusedClause.chapter_number}: ${focusedClause.title}`,
      whatItIs:
        focusedClause.description ||
        `Statutory dossier section required under ${focusedClause.statutory_citation}.`,
      whyNeeded:
        focusedClause.applicability_reason ||
        "Activated based on your product risk classification and technical profile.",
      citation: focusedClause.statutory_citation,
      sugamLocation: `${dossierType} Dossier -> Chapter ${focusedClause.chapter_number}`,
      tips: focusedClause.satisfied
        ? ["Evidence is attached and will be stitched in sequence during compilation."]
        : [
            "Upload or attach the supporting PDF for this chapter from Guided Filing Steps or your Evidence Vault.",
          ],
      connectedSlots: matchedSlot
        ? [{ slotId: matchedSlot.slot_id, label: matchedSlot.slot_title }]
        : [],
    });
  }, [activeStepKey, focusedClause, dossierType, entities, onActiveGuideChange]);

  const handleSwitchDossierType = (nextType: DossierType) => {
    setDossierType(nextType);
    setBatesPrefix(nextType);
    setSelectedItemCode(null);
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
      setActiveStepKey("COMPILE");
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

  const handleGoPrevChapter = () => {
    if (activeStepKey === "COMPILE") {
      if (chapterGroups.length > 0) {
        setActiveStepKey(chapterGroups[chapterGroups.length - 1].key);
        setSelectedItemCode(null);
      }
      return;
    }
    if (activeGroupIndex > 0) {
      setActiveStepKey(chapterGroups[activeGroupIndex - 1].key);
      setSelectedItemCode(null);
    }
  };

  const handleGoNextChapter = () => {
    if (activeGroupIndex >= 0 && activeGroupIndex < chapterGroups.length - 1) {
      setActiveStepKey(chapterGroups[activeGroupIndex + 1].key);
      setSelectedItemCode(null);
    } else {
      setActiveStepKey("COMPILE");
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Top Mode & Action Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-blue-700">
            <BookOpen className="h-4 w-4" />
            <span>Master Dossier Chapter Journey ({trackingCode})</span>
          </div>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">
            {manifest?.dossier_title ||
              (dossierType === "DMF"
                ? "Device Master File (DMF)"
                : "Plant Master File (PMF)")}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Review one chapter at a time, attach missing reports, then compile under the 10.0 MB SUGAM threshold.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* DMF / PMF Switcher */}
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
            title="Refresh chapter status"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Horizontal Chapter-by-Chapter Journey Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold uppercase tracking-wider text-slate-500">
            Chapter Journey ({satisfiedCount}/{applicableCount} Applicable Sections Ready)
          </span>
          <label className="inline-flex items-center gap-1.5 text-slate-500 cursor-pointer">
            <input
              type="checkbox"
              checked={showExemptItems}
              onChange={(e) => setShowExemptItems(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
            />
            <span>Show exempt chapters</span>
          </label>
        </div>

        {isLoadingManifest ? (
          <div className="py-3 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>Loading {dossierType} chapter structure...</span>
          </div>
        ) : isManifestError ? (
          <div className="py-2 text-xs text-red-600">
            Failed to load chapter manifest. Click refresh above to retry.
          </div>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {chapterGroups.map((group) => {
              const isSelected = activeStepKey === group.key;
              const allDone =
                group.applicableCount > 0 &&
                group.satisfiedCount === group.applicableCount;

              return (
                <button
                  key={group.key}
                  type="button"
                  onClick={() => {
                    setActiveStepKey(group.key);
                    setSelectedItemCode(null);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
                    isSelected
                      ? "border-blue-600 bg-blue-50 text-blue-800 shadow-2xs"
                      : allDone
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/70"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {allDone ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <CircleDashed
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected ? "text-blue-600" : "text-amber-500"
                      }`}
                    />
                  )}
                  <span className="font-mono text-[11px] font-bold">
                    Ch {group.rootChapter.chapter_number}
                  </span>
                  <span className="max-w-[140px] truncate">
                    {group.rootChapter.title}
                  </span>
                  <span className="rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-mono text-slate-600 border border-slate-200/80">
                    {group.satisfiedCount}/{group.applicableCount}
                  </span>
                </button>
              );
            })}

            {/* Final Step: Compile & 10MB Assembly */}
            <button
              type="button"
              onClick={() => setActiveStepKey("COMPILE")}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                activeStepKey === "COMPILE"
                  ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                  : "border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100"
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Compile &amp; 10MB Export</span>
            </button>
          </div>
        )}
      </div>

      {/* CENTER WORKSPACE: EITHER ACTIVE CHAPTER ITEMS OR COMPILE + 10MB GAUGE */}
      {activeStepKey !== "COMPILE" && activeGroup ? (
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-bold text-blue-700">
                  Chapter {activeGroup.rootChapter.chapter_number}
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {activeGroup.rootChapter.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any line item to view its MDR 2017 guidance in the Right Guide Drawer.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-blue-800 shrink-0">
                {activeGroup.satisfiedCount} of {activeGroup.applicableCount} Complete
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {visibleGroupItems.map((ch) => {
                const isFocused = focusedClause?.code === ch.code;
                const matchedSlot = findMatchingEntityForChapter(ch, entities);
                const docCount = ch.attached_document_ids?.length || 0;

                return (
                  <div
                    key={ch.code}
                    onClick={() => setSelectedItemCode(ch.code)}
                    className={`px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 cursor-pointer transition-colors ${
                      isFocused
                        ? "bg-blue-50/50 border-l-4 border-l-blue-600"
                        : !ch.is_applicable
                        ? "bg-slate-50/60 opacity-60"
                        : "hover:bg-slate-50/70"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="mt-0.5 shrink-0">
                        {!ch.is_applicable ? (
                          <CircleDashed className="h-4 w-4 text-slate-400" />
                        ) : ch.satisfied ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <CircleDashed className="h-4 w-4 text-amber-500" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-slate-700">
                            {ch.chapter_number}
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {ch.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {ch.statutory_citation}
                        </p>
                        {!ch.is_applicable && (
                          <span className="inline-block mt-1 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            Exempt ({ch.applicability_reason})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {!ch.is_applicable ? null : ch.satisfied ? (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                            <FileCheck2 className="h-3 w-3" />
                            {docCount} {docCount === 1 ? "PDF" : "PDFs"}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (matchedSlot && onNavigateToSlot) {
                                onNavigateToSlot(matchedSlot.slot_id);
                              } else {
                                onNavigateToChecklist?.();
                              }
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                            Action Needed
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (matchedSlot && onNavigateToSlot) {
                                onNavigateToSlot(matchedSlot.slot_id);
                              } else {
                                onNavigateToChecklist?.();
                              }
                            }}
                            className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white hover:bg-blue-700"
                          >
                            Fix / Upload
                          </button>
                          {onNavigateToVault && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onNavigateToVault();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              title="Pick existing file from Evidence Vault"
                            >
                              <Archive className="h-3 w-3 text-blue-600" />
                              <span>Vault</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Chapter-by-Chapter Footer Navigation */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={activeGroupIndex <= 0}
              onClick={handleGoPrevChapter}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Previous Chapter</span>
            </button>

            <button
              type="button"
              onClick={handleGoNextChapter}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
            >
              <span>
                {activeGroupIndex < chapterGroups.length - 1
                  ? `Next Chapter (${chapterGroups[activeGroupIndex + 1].rootChapter.chapter_number})`
                  : "Proceed to Compile & 10MB Export"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        /* COMPILE & 10MB EXPORT STEP */
        <div className="space-y-5">
          {/* Bates & Optimization Settings + Trigger */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Compile Master {dossierType} &amp; 10.0 MB Threshold Optimization
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-bold text-slate-700">
                <Tag className="h-3 w-3 text-blue-600" />
                Bates Stamp: {batesPrefix.trim().toUpperCase() || dossierType}-0001
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="bates-prefix-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Continuous Bates Prefix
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
                  Stamped on bottom-right margin of every assembled page.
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
                      Statutory Cover Page &amp; Dynamic TOC
                    </strong>
                    <span className="text-[11px] text-slate-500">
                      Two-pass offset pagination &amp; bookmark tree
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
                      10.0 MB SUGAM Optimization Cascade
                    </strong>
                    <span className="text-[11px] text-slate-500">
                      Lossless deflation + 150 DPI resampling + fallback split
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
                      Force Tier 3 Split (Core + Annexures)
                    </strong>
                    <span className="text-[11px] text-slate-500">
                      Separate bulky test reports into cross-referenced annexures
                    </span>
                  </span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-3">
                {chapterGroups.length > 0 && (
                  <button
                    type="button"
                    onClick={handleGoPrevChapter}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Chapters</span>
                  </button>
                )}
                <span className="text-xs text-slate-500">
                  {satisfiedCount === 0 ? (
                    <span className="text-amber-700 font-medium">
                      Attach at least one chapter PDF before compiling.
                    </span>
                  ) : (
                    <span>
                      <strong className="text-slate-900">
                        {satisfiedCount}/{applicableCount}
                      </strong>{" "}
                      chapters ready for compilation.
                    </span>
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={handleTriggerAssembly}
                disabled={isJobRunning || satisfiedCount === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 transition-colors"
              >
                {isJobRunning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Assembling {dossierType}...</span>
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

          {/* Active Polling Banner */}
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
                    polledJob.status === "FAILED"
                      ? "text-red-900"
                      : "text-blue-900"
                  }
                >
                  {polledJob.status === "FAILED"
                    ? "Assembly Job Failed"
                    : `Assembling ${dossierType} (${polledJob.compression_stats?.stage || polledJob.status})`}
                </span>
                <span className="font-mono text-slate-700">
                  {polledJob.progress_percent}%
                </span>
              </div>

              {polledJob.status === "FAILED" ? (
                <p className="text-xs text-red-700">
                  {polledJob.error_message ||
                    "An unexpected error occurred during assembly."}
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

          {/* Compiled Multi-Part Artifacts */}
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
                          onClick={() =>
                            setPreviewPart({ part, url: inlineUrl })
                          }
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

          {/* Recent Assembly Job History */}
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
        </div>
      )}

      {/* In-Browser Compiled Dossier Preview Modal */}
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
