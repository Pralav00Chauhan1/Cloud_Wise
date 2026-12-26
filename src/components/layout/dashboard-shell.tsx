"use client";

import * as React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>
        <footer className="border-t border-slate-200/70 bg-white/60 px-4 sm:px-6 lg:px-8 py-3">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] text-slate-500">
            <span>CloudWise · Intelligent Cloud Service Model &amp; Cost Advisor</span>
            <span>Deterministic Rate-Card Engine v2026.1 · Next.js + Prisma + PostgreSQL</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
