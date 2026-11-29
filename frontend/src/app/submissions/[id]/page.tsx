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
  Layers,
  FileText,
  BookOpenCheck,
  HelpCircle,
  CheckCircle2,
  Archive,
} from "lucide-react";
import { useSubmission, useDeleteSubmission } from "@/hooks/useSubmissions";
import { HorizontalJourneyBar, isEntitySatisfied } from "@/components/workspace/HorizontalJourneyBar";
import { RightGuideDrawer } from "@/components/workspace/RightGuideDrawer";
import { SlotActionArea } from "@/components/workspace/SlotActionArea";
import type { PortalGuideMetadata } from "@/components/workspace/PortalFieldsTab";
import { extractVaultDocuments } from "@/lib/evidence-vault";
import {
  PathwayBadge,
  RiskBadge,
  StatusBadge,
} from "@/components/submissions/StatusBadge";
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

  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<
    "CHECKLIST" | "PORTAL_FIELDS" | "ASSEMBLY_CENTER" | "EVIDENCE_VAULT"
  >("CHECKLIST");
  const [portalGuide, setPortalGuide] = useState<PortalGuideMetadata | null>(null);
  const [assemblyGuide, setAssemblyGuide] = useState<PortalGuideMetadata | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Collapsible Right Guide Drawer: defaults open on desktop (>= 768px), persisted in localStorage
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

  // Selected slot state
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);

  const activeEntity = useMemo(() => {
    if (!entities.length) return null;
    if (activeSlotId) {
      const found = entities.find((e) => e.slot_id === activeSlotId);
      if (found) return found;
    }
    return entities[0];
  }, [entities, activeSlotId]);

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

  // Calculate top-bar readiness stats
  const totalSlots = entities.length;
  const satisfiedSlots = entities.filter(isEntitySatisfied).length;
  const progressPercent = totalSlots > 0 ? Math.round((satisfiedSlots / totalSlots) * 100) : 0;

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
    pathway_title?: string;
    device_family_name?: string;
  };
  const pathwayCode = anySub.pathway_code || "MD-14";
  const deviceFamily =
    anySub.device_family_name || submission.device_category.replace("_", " ");

  const activeIsSatisfied = activeEntity ? isEntitySatisfied(activeEntity) : false;

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] overflow-hidden bg-slate-50">
      {/* Compact Header with Readiness Gauge & Collapsible Guide Toggle */}
      <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Left Identity */}
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors shrink-0"
              title="Return to Dashboard"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-sm font-bold text-slate-900">
                  {submission.tracking_code}
                </span>
                <PathwayBadge code={pathwayCode} />
                <RiskBadge riskClass={submission.risk_class} />
                <StatusBadge status={submission.status} />
              </div>
              <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                {deviceFamily} • {submission.filing_modality}
              </p>
            </div>
          </div>

          {/* Right Header Controls: Readiness Pill + Guide Toggle + Actions */}
          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            {/* Compact Top Readiness Pill */}
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <div className="text-xs">
                <span className="font-bold text-slate-900">{progressPercent}% Ready</span>
                <span className="text-slate-500 ml-1.5 font-mono text-[11px]">
                  ({satisfiedSlots}/{totalSlots})
                </span>
              </div>
              <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-200">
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
            </div>

            {/* Guide Drawer Toggle */}
            <button
              type="button"
              onClick={() => toggleGuideDrawer()}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                isGuideOpen
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
              title="Toggle contextual regulatory guide drawer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>{isGuideOpen ? "Guide Open" : "? Open Guide"}</span>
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 hover:text-red-700 transition-colors"
              title="Delete submission workspace"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Delete</span>
            </button>
          </div>
        </div>
      </header>

      {/* Primary Workspace Mode Switcher */}
      <nav className="shrink-0 border-b border-slate-200 bg-white px-4">
        <div className="flex gap-6 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveWorkspaceTab("CHECKLIST")}
            className={`flex items-center gap-2 border-b-2 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeWorkspaceTab === "CHECKLIST"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Guided Filing Steps</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                activeWorkspaceTab === "CHECKLIST"
                  ? "bg-blue-100 text-blue-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {satisfiedSlots}/{totalSlots}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveWorkspaceTab("PORTAL_FIELDS")}
            className={`flex items-center gap-2 border-b-2 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeWorkspaceTab === "PORTAL_FIELDS"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>SUGAM Web-Form Details</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveWorkspaceTab("ASSEMBLY_CENTER")}
            className={`flex items-center gap-2 border-b-2 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeWorkspaceTab === "ASSEMBLY_CENTER"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
            }`}
          >
            <BookOpenCheck className="h-4 w-4" />
            <span>Master Dossier &amp; 10MB Assembly</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveWorkspaceTab("EVIDENCE_VAULT")}
            className={`flex items-center gap-2 border-b-2 py-2.5 text-xs font-bold whitespace-nowrap transition-colors ${
              activeWorkspaceTab === "EVIDENCE_VAULT"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
            }`}
          >
            <Archive className="h-4 w-4" />
            <span>Evidence Vault</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                activeWorkspaceTab === "EVIDENCE_VAULT"
                  ? "bg-blue-100 text-blue-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {vaultDocumentsCount}
            </span>
          </button>
        </div>
      </nav>

      {/* Horizontal Journey Bar (Shown in Guided Filing Steps mode) */}
      {activeWorkspaceTab === "CHECKLIST" && (
        <HorizontalJourneyBar
          entities={entities}
          activeEntity={activeEntity}
          onSelectSlot={(slotId) => setActiveSlotId(slotId)}
        />
      )}

      {/* Main Split Area: Spacious Center Action Canvas + Collapsible Right Guide Drawer */}
      <div className="flex flex-1 overflow-hidden">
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
                onNavigateToVault={() => setActiveWorkspaceTab("EVIDENCE_VAULT")}
                onActiveGuideChange={setAssemblyGuide}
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
              {activeEntity ? (
                <>
                  {/* Compact Step Identity Banner (No Clutter) */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        {activeEntity.slot_title}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {isGuideOpen
                          ? "Complete this requirement below. See regulatory instructions on the right."
                          : "Complete this requirement below, or click '? Open Guide' if you need regulatory help."}
                      </p>
                    </div>

                    <div className="shrink-0">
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

                  {/* Form / Upload Action Canvas Only */}
                  <SlotActionArea
                    submission={submission}
                    submissionId={submissionId}
                    entity={activeEntity}
                  />

                  {/* Bottom Step-by-Step Navigation Bar */}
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
                          : "Proceed to Master Assembly"}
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
              ? assemblyGuide?.title || "Master Dossier & 10MB Assembly Guide"
              : activeWorkspaceTab === "EVIDENCE_VAULT"
              ? "Evidence Vault & Reuse Guide"
              : undefined
          }
          customWhatItIs={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.whatItIs ||
                "Structured metadata values copied into the live SUGAM online portal tabs (Applicant Info, Device Details, Conditional Tech Specs)."
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? assemblyGuide?.whatItIs ||
                "Compiles your Fourth Schedule Device Master File (DMF) and Plant Master File (PMF) into paginated PDFs under 10.0 MB."
              : activeWorkspaceTab === "EVIDENCE_VAULT"
              ? "Central repository showing all PDFs uploaded or generated in this submission and every checklist slot where each file is attached."
              : undefined
          }
          customWhyNeeded={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.whyNeeded ||
                "Generic names, intended use, and shelf life entered here are reused automatically in generated pro-formas so everything matches word-for-word."
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? assemblyGuide?.whyNeeded ||
                "CDSCO reviewers require continuous Bates pagination and a dynamic Table of Contents, while SUGAM enforces a strict 10.0 MB limit per upload."
              : activeWorkspaceTab === "EVIDENCE_VAULT"
              ? "Uploading a document once and reusing its link across applicable requirements prevents duplicate PDF bloat inside assembled dossiers."
              : undefined
          }
          customCitation={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.citation
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? assemblyGuide?.citation
              : undefined
          }
          customSugamLocation={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.sugamLocation
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? assemblyGuide?.sugamLocation
              : undefined
          }
          customTips={
            activeWorkspaceTab === "PORTAL_FIELDS"
              ? portalGuide?.tips
              : activeWorkspaceTab === "ASSEMBLY_CENTER"
              ? assemblyGuide?.tips
              : activeWorkspaceTab === "EVIDENCE_VAULT"
              ? [
                  "Click 'Reuse in Step' on any document row to link it to additional applicable checklist slots without re-uploading.",
                  "Detaching a link from one slot leaves the document intact on any other slots referencing it.",
                ]
              : undefined
          }
          customConnectedSlots={(() => {
            const activeTabGuide =
              activeWorkspaceTab === "PORTAL_FIELDS"
                ? portalGuide
                : activeWorkspaceTab === "ASSEMBLY_CENTER"
                ? assemblyGuide
                : null;
            if (!activeTabGuide) return undefined;
            return activeTabGuide.connectedSlots.map((slot) => {
              const matched = entities.find((e) => e.slot_id === slot.slotId);
              return {
                slotId: slot.slotId,
                label: matched?.slot_title || slot.label,
                isReady: matched ? isEntitySatisfied(matched) : undefined,
              };
            });
          })()}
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
