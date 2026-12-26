"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  SlidersHorizontal,
  TrendingDown,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ABES_RATE_CARD } from "@/config/abes-rate-card";
import { calculateAbesCloudCosts } from "@/lib/calculations/abes-cost-engine";
import {
  calculateOnPremiseBreakEven,
  optimizeMixedIaasPricing,
  type BreakEvenAnalysisResult,
  type MixedPricingOptimizationResult,
} from "@/lib/calculations/advanced-finance";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldLabel, TextInput } from "@/components/ui/form-controls";
import { ErrorBanner } from "@/components/ui/state-views";
import type { AbesCostAnalysisResult } from "@/types/abes-cost";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export default function CostComparisonPage() {
  const { activeInput, activeAnalysis } = useCloudWise();

  const [users, setUsers] = React.useState<number>(activeInput.users);
  const [peakTrafficRps, setPeakTrafficRps] = React.useState<number>(
    Math.max(40, Math.round(activeAnalysis.inputSummary.estimatedPeakRps * 2))
  );
  const [storageGb, setStorageGb] = React.useState<number>(activeInput.storageGb);
  const [monthlyTransferOutGb, setMonthlyTransferOutGb] = React.useState<number>(
    activeInput.monthlyEgressGb
  );

  const [costResult, setCostResult] = React.useState<
    AbesCostAnalysisResult & {
      breakEvenAnalysis?: BreakEvenAnalysisResult;
      mixedOptimization?: MixedPricingOptimizationResult;
    }
  >(() => {
    const baseInput = {
      users: activeInput.users,
      peakTrafficRps: Math.max(40, Math.round(activeAnalysis.inputSummary.estimatedPeakRps * 2)),
      trafficCurve24h: activeInput.trafficCurve24h,
      storageGb: activeInput.storageGb,
      monthlyTransferOutGb: activeInput.monthlyEgressGb,
    };
    const base = calculateAbesCloudCosts(baseInput);
    const cloudBenchmark =
      base.options.find((o) => o.feasible && o.id !== "on-premise") ??
      base.cheapestFeasible ??
      base.options[0];
    return {
      ...base,
      mixedOptimization: optimizeMixedIaasPricing(baseInput),
      breakEvenAnalysis: calculateOnPremiseBreakEven({
        cloudMonthlyExpenditureInr: cloudBenchmark.components.totalMonthlyInr,
        cloudOptionLabel: cloudBenchmark.shortLabel,
        storageGb: baseInput.storageGb,
        monthlyTransferOutGb: baseInput.monthlyTransferOutGb,
        onPremiseFeasible: Boolean(base.options.find((o) => o.id === "on-premise")?.feasible),
        horizonMonths: 48,
      }),
    };
  });
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      fetch("/api/cost-calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          users,
          peakTrafficRps,
          trafficCurve24h: activeInput.trafficCurve24h,
          storageGb,
          monthlyTransferOutGb,
        }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error ?? "Cost calculation failed.");
          return data as AbesCostAnalysisResult;
        })
        .then((data) => {
          if (active) {
            setCostResult(data);
            setError(null);
          }
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Invalid input.");
        });
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [users, peakTrafficRps, storageGb, monthlyTransferOutGb, activeInput.trafficCurve24h]);

  const stackedChartData = costResult.options.map((opt) => ({
    name: opt.shortLabel,
    Compute: opt.components.computeInr,
    Storage: opt.components.storageInr,
    "Transfer Out": opt.components.transferInr,
    feasible: opt.feasible,
  }));

  const cheapest = costResult.cheapestFeasible;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ABES Cloud Rate Card · Financial Engine"
        title="Cost Comparison"
        description={`Deterministic 5-option monthly TCO comparison for "${activeInput.name}" using ${ABES_RATE_CARD.name} (720 hrs/mo · 70% target utilization · min 1 instance).`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/recommendations">
              <Button variant="outline" size="sm">
                Recommendation Engine
              </Button>
            </Link>
            <Link href="/advisor">
              <Button size="sm">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Workload Advisor
              </Button>
            </Link>
          </div>
        }
      />

      {/* Quick Cost Parameters Bar */}
      <Card>
        <CardContent className="pt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <FieldLabel htmlFor="cc-users">Users</FieldLabel>
            <TextInput
              id="cc-users"
              type="number"
              min={0}
              value={users}
              onChange={(e) => setUsers(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div>
            <FieldLabel htmlFor="cc-rps" hint="Try >280 to test On-Prem capacity">
              Peak Traffic (req/sec)
            </FieldLabel>
            <TextInput
              id="cc-rps"
              type="number"
              min={0}
              value={peakTrafficRps}
              onChange={(e) => setPeakTrafficRps(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div>
            <FieldLabel htmlFor="cc-storage" hint="₹2 / GB-month">
              Storage (GB)
            </FieldLabel>
            <TextInput
              id="cc-storage"
              type="number"
              min={0}
              value={storageGb}
              onChange={(e) => setStorageGb(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div>
            <FieldLabel htmlFor="cc-transfer" hint="₹5 / GB">
              Data Transfer Out (GB/mo)
            </FieldLabel>
            <TextInput
              id="cc-transfer"
              type="number"
              min={0}
              value={monthlyTransferOutGb}
              onChange={(e) => setMonthlyTransferOutGb(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
        </CardContent>
      </Card>

      {error && <ErrorBanner message={error} />}

      {/* Cheapest Feasible Option Banner */}
      {cheapest && (
        <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50/90 to-blue-50/60">
          <CardContent className="pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-emerald-600 p-2.5 text-white shrink-0">
                <TrendingDown className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                  Cheapest Feasible Option
                </p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">
                  {cheapest.label} — {formatInr(cheapest.components.totalMonthlyInr)}/month
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {cheapest.pricingRuleSummary} · Saves{" "}
                  <strong className="text-emerald-700">
                    {formatInr(costResult.savingsVsHighestFeasibleInr)}/mo
                  </strong>{" "}
                  vs the highest-cost feasible option.
                </p>
              </div>
            </div>
            <Badge variant="success" className="self-start sm:self-center">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Capacity Verified
            </Badge>
          </CardContent>
        </Card>
      )}

      {/* Five Cost Option Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {costResult.options.map((opt) => (
          <Card
            key={opt.id}
            interactive
            className={
              opt.isCheapestFeasible
                ? "border-emerald-600 ring-2 ring-emerald-500/20 bg-gradient-to-b from-emerald-50/50 to-white"
                : !opt.feasible
                ? "border-red-200 bg-red-50/20 opacity-85"
                : ""
            }
          >
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2 min-h-[22px]">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: opt.color }}
                />
                {opt.isCheapestFeasible ? (
                  <Badge variant="success">
                    <Award className="h-3 w-3" />
                    Cheapest Feasible
                  </Badge>
                ) : !opt.feasible ? (
                  <Badge variant="danger">
                    <AlertTriangle className="h-3 w-3" />
                    Infeasible
                  </Badge>
                ) : (
                  <Badge variant="default">Feasible</Badge>
                )}
              </div>
              <CardTitle className="pt-1 text-sm">{opt.shortLabel}</CardTitle>
              <CardDescription className="text-[11px]">{opt.unitRateSummary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-2xl font-bold tracking-tight text-slate-900">
                  {formatInr(opt.components.totalMonthlyInr)}
                </p>
                <p className="text-[11px] text-slate-500">Total monthly expenditure</p>
              </div>

              {!opt.feasible && opt.infeasibilityReason && (
                <p className="text-[11px] text-red-800 bg-red-50 border border-red-200 rounded-lg p-2 leading-snug">
                  {opt.infeasibilityReason}
                </p>
              )}

              <div className="space-y-1.5 text-[11px] border-t border-slate-100 pt-2.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Compute</span>
                  <span className="font-mono font-medium text-slate-800">
                    {formatInr(opt.components.computeInr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Storage</span>
                  <span className="font-mono font-medium text-slate-800">
                    {formatInr(opt.components.storageInr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Transfer Out</span>
                  <span className="font-mono font-medium text-slate-800">
                    {formatInr(opt.components.transferInr)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1 font-semibold">
                  <span className="text-slate-700">Sum Check</span>
                  <span className="font-mono text-slate-900">
                    {formatInr(opt.components.totalMonthlyInr)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Stacked Monthly Expenditure Breakdown (₹)</CardTitle>
            <CardDescription>
              Compute, Storage (₹2/GB), and Data Transfer Out (₹5/GB) across all 5 options.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stackedChartData} margin={{ top: 10, right: 12, left: 6, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    formatter={(val) => formatInr(Number(val ?? 0))}
                    contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="Compute" stackId="a" fill="#1e3a8a" />
                  <Bar dataKey="Storage" stackId="a" fill="#0ea5e9" />
                  <Bar dataKey="Transfer Out" stackId="a" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>PaaS 24-Hour Auto-Scaling Schedule (150 req/s per instance)</CardTitle>
            <CardDescription>
              Hourly traffic (req/s) vs active PaaS instances (₹6/hr each, 70% target utilization, min 1).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={costResult.paasHourlySchedule} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#0ea5e9" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar yAxisId="left" dataKey="trafficRps" name="Traffic (req/s)" fill="#bfdbfe" radius={[3, 3, 0, 0]} />
                  <Line yAxisId="right" type="stepAfter" dataKey="instances" name="PaaS Instances" stroke="#0284c7" strokeWidth={2.5} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Comparison Table */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle>Complete 5-Option Cost Comparison Table</CardTitle>
            <CardDescription>
              Every total strictly equals Compute + Storage + Transfer Out. Infeasible options are excluded from cheapest selection.
            </CardDescription>
          </div>
          <Link href="/simulator">
            <Button variant="outline" size="sm">
              Elasticity Simulator
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-3 pr-3 font-semibold">Option</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-3 font-semibold">Capacity / Instances</th>
                  <th className="py-3 px-3 font-semibold text-right">Compute (₹)</th>
                  <th className="py-3 px-3 font-semibold text-right">Storage (₹)</th>
                  <th className="py-3 px-3 font-semibold text-right">Transfer (₹)</th>
                  <th className="py-3 pl-3 font-semibold text-right">Total / Month (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {costResult.options.map((opt) => (
                  <tr
                    key={opt.id}
                    className={
                      opt.isCheapestFeasible
                        ? "bg-emerald-50/50 font-semibold"
                        : !opt.feasible
                        ? "bg-red-50/30 text-slate-500"
                        : "hover:bg-slate-50/70"
                    }
                  >
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-slate-900">{opt.label}</p>
                      <p className="text-[11px] text-slate-500 font-normal">{opt.pricingRuleSummary}</p>
                    </td>
                    <td className="py-3 px-3">
                      {opt.isCheapestFeasible ? (
                        <Badge variant="success">Cheapest Feasible</Badge>
                      ) : opt.feasible ? (
                        <Badge variant="default">Feasible</Badge>
                      ) : (
                        <Badge variant="danger">Infeasible</Badge>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-700 font-normal">
                      {opt.capacityRpsTotal === "Unlimited"
                        ? "Unlimited"
                        : `${opt.capacityRpsTotal} req/s (${opt.minInstances === opt.maxInstances ? `${opt.requiredInstances} inst` : `${opt.minInstances}–${opt.maxInstances} inst`})`}
                    </td>
                    <td className="py-3 px-3 text-right font-mono">{formatInr(opt.components.computeInr)}</td>
                    <td className="py-3 px-3 text-right font-mono">{formatInr(opt.components.storageInr)}</td>
                    <td className="py-3 px-3 text-right font-mono">{formatInr(opt.components.transferInr)}</td>
                    <td className="py-3 pl-3 text-right font-mono font-semibold text-slate-900">
                      {formatInr(opt.components.totalMonthlyInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Feature 1: On-Premise Break-Even Analysis & Feature 2: Automatic Mixed Pricing Optimization */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {costResult.breakEvenAnalysis && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>On-Premise Break-Even Analysis (48 Months)</CardTitle>
                  <CardDescription>{costResult.breakEvenAnalysis.summary}</CardDescription>
                </div>
                <Badge variant={costResult.breakEvenAnalysis.breaksEven ? "primary" : "success"}>
                  {costResult.breakEvenAnalysis.breaksEven
                    ? `Break-Even: Month ${costResult.breakEvenAnalysis.breakEvenMonth}`
                    : "Never Breaks Even"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-slate-500">Initial Server</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {formatInr(costResult.breakEvenAnalysis.initialServerInvestmentInr)}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-slate-500">Amortization/mo</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {formatInr(costResult.breakEvenAnalysis.monthlyAmortizationInr)}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-slate-500">Power &amp; Upkeep</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {formatInr(costResult.breakEvenAnalysis.monthlyPowerAndMaintenanceInr)}
                  </p>
                </div>
                <div className="rounded-lg bg-blue-50 border border-blue-200 p-2.5">
                  <p className="text-blue-700">{costResult.breakEvenAnalysis.cloudOptionLabel}/mo</p>
                  <p className="font-semibold text-blue-950 mt-0.5">
                    {formatInr(costResult.breakEvenAnalysis.cloudMonthlyExpenditureInr)}
                  </p>
                </div>
              </div>

              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={costResult.breakEvenAnalysis.timeline}
                    margin={{ top: 10, right: 12, left: 6, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={5} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => `₹${(v / 100000).toFixed(1)}L`}
                    />
                    <Tooltip formatter={(val) => formatInr(Number(val ?? 0))} />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    {costResult.breakEvenAnalysis.breakEvenMonth !== null && (
                      <ReferenceLine
                        x={`M${costResult.breakEvenAnalysis.breakEvenMonth}`}
                        stroke="#059669"
                        strokeDasharray="4 4"
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="onPremiseCumulativeInr"
                      name="On-Premise Cumulative"
                      stroke="#64748b"
                      strokeWidth={2.2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="cloudCumulativeInr"
                      name={`${costResult.breakEvenAnalysis.cloudOptionLabel} Cumulative`}
                      stroke="#2563eb"
                      strokeWidth={2.4}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {costResult.mixedOptimization && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Automatic Mixed Pricing Optimizer (Reserved + On-Demand)</CardTitle>
                  <CardDescription>
                    Lowest-cost feasible blend on {costResult.mixedOptimization.selectedTierLabel} (40% Reserved base + hourly On-Demand burst).
                  </CardDescription>
                </div>
                <Badge variant="success">
                  Saves {formatInr(costResult.mixedOptimization.savingsVsPureOnDemandPeakInr)}/mo (
                  {costResult.mixedOptimization.savingsPctVsPureOnDemandPeak}%)
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-slate-500">Reserved Base</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {costResult.mixedOptimization.reservedInstanceCount} inst (
                    {formatInr(costResult.mixedOptimization.reservedExpenditureInr)})
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-slate-500">On-Demand Burst</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {formatInr(costResult.mixedOptimization.onDemandExpenditureInr)}
                  </p>
                </div>
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5">
                  <p className="text-emerald-700">Mixed Total/mo</p>
                  <p className="font-semibold text-emerald-900 mt-0.5">
                    {formatInr(costResult.mixedOptimization.totalMonthlyExpenditureInr)}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-slate-500">Pure On-Demand</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {formatInr(costResult.mixedOptimization.pureOnDemandPeakMonthlyInr)}
                  </p>
                </div>
              </div>

              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={costResult.mixedOptimization.onDemandInstancesByHour}
                    margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={3} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar
                      dataKey="reservedInstances"
                      name="Reserved Base Instances"
                      stackId="mix"
                      fill="#1e3a8a"
                    />
                    <Bar
                      dataKey="onDemandInstances"
                      name="On-Demand Burst Instances"
                      stackId="mix"
                      fill="#0ea5e9"
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
