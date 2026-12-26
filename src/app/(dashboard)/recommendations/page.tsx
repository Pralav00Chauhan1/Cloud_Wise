import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export default function RecommendationsPage() {
  return (
    <ModulePlaceholder
      eyebrow="Module 3"
      title="Cloud Recommendation Engine"
      description="Inspect the winning service model, deployment architecture, pricing option, confidence score, and explainable factor breakdown."
      stage="Stage 3"
      deliverables={[
        "Recommended service model, deployment model, and pricing option summary cards",
        "Multi-criteria radar chart comparing IaaS, PaaS, CaaS, and FaaS scores",
        "Factor-by-factor delta rationale vs runner-up model",
        "Recommended architecture blueprint (compute, data, edge, observability, security)",
      ]}
    />
  );
}
