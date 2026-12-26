import { z } from "zod";
import { evaluateCloudRecommendation } from "@/lib/recommendation/recommendation-engine";
import type { CloudRecommendationResult, RecommendationInput } from "@/types/recommendation";

export const recommendationInputSchema = z.object({
  users: z.coerce.number().int().min(10, "Users must be at least 10").max(5_000_000),
  applicationType: z.enum([
    "college-erp",
    "food-delivery",
    "e-commerce",
    "office-application",
    "custom-web-api",
  ]),
  trafficCurve24h: z
    .array(z.coerce.number().min(0).max(100))
    .length(24, "24-hour traffic curve must have exactly 24 hourly values"),
  storageGb: z.coerce.number().min(1, "Storage must be at least 1 GB").max(1_000_000),
  monthlyEgressGb: z.coerce.number().min(0, "Data transfer out cannot be negative").max(1_000_000),
  requiresOsControl: z.boolean(),
  requiresCampusResidency: z.boolean(),
  sharedOrganizations: z.boolean().optional(),
  customApplicationCode: z.boolean().optional(),
});

export class RecommendationValidationError extends Error {
  public readonly details: unknown;
  constructor(message: string, details: unknown) {
    super(message);
    this.name = "RecommendationValidationError";
    this.details = details;
  }
}

/**
 * Recommendation service layer — validates raw inputs and invokes the pure
 * CloudWise deterministic recommendation engine.
 */
export function getCloudRecommendation(rawInput: RecommendationInput): CloudRecommendationResult {
  const parsed = recommendationInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new RecommendationValidationError(
      "Invalid recommendation inputs.",
      parsed.error.flatten()
    );
  }
  return evaluateCloudRecommendation(parsed.data);
}
