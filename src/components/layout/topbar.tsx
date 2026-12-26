"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database, Menu, Plus, Sparkles } from "lucide-react";
import { NAVIGATION_ITEMS } from "@/config/cloud-pricing";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";

type HealthState = "checking" | "connected" | "not-configured" | "error";

export function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const pathname = usePathname();
  const [dbState, setDbState] = useState<HealthState>("checking");

  const currentNav =
    NAVIGATION_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)) ??
    NAVIGATION_ITEMS[0];

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { database?: { status?: string } }) => {
        if (!active) return;
        const status = data?.database?.status;
        if (status === "connected") setDbState("connected");
        else if (status === "not_configured") setDbState("not-configured");
        else setDbState("error");
      })
      .catch(() => {
        if (active) setDbState("error");
      });

    return () => {
      active = false;
    };
  }, []);

  const dbLabel = {
    checking: "Checking DB",
    connected: "PostgreSQL Live",
    "not-configured": "DB Setup Pending",
    error: "DB Unreachable",
  }[dbState];

  const dbDotClass = {
    checking: "bg-slate-400 animate-pulse",
    connected: "bg-emerald-500",
    "not-configured": "bg-amber-500",
    error: "bg-red-500",
  }[dbState];

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 sm:px-6 backdrop-blur-md">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-slate-400 uppercase tracking-[0.08em] leading-none">
            {currentNav.group}
          </p>
          <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">{currentNav.label}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <Link
          href="/settings"
          title="Database connection status"
          className={cn(
            "hidden sm:inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors",
            dbState === "connected"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              : dbState === "not-configured"
              ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
              : dbState === "error"
              ? "border-red-200 bg-red-50 text-red-800 hover:bg-red-100"
              : "border-slate-200 bg-slate-50 text-slate-600"
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", dbDotClass)} />
          <Database className="h-3 w-3 opacity-80" />
          <span>{dbLabel}</span>
        </Link>

        <Link href="/advisor" className="hidden md:block">
          <Button size="sm" variant="outline">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            Analyze Workload
          </Button>
        </Link>

        <Link href="/advisor">
          <Button size="sm">
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Scenario</span>
            <span className="sm:hidden">New</span>
          </Button>
        </Link>
      </div>
    </header>
  );
}
