"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Gauge,
  Layers,
  TrendingDown,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ELASTICITY_INSTANCE_CATALOG,
  ELASTICITY_TRAFFIC_TEMPLATES,
  simulateAbesElasticity,
} from "@/lib/simulation/abes-elasticity-engine";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FieldLabel, SelectInput, TextInput } from "@/components/ui/form-controls";
import { ErrorBanner } from "@/components/ui/state-views";
import type {
  ElasticityEngineResult,
  ElasticityInstanceTypeId,
  ScaleDownPolicy,
} from "@/types/elasticity";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export default function SimulatorPage() {
  const [instanceType, setInstanceType] = React.useState<ElasticityInstanceTypeId>("paas");
  const [scaleDownPolicy, setScaleDownPolicy] = React.useState<ScaleDownPolicy>("immediate");
  const [selectedTemplateId, setSelectedTemplateId] = React.useState<string>("sudden-spike");
  const [hourlyTrafficRps, setHourlyTrafficRps] = React.useState<number[]>(
    ELASTICITY_TRAFFIC_TEMPLATES[0].hourlyTrafficRps
  );

  const [result, setResult] = React.useState<ElasticityEngineResult>(() =>
    simulateAbesElasticity({
      instanceType: "paas",
      hourlyTrafficRps: ELASTICITY_TRAFFIC_TEMPLATES[0].hourlyTrafficRps,
      scaleDownPolicy: "immediate",
    })
  );
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instanceType,
          hourlyTrafficRps,
          scaleDownPolicy,
        }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error ?? "Simulation request failed.");
          return data as ElasticityEngineResult;
        })
        .then((data) => {
          if (active) {
            setResult(data);
            setError(null);
          }
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Simulation failed.");
        });
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [instanceType, hourlyTrafficRps, scaleDownPolicy]);

  const applyTemplate = (tplId: string) => {
    const tpl = ELASTICITY_TRAFFIC_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    setSelectedTemplateId(tplId);
    setHourlyTrafficRps([...tpl.hourlyTrafficRps]);
  };

  const updateHourRps = (hour: number, value: number) => {
    setSelectedTemplateId("custom");
    setHourlyTrafficRps((prev) => {
      const next = [...prev];
      next[hour] = Math.max(0, Number.isFinite(value) ? value : 0);
      return next;
    });
  };

  const m = result.metrics;
  const savingsBarData = [
    { name: "Fixed Peak (30d)", cost: m.fixedMonthlyCostInr, fill: "#94a3b8" },
    { name: "Elastic Scaling (30d)", cost: m.elasticMonthlyCostInr, fill: "#0ea5e9" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Elasticity Engine · 1-Hour Scale-Up Delay"
        title="Elasticity Simulator"
        description="Simulate 24-hour traffic curves with 70% target utilization, minimum 1 instance floor, and a strict 1-hour scale-up delay via POST /api/simulate."
        actions={
          <Badge variant="navy">
            <Clock className="h-3 w-3" />
            Scale-Up Delay: 1 Hour
          </Badge>
        }
      />

      {error && <ErrorBanner message={error} />}

      {/* Instance, Policy & Template Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-blue-600" />
            Simulation Configuration &amp; Predefined Traffic Templates
          </CardTitle>
          <CardDescription>
            Choose an ABES Cloud compute tier, scale-down policy, or load a 24-hour traffic template.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <FieldLabel htmlFor="sim-instance">Instance Type &amp; Capacity</FieldLabel>
              <SelectInput
                id="sim-instance"
                value={instanceType}
                onChange={(e) => setInstanceType(e.target.value as ElasticityInstanceTypeId)}
              >
                {Object.values(ELASTICITY_INSTANCE_CATALOG).map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.label} — {inst.capacityRps} req/s (₹{inst.hourlyRateInr}/hr)
                  </option>
                ))}
              </SelectInput>
            </div>

            <div>
              <FieldLabel htmlFor="sim-scaledown">Scale-Down Policy</FieldLabel>
              <SelectInput
                id="sim-scaledown"
                value={scaleDownPolicy}
                onChange={(e) => setScaleDownPolicy(e.target.value as ScaleDownPolicy)}
              >
                <option value="immediate">Immediate Hourly Scale-Down (Min 1 instance)</option>
                <option value="1h-cooldown">1-Hour Cooldown Before Scale-Down</option>
              </SelectInput>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {ELASTICITY_TRAFFIC_TEMPLATES.map((tpl) => {
              const active = selectedTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl.id)}
                  className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                    active
                      ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-500/30"
                      : "border-slate-200 bg-white hover:border-blue-300"
                  }`}
                >
                  <Badge variant={active ? "primary" : "default"}>{tpl.badge}</Badge>
                  <p className="mt-2 text-xs font-semibold text-slate-900">{tpl.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">{tpl.description}</p>
                </button>
              );
            })}
          </div>

          {/* Manual 24-Hour RPS Input Grid */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-700">
                Manual 24-Hour Traffic Entry (requests/second)
              </p>
              <span className="text-[11px] text-slate-400">
                Edit any hour (00:00–23:00) to recalculate dynamically
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-2">
              {hourlyTrafficRps.map((val, hour) => (
                <div key={hour} className="space-y-1">
                  <label
                    htmlFor={`hr-${hour}`}
                    className="block text-[10px] font-mono text-slate-500 text-center"
                  >
                    {String(hour).padStart(2, "0")}:00
                  </label>
                  <TextInput
                    id={`hr-${hour}`}
                    type="number"
                    min={0}
                    value={val}
                    onChange={(e) => updateHourRps(hour, Number(e.target.value))}
                    className="h-8 px-1.5 text-center text-xs font-mono"
                  />
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 8 Key Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Peak Requests / Sec</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{m.peakTrafficRps} req/s</p>
              <p className="mt-1 text-[11px] text-slate-500">Avg {m.avgTrafficRps} req/s</p>
            </div>
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <Zap className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Peak Instance Requirement</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{m.peakInstanceRequirement} inst</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Elastic: {m.totalElasticInstanceHours} vs Fixed: {m.totalFixedInstanceHours} inst-hrs/day
              </p>
            </div>
            <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600">
              <Layers className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Over-Provisioning Waste</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{m.overProvisioningPct}%</p>
              <p className="mt-1 text-[11px] text-slate-500">
                Fixed: {formatInr(m.fixedMonthlyCostInr)} vs Elastic: {formatInr(m.elasticMonthlyCostInr)}
              </p>
            </div>
            <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
              <Gauge className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Monthly Savings &amp; SLA</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {formatInr(m.monthlySavingsInr)}
              </p>
              <p
                className={`mt-1 text-[11px] font-medium ${
                  m.slaBreachHoursCount > 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {m.slaBreachHoursCount} SLA breach hour(s)
              </p>
            </div>
            <div
              className={`rounded-xl p-2.5 ${
                m.slaBreachHoursCount > 0
                  ? "bg-red-50 text-red-600"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              {m.slaBreachHoursCount > 0 ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <TrendingDown className="h-5 w-5" />
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1: Traffic Distribution + Required vs Actual Instances */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>1. Traffic Distribution vs Actual Available Capacity</CardTitle>
            <CardDescription>
              Incoming req/s compared against actual active server capacity (after 1-hour scale-up delay).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={result.timeline} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rpsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Area type="monotone" dataKey="trafficRps" name="Incoming Traffic (req/s)" stroke="#2563eb" fill="url(#rpsGrad)" strokeWidth={2.4} />
                  <Line type="stepAfter" dataKey="actualCapacityRps" name="Actual Capacity (req/s)" stroke="#059669" strokeWidth={2.2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2 &amp; 3. Required vs Actual Instances (1-Hour Scale-Up Delay)</CardTitle>
            <CardDescription>
              Newly requested instances at hour <em>t</em> do not become active until hour <em>t + 1</em>.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={result.timeline} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Line type="stepAfter" dataKey="requiredInstances" name="Required Instances" stroke="#f59e0b" strokeWidth={2.2} strokeDasharray="4 4" dot={false} />
                  <Line type="stepAfter" dataKey="actualInstances" name="Actual Active Instances" stroke="#0ea5e9" strokeWidth={2.8} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Fixed vs Elastic Provisioning + Savings Summary */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>4. Fixed vs Elastic Provisioning (Instances per Hour)</CardTitle>
            <CardDescription>
              Fixed provisioning holds {m.peakInstanceRequirement} instances all 24 hours; elastic scaling tracks actual demand.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={result.timeline} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }} />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="fixedInstances" name="Fixed Peak Instances" fill="#cbd5e1" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="actualInstances" name="Elastic Active Instances" fill="#2563eb" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>6. Monthly Savings Summary</CardTitle>
            <CardDescription>30-day expenditure comparison (₹).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-[160px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={savingsBarData} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: "#334155" }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => formatInr(Number(val ?? 0))} />
                  <Bar dataKey="cost" radius={[0, 6, 6, 0]}>
                    {savingsBarData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                Money Saved via Elasticity
              </p>
              <p className="text-xl font-bold text-emerald-900">
                {formatInr(m.monthlySavingsInr)} / month
              </p>
              <p className="text-[11px] text-emerald-700">
                {formatInr(m.dailySavingsInr)}/day · {m.overProvisioningPct}% fewer instance-hours
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 5. SLA Breach Timeline + Scale Policy Documentation */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-blue-600" />
                5. 24-Hour SLA Breach Timeline
              </CardTitle>
              <CardDescription>
                Highlights any hour where incoming requests exceed actual active server capacity due to the 1-hour boot delay.
              </CardDescription>
            </div>
            <Badge variant={m.slaBreachHoursCount > 0 ? "danger" : "success"}>
              {m.slaBreachHoursCount > 0
                ? `${m.slaBreachHoursCount} Breach Hour(s): ${m.slaBreachHoursList.join(", ")}`
                : "100% SLA Compliant"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-6 sm:grid-cols-12 lg:grid-cols-24 gap-1.5">
            {result.timeline.map((pt) => (
              <div
                key={pt.hour}
                title={`${pt.label}: Traffic ${pt.trafficRps} req/s | Actual Capacity ${pt.actualCapacityRps} req/s | Event: ${pt.scaleEvent}`}
                className={`rounded-lg border p-1.5 text-center transition-colors ${
                  pt.slaBreach
                    ? "border-red-300 bg-red-100 text-red-900"
                    : pt.targetUtilizationExceeded
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-emerald-200 bg-emerald-50 text-emerald-900"
                }`}
              >
                <p className="text-[10px] font-mono font-semibold">{String(pt.hour).padStart(2, "0")}</p>
                <p className="text-[9px] mt-0.5 font-medium">
                  {pt.slaBreach ? "BREACH" : pt.targetUtilizationExceeded ? ">70%" : "OK"}
                </p>
                <p className="text-[9px] opacity-80">{pt.actualInstances}i</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 pt-2 border-t border-slate-100 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <p className="font-semibold text-slate-900">Scale-Up &amp; Scale-Down Policy</p>
              <p className="text-slate-600 leading-relaxed">{result.parameters.scaleDownPolicyDescription}</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
              <p className="font-semibold text-slate-900">Simulation Insights</p>
              {result.insights.map((line) => (
                <div key={line} className="flex items-start gap-2 text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
