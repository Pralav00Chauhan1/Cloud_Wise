"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRightLeft,
  CheckCircle2,
  Database,
  RefreshCw,
  TrendingDown,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { calculateAbesCloudCosts } from "@/lib/calculations/abes-cost-engine";
import { simulateAbesElasticity } from "@/lib/simulation/abes-elasticity-engine";
import { HOUR_LABELS } from "@/config/cloud-pricing";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldLabel, SelectInput } from "@/components/ui/form-controls";
import { EmptyState, ErrorBanner } from "@/components/ui/state-views";
import type { ScenarioDTO } from "@/types/cloudwise";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function hydrateScenarioMetrics(s: ScenarioDTO) {
  const curve = s.trafficCurveJson ?? s.inputJson.trafficCurve24h;
  const peakRps =
    s.costBreakdownJson?.inputNormalized?.peakTrafficRps ??
    Math.max(20, Math.round((s.analysisJson?.inputSummary?.estimatedPeakRps ?? 40) * 2));

  const cost =
    s.costBreakdownJson ??
    calculateAbesCloudCosts({
      users: s.inputJson.users,
      peakTrafficRps: peakRps,
      trafficCurve24h: curve,
      storageGb: s.inputJson.storageGb,
      monthlyTransferOutGb: s.inputJson.monthlyEgressGb,
    });

  const curveMax = Math.max(1, ...curve);
  const elasticity =
    s.elasticityJson ??
    simulateAbesElasticity({
      instanceType: s.recommendedModel === "IaaS" ? "medium-vm" : "paas",
      hourlyTrafficRps: curve.map((p) => Math.round(((peakRps * p) / curveMax) * 100) / 100),
      scaleDownPolicy: "immediate",
    });

  const cheapest = cost.cheapestFeasible ?? cost.options[0];
  const avgLoadPct = Math.round(curve.reduce((a, b) => a + b, 0) / 24);
  const peakLoadPct = Math.max(1, ...curve);
  const peakToAvgRatio = Math.round((peakLoadPct / Math.max(1, avgLoadPct)) * 100) / 100;

  return { cost, elasticity, cheapest, curve, avgLoadPct, peakToAvgRatio };
}

export default function CompareScenariosPage() {
  const { dbStatus } = useCloudWise();
  const [scenarios, setScenarios] = React.useState<ScenarioDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [idA, setIdA] = React.useState("");
  const [idB, setIdB] = React.useState("");

  const fetchScenarios = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/scenarios", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 503) {
          setScenarios([]);
          setError(data?.error ?? "PostgreSQL database is not configured.");
          return;
        }
        throw new Error(data?.error ?? "Failed to fetch saved scenarios.");
      }
      const list: ScenarioDTO[] = data.scenarios ?? [];
      setScenarios(list);
      setIdA((prev) => (prev && list.some((s) => s.id === prev) ? prev : list[0]?.id ?? ""));
      setIdB((prev) => {
        if (prev && list.some((s) => s.id === prev) && prev !== idA) return prev;
        return list.find((s) => s.id !== (list[0]?.id ?? ""))?.id ?? "";
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scenarios.");
    } finally {
      setLoading(false);
    }
  }, [idA]);

  React.useEffect(() => {
    let active = true;
    fetch("/api/scenarios", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 503) {
            if (active) {
              setScenarios([]);
              setError(data?.error ?? "PostgreSQL database is not configured.");
            }
            return;
          }
          throw new Error(data?.error ?? "Failed to fetch saved scenarios.");
        }
        if (!active) return;
        const list: ScenarioDTO[] = data.scenarios ?? [];
        setScenarios(list);
        if (list.length >= 2) {
          setIdA(list[0].id);
          setIdB(list[1].id);
        } else if (list.length === 1) {
          setIdA(list[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load scenarios.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const scenarioA = scenarios.find((s) => s.id === idA);
  const scenarioB = scenarios.find((s) => s.id === idB);
  const sameSelected = Boolean(idA && idB && idA === idB);

  const metricsA = scenarioA ? hydrateScenarioMetrics(scenarioA) : null;
  const metricsB = scenarioB ? hydrateScenarioMetrics(scenarioB) : null;

  const costA = metricsA?.cheapest.components.totalMonthlyInr ?? 0;
  const costB = metricsB?.cheapest.components.totalMonthlyInr ?? 0;
  const costDiff = Math.abs(costA - costB);
  const maxCost = Math.max(costA, costB);
  const pctSavings = maxCost > 0 ? Math.round((costDiff / maxCost) * 1000) / 10 : 0;
  const cheaperLabel =
    costA === costB
      ? "Equal monthly expenditure"
      : costA < costB
      ? scenarioA?.name ?? "Scenario A"
      : scenarioB?.name ?? "Scenario B";

  const barChartData =
    metricsA && metricsB && scenarioA && scenarioB
      ? metricsA.cost.options.map((optA) => {
          const optB = metricsB.cost.options.find((o) => o.id === optA.id);
          return {
            option: optA.shortLabel,
            [scenarioA.name]: optA.components.totalMonthlyInr,
            [scenarioB.name]: optB?.components.totalMonthlyInr ?? 0,
          };
        })
      : [];

  const curveOverlayData =
    metricsA && metricsB && scenarioA && scenarioB
      ? HOUR_LABELS.map((label, h) => ({
          hour: label,
          [scenarioA.name]: metricsA.curve[h] ?? 0,
          [scenarioB.name]: metricsB.curve[h] ?? 0,
        }))
      : [];

  type Winner = "A" | "B" | "tie" | null;
  const rows: Array<{
    dimension: string;
    valA: string;
    valB: string;
    winner: Winner;
  }> =
    scenarioA && scenarioB && metricsA && metricsB
      ? [
          {
            dimension: "Application & Governance",
            valA: `${scenarioA.inputJson.applicationType.replace("-", " ")} · OS: ${
              scenarioA.inputJson.requiresOsControl ? "Yes" : "No"
            } · Campus: ${scenarioA.inputJson.requiresCampusResidency ? "Yes" : "No"}`,
            valB: `${scenarioB.inputJson.applicationType.replace("-", " ")} · OS: ${
              scenarioB.inputJson.requiresOsControl ? "Yes" : "No"
            } · Campus: ${scenarioB.inputJson.requiresCampusResidency ? "Yes" : "No"}`,
            winner: null,
          },
          {
            dimension: "Number of Users",
            valA: scenarioA.inputJson.users.toLocaleString("en-IN"),
            valB: scenarioB.inputJson.users.toLocaleString("en-IN"),
            winner: null,
          },
          {
            dimension: "Traffic Pattern",
            valA: `Peak ${metricsA.elasticity.metrics.peakTrafficRps} req/s · ${metricsA.peakToAvgRatio}× Peak/Avg`,
            valB: `Peak ${metricsB.elasticity.metrics.peakTrafficRps} req/s · ${metricsB.peakToAvgRatio}× Peak/Avg`,
            winner: null,
          },
          {
            dimension: "Storage (GB)",
            valA: `${scenarioA.inputJson.storageGb.toLocaleString("en-IN")} GB`,
            valB: `${scenarioB.inputJson.storageGb.toLocaleString("en-IN")} GB`,
            winner: null,
          },
          {
            dimension: "Monthly Data Transfer Out",
            valA: `${scenarioA.inputJson.monthlyEgressGb.toLocaleString("en-IN")} GB`,
            valB: `${scenarioB.inputJson.monthlyEgressGb.toLocaleString("en-IN")} GB`,
            winner: null,
          },
          {
            dimension: "Recommended Service Model",
            valA: `${scenarioA.recommendedModel} (${scenarioA.confidenceScore}%)`,
            valB: `${scenarioB.recommendedModel} (${scenarioB.confidenceScore}%)`,
            winner:
              scenarioA.confidenceScore === scenarioB.confidenceScore
                ? "tie"
                : scenarioA.confidenceScore > scenarioB.confidenceScore
                ? "A"
                : "B",
          },
          {
            dimension: "Recommended Deployment Model",
            valA: scenarioA.recommendedDeployment,
            valB: scenarioB.recommendedDeployment,
            winner: null,
          },
          {
            dimension: "Compute Expenditure",
            valA: formatInr(metricsA.cheapest.components.computeInr),
            valB: formatInr(metricsB.cheapest.components.computeInr),
            winner:
              metricsA.cheapest.components.computeInr === metricsB.cheapest.components.computeInr
                ? "tie"
                : metricsA.cheapest.components.computeInr < metricsB.cheapest.components.computeInr
                ? "A"
                : "B",
          },
          {
            dimension: "Storage Expenditure",
            valA: formatInr(metricsA.cheapest.components.storageInr),
            valB: formatInr(metricsB.cheapest.components.storageInr),
            winner:
              metricsA.cheapest.components.storageInr === metricsB.cheapest.components.storageInr
                ? "tie"
                : metricsA.cheapest.components.storageInr < metricsB.cheapest.components.storageInr
                ? "A"
                : "B",
          },
          {
            dimension: "Transfer Expenditure",
            valA: formatInr(metricsA.cheapest.components.transferInr),
            valB: formatInr(metricsB.cheapest.components.transferInr),
            winner:
              metricsA.cheapest.components.transferInr === metricsB.cheapest.components.transferInr
                ? "tie"
                : metricsA.cheapest.components.transferInr < metricsB.cheapest.components.transferInr
                ? "A"
                : "B",
          },
          {
            dimension: "Total Monthly Expenditure",
            valA: formatInr(costA),
            valB: formatInr(costB),
            winner: costA === costB ? "tie" : costA < costB ? "A" : "B",
          },
          {
            dimension: "Infrastructure Requirements",
            valA: `${metricsA.elasticity.metrics.peakInstanceRequirement} peak inst (${metricsA.elasticity.instanceSpec.label})`,
            valB: `${metricsB.elasticity.metrics.peakInstanceRequirement} peak inst (${metricsB.elasticity.instanceSpec.label})`,
            winner:
              metricsA.elasticity.metrics.peakInstanceRequirement ===
              metricsB.elasticity.metrics.peakInstanceRequirement
                ? "tie"
                : metricsA.elasticity.metrics.peakInstanceRequirement <
                  metricsB.elasticity.metrics.peakInstanceRequirement
                ? "A"
                : "B",
          },
          {
            dimension: "Scaling Performance (Waste Reduction)",
            valA: `${metricsA.elasticity.metrics.overProvisioningPct}% waste saved (${metricsA.elasticity.metrics.totalElasticInstanceHours} inst-hrs/d)`,
            valB: `${metricsB.elasticity.metrics.overProvisioningPct}% waste saved (${metricsB.elasticity.metrics.totalElasticInstanceHours} inst-hrs/d)`,
            winner:
              metricsA.elasticity.metrics.overProvisioningPct ===
              metricsB.elasticity.metrics.overProvisioningPct
                ? "tie"
                : metricsA.elasticity.metrics.overProvisioningPct >
                  metricsB.elasticity.metrics.overProvisioningPct
                ? "A"
                : "B",
          },
          {
            dimension: "SLA Breaches (1-Hr Scale-Up Delay)",
            valA: `${metricsA.elasticity.metrics.slaBreachHoursCount} hr(s)`,
            valB: `${metricsB.elasticity.metrics.slaBreachHoursCount} hr(s)`,
            winner:
              metricsA.elasticity.metrics.slaBreachHoursCount ===
              metricsB.elasticity.metrics.slaBreachHoursCount
                ? "tie"
                : metricsA.elasticity.metrics.slaBreachHoursCount <
                  metricsB.elasticity.metrics.slaBreachHoursCount
                ? "A"
                : "B",
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Side-by-Side Analysis"
        title="Compare Scenarios"
        description="Select any two saved PostgreSQL scenarios to compare workload requirements, expenditures, scaling performance, and SLA breaches."
        actions={
          <Button variant="outline" size="sm" onClick={() => void fetchScenarios()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Records
          </Button>
        }
      />

      {error && (
        <ErrorBanner
          title={dbStatus !== "connected" ? "PostgreSQL Setup Required" : "Error"}
          message={error}
          action={
            <Link href="/settings">
              <Button size="sm" variant="outline">
                Database Settings
              </Button>
            </Link>
          }
        />
      )}

      {loading ? (
        <div className="h-64 rounded-2xl bg-slate-100 animate-pulse" />
      ) : scenarios.length < 2 ? (
        <EmptyState
          icon={dbStatus !== "connected" ? <Database className="h-5 w-5" /> : <ArrowRightLeft className="h-5 w-5" />}
          title={
            dbStatus !== "connected"
              ? "PostgreSQL required to compare saved scenarios"
              : "Save at least two scenarios to compare"
          }
          description={
            dbStatus !== "connected"
              ? "CloudWise never uses dummy records as saved scenarios. Connect Neon or Supabase PostgreSQL in Settings, then save two scenarios."
              : `Found ${scenarios.length} saved scenario(s) in PostgreSQL. Save at least 2 distinct scenarios to unlock side-by-side comparison.`
          }
          action={
            <Link href={dbStatus !== "connected" ? "/settings" : "/scenarios"}>
              <Button variant="outline" size="sm">
                {dbStatus !== "connected" ? "Database Settings" : "Manage Scenarios"}
              </Button>
            </Link>
          }
        />
      ) : (
        <>
          {/* Dual Selectors (prevent selecting same scenario twice) */}
          <Card>
            <CardContent className="pt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <FieldLabel htmlFor="compare-a">Scenario A</FieldLabel>
                <SelectInput id="compare-a" value={idA} onChange={(e) => setIdA(e.target.value)}>
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id} disabled={s.id === idB}>
                      {s.name} ({s.recommendedModel} · {formatInr(s.estimatedMonthlyCost)}/mo)
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <FieldLabel htmlFor="compare-b">Scenario B</FieldLabel>
                <SelectInput id="compare-b" value={idB} onChange={(e) => setIdB(e.target.value)}>
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id} disabled={s.id === idA}>
                      {s.name} ({s.recommendedModel} · {formatInr(s.estimatedMonthlyCost)}/mo)
                    </option>
                  ))}
                </SelectInput>
              </div>
            </CardContent>
          </Card>

          {sameSelected && (
            <ErrorBanner
              title="Duplicate Selection"
              message="Please choose two different scenarios to compare side by side."
            />
          )}

          {scenarioA && scenarioB && !sameSelected && metricsA && metricsB && (
            <>
              {/* Cost Difference & Percentage Savings Banner */}
              <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50/80 to-blue-50/60">
                <CardContent className="pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl bg-emerald-600 p-2.5 text-white shrink-0">
                      <TrendingDown className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                        Comparison Summary
                      </p>
                      <p className="text-base font-bold text-slate-900 mt-0.5">
                        {costA === costB
                          ? "Both scenarios have identical monthly expenditure."
                          : `${cheaperLabel} saves ${formatInr(costDiff)}/month (${pctSavings}% lower)`}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Annualized delta: <strong>{formatInr(costDiff * 12)}/year</strong>
                      </p>
                    </div>
                  </div>
                  <Badge variant="success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {pctSavings}% Savings Delta
                  </Badge>
                </CardContent>
              </Card>

              {/* Two Scenario Summary Cards */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {[
                  { tag: "Scenario A", sc: scenarioA, m: metricsA, cost: costA, isCheaper: costA < costB },
                  { tag: "Scenario B", sc: scenarioB, m: metricsB, cost: costB, isCheaper: costB < costA },
                ].map((item) => (
                  <Card
                    key={item.sc.id}
                    className={item.isCheaper ? "border-emerald-400 ring-1 ring-emerald-400/30" : ""}
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={item.isCheaper ? "success" : "default"}>{item.tag}</Badge>
                        {item.isCheaper && <Badge variant="success">Lower Cost</Badge>}
                      </div>
                      <CardTitle className="pt-1 text-lg">{item.sc.name}</CardTitle>
                      <CardDescription>
                        {item.sc.recommendedModel} · {item.sc.recommendedDeployment} ·{" "}
                        {item.sc.confidenceScore}% confidence
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-3 gap-3 text-xs">
                      <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                        <p className="text-slate-500">Monthly</p>
                        <p className="mt-1 font-bold text-slate-900">{formatInr(item.cost)}</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                        <p className="text-slate-500">Users</p>
                        <p className="mt-1 font-bold text-slate-900">
                          {item.sc.inputJson.users.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                        <p className="text-slate-500">SLA Breaches</p>
                        <p className="mt-1 font-bold text-slate-900">
                          {item.m.elasticity.metrics.slaBreachHoursCount} hr(s)
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Side-by-Side Comparison Rows */}
              <Card>
                <CardHeader>
                  <CardTitle>Detailed Side-by-Side Comparison Matrix</CardTitle>
                  <CardDescription>
                    Green badges indicate the better-performing or lower-cost scenario per metric.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[760px]">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-3 pr-4 font-semibold w-[26%]">Dimension</th>
                          <th className="py-3 px-4 font-semibold w-[32%]">{scenarioA.name}</th>
                          <th className="py-3 px-4 font-semibold w-[32%]">{scenarioB.name}</th>
                          <th className="py-3 pl-4 font-semibold text-right w-[10%]">Better</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.map((r) => (
                          <tr key={r.dimension} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-4 font-semibold text-slate-800">{r.dimension}</td>
                            <td
                              className={`py-3 px-4 ${
                                r.winner === "A" ? "font-semibold text-emerald-800 bg-emerald-50/40" : "text-slate-700"
                              }`}
                            >
                              {r.valA}
                            </td>
                            <td
                              className={`py-3 px-4 ${
                                r.winner === "B" ? "font-semibold text-emerald-800 bg-emerald-50/40" : "text-slate-700"
                              }`}
                            >
                              {r.valB}
                            </td>
                            <td className="py-3 pl-4 text-right">
                              {r.winner === "A" ? (
                                <Badge variant="success">A</Badge>
                              ) : r.winner === "B" ? (
                                <Badge variant="success">B</Badge>
                              ) : r.winner === "tie" ? (
                                <Badge variant="default">Tie</Badge>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              {/* Visual Charts */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>5-Option Monthly Cost Comparison (₹)</CardTitle>
                    <CardDescription>Side-by-side ABES rate-card expenditure across all 5 options.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={barChartData} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="option" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                          <YAxis
                            tick={{ fontSize: 11, fill: "#64748b" }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
                          />
                          <Tooltip formatter={(val) => formatInr(Number(val ?? 0))} />
                          <Legend wrapperStyle={{ fontSize: "11px" }} />
                          <Bar dataKey={scenarioA.name} fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                          <Bar dataKey={scenarioB.name} fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>24-Hour Traffic Curve Overlay (%)</CardTitle>
                    <CardDescription>Compare hourly demand shape between Scenario A and Scenario B.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[300px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={curveOverlayData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#64748b" }} interval={3} axisLine={false} tickLine={false} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: "11px" }} />
                          <Line type="monotone" dataKey={scenarioA.name} stroke="#1e3a8a" strokeWidth={2.4} dot={false} />
                          <Line type="monotone" dataKey={scenarioB.name} stroke="#0ea5e9" strokeWidth={2.4} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
