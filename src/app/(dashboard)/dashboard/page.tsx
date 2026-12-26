import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CLOUD_CONFIG_VERSION, SERVICE_MODELS } from "@/config/cloud-pricing";

const STAGES = [
  {
    stage: "Stage 1 · Complete",
    title: "Project Foundation & Architecture",
    items: "Next.js 16, TypeScript, Tailwind v4, Prisma schema, centralized config, enterprise shell",
    active: true,
  },
  {
    stage: "Stage 2 · Next",
    title: "Core Engines & Validation",
    items: "Zod schemas, cloud cost calculator, recommendation engine, elasticity simulator, API routes",
    active: false,
  },
  {
    stage: "Stage 3",
    title: "Advisor, Recommendations & Cost Views",
    items: "Interactive Workload Advisor, live multi-criteria score breakdown, Recharts comparisons",
    active: false,
  },
  {
    stage: "Stage 4",
    title: "Simulator, Scenarios & Compare",
    items: "24-hour burst elasticity simulator, PostgreSQL persistence, side-by-side scenario diffs",
    active: false,
  },
  {
    stage: "Stage 5",
    title: "Methodology, Reports & Settings",
    items: "How We Decide docs, printable/CSV/JSON reports, persisted rate-card & currency settings",
    active: false,
  },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Foundation · Stage 1"
        title="CloudWise Command Center"
        description="Intelligent Cloud Service Model & Cost Advisor — architecture foundation initialized and ready for staged module implementation."
        actions={
          <Link href="/advisor">
            <Button>
              <Sparkles className="h-4 w-4" />
              Open Workload Advisor
            </Button>
          </Link>
        }
      />

      {/* Foundation KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Service Models</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">4 Models</p>
              <p className="mt-1 text-[11px] text-slate-500">IaaS · PaaS · CaaS · FaaS</p>
            </div>
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <Layers className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Rate Card Config</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 font-mono">
                {CLOUD_CONFIG_VERSION}
              </p>
              <p className="mt-1 text-[11px] text-emerald-600 font-medium">Centralized single source</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <Cpu className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Database ORM</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">Prisma + PG</p>
              <p className="mt-1 text-[11px] text-slate-500">Neon / Supabase free tier</p>
            </div>
            <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
              <Database className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Core Routes Wired</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">10 Modules</p>
              <p className="mt-1 text-[11px] text-slate-500">Responsive SaaS shell active</p>
            </div>
            <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Evaluated models + Roadmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Centralized Cloud Service Models</CardTitle>
            <CardDescription>
              Loaded directly from <code>src/config/cloud-pricing.ts</code> — zero hardcoded UI values.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Object.values(SERVICE_MODELS).map((model) => (
              <div
                key={model.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: model.color }}
                    />
                    <span className="text-sm font-semibold text-slate-900">{model.id}</span>
                  </div>
                  <Badge variant="default">
                    {model.id === "FaaS"
                      ? `$${model.faasPerMillionRequestsUsd.toFixed(2)}/M req`
                      : `$${model.vcpuHourlyUsd.toFixed(3)}/vCPU-hr`}
                  </Badge>
                </div>
                <p className="text-xs font-medium text-slate-700">{model.shortTagline}</p>
                <p className="text-[11px] text-slate-500 leading-relaxed">{model.description}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Staged Build Roadmap</CardTitle>
            <CardDescription>Controlled, verifiable module-by-module delivery.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {STAGES.map((s) => (
              <div
                key={s.stage}
                className="rounded-xl border border-slate-200/80 p-3 bg-white flex items-start gap-2.5"
              >
                <CheckCircle2
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    s.active ? "text-emerald-600" : "text-slate-300"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-600">
                    {s.stage}
                  </p>
                  <p className="text-xs font-semibold text-slate-900">{s.title}</p>
                  <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">{s.items}</p>
                </div>
              </div>
            ))}
            <Link href="/settings" className="block pt-1">
              <Button variant="outline" size="sm" className="w-full">
                Configure PostgreSQL Connection
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
