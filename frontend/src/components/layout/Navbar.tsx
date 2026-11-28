"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Shield, FileText, PlusCircle } from "lucide-react";
import { useHealth } from "@/hooks/useHealth";

export function Navbar() {
  const pathname = usePathname();
  const { data: health, isLoading, isError } = useHealth();

  const isDashboard = pathname === "/";
  const isNewFiling = pathname === "/submissions/new";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-slate-900">
                CDSCO Dossier Builder
              </span>
              <span className="hidden text-xs text-slate-500 sm:inline ml-2 border-l border-slate-200 pl-2 font-medium">
                Guided MDR 2017 Workspace
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
            <Link
              href="/"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                isDashboard
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Submissions</span>
            </Link>
            <Link
              href="/submissions/new"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                isNewFiling
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Start Guided Filing</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700"
            title={
              health?.status === "healthy"
                ? `Backend API v${health.version} healthy`
                : "Backend API connection status"
            }
          >
            {isLoading ? (
              <>
                <span className="flex h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-slate-500">Connecting...</span>
              </>
            ) : isError || health?.status !== "healthy" ? (
              <>
                <span className="flex h-2 w-2 rounded-full bg-red-500" />
                <span className="text-red-700">Service Offline</span>
              </>
            ) : (
              <>
                <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-emerald-700">Workspace Online</span>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
