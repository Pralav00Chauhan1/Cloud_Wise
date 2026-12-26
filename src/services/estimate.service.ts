import { z } from "zod";
import { analyzeWorkload, deriveWorkloadMetrics } from "@/lib/calculations/cloud-engine";
import { calculateAbesCloudCosts } from "@/lib/calculations/abes-cost-engine";
import { evaluateCloudRecommendation } from "@/lib/recommendation/recommendation-engine";
import { simulateAbesElasticity } from "@/lib/simulation/abes-elasticity-engine";
import { workloadInputSchema } from "@/lib/validation/schemas";
import type { WorkloadInput } from "@/types/cloudwise";
import type { ElasticityInstanceTypeId, ScaleDownPolicy } from "@/types/elasticity";

export const estimateRequestSchema = workloadInputSchema.extend({
  peakTrafficRps: z.coerce.number().min(0).max(1_000_000).optional(),
  instanceType: z.enum(["small-vm", "medium-vm", "large-vm", "paas"]).optional(),
  scaleDownPolicy: z.enum(["immediate", "1h-cooldown"]).optional(),
  sharedOrganizations: z.boolean().optional(),
  customApplicationCode: z.boolean().optional(),
});

export type EstimateRequestInput = z.infer<typeof estimateRequestSchema>;

export class EstimateValidationError extends Error {
  public readonly details: unknown;
  constructor(message: string, details: unknown) {
    super(message);
    this.name = "EstimateValidationError";
    this.details = details;
  }
}

export function runCompleteEstimate(rawBody: unknown) {
  const payload =
    rawBody && typeof rawBody === "object" && "input" in rawBody
      ? (rawBody as { input: unknown }).input
      : rawBody;

  const parsed = estimateRequestSchema.safeParse(payload);
  if (!parsed.success) {
    throw new EstimateValidationError("Invalid workload JSON.", parsed.error.flatten());
  }

  const data = parsed.data;
  const workloadInput: WorkloadInput = {
    name: data.name,
    description: data.description,
    applicationType: data.applicationType,
    users: data.users,
    trafficCurve24h: data.trafficCurve24h,
    storageGb: data.storageGb,
    monthlyEgressGb: data.monthlyEgressGb,
    requiresOsControl: data.requiresOsControl,
    requiresCampusResidency: data.requiresCampusResidency,
    region: data.region,
    growthRatePctMonthly: data.growthRatePctMonthly,
    horizonMonths: data.horizonMonths,
    availabilityTargetPct: data.availabilityTargetPct,
    monthlyBudgetUsd: data.monthlyBudgetUsd,
  };

  const derived = deriveWorkloadMetrics(workloadInput);
  const peakTrafficRps =
    data.peakTrafficRps ?? Math.max(20, Math.round(derived.estimatedPeakRps * 2));

  const recommendation = evaluateCloudRecommendation({
    users: data.users,
    applicationType: data.applicationType,
    trafficCurve24h: data.trafficCurve24h,
    storageGb: data.storageGb,
    monthlyEgressGb: data.monthlyEgressGb,
    requiresOsControl: data.requiresOsControl,
    requiresCampusResidency: data.requiresCampusResidency,
    sharedOrganizations: data.sharedOrganizations,
    customApplicationCode: data.customApplicationCode,
  });

  const costBreakdown = calculateAbesCloudCosts({
    users: data.users,
    peakTrafficRps,
    trafficCurve24h: data.trafficCurve24h,
    storageGb: data.storageGb,
    monthlyTransferOutGb: data.monthlyEgressGb,
  });

  const defaultInstanceType: ElasticityInstanceTypeId =
    data.instanceType ??
    (recommendation.recommendedServiceModel === "IaaS" ? "medium-vm" : "paas");
  const scaleDownPolicy: ScaleDownPolicy = data.scaleDownPolicy ?? "immediate";
  const curveMax = Math.max(1, ...data.trafficCurve24h);
  const hourlyTrafficRps = data.trafficCurve24h.map(
    (pct) => Math.round(((peakTrafficRps * pct) / curveMax) * 100) / 100
  );

  const elasticitySimulation = simulateAbesElasticity({
    instanceType: defaultInstanceType,
    hourlyTrafficRps,
    scaleDownPolicy,
  });

  const legacyAnalysis = analyzeWorkload(workloadInput, null, new Date().toISOString());

  return {
    workload: workloadInput,
    peakTrafficRps,
    recommendation,
    costBreakdown,
    elasticitySimulation,
    legacyAnalysis,
  };
}
