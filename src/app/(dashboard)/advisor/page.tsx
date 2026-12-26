import { ModulePlaceholder } from "@/components/modules/module-placeholder";

export default function AdvisorPage() {
  return (
    <ModulePlaceholder
      eyebrow="Module 2"
      title="Workload Advisor"
      description="Capture startup workload specs, traffic profiles, compliance targets, budget, and team maturity to compute real recommendations."
      stage="Stage 3"
      deliverables={[
        "Structured multi-section workload form with real-time Zod validation",
        "One-click startup workload input presets (SaaS MVP, Event Webhooks, FinTech Core, E-Commerce)",
        "Live submission to POST /api/analyze returning deterministic calculation & scoring results",
        "Optional Save to PostgreSQL scenario persistence",
      ]}
    />
  );
}
