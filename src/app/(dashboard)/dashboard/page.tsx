"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  DollarSign,
  FileBarChart2,
  FolderKanban,
  HardDrive,
  Layers,
  Network,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state-views";
import { REGIONS } from "@/config/cloud-pricing";
import { formatRelativeDate } from "@/utils/format";
import type { DashboardSummaryDTO } from "@/types/cloudwise";

export default function DashboardPage() {
  const { activeInput, activeAnalysis, formatMoney, organizationName, dbStatus } = useCloudWise();
  const [summary, setSummary] = React.useState<DashboardSummaryDTO | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    fetch("/api/dashboard", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: DashboardSummaryDTO) => {
        if (active) setSummary(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const rec = activeAnalysis.recommended;
  const chartData = React.useMemo(() => {
    const months = activeAnalysis.options[0]?.monthlySeries.length ?? 12;
    return Array.from({ length: months }, (_, idx) => {
      const findCost = (id: string) =>
        activeAnalysis.options.find((o) => o.id === id)?.monthlySeries[idx]?.cost ?? 0;
      return {
        month: `M${idx + 1}`,
        "On-Demand IaaS": findCost("on-demand-iaas"),
        "Reserved IaaS": findCost("reserved-iaas"),
        PaaS: findCost("paas"),
        SaaS: findCost("saas"),
        "On-Premise": findCost("on-premise"),
      };
    });
  }, [activeAnalysis]);

  const budgetPct = Math.min(
    100,
    Math.round((rec.breakdown.totalMonthly / Math.max(1, activeInput.monthlyBudgetUsd)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0b1528] via-[#102040] to-[#173263] p-6 sm:p-7 text-white shadow-lg shadow-slate-900/10 border border-slate-800/80">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 border border-blue-400/30 px-2.5 py-0.5 text-[11px] font-medium text-blue-200">
              <Sparkles className="h-3 w-3" />
              {organizationName} · Cloud Advisory Overview
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Welcome to CloudWise
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Analyze startup and institutional workloads across On-Demand IaaS, Reserved IaaS,
              PaaS, SaaS, and On-Premise options with deterministic rate-card math, traffic
              elasticity modeling, and explainable recommendations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link href="/advisor">
              <Button size="md" className="bg-blue-500 hover:bg-blue-400 border-blue-500 text-white">
                <SlidersHorizontal className="h-4 w-4" />
                Configure Workload
              </Button>
            </Link>
            <Link href="/cost-comparison">
              <Button
                size="md"
                variant="outline"
                className="bg-white/10 hover:bg-white/20 text-white border-white/20"
              >
                <BarChart3 className="h-4 w-4" />
                Compare 5 Options
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card interactive>
          <CardContent className="pt-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Est. Monthly Expenditure</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
                {formatMoney(rec.breakdown.totalMonthly)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {formatMoney(rec.breakdown.totalAnnual)}/yr projected
              </p>
            </div>
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600 shrink-0">
              <DollarSign className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card interactive>
          <CardContent className="pt-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Recommended Service Model</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 truncate">
                {rec.shortLabel}
              </p>
              <p className="mt-1 text-[11px] text-emerald-600 font-medium inline-flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                {activeAnalysis.confidenceScore}% confidence
              </p>
            </div>
            <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600 shrink-0">
              <Layers className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card interactive>
          <CardContent className="pt-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Deployment Model</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 truncate">
                {activeAnalysis.deploymentAdvice.recommended}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 truncate">
                {REGIONS[activeInput.region].residencyLabel} · {activeInput.availabilityTargetPct}% SLA
              </p>
            </div>
            <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card interactive>
          <CardContent className="pt-5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500">Estimated Savings</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-emerald-700">
                {formatMoney(activeAnalysis.estimatedMonthlySavings)}
                <span className="text-xs font-normal text-slate-500">/mo</span>
              </p>
              <p className="mt-1 text-[11px] text-emerald-600 font-medium">
                {activeAnalysis.savingsPctVsHighest}% lower vs {activeAnalysis.highestCost.shortLabel}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600 shrink-0">
              <TrendingDown className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Chart + Workload Overview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2">
            <div>
              <CardTitle>Monthly Cost Overview ({activeInput.horizonMonths}-Month Forecast)</CardTitle>
              <CardDescription>
                Projected TCO across all 5 deployment and pricing models for{" "}
                <span className="font-medium text-slate-700">{activeInput.name}</span>.
              </CardDescription>
            </div>
            <Link href="/cost-comparison">
              <Button variant="ghost" size="sm">
                Full breakdown
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="h-[310px] w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="paasGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="resGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => formatMoney(v, { compact: true })}
                  />
                  <Tooltip
                    formatter={(val) => formatMoney(Number(val ?? 0))}
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                      boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />
                  <Area type="monotone" dataKey="On-Demand IaaS" stroke="#1e3a8a" fill="none" strokeWidth={2} />
                  <Area type="monotone" dataKey="Reserved IaaS" stroke="#2563eb" fill="url(#resGrad)" strokeWidth={2} />
                  <Area type="monotone" dataKey="PaaS" stroke="#0ea5e9" fill="url(#paasGrad)" strokeWidth={2.5} />
                  <Area type="monotone" dataKey="SaaS" stroke="#14b8a6" fill="none" strokeWidth={1.8} strokeDasharray="4 4" />
                  <Area type="monotone" dataKey="On-Premise" stroke="#64748b" fill="none" strokeWidth={1.8} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Active Workload Overview */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Workload Overview</CardTitle>
              <Badge variant="primary">{activeInput.applicationType.replace("-", " ")}</Badge>
            </div>
            <CardDescription>{activeInput.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Users className="h-3.5 w-3.5 text-blue-600" />
                  Users
                </div>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {activeInput.users.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Activity className="h-3.5 w-3.5 text-blue-600" />
                  Peak / Avg
                </div>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {activeAnalysis.inputSummary.peakToAvgRatio}×
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <HardDrive className="h-3.5 w-3.5 text-blue-600" />
                  Storage
                </div>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {activeInput.storageGb.toLocaleString()} GB
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Network className="h-3.5 w-3.5 text-blue-600" />
                  Egress / mo
                </div>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {activeInput.monthlyEgressGb.toLocaleString()} GB
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Badge variant={activeInput.requiresOsControl ? "warning" : "default"}>
                OS Control: {activeInput.requiresOsControl ? "Required" : "Not Needed"}
              </Badge>
              <Badge variant={activeInput.requiresCampusResidency ? "navy" : "default"}>
                Campus Residency: {activeInput.requiresCampusResidency ? "Required" : "Flexible"}
              </Badge>
            </div>

            {/* Budget utilization bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-600">Budget Utilization</span>
                <span className="font-semibold text-slate-900">
                  {formatMoney(rec.breakdown.totalMonthly)} / {formatMoney(activeInput.monthlyBudgetUsd)}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    activeAnalysis.budgetStatus === "over-budget"
                      ? "bg-red-500"
                      : activeAnalysis.budgetStatus === "near-limit"
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                {activeAnalysis.budgetStatus === "over-budget"
                  ? `${formatMoney(Math.abs(activeAnalysis.budgetDeltaMonthly))} over monthly target.`
                  : `${formatMoney(activeAnalysis.budgetDeltaMonthly)} remaining monthly headroom.`}
              </p>
            </div>

            <Link href="/advisor" className="block">
              <Button variant="outline" size="sm" className="w-full">
                Modify Workload Parameters
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Recent Saved Scenarios + Quick Actions */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Saved Scenarios</CardTitle>
              <CardDescription>
                {dbStatus === "connected"
                  ? `${summary?.totalScenarios ?? 0} scenarios persisted in PostgreSQL`
                  : "Connect Neon or Supabase PostgreSQL in Settings to persist scenarios across sessions."}
              </CardDescription>
            </div>
            <Link href="/scenarios">
              <Button variant="ghost" size="sm">
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : summary?.recentScenarios && summary.recentScenarios.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-3 font-medium">Scenario</th>
                      <th className="py-2.5 px-3 font-medium">Model</th>
                      <th className="py-2.5 px-3 font-medium">Monthly Cost</th>
                      <th className="py-2.5 px-3 font-medium">Annual Savings</th>
                      <th className="py-2.5 pl-3 font-medium text-right">Saved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.recentScenarios.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-slate-900">{s.name}</p>
                          <p className="text-[11px] text-slate-500 capitalize">
                            {s.industry.replace("-", " ")}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant="primary">{s.recommendedModel}</Badge>
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900">
                          {formatMoney(s.estimatedMonthlyCost)}
                        </td>
                        <td className="py-3 px-3 font-medium text-emerald-700">
                          {formatMoney(s.savingsVsWorst)}
                        </td>
                        <td className="py-3 pl-3 text-right text-slate-500">
                          {formatRelativeDate(s.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={<Database className="h-5 w-5" />}
                title={
                  dbStatus === "connected"
                    ? "No saved scenarios yet"
                    : "PostgreSQL storage not connected yet"
                }
                description={
                  dbStatus === "connected"
                    ? "Run an analysis in Workload Advisor and save it to track recommendations and compare scenarios."
                    : "Live calculations work immediately. Add your free Neon or Supabase DATABASE_URL in .env.local to enable persistent saved scenarios."
                }
                action={
                  <Link href={dbStatus === "connected" ? "/advisor" : "/settings"}>
                    <Button size="sm" variant="outline">
                      {dbStatus === "connected" ? "Create First Scenario" : "Open DB Setup Guide"}
                    </Button>
                  </Link>
                }
              />
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Jump directly to key CloudWise workflows.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {[
              {
                href: "/advisor",
                icon: SlidersHorizontal,
                title: "Launch Workload Advisor",
                desc: "Load College ERP, Food Delivery, or custom curves",
              },
              {
                href: "/simulator",
                icon: Activity,
                title: "Run Elasticity Simulator",
                desc: "Stress-test traffic surges & auto-scaling waste",
              },
              {
                href: "/scenarios",
                icon: FolderKanban,
                title: "Manage Saved Scenarios",
                desc: "Search, edit, share, or delete persisted configs",
              },
              {
                href: "/reports",
                icon: FileBarChart2,
                title: "Export Executive PDF Report",
                desc: "Print-ready TCO analysis & architecture summary",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3 hover:border-blue-300 hover:bg-blue-50/40 transition-all group"
                >
                  <div className="rounded-lg bg-slate-100 p-2 text-slate-600 group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
