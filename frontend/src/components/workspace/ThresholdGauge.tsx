"use client";

import React from "react";
import { CheckCircle2, AlertTriangle, Split, Zap } from "lucide-react";
import { CompressionStatsResponse, CompressionTier } from "@/types/regulatory";

const TEN_MB_BYTES = 10 * 1024 * 1024;

function formatBytesToMb(bytes: number): string {
  if (bytes <= 0) return "0.00 MB";
  const mb = bytes / (1024 * 1024);
  if (mb < 0.01) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${mb.toFixed(2)} MB`;
}

function getTierLabel(tier?: CompressionTier | null): {
  title: string;
  description: string;
  badgeClass: string;
} {
  switch (tier) {
    case "TIER_0_RAW":
      return {
        title: "Tier 0: Direct Pass-Through",
        description: "Naturally compliant under 10.0 MB without compression.",
        badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
      };
    case "TIER_1_LOSSLESS":
      return {
        title: "Tier 1: Lossless Stream Deflation",
        description: "pikepdf object table cleanup and Flate recompression applied.",
        badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
      };
    case "TIER_2_RASTER_DOWNSAMPLING":
      return {
        title: "Tier 2: 150 DPI Lanczos Resampling",
        description: "High-DPI laboratory scans resampled to 150 DPI progressive JPEG.",
        badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200",
      };
    case "TIER_3_STATUTORY_SPLIT":
      return {
        title: "Tier 3: Multi-Part Statutory Split",
        description: "Separated into Core Dossier (<= 5 MB) + discrete Annexures (<= 10 MB).",
        badgeClass: "bg-amber-100 text-amber-900 border-amber-200",
      };
    default:
      return {
        title: "Pending Optimization",
        description: "Compile the dossier to measure SUGAM 10.0 MB portal compliance.",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}

export interface ThresholdGaugeProps {
  stats?: CompressionStatsResponse | null;
}

export function ThresholdGauge({ stats }: ThresholdGaugeProps) {
  const fileSizeBytes = stats?.file_size_bytes ?? 0;
  const thresholdBytes = stats?.threshold_bytes || TEN_MB_BYTES;
  const rawPercent = thresholdBytes > 0 ? (fileSizeBytes / thresholdBytes) * 100 : 0;
  const clampedPercent = Math.min(100, Math.max(0, rawPercent));
  const isUnderThreshold = stats?.is_under_threshold ?? true;
  const isSplit = stats?.is_split ?? false;
  const bytesSaved = stats?.bytes_saved ?? 0;
  const tierInfo = getTierLabel(stats?.compression_tier);

  const barColor = !stats
    ? "bg-slate-300"
    : !isUnderThreshold
    ? "bg-red-500"
    : clampedPercent >= 85
    ? "bg-amber-500"
    : clampedPercent >= 50
    ? "bg-blue-600"
    : "bg-emerald-500";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              10.0 MB SUGAM Portal Threshold Gauge
            </h3>
            {stats && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tierInfo.badgeClass}`}
              >
                {isSplit ? (
                  <Split className="h-3 w-3" />
                ) : (
                  <Zap className="h-3 w-3" />
                )}
                {tierInfo.title}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{tierInfo.description}</p>
        </div>

        {stats ? (
          <div className="flex items-center gap-1.5 text-xs font-bold">
            {isUnderThreshold ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Portal Compliant
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-red-700 border border-red-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                Exceeds Ceiling
              </span>
            )}
          </div>
        ) : null}
      </div>

      {/* Linear Capacity Bar with 5MB Core & 10MB Hard Ceiling Markers */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">
            {isSplit ? "Core Technical Dossier Size:" : "Master Dossier Output Size:"}{" "}
            <span className="font-mono text-slate-900">{formatBytesToMb(fileSizeBytes)}</span>
          </span>
          <span className="font-mono font-semibold text-slate-500">
            {rawPercent.toFixed(1)}% of 10.00 MB Ceiling
          </span>
        </div>

        <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200">
          <div
            className={`h-full transition-all duration-500 rounded-full ${barColor}`}
            style={{ width: `${Math.max(fileSizeBytes > 0 ? 2 : 0, clampedPercent)}%` }}
          />
          {/* 5.0 MB Core Benchmark Marker */}
          <div
            className="absolute top-0 bottom-0 w-px bg-slate-400/70"
            style={{ left: "50%" }}
            title="5.0 MB Recommended Core Dossier Target"
          />
        </div>

        <div className="flex justify-between text-[10px] font-mono text-slate-400">
          <span>0 MB</span>
          <span>5.0 MB (Core Target)</span>
          <span className="font-bold text-slate-600">10.0 MB (SUGAM Ceiling)</span>
        </div>
      </div>

      {/* Telemetry Readouts */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Total Pages
            </div>
            <div className="text-sm font-bold text-slate-900 mt-0.5">
              {stats.total_pages} pp
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Bates Span
            </div>
            <div className="text-xs font-mono font-bold text-blue-700 mt-1 truncate">
              {stats.bates_start || "—"} to {stats.bates_end || "—"}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Bytes Saved
            </div>
            <div className="text-sm font-bold text-emerald-700 mt-0.5">
              {bytesSaved > 0 && !isSplit ? formatBytesToMb(bytesSaved) : "0 KB"}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Output Files
            </div>
            <div className="text-sm font-bold text-slate-900 mt-0.5">
              {stats.parts.length || 1} {stats.parts.length === 1 ? "PDF" : "Parts"}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
