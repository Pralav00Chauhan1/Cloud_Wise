import { COST_OPTIONS_CONFIG, HOUR_LABELS, REGIONS } from "@/config/cloud-pricing";
import { deriveWorkloadMetrics } from "@/lib/calculations/cloud-engine";
import type {
  ElasticityHourlyPoint,
  ElasticitySimulationInput,
  ElasticitySimulationResult,
} from "@/types/cloudwise";

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function runElasticitySimulation(
  input: ElasticitySimulationInput,
  generatedAt = "2026-01-01T00:00:00.000Z"
): ElasticitySimulationResult {
  const { workloadInput, peakMultiplier, spikeStartHour, spikeDurationHours, baselineBufferPct } =
    input;
  const metrics = deriveWorkloadMetrics(workloadInput);
  const regionMult = REGIONS[workloadInput.region].priceMultiplier;
  const curve = workloadInput.trafficCurve24h;

  const basePeakRps = Math.max(8, metrics.estimatedPeakRps);
  const peakFactor = Math.max(1, ...curve);

  const demandRpsByHour = curve.map((val, hour) => {
    const normalized = val / peakFactor;
    let rps = basePeakRps * normalized;
    const inSpike =
      hour >= spikeStartHour && hour < spikeStartHour + spikeDurationHours;
    const wrappedSpike =
      spikeStartHour + spikeDurationHours > 24 &&
      hour < (spikeStartHour + spikeDurationHours) % 24;
    if (inSpike || wrappedSpike) {
      rps *= peakMultiplier;
    }
    return round2(Math.max(1, rps));
  });

  const maxRps = Math.max(...demandRpsByHour);
  const avgRps = round2(demandRpsByHour.reduce((a, b) => a + b, 0) / 24);
  const fixedCapacityRps = round2(basePeakRps * (1 + baselineBufferPct / 100));

  // Hourly unit cost calibration per RPS unit based on rate card
  const rpsPerVcpu = 22;
  const onDemandSpec = COST_OPTIONS_CONFIG["on-demand-iaas"];
  const reservedSpec = COST_OPTIONS_CONFIG["reserved-iaas"];
  const paasSpec = COST_OPTIONS_CONFIG["paas"];
  const onPremSpec = COST_OPTIONS_CONFIG["on-premise"];

  const vcpuHourlyOnDemand =
    (onDemandSpec.vcpuHourlyUsd + 4 * onDemandSpec.memoryGbHourlyUsd) * regionMult;
  const vcpuHourlyReserved =
    (reservedSpec.vcpuHourlyUsd + 4 * reservedSpec.memoryGbHourlyUsd) * regionMult;
  const vcpuHourlyPaas =
    (paasSpec.vcpuHourlyUsd + 4 * paasSpec.memoryGbHourlyUsd) * regionMult;

  const onPremHourly = round2(
    (Math.ceil((fixedCapacityRps / rpsPerVcpu) * 1.2) *
      (onPremSpec.hardwareCapexPerVcpuUsd / onPremSpec.hardwareAmortizationMonths +
        onPremSpec.powerAndCoolingMonthlyPerVcpuUsd)) /
      730 +
      onPremSpec.basePlatformMonthlyUsd / 730
  );

  const reservedHourlyBase = round2(
    Math.ceil(fixedCapacityRps / rpsPerVcpu) * vcpuHourlyReserved +
      reservedSpec.basePlatformMonthlyUsd / 730
  );

  const lagPenalty = 1 + Math.min(0.25, input.autoScaleResponseMin * 0.012);

  const timeline: ElasticityHourlyPoint[] = demandRpsByHour.map((rps, hour) => {
    const elasticVcpu = Math.max(1, Math.ceil((rps / rpsPerVcpu) * lagPenalty));
    const fixedVcpu = Math.max(2, Math.ceil(fixedCapacityRps / rpsPerVcpu));
    const onDemandVcpu = Math.max(Math.ceil(fixedVcpu * 0.45), elasticVcpu);

    const onDemandIaasCost = round2(
      onDemandVcpu * vcpuHourlyOnDemand + onDemandSpec.basePlatformMonthlyUsd / 730
    );
    const burstOverflowVcpu = Math.max(0, Math.ceil((rps - fixedCapacityRps) / rpsPerVcpu));
    const reservedIaasCost = round2(
      reservedHourlyBase + burstOverflowVcpu * vcpuHourlyOnDemand
    );
    const paasCost = round2(
      Math.max(0.8, (rps / rpsPerVcpu) * lagPenalty) * vcpuHourlyPaas +
        paasSpec.basePlatformMonthlyUsd / 730
    );

    const elasticCapacityRps = round2(elasticVcpu * rpsPerVcpu);
    const underProvisioned = rps > fixedCapacityRps;
    const utilizationPct = round2(Math.min(100, (rps / Math.max(1, fixedCapacityRps)) * 100));
    const wasteRps = round2(Math.max(0, fixedCapacityRps - rps));

    return {
      hour,
      label: HOUR_LABELS[hour],
      demandRps: rps,
      loadPct: curve[hour],
      fixedCapacityRps,
      elasticCapacityRps,
      onDemandIaasCost,
      reservedIaasCost,
      paasCost,
      onPremiseCost: onPremHourly,
      utilizationPct,
      wasteRps,
      underProvisioned,
    };
  });

  const sumField = (key: keyof ElasticityHourlyPoint) =>
    round2(timeline.reduce((acc, p) => acc + Number(p[key]), 0));

  const fixedProvisionCost24h = round2(
    timeline.length *
      (Math.ceil(fixedCapacityRps / rpsPerVcpu) * vcpuHourlyOnDemand +
        onDemandSpec.basePlatformMonthlyUsd / 730)
  );
  const elasticPaasCost24h = sumField("paasCost");
  const onDemandIaasCost24h = sumField("onDemandIaasCost");
  const reservedIaasCost24h = sumField("reservedIaasCost");
  const onPremiseCost24h = sumField("onPremiseCost");

  const avgFixedUtilizationPct = round2(
    timeline.reduce((acc, p) => acc + p.utilizationPct, 0) / 24
  );
  const avgElasticUtilizationPct = round2(
    timeline.reduce(
      (acc, p) => acc + Math.min(100, (p.demandRps / Math.max(1, p.elasticCapacityRps)) * 100),
      0
    ) / 24
  );
  const underProvisionedHours = timeline.filter((p) => p.underProvisioned).length;
  const dailyWasteCostUsd = round2(
    Math.max(0, fixedProvisionCost24h * ((100 - avgFixedUtilizationPct) / 100) * 0.65)
  );

  const candidates = [
    { name: "PaaS Elastic Autoscaling", cost: elasticPaasCost24h },
    { name: "On-Demand IaaS ASG", cost: onDemandIaasCost24h },
    { name: "Reserved IaaS + Burst", cost: reservedIaasCost24h },
    { name: "On-Premise Fixed Rack", cost: onPremiseCost24h },
  ].sort((a, b) => a.cost - b.cost);

  const bestScalingOption = candidates[0].name;
  const monthlySavingsWithElasticity = round2(
    Math.max(0, (fixedProvisionCost24h - candidates[0].cost) * 30)
  );

  const insights: string[] = [
    `${bestScalingOption} achieved the lowest 24-hour simulated compute cost at $${candidates[0].cost.toFixed(2)}/day (saving ~$${monthlySavingsWithElasticity.toLocaleString()}/mo vs static peak provisioning).`,
    `During the ${spikeDurationHours}-hour surge starting at ${HOUR_LABELS[spikeStartHour]}, demand hit ${maxRps.toFixed(1)} RPS (${peakMultiplier}× multiplier). Fixed capacity would experience ${underProvisionedHours} under-provisioned hour(s).`,
    `Average utilization rose from ${avgFixedUtilizationPct}% (fixed capacity) to ${avgElasticUtilizationPct}% with elastic scaling, recovering ~$${dailyWasteCostUsd.toFixed(2)}/day in idle compute waste.`,
  ];

  return {
    generatedAt,
    input,
    timeline,
    summary: {
      peakRps: round2(maxRps),
      avgRps,
      totalRequests24h: Math.round(demandRpsByHour.reduce((a, b) => a + b * 3600, 0)),
      fixedProvisionCost24h,
      elasticPaasCost24h,
      onDemandIaasCost24h,
      reservedIaasCost24h,
      onPremiseCost24h,
      avgFixedUtilizationPct,
      avgElasticUtilizationPct,
      underProvisionedHours,
      dailyWasteCostUsd,
      monthlySavingsWithElasticity,
      bestScalingOption,
    },
    insights,
  };
}
