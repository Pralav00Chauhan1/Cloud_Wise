import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export default function CostComparisonPage() {
  return (
    <ModulePlaceholder
      eyebrow="Module 4"
      title="Cost Comparison"
      description="Break down compute, memory, storage, database, egress, security, and DevOps labor overhead across all cloud service models."
      stage="Stage 3"
      deliverables={[
        "Stacked cost component bar chart (Recharts) for IaaS vs PaaS vs CaaS vs FaaS",
        "12-to-36 month compound growth TCO projection curve",
        "Deployment model & pricing option comparison tables (On-Demand, Reserved, Spot, Pay-Per-Use)",
        "Currency switching (USD / INR) backed by centralized config & settings",
      ]}
    />
  );
}
