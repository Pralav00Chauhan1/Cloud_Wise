"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Database,
  FileWarning,
  HardDrive,
  Layers,
  Network,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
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
import { EmptyState, ErrorBanner, InfoBanner } from "@/components/ui/state-views";
import { HOUR_LABELS } from "@/config/cloud-pricing";
import type { ScenarioDTO } from "@/types/cloudwise";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export default function ShareableScenarioPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { setActiveWorkload } = useCloudWise();

  const scenarioId = params?.id ?? "";
  const [scenario, setScenario] = React.useState<ScenarioDTO | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [notFound, setNotFound] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!scenarioId) return;
    let active = true;
    fetch(`/api/scenarios/${encodeURIComponent(scenarioId)}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (res.status === 404) {
          if (active) setNotFound(true);
          return;
        }
        if (!res.ok) {
          throw new Error(data?.error ?? "Failed to retrieve scenario from database.");
        }
        if (active) setScenario(data.scenario as ScenarioDTO);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load scenario.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [scenarioId]);

  const handleCopyUrl = async () => {
    const url = `${window.location.origin}/scenario/${scenarioId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setError(`Copy this URL: ${url}`);
    }
  };

  const handleLoadIntoAdvisor = () => {
    if (!scenario) return;
    setActiveWorkload(scenario.inputJson, scenario.analysisJson);
    router.push("/advisor");
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-16 rounded-xl bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-xl bg-slate-200/70 animate-pulse" />
      </div>
    );
  }

  if (notFound) {
    return (
      <EmptyState
        icon={<FileWarning className="h-6 w-6 text-amber-600" />}
        title="Scenario Not Found or Deleted"
        description={`No saved scenario with ID "${scenarioId}" exists in PostgreSQL. It may have been deleted.`}
        action={
          <Link href="/scenarios">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4" />
              Back to Saved Scenarios
            </Button>
          </Link>
        }
      />
    );
  }

  if (error || !scenario) {
    return (
      <div className="space-y-4">
        <ErrorBanner
          title="Unable to Retrieve Scenario"
          message={error ?? "Database connection required to load shared scenarios."}
          action={
            <Link href="/settings">
              <Button size="sm" variant="outline">
                <Database className="h-3.5 w-3.5" />
                Database Settings
              </Button>
            </Link>
          }
        />
        <Link href="/scenarios">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Saved Scenarios
          </Button>
        </Link>
      </div>
    );
  }

  const curve = scenario.trafficCurveJson ?? scenario.inputJson.trafficCurve24h ?? [];
  const curveData = curve.map((val, idx) => ({
    hour: HOUR_LABELS[idx] ?? `${idx}:00`,
    load: val,
  }));

  const costOptions = scenario.costBreakdownJson?.options ?? [];
  const rec = scenario.recommendationJson;
  const elasticity = scenario.elasticityJson;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Shared Scenario · ID ${scenario.id}`}
        title={scenario.name}
        description={
          scenario.description ||
          `Persisted CloudWise advisory snapshot for ${scenario.industry.replace("-", " ")} workload.`
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/scenarios">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                All Scenarios
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={handleCopyUrl}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied URL" : "Copy Share URL"}
            </Button>
            <Button size="sm" onClick={handleLoadIntoAdvisor}>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Open in Advisor
            </Button>
          </div>
        }
      />

      {copied && (
        <InfoBanner
          tone="success"
          title="Shareable Link Copied"
          message={`${typeof window !== "undefined" ? window.location.origin : ""}/scenario/${scenario.id}`}
        />
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs text-slate-500">Recommended Service</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{scenario.recommendedModel}</p>
              <p className="mt-1 text-[11px] text-emerald-700 font-medium">
                {scenario.confidenceScore}% confidence
              </p>
            </div>
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <Layers className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs text-slate-500">Deployment Model</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {scenario.recommendedDeployment}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                OS Control: {scenario.inputJson.requiresOsControl ? "Yes" : "No"} · Campus:{" "}
                {scenario.inputJson.requiresCampusResidency ? "Yes" : "No"}
              </p>
            </div>
            <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs text-slate-500">Est. Monthly Cost</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatInr(scenario.estimatedMonthlyCost)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{scenario.recommendedPricing}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs text-slate-500">Workload Scale</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {scenario.inputJson.users.toLocaleString()} users
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {scenario.inputJson.storageGb} GB · {scenario.inputJson.monthlyEgressGb} GB/mo out
              </p>
            </div>
            <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recommendation Explanation & Traffic Curve */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recommendation Rationale</CardTitle>
            <CardDescription>
              Created {new Date(scenario.createdAt).toLocaleString()} · Updated{" "}
              {new Date(scenario.updatedAt).toLocaleString()}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {rec?.vivaSummary && (
              <p className="rounded-xl bg-blue-50/70 border border-blue-200 p-3.5 text-xs text-slate-800 leading-relaxed">
                {rec.vivaSummary}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 p-3 flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-blue-600 shrink-0" />
                <div>
                  <p className="text-slate-500">Storage</p>
                  <p className="font-semibold text-slate-900">{scenario.inputJson.storageGb} GB</p>
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 flex items-center gap-2">
                <Network className="h-4 w-4 text-blue-600 shrink-0" />
                <div>
                  <p className="text-slate-500">Transfer Out</p>
                  <p className="font-semibold text-slate-900">
                    {scenario.inputJson.monthlyEgressGb} GB/mo
                  </p>
                </div>
              </div>
            </div>
            {elasticity && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                <strong>Elasticity Simulation:</strong> Peak {elasticity.metrics.peakTrafficRps} req/s ·{" "}
                {elasticity.metrics.overProvisioningPct}% waste reduced ·{" "}
                {elasticity.metrics.slaBreachHoursCount} SLA breach hour(s) · Saves{" "}
                <strong>{formatInr(elasticity.metrics.monthlySavingsInr)}/mo</strong>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>24-Hour Traffic Curve</CardTitle>
            <CardDescription>Persisted hourly demand profile used for cost &amp; elasticity calculations.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={curveData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#64748b" }} interval={3} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="load" stroke="#2563eb" fill="#bfdbfe" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Persisted 5-Option Cost Breakdown */}
      {costOptions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Persisted ABES 5-Option Cost Breakdown (₹/month)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-3 font-semibold">Option</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Compute</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Storage</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Transfer</th>
                    <th className="py-2.5 pl-3 font-semibold text-right">Total / Month</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {costOptions.map((opt) => (
                    <tr key={opt.id} className={opt.isCheapestFeasible ? "bg-emerald-50/50 font-semibold" : ""}>
                      <td className="py-2.5 pr-3 text-slate-900">{opt.label}</td>
                      <td className="py-2.5 px-3">
                        <Badge variant={opt.isCheapestFeasible ? "success" : opt.feasible ? "default" : "danger"}>
                          {opt.isCheapestFeasible ? "Cheapest Feasible" : opt.feasible ? "Feasible" : "Infeasible"}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatInr(opt.components.computeInr)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatInr(opt.components.storageInr)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatInr(opt.components.transferInr)}</td>
                      <td className="py-2.5 pl-3 text-right font-mono text-slate-900">
                        {formatInr(opt.components.totalMonthlyInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
