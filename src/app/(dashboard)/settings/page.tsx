"use client";

import * as React from "react";
import { CheckCircle2, Database, RefreshCw, Save, SlidersHorizontal } from "lucide-react";
import { DEFAULT_DECISION_WEIGHTS, REGIONS } from "@/config/cloud-pricing";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldLabel, RangeField, SelectInput, TextInput } from "@/components/ui/form-controls";
import { ErrorBanner, InfoBanner } from "@/components/ui/state-views";
import type { CurrencyCode, DecisionWeights, RegionId } from "@/types/cloudwise";

export default function SettingsPage() {
  const {
    currency,
    exchangeRateToInr,
    organizationName,
    defaultRegion,
    customWeights,
    dbStatus,
    setCurrency,
    refreshHealth,
    refreshSettings,
    runAnalyze,
    activeInput,
  } = useCloudWise();

  const [org, setOrg] = React.useState(organizationName);
  const [curr, setCurr] = React.useState<CurrencyCode>(currency);
  const [fx, setFx] = React.useState(exchangeRateToInr);
  const [region, setRegion] = React.useState<RegionId>(defaultRegion);
  const [weights, setWeights] = React.useState<DecisionWeights>(
    customWeights ?? DEFAULT_DECISION_WEIGHTS
  );

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const weightSum =
    weights.costEfficiency +
    weights.scalability +
    weights.operationalSimplicity +
    weights.controlAndResidency +
    weights.reliability;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    // Apply currency & recalculate active workload immediately in session
    setCurrency(curr);
    try {
      await runAnalyze(activeInput, weights);

      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName: org,
          currency: curr,
          exchangeRateToInr: fx,
          defaultRegion: region,
          customWeightsJson: weights,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 503) {
          setSuccess(
            "Applied currency and decision weights for this active session. Connect PostgreSQL below to persist settings permanently."
          );
          return;
        }
        throw new Error(data?.error ?? "Failed to save settings.");
      }
      await refreshSettings();
      setSuccess("Settings saved to PostgreSQL and applied across CloudWise.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module 9 · System"
        title="Settings"
        description="Configure currency, organization identity, custom decision weights, and verify Neon / Supabase PostgreSQL connectivity."
      />

      {error && <ErrorBanner message={error} />}
      {success && <InfoBanner tone="success" title="Saved" message={success} />}

      {/* Database Diagnostic Card */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-600" />
              PostgreSQL Database Status
            </CardTitle>
            <CardDescription>
              Real-time check via <code>GET /api/health</code>. Free-tier Neon or Supabase recommended (no credit card required).
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={
                dbStatus === "connected"
                  ? "success"
                  : dbStatus === "not-configured"
                  ? "warning"
                  : "danger"
              }
            >
              {dbStatus === "connected"
                ? "Connected"
                : dbStatus === "not-configured"
                ? "Not Configured"
                : dbStatus === "checking"
                ? "Checking..."
                : "Unreachable"}
            </Badge>
            <Button type="button" variant="outline" size="sm" onClick={() => void refreshHealth()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Re-check
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl bg-[#0b1528] text-slate-200 p-4 text-xs font-mono space-y-2 overflow-x-auto">
            <p className="text-blue-300"># .env.local (Neon or Supabase Free-Tier PostgreSQL)</p>
            <p>DATABASE_URL=&quot;postgresql://USER:PASSWORD@HOST/cloudwise?sslmode=require&quot;</p>
            <p>DIRECT_URL=&quot;postgresql://USER:PASSWORD@HOST/cloudwise?sslmode=require&quot;</p>
            <p className="text-slate-400 pt-1"># Then initialize tables:</p>
            <p className="text-emerald-300">npx prisma db push</p>
          </div>
        </CardContent>
      </Card>

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* General Preferences */}
        <Card>
          <CardHeader>
            <CardTitle>Workspace Preferences</CardTitle>
            <CardDescription>Applied to reports, cost comparisons, and currency conversion.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <FieldLabel htmlFor="org-name">Organization / Team Name</FieldLabel>
              <TextInput id="org-name" value={org} onChange={(e) => setOrg(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="currency">Display Currency</FieldLabel>
                <SelectInput
                  id="currency"
                  value={curr}
                  onChange={(e) => setCurr(e.target.value as CurrencyCode)}
                >
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                </SelectInput>
              </div>
              <div>
                <FieldLabel htmlFor="fx-rate">USD → INR Rate</FieldLabel>
                <TextInput
                  id="fx-rate"
                  type="number"
                  min={10}
                  max={250}
                  step={0.5}
                  value={fx}
                  onChange={(e) => setFx(Number(e.target.value) || 84)}
                />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="default-region">Default Cloud Region</FieldLabel>
              <SelectInput
                id="default-region"
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionId)}
              >
                {Object.values(REGIONS).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label} ({r.residencyLabel})
                  </option>
                ))}
              </SelectInput>
            </div>
          </CardContent>
        </Card>

        {/* Custom Decision Weights */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-blue-600" />
                  Decision Scoring Weights
                </CardTitle>
                <CardDescription>Auto-normalized when scoring all 5 cloud options.</CardDescription>
              </div>
              <Badge variant="default">Sum: {Math.round(weightSum * 100)}%</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {(
              [
                { key: "costEfficiency", label: "Cost Efficiency" },
                { key: "scalability", label: "Scalability & Elasticity" },
                { key: "operationalSimplicity", label: "Operational Simplicity" },
                { key: "controlAndResidency", label: "Control & Data Residency" },
                { key: "reliability", label: "Reliability / SLA" },
              ] as const
            ).map((item) => (
              <RangeField
                key={item.key}
                id={`w-${item.key}`}
                label={item.label}
                value={Math.round(weights[item.key] * 100)}
                min={5}
                max={60}
                unit="%"
                onChange={(pct) =>
                  setWeights((prev) => ({ ...prev, [item.key]: pct / 100 }))
                }
              />
            ))}

            <div className="flex justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setWeights(DEFAULT_DECISION_WEIGHTS)}
              >
                Reset Defaults
              </Button>
              <Button type="submit" size="sm" isLoading={saving}>
                <Save className="h-3.5 w-3.5" />
                Save Settings
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        <span>Zero secrets are exposed to the browser. All database operations run exclusively through Next.js API routes.</span>
      </div>
    </div>
  );
}
