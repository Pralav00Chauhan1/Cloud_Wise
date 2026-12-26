"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Printer,
} from "lucide-react";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { REGIONS } from "@/config/cloud-pricing";
import { calculateAbesCloudCosts } from "@/lib/calculations/abes-cost-engine";
import {
  calculateOnPremiseBreakEven,
  optimizeMixedIaasPricing,
} from "@/lib/calculations/advanced-finance";
import { evaluateCloudRecommendation } from "@/lib/recommendation/recommendation-engine";
import { simulateAbesElasticity } from "@/lib/simulation/abes-elasticity-engine";
import { generateCloudWisePdfReport } from "@/lib/reports/pdf-exporter";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfoBanner } from "@/components/ui/state-views";

interface ReportLogItem {
  id: string;
  title: string;
  format: string;
  createdAt: string;
}

export default function ReportsPage() {
  const { activeInput, activeAnalysis, organizationName, currency, formatMoney, dbStatus } =
    useCloudWise();
  const [notice, setNotice] = React.useState<string | null>(null);
  const [history, setHistory] = React.useState<ReportLogItem[]>([]);

  const loadHistory = React.useCallback(async () => {
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { reports?: ReportLogItem[] };
      setHistory(data.reports ?? []);
    } catch {
      // Ignore quietly when offline
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/reports", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { reports?: ReportLogItem[] } | null) => {
        if (active && data?.reports) setHistory(data.reports);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const logExport = async (format: "PDF_PRINT" | "JSON" | "CSV") => {
    if (dbStatus !== "connected") return;
    try {
      await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${activeInput.name} Advisory Report`,
          format,
          summaryJson: {
            recommendedModel: activeAnalysis.recommended.shortLabel,
            monthlyCostUsd: activeAnalysis.recommended.breakdown.totalMonthly,
            confidenceScore: activeAnalysis.confidenceScore,
          },
        }),
      });
      await loadHistory();
    } catch {
      // Non-blocking audit log
    }
  };

  const handlePrintPdf = async () => {
    const peakRps = Math.max(20, Math.round(activeAnalysis.inputSummary.estimatedPeakRps * 2));
    const costInput = {
      users: activeInput.users,
      peakTrafficRps: peakRps,
      trafficCurve24h: activeInput.trafficCurve24h,
      storageGb: activeInput.storageGb,
      monthlyTransferOutGb: activeInput.monthlyEgressGb,
    };
    const recommendation = evaluateCloudRecommendation({
      users: activeInput.users,
      applicationType: activeInput.applicationType,
      trafficCurve24h: activeInput.trafficCurve24h,
      storageGb: activeInput.storageGb,
      monthlyEgressGb: activeInput.monthlyEgressGb,
      requiresOsControl: activeInput.requiresOsControl,
      requiresCampusResidency: activeInput.requiresCampusResidency,
    });
    const costAnalysis = calculateAbesCloudCosts(costInput);
    const mixedOptimization = optimizeMixedIaasPricing(costInput);
    const curveMax = Math.max(1, ...activeInput.trafficCurve24h);
    const elasticity = simulateAbesElasticity({
      instanceType: recommendation.recommendedServiceModel === "IaaS" ? "medium-vm" : "paas",
      hourlyTrafficRps: activeInput.trafficCurve24h.map(
        (p) => Math.round(((peakRps * p) / curveMax) * 100) / 100
      ),
      scaleDownPolicy: "immediate",
    });
    const cloudBenchmark =
      costAnalysis.options.find((o) => o.feasible && o.id !== "on-premise") ??
      costAnalysis.cheapestFeasible ??
      costAnalysis.options[0];
    const breakEven = calculateOnPremiseBreakEven({
      cloudMonthlyExpenditureInr: cloudBenchmark.components.totalMonthlyInr,
      cloudOptionLabel: cloudBenchmark.shortLabel,
      storageGb: activeInput.storageGb,
      monthlyTransferOutGb: activeInput.monthlyEgressGb,
      onPremiseFeasible: Boolean(
        costAnalysis.options.find((o) => o.id === "on-premise")?.feasible
      ),
    });

    generateCloudWisePdfReport({
      organizationName,
      workload: activeInput,
      recommendation,
      costAnalysis,
      elasticity,
      breakEven,
      mixedOptimization,
    });

    await logExport("PDF_PRINT");
    setNotice("Downloaded CloudWise executive PDF report.");
  };

  const handleDownloadJson = async () => {
    const payload = {
      organization: organizationName,
      exportedAt: new Date().toISOString(),
      currency,
      workload: activeInput,
      analysis: activeAnalysis,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cloudwise-report-${activeInput.name.toLowerCase().replace(/\s+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    await logExport("JSON");
    setNotice("Downloaded structured JSON advisory report.");
  };

  const handleDownloadCsv = async () => {
    const headers = [
      "Option",
      "Service Model",
      "Deployment",
      "Monthly Total (USD)",
      "Annual Total (USD)",
      "Compute",
      "Hardware CapEx",
      "SaaS Licensing",
      "Storage",
      "Network Egress",
      "DB & Platform",
      "Security & Compliance",
      "Ops Labor",
      "Weighted Score",
    ];
    const rows = activeAnalysis.options.map((o) => [
      o.label,
      o.serviceModel,
      o.deploymentModel,
      o.breakdown.totalMonthly,
      o.breakdown.totalAnnual,
      o.breakdown.compute,
      o.breakdown.hardwareAmortizedMonthly,
      o.breakdown.saasLicensing,
      o.breakdown.storage,
      o.breakdown.networkEgress,
      o.breakdown.databaseAndPlatform,
      o.breakdown.securityAndCompliance,
      o.breakdown.operationsAndLabor,
      o.scores.weightedTotal,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cloudwise-cost-matrix-${activeInput.name.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    await logExport("CSV");
    setNotice("Downloaded spreadsheet-ready CSV cost matrix.");
  };

  const rec = activeAnalysis.recommended;

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          eyebrow="Module 8 · Executive Reporting"
          title="Reports"
          description="Generate stakeholder-ready PDF, CSV, and JSON advisory reports for your active workload recommendation."
          actions={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={handleDownloadCsv}>
                <FileSpreadsheet className="h-4 w-4" />
                Export CSV
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownloadJson}>
                <FileJson className="h-4 w-4" />
                Export JSON
              </Button>
              <Button size="sm" onClick={handlePrintPdf}>
                <Printer className="h-4 w-4" />
                Export PDF
              </Button>
            </div>
          }
        />
        {notice && <InfoBanner tone="success" title="Export Ready" message={notice} className="mb-4" />}
      </div>

      {/* Printable Executive Report Sheet */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 sm:p-10 space-y-8">
        {/* Report Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-600">
              {organizationName} · CloudWise Advisory Report
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
              {activeInput.name}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Generated {activeAnalysis.generatedAt.slice(0, 10)} · Config v
              {activeAnalysis.configVersion} · Display Currency: {currency}
            </p>
          </div>
          <Badge variant="navy" className="self-start">
            Executive Brief
          </Badge>
        </div>

        {/* Executive Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-4">
            <p className="text-[11px] font-medium text-blue-700">Recommended Option</p>
            <p className="text-lg font-bold text-slate-900 mt-1">{rec.shortLabel}</p>
            <p className="text-[11px] text-slate-600">{activeAnalysis.deploymentAdvice.recommended}</p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-[11px] font-medium text-slate-500">Est. Monthly Cost</p>
            <p className="text-lg font-bold text-slate-900 mt-1">
              {formatMoney(rec.breakdown.totalMonthly)}
            </p>
            <p className="text-[11px] text-slate-600">
              {formatMoney(rec.breakdown.totalAnnual)} / year
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
            <p className="text-[11px] font-medium text-emerald-700">Annual Savings</p>
            <p className="text-lg font-bold text-emerald-800 mt-1">
              {formatMoney(activeAnalysis.estimatedAnnualSavings)}
            </p>
            <p className="text-[11px] text-emerald-700">
              {activeAnalysis.savingsPctVsHighest}% vs {activeAnalysis.highestCost.shortLabel}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-[11px] font-medium text-slate-500">Confidence Score</p>
            <p className="text-lg font-bold text-slate-900 mt-1">
              {activeAnalysis.confidenceScore}%
            </p>
            <p className="text-[11px] text-slate-600">{REGIONS[activeInput.region].label}</p>
          </div>
        </div>

        {/* Workload Inputs */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
            1. Workload Profile
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 p-3">
              <span className="text-slate-500">Application Type</span>
              <p className="font-semibold text-slate-900 capitalize mt-0.5">
                {activeInput.applicationType.replace("-", " ")}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <span className="text-slate-500">Users / Peak RPS</span>
              <p className="font-semibold text-slate-900 mt-0.5">
                {activeInput.users.toLocaleString()} / {activeAnalysis.inputSummary.estimatedPeakRps} RPS
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <span className="text-slate-500">Storage / Egress</span>
              <p className="font-semibold text-slate-900 mt-0.5">
                {activeInput.storageGb} GB / {activeInput.monthlyEgressGb} GB
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <span className="text-slate-500">Governance</span>
              <p className="font-semibold text-slate-900 mt-0.5">
                OS: {activeInput.requiresOsControl ? "Yes" : "No"} · Campus:{" "}
                {activeInput.requiresCampusResidency ? "Yes" : "No"}
              </p>
            </div>
          </div>
        </section>

        {/* Cost Comparison Table */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
            2. Five-Option Financial Summary
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 rounded-lg">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Cloud Option</th>
                  <th className="py-2.5 px-3 font-semibold">Deployment</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Monthly Cost</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Annual Cost</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Fit Score</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeAnalysis.options.map((o) => (
                  <tr key={o.id} className={o.id === rec.id ? "bg-blue-50/50" : ""}>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{o.label}</td>
                    <td className="py-2.5 px-3 text-slate-600">{o.deploymentModel}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{formatMoney(o.breakdown.totalMonthly)}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{formatMoney(o.breakdown.totalAnnual)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold">{o.scores.weightedTotal}/100</td>
                    <td className="py-2.5 px-3 text-right">
                      {o.id === rec.id
                        ? "Recommended"
                        : !o.eligible
                        ? "Disqualified"
                        : "Eligible"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Key Findings */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">
            3. Advisory Rationale &amp; Reference Stack
          </h3>
          <ul className="space-y-2">
            {activeAnalysis.rationale.map((line) => (
              <li key={line} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 mt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Recommended Architecture Stack
            </p>
            <p className="text-sm font-semibold text-slate-900 mt-1">{rec.recommendedStack}</p>
          </div>
        </section>
      </div>

      {/* Export History (hidden on print) */}
      <Card className="print:hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-4 w-4 text-blue-600" />
            Export History
          </CardTitle>
          <CardDescription>
            {dbStatus === "connected"
              ? "Recent reports logged in PostgreSQL ReportExport table."
              : "Connect PostgreSQL in Settings to record report export history."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500">No persisted report exports recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {history.map((h) => (
                <div key={h.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{h.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(h.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <Badge variant="default">{h.format}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
