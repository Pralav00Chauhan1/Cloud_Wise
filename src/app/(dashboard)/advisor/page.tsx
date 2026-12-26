"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookmarkPlus,
  Building2,
  CheckCircle2,
  Cpu,
  HardDrive,
  Network,
  Sparkles,
  UtensilsCrossed,
  ShoppingBag,
  Briefcase,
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
import {
  APPLICATION_TYPES,
  HOUR_LABELS,
  REGIONS,
  WORKLOAD_TEMPLATES,
} from "@/config/cloud-pricing";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FieldLabel,
  SelectInput,
  TextArea,
  TextInput,
  ToggleSwitch,
} from "@/components/ui/form-controls";
import { ErrorBanner, InfoBanner } from "@/components/ui/state-views";
import type { WorkloadInput } from "@/types/cloudwise";

const templateIcons: Record<string, React.ElementType> = {
  "college-erp": Building2,
  "food-delivery": UtensilsCrossed,
  "e-commerce": ShoppingBag,
  "office-application": Briefcase,
};

const CURVE_PRESETS: Array<{ label: string; values: number[] }> = [
  {
    label: "Flat Steady",
    values: Array(24).fill(68),
  },
  {
    label: "Office 9-to-6",
    values: [4, 3, 2, 2, 3, 6, 12, 28, 72, 92, 96, 88, 56, 86, 94, 88, 74, 38, 16, 10, 8, 6, 5, 4],
  },
  {
    label: "Meal Peaks",
    values: [14, 8, 5, 4, 5, 8, 15, 28, 36, 40, 52, 88, 98, 84, 42, 32, 38, 62, 88, 100, 94, 72, 46, 25],
  },
  {
    label: "Evening Flash",
    values: [20, 12, 8, 6, 6, 10, 16, 24, 32, 38, 42, 46, 48, 46, 44, 52, 68, 84, 96, 100, 98, 88, 60, 34],
  },
];

export default function AdvisorPage() {
  const { activeInput, activeAnalysis, runAnalyze, isAnalyzing, formatMoney, dbStatus } =
    useCloudWise();

  const [form, setForm] = React.useState<WorkloadInput>(activeInput);
  const [selectedTemplateId, setSelectedTemplateId] = React.useState<string>("college-erp");
  const [error, setError] = React.useState<string | null>(null);
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [aiPrompt, setAiPrompt] = React.useState(
    "I want to host a college ERP for 800 students with 100 GB storage. The student records must remain on campus."
  );
  const [aiLoading, setAiLoading] = React.useState(false);
  const [aiNotice, setAiNotice] = React.useState<string | null>(null);

  const handleAiExtract = async () => {
    setAiLoading(true);
    setAiNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/ai-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "AI extraction failed.");
      const s = data.suggestedFields;
      const nextInput: WorkloadInput = {
        ...form,
        name: s.name,
        applicationType: s.applicationType,
        users: s.users,
        storageGb: s.storageGb,
        monthlyEgressGb: s.monthlyEgressGb,
        requiresOsControl: s.requiresOsControl,
        requiresCampusResidency: s.requiresCampusResidency,
        trafficCurve24h: s.trafficCurve24h,
      };
      setForm(nextInput);
      setAiNotice(`${data.provider}: ${data.message}`);
      await runAnalyze(nextInput);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "AI assistant unavailable — please fill in the workload fields manually below."
      );
    } finally {
      setAiLoading(false);
    }
  };

  const updateField = <K extends keyof WorkloadInput>(key: K, value: WorkloadInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaveMessage(null);
  };

  const applyTemplate = (templateId: string) => {
    const tpl = WORKLOAD_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setSelectedTemplateId(templateId);
    setForm({ ...tpl.input, trafficCurve24h: [...tpl.input.trafficCurve24h] });
    setError(null);
    setSaveMessage(null);
    void runAnalyze(tpl.input).catch(() => {});
  };

  const updateHour = (hourIndex: number, value: number) => {
    setForm((prev) => {
      const next = [...prev.trafficCurve24h];
      next[hourIndex] = Math.max(0, Math.min(100, value));
      return { ...prev, trafficCurve24h: next };
    });
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaveMessage(null);
    try {
      await runAnalyze(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze workload.");
    }
  };

  const handleSaveScenario = async () => {
    setSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      await runAnalyze(form);
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          input: form,
          tags: [form.applicationType, form.requiresCampusResidency ? "residency" : "public"],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? "Unable to save scenario.");
      }
      setSaveMessage(`Saved "${data.scenario.name}" to PostgreSQL successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save scenario.");
    } finally {
      setSaving(false);
    }
  };

  const trafficChartData = form.trafficCurve24h.map((load, idx) => ({
    hour: HOUR_LABELS[idx],
    load,
  }));

  const peakLoad = Math.max(1, ...form.trafficCurve24h);
  const avgLoad = Math.round(form.trafficCurve24h.reduce((a, b) => a + b, 0) / 24);
  const ratio = (peakLoad / Math.max(1, avgLoad)).toFixed(2);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module 2 · Advisor"
        title="Workload Advisor"
        description="Configure your application profile, 24-hour traffic curve, storage, egress, and governance rules. All recommendations are calculated by our backend decision engine."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveScenario}
              isLoading={saving}
            >
              <BookmarkPlus className="h-4 w-4" />
              Save Scenario
            </Button>
            <Link href="/cost-comparison">
              <Button variant="secondary">
                View Comparison
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        }
      />

      {/* AI Workload Assistant */}
      <Card className="border-indigo-200 bg-gradient-to-r from-indigo-50/60 via-white to-blue-50/50">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                AI Workload Assistant
              </CardTitle>
              <CardDescription>
                Describe your workload in plain English to auto-fill form values. All costs &amp; recommendations still run through CloudWise&apos;s deterministic engines.
              </CardDescription>
            </div>
            <Badge variant="primary">Hugging Face / Local Fallback</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <TextInput
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder='e.g. "I want to host a college ERP for 800 students with 100 GB storage. The student records must remain on campus."'
              aria-label="Plain English workload description"
              className="flex-1"
            />
            <Button type="button" onClick={handleAiExtract} isLoading={aiLoading}>
              <Sparkles className="h-4 w-4" />
              Fill Form
            </Button>
          </div>
          {aiNotice && <p className="text-xs text-indigo-900 font-medium">{aiNotice}</p>}
        </CardContent>
      </Card>

      {/* Predefined Workload Templates */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
            Predefined Workload Templates
          </h2>
          <span className="text-[11px] text-slate-400">
            Populates inputs &amp; runs live backend analysis
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {WORKLOAD_TEMPLATES.map((tpl) => {
            const Icon = templateIcons[tpl.id] ?? Building2;
            const active = selectedTemplateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl.id)}
                className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                  active
                    ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-500/30 shadow-sm"
                    : "border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`rounded-lg p-2 ${
                      active ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <Badge variant={active ? "primary" : "default"}>{tpl.badge}</Badge>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">{tpl.name}</p>
                <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">{tpl.tagline}</p>
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <ErrorBanner
          title={dbStatus !== "connected" && error.includes("PostgreSQL") ? "Database Not Configured" : "Validation / API Error"}
          message={error}
          action={
            <Link href="/settings">
              <Button size="sm" variant="outline">
                DB Settings
              </Button>
            </Link>
          }
        />
      )}

      {saveMessage && (
        <InfoBanner
          tone="success"
          title="Scenario Persisted"
          message={saveMessage}
          action={
            <Link href="/scenarios">
              <Button size="sm" variant="outline">
                Open Saved Scenarios
              </Button>
            </Link>
          }
        />
      )}

      {/* Main Form + Live Result Sidebar */}
      <form onSubmit={handleAnalyze} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-6">
          {/* Section 1: Identity & Application Profile */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-blue-600" />
                1. Scenario Profile &amp; Scale
              </CardTitle>
              <CardDescription>Basic workload identity, application type, and target user base.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="scenario-name" required>
                  Scenario Name
                </FieldLabel>
                <TextInput
                  id="scenario-name"
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  placeholder="e.g. ABES Campus ERP System"
                  required
                />
              </div>

              <div>
                <FieldLabel htmlFor="app-type" required>
                  Application Type
                </FieldLabel>
                <SelectInput
                  id="app-type"
                  value={form.applicationType}
                  onChange={(e) =>
                    updateField("applicationType", e.target.value as WorkloadInput["applicationType"])
                  }
                >
                  {APPLICATION_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </SelectInput>
              </div>

              <div>
                <FieldLabel htmlFor="users" required hint="Monthly active users">
                  Number of Users
                </FieldLabel>
                <TextInput
                  id="users"
                  type="number"
                  min={10}
                  max={5000000}
                  value={form.users}
                  onChange={(e) => updateField("users", Math.max(10, Number(e.target.value) || 0))}
                  required
                />
              </div>

              <div>
                <FieldLabel htmlFor="region">Target Cloud Region</FieldLabel>
                <SelectInput
                  id="region"
                  value={form.region}
                  onChange={(e) => updateField("region", e.target.value as WorkloadInput["region"])}
                >
                  {Object.values(REGIONS).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label} ({r.residencyLabel})
                    </option>
                  ))}
                </SelectInput>
              </div>

              <div>
                <FieldLabel htmlFor="budget" hint="USD baseline">
                  Target Monthly Budget (USD)
                </FieldLabel>
                <TextInput
                  id="budget"
                  type="number"
                  min={50}
                  step={50}
                  value={form.monthlyBudgetUsd}
                  onChange={(e) => updateField("monthlyBudgetUsd", Number(e.target.value) || 50)}
                />
              </div>

              <div className="sm:col-span-2">
                <FieldLabel htmlFor="description" hint="Optional">
                  Description / Notes
                </FieldLabel>
                <TextArea
                  id="description"
                  rows={2}
                  value={form.description ?? ""}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Describe workload peaks, compliance context, or migration goals..."
                />
              </div>
            </CardContent>
          </Card>

          {/* Section 2: 24-Hour Traffic Curve */}
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle>2. Traffic Curve for 24 Hours</CardTitle>
                  <CardDescription>
                    Adjust relative hourly demand (0–100%). Peak: {peakLoad}% · Avg: {avgLoad}% ·
                    Peak/Avg Ratio: <strong className="text-slate-800">{ratio}×</strong>
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CURVE_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => updateField("trafficCurve24h", [...p.values])}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="h-[220px] w-full rounded-xl bg-slate-50/70 border border-slate-200/80 p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trafficChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="trafficFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="hour" tick={{ fontSize: 10, fill: "#64748b" }} interval={2} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(val) => [`${val}% load`, "Traffic"]}
                      contentStyle={{ fontSize: "12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="load"
                      stroke="#2563eb"
                      strokeWidth={2.2}
                      fill="url(#trafficFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* 24 Vertical Range Sliders */}
              <div className="overflow-x-auto pb-1">
                <div className="grid grid-cols-12 sm:grid-cols-24 gap-1.5 min-w-[560px]">
                  {form.trafficCurve24h.map((val, hour) => (
                    <div key={hour} className="flex flex-col items-center gap-1">
                      <span className="text-[9px] font-mono text-slate-500">{val}</span>
                      <div className="h-24 w-full flex items-end justify-center bg-slate-100 rounded-md p-0.5 relative">
                        <div
                          className="w-full rounded-sm bg-blue-500/85 transition-all"
                          style={{ height: `${Math.max(4, val)}%` }}
                        />
                        <input
                          type="range"
                          aria-label={`Traffic load at ${HOUR_LABELS[hour]}`}
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) => updateHour(hour, Number(e.target.value))}
                          className="absolute inset-0 opacity-0 cursor-ns-resize w-full h-full"
                          style={{ writingMode: "vertical-lr", direction: "rtl" }}
                        />
                      </div>
                      <span className="text-[9px] text-slate-400">{String(hour).padStart(2, "0")}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                Tip: Drag vertically on any hour bar or click a curve preset above to reshape the 24-hour demand profile.
              </p>
            </CardContent>
          </Card>

          {/* Section 3: Storage, Network & Growth */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-blue-600" />
                3. Storage, Transfer &amp; SLA Parameters
              </CardTitle>
              <CardDescription>Data footprint, outbound egress bandwidth, and reliability requirements.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <FieldLabel htmlFor="storage-gb" required>
                  Storage (GB)
                </FieldLabel>
                <TextInput
                  id="storage-gb"
                  type="number"
                  min={1}
                  value={form.storageGb}
                  onChange={(e) => updateField("storageGb", Math.max(1, Number(e.target.value) || 0))}
                  required
                />
              </div>

              <div>
                <FieldLabel htmlFor="egress-gb" required>
                  Data Transfer Out (GB/mo)
                </FieldLabel>
                <TextInput
                  id="egress-gb"
                  type="number"
                  min={0}
                  value={form.monthlyEgressGb}
                  onChange={(e) => updateField("monthlyEgressGb", Math.max(0, Number(e.target.value) || 0))}
                  required
                />
              </div>

              <div>
                <FieldLabel htmlFor="growth-pct">Monthly Growth (%)</FieldLabel>
                <TextInput
                  id="growth-pct"
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={form.growthRatePctMonthly}
                  onChange={(e) => updateField("growthRatePctMonthly", Number(e.target.value) || 0)}
                />
              </div>

              <div>
                <FieldLabel htmlFor="sla">Availability Target</FieldLabel>
                <SelectInput
                  id="sla"
                  value={form.availabilityTargetPct}
                  onChange={(e) => updateField("availabilityTargetPct", Number(e.target.value))}
                >
                  <option value={99.5}>99.5% (Standard)</option>
                  <option value={99.9}>99.9% (Production)</option>
                  <option value={99.95}>99.95% (Multi-AZ)</option>
                  <option value={99.99}>99.99% (Mission Critical)</option>
                </SelectInput>
              </div>
            </CardContent>
          </Card>

          {/* Section 4: Governance & Control Requirements */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Network className="h-4 w-4 text-blue-600" />
                4. Control &amp; Residency Requirements
              </CardTitle>
              <CardDescription>Hard architectural constraints enforced directly by the recommendation rules.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ToggleSwitch
                id="os-control"
                checked={form.requiresOsControl}
                onChange={(val) => updateField("requiresOsControl", val)}
                label="OS-Level Control Required"
                description="Enable if you need root SSH, custom kernel modules, or system-level packages. Disqualifies SaaS."
              />
              <ToggleSwitch
                id="campus-residency"
                checked={form.requiresCampusResidency}
                onChange={(val) => updateField("requiresCampusResidency", val)}
                label="Campus Data Residency Required"
                description="Enable if institutional policy mandates local campus/on-premise data storage."
              />
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => applyTemplate(selectedTemplateId)}>
              Reset to Template
            </Button>
            <Button type="submit" size="lg" isLoading={isAnalyzing}>
              <Sparkles className="h-4 w-4" />
              Run CloudWise Analysis
            </Button>
          </div>
        </div>

        {/* Sticky Live Recommendation Preview */}
        <div className="space-y-4">
          <div className="xl:sticky xl:top-24 space-y-4">
            <Card className="border-blue-200 bg-gradient-to-b from-white to-blue-50/40">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="primary">
                    <Sparkles className="h-3 w-3" />
                    Current Recommendation
                  </Badge>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {activeAnalysis.confidenceScore}% match
                  </span>
                </div>
                <CardTitle className="text-xl pt-1">{activeAnalysis.recommended.label}</CardTitle>
                <CardDescription>
                  Deployment:{" "}
                  <strong className="text-slate-800">
                    {activeAnalysis.deploymentAdvice.recommended}
                  </strong>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">Est. Monthly</p>
                    <p className="text-lg font-semibold text-slate-900 mt-0.5">
                      {formatMoney(activeAnalysis.recommended.breakdown.totalMonthly)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 p-3">
                    <p className="text-[11px] text-emerald-700">Savings / yr</p>
                    <p className="text-lg font-semibold text-emerald-800 mt-0.5">
                      {formatMoney(activeAnalysis.estimatedAnnualSavings)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Key Rationale
                  </p>
                  {activeAnalysis.rationale.slice(0, 3).map((line) => (
                    <div key={line} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Weighted Scores (5 Options)
                  </p>
                  {[...activeAnalysis.options]
                    .sort((a, b) => b.scores.weightedTotal - a.scores.weightedTotal)
                    .map((opt) => (
                      <div key={opt.id} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className={opt.id === activeAnalysis.recommended.id ? "font-semibold text-slate-900" : "text-slate-600"}>
                            {opt.shortLabel}
                            {!opt.eligible && " (Disqualified)"}
                          </span>
                          <span className="font-mono font-medium text-slate-700">
                            {opt.scores.weightedTotal}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${opt.scores.weightedTotal}%`,
                              backgroundColor: opt.eligible ? opt.color : "#cbd5e1",
                            }}
                          />
                        </div>
                      </div>
                    ))}
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <Link href="/recommendations">
                    <Button className="w-full" size="sm">
                      Open Recommendation Explanation
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  <Link href="/cost-comparison">
                    <Button className="w-full" variant="outline" size="sm">
                      Inspect Full Cost Comparison
                    </Button>
                  </Link>
                  <Link href="/simulator">
                    <Button className="w-full" variant="outline" size="sm">
                      Simulate Traffic Spikes
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
