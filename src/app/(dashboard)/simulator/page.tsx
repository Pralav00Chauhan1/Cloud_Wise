"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Gauge,
  Play,
  TrendingDown,
  Zap,
} from "lucide-react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { runElasticitySimulation } from "@/lib/simulation/elasticity-engine";
import { HOUR_LABELS } from "@/config/cloud-pricing";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RangeField } from "@/components/ui/form-controls";
import { ErrorBanner } from "@/components/ui/state-views";
import type { ElasticitySimulationResult } from "@/types/cloudwise";

export default function SimulatorPage() {
  const { activeInput, formatMoney } = useCloudWise();

  const [peakMultiplier, setPeakMultiplier] = React.useState(2.5);
  const [spikeStartHour, setSpikeStartHour] = React.useState(18);
  const [spikeDurationHours, setSpikeDurationHours] = React.useState(3);
  const [baselineBufferPct, setBaselineBufferPct] = React.useState(20);
  const [autoScaleResponseMin, setAutoScaleResponseMin] = React.useState(3);

  const [simResult, setSimResult] = React.useState<ElasticitySimulationResult>(() =>
    runElasticitySimulation({
      scenarioName: activeInput.name,
      workloadInput: activeInput,
      peakMultiplier: 2.5,
      autoScaleResponseMin: 3,
      spikeStartHour: 18,
      spikeDurationHours: 3,
      baselineBufferPct: 20,
    })
  );
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const runServerSimulation = React.useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioName: activeInput.name,
          workloadInput: activeInput,
          peakMultiplier,
          autoScaleResponseMin,
          spikeStartHour,
          spikeDurationHours,
          baselineBufferPct,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Simulation request failed.");
      setSimResult(data as ElasticitySimulationResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed.");
    } finally {
      setRunning(false);
    }
  }, [
    activeInput,
    peakMultiplier,
    autoScaleResponseMin,
    spikeStartHour,
    spikeDurationHours,
    baselineBufferPct,
  ]);

  // Keep simulation responsive when activeInput or parameters change
  React.useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioName: activeInput.name,
          workloadInput: activeInput,
          peakMultiplier,
          autoScaleResponseMin,
          spikeStartHour,
          spikeDurationHours,
          baselineBufferPct,
        }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error ?? "Simulation request failed.");
          return data as ElasticitySimulationResult;
        })
        .then((data) => {
          if (active) {
            setSimResult(data);
            setError(null);
          }
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Simulation failed.");
        });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    activeInput,
    peakMultiplier,
    autoScaleResponseMin,
    spikeStartHour,
    spikeDurationHours,
    baselineBufferPct,
  ]);

  const s = simResult.summary;
  const costBarData = [
    { name: "Fixed Peak", cost: s.fixedProvisionCost24h, fill: "#94a3b8" },
    { name: "On-Premise", cost: s.onPremiseCost24h, fill: "#64748b" },
    { name: "Reserved + Burst", cost: s.reservedIaasCost24h, fill: "#2563eb" },
    { name: "On-Demand ASG", cost: s.onDemandIaasCost24h, fill: "#1e3a8a" },
    { name: "Elastic PaaS", cost: s.elasticPaasCost24h, fill: "#0ea5e9" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module 4 · Analytics"
        title="Elasticity Simulator"
        description={`Stress-test 24-hour surge windows, idle compute waste, and autoscaling lag for "${activeInput.name}". Powered by POST /api/simulate.`}
        actions={
          <Button onClick={runServerSimulation} isLoading={running}>
            <Play className="h-4 w-4" />
            Re-run Simulation
          </Button>
        }
      />

      {error && <ErrorBanner message={error} />}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Simulated Peak Load</p>
              <p className="mt-1.5 text-2xl font-semibold text-slate-900">{s.peakRps} RPS</p>
              <p className="mt-1 text-[11px] text-slate-500">Avg {s.avgRps} RPS across 24h</p>
            </div>
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <Zap className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Avg Utilization Gain</p>
              <p className="mt-1.5 text-2xl font-semibold text-slate-900">
                {s.avgElasticUtilizationPct}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                vs {s.avgFixedUtilizationPct}% fixed provisioning
              </p>
            </div>
            <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600">
              <Gauge className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Under-Provisioned Hours</p>
              <p
                className={`mt-1.5 text-2xl font-semibold ${
                  s.underProvisionedHours > 0 ? "text-amber-700" : "text-emerald-700"
                }`}
              >
                {s.underProvisionedHours} hr
              </p>
              <p className="mt-1 text-[11px] text-slate-500">On static capacity baseline</p>
            </div>
            <div
              className={`rounded-xl p-2.5 ${
                s.underProvisionedHours > 0
                  ? "bg-amber-50 text-amber-600"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Elastic Savings (Est.)</p>
              <p className="mt-1.5 text-2xl font-semibold text-emerald-700">
                {formatMoney(s.monthlySavingsWithElasticity)}
                <span className="text-xs font-normal text-slate-500">/mo</span>
              </p>
              <p className="mt-1 text-[11px] text-emerald-600 font-medium truncate">
                Best: {s.bestScalingOption}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <TrendingDown className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Controls + Main Demand vs Capacity Chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-600" />
              Surge Parameters
            </CardTitle>
            <CardDescription>Tune flash spikes and autoscaling reaction time.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <RangeField
              id="peak-multiplier"
              label="Peak Surge Multiplier"
              value={peakMultiplier}
              min={1}
              max={6}
              step={0.5}
              unit="×"
              onChange={setPeakMultiplier}
              hint="Multiplies hourly demand during the surge window."
            />
            <RangeField
              id="spike-start"
              label="Surge Start Hour"
              value={spikeStartHour}
              min={0}
              max={23}
              unit=":00"
              onChange={setSpikeStartHour}
              hint={`Starts at ${HOUR_LABELS[spikeStartHour]}`}
            />
            <RangeField
              id="spike-duration"
              label="Surge Duration"
              value={spikeDurationHours}
              min={1}
              max={8}
              unit=" hr"
              onChange={setSpikeDurationHours}
            />
            <RangeField
              id="baseline-buffer"
              label="Fixed Capacity Headroom"
              value={baselineBufferPct}
              min={0}
              max={60}
              step={5}
              unit="%"
              onChange={setBaselineBufferPct}
            />
            <RangeField
              id="autoscale-lag"
              label="Auto-Scale Response Lag"
              value={autoScaleResponseMin}
              min={1}
              max={15}
              unit=" min"
              onChange={setAutoScaleResponseMin}
            />

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Daily Idle Compute Waste
              </p>
              <p className="text-lg font-semibold text-slate-900">
                {formatMoney(s.dailyWasteCostUsd)} / day
              </p>
              <p className="text-[11px] text-slate-500">
                Recovered by replacing static peak capacity with elastic scaling.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>24-Hour Traffic Demand vs Provisioned Capacity</CardTitle>
                <CardDescription>
                  Compare real-time RPS demand against fixed peak provisioning and elastic autoscaling.
                </CardDescription>
              </div>
              <Badge variant="primary">Winner: {s.bestScalingOption}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={simResult.timeline} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="demandGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} unit=" rps" />
                  <Tooltip
                    contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Area
                    type="monotone"
                    dataKey="demandRps"
                    name="Demand (RPS)"
                    stroke="#2563eb"
                    fill="url(#demandGrad)"
                    strokeWidth={2.5}
                  />
                  <Line
                    type="stepAfter"
                    dataKey="elasticCapacityRps"
                    name="Elastic Capacity"
                    stroke="#0ea5e9"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="fixedCapacityRps"
                    name="Fixed Capacity"
                    stroke="#ef4444"
                    strokeDasharray="5 5"
                    strokeWidth={2}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Hourly Cost Curve + 24h Totals */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Hourly Compute Cost Trajectory (24 Hours)</CardTitle>
            <CardDescription>Tracks how each pricing/scaling model responds hour-by-hour to surges.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={simResult.timeline} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748b" }} interval={2} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => formatMoney(v, { maximumFractionDigits: 2 })}
                  />
                  <Tooltip
                    formatter={(val) => formatMoney(Number(val ?? 0), { maximumFractionDigits: 2 })}
                    contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Line type="monotone" dataKey="onDemandIaasCost" name="On-Demand IaaS" stroke="#1e3a8a" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="reservedIaasCost" name="Reserved IaaS" stroke="#2563eb" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="paasCost" name="Elastic PaaS" stroke="#0ea5e9" strokeWidth={2.4} dot={false} />
                  <Line type="monotone" dataKey="onPremiseCost" name="On-Premise" stroke="#64748b" strokeWidth={1.8} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>24-Hour Total Cost Summary</CardTitle>
            <CardDescription>Daily spend across fixed vs elastic scaling models.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={costBarData} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} width={104} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => formatMoney(Number(val ?? 0), { maximumFractionDigits: 2 })}
                    contentStyle={{ fontSize: "12px", borderRadius: "8px" }}
                  />
                  <Bar dataKey="cost" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              {simResult.insights.map((line) => (
                <div key={line} className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
