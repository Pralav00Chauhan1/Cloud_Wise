import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export default function MethodologyPage() {
  return (
    <ModulePlaceholder
      eyebrow="Module 8"
      title="How We Decide"
      description="Full transparency into CloudWise's deterministic cost formulas, rate-card parameters, multi-criteria weights, and trade-off scoring."
      stage="Stage 5"
      deliverables={[
        "Live rate-card table read directly from src/config/cloud-pricing.ts",
        "Mathematical documentation for compute, storage, egress, HA, compliance, and DevOps TCO",
        "Multi-criteria weighting breakdown and confidence calculation formula",
        "Explicit assumptions and free-tier reference notes",
      ]}
    />
  );
}
