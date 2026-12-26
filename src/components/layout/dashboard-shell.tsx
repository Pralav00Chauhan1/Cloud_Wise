"use client";

import * as React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Breadcrumbs, Topbar } from "@/components/layout/topbar";
import { CloudWiseProvider } from "@/components/providers/cloudwise-provider";
import { cn } from "@/utils/cn";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);

  return (
    <CloudWiseProvider>
      <div className="min-h-screen bg-[#f4f7fb] text-slate-900">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div
          className={cn(
            "flex min-h-screen flex-col transition-[padding-left] duration-200 ease-in-out print:pl-0",
            collapsed ? "lg:pl-[72px]" : "lg:pl-64"
          )}
        >
          <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />
          <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-7">
            <Breadcrumbs />
            {children}
          </main>
          <footer className="border-t border-slate-200/70 bg-white/60 px-4 sm:px-6 lg:px-8 py-3 print:hidden">
            <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] text-slate-500">
              <span>CloudWise · Intelligent Cloud Service Model &amp; Cost Advisor</span>
              <span>Rate-Card Engine v2026.2 · Next.js + Prisma + PostgreSQL</span>
            </div>
          </footer>
        </div>
      </div>
    </CloudWiseProvider>
  );
}
