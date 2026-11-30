"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
  Trash2,
  HelpCircle,
  CheckCircle2,
  FileText,
  BookOpenCheck,
  Archive,
} from "lucide-react";
import { useSubmission, useDeleteSubmission } from "@/hooks/useSubmissions";
import {
  LeftSectionAccordion,
  WorkspaceSectionMode,
  JourneyStage,
  buildJourneyStages,
  isEntitySatisfied,
} from "@/components/workspace/LeftSectionAccordion";
import { RightGuideDrawer } from "@/components/workspace/RightGuideDrawer";
import { SlotActionArea } from "@/components/workspace/SlotActionArea";
import type { PortalGuideMetadata } from "@/components/workspace/PortalFieldsTab";
import { extractVaultDocuments } from "@/lib/evidence-vault";
import { PathwayBadge } from "@/components/submissions/StatusBadge";
import { DeleteSubmissionModal } from "@/components/submissions/DeleteSubmissionModal";

const PortalFieldsTab = dynamic(
  () => import("@/components/workspace/PortalFieldsTab").then((m) => m.PortalFieldsTab),
  { ssr: false }
);
const AssemblyCenterTab = dynamic(
  () => import("@/components/workspace/AssemblyCenterTab").then((m) => m.AssemblyCenterTab),
  { ssr: false }
);
const EvidenceVaultTab = dynamic(
  () => import("@/components/workspace/EvidenceVaultTab").then((m) => m.EvidenceVaultTab),
  { ssr: false }
);

const GUIDE_STORAGE_KEY = "cdsco_guide_drawer_open";

export default function SubmissionWorkspacePage() {
  const router = useRouter();
  const params = useParams();
  const submissionId = String(params?.id || "");
  const { data: submission, isLoading, isError, error, refetch, isFetching } =
    useSubmission(submissionId);
  const deleteMutation = useDeleteSubmission();

  const [activeWorkspaceTab, setActiveWorkspaceTab] =
    useState<WorkspaceSectionMode>("CHECKLIST");
  const [portalGuide, setPortalGuide] = useState<PortalGuideMetadata | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Collapsible Left Section Accordion: expanded by default on desktop
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  // Collapsible Right Guide Drawer: defaults open on desktop, persisted in localStorage
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(true);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(GUIDE_STORAGE_KEY);
      if (saved !== null) {
        setIsGuideOpen(saved === "true");
      } else {
        setIsGuideOpen(window.innerWidth >= 1024);
      }
    } catch {
      setIsGuideOpen(true);
    }
  }, []);

  const toggleGuideDrawer = (nextOpen?: boolean) => {
    setIsGuideOpen((prev) => {
      const target = typeof nextOpen === "boolean" ? nextOpen : !prev;
      try {
        window.localStorage.setItem(GUIDE_STORAGE_KEY, String(target));
      } catch {
        // Ignore storage quota errors
      }
      return target;
    });
  };

  const handleDeleteSubmission = async () => {
    try {
      await deleteMutation.mutateAsync(submissionId);
      setIsDeleteModalOpen(false);
      router.push("/");
    } catch (err) {
      console.error("Failed to delete submission:", err);
    }
  };

  const entities = useMemo(() => submission?.entities || [], [submission]);
  const vaultDocumentsCount = useMemo(
    () => extractVaultDocuments(entities, submission?.evidence_documents).length,
    [entities, submission?.evidence_documents]
  );

  // Pin activeSlotId as soon as entities arrive so updates/generations NEVER shift steps automatically
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  useEffect(() => {
    if (!activeSlotId && entities.length > 0) {
      setActiveSlotId(entities[0].slot_id);
    }
  }, [activeSlotId, entities]);

  const activeEntity = useMemo(() => {
    if (!entities.length) return null;
    if (activeSlotId) {
      const found = entities.find((e) => e.slot_id === activeSlotId);
      if (found) return found;
    }
    return entities[0];
  }, [entities, activeSlotId]);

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

  const handleSelectStage = (stage: JourneyStage) => {
    const firstMissing = stage.items.find((i) => !isEntitySatisfied(i));
    const target = firstMissing || stage.items[0];
    if (target) {
      setActiveSlotId(target.slot_id);
      setActiveWorkspaceTab("CHECKLIST");
    }
  };

  const activeIndex = useMemo(() => {
    if (!activeEntity) return 0;
    const idx = entities.findIndex((e) => e.slot_id === activeEntity.slot_id);
    return idx >= 0 ? idx : 0;
  }, [entities, activeEntity]);

  const handlePrevStep = () => {
    if (activeIndex > 0) {
      setActiveSlotId(entities[activeIndex - 1].slot_id);
    }
  };

  const handleNextStep = () => {
    if (activeIndex < entities.length - 1) {
      setActiveSlotId(entities[activeIndex + 1].slot_id);
    } else {
      setActiveWorkspaceTab("ASSEMBLY_CENTER");
    }
  };

  const totalSlots = entities.length;
  const satisfiedSlots = entities.filter(isEntitySatisfied).length;
  const progressPercent =
    totalSlots > 0 ? Math.round((satisfiedSlots / totalSlots) * 100) : 0;

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center bg-slate-50">
        <div className="text-center space-y-3">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-800">
            Loading your guided filing workspace...
          </h3>
          <p className="text-xs text-slate-500">
            Organizing applicable stages and statutory forms
          </p>
        </div>
      </div>
    );
  }

  if (isError || !submission) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 shadow-xs">
          <AlertTriangle className="h-10 w-10 text-red-600 mx-auto mb-3" />
          <h2 className="text-base font-bold text-red-900">
            Failed to load submission workspace
          </h2>
          <p className="mt-1 text-xs text-red-700">
            {error?.message ||
              `Submission '${submissionId}' could not be retrieved from the server.`}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              Back to Dashboard
            </Link>
            <button
              onClick={() => refetch()}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const anySub = submission as unknown as {
    pathway_code?: string;
    device_family_name?: string;
  };
  const pathwayCode = anySub.pathway_code || "MD-14";
  const deviceFamily =
    anySub.device_family_name || submission.device_category.replace("_", " ");

  const activeIsSatisfied = activeEntity ? isEntitySatisfied(activeEntity) : false;

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] overflow-hidden bg-slate-50">
      {/* Slim Single-Line Workspace Header Bar */}
      <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex items-center justify-between gap-3 overflow-x-auto no-scrollbar">
          {/* Left: Back • Tracking ID • Overall Progress Bar */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <Link
              href="/"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors shrink-0"
              title="Return to Dashboard"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>

            <span
              className="font-mono text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap"
              title={deviceFamily}
            >
              {submission.tracking_code}
            </span>

            <PathwayBadge code={pathwayCode} />

            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progressPercent === 100
                      ? "bg-emerald-500"
                      : progressPercent > 50
                      ? "bg-blue-600"
                      : "bg-amber-500"
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-slate-800 whitespace-nowrap">
                {progressPercent}%
              </span>
              <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                ({satisfiedSlots}/{totalSlots})
              </span>
            </div>
          </div>

          {/* Right: Portal Details • Compile 10MB • Evidence Vault • ? Guide • Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setActiveWorkspaceTab((prev) =>
                  prev === "PORTAL_FIELDS" ? "CHECKLIST" : "PORTAL_FIELDS"
                )
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                activeWorkspaceTab === "PORTAL_FIELDS"
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Portal Details</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveWorkspaceTab((prev) =>
                  prev === "ASSEMBLY_CENTER" ? "CHECKLIST" : "ASSEMBLY_CENTER"
                )
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                activeWorkspaceTab === "ASSEMBLY_CENTER"
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <BookOpenCheck className="h-3.5 w-3.5" />
              <span>Compile 10MB</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveWorkspaceTab((prev) =>
                  prev === "EVIDENCE_VAULT" ? "CHECKLIST" : "EVIDENCE_VAULT"
                )
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                activeWorkspaceTab === "EVIDENCE_VAULT"
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Evidence Vault</span>
              <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] font-mono text-slate-700">
                {vaultDocumentsCount}
              </span>
            </button>

            <span className="h-4 w-px bg-slate-200 mx-0.5" />

            <button
              type="button"
              onClick={() => toggleGuideDrawer()}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                isGuideOpen
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
              title="Toggle contextual regulatory guide drawer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Guide</span>
            </button>

            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 transition-colors"
              title="Refresh submission"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="rounded-lg border border-red-200 bg-red-50/50 p-1.5 text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors"
              title="Delete submission workspace"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Pane Option-B Body: Collapsible Left Accordion + Single-Form Center Canvas + Right Guide */}
      <div className="flex flex-1 overflow-hidden">
        <LeftSectionAccordion
          stages={stages}
          activeStage={activeStage}
          activeEntity={activeEntity}
          activeWorkspaceTab={activeWorkspaceTab}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          onSelectStage={handleSelectStage}
          onSelectSlot={(slotId) => {
            setActiveSlotId(slotId);
            setActiveWorkspaceTab("CHECKLIST");
          }}
        />

        {activeWorkspaceTab === "PORTAL_FIELDS" ? (
          <main className="flex-1 overflow-y-auto bg-slate-50 p-5 sm:p-8">
            <div className="mx-auto max-w-3xl">
              <PortalFieldsTab
                submission={submission}
                pathwayCode={pathwayCode}
                deviceCategory={submission.device_category}
                onNavigateToSlot={(slotId) => {
                  setActiveSlotId(slotId);
                  setActiveWorkspaceTab("CHECKLIST");
                }}
                onActiveGuideChange={setPortalGuide}
              />
            </div>
          </main>
        ) : activeWorkspaceTab === "ASSEMBLY_CENTER" ? (
          <main className="flex-1 overflow-y-auto bg-slate-50 p-5 sm:p-8">
            <div className="mx-auto max-w-4xl">
              <AssemblyCenterTab
                submissionId={submissionId}
                trackingCode={submission.tracking_code}
                entities={entities}
                onNavigateToChecklist={() => setActiveWorkspaceTab("CHECKLIST")}
                onNavigateToSlot={(slotId) => {
                  setActiveSlotId(slotId);
                  setActiveWorkspaceTab("CHECKLIST");
                }}
              />
            </div>
          </main>
        ) : activeWorkspaceTab === "EVIDENCE_VAULT" ? (
          <main className="flex-1 overflow-y-auto bg-slate-50 p-5 sm:p-8">
            <div className="mx-auto max-w-4xl">
              <EvidenceVaultTab
                submission={submission}
                onNavigateToSlot={(slotId) => {
                  setActiveSlotId(slotId);
                  setActiveWorkspaceTab("CHECKLIST");
                }}
              />
            </div>
          </main>
        ) : (
          <main className="flex-1 overflow-y-auto bg-slate-50 p-5 sm:p-8">
            <div className="mx-auto max-w-3xl space-y-5">
              {/* Compact Mobile Section/Step Switcher */}
              {stages.length > 0 && activeEntity && (
                <div className="md:hidden flex items-center gap-2">
                  <select
                    aria-label="Select filing section"
                    value={activeStage?.key || ""}
                    onChange={(e) => {
                      const nextStage = stages.find((s) => s.key === e.target.value);
                      if (nextStage) handleSelectStage(nextStage);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    {stages.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label} ({s.satisfiedCount}/{s.totalCount})
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Select filing step"
                    value={activeEntity.slot_id}
                    onChange={(e) => setActiveSlotId(e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    {(activeStage?.items || entities).map((item, idx) => (
                      <option key={item.slot_id} value={item.slot_id}>
                        {idx + 1}. {item.slot_title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeEntity ? (
                <>
                  {/* Minimal Section + Step Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {activeStage && (
                        <div className="text-xs font-semibold text-blue-700 mb-1">
                          {activeStage.label}
                          <span className="text-slate-400 mx-1.5">•</span>
                          <span className="text-slate-500 font-medium">
                            Step {activeIndexInStage + 1} of {activeStage.items.length}
                          </span>
                        </div>
                      )}
                      <h2 className="text-lg font-bold text-slate-900">
                        {activeEntity.slot_title}
                      </h2>
                    </div>

                    <div className="shrink-0 mt-1">
                      {activeIsSatisfied ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Completed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                          Action Needed
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Form / Upload Action Canvas */}
                  <SlotActionArea
                    submission={submission}
                    submissionId={submissionId}
                    entity={activeEntity}
                  />

                  {/* Bottom Step Navigation Bar */}
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={activeIndex === 0}
                      onClick={handlePrevStep}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Previous Step</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
                    >
                      <span>
                        {activeIndex < entities.length - 1
                          ? "Next Step"
                          : "Proceed to Compile & Export"}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
                  No filing steps available for this submission.
                </div>
              )}
            </div>
          </main>
        )}

        {/* Collapsible Right Contextual Guide Rail */}
        <RightGuideDrawer
          isOpen={isGuideOpen}
          onClose={() => toggleGuideDrawer(false)}
          entity={activeWorkspaceTab === "CHECKLIST" ? activeEntity : null}
          customTitle={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.title || "SUGAM Web-Form Entry Guide"
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? "Compile & Export (10.0 MB PDF)"
              : activeWorkspaceTab === "EVIDENCE_VAULT"
              ? "Evidence Vault & Reuse Guide"
              : undefined
          }
          customWhatItIs={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.whatItIs ||
                "Structured metadata values copied into the live SUGAM online portal tabs (Applicant Info, Device Details, Conditional Tech Specs)."
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? "Compiles all attached Plant Master File (PMF) or Device Master File (DMF) chapter PDFs into a continuous Bates-stamped dossier under 10.0 MB."
              : activeWorkspaceTab === "EVIDENCE_VAULT"
              ? "Central repository showing all PDFs uploaded or generated in this submission and every checklist step where each file is attached."
              : undefined
          }
          customWhyNeeded={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.whyNeeded ||
                "Generic names, intended use, and shelf life entered here are reused automatically in generated pro-formas so everything matches word-for-word."
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? "CDSCO reviewers require continuous Bates pagination and a dynamic Table of Contents, while SUGAM enforces a strict 10.0 MB limit per upload."
              : activeWorkspaceTab === "EVIDENCE_VAULT"
              ? "Uploading a document once and reusing its link across applicable requirements avoids re-uploading the same certificate or report."
              : undefined
          }
          customCitation={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.citation
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? "MDR 2017 Fourth Schedule Parts II & III"
              : undefined
          }
          customSugamLocation={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.sugamLocation
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? "SUGAM Online Portal -> Technical Documents (PMF / DMF Upload)"
              : undefined
          }
          customTips={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.tips
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? [
                  "Attach individual PMF or DMF PDFs inside Stages 3 & 4 of your filing steps before compiling.",
                  "Enable 10.0 MB Optimization Cascade to apply lossless stream compression and smart splitting if needed.",
                ]
              : activeWorkspaceTab === "EVIDENCE_VAULT"
              ? [
                  "Click 'Reuse in Step' and search for any requirement step to attach the file in one click.",
                  "Detaching a link from one step leaves the document intact on any other steps referencing it.",
                ]
              : undefined
          }
          customConnectedSlots={
            activeWorkspaceTab === "PORTAL_FIELDS" && portalGuide
              ? portalGuide.connectedSlots.map((slot) => {
                  const matched = entities.find((e) => e.slot_id === slot.slotId);
                  return {
                    slotId: slot.slotId,
                    label: matched?.slot_title || slot.label,
                    isReady: matched ? isEntitySatisfied(matched) : undefined,
                  };
                })
              : undefined
          }
          onNavigateToSlot={(slotId) => {
            setActiveSlotId(slotId);
            setActiveWorkspaceTab("CHECKLIST");
          }}
        />
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteSubmissionModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteSubmission}
        trackingCode={submission.tracking_code}
        isDeleting={deleteMutation.isPending}
      />
    </div>
  );
}
