"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Database, Home, Menu, Plus, Sparkles } from "lucide-react";
import { NAVIGATION_ITEMS } from "@/config/cloud-pricing";
import { Button } from "@/components/ui/button";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { cn } from "@/utils/cn";

export function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const pathname = usePathname();
  const { dbStatus, currency, setCurrency, activeInput } = useCloudWise();

  const currentNav =
    NAVIGATION_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)) ??
    NAVIGATION_ITEMS[0];

  const dbLabel = {
    checking: "Checking DB",
    connected: "PostgreSQL Live",
    "not-configured": "DB Setup Pending",
    error: "DB Unreachable",
  }[dbStatus];

  const dbDotClass = {
    checking: "bg-slate-400 animate-pulse",
    connected: "bg-emerald-500",
    "not-configured": "bg-amber-500",
    error: "bg-red-500",
  }[dbStatus];

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 sm:px-6 backdrop-blur-md print:hidden">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Active workspace context */}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Sparkles className="h-3 w-3 text-blue-600 shrink-0" />
            <span className="hidden sm:inline">Active Workload:</span>
            <span className="font-semibold text-slate-800 truncate max-w-[180px] sm:max-w-[260px]">
              {activeInput.name}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 hidden sm:block">
            {currentNav.label} · {activeInput.users.toLocaleString()} users
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Currency toggle */}
        <div
          className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold"
          role="group"
          aria-label="Display currency"
        >
          {(["USD", "INR"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setCurrency(code)}
              className={cn(
                "rounded-md px-2 py-1 transition-colors cursor-pointer",
                currency === code
                  ? "bg-white text-blue-700 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              {code}
            </button>
          ))}
        </div>

        {/* Live DB status badge */}
        <Link
          href="/settings"
          title="Database connection status"
          className={cn(
            "hidden md:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
            dbStatus === "connected"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              : dbStatus === "not-configured"
              ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
              : dbStatus === "error"
              ? "border-red-200 bg-red-50 text-red-800 hover:bg-red-100"
              : "border-slate-200 bg-slate-50 text-slate-600"
          )}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", dbDotClass)} />
          <Database className="h-3 w-3 opacity-80" />
          <span>{dbLabel}</span>
        </Link>

        <Link href="/advisor">
          <Button size="sm">
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Analysis</span>
            <span className="sm:hidden">New</span>
          </Button>
        </Link>
      </div>
    </header>
  );
}

export function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  const labelFor = (seg: string) => {
    const match = NAVIGATION_ITEMS.find((item) => item.href === `/${seg}`);
    if (match) return match.label;
    if (seg === "recommendations") return "Recommendations";
    return seg
      .split("-")
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(" ");
  };

  return (
    <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs text-slate-500 print:hidden">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1 hover:text-blue-600 transition-colors"
      >
        <Home className="h-3.5 w-3.5" />
        <span>CloudWise</span>
      </Link>
      {segments.map((seg, idx) => {
        const href = `/${segments.slice(0, idx + 1).join("/")}`;
        const isLast = idx === segments.length - 1;
        return (
          <span key={href} className="inline-flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            {isLast ? (
              <span className="font-medium text-slate-800">{labelFor(seg)}</span>
            ) : (
              <Link href={href} className="hover:text-blue-600 transition-colors">
                {labelFor(seg)}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
