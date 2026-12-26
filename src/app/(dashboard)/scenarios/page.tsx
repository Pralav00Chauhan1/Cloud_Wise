"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Database,
  Eye,
  GitCompareArrows,
  Pencil,
  Plus,
  Search,
  Share2,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldLabel, SelectInput, TextArea, TextInput } from "@/components/ui/form-controls";
import { EmptyState, ErrorBanner, InfoBanner } from "@/components/ui/state-views";
import { formatRelativeDate } from "@/utils/format";
import type { ScenarioDTO } from "@/types/cloudwise";

export default function ScenariosPage() {
  const router = useRouter();
  const { formatMoney, setActiveWorkload, dbStatus } = useCloudWise();

  const [scenarios, setScenarios] = React.useState<ScenarioDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [modelFilter, setModelFilter] = React.useState("all");
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);

  const [viewing, setViewing] = React.useState<ScenarioDTO | null>(null);
  const [editing, setEditing] = React.useState<ScenarioDTO | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");
  const [savingEdit, setSavingEdit] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const loadScenarios = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (modelFilter !== "all") qs.set("model", modelFilter);
      if (favoritesOnly) qs.set("favorites", "true");

      const res = await fetch(`/api/scenarios?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 503) {
          setScenarios([]);
          setError(data?.error ?? "PostgreSQL database is not configured.");
          return;
        }
        throw new Error(data?.error ?? "Failed to load saved scenarios.");
      }
      setScenarios(data.scenarios ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scenarios.");
    } finally {
      setLoading(false);
    }
  }, [search, modelFilter, favoritesOnly]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void loadScenarios();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadScenarios]);

  const handleToggleFavorite = async (s: ScenarioDTO) => {
    try {
      const res = await fetch(`/api/scenarios/${s.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFavorite: !s.isFavorite }),
      });
      if (!res.ok) throw new Error("Failed to update favorite status.");
      await loadScenarios();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  };

  const handleDelete = async (s: ScenarioDTO) => {
    if (!window.confirm(`Delete scenario "${s.name}" permanently?`)) return;
    try {
      const res = await fetch(`/api/scenarios/${s.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete scenario.");
      setNotice(`Deleted "${s.name}".`);
      await loadScenarios();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const openEdit = (s: ScenarioDTO) => {
    setEditing(s);
    setEditName(s.name);
    setEditDescription(s.description ?? "");
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/scenarios/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName, description: editDescription || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to save edits.");
      setEditing(null);
      setNotice(`Updated "${editName}".`);
      await loadScenarios();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleShare = async (s: ScenarioDTO) => {
    const shareUrl = `${window.location.origin}/scenarios?highlight=${s.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(s.id);
      setNotice(`Copied share link for "${s.name}" to clipboard.`);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      setNotice(`Share URL: ${shareUrl}`);
    }
  };

  const handleLoadIntoWorkspace = (s: ScenarioDTO) => {
    setActiveWorkload(s.inputJson, s.analysisJson);
    router.push("/cost-comparison");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Module 5 · Workspace"
        title="Saved Scenarios"
        description="Search, inspect, edit, share, and delete workload scenarios persisted in PostgreSQL."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/compare">
              <Button variant="outline" size="sm">
                <GitCompareArrows className="h-3.5 w-3.5" />
                Compare Scenarios
              </Button>
            </Link>
            <Link href="/advisor">
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                New Scenario
              </Button>
            </Link>
          </div>
        }
      />

      {/* Search & Filters */}
      <Card>
        <CardContent className="pt-5 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search scenarios by name, type, or description..."
              className="pl-9"
              aria-label="Search saved scenarios"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SelectInput
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
              className="w-44"
              aria-label="Filter by service model"
            >
              <option value="all">All Service Models</option>
              <option value="On-Demand IaaS">On-Demand IaaS</option>
              <option value="Reserved IaaS">Reserved IaaS</option>
              <option value="PaaS">PaaS</option>
              <option value="SaaS">SaaS</option>
              <option value="On-Premise">On-Premise</option>
            </SelectInput>

            <Button
              type="button"
              variant={favoritesOnly ? "primary" : "outline"}
              size="md"
              onClick={() => setFavoritesOnly((prev) => !prev)}
            >
              <Star className={`h-4 w-4 ${favoritesOnly ? "fill-white" : ""}`} />
              Favorites
            </Button>
          </div>
        </CardContent>
      </Card>

      {notice && <InfoBanner tone="success" title="Updated" message={notice} />}
      {error && (
        <ErrorBanner
          title={dbStatus !== "connected" ? "PostgreSQL Setup Required" : "Error"}
          message={error}
          action={
            <Link href="/settings">
              <Button size="sm" variant="outline">
                Configure Database
              </Button>
            </Link>
          }
        />
      )}

      {/* Scenario Table */}
      <Card>
        <CardContent className="pt-5">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : scenarios.length === 0 ? (
            <EmptyState
              icon={<Database className="h-5 w-5" />}
              title={
                dbStatus !== "connected"
                  ? "Connect PostgreSQL to manage saved scenarios"
                  : "No matching scenarios found"
              }
              description={
                dbStatus !== "connected"
                  ? "CloudWise uses real Neon or Supabase PostgreSQL storage via Prisma (zero mock DB). Add DATABASE_URL and DIRECT_URL to .env.local and run `npx prisma db push`."
                  : "Create and save a workload analysis in Workload Advisor, or clear your search filters."
              }
              action={
                <Link href={dbStatus !== "connected" ? "/settings" : "/advisor"}>
                  <Button variant="outline" size="sm">
                    {dbStatus !== "connected" ? "View Free-Tier Setup" : "Go to Workload Advisor"}
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[760px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-3 pr-3 font-semibold">Scenario</th>
                    <th className="py-3 px-3 font-semibold">Recommended</th>
                    <th className="py-3 px-3 font-semibold">Deployment</th>
                    <th className="py-3 px-3 font-semibold">Monthly Cost</th>
                    <th className="py-3 px-3 font-semibold">Confidence</th>
                    <th className="py-3 px-3 font-semibold">Updated</th>
                    <th className="py-3 pl-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scenarios.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 pr-3">
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(s)}
                            className="mt-0.5 text-slate-300 hover:text-amber-500 cursor-pointer"
                            aria-label="Toggle favorite"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                s.isFavorite ? "fill-amber-400 text-amber-400" : ""
                              }`}
                            />
                          </button>
                          <div>
                            <p className="font-semibold text-slate-900">{s.name}</p>
                            <p className="text-[11px] text-slate-500 capitalize">
                              {s.industry.replace("-", " ")} · {s.inputJson?.users?.toLocaleString() ?? 0} users
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant="primary">{s.recommendedModel}</Badge>
                      </td>
                      <td className="py-3 px-3 text-slate-600">{s.recommendedDeployment}</td>
                      <td className="py-3 px-3 font-semibold font-mono text-slate-900">
                        {formatMoney(s.estimatedMonthlyCost)}
                      </td>
                      <td className="py-3 px-3 text-emerald-700 font-medium">
                        {s.confidenceScore}%
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        {formatRelativeDate(s.updatedAt)}
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewing(s)}
                            title="View details"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            title="Edit scenario"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShare(s)}
                            title="Share link"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 cursor-pointer"
                          >
                            {copiedId === s.id ? (
                              <Check className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Share2 className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            title="Delete scenario"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Details Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{viewing.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {viewing.description || "No description provided."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                  <p className="text-slate-500">Recommended Model</p>
                  <p className="mt-1 font-semibold text-slate-900">{viewing.recommendedModel}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                  <p className="text-slate-500">Monthly Cost</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {formatMoney(viewing.estimatedMonthlyCost)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-200/80">
                  <p className="text-slate-500">Deployment</p>
                  <p className="mt-1 font-semibold text-slate-900">{viewing.recommendedDeployment}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-200/80">
                  <p className="text-emerald-700">Annual Savings</p>
                  <p className="mt-1 font-semibold text-emerald-800">
                    {formatMoney(viewing.savingsVsWorst)}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" onClick={() => setViewing(null)}>
                  Close
                </Button>
                <Button size="sm" onClick={() => handleLoadIntoWorkspace(viewing)}>
                  Open in Cost Comparison
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={saveEdit}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">Edit Scenario</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <FieldLabel htmlFor="edit-name" required>
                  Scenario Name
                </FieldLabel>
                <TextInput
                  id="edit-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>
              <div>
                <FieldLabel htmlFor="edit-desc">Description</FieldLabel>
                <TextArea
                  id="edit-desc"
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={savingEdit}>
                  Save Changes
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
