"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  CircleSlash,
  Cloud,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { evaluateCloudRecommendation } from "@/lib/recommendation/recommendation-engine";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ToggleSwitch } from "@/components/ui/form-controls";
import { ErrorBanner } from "@/components/ui/state-views";
import type { CloudRecommendationResult } from "@/types/recommendation";

export default function RecommendationsPage() {
  const { activeInput } = useCloudWise();
  const [sharedOrganizations, setSharedOrganizations] = React.useState(false);
  const [customApplicationCode, setCustomApplicationCode] = React.useState(
    activeInput.applicationType === "food-delivery" ||
      activeInput.applicationType === "e-commerce" ||
      activeInput.applicationType === "custom-web-api"
  );

  const [result, setResult] = React.useState<CloudRecommendationResult>(() =>
    evaluateCloudRecommendation({
      users: activeInput.users,
      applicationType: activeInput.applicationType,
      trafficCurve24h: activeInput.trafficCurve24h,
      storageGb: activeInput.storageGb,
      monthlyEgressGb: activeInput.monthlyEgressGb,
      requiresOsControl: activeInput.requiresOsControl,
      requiresCampusResidency: activeInput.requiresCampusResidency,
      sharedOrganizations: false,
      customApplicationCode:
        activeInput.applicationType === "food-delivery" ||
        activeInput.applicationType === "e-commerce" ||
        activeInput.applicationType === "custom-web-api",
    })
  );
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        users: activeInput.users,
        applicationType: activeInput.applicationType,
        trafficCurve24h: activeInput.trafficCurve24h,
        storageGb: activeInput.storageGb,
        monthlyEgressGb: activeInput.monthlyEgressGb,
        requiresOsControl: activeInput.requiresOsControl,
        requiresCampusResidency: activeInput.requiresCampusResidency,
        sharedOrganizations,
        customApplicationCode,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error ?? "Recommendation request failed.");
        return data as CloudRecommendationResult;
      })
      .then((data) => {
        if (active) {
          setResult(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Recommendation failed.");
      });

    return () => {
      active = false;
    };
  }, [activeInput, sharedOrganizations, customApplicationCode]);

  const serviceChartData = result.allServiceEvaluations.map((s) => ({
    name: s.model,
    score: s.score,
  }));

  const deploymentChartData = result.allDeploymentEvaluations.map((d) => ({
    name: d.model.replace(" Cloud", ""),
    score: d.score,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Intelligent Decision Engine"
        title="Cloud Recommendation Engine"
        description={`Rule-based evaluation of IaaS, PaaS, SaaS and Public, Private, Hybrid, Community Cloud for "${activeInput.name}". Powered by POST /api/recommend.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/advisor">
              <Button variant="outline" size="sm">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Edit Workload Inputs
              </Button>
            </Link>
            <Link href="/cost-comparison">
              <Button size="sm">
                View 5-Option Cost
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        }
      />

      {error && <ErrorBanner message={error} />}

      {/* Hero Recommendation Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="border-blue-600/30 bg-gradient-to-br from-[#0b1528] to-[#173263] text-white">
          <CardContent className="pt-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                Recommended Service Model
              </span>
              <Layers className="h-4 w-4 text-blue-300" />
            </div>
            <p className="text-3xl font-bold tracking-tight">{result.recommendedServiceModel}</p>
            <p className="text-xs text-slate-300">{result.recommendedServiceFullName}</p>
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-gradient-to-br from-blue-50/80 to-white">
          <CardContent className="pt-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                Recommended Deployment Model
              </span>
              <Cloud className="h-4 w-4 text-blue-600" />
            </div>
            <p className="text-3xl font-bold tracking-tight text-slate-900">
              {result.recommendedDeploymentModel}
            </p>
            <p className="text-xs text-slate-600">
              Campus Residency: {activeInput.requiresCampusResidency ? "Required" : "Not Restricted"} · OS Control:{" "}
              {activeInput.requiresOsControl ? "Required" : "Not Needed"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Confidence &amp; Rule Match
              </span>
              <Award className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-bold tracking-tight text-slate-900">
                {result.confidenceScore}%
              </p>
              <Badge variant="success">{result.confidenceLevel} Confidence</Badge>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{result.ruleMatchSummary}</p>
          </CardContent>
        </Card>
      </div>

      {/* Viva-Ready Plain-Language Explanation + Context Switches */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2 border-blue-200 bg-blue-50/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-950">
              <BookOpen className="h-4 w-4 text-blue-600" />
              Simple Viva Explanation (Plain Language)
            </CardTitle>
            <CardDescription>
              Clear summary of why CloudWise chose {result.recommendedServiceModel} +{" "}
              {result.recommendedDeploymentModel} for your exact inputs.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="rounded-xl bg-white border border-blue-200/80 p-4 text-sm text-slate-800 leading-relaxed">
              {result.vivaSummary}
            </p>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Key Reasons From Your Inputs
              </p>
              <ul className="space-y-2">
                {result.reasons.map((reason) => (
                  <li key={reason} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600" />
              Additional Architecture Context
            </CardTitle>
            <CardDescription>
              Test how multi-organization sharing or custom code changes the recommendation in real time.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ToggleSwitch
              id="shared-orgs"
              checked={sharedOrganizations}
              onChange={setSharedOrganizations}
              label="Shared Across Multiple Organizations"
              description="Enable if multiple colleges or partner institutions share this system (triggers Community Cloud)."
            />
            <ToggleSwitch
              id="custom-code"
              checked={customApplicationCode}
              onChange={setCustomApplicationCode}
              label="Building Custom Software Code"
              description="Enable when deploying your own backend/API rather than using ready-made SaaS."
            />
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-800">Traffic Summary</p>
              <p>
                Peak: <strong>{result.metrics.peakLoadPct}%</strong> · Avg:{" "}
                <strong>{result.metrics.avgLoadPct}%</strong> · Peak/Avg:{" "}
                <strong>{result.metrics.peakToAvgRatio}×</strong>
              </p>
              <p>
                Users: <strong>{activeInput.users.toLocaleString()}</strong> · Storage:{" "}
                <strong>{activeInput.storageGb} GB</strong> · Egress:{" "}
                <strong>{activeInput.monthlyEgressGb} GB/mo</strong>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Benefits & Limitations */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-800">
              <ThumbsUp className="h-4 w-4 text-emerald-600" />
              Benefits of This Choice
            </CardTitle>
            <CardDescription>
              Strengths of {result.recommendedServiceModel} on {result.recommendedDeploymentModel}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {result.benefits.map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900">
              <ThumbsDown className="h-4 w-4 text-amber-600" />
              Limitations &amp; Trade-Offs
            </CardTitle>
            <CardDescription>
              Important constraints to keep in mind before implementation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {result.limitations.map((l) => (
                <li key={l} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{l}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Score Charts & Alternative Options */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Service Model Scores (IaaS vs PaaS vs SaaS)</CardTitle>
            <CardDescription>Deterministic 0–100 fit score from your inputs.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={serviceChartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} />
                  <YAxis type="category" dataKey="name" width={60} tick={{ fontSize: 12, fill: "#0f172a" }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="score" fill="#2563eb" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Alternative Service Models
              </p>
              {result.alternativeServiceModels.map((alt) => (
                <div key={alt.model} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {alt.model} — {alt.fullName}
                    </span>
                    <Badge variant={alt.eligible ? "default" : "warning"}>
                      {alt.eligible ? `Score ${alt.score}` : `Restricted (${alt.score})`}
                    </Badge>
                  </div>
                  <p className="text-slate-600">{alt.shortReason}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Deployment Model Scores (Public, Private, Hybrid, Community)</CardTitle>
            <CardDescription>Evaluated against residency, burst demand, and org sharing.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deploymentChartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} />
                  <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 12, fill: "#0f172a" }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="score" fill="#0ea5e9" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Alternative Deployment Models
              </p>
              {result.alternativeDeploymentModels.map((alt) => (
                <div key={alt.model} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{alt.model}</span>
                    <Badge variant={alt.eligible ? "default" : "warning"}>
                      {alt.eligible ? `Score ${alt.score}` : `Restricted (${alt.score})`}
                    </Badge>
                  </div>
                  <p className="text-slate-600">{alt.shortReason}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Rule-by-Rule Trace */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            Step-by-Step Decision Rule Trace
          </CardTitle>
          <CardDescription>
            Every rule checked by the engine, the exact input value used, and its plain-English effect.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {result.ruleTraces.map((rule) => (
            <div
              key={rule.ruleId}
              className={`rounded-xl border p-4 space-y-1.5 ${
                rule.matched ? "border-blue-200 bg-blue-50/40" : "border-slate-200 bg-slate-50/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {rule.matched ? (
                    <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0" />
                  ) : (
                    <CircleSlash className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-slate-900">
                    {rule.ruleId} · {rule.title}
                  </span>
                </div>
                <Badge variant={rule.matched ? "primary" : "default"}>{rule.target}</Badge>
              </div>
              <p className="font-mono text-[11px] text-slate-500">{rule.inputChecked}</p>
              <p className="text-[11px] font-semibold text-blue-800">{rule.effectSummary}</p>
              <p className="text-xs text-slate-600 leading-relaxed">{rule.simpleExplanation}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
