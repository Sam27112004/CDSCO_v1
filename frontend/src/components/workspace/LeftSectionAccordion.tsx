"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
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
  { key: string; shortTitle: string; order: number }
> = {
  ADMINISTRATIVE: {
    key: "LEGAL_SETUP",
    shortTitle: "Legal & Setup",
    order: 1,
  },
  ADMINISTRATIVE_LEGAL: {
    key: "LEGAL_SETUP",
    shortTitle: "Legal & Setup",
    order: 1,
  },
  LEGAL_ELIGIBILITY: {
    key: "LEGAL_SETUP",
    shortTitle: "Legal & Setup",
    order: 1,
  },
  REGULATORY_APPROVALS: {
    key: "CERTIFICATES_QMS",
    shortTitle: "Certificates & QMS",
    order: 2,
  },
  QUALITY_CERTIFICATES: {
    key: "CERTIFICATES_QMS",
    shortTitle: "Certificates & QMS",
    order: 2,
  },
  QUALITY_MANAGEMENT_SYSTEM: {
    key: "CERTIFICATES_QMS",
    shortTitle: "Certificates & QMS",
    order: 2,
  },
  FIFTH_SCHEDULE_QMS: {
    key: "CERTIFICATES_QMS",
    shortTitle: "Certificates & QMS",
    order: 2,
  },
  PLANT_MASTER_FILE_APPENDIX_I: {
    key: "PMF",
    shortTitle: "Plant Master",
    order: 3,
  },
  TECHNICAL_DOSSIER_PMF: {
    key: "PMF",
    shortTitle: "Plant Master",
    order: 3,
  },
  DEVICE_MASTER_FILE_APPENDIX_II: {
    key: "DMF",
    shortTitle: "Device Master",
    order: 4,
  },
  TECHNICAL_DOSSIER_DMF: {
    key: "DMF",
    shortTitle: "Device Master",
    order: 4,
  },
  SUPPLEMENTARY: {
    key: "SUPPLEMENTARY",
    shortTitle: "Undertakings",
    order: 5,
  },
  SUPPLEMENTARY_REGULATORY: {
    key: "SUPPLEMENTARY",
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
      shortTitle: "Legal & Setup",
      order: 1,
    };

    let stage = stageMap.get(mapping.key);
    if (!stage) {
      stage = {
        key: mapping.key,
        label: mapping.shortTitle,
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

export interface LeftSectionAccordionProps {
  stages: JourneyStage[];
  activeStage: JourneyStage | null;
  activeEntity: SubmissionEntity | null;
  activeWorkspaceTab: WorkspaceSectionMode;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onSelectStage: (stage: JourneyStage) => void;
  onSelectSlot: (slotId: string) => void;
}

export function LeftSectionAccordion({
  stages,
  activeStage,
  activeEntity,
  activeWorkspaceTab,
  isCollapsed,
  onToggleCollapse,
  onSelectStage,
  onSelectSlot,
}: LeftSectionAccordionProps) {
  const [expandedStageKey, setExpandedStageKey] = useState<string | null>(
    activeStage?.key || null
  );
  const prevStageKeyRef = useRef<string | null>(activeStage?.key || null);
  const prevTabRef = useRef<WorkspaceSectionMode>(activeWorkspaceTab);

  // Sync expanded section only when active stage or tab transitions externally
  useEffect(() => {
    const nextKey = activeStage?.key || null;
    if (
      activeWorkspaceTab === "CHECKLIST" &&
      (prevStageKeyRef.current !== nextKey || prevTabRef.current !== "CHECKLIST")
    ) {
      setExpandedStageKey(nextKey);
    }
    prevStageKeyRef.current = nextKey;
    prevTabRef.current = activeWorkspaceTab;
  }, [activeStage?.key, activeWorkspaceTab]);

  const handleHeaderClick = (stage: JourneyStage) => {
    const isCurrentlyExpanded =
      activeWorkspaceTab === "CHECKLIST" && expandedStageKey === stage.key;

    if (isCurrentlyExpanded) {
      // Clicking the active expanded section collapses it
      setExpandedStageKey(null);
      return;
    }

    setExpandedStageKey(stage.key);
    if (activeStage?.key !== stage.key || activeWorkspaceTab !== "CHECKLIST") {
      onSelectStage(stage);
    }
  };

  if (isCollapsed) {
    return (
      <aside className="hidden md:flex w-11 shrink-0 flex-col items-center border-r border-slate-200 bg-white py-3 gap-2">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          title="Expand sections sidebar"
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>

        <div className="mt-1 flex flex-col gap-1.5">
          {stages.map((stage, idx) => {
            const isExpanded =
              activeWorkspaceTab === "CHECKLIST" &&
              activeStage?.key === stage.key;
            const isComplete =
              stage.totalCount > 0 && stage.satisfiedCount === stage.totalCount;

            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => {
                  onSelectStage(stage);
                  onToggleCollapse();
                }}
                title={`${stage.label} (${stage.satisfiedCount}/${stage.totalCount})`}
                className={`h-7 w-7 rounded-lg text-[11px] font-bold flex items-center justify-center border transition-colors ${
                  isExpanded
                    ? "border-blue-600 bg-blue-600 text-white"
                    : isComplete
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white h-full overflow-hidden">
      {/* Compact Sidebar Header */}
      <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Filing Sections
        </span>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          title="Collapse sections sidebar"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* Accordion List: Only one section expands at a time; clicking it again collapses it */}
      <nav className="flex-1 overflow-y-auto p-2 space-y-1">
        {stages.map((stage) => {
          const isExpanded =
            activeWorkspaceTab === "CHECKLIST" &&
            expandedStageKey === stage.key;
          const isCurrentActiveStage =
            activeWorkspaceTab === "CHECKLIST" &&
            activeStage?.key === stage.key;
          const isComplete =
            stage.totalCount > 0 && stage.satisfiedCount === stage.totalCount;
          const pct =
            stage.totalCount > 0
              ? Math.round((stage.satisfiedCount / stage.totalCount) * 100)
              : 0;

          return (
            <div
              key={stage.key}
              className={`rounded-xl border transition-colors ${
                isExpanded || isCurrentActiveStage
                  ? "border-blue-200 bg-blue-50/30"
                  : "border-transparent hover:bg-slate-50"
              }`}
            >
              {/* Section Header Row */}
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => handleHeaderClick(stage)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  )}
                  <span
                    className={`text-xs font-bold truncate ${
                      isExpanded || isCurrentActiveStage
                        ? "text-blue-900"
                        : isComplete
                        ? "text-emerald-800"
                        : "text-slate-700"
                    }`}
                  >
                    {stage.label}
                  </span>
                </div>

                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-mono font-semibold ${
                    isExpanded || isCurrentActiveStage
                      ? "bg-blue-100 text-blue-800"
                      : isComplete
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {stage.satisfiedCount}/{stage.totalCount}
                </span>
              </button>

              {/* Expanded Body: Thin Section Progress Bar + Direct Step List */}
              {isExpanded && (
                <div className="px-2.5 pb-2.5 pt-0.5 space-y-2">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        pct === 100 ? "bg-emerald-500" : "bg-blue-600"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="space-y-0.5">
                    {stage.items.map((item, idx) => {
                      const satisfied = isEntitySatisfied(item);
                      const isActive = activeEntity?.slot_id === item.slot_id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectSlot(item.slot_id)}
                          title={item.slot_title}
                          className={`w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition-colors ${
                            isActive
                              ? "bg-blue-600 font-semibold text-white shadow-2xs"
                              : satisfied
                              ? "text-emerald-800 hover:bg-emerald-50/80 font-medium"
                              : "text-slate-600 hover:bg-white hover:text-slate-900"
                          }`}
                        >
                          {satisfied ? (
                            <CheckCircle2
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isActive ? "text-emerald-200" : "text-emerald-600"
                              }`}
                            />
                          ) : (
                            <span
                              className={`w-3.5 text-center font-mono text-[10px] shrink-0 ${
                                isActive ? "text-blue-100" : "text-slate-400"
                              }`}
                            >
                              {idx + 1}
                            </span>
                          )}
                          <span className="truncate leading-snug">
                            {item.slot_title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
