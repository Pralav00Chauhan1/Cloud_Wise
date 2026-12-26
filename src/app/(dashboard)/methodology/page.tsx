"use client";

import * as React from "react";
import { BookOpenCheck, CheckCircle2, CircleSlash, Scale } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CLOUD_CONFIG_VERSION,
  COST_OPTIONS_CONFIG,
  DECISION_RULES_DOC,
  SHARED_PARAMETERS,
} from "@/config/cloud-pricing";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function MethodologyPage() {
  const { activeAnalysis, activeInput } = useCloudWise();

  const weightsData = [
    { name: "Cost Efficiency", pct: Math.round(activeAnalysis.weightsUsed.costEfficiency * 100) },
    { name: "Scalability", pct: Math.round(activeAnalysis.weightsUsed.scalability * 100) },
    { name: "Operational Simplicity", pct: Math.round(activeAnalysis.weightsUsed.operationalSimplicity * 100) },
    { name: "Control & Residency", pct: Math.round(activeAnalysis.weightsUsed.controlAndResidency * 100) },
    { name: "Reliability", pct: Math.round(activeAnalysis.weightsUsed.reliability * 100) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module 7 · Transparency"
        title="How We Decide"
        description={`Full mathematical transparency into CloudWise's deterministic rule engine, scoring weights, and rate-card assumptions (config v${CLOUD_CONFIG_VERSION}).`}
        actions={<Badge variant="navy">Deterministic Engine · Zero Black Box</Badge>}
      />

      {/* Live Rule Trace for Active Workload */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpenCheck className="h-4 w-4 text-blue-600" />
            Live Rule Evaluation for &ldquo;{activeInput.name}&rdquo;
          </CardTitle>
          <CardDescription>
            Shows exactly which architectural and financial rules triggered for your currently active workload.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activeAnalysis.ruleTraces.map((trace) => (
            <div
              key={trace.ruleId}
              className={`rounded-xl border p-4 space-y-1.5 ${
                trace.triggered
                  ? "border-blue-200 bg-blue-50/50"
                  : "border-slate-200 bg-slate-50/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {trace.triggered ? (
                    <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0" />
                  ) : (
                    <CircleSlash className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-slate-900">
                    {trace.ruleId} · {trace.title}
                  </span>
                </div>
                <Badge variant={trace.triggered ? "primary" : "default"}>
                  {trace.triggered ? "Triggered" : "Inactive"}
                </Badge>
              </div>
              <p className="text-[11px] font-medium text-blue-800">{trace.impact}</p>
              <p className="text-xs text-slate-600 leading-relaxed">{trace.detail}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Weights Chart + Rule Reference */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-blue-600" />
              Multi-Criteria Scoring Weights
            </CardTitle>
            <CardDescription>
              Weighted total combines normalized 0–100 scores across five pillars. Customize weights in Settings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weightsData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" domain={[0, 45]} unit="%" tick={{ fontSize: 11, fill: "#64748b" }} />
                  <YAxis type="category" dataKey="name" width={128} tick={{ fontSize: 11, fill: "#334155" }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => `${val}% weight`} />
                  <Bar dataKey="pct" fill="#2563eb" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Decision Rule Catalog</CardTitle>
            <CardDescription>Every heuristic applied before computing confidence and rankings.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {DECISION_RULES_DOC.map((rule) => (
              <div key={rule.id} className="rounded-xl border border-slate-200 p-3.5 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900">
                    {rule.id}: {rule.title}
                  </p>
                  <Badge variant="default">{rule.category}</Badge>
                </div>
                <p className="mt-1 font-mono text-[11px] text-blue-700 bg-blue-50 inline-block px-2 py-0.5 rounded">
                  IF {rule.condition}
                </p>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{rule.effect}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Live Centralized Rate Card */}
      <Card>
        <CardHeader>
          <CardTitle>Centralized Rate-Card Parameters</CardTitle>
          <CardDescription>
            Read directly from <code>src/config/cloud-pricing.ts</code>. Formula basis: {SHARED_PARAMETERS.hoursPerMonth} hrs/mo,
            security baseline ${SHARED_PARAMETERS.securityBaselineMonthlyUsd}/mo, campus compliance add-on ${SHARED_PARAMETERS.campusComplianceAddonMonthlyUsd}/mo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3 font-semibold">Option</th>
                  <th className="py-2.5 px-3 font-semibold text-right">vCPU / hr</th>
                  <th className="py-2.5 px-3 font-semibold text-right">RAM GB / hr</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Storage / GB-mo</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Egress / GB</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Ops Base Hrs/mo</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">Commitment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.values(COST_OPTIONS_CONFIG).map((opt) => (
                  <tr key={opt.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{opt.label}</td>
                    <td className="py-2.5 px-3 text-right font-mono">${opt.vcpuHourlyUsd.toFixed(3)}</td>
                    <td className="py-2.5 px-3 text-right font-mono">${opt.memoryGbHourlyUsd.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right font-mono">${opt.storagePerGbMonthlyUsd.toFixed(3)}</td>
                    <td className="py-2.5 px-3 text-right font-mono">${opt.egressPerGbUsd.toFixed(3)}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{opt.opsHoursMonthlyBase}h</td>
                    <td className="py-2.5 pl-3 text-right text-slate-600">
                      {opt.commitmentMonths > 0 ? `${opt.commitmentMonths} months` : "None"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
