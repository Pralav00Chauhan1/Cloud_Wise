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
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { NAVIGATION_ITEMS } from "@/config/cloud-pricing";
import { cn } from "@/utils/cn";

const iconMap = {
  LayoutDashboard,
  SlidersHorizontal,
  BarChart3,
  Activity,
  FolderKanban,
  GitCompareArrows,
  BookOpenCheck,
  FileBarChart2,
  Settings,
};

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();

  const renderContent = (isCompact: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-[#0b1528] text-slate-300 border-r border-slate-800/80 select-none">
      {/* Brand Header */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-slate-800/80",
          isCompact ? "justify-center px-2" : "justify-between px-4"
        )}
      >
        <Link
          href="/dashboard"
          onClick={onCloseMobile}
          title="CloudWise"
          className="flex items-center gap-2.5 focus:outline-none min-w-0"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg shadow-blue-950/60 ring-1 ring-blue-400/30">
            <Cloud className="h-5 w-5" />
          </div>
          {!isCompact && (
            <div className="leading-tight min-w-0">
              <span className="block text-sm font-semibold tracking-tight text-white truncate">
                CloudWise
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-blue-300/80 truncate">
                Cost Advisor
              </span>
            </div>
          )}
        </Link>

        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        aria-label="Primary sidebar navigation"
        className={cn("flex-1 overflow-y-auto py-4 space-y-1 dark-scroll", isCompact ? "px-2" : "px-3")}
      >
        {NAVIGATION_ITEMS.map((item) => {
          const Icon = iconMap[item.icon];
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              title={isCompact ? item.label : undefined}
              className={cn(
                "group flex items-center rounded-lg text-[13px] font-medium transition-all duration-150",
                isCompact ? "justify-center p-2.5" : "gap-3 px-3 py-2.5",
                isActive
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-950/50"
                  : "text-slate-300/85 hover:bg-[#13223d] hover:text-white"
              )}
            >
              <Icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0",
                  isActive ? "text-white" : "text-slate-400 group-hover:text-blue-300"
                )}
              />
              {!isCompact && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Collapse toggle (desktop) */}
      {!isMobile && (
        <div className="shrink-0 p-3 border-t border-slate-800/80 space-y-2.5">
          {!isCompact && (
            <div className="rounded-xl bg-[#13223d]/90 border border-slate-700/60 px-3 py-2.5">
              <p className="text-[11px] font-semibold text-white">ABES Hackathon 2026</p>
              <p className="mt-0.5 text-[10px] text-slate-400 leading-relaxed">
                Problem 2 · Cloud Service Model &amp; Cost Advisor
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex w-full items-center rounded-lg border border-slate-700/70 bg-[#13223d]/60 px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-[#1b3156] hover:text-white transition-colors cursor-pointer",
              isCompact ? "justify-center" : "gap-2"
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block transition-[width] duration-200 ease-in-out print:hidden",
          collapsed ? "lg:w-[72px]" : "lg:w-64"
        )}
      >
        {renderContent(collapsed, false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {renderContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
