import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export default function ScenariosPage() {
  return (
    <ModulePlaceholder
      eyebrow="Module 6"
      title="Saved Scenarios"
      description="Browse, search, filter, favorite, inspect, and delete persisted startup workload analyses stored in PostgreSQL."
      stage="Stage 4"
      deliverables={[
        "Real PostgreSQL CRUD backed by /api/scenarios and /api/scenarios/[id]",
        "Search, industry & model filtering, and favorites toggle",
        "Clear empty, loading, error, and database-setup states",
        "One-click actions to open in Cost Comparison, Compare Scenarios, or Reports",
      ]}
    />
  );
}
