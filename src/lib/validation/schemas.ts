import { z } from "zod";

export const workloadInputSchema = z.object({
  name: z.string().trim().min(2, "Scenario name must be at least 2 characters").max(120),
  description: z.string().trim().max(500).optional(),
  applicationType: z.enum([
    "college-erp",
    "food-delivery",
    "e-commerce",
    "office-application",
    "custom-web-api",
  ]),
  users: z.coerce.number().int().min(10, "Minimum 10 users").max(5_000_000),
  trafficCurve24h: z
    .array(z.coerce.number().min(0).max(100))
    .length(24, "Traffic curve must contain exactly 24 hourly values"),
  storageGb: z.coerce.number().min(1).max(1_000_000),
  monthlyEgressGb: z.coerce.number().min(0).max(1_000_000),
  requiresOsControl: z.boolean(),
  requiresCampusResidency: z.boolean(),
  region: z.enum(["ap-south-1", "us-east-1", "us-west-2", "eu-west-1", "ap-southeast-1"]),
  growthRatePctMonthly: z.coerce.number().min(0).max(100),
  horizonMonths: z.coerce.number().int().min(3).max(60),
  availabilityTargetPct: z.coerce.number().min(99).max(99.99),
  monthlyBudgetUsd: z.coerce.number().min(50).max(10_000_000),
});

export const simulationInputSchema = z.object({
  scenarioName: z.string().trim().min(2).max(120).default("24h Elasticity Simulation"),
  workloadInput: workloadInputSchema,
  peakMultiplier: z.coerce.number().min(1).max(10).default(2.0),
  autoScaleResponseMin: z.coerce.number().min(1).max(30).default(3),
  spikeStartHour: z.coerce.number().int().min(0).max(23).default(18),
  spikeDurationHours: z.coerce.number().int().min(1).max(12).default(3),
  baselineBufferPct: z.coerce.number().min(0).max(80).default(20),
});

export const createScenarioSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  input: workloadInputSchema,
  tags: z.array(z.string().trim().max(32)).max(8).optional(),
});

export const updateScenarioSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isFavorite: z.boolean().optional(),
  tags: z.array(z.string().trim().max(32)).max(8).optional(),
  input: workloadInputSchema.optional(),
});

export const compareRequestSchema = z.object({
  scenarioIds: z.array(z.string().min(1)).min(2, "Select at least 2 scenarios").max(4),
});

export const settingsUpdateSchema = z.object({
  organizationName: z.string().trim().min(2).max(100).optional(),
  currency: z.enum(["USD", "INR"]).optional(),
  exchangeRateToInr: z.coerce.number().min(10).max(250).optional(),
  defaultRegion: z
    .enum(["ap-south-1", "us-east-1", "us-west-2", "eu-west-1", "ap-southeast-1"])
    .optional(),
  defaultGrowthRatePct: z.coerce.number().min(0).max(100).optional(),
  customWeightsJson: z
    .object({
      costEfficiency: z.number().min(0).max(1),
      scalability: z.number().min(0).max(1),
      operationalSimplicity: z.number().min(0).max(1),
      controlAndResidency: z.number().min(0).max(1),
      reliability: z.number().min(0).max(1),
    })
    .nullable()
    .optional(),
});
