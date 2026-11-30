"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Shield, FileText, PlusCircle } from "lucide-react";
import { useHealth } from "@/hooks/useHealth";

export function Navbar() {
  const pathname = usePathname();
  const { data: health, isError } = useHealth();

  const isDashboard = pathname === "/";
  const isNewApplication = pathname === "/submissions/new";
  const isOffline = isError || (health && health.status !== "healthy");

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <Shield className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900">
              CDSCO Dossier Builder
            </span>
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
              <span>Dashboard</span>
            </Link>
            <Link
              href="/submissions/new"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                isNewApplication
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>New Application</span>
            </Link>
          </nav>
        </div>

        {isOffline && (
          <div className="flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[11px] font-semibold text-red-700">
            <span className="flex h-2 w-2 rounded-full bg-red-500" />
            <span>Service Offline</span>
          </div>
        )}
      </div>
    </header>
  );
}
