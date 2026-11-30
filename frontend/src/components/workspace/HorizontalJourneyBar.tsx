"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ListChecks,
  Search,
  CircleDot,
  FileText,
  BookOpenCheck,
  Archive,
} from "lucide-react";
import { SubmissionEntity } from "@/types/regulatory";

export type WorkspaceSectionMode =
  | "CHECKLIST"
  | "PORTAL_FIELDS"
  | "ASSEMBLY_CENTER"
  | "EVIDENCE_VAULT";

export interface JourneyStage {
  key: string;
  label: string;
  shortTitle: string;
  items: SubmissionEntity[];
  satisfiedCount: number;
  totalCount: number;
}

const CATEGORY_TO_STAGE: Record<
  string,
  { key: string; label: string; shortTitle: string; order: number }
> = {
  ADMINISTRATIVE: {
    key: "LEGAL_SETUP",
    label: "1. Legal & Setup",
    shortTitle: "Legal & Setup",
    order: 1,
  },
  ADMINISTRATIVE_LEGAL: {
    key: "LEGAL_SETUP",
    label: "1. Legal & Setup",
    shortTitle: "Legal & Setup",
    order: 1,
  },
  LEGAL_ELIGIBILITY: {
    key: "LEGAL_SETUP",
    label: "1. Legal & Setup",
    shortTitle: "Legal & Setup",
    order: 1,
  },
  REGULATORY_APPROVALS: {
    key: "CERTIFICATES_QMS",
    label: "2. Certificates & QMS",
    shortTitle: "Certificates & QMS",
    order: 2,
  },
  QUALITY_CERTIFICATES: {
    key: "CERTIFICATES_QMS",
    label: "2. Certificates & QMS",
    shortTitle: "Certificates & QMS",
    order: 2,
  },
  QUALITY_MANAGEMENT_SYSTEM: {
    key: "CERTIFICATES_QMS",
    label: "2. Certificates & QMS",
    shortTitle: "Certificates & QMS",
    order: 2,
  },
  FIFTH_SCHEDULE_QMS: {
    key: "CERTIFICATES_QMS",
    label: "2. Certificates & QMS",
    shortTitle: "Certificates & QMS",
    order: 2,
  },
  PLANT_MASTER_FILE_APPENDIX_I: {
    key: "PMF",
    label: "3. Plant Master (PMF)",
    shortTitle: "Plant Master",
    order: 3,
  },
  TECHNICAL_DOSSIER_PMF: {
    key: "PMF",
    label: "3. Plant Master (PMF)",
    shortTitle: "Plant Master",
    order: 3,
  },
  DEVICE_MASTER_FILE_APPENDIX_II: {
    key: "DMF",
    label: "4. Device Master (DMF)",
    shortTitle: "Device Master",
    order: 4,
  },
  TECHNICAL_DOSSIER_DMF: {
    key: "DMF",
    label: "4. Device Master (DMF)",
    shortTitle: "Device Master",
    order: 4,
  },
  SUPPLEMENTARY: {
    key: "SUPPLEMENTARY",
    label: "5. Undertakings & Labels",
    shortTitle: "Undertakings",
    order: 5,
  },
  SUPPLEMENTARY_REGULATORY: {
    key: "SUPPLEMENTARY",
    label: "5. Undertakings & Labels",
    shortTitle: "Undertakings",
    order: 5,
  },
};

export function isEntitySatisfied(entity: SubmissionEntity): boolean {
  return (
    entity.status === "SATISFIED" ||
    Boolean(entity.evidence_links && entity.evidence_links.length > 0)
  );
}

export function buildJourneyStages(entities: SubmissionEntity[]): JourneyStage[] {
  const stageMap = new Map<string, JourneyStage & { order: number }>();

  for (const entity of entities) {
    const cat = (entity.category || "ADMINISTRATIVE").toUpperCase();
    const mapping = CATEGORY_TO_STAGE[cat] || {
      key: "LEGAL_SETUP",
      label: "1. Legal & Setup",
      shortTitle: "Legal & Setup",
      order: 1,
    };

    let stage = stageMap.get(mapping.key);
    if (!stage) {
      stage = {
        key: mapping.key,
        label: mapping.label,
        shortTitle: mapping.shortTitle,
        order: mapping.order,
        items: [],
        satisfiedCount: 0,
        totalCount: 0,
      };
      stageMap.set(mapping.key, stage);
    }

    stage.items.push(entity);
    stage.totalCount += 1;
    if (isEntitySatisfied(entity)) {
      stage.satisfiedCount += 1;
    }
  }

  return Array.from(stageMap.values())
    .sort((a, b) => a.order - b.order)
    .map((stage, idx) => ({
      key: stage.key,
      label: `${idx + 1}. ${stage.shortTitle}`,
      shortTitle: stage.shortTitle,
      items: stage.items,
      satisfiedCount: stage.satisfiedCount,
      totalCount: stage.totalCount,
    }));
}

export interface HorizontalJourneyBarProps {
  entities: SubmissionEntity[];
  activeEntity: SubmissionEntity | null;
  activeWorkspaceTab: WorkspaceSectionMode;
  vaultDocumentsCount: number;
  onSelectWorkspaceTab: (tab: WorkspaceSectionMode) => void;
  onSelectSlot: (slotId: string) => void;
}

export function HorizontalJourneyBar({
  entities,
  activeEntity,
  activeWorkspaceTab,
  vaultDocumentsCount,
  onSelectWorkspaceTab,
  onSelectSlot,
}: HorizontalJourneyBarProps) {
  const [isJumpOpen, setIsJumpOpen] = useState(false);
  const [jumpSearch, setJumpSearch] = useState("");
  const popoverRef = useRef<HTMLDivElement>(null);

  const stages = useMemo(() => buildJourneyStages(entities), [entities]);

  const activeStage = useMemo(() => {
    if (!activeEntity) return stages[0] || null;
    return (
      stages.find((s) =>
        s.items.some((item) => item.slot_id === activeEntity.slot_id)
      ) ||
      stages[0] ||
      null
    );
  }, [stages, activeEntity]);

  const activeIndexInStage = useMemo(() => {
    if (!activeStage || !activeEntity) return 0;
    const idx = activeStage.items.findIndex(
      (i) => i.slot_id === activeEntity.slot_id
    );
    return idx >= 0 ? idx : 0;
  }, [activeStage, activeEntity]);

  useEffect(() => {
    if (!isJumpOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setIsJumpOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, [isJumpOpen]);

  const handleSelectStage = (stage: JourneyStage) => {
    const firstMissing = stage.items.find((i) => !isEntitySatisfied(i));
    const target = firstMissing || stage.items[0];
    if (target) {
      onSelectSlot(target.slot_id);
      onSelectWorkspaceTab("CHECKLIST");
    }
  };

  const filteredJumpEntities = useMemo(() => {
    const q = jumpSearch.trim().toLowerCase();
    if (!q) return entities;
    return entities.filter(
      (e) =>
        e.slot_title.toLowerCase().includes(q) ||
        e.slot_id.toLowerCase().includes(q)
    );
  }, [entities, jumpSearch]);

  const sectionProgressPercent =
    activeStage && activeStage.totalCount > 0
      ? Math.round((activeStage.satisfiedCount / activeStage.totalCount) * 100)
      : 0;

  return (
    <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3">
      <div className="mx-auto max-w-7xl space-y-3">
        {/* Row 1: Unified Section Tabs (Checklist Sections + Portal Form + Compile 10MB + Vault + Find Any Step) */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            {stages.map((stage) => {
              const isCurrentStage =
                activeWorkspaceTab === "CHECKLIST" &&
                activeStage?.key === stage.key;
              const isStageComplete =
                stage.totalCount > 0 &&
                stage.satisfiedCount === stage.totalCount;

              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => handleSelectStage(stage)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap border transition-all ${
                    isCurrentStage
                      ? "border-blue-600 bg-blue-50 text-blue-800 shadow-2xs ring-1 ring-blue-600/20"
                      : isStageComplete
                      ? "border-emerald-200 bg-emerald-50/50 text-emerald-800 hover:bg-emerald-50"
                      : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {isStageComplete ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : isCurrentStage ? (
                    <CircleDot className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-slate-300 shrink-0" />
                  )}
                  <span>{stage.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                      isCurrentStage
                        ? "bg-blue-100 text-blue-800"
                        : isStageComplete
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200/70 text-slate-600"
                    }`}
                  >
                    {stage.satisfiedCount}/{stage.totalCount}
                  </span>
                </button>
              );
            })}

            <span className="h-5 w-px bg-slate-200 mx-1 shrink-0" />

            <button
              type="button"
              onClick={() => onSelectWorkspaceTab("PORTAL_FIELDS")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap border transition-all ${
                activeWorkspaceTab === "PORTAL_FIELDS"
                  ? "border-blue-600 bg-blue-50 text-blue-800 shadow-2xs ring-1 ring-blue-600/20"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>SUGAM Details</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectWorkspaceTab("ASSEMBLY_CENTER")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap border transition-all ${
                activeWorkspaceTab === "ASSEMBLY_CENTER"
                  ? "border-blue-600 bg-blue-50 text-blue-800 shadow-2xs ring-1 ring-blue-600/20"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <BookOpenCheck className="h-3.5 w-3.5" />
              <span>Compile &amp; Export (10MB)</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectWorkspaceTab("EVIDENCE_VAULT")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap border transition-all ${
                activeWorkspaceTab === "EVIDENCE_VAULT"
                  ? "border-blue-600 bg-blue-50 text-blue-800 shadow-2xs ring-1 ring-blue-600/20"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Evidence Vault</span>
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-700">
                {vaultDocumentsCount}
              </span>
            </button>
          </div>

          {/* Searchable Find Any Step Popover */}
          {entities.length > 0 && (
            <div className="relative shrink-0" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setIsJumpOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <ListChecks className="h-3.5 w-3.5 text-blue-600" />
                <span className="hidden sm:inline">All Steps</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {isJumpOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-40 overflow-hidden">
                  <div className="p-3 border-b border-slate-100 bg-slate-50">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={jumpSearch}
                        onChange={(e) => setJumpSearch(e.target.value)}
                        placeholder="Search any filing step or document..."
                        className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {filteredJumpEntities.map((item) => {
                      const satisfied = isEntitySatisfied(item);
                      const isSelected = activeEntity?.slot_id === item.slot_id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectSlot(item.slot_id);
                            onSelectWorkspaceTab("CHECKLIST");
                            setIsJumpOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors ${
                            isSelected
                              ? "bg-blue-50 text-blue-900"
                              : "hover:bg-slate-50 text-slate-700"
                          }`}
                        >
                          <span className="font-medium truncate">
                            {item.slot_title}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              satisfied
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {satisfied ? "Done" : "Pending"}
                          </span>
                        </button>
                      );
                    })}
                    {filteredJumpEntities.length === 0 && (
                      <div className="p-4 text-center text-xs text-slate-400">
                        No matching steps found.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Row 2 (Checklist Mode): Clear Section Progress Bar + Clickable Named Step Chips */}
        {activeWorkspaceTab === "CHECKLIST" && activeStage && activeEntity && (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 space-y-2">
            {/* Progress Bar Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-slate-800">
                  {activeStage.label}
                </span>
                <span className="text-slate-400">•</span>
                <span className="font-semibold text-blue-700">
                  Step {activeIndexInStage + 1} of {activeStage.items.length}
                </span>
              </div>

              <div className="flex items-center gap-2.5 sm:w-64 shrink-0">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      sectionProgressPercent === 100
                        ? "bg-emerald-500"
                        : "bg-blue-600"
                    }`}
                    style={{ width: `${sectionProgressPercent}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono font-bold text-slate-600 shrink-0">
                  {activeStage.satisfiedCount}/{activeStage.totalCount} ({sectionProgressPercent}%)
                </span>
              </div>
            </div>

            {/* Direct Clickable Named Step Chips for Active Section */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {activeStage.items.map((item, idx) => {
                const satisfied = isEntitySatisfied(item);
                const isActive = item.slot_id === activeEntity.slot_id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSlot(item.slot_id)}
                    title={item.slot_title}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors shrink-0 ${
                      isActive
                        ? "border-blue-600 bg-blue-600 text-white shadow-2xs"
                        : satisfied
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700"
                    }`}
                  >
                    {satisfied ? (
                      <CheckCircle2
                        className={`h-3 w-3 shrink-0 ${
                          isActive ? "text-emerald-200" : "text-emerald-600"
                        }`}
                      />
                    ) : (
                      <span className="font-mono text-[10px] opacity-80">
                        {idx + 1}.
                      </span>
                    )}
                    <span className="max-w-[180px] truncate">
                      {item.slot_title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
