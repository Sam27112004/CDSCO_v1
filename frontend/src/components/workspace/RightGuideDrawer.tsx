"use client";

import React from "react";
import {
  BookOpen,
  Building,
  Calendar,
  CheckSquare,
  ExternalLink,
  Info,
  Scale,
  ShieldAlert,
  X,
} from "lucide-react";
import { SubmissionEntity } from "@/types/regulatory";

export interface ConnectedSlotGuideItem {
  slotId: string;
  label: string;
  isReady?: boolean;
}

export interface RightGuideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  entity?: SubmissionEntity | null;
  customTitle?: string;
  customWhatItIs?: string;
  customWhyNeeded?: string;
  customCitation?: string;
  customSugamLocation?: string;
  customTips?: string[];
  customConnectedSlots?: ConnectedSlotGuideItem[];
  onNavigateToSlot?: (slotId: string) => void;
}

export function RightGuideDrawer({
  isOpen,
  onClose,
  entity,
  customTitle,
  customWhatItIs,
  customWhyNeeded,
  customCitation,
  customSugamLocation,
  customTips,
  customConnectedSlots,
  onNavigateToSlot,
}: RightGuideDrawerProps) {
  if (!isOpen) return null;

  const guidance = entity?.guidance;
  const citation = customCitation || guidance?.official_citation;
  const sugamLocation = customSugamLocation || guidance?.target_sugam_location;
  const mandatoryInclusions = guidance?.mandatory_inclusions || [];
  const criticalPitfalls = guidance?.critical_pitfalls || customTips || [];

  return (
    <aside className="w-full md:w-80 lg:w-96 shrink-0 border-l border-slate-200 bg-white flex flex-col h-full overflow-hidden">
      {/* Drawer Header */}
      <div className="shrink-0 flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700">
          <BookOpen className="h-4 w-4" />
          <span>Regulatory Guide</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          title="Hide regulatory guide"
        >
          <span>Hide</span>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Scrollable Guide Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            {customTitle || entity?.slot_title || "Contextual Guidance"}
          </h3>
          {citation && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
              <Scale className="h-3 w-3 text-blue-600" />
              <span>{citation}</span>
            </div>
          )}
        </div>

        {!guidance && !customWhatItIs ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-500 flex items-start gap-2.5">
            <Info className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              Upload a clean PDF scan or complete the guided questions on the left to satisfy this requirement.
            </span>
          </div>
        ) : (
          <>
            {/* What is required */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                What is required?
              </div>
              <p className="text-slate-800 leading-relaxed font-medium">
                {customWhatItIs ||
                  guidance?.what_it_is ||
                  "Statutory evidence satisfying this MDR 2017 requirement."}
              </p>
            </div>

            {/* Why CDSCO asks for it */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Why CDSCO asks for it
              </div>
              <p className="text-slate-700 leading-relaxed">
                {customWhyNeeded ||
                  guidance?.why_it_is_needed ||
                  "Mandated under Medical Devices Rules, 2017 to verify compliance."}
              </p>
            </div>

            {/* Issuer / Validity / SUGAM Tab */}
            {(guidance || sugamLocation) && (
              <div className="space-y-2">
                {guidance && (
                  <>
                    <div className="flex items-start gap-2 rounded-lg border border-slate-200 p-2.5">
                      <Building className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                          Who Issues It
                        </span>
                        <span className="font-semibold text-slate-800">
                          {guidance.who_issues || "Manufacturer / Authority"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 rounded-lg border border-slate-200 p-2.5">
                      <Calendar className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                          Validity Requirement
                        </span>
                        <span className="font-semibold text-slate-800">
                          {guidance.validity_period || "Valid on filing date"}
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {sugamLocation && (
                  <div className="flex items-start gap-2 rounded-lg border border-slate-200 p-2.5">
                    <ExternalLink className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        SUGAM Portal Location
                      </span>
                      <span className="font-semibold text-slate-800">
                        {sugamLocation}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Connected Evidence Slots (used in Portal Fields & Dossier Sync) */}
            {customConnectedSlots && customConnectedSlots.length > 0 && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  Connected Evidence Slots
                </div>
                <div className="space-y-1.5">
                  {customConnectedSlots.map((slot) => (
                    <div
                      key={slot.slotId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-blue-100 bg-white px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                            Slot {slot.slotId}
                          </span>
                          {typeof slot.isReady === "boolean" && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                                slot.isReady
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-amber-100 text-amber-700"
                              }`}
                            >
                              {slot.isReady ? "Ready" : "Pending"}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-medium text-slate-700 truncate mt-0.5">
                          {slot.label}
                        </p>
                      </div>
                      {onNavigateToSlot && (
                        <button
                          type="button"
                          onClick={() => onNavigateToSlot(slot.slotId)}
                          className="shrink-0 inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100 transition-colors"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Mandatory Inclusions */}
            {mandatoryInclusions.length > 0 && (
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <CheckSquare className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Checklist &amp; Required Contents</span>
                </div>
                <ul className="space-y-1.5 text-slate-600">
                  {mandatoryInclusions.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-[10px] font-bold text-slate-400 mt-0.5">
                        {idx + 1}.
                      </span>
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Critical Pitfalls */}
            {criticalPitfalls.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-amber-900">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                  <span>Common Pitfalls to Avoid</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-amber-800">
                  {criticalPitfalls.map((pitfall, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {pitfall}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
