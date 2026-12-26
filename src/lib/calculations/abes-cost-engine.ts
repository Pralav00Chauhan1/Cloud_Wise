import { ABES_RATE_CARD } from "../../config/abes-rate-card.ts";
import type {
  AbesCostAnalysisResult,
  AbesCostInput,
  AbesOptionCostResult,
  IaasTierId,
} from "../../types/abes-cost.ts";

export class AbesCostValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AbesCostValidationError";
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Required instances = Ceiling(traffic / (capacity × 0.70)), subject to minimum 1 instance.
 */
export function calculateRequiredInstances(
  trafficRps: number,
  capacityPerInstanceRps: number,
  targetUtilization = ABES_RATE_CARD.systemParameters.targetUtilization,
  minInstances = ABES_RATE_CARD.systemParameters.minInstances
): number {
  if (!Number.isFinite(trafficRps) || trafficRps < 0) {
    throw new AbesCostValidationError("Traffic RPS must be a non-negative finite number.");
  }
  if (!Number.isFinite(capacityPerInstanceRps) || capacityPerInstanceRps <= 0) {
    throw new AbesCostValidationError("Instance capacity must be a positive number.");
  }
  const effectiveCapacity = capacityPerInstanceRps * targetUtilization;
  const rawCount = Math.ceil(trafficRps / effectiveCapacity);
  return Math.max(minInstances, rawCount);
}

export function validateAbesCostInput(input: AbesCostInput): AbesCostInput {
  if (!input || typeof input !== "object") {
    throw new AbesCostValidationError("Cost calculation input is required.");
  }

  const fields: Array<[string, number]> = [
    ["users", input.users],
    ["peakTrafficRps", input.peakTrafficRps],
    ["storageGb", input.storageGb],
    ["monthlyTransferOutGb", input.monthlyTransferOutGb],
  ];

  for (const [name, val] of fields) {
    if (typeof val !== "number" || !Number.isFinite(val) || val < 0) {
      throw new AbesCostValidationError(`${name} must be a non-negative finite number.`);
    }
  }

  if (!Array.isArray(input.trafficCurve24h) || input.trafficCurve24h.length !== 24) {
    throw new AbesCostValidationError("trafficCurve24h must contain exactly 24 hourly numbers.");
  }

  const normalizedCurve = input.trafficCurve24h.map((v, idx) => {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 100) {
      throw new AbesCostValidationError(
        `trafficCurve24h[${idx}] must be a finite number between 0 and 100.`
      );
    }
    return v;
  });

  return {
    users: Math.floor(input.users),
    peakTrafficRps: input.peakTrafficRps,
    trafficCurve24h: normalizedCurve,
    storageGb: input.storageGb,
    monthlyTransferOutGb: input.monthlyTransferOutGb,
  };
}

function selectOptimalIaasTier(peakTrafficRps: number) {
  const tiers = Object.values(ABES_RATE_CARD.iaasTiers);
  const candidates = tiers.map((tier) => {
    const instances = calculateRequiredInstances(peakTrafficRps, tier.capacityRps);
    const hourlyCostInr = instances * tier.hourlyRateInr;
    return { tier, instances, hourlyCostInr };
  });

  // Pick lowest hourly cost; on tie, prefer fewer instances (larger tier) for simpler management
  candidates.sort((a, b) => {
    if (a.hourlyCostInr !== b.hourlyCostInr) return a.hourlyCostInr - b.hourlyCostInr;
    return a.instances - b.instances;
  });

  return candidates[0];
}

/**
 * Pure ABES Cloud 5-option cost calculation engine.
 * Guaranteed invariant: components.totalMonthlyInr === round2(computeInr + storageInr + transferInr).
 */
export function calculateAbesCloudCosts(rawInput: AbesCostInput): AbesCostAnalysisResult {
  const input = validateAbesCostInput(rawInput);
  const { monthlyDays, monthlyHours, targetUtilization, minInstances } =
    ABES_RATE_CARD.systemParameters;

  const storageInr = round2(input.storageGb * ABES_RATE_CARD.storage.perGbMonthInr);
  const transferInr = round2(input.monthlyTransferOutGb * ABES_RATE_CARD.transferOut.perGbInr);

  // Peak traffic derived from peakTrafficRps scaled by max curve point (or peakTrafficRps directly when curve has 100)
  const curveMax = Math.max(...input.trafficCurve24h);
  const effectivePeakRps = curveMax === 0 ? 0 : input.peakTrafficRps * (curveMax / 100);

  // 1. On-Demand IaaS (peak provisioning × 720 hours)
  const bestIaas = selectOptimalIaasTier(effectivePeakRps);
  const onDemandComputeInr = round2(bestIaas.instances * bestIaas.tier.hourlyRateInr * monthlyHours);
  const onDemandTotalInr = round2(onDemandComputeInr + storageInr + transferInr);
  const onDemandCapacityTotal = bestIaas.instances * bestIaas.tier.capacityRps;
  const onDemandEffectiveCap = round2(onDemandCapacityTotal * targetUtilization);

  const onDemandOption: AbesOptionCostResult = {
    id: "on-demand-iaas",
    label: "On-Demand IaaS",
    shortLabel: "On-Demand IaaS",
    pricingRuleSummary: `Peak provisioning (${bestIaas.instances} × ${bestIaas.tier.label}) × ${monthlyHours} hrs`,
    color: "#1e3a8a",
    feasible: onDemandEffectiveCap >= effectivePeakRps,
    infeasibilityReason: null,
    capacityRpsTotal: onDemandCapacityTotal,
    effectiveCapacityRps: onDemandEffectiveCap,
    requiredInstances: bestIaas.instances,
    minInstances: bestIaas.instances,
    maxInstances: bestIaas.instances,
    avgInstances: bestIaas.instances,
    selectedIaasTier: bestIaas.tier.id as IaasTierId,
    selectedIaasTierLabel: bestIaas.tier.label,
    unitRateSummary: `₹${bestIaas.tier.hourlyRateInr}/hr per instance (${bestIaas.tier.vcpu} vCPU, ${bestIaas.tier.ramGb} GB RAM)`,
    components: {
      computeInr: onDemandComputeInr,
      storageInr,
      transferInr,
      totalMonthlyInr: onDemandTotalInr,
    },
    isCheapestFeasible: false,
  };

  // 2. Reserved IaaS (40% discount => rate × 0.60, charged for all 720 hours)
  const reservedHourlyRate =
    bestIaas.tier.hourlyRateInr * ABES_RATE_CARD.reservedIaas.discountMultiplier;
  const reservedComputeInr = round2(bestIaas.instances * reservedHourlyRate * monthlyHours);
  const reservedTotalInr = round2(reservedComputeInr + storageInr + transferInr);

  const reservedOption: AbesOptionCostResult = {
    id: "reserved-iaas",
    label: "Reserved IaaS (40% Off)",
    shortLabel: "Reserved IaaS",
    pricingRuleSummary: `40% discount (₹${reservedHourlyRate.toFixed(2)}/hr) × ${bestIaas.instances} × ${monthlyHours} hrs`,
    color: "#2563eb",
    feasible: onDemandEffectiveCap >= effectivePeakRps,
    infeasibilityReason: null,
    capacityRpsTotal: onDemandCapacityTotal,
    effectiveCapacityRps: onDemandEffectiveCap,
    requiredInstances: bestIaas.instances,
    minInstances: bestIaas.instances,
    maxInstances: bestIaas.instances,
    avgInstances: bestIaas.instances,
    selectedIaasTier: bestIaas.tier.id as IaasTierId,
    selectedIaasTierLabel: bestIaas.tier.label,
    unitRateSummary: `₹${reservedHourlyRate.toFixed(2)}/hr (${ABES_RATE_CARD.reservedIaas.discountPct}% off ${bestIaas.tier.label})`,
    components: {
      computeInr: reservedComputeInr,
      storageInr,
      transferInr,
      totalMonthlyInr: reservedTotalInr,
    },
    isCheapestFeasible: false,
  };

  // 3. PaaS (hourly instance scaling from 24-hour traffic curve × 30 days)
  const paasHourlySchedule = input.trafficCurve24h.map((pct, hour) => {
    const trafficRps = round2((input.peakTrafficRps * pct) / 100);
    const instances = calculateRequiredInstances(
      trafficRps,
      ABES_RATE_CARD.paas.capacityPerInstanceRps
    );
    const hourlyCostInr = round2(instances * ABES_RATE_CARD.paas.hourlyRatePerInstanceInr);
    return {
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      trafficRps,
      instances,
      hourlyCostInr,
    };
  });

  const paasDailyComputeInr = paasHourlySchedule.reduce((sum, h) => sum + h.hourlyCostInr, 0);
  const paasComputeInr = round2(paasDailyComputeInr * monthlyDays);
  const paasTotalInr = round2(paasComputeInr + storageInr + transferInr);
  const paasMinInstances = Math.min(...paasHourlySchedule.map((h) => h.instances));
  const paasMaxInstances = Math.max(...paasHourlySchedule.map((h) => h.instances));
  const paasAvgInstances = round2(
    paasHourlySchedule.reduce((sum, h) => sum + h.instances, 0) / 24
  );
  const paasCapacityTotal = paasMaxInstances * ABES_RATE_CARD.paas.capacityPerInstanceRps;
  const paasEffectiveCap = round2(paasCapacityTotal * targetUtilization);

  const paasOption: AbesOptionCostResult = {
    id: "paas",
    label: "Platform as a Service (PaaS)",
    shortLabel: "PaaS",
    pricingRuleSummary: `Hourly elastic scaling (${paasMinInstances}–${paasMaxInstances} instances) × ${monthlyDays} days`,
    color: "#0ea5e9",
    feasible: paasEffectiveCap >= effectivePeakRps,
    infeasibilityReason: null,
    capacityRpsTotal: paasCapacityTotal,
    effectiveCapacityRps: paasEffectiveCap,
    requiredInstances: paasMaxInstances,
    minInstances: paasMinInstances,
    maxInstances: paasMaxInstances,
    avgInstances: paasAvgInstances,
    selectedIaasTier: null,
    selectedIaasTierLabel: null,
    unitRateSummary: `₹${ABES_RATE_CARD.paas.hourlyRatePerInstanceInr}/hr per instance (${ABES_RATE_CARD.paas.capacityPerInstanceRps} req/s)`,
    components: {
      computeInr: paasComputeInr,
      storageInr,
      transferInr,
      totalMonthlyInr: paasTotalInr,
    },
    isCheapestFeasible: false,
  };

  // 4. SaaS (₹150/user/month, unlimited capacity)
  const saasComputeInr = round2(input.users * ABES_RATE_CARD.saas.monthlyPerUserInr);
  const saasTotalInr = round2(saasComputeInr + storageInr + transferInr);

  const saasOption: AbesOptionCostResult = {
    id: "saas",
    label: "Software as a Service (SaaS)",
    shortLabel: "SaaS",
    pricingRuleSummary: `${input.users.toLocaleString("en-IN")} users × ₹${ABES_RATE_CARD.saas.monthlyPerUserInr}/user/mo`,
    color: "#14b8a6",
    feasible: true,
    infeasibilityReason: null,
    capacityRpsTotal: "Unlimited",
    effectiveCapacityRps: "Unlimited",
    requiredInstances: 1,
    minInstances: 1,
    maxInstances: 1,
    avgInstances: 1,
    selectedIaasTier: null,
    selectedIaasTierLabel: null,
    unitRateSummary: `₹${ABES_RATE_CARD.saas.monthlyPerUserInr}/user/month (Unlimited capacity)`,
    components: {
      computeInr: saasComputeInr,
      storageInr,
      transferInr,
      totalMonthlyInr: saasTotalInr,
    },
    isCheapestFeasible: false,
  };

  // 5. On-Premise (₹2,40,000 / 36 + ₹3,000 upkeep, fixed 400 req/s server capacity)
  const onPremAmortization =
    ABES_RATE_CARD.onPremise.initialServerCostInr / ABES_RATE_CARD.onPremise.amortizationMonths;
  const onPremComputeInr = round2(
    onPremAmortization + ABES_RATE_CARD.onPremise.monthlyMaintenanceInr
  );
  const onPremTotalInr = round2(onPremComputeInr + storageInr + transferInr);
  const onPremEffectiveCap = round2(
    ABES_RATE_CARD.onPremise.capacityRps * targetUtilization
  );
  const onPremRequiredServers = calculateRequiredInstances(
    effectivePeakRps,
    ABES_RATE_CARD.onPremise.capacityRps
  );
  const onPremFeasible = onPremRequiredServers <= ABES_RATE_CARD.onPremise.maxServers;

  const onPremiseOption: AbesOptionCostResult = {
    id: "on-premise",
    label: "On-Premise Server",
    shortLabel: "On-Premise",
    pricingRuleSummary: `₹2,40,000 / 36 mo + ₹3,000 upkeep (400 req/s max)`,
    color: "#64748b",
    feasible: onPremFeasible,
    infeasibilityReason: onPremFeasible
      ? null
      : `Peak traffic (${round2(effectivePeakRps)} req/s) exceeds 70% safe capacity (${onPremEffectiveCap} req/s) of a single 400 req/s on-premise server.`,
    capacityRpsTotal: ABES_RATE_CARD.onPremise.capacityRps,
    effectiveCapacityRps: onPremEffectiveCap,
    requiredInstances: onPremRequiredServers,
    minInstances: 1,
    maxInstances: 1,
    avgInstances: 1,
    selectedIaasTier: null,
    selectedIaasTierLabel: null,
    unitRateSummary: `₹${round2(onPremAmortization).toLocaleString("en-IN")}/mo amortized + ₹3,000/mo upkeep`,
    components: {
      computeInr: onPremComputeInr,
      storageInr,
      transferInr,
      totalMonthlyInr: onPremTotalInr,
    },
    isCheapestFeasible: false,
  };

  const options = [onDemandOption, reservedOption, paasOption, saasOption, onPremiseOption];

  // Never compare an infeasible option as the cheapest valid solution
  const feasibleOptions = options
    .filter((opt) => opt.feasible)
    .sort((a, b) => a.components.totalMonthlyInr - b.components.totalMonthlyInr);

  const cheapestFeasible = feasibleOptions[0] ?? null;
  const highestFeasible = feasibleOptions[feasibleOptions.length - 1] ?? null;

  const finalOptions = options.map((opt) => ({
    ...opt,
    isCheapestFeasible: Boolean(cheapestFeasible && opt.id === cheapestFeasible.id),
  }));

  const savingsVsHighestFeasibleInr =
    cheapestFeasible && highestFeasible
      ? round2(
          highestFeasible.components.totalMonthlyInr - cheapestFeasible.components.totalMonthlyInr
        )
      : 0;

  return {
    rateCardName: ABES_RATE_CARD.name,
    currency: ABES_RATE_CARD.currency,
    systemParameters: {
      monthlyDays,
      monthlyHours,
      targetUtilization,
      minInstances,
    },
    inputNormalized: input,
    options: finalOptions,
    cheapestFeasible: finalOptions.find((o) => o.isCheapestFeasible) ?? null,
    highestFeasible: highestFeasible
      ? finalOptions.find((o) => o.id === highestFeasible.id) ?? null
      : null,
    savingsVsHighestFeasibleInr,
    paasHourlySchedule,
  };
}
