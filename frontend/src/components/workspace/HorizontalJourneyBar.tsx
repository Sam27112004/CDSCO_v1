"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ListChecks,
  Search,
  CircleDot,
} from "lucide-react";
import { SubmissionEntity } from "@/types/regulatory";

export interface JourneyStage {
  key: string;
  label: string;
  shortTitle: string;
  items: SubmissionEntity[];
  satisfiedCount: number;
  totalCount: number;
}

const CATEGORY_TO_STAGE: Record<string, { key: string; label: string; shortTitle: string; order: number }> = {
  ADMINISTRATIVE: { key: "LEGAL_SETUP", label: "1. Legal & Setup", shortTitle: "Legal & Setup", order: 1 },
  ADMINISTRATIVE_LEGAL: { key: "LEGAL_SETUP", label: "1. Legal & Setup", shortTitle: "Legal & Setup", order: 1 },
  LEGAL_ELIGIBILITY: { key: "LEGAL_SETUP", label: "1. Legal & Setup", shortTitle: "Legal & Setup", order: 1 },
  REGULATORY_APPROVALS: { key: "CERTIFICATES_QMS", label: "2. Certificates & QMS", shortTitle: "Certificates & QMS", order: 2 },
  QUALITY_CERTIFICATES: { key: "CERTIFICATES_QMS", label: "2. Certificates & QMS", shortTitle: "Certificates & QMS", order: 2 },
  QUALITY_MANAGEMENT_SYSTEM: { key: "CERTIFICATES_QMS", label: "2. Certificates & QMS", shortTitle: "Certificates & QMS", order: 2 },
  FIFTH_SCHEDULE_QMS: { key: "CERTIFICATES_QMS", label: "2. Certificates & QMS", shortTitle: "Certificates & QMS", order: 2 },
  PLANT_MASTER_FILE_APPENDIX_I: { key: "PMF", label: "3. Plant Master (PMF)", shortTitle: "Plant Master", order: 3 },
  TECHNICAL_DOSSIER_PMF: { key: "PMF", label: "3. Plant Master (PMF)", shortTitle: "Plant Master", order: 3 },
  DEVICE_MASTER_FILE_APPENDIX_II: { key: "DMF", label: "4. Device Master (DMF)", shortTitle: "Device Master", order: 4 },
  TECHNICAL_DOSSIER_DMF: { key: "DMF", label: "4. Device Master (DMF)", shortTitle: "Device Master", order: 4 },
  SUPPLEMENTARY: { key: "SUPPLEMENTARY", label: "5. Undertakings & Labels", shortTitle: "Undertakings", order: 5 },
  SUPPLEMENTARY_REGULATORY: { key: "SUPPLEMENTARY", label: "5. Undertakings & Labels", shortTitle: "Undertakings", order: 5 },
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
  onSelectSlot: (slotId: string) => void;
}

export function HorizontalJourneyBar({
  entities,
  activeEntity,
  onSelectSlot,
}: HorizontalJourneyBarProps) {
  const [isJumpOpen, setIsJumpOpen] = useState(false);
  const [jumpSearch, setJumpSearch] = useState("");
  const popoverRef = useRef<HTMLDivElement>(null);

  const stages = useMemo(() => buildJourneyStages(entities), [entities]);

  const activeStage = useMemo(() => {
    if (!activeEntity) return stages[0] || null;
    return (
      stages.find((s) => s.items.some((item) => item.slot_id === activeEntity.slot_id)) ||
      stages[0] ||
      null
    );
  }, [stages, activeEntity]);

  const activeIndexInStage = useMemo(() => {
    if (!activeStage || !activeEntity) return 0;
    const idx = activeStage.items.findIndex((i) => i.slot_id === activeEntity.slot_id);
    return idx >= 0 ? idx : 0;
  }, [activeStage, activeEntity]);

  // Close Jump-to-Step popover on outside click
  useEffect(() => {
    if (!isJumpOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsJumpOpen(false);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, [isJumpOpen]);

  const handleSelectStage = (stage: JourneyStage) => {
    // Jump to first incomplete item in stage, or first item if all satisfied
    const firstMissing = stage.items.find((i) => !isEntitySatisfied(i));
    const target = firstMissing || stage.items[0];
    if (target) {
      onSelectSlot(target.slot_id);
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

  if (!stages.length) return null;

  return (
    <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3">
      <div className="mx-auto max-w-7xl space-y-2.5">
        {/* Stage Milestone Pills (Free Click Navigation) */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            {stages.map((stage) => {
              const isCurrentStage = activeStage?.key === stage.key;
              const isStageComplete = stage.totalCount > 0 && stage.satisfiedCount === stage.totalCount;

              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => handleSelectStage(stage)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap border transition-all ${
                    isCurrentStage
                      ? "border-blue-600 bg-blue-50 text-blue-800 shadow-2xs ring-1 ring-blue-600/20"
                      : isStageComplete
                      ? "border-emerald-200 bg-emerald-50/50 text-emerald-800 hover:bg-emerald-50"
                      : "border-slate-200 bg-slate-50/60 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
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
          </div>

          {/* Non-linear Jump to Step Popover */}
          <div className="relative shrink-0" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setIsJumpOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ListChecks className="h-3.5 w-3.5 text-blue-600" />
              <span className="hidden sm:inline">Jump to Step</span>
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
                      placeholder="Find a specific document or step..."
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
                          setIsJumpOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors ${
                          isSelected ? "bg-blue-50 text-blue-900" : "hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span className="font-medium truncate">{item.slot_title}</span>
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
        </div>

        {/* Sub-Step Pill Strip within Active Stage */}
        {activeStage && activeEntity && (
          <div className="flex items-center justify-between gap-3 pt-1 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                Step {activeIndexInStage + 1} of {activeStage.items.length}
              </span>
              <span className="font-bold text-slate-900 truncate">
                {activeEntity.slot_title}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-1 shrink-0">
              {activeStage.items.map((item, idx) => {
                const satisfied = isEntitySatisfied(item);
                const isActive = item.slot_id === activeEntity.slot_id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.slot_title}
                    onClick={() => onSelectSlot(item.slot_id)}
                    className={`h-2.5 rounded-full transition-all ${
                      isActive
                        ? "w-7 bg-blue-600"
                        : satisfied
                        ? "w-2.5 bg-emerald-500 hover:bg-emerald-600"
                        : "w-2.5 bg-slate-300 hover:bg-slate-400"
                    }`}
                    aria-label={`Go to step ${idx + 1}: ${item.slot_title}`}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
