"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpenCheck,
  Cloud,
  FileBarChart2,
  FolderKanban,
  GitCompareArrows,
  LayoutDashboard,
  Settings,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { NAVIGATION_ITEMS } from "@/config/cloud-pricing";
import { cn } from "@/utils/cn";

const iconMap = {
  LayoutDashboard,
  SlidersHorizontal,
  Sparkles,
  BarChart3,
  Activity,
  FolderKanban,
  GitCompareArrows,
  BookOpenCheck,
  FileBarChart2,
  Settings,
};

const GROUPS = ["Overview", "Advisor", "Analysis", "Workspace", "Governance", "System"] as const;

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();

  const renderContent = (
    <div className="flex h-full flex-col bg-[#0b1528] text-slate-300 border-r border-slate-800/80">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center justify-between px-5 border-b border-slate-800/80">
        <Link
          href="/dashboard"
          onClick={onCloseMobile}
          className="flex items-center gap-2.5 group focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg shadow-blue-950/60 ring-1 ring-blue-400/30">
            <Cloud className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight text-white">
              CloudWise
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-blue-300/80">
              Cost Advisor
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav
        aria-label="Main navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5 dark-scroll"
      >
        {GROUPS.map((group) => {
          const items = NAVIGATION_ITEMS.filter((item) => item.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                {group}
              </p>
              {items.map((item) => {
                const Icon = iconMap[item.icon];
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onCloseMobile}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150",
                      isActive
                        ? "bg-blue-600 text-white shadow-sm shadow-blue-950/50"
                        : "text-slate-300/85 hover:bg-[#13223d] hover:text-white"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        isActive ? "text-white" : "text-slate-400"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Footer badge */}
      <div className="shrink-0 p-4 border-t border-slate-800/80">
        <div className="rounded-xl bg-[#13223d]/90 border border-slate-700/60 p-3">
          <p className="text-[11px] font-semibold text-white">ABES Cloud Hackathon 2026</p>
          <p className="mt-0.5 text-[10px] text-slate-400 leading-relaxed">
            Problem 2 · Intelligent Cloud Service Model &amp; Cost Advisor
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {renderContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {renderContent}
          </aside>
        </div>
      )}
    </>
  );
}
