"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookmarkPlus,
  Check,
  Copy,
  Database,
  ExternalLink,
  GitCompareArrows,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useCloudWise } from "@/components/providers/cloudwise-provider";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FieldLabel,
  SelectInput,
  TextArea,
  TextInput,
  ToggleSwitch,
} from "@/components/ui/form-controls";
import { EmptyState, ErrorBanner, InfoBanner } from "@/components/ui/state-views";
import type { ScenarioDTO } from "@/types/cloudwise";

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export default function ScenariosPage() {
  const { activeInput, dbStatus } = useCloudWise();

  const [scenarios, setScenarios] = React.useState<ScenarioDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState("");
  const [modelFilter, setModelFilter] = React.useState("all");
  const [appFilter, setAppFilter] = React.useState("all");
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);

  const [savingCurrent, setSavingCurrent] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const [editing, setEditing] = React.useState<ScenarioDTO | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editDescription, setEditDescription] = React.useState("");
  const [editUsers, setEditUsers] = React.useState(1000);
  const [editStorageGb, setEditStorageGb] = React.useState(200);
  const [editEgressGb, setEditEgressGb] = React.useState(300);
  const [editOsControl, setEditOsControl] = React.useState(false);
  const [editCampusResidency, setEditCampusResidency] = React.useState(false);
  const [savingEdit, setSavingEdit] = React.useState(false);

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
    }, 180);
    return () => clearTimeout(timer);
  }, [loadScenarios]);

  const filteredScenarios = React.useMemo(() => {
    if (appFilter === "all") return scenarios;
    return scenarios.filter((s) => (s.inputJson?.applicationType ?? s.industry) === appFilter);
  }, [scenarios, appFilter]);

  const handleSaveCurrent = async () => {
    setSavingCurrent(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: activeInput.name,
          description: activeInput.description,
          input: activeInput,
          tags: [activeInput.applicationType],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to save active scenario.");
      setNotice(`Saved "${data.scenario.name}" to PostgreSQL.`);
      await loadScenarios();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSavingCurrent(false);
    }
  };

  const handleToggleFavorite = async (s: ScenarioDTO) => {
    try {
      const res = await fetch(`/api/scenarios/${s.id}`, {
        method: "PUT",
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
    if (!window.confirm(`Delete scenario "${s.name}" permanently from PostgreSQL?`)) return;
    try {
      const res = await fetch(`/api/scenarios/${s.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to delete scenario.");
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
    setEditUsers(s.inputJson.users);
    setEditStorageGb(s.inputJson.storageGb);
    setEditEgressGb(s.inputJson.monthlyEgressGb);
    setEditOsControl(s.inputJson.requiresOsControl);
    setEditCampusResidency(s.inputJson.requiresCampusResidency);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setError(null);
    try {
      const res = await fetch(`/api/scenarios/${editing.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          description: editDescription || null,
          input: {
            ...editing.inputJson,
            name: editName,
            description: editDescription || undefined,
            users: editUsers,
            storageGb: editStorageGb,
            monthlyEgressGb: editEgressGb,
            requiresOsControl: editOsControl,
            requiresCampusResidency: editCampusResidency,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to update scenario.");
      setEditing(null);
      setNotice(`Updated "${editName}" and recalculated recommendation, costs, and elasticity.`);
      await loadScenarios();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCopyShareUrl = async (s: ScenarioDTO) => {
    const shareUrl = `${window.location.origin}/scenario/${s.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(s.id);
      setNotice(`Copied shareable URL: /scenario/${s.id}`);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      setNotice(`Shareable URL: ${shareUrl}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Persistent PostgreSQL Workspace"
        title="Saved Scenarios"
        description="Save, search, filter, edit, delete, and share persisted cloud scenarios using /scenario/{id} URLs."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSaveCurrent}
              isLoading={savingCurrent}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Save Active Workload
            </Button>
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
        <CardContent className="pt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search scenarios by name, application type, or notes..."
              className="pl-9"
              aria-label="Search saved scenarios"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SelectInput
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
              className="w-40"
              aria-label="Filter by service model"
            >
              <option value="all">All Models</option>
              <option value="IaaS">IaaS</option>
              <option value="PaaS">PaaS</option>
              <option value="SaaS">SaaS</option>
            </SelectInput>

            <SelectInput
              value={appFilter}
              onChange={(e) => setAppFilter(e.target.value)}
              className="w-44"
              aria-label="Filter by application type"
            >
              <option value="all">All Applications</option>
              <option value="college-erp">College ERP</option>
              <option value="food-delivery">Food Delivery</option>
              <option value="e-commerce">E-commerce</option>
              <option value="office-application">Office Application</option>
              <option value="custom-web-api">Custom Web / API</option>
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

      {notice && <InfoBanner tone="success" title="Success" message={notice} />}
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
          ) : filteredScenarios.length === 0 ? (
            <EmptyState
              icon={<Database className="h-5 w-5" />}
              title={
                dbStatus !== "connected"
                  ? "Connect PostgreSQL to manage saved scenarios"
                  : "No saved scenarios match your filters"
              }
              description={
                dbStatus !== "connected"
                  ? "CloudWise never uses dummy records as saved scenarios. Connect Neon or Supabase PostgreSQL in .env.local and run `npx prisma db push`."
                  : "Save your current workload above or create a new scenario in Workload Advisor."
              }
              action={
                <Link href={dbStatus !== "connected" ? "/settings" : "/advisor"}>
                  <Button variant="outline" size="sm">
                    {dbStatus !== "connected" ? "Database Setup Guide" : "Open Workload Advisor"}
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[840px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-3 pr-3 font-semibold">Scenario Name</th>
                    <th className="py-3 px-3 font-semibold">Application Type</th>
                    <th className="py-3 px-3 font-semibold text-right">Users</th>
                    <th className="py-3 px-3 font-semibold">Service Model</th>
                    <th className="py-3 px-3 font-semibold">Deployment</th>
                    <th className="py-3 px-3 font-semibold text-right">Est. Monthly Cost</th>
                    <th className="py-3 px-3 font-semibold">Created</th>
                    <th className="py-3 pl-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredScenarios.map((s) => (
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
                            <Link
                              href={`/scenario/${s.id}`}
                              className="font-semibold text-slate-900 hover:text-blue-600 transition-colors"
                            >
                              {s.name}
                            </Link>
                            <p className="text-[10px] font-mono text-slate-400">/scenario/{s.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 capitalize text-slate-700">
                        {(s.inputJson?.applicationType ?? s.industry).replace("-", " ")}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-800">
                        {(s.inputJson?.users ?? 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant="primary">{s.recommendedModel}</Badge>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{s.recommendedDeployment}</td>
                      <td className="py-3 px-3 text-right font-semibold font-mono text-slate-900">
                        {formatInr(s.estimatedMonthlyCost)}
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        {new Date(s.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-3 pl-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/scenario/${s.id}`}
                            title="View shared scenario page"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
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
                            onClick={() => handleCopyShareUrl(s)}
                            title="Copy shareable URL"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 cursor-pointer"
                          >
                            {copiedId === s.id ? (
                              <Check className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Copy className="h-4 w-4" />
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

      {/* Edit Modal (PUT /api/scenarios/[id]) */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={saveEdit}
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Edit Scenario</h2>
                <p className="text-[11px] text-slate-500">
                  Saving recalculates recommendation, cost breakdown, and elasticity simulation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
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
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <FieldLabel htmlFor="edit-users">Users</FieldLabel>
                  <TextInput
                    id="edit-users"
                    type="number"
                    min={10}
                    value={editUsers}
                    onChange={(e) => setEditUsers(Number(e.target.value) || 10)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="edit-storage">Storage (GB)</FieldLabel>
                  <TextInput
                    id="edit-storage"
                    type="number"
                    min={1}
                    value={editStorageGb}
                    onChange={(e) => setEditStorageGb(Number(e.target.value) || 1)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="edit-egress">Transfer Out (GB)</FieldLabel>
                  <TextInput
                    id="edit-egress"
                    type="number"
                    min={0}
                    value={editEgressGb}
                    onChange={(e) => setEditEgressGb(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ToggleSwitch
                  id="edit-os"
                  checked={editOsControl}
                  onChange={setEditOsControl}
                  label="OS-Level Control"
                />
                <ToggleSwitch
                  id="edit-campus"
                  checked={editCampusResidency}
                  onChange={setEditCampusResidency}
                  label="Campus Residency"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={savingEdit}>
                  Update Scenario
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
