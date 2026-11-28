"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  FileText,
  Plus,
  CheckCircle2,
  AlertTriangle,
  FolderArchive,
  ArrowRight,
  Layers,
  Search,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useSubmissions, useDeleteSubmission } from "@/hooks/useSubmissions";
import { PathwayBadge, RiskBadge } from "@/components/submissions/StatusBadge";
import { DeleteSubmissionModal } from "@/components/submissions/DeleteSubmissionModal";

type StatusFilter = "ALL" | "IN_PROGRESS" | "READY" | "ATTENTION";

function derivePlainStageLabel(
  status: string,
  progressPercent: number,
  blockersCount: number
): { label: string; toneClass: string; isReady: boolean } {
  const normalized = status.toUpperCase();
  if (normalized === "SUBMISSION_READY" || normalized === "APPROVED" || progressPercent === 100) {
    return {
      label: "Ready to File",
      toneClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      isReady: true,
    };
  }
  if (blockersCount > 0 || normalized === "QUERIED" || normalized === "REJECTED") {
    return {
      label: "Needs Attention",
      toneClass: "bg-red-50 text-red-700 border-red-200",
      isReady: false,
    };
  }
  if (progressPercent < 20) {
    return {
      label: "1. Applicant & Fee Setup",
      toneClass: "bg-slate-100 text-slate-700 border-slate-200",
      isReady: false,
    };
  }
  if (progressPercent < 45) {
    return {
      label: "2. Legal & Authorization",
      toneClass: "bg-blue-50 text-blue-700 border-blue-200",
      isReady: false,
    };
  }
  if (progressPercent < 70) {
    return {
      label: "3. Certificates & QMS",
      toneClass: "bg-blue-50 text-blue-700 border-blue-200",
      isReady: false,
    };
  }
  if (progressPercent < 90) {
    return {
      label: "4. Technical Dossier (PMF/DMF)",
      toneClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
      isReady: false,
    };
  }
  return {
    label: "5. Final Assembly & Review",
    toneClass: "bg-blue-50 text-blue-800 border-blue-200",
    isReady: false,
  };
}

export default function PortfolioDashboardPage() {
  const {
    data: submissions,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useSubmissions();
  const deleteMutation = useDeleteSubmission();
  const [searchQuery, setSearchQuery] = useState("");
  const [pathwayFilter, setPathwayFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [submissionToDelete, setSubmissionToDelete] = useState<{
    id: string;
    tracking_code: string;
  } | null>(null);

  const handleDeleteSubmission = async () => {
    if (!submissionToDelete) return;
    try {
      await deleteMutation.mutateAsync(submissionToDelete.id);
      setSubmissionToDelete(null);
    } catch (err) {
      console.error("Failed to delete submission:", err);
    }
  };

  const items = useMemo(() => submissions || [], [submissions]);

  // Metrics calculated dynamically from submissions
  const metrics = useMemo(() => {
    let inProgress = 0;
    let ready = 0;
    let attention = 0;

    for (const sub of items) {
      const anySub = sub as unknown as {
        progress_percent?: number;
        blockers_count?: number;
      };
      const progress = anySub.progress_percent ?? 0;
      const blockers = anySub.blockers_count ?? 0;

      if (sub.status === "SUBMISSION_READY" || progress === 100) {
        ready += 1;
      } else if (blockers > 0 || sub.status === "QUERIED" || sub.status === "REJECTED") {
        attention += 1;
      } else {
        inProgress += 1;
      }
    }

    return {
      total: items.length,
      inProgress,
      ready,
      attention,
    };
  }, [items]);

  // Filtered list matching search, pathway, and summary strip filter
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((sub) => {
      const anySub = sub as unknown as {
        device_family_name?: string;
        pathway_code?: string;
        progress_percent?: number;
        blockers_count?: number;
      };
      const tracking = sub.tracking_code?.toLowerCase() || "";
      const family = anySub.device_family_name?.toLowerCase() || "";
      const pathway = anySub.pathway_code || "";
      const progress = anySub.progress_percent ?? 0;
      const blockers = anySub.blockers_count ?? 0;

      const matchesSearch = !q || tracking.includes(q) || family.includes(q);
      const matchesPathway =
        pathwayFilter === "ALL" ||
        pathway.toUpperCase() === pathwayFilter.toUpperCase();

      const isReady = sub.status === "SUBMISSION_READY" || progress === 100;
      const needsAttention =
        blockers > 0 || sub.status === "QUERIED" || sub.status === "REJECTED";

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "READY" && isReady) ||
        (statusFilter === "ATTENTION" && needsAttention) ||
        (statusFilter === "IN_PROGRESS" && !isReady && !needsAttention);

      return matchesSearch && matchesPathway && matchesStatus;
    });
  }, [items, searchQuery, pathwayFilter, statusFilter]);

  const summaryCards: Array<{
    key: StatusFilter;
    label: string;
    value: number;
    icon: React.ReactNode;
    iconBg: string;
  }> = [
    {
      key: "ALL",
      label: "Total Filings",
      value: metrics.total,
      icon: <Layers className="h-4 w-4" />,
      iconBg: "bg-blue-50 text-blue-600",
    },
    {
      key: "IN_PROGRESS",
      label: "In Progress",
      value: metrics.inProgress,
      icon: <FileText className="h-4 w-4" />,
      iconBg: "bg-amber-50 text-amber-600",
    },
    {
      key: "READY",
      label: "Ready for SUGAM",
      value: metrics.ready,
      icon: <CheckCircle2 className="h-4 w-4" />,
      iconBg: "bg-emerald-50 text-emerald-600",
    },
    {
      key: "ATTENTION",
      label: "Needs Attention",
      value: metrics.attention,
      icon: <AlertTriangle className="h-4 w-4" />,
      iconBg: "bg-red-50 text-red-600",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header matching Screen 1 */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Submissions Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track and prepare statutory CDSCO medical device filings step by step.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors disabled:opacity-50"
            title="Refresh submissions"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-slate-500 ${
                isFetching ? "animate-spin" : ""
              }`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <Link
            href="/submissions/new"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Start Guided Filing</span>
          </Link>
        </div>
      </div>

      {/* Compact Clickable Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {summaryCards.map((card) => {
          const isSelected = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() =>
                setStatusFilter((prev) =>
                  prev === card.key && card.key !== "ALL" ? "ALL" : card.key
                )
              }
              className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-all shadow-2xs ${
                isSelected
                  ? "border-blue-600 bg-blue-50/40 ring-1 ring-blue-600/20"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {card.label}
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {isLoading ? "-" : card.value}
                </div>
              </div>
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.iconBg}`}
              >
                {card.icon}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Tracking ID or Device Name..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Pathway:</span>
          <select
            value={pathwayFilter}
            onChange={(e) => setPathwayFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="ALL">All Pathways</option>
            <option value="MD-14">Form MD-14 (Import)</option>
            <option value="MD-7">Form MD-7 (Mfg C/D)</option>
            <option value="MD-8">Form MD-8 (Loan C/D)</option>
            <option value="MD-3">Form MD-3 (Mfg A/B)</option>
            <option value="MD-4">Form MD-4 (Loan A/B)</option>
            <option value="MD-12">Form MD-12 (Test Mfg)</option>
            <option value="MD-16">Form MD-16 (Test Import)</option>
          </select>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="divide-y divide-slate-100 p-6 space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="flex items-center justify-between pt-4 first:pt-0 animate-pulse"
              >
                <div className="space-y-2">
                  <div className="h-4 w-40 rounded bg-slate-200" />
                  <div className="h-3 w-64 rounded bg-slate-100" />
                </div>
                <div className="h-6 w-20 rounded bg-slate-200" />
                <div className="h-8 w-24 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-red-600 mb-2" />
          <h3 className="text-sm font-semibold text-red-900">
            Failed to load submissions
          </h3>
          <p className="mt-1 text-xs text-red-700 max-w-md mx-auto">
            {error?.message || "Could not connect to the CDSCO backend service."}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-red-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600 mb-4">
            <FolderArchive className="h-7 w-7" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {searchQuery || pathwayFilter !== "ALL" || statusFilter !== "ALL"
              ? "No matching filings found"
              : "No active filings yet"}
          </h3>
          <p className="mt-1.5 text-xs text-slate-500 max-w-md mx-auto">
            {searchQuery || pathwayFilter !== "ALL" || statusFilter !== "ALL"
              ? "Try clearing your search or status filter."
              : "Answer 6 quick plain-language questions to set up a personalized filing journey for your medical device."}
          </p>
          {!(searchQuery || pathwayFilter !== "ALL" || statusFilter !== "ALL") && (
            <div className="mt-6">
              <Link
                href="/submissions/new"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
              >
                <span>Start Guided Filing</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-6 py-3.5">
                    Tracking ID
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Pathway
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Device Family
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Risk Class
                  </th>
                  <th scope="col" className="px-4 py-3.5 min-w-[150px]">
                    Progress
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Current Stage
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filtered.map((sub) => {
                  const anySub = sub as unknown as {
                    pathway_code?: string;
                    device_family_name?: string;
                    progress_percent?: number;
                    blockers_count?: number;
                  };

                  const pathway = anySub.pathway_code || "MD-14";
                  const deviceFamily =
                    anySub.device_family_name ||
                    sub.device_category.replace("_", " ");
                  const progress = anySub.progress_percent ?? 0;
                  const blockers = anySub.blockers_count ?? 0;
                  const stageInfo = derivePlainStageLabel(
                    sub.status,
                    progress,
                    blockers
                  );

                  return (
                    <tr
                      key={sub.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Link
                          href={`/submissions/${sub.id}`}
                          className="font-mono text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {sub.tracking_code}
                        </Link>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <PathwayBadge code={pathway} />
                      </td>

                      <td className="px-4 py-4 font-semibold text-slate-900">
                        {deviceFamily}
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <RiskBadge riskClass={sub.risk_class} />
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                progress === 100
                                  ? "bg-emerald-500"
                                  : progress > 50
                                  ? "bg-blue-600"
                                  : "bg-amber-500"
                              }`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-slate-700 w-9 text-right">
                            {progress}%
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${stageInfo.toneClass}`}
                        >
                          {stageInfo.label}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/submissions/${sub.id}`}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                              stageInfo.isReady
                                ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                            }`}
                          >
                            <span>
                              {stageInfo.isReady ? "Review & File" : "Resume"}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSubmissionToDelete({
                                id: sub.id,
                                tracking_code: sub.tracking_code,
                              });
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                            title={`Delete ${sub.tracking_code}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteSubmissionModal
        isOpen={Boolean(submissionToDelete)}
        onClose={() => setSubmissionToDelete(null)}
        onConfirm={handleDeleteSubmission}
        trackingCode={submissionToDelete?.tracking_code || ""}
        isDeleting={deleteMutation.isPending}
      />
    </div>
  );
}
