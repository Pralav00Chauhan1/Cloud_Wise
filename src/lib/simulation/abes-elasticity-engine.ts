import { ABES_RATE_CARD } from "../../config/abes-rate-card.ts";
import { calculateRequiredInstances } from "../calculations/abes-cost-engine.ts";
import type {
  ElasticityEngineInput,
  ElasticityEngineResult,
  ElasticityHourPoint,
  ElasticityInstanceTypeId,
  ScaleDownPolicy,
} from "../../types/elasticity.ts";

export class ElasticityValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ElasticityValidationError";
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const ELASTICITY_INSTANCE_CATALOG: Record<
  ElasticityInstanceTypeId,
  { id: ElasticityInstanceTypeId; label: string; capacityRps: number; hourlyRateInr: number }
> = {
  "small-vm": {
    id: "small-vm",
    label: ABES_RATE_CARD.iaasTiers.small.label,
    capacityRps: ABES_RATE_CARD.iaasTiers.small.capacityRps,
    hourlyRateInr: ABES_RATE_CARD.iaasTiers.small.hourlyRateInr,
  },
  "medium-vm": {
    id: "medium-vm",
    label: ABES_RATE_CARD.iaasTiers.medium.label,
    capacityRps: ABES_RATE_CARD.iaasTiers.medium.capacityRps,
    hourlyRateInr: ABES_RATE_CARD.iaasTiers.medium.hourlyRateInr,
  },
  "large-vm": {
    id: "large-vm",
    label: ABES_RATE_CARD.iaasTiers.large.label,
    capacityRps: ABES_RATE_CARD.iaasTiers.large.capacityRps,
    hourlyRateInr: ABES_RATE_CARD.iaasTiers.large.hourlyRateInr,
  },
  paas: {
    id: "paas",
    label: "PaaS Instance",
    capacityRps: ABES_RATE_CARD.paas.capacityPerInstanceRps,
    hourlyRateInr: ABES_RATE_CARD.paas.hourlyRatePerInstanceInr,
  },
};

export const ELASTICITY_TRAFFIC_TEMPLATES: Array<{
  id: string;
  label: string;
  badge: string;
  description: string;
  hourlyTrafficRps: number[];
}> = [
  {
    id: "sudden-spike",
    label: "Sudden Flash Spike",
    badge: "SLA Stress Test",
    description: "Quiet 50 req/s baseline that suddenly jumps to 450 req/s at 18:00.",
    hourlyTrafficRps: [
      50, 45, 40, 40, 45, 50, 60, 80, 95, 100, 105, 110, 100, 95, 90, 100, 115, 120, 450, 460,
      420, 180, 90, 60,
    ],
  },
  {
    id: "office-hours",
    label: "Office Hours (9 AM – 6 PM)",
    badge: "Daytime Peak",
    description: "Low overnight load with steady 220–260 req/s daytime business demand.",
    hourlyTrafficRps: [
      20, 15, 15, 15, 20, 35, 65, 120, 210, 240, 260, 250, 180, 245, 255, 230, 190, 110, 55, 40,
      30, 25, 20, 20,
    ],
  },
  {
    id: "meal-peaks",
    label: "Food Delivery Meal Peaks",
    badge: "Dual Surge",
    description: "Sharp lunch (12:00–14:00) and dinner (19:00–22:00) ordering rushes.",
    hourlyTrafficRps: [
      30, 20, 15, 15, 20, 30, 55, 90, 110, 130, 180, 340, 390, 320, 140, 110, 135, 220, 350, 410,
      380, 260, 140, 65,
    ],
  },
  {
    id: "low-zero",
    label: "Low & Zero Traffic",
    badge: "Min Instance Floor",
    description: "Tests zero-traffic overnight hours verifying minimum 1 instance floor.",
    hourlyTrafficRps: [
      0, 0, 0, 0, 0, 10, 25, 40, 65, 70, 80, 75, 60, 65, 70, 55, 40, 25, 15, 10, 0, 0, 0, 0,
    ],
  },
  {
    id: "max-capacity",
    label: "High Capacity Sustained",
    badge: "Heavy Load",
    description: "Sustained 700–1,000 req/s enterprise traffic testing multi-instance scaling.",
    hourlyTrafficRps: [
      420, 400, 380, 390, 450, 550, 680, 780, 860, 920, 960, 980, 940, 950, 970, 930, 890, 820,
      1000, 980, 880, 740, 580, 460,
    ],
  },
];

export function validateElasticityInput(input: ElasticityEngineInput): ElasticityEngineInput {
  if (!input || typeof input !== "object") {
    throw new ElasticityValidationError("Simulation input is required.");
  }
  if (!ELASTICITY_INSTANCE_CATALOG[input.instanceType]) {
    throw new ElasticityValidationError(`Unsupported instanceType: ${input.instanceType}`);
  }
  if (!Array.isArray(input.hourlyTrafficRps) || input.hourlyTrafficRps.length !== 24) {
    throw new ElasticityValidationError("hourlyTrafficRps must contain exactly 24 hourly values.");
  }
  const normalized = input.hourlyTrafficRps.map((val, idx) => {
    if (typeof val !== "number" || !Number.isFinite(val) || val < 0) {
      throw new ElasticityValidationError(
        `hourlyTrafficRps[${idx}] must be a non-negative finite number.`
      );
    }
    return val;
  });

  return {
    instanceType: input.instanceType,
    hourlyTrafficRps: normalized,
    scaleDownPolicy: input.scaleDownPolicy ?? "immediate",
  };
}

/**
 * Simulates 24-hour cloud elasticity with:
 * - Target utilization = 70%
 * - Minimum instances = 1 at every hour
 * - Strict 1-hour scale-up delay (newly requested instances serve traffic starting at h + 1)
 * - Explicit scale-down policy ("immediate" or "1h-cooldown")
 */
export function simulateAbesElasticity(rawInput: ElasticityEngineInput): ElasticityEngineResult {
  const input = validateElasticityInput(rawInput);
  const spec = ELASTICITY_INSTANCE_CATALOG[input.instanceType];
  const targetUtilization = ABES_RATE_CARD.systemParameters.targetUtilization;
  const minInstances = ABES_RATE_CARD.systemParameters.minInstances;
  const scaleDownPolicy: ScaleDownPolicy = input.scaleDownPolicy ?? "immediate";

  const requiredByHour = input.hourlyTrafficRps.map((rps) =>
    calculateRequiredInstances(rps, spec.capacityRps, targetUtilization, minInstances)
  );

  const peakTrafficRps = round2(Math.max(...input.hourlyTrafficRps));
  const avgTrafficRps = round2(
    input.hourlyTrafficRps.reduce((sum, r) => sum + r, 0) / 24
  );
  const peakInstanceRequirement = Math.max(...requiredByHour);

  // Track actual active instances respecting 1-hour scale-up delay
  const actualByHour: number[] = [];
  const scaleEvents: ElasticityHourPoint["scaleEvent"][] = [];

  // Hour 0 initializes at required[0] (at least 1)
  actualByHour[0] = Math.max(minInstances, requiredByHour[0]);
  scaleEvents[0] = "steady";

  // Pending scale-up target requested at hour h-1 that arrives at hour h
  let pendingBootTarget: number | null = null;
  let cooldownHoldCounter = 0;

  for (let h = 1; h < 24; h++) {
    // First, any instance requested in the previous hour (h - 1) finishes booting now
    let activeNow =
      pendingBootTarget !== null
        ? Math.max(actualByHour[h - 1], pendingBootTarget)
        : actualByHour[h - 1];
    const arrivedFromScaleUp = pendingBootTarget !== null && activeNow > actualByHour[h - 1];
    pendingBootTarget = null;

    const needed = requiredByHour[h];
    let event: ElasticityHourPoint["scaleEvent"] = arrivedFromScaleUp
      ? "scale-up-active"
      : "steady";

    if (needed > activeNow) {
      // Scale-up needed: request `needed`, but newly requested instances CANNOT serve traffic until h + 1
      pendingBootTarget = needed;
      cooldownHoldCounter = 0;
      event = "scale-up-pending";
    } else if (needed < activeNow) {
      if (scaleDownPolicy === "1h-cooldown") {
        if (cooldownHoldCounter >= 1) {
          activeNow = Math.max(minInstances, needed);
          cooldownHoldCounter = 0;
          event = "scale-down";
        } else {
          cooldownHoldCounter += 1;
        }
      } else {
        // Immediate graceful drain at hour boundary
        activeNow = Math.max(minInstances, needed);
        event = "scale-down";
      }
    } else {
      cooldownHoldCounter = 0;
    }

    actualByHour[h] = Math.max(minInstances, activeNow);
    scaleEvents[h] = event;
  }

  const fixedHourlyCostInr = round2(peakInstanceRequirement * spec.hourlyRateInr);
  const fixedCapacityRps = peakInstanceRequirement * spec.capacityRps;

  const timeline: ElasticityHourPoint[] = input.hourlyTrafficRps.map((trafficRps, h) => {
    const actualInstances = actualByHour[h];
    const requiredInstances = requiredByHour[h];
    const actualCapacityRps = actualInstances * spec.capacityRps;
    const safeTargetCapacityRps = round2(actualCapacityRps * targetUtilization);
    const slaBreach = trafficRps > actualCapacityRps;
    const targetUtilizationExceeded = trafficRps > safeTargetCapacityRps;

    return {
      hour: h,
      label: `${String(h).padStart(2, "0")}:00`,
      trafficRps: round2(trafficRps),
      requiredInstances,
      actualInstances,
      fixedInstances: peakInstanceRequirement,
      actualCapacityRps,
      safeTargetCapacityRps,
      fixedCapacityRps,
      elasticHourlyCostInr: round2(actualInstances * spec.hourlyRateInr),
      fixedHourlyCostInr,
      slaBreach,
      targetUtilizationExceeded,
      scaleEvent: scaleEvents[h],
    };
  });

  const totalElasticInstanceHours = timeline.reduce((s, p) => s + p.actualInstances, 0);
  const totalFixedInstanceHours = peakInstanceRequirement * 24;

  const fixedDailyCostInr = round2(totalFixedInstanceHours * spec.hourlyRateInr);
  const elasticDailyCostInr = round2(
    timeline.reduce((s, p) => s + p.elasticHourlyCostInr, 0)
  );
  const fixedMonthlyCostInr = round2(fixedDailyCostInr * ABES_RATE_CARD.systemParameters.monthlyDays);
  const elasticMonthlyCostInr = round2(
    elasticDailyCostInr * ABES_RATE_CARD.systemParameters.monthlyDays
  );

  const dailySavingsInr = round2(fixedDailyCostInr - elasticDailyCostInr);
  const monthlySavingsInr = round2(fixedMonthlyCostInr - elasticMonthlyCostInr);

  const overProvisioningPct =
    totalFixedInstanceHours > 0
      ? round2(
          ((totalFixedInstanceHours - totalElasticInstanceHours) / totalFixedInstanceHours) *
            100
        )
      : 0;

  const slaBreachPoints = timeline.filter((p) => p.slaBreach);

  const scaleDownPolicyDescription =
    scaleDownPolicy === "immediate"
      ? "Immediate hourly scale-down: when required instances drop below active instances, excess capacity is released at the hour boundary (minimum 1 instance always preserved)."
      : "1-hour cooldown scale-down: excess instances remain active for 1 extra quiet hour before terminating, reducing thrashing at slightly higher cost.";

  const insights: string[] = [
    `Fixed peak provisioning holds ${peakInstanceRequirement} ${spec.label} instance(s) all 24 hours (${totalFixedInstanceHours} instance-hours/day), whereas elastic scaling uses ${totalElasticInstanceHours} instance-hours/day (${overProvisioningPct}% over-provisioning eliminated).`,
    `Elastic scaling reduces monthly compute expenditure from ₹${fixedMonthlyCostInr.toLocaleString("en-IN")} to ₹${elasticMonthlyCostInr.toLocaleString("en-IN")}, saving ₹${monthlySavingsInr.toLocaleString("en-IN")}/month.`,
    slaBreachPoints.length > 0
      ? `1-hour scale-up delay caused ${slaBreachPoints.length} SLA breach hour(s) at ${slaBreachPoints
          .map((p) => p.label)
          .join(", ")} because newly requested instances only serve traffic in the next hour.`
      : "Zero SLA breaches detected: available capacity stayed above incoming traffic across all 24 hours.",
  ];

  return {
    instanceSpec: spec,
    parameters: {
      targetUtilization,
      minInstances,
      scaleUpDelayHours: 1,
      scaleDownPolicy,
      scaleDownPolicyDescription,
    },
    hourlyTrafficRps: input.hourlyTrafficRps,
    timeline,
    metrics: {
      peakTrafficRps,
      avgTrafficRps,
      peakInstanceRequirement,
      totalElasticInstanceHours,
      totalFixedInstanceHours,
      fixedDailyCostInr,
      elasticDailyCostInr,
      fixedMonthlyCostInr,
      elasticMonthlyCostInr,
      dailySavingsInr,
      monthlySavingsInr,
      overProvisioningPct,
      slaBreachHoursCount: slaBreachPoints.length,
      slaBreachHoursList: slaBreachPoints.map((p) => p.label),
    },
    insights,
  };
}
