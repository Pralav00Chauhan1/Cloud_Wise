import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export default function ComparePage() {
  return (
    <ModulePlaceholder
      eyebrow="Module 7"
      title="Compare Scenarios"
      description="Select 2 to 4 saved scenarios to evaluate side-by-side costs, savings deltas, service models, compliance posture, and confidence scores."
      stage="Stage 4"
      deliverables={[
        "Multi-scenario selector loaded from PostgreSQL",
        "Server-computed deltas via POST /api/compare",
        "Side-by-side comparison matrix and grouped cost/score bar charts",
        "Highlight of lowest-cost and highest-confidence scenario",
      ]}
    />
  );
}
