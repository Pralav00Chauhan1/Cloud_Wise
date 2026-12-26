"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRightLeft, Database, TrendingDown } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import { FieldLabel, SelectInput } from "@/components/ui/form-controls";
import { EmptyState } from "@/components/ui/state-views";
import type { ScenarioDTO } from "@/types/cloudwise";

export default function CompareScenariosPage() {
  const { formatMoney, dbStatus } = useCloudWise();
  const [scenarios, setScenarios] = React.useState<ScenarioDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [idA, setIdA] = React.useState("");
  const [idB, setIdB] = React.useState("");

  React.useEffect(() => {
    let active = true;
    fetch("/api/scenarios", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { scenarios: [] }))
      .then((data: { scenarios?: ScenarioDTO[] }) => {
        if (!active) return;
        const list = data.scenarios ?? [];
        setScenarios(list);
        if (list.length >= 2) {
          setIdA(list[0].id);
          setIdB(list[1].id);
        } else if (list.length === 1) {
          setIdA(list[0].id);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const scenarioA = scenarios.find((s) => s.id === idA);
  const scenarioB = scenarios.find((s) => s.id === idB);

  const chartData =
    scenarioA && scenarioB
      ? scenarioA.analysisJson.options.map((optA) => {
          const optB = scenarioB.analysisJson.options.find((o) => o.id === optA.id);
          return {
            option: optA.shortLabel,
            [scenarioA.name]: optA.breakdown.totalMonthly,
            [scenarioB.name]: optB?.breakdown.totalMonthly ?? 0,
          };
        })
      : [];

  const monthlyDiff =
    scenarioA && scenarioB
      ? scenarioA.estimatedMonthlyCost - scenarioB.estimatedMonthlyCost
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module 6 · Workspace"
        title="Compare Scenarios"
        description="Evaluate any two saved PostgreSQL scenarios side by side across recommended models, TCO, compliance posture, and confidence scores."
      />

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
              ? "Connect your free Neon or Supabase PostgreSQL database in Settings, then save two workload scenarios from Workload Advisor."
              : `You currently have ${scenarios.length} saved scenario(s). Run and save another workload in Workload Advisor to unlock side-by-side comparison.`
          }
          action={
            <Link href={dbStatus !== "connected" ? "/settings" : "/advisor"}>
              <Button variant="outline" size="sm">
                {dbStatus !== "connected" ? "Open Settings" : "Go to Workload Advisor"}
              </Button>
            </Link>
          }
        />
      ) : (
        <>
          {/* Scenario selectors */}
          <Card>
            <CardContent className="pt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <FieldLabel htmlFor="compare-a">Scenario A</FieldLabel>
                <SelectInput id="compare-a" value={idA} onChange={(e) => setIdA(e.target.value)}>
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({formatMoney(s.estimatedMonthlyCost)}/mo)
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <FieldLabel htmlFor="compare-b">Scenario B</FieldLabel>
                <SelectInput id="compare-b" value={idB} onChange={(e) => setIdB(e.target.value)}>
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({formatMoney(s.estimatedMonthlyCost)}/mo)
                    </option>
                  ))}
                </SelectInput>
              </div>
            </CardContent>
          </Card>

          {scenarioA && scenarioB && (
            <>
              {/* Delta Banner */}
              <Card className="border-blue-200 bg-blue-50/50">
                <CardContent className="pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-blue-600 p-2.5 text-white">
                      <TrendingDown className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                        Cost Delta Summary
                      </p>
                      <p className="text-sm font-semibold text-slate-900">
                        {Math.abs(monthlyDiff) < 1
                          ? "Both scenarios have nearly identical monthly expenditure."
                          : `${monthlyDiff > 0 ? scenarioB.name : scenarioA.name} is ${formatMoney(
                              Math.abs(monthlyDiff)
                            )}/mo (${formatMoney(Math.abs(monthlyDiff) * 12)}/yr) less expensive.`}
                      </p>
                    </div>
                  </div>
                  <Badge variant="primary">2 Scenarios Compared</Badge>
                </CardContent>
              </Card>

              {/* Side-by-Side Matrix */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {[scenarioA, scenarioB].map((sc) => (
                  <Card key={sc.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle>{sc.name}</CardTitle>
                        <Badge variant="primary">{sc.recommendedModel}</Badge>
                      </div>
                      <CardDescription>{sc.recommendedDeployment}</CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                        <p className="text-slate-500">Monthly Cost</p>
                        <p className="text-lg font-semibold text-slate-900 mt-0.5">
                          {formatMoney(sc.estimatedMonthlyCost)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                        <p className="text-slate-500">Annual Projected</p>
                        <p className="text-lg font-semibold text-slate-900 mt-0.5">
                          {formatMoney(sc.annualProjectedCost)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                        <p className="text-slate-500">Users / Storage</p>
                        <p className="font-semibold text-slate-900 mt-0.5">
                          {sc.inputJson.users.toLocaleString()} · {sc.inputJson.storageGb} GB
                        </p>
                      </div>
                      <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-200/80">
                        <p className="text-emerald-700">Confidence</p>
                        <p className="font-semibold text-emerald-800 mt-0.5">{sc.confidenceScore}%</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Grouped Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>All 5 Options — Side-by-Side Monthly Cost</CardTitle>
                  <CardDescription>Compare how each cloud pricing model behaves across both scenarios.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-[320px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="option" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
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
                        <Bar dataKey={scenarioA.name} fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                        <Bar dataKey={scenarioB.name} fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
