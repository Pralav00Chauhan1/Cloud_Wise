import { ABES_RATE_CARD } from "../../config/abes-rate-card.ts";
import {
  calculateRequiredInstances,
  validateAbesCostInput,
} from "./abes-cost-engine.ts";
import type { AbesCostInput, IaasTierId } from "../../types/abes-cost.ts";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface BreakEvenPoint {
  month: number;
  label: string;
  onPremiseCumulativeInr: number;
  cloudCumulativeInr: number;
  differenceInr: number;
}

export interface BreakEvenAnalysisResult {
  initialServerInvestmentInr: number;
  monthlyAmortizationInr: number;
  monthlyPowerAndMaintenanceInr: number;
  sharedStorageAndTransferMonthlyInr: number;
  onPremiseOngoingMonthlyInr: number;
  cloudMonthlyExpenditureInr: number;
  cloudOptionLabel: string;
  breakEvenMonth: number | null;
  breakEvenExactMonths: number | null;
  breaksEven: boolean;
  horizonMonths: number;
  onPremiseFeasible: boolean;
  summary: string;
  timeline: BreakEvenPoint[];
}

/**
 * Calculates the actual break-even point comparing On-Premise cumulative CapEx + OpEx
 * against a Cloud option's cumulative monthly expenditure.
 */
export function calculateOnPremiseBreakEven(params: {
  cloudMonthlyExpenditureInr: number;
  cloudOptionLabel: string;
  storageGb: number;
  monthlyTransferOutGb: number;
  onPremiseFeasible: boolean;
  horizonMonths?: number;
}): BreakEvenAnalysisResult {
  const horizonMonths = Math.max(12, Math.min(72, params.horizonMonths ?? 48));
  const initialServerInvestmentInr = ABES_RATE_CARD.onPremise.initialServerCostInr;
  const monthlyAmortizationInr = round2(
    initialServerInvestmentInr / ABES_RATE_CARD.onPremise.amortizationMonths
  );
  const monthlyPowerAndMaintenanceInr = ABES_RATE_CARD.onPremise.monthlyMaintenanceInr;
  const sharedStorageAndTransferMonthlyInr = round2(
    params.storageGb * ABES_RATE_CARD.storage.perGbMonthInr +
      params.monthlyTransferOutGb * ABES_RATE_CARD.transferOut.perGbInr
  );

  // Actual cash-flow monthly outlay for On-Premise after paying initial server CapEx
  const onPremiseOngoingMonthlyInr = round2(
    monthlyPowerAndMaintenanceInr + sharedStorageAndTransferMonthlyInr
  );
  const cloudMonthlyExpenditureInr = round2(params.cloudMonthlyExpenditureInr);

  const monthlyNetCloudExcess = cloudMonthlyExpenditureInr - onPremiseOngoingMonthlyInr;
  const breaksEven = monthlyNetCloudExcess > 0.01;
  const breakEvenExactMonths = breaksEven
    ? round2(initialServerInvestmentInr / monthlyNetCloudExcess)
    : null;
  const breakEvenMonth = breakEvenExactMonths !== null ? Math.ceil(breakEvenExactMonths) : null;

  const timeline: BreakEvenPoint[] = Array.from({ length: horizonMonths + 1 }, (_, month) => {
    const onPremCum = round2(initialServerInvestmentInr + month * onPremiseOngoingMonthlyInr);
    const cloudCum = round2(month * cloudMonthlyExpenditureInr);
    return {
      month,
      label: `M${month}`,
      onPremiseCumulativeInr: onPremCum,
      cloudCumulativeInr: cloudCum,
      differenceInr: round2(onPremCum - cloudCum),
    };
  });

  const summary = !breaksEven
    ? `${params.cloudOptionLabel} (${cloudMonthlyExpenditureInr.toLocaleString("en-IN")}/mo) is less than or equal to On-Premise ongoing maintenance + storage/transfer (${onPremiseOngoingMonthlyInr.toLocaleString("en-IN")}/mo), so On-Premise never breaks even.`
    : `With ₹${initialServerInvestmentInr.toLocaleString("en-IN")} upfront hardware cost, On-Premise breaks even against ${params.cloudOptionLabel} at Month ${breakEvenMonth} (${breakEvenExactMonths} months).`;

  return {
    initialServerInvestmentInr,
    monthlyAmortizationInr,
    monthlyPowerAndMaintenanceInr,
    sharedStorageAndTransferMonthlyInr,
    onPremiseOngoingMonthlyInr,
    cloudMonthlyExpenditureInr,
    cloudOptionLabel: params.cloudOptionLabel,
    breakEvenMonth,
    breakEvenExactMonths,
    breaksEven,
    horizonMonths,
    onPremiseFeasible: params.onPremiseFeasible,
    summary,
    timeline,
  };
}

export interface MixedPricingOptimizationResult {
  selectedTier: IaasTierId;
  selectedTierLabel: string;
  tierCapacityRps: number;
  reservedHourlyRateInr: number;
  onDemandHourlyRateInr: number;
  reservedInstanceCount: number;
  onDemandInstancesByHour: Array<{
    hour: number;
    label: string;
    trafficRps: number;
    requiredInstances: number;
    reservedInstances: number;
    onDemandInstances: number;
    hourlyCostInr: number;
  }>;
  reservedExpenditureInr: number;
  onDemandExpenditureInr: number;
  storageInr: number;
  transferInr: number;
  totalMonthlyExpenditureInr: number;
  pureOnDemandPeakMonthlyInr: number;
  pureOnDemandHourlyScaledMonthlyInr: number;
  savingsVsPureOnDemandPeakInr: number;
  savingsPctVsPureOnDemandPeak: number;
  savingsVsPureOnDemandScaledInr: number;
}

/**
 * Finds the lowest-cost feasible combination of Reserved IaaS (40% off, 720 hrs)
 * for base load plus On-Demand IaaS for hourly peak bursts.
 */
export function optimizeMixedIaasPricing(rawInput: AbesCostInput): MixedPricingOptimizationResult {
  const input = validateAbesCostInput(rawInput);
  const { monthlyDays, monthlyHours, targetUtilization, minInstances } =
    ABES_RATE_CARD.systemParameters;
  const discountMult = ABES_RATE_CARD.reservedIaas.discountMultiplier;

  const storageInr = round2(input.storageGb * ABES_RATE_CARD.storage.perGbMonthInr);
  const transferInr = round2(input.monthlyTransferOutGb * ABES_RATE_CARD.transferOut.perGbInr);
  const hourlyTrafficRps = input.trafficCurve24h.map((pct) =>
    round2((input.peakTrafficRps * pct) / 100)
  );

  let best: {
    tier: (typeof ABES_RATE_CARD.iaasTiers)[IaasTierId];
    reservedCount: number;
    requiredByHour: number[];
    onDemandByHour: number[];
    reservedComputeInr: number;
    onDemandComputeInr: number;
    totalComputeInr: number;
  } | null = null;

  for (const tier of Object.values(ABES_RATE_CARD.iaasTiers)) {
    const requiredByHour = hourlyTrafficRps.map((rps) =>
      calculateRequiredInstances(rps, tier.capacityRps, targetUtilization, minInstances)
    );
    const maxRequired = Math.max(...requiredByHour);
    const reservedRate = tier.hourlyRateInr * discountMult;

    for (let reservedCount = 0; reservedCount <= maxRequired; reservedCount++) {
      // Ensure at least minInstances (1) total active instances at every hour
      const onDemandByHour = requiredByHour.map((req) =>
        Math.max(0, Math.max(minInstances, req) - reservedCount)
      );

      const reservedComputeInr = round2(reservedCount * reservedRate * monthlyHours);
      const onDemandDailyInr = onDemandByHour.reduce(
        (sum, count) => sum + count * tier.hourlyRateInr,
        0
      );
      const onDemandComputeInr = round2(onDemandDailyInr * monthlyDays);
      const totalComputeInr = round2(reservedComputeInr + onDemandComputeInr);

      if (
        !best ||
        totalComputeInr < best.totalComputeInr ||
        (totalComputeInr === best.totalComputeInr && reservedCount < best.reservedCount)
      ) {
        best = {
          tier,
          reservedCount,
          requiredByHour,
          onDemandByHour,
          reservedComputeInr,
          onDemandComputeInr,
          totalComputeInr,
        };
      }
    }
  }

  const chosen = best!;
  const reservedRate = round2(chosen.tier.hourlyRateInr * discountMult);
  const totalMonthlyExpenditureInr = round2(chosen.totalComputeInr + storageInr + transferInr);

  // Baseline comparisons using same tier
  const peakReq = Math.max(...chosen.requiredByHour);
  const pureOnDemandPeakMonthlyInr = round2(
    peakReq * chosen.tier.hourlyRateInr * monthlyHours + storageInr + transferInr
  );
  const pureOnDemandScaledCompute = round2(
    chosen.requiredByHour.reduce((s, r) => s + r * chosen.tier.hourlyRateInr, 0) * monthlyDays
  );
  const pureOnDemandHourlyScaledMonthlyInr = round2(
    pureOnDemandScaledCompute + storageInr + transferInr
  );

  const savingsVsPureOnDemandPeakInr = round2(
    Math.max(0, pureOnDemandPeakMonthlyInr - totalMonthlyExpenditureInr)
  );
  const savingsPctVsPureOnDemandPeak =
    pureOnDemandPeakMonthlyInr > 0
      ? round2((savingsVsPureOnDemandPeakInr / pureOnDemandPeakMonthlyInr) * 100)
      : 0;
  const savingsVsPureOnDemandScaledInr = round2(
    Math.max(0, pureOnDemandHourlyScaledMonthlyInr - totalMonthlyExpenditureInr)
  );

  const onDemandInstancesByHour = hourlyTrafficRps.map((rps, h) => {
    const odCount = chosen.onDemandByHour[h];
    const hourlyCostInr = round2(
      chosen.reservedCount * reservedRate + odCount * chosen.tier.hourlyRateInr
    );
    return {
      hour: h,
      label: `${String(h).padStart(2, "0")}:00`,
      trafficRps: rps,
      requiredInstances: chosen.requiredByHour[h],
      reservedInstances: chosen.reservedCount,
      onDemandInstances: odCount,
      hourlyCostInr,
    };
  });

  return {
    selectedTier: chosen.tier.id,
    selectedTierLabel: chosen.tier.label,
    tierCapacityRps: chosen.tier.capacityRps,
    reservedHourlyRateInr: reservedRate,
    onDemandHourlyRateInr: chosen.tier.hourlyRateInr,
    reservedInstanceCount: chosen.reservedCount,
    onDemandInstancesByHour,
    reservedExpenditureInr: chosen.reservedComputeInr,
    onDemandExpenditureInr: chosen.onDemandComputeInr,
    storageInr,
    transferInr,
    totalMonthlyExpenditureInr,
    pureOnDemandPeakMonthlyInr,
    pureOnDemandHourlyScaledMonthlyInr,
    savingsVsPureOnDemandPeakInr,
    savingsPctVsPureOnDemandPeak,
    savingsVsPureOnDemandScaledInr,
  };
}
