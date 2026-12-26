"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function CostComparisonPage() {
  const { activeInput, activeAnalysis, formatMoney } = useCloudWise();
  const [selectedMetric, setSelectedMetric] = React.useState<"monthly" | "annual" | "horizon">(
    "monthly"
  );

  const recommendedId = activeAnalysis.recommended.id;

  const costValue = (opt: (typeof activeAnalysis.options)[number]) =>
    selectedMetric === "monthly"
      ? opt.breakdown.totalMonthly
      : selectedMetric === "annual"
      ? opt.breakdown.totalAnnual
      : opt.breakdown.horizonTotal;

  const stackedData = activeAnalysis.options.map((opt) => ({
    name: opt.shortLabel,
    "Compute / Power": opt.breakdown.compute,
    "Hardware CapEx": opt.breakdown.hardwareAmortizedMonthly,
    "SaaS Licensing": opt.breakdown.saasLicensing,
    "Storage & Egress": opt.breakdown.storage + opt.breakdown.networkEgress,
    "DB & Platform": opt.breakdown.databaseAndPlatform,
    "Security & Compliance": opt.breakdown.securityAndCompliance,
    "Ops / Labor": opt.breakdown.operationsAndLabor,
  }));

  const projectionData = Array.from({ length: activeInput.horizonMonths }, (_, idx) => {
    const row: Record<string, string | number> = { month: `M${idx + 1}` };
    for (const opt of activeAnalysis.options) {
      row[opt.shortLabel] = opt.monthlySeries[idx]?.cost ?? 0;
    }
    return row;
  });

  const radarData = [
    {
      metric: "Cost Efficiency",
      ...Object.fromEntries(activeAnalysis.options.map((o) => [o.shortLabel, o.scores.costEfficiency])),
    },
    {
      metric: "Scalability",
      ...Object.fromEntries(activeAnalysis.options.map((o) => [o.shortLabel, o.scores.scalability])),
    },
    {
      metric: "Simplicity",
      ...Object.fromEntries(
        activeAnalysis.options.map((o) => [o.shortLabel, o.scores.operationalSimplicity])
      ),
    },
    {
      metric: "Control",
      ...Object.fromEntries(
        activeAnalysis.options.map((o) => [o.shortLabel, o.scores.controlAndResidency])
      ),
    },
    {
      metric: "Reliability",
      ...Object.fromEntries(activeAnalysis.options.map((o) => [o.shortLabel, o.scores.reliability])),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module 3 · Pricing"
        title="Cost Comparison"
        description={`Side-by-side financial and architectural comparison of On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise for "${activeInput.name}".`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium">
              {(
                [
                  { id: "monthly", label: "Monthly" },
                  { id: "annual", label: "Annual" },
                  { id: "horizon", label: `${activeInput.horizonMonths}m TCO` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedMetric(t.id)}
                  className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                    selectedMetric === t.id
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <Link href="/advisor">
              <Button variant="outline" size="sm">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Edit Workload
              </Button>
            </Link>
          </div>
        }
      />

      {/* Five Pricing Option Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {activeAnalysis.options.map((opt) => {
          const isBest = opt.id === recommendedId;
          return (
            <Card
              key={opt.id}
              interactive
              className={
                isBest
                  ? "border-blue-600 ring-2 ring-blue-500/20 bg-gradient-to-b from-blue-50/60 to-white"
                  : !opt.eligible
                  ? "opacity-75 border-amber-200 bg-amber-50/20"
                  : ""
              }
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2 min-h-[22px]">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: opt.color }}
                  />
                  {isBest ? (
                    <Badge variant="primary">
                      <Award className="h-3 w-3" />
                      Recommended
                    </Badge>
                  ) : !opt.eligible ? (
                    <Badge variant="warning">
                      <AlertTriangle className="h-3 w-3" />
                      Blocked
                    </Badge>
                  ) : (
                    <Badge variant="default">Score {opt.scores.weightedTotal}</Badge>
                  )}
                </div>
                <CardTitle className="pt-1 text-sm">{opt.shortLabel}</CardTitle>
                <CardDescription className="text-[11px]">{opt.pricingTag}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-2xl font-semibold tracking-tight text-slate-900">
                    {formatMoney(costValue(opt))}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selectedMetric === "monthly"
                      ? `${formatMoney(opt.breakdown.totalAnnual)} / yr`
                      : selectedMetric === "annual"
                      ? `${formatMoney(opt.breakdown.totalMonthly)} / mo`
                      : `Cumulative over ${activeInput.horizonMonths} mos`}
                  </p>
                </div>

                {!opt.eligible && opt.ineligibilityReason && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 leading-snug">
                    {opt.ineligibilityReason}
                  </p>
                )}

                <div className="space-y-1.5 text-[11px] border-t border-slate-100 pt-2.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Fit Score</span>
                    <span className="font-semibold text-slate-900">{opt.scores.weightedTotal}/100</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Utilization</span>
                    <span className="font-medium text-slate-800">{opt.utilizationEfficiencyPct}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Setup Time</span>
                    <span className="font-medium text-slate-800">{opt.setupTimeLabel}</span>
                  </div>
                </div>

                <ul className="space-y-1 pt-1">
                  {opt.pros.slice(0, 2).map((pro) => (
                    <li key={pro} className="flex items-start gap-1.5 text-[11px] text-slate-600 leading-snug">
                      <CheckCircle2 className="h-3 w-3 shrink-0 mt-0.5 text-emerald-600" />
                      <span>{pro}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Stacked Breakdown + Multi-Criteria Radar */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Monthly Cost Component Breakdown</CardTitle>
            <CardDescription>
              Compute, hardware amortization, licensing, storage/egress, security, and blended DevOps labor.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stackedData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => formatMoney(v, { compact: true })}
                  />
                  <Tooltip
                    formatter={(val) => formatMoney(Number(val ?? 0))}
                    contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="Compute / Power" stackId="a" fill="#1e3a8a" />
                  <Bar dataKey="Hardware CapEx" stackId="a" fill="#475569" />
                  <Bar dataKey="SaaS Licensing" stackId="a" fill="#14b8a6" />
                  <Bar dataKey="Storage & Egress" stackId="a" fill="#0ea5e9" />
                  <Bar dataKey="DB & Platform" stackId="a" fill="#3b82f6" />
                  <Bar dataKey="Security & Compliance" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="Ops / Labor" stackId="a" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Decision Criteria Radar</CardTitle>
            <CardDescription>Weighted scoring profile across all five cloud models.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: "#475569" }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9, fill: "#94a3b8" }} />
                  {activeAnalysis.options.slice(0, 4).map((opt) => (
                    <Radar
                      key={opt.id}
                      name={opt.shortLabel}
                      dataKey={opt.shortLabel}
                      stroke={opt.color}
                      fill={opt.color}
                      fillOpacity={opt.id === recommendedId ? 0.22 : 0.04}
                      strokeWidth={opt.id === recommendedId ? 2.4 : 1.3}
                    />
                  ))}
                  <Legend wrapperStyle={{ fontSize: "10px" }} />
                  <Tooltip contentStyle={{ fontSize: "11px", borderRadius: "8px" }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Growth Projection Line Chart */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle>{activeInput.horizonMonths}-Month Growth TCO Trajectory</CardTitle>
            <CardDescription>
              Projected monthly cost assuming {activeInput.growthRatePctMonthly}% compounded monthly user growth.
            </CardDescription>
          </div>
          <Link href="/simulator">
            <Button variant="outline" size="sm">
              Open Elasticity Simulator
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={projectionData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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
                  contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                {activeAnalysis.options.map((opt) => (
                  <Line
                    key={opt.id}
                    type="monotone"
                    dataKey={opt.shortLabel}
                    stroke={opt.color}
                    strokeWidth={opt.id === recommendedId ? 3 : 1.8}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Comparison Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Itemized Cost &amp; Governance Matrix (Monthly)</CardTitle>
          <CardDescription>Complete line-by-line TCO calculated from the centralized rate card.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-3 pr-4 font-semibold">Cost Component</th>
                  {activeAnalysis.options.map((opt) => (
                    <th key={opt.id} className="py-3 px-3 font-semibold text-right">
                      <span className={opt.id === recommendedId ? "text-blue-700" : "text-slate-700"}>
                        {opt.shortLabel}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(
                  [
                    { label: "Compute / Power & Cooling", fn: (o: (typeof activeAnalysis.options)[number]) => o.breakdown.compute },
                    { label: "Hardware CapEx (Amortized 36 mo)", fn: (o: (typeof activeAnalysis.options)[number]) => o.breakdown.hardwareAmortizedMonthly },
                    { label: "SaaS User Licensing", fn: (o: (typeof activeAnalysis.options)[number]) => o.breakdown.saasLicensing },
                    { label: "Storage", fn: (o: (typeof activeAnalysis.options)[number]) => o.breakdown.storage },
                    { label: "Network Egress", fn: (o: (typeof activeAnalysis.options)[number]) => o.breakdown.networkEgress },
                    { label: "Database & Platform", fn: (o: (typeof activeAnalysis.options)[number]) => o.breakdown.databaseAndPlatform },
                    { label: "Security & Compliance", fn: (o: (typeof activeAnalysis.options)[number]) => o.breakdown.securityAndCompliance },
                    { label: "DevOps / IT Operations Labor", fn: (o: (typeof activeAnalysis.options)[number]) => o.breakdown.operationsAndLabor },
                  ]
                ).map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 text-slate-700 font-medium">{row.label}</td>
                    {activeAnalysis.options.map((opt) => (
                      <td key={opt.id} className="py-2.5 px-3 text-right font-mono text-slate-700">
                        {formatMoney(row.fn(opt))}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold border-t-2 border-slate-200">
                  <td className="py-3 pr-4 text-slate-900">Total Monthly TCO</td>
                  {activeAnalysis.options.map((opt) => (
                    <td
                      key={opt.id}
                      className={`py-3 px-3 text-right font-mono ${
                        opt.id === recommendedId ? "text-blue-700" : "text-slate-900"
                      }`}
                    >
                      {formatMoney(opt.breakdown.totalMonthly)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 text-slate-500">Recommended Stack</td>
                  {activeAnalysis.options.map((opt) => (
                    <td key={opt.id} className="py-2.5 px-3 text-right text-[11px] text-slate-500 max-w-[160px]">
                      {opt.recommendedStack}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
