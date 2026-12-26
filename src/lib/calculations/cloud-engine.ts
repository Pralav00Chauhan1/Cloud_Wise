import {
  CLOUD_CONFIG_VERSION,
  COST_OPTIONS_CONFIG,
  DEFAULT_DECISION_WEIGHTS,
  REGIONS,
  SHARED_PARAMETERS,
} from "@/config/cloud-pricing";
import type {
  AnalysisResult,
  CostOptionId,
  DecisionRuleTrace,
  DecisionWeights,
  DeploymentModelId,
  OptionEvaluation,
  WorkloadInput,
} from "@/types/cloudwise";

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function normalizeWeights(w?: Partial<DecisionWeights> | null): DecisionWeights {
  const merged: DecisionWeights = {
    costEfficiency: w?.costEfficiency ?? DEFAULT_DECISION_WEIGHTS.costEfficiency,
    scalability: w?.scalability ?? DEFAULT_DECISION_WEIGHTS.scalability,
    operationalSimplicity:
      w?.operationalSimplicity ?? DEFAULT_DECISION_WEIGHTS.operationalSimplicity,
    controlAndResidency: w?.controlAndResidency ?? DEFAULT_DECISION_WEIGHTS.controlAndResidency,
    reliability: w?.reliability ?? DEFAULT_DECISION_WEIGHTS.reliability,
  };
  const sum =
    merged.costEfficiency +
    merged.scalability +
    merged.operationalSimplicity +
    merged.controlAndResidency +
    merged.reliability;
  if (sum <= 0) return DEFAULT_DECISION_WEIGHTS;
  return {
    costEfficiency: merged.costEfficiency / sum,
    scalability: merged.scalability / sum,
    operationalSimplicity: merged.operationalSimplicity / sum,
    controlAndResidency: merged.controlAndResidency / sum,
    reliability: merged.reliability / sum,
  };
}

function getHaMultiplier(target: number): number {
  if (target >= 99.99) return SHARED_PARAMETERS.highAvailabilityMultipliers[99.99];
  if (target >= 99.95) return SHARED_PARAMETERS.highAvailabilityMultipliers[99.95];
  if (target >= 99.9) return SHARED_PARAMETERS.highAvailabilityMultipliers[99.9];
  return SHARED_PARAMETERS.highAvailabilityMultipliers[99.5];
}

export function deriveWorkloadMetrics(input: WorkloadInput) {
  const curve = input.trafficCurve24h.length === 24 ? input.trafficCurve24h : Array(24).fill(50);
  const peakLoadPct = Math.max(1, ...curve);
  const avgLoadPct = curve.reduce((a, b) => a + b, 0) / 24;
  const peakToAvgRatio = peakLoadPct / Math.max(1, avgLoadPct);
  const idleHoursCount = curve.filter((v) => v <= 20).length;

  const reqPerUserDay = SHARED_PARAMETERS.requestsPerActiveUserPerDay[input.applicationType];
  const dailyRequests = input.users * reqPerUserDay;
  const monthlyRequests = dailyRequests * 30;
  const estimatedPeakRps =
    (dailyRequests / 86400) * Math.max(1, peakToAvgRatio * 1.15);

  const computePer1k = SHARED_PARAMETERS.computeWeightPer1000Users[input.applicationType];
  const requiredVcpuPeak = Math.max(
    2,
    Math.ceil((input.users / 1000) * computePer1k * (peakLoadPct / 85))
  );
  const requiredRamGbPeak = requiredVcpuPeak * SHARED_PARAMETERS.memoryPerVcpuGb;

  return {
    peakLoadPct: round2(peakLoadPct),
    avgLoadPct: round2(avgLoadPct),
    peakToAvgRatio: round2(peakToAvgRatio),
    idleHoursCount,
    estimatedPeakRps: round2(estimatedPeakRps),
    estimatedMonthlyRequestsM: round2(monthlyRequests / 1_000_000),
    requiredVcpuPeak,
    requiredRamGbPeak,
  };
}

export function analyzeWorkload(
  input: WorkloadInput,
  customWeights?: Partial<DecisionWeights> | null,
  generatedAt = "2026-01-01T00:00:00.000Z"
): AnalysisResult {
  const weights = normalizeWeights(customWeights);
  const metrics = deriveWorkloadMetrics(input);
  const regionMult = REGIONS[input.region].priceMultiplier;
  const haMult = getHaMultiplier(input.availabilityTargetPct);

  const avgUtilizationFraction = clamp(metrics.avgLoadPct / 100, 0.15, 0.98);
  const osAddon = input.requiresOsControl ? SHARED_PARAMETERS.osHardeningAddonMonthlyUsd : 0;
  const residencyAddon = input.requiresCampusResidency
    ? SHARED_PARAMETERS.campusComplianceAddonMonthlyUsd
    : 0;

  const optionIds: CostOptionId[] = [
    "on-demand-iaas",
    "reserved-iaas",
    "paas",
    "saas",
    "on-premise",
  ];

  // First compute deterministic dollar breakdowns for all 5 options
  const rawEvaluations = optionIds.map((id) => {
    const spec = COST_OPTIONS_CONFIG[id];

    // Effective average vCPU billed per option
    let billedVcpu = metrics.requiredVcpuPeak;
    let billedRamGb = metrics.requiredRamGbPeak;
    if (id === "on-demand-iaas") {
      // Scales partially with traffic curve (still keeps 45% floor for warm VMs)
      const factor = clamp(0.45 + 0.55 * avgUtilizationFraction, 0.48, 1.0);
      billedVcpu = metrics.requiredVcpuPeak * factor;
      billedRamGb = metrics.requiredRamGbPeak * factor;
    } else if (id === "reserved-iaas") {
      // Committed steady floor + burst on-demand tail
      billedVcpu = metrics.requiredVcpuPeak * 0.9;
      billedRamGb = metrics.requiredRamGbPeak * 0.9;
    } else if (id === "paas") {
      // Better elastic right-sizing down to 25% floor
      const factor = clamp(0.25 + 0.72 * avgUtilizationFraction, 0.28, 0.98);
      billedVcpu = metrics.requiredVcpuPeak * factor;
      billedRamGb = metrics.requiredRamGbPeak * factor;
    }

    let compute = 0;
    let hardwareAmortizedMonthly = 0;
    let saasLicensing = 0;

    if (id === "on-premise") {
      // On-premise buys peak capacity + 25% growth headroom
      const provisionedVcpu = Math.ceil(metrics.requiredVcpuPeak * 1.25 * (haMult > 1.3 ? 1.5 : 1));
      hardwareAmortizedMonthly =
        ((provisionedVcpu * spec.hardwareCapexPerVcpuUsd) / spec.hardwareAmortizationMonths) *
        (haMult >= 1.7 ? 1.2 : 1);
      compute = provisionedVcpu * spec.powerAndCoolingMonthlyPerVcpuUsd;
    } else if (id === "saas") {
      const appFitMult = SHARED_PARAMETERS.saasSuitabilityMultiplier[input.applicationType];
      // Volume tier discount curve
      const volumeDiscount = input.users > 10000 ? 0.68 : input.users > 3000 ? 0.78 : input.users > 1000 ? 0.88 : 1.0;
      saasLicensing =
        input.users * spec.saasSeatMonthlyUsd * appFitMult * volumeDiscount * (haMult >= 1.7 ? 1.25 : 1);
    } else {
      compute =
        (billedVcpu * spec.vcpuHourlyUsd + billedRamGb * spec.memoryGbHourlyUsd) *
        SHARED_PARAMETERS.hoursPerMonth *
        regionMult *
        haMult;
      // Add burst On-Demand tail on Reserved IaaS when peak-to-avg is high
      if (id === "reserved-iaas" && metrics.peakToAvgRatio > 2.2) {
        const burstVcpu = metrics.requiredVcpuPeak * 0.25;
        compute +=
          burstVcpu *
          COST_OPTIONS_CONFIG["on-demand-iaas"].vcpuHourlyUsd *
          (SHARED_PARAMETERS.hoursPerMonth * 0.22) *
          regionMult;
      }
    }

    const storage = input.storageGb * spec.storagePerGbMonthlyUsd * (id === "on-premise" ? 1 : regionMult);
    const billableEgress = Math.max(0, input.monthlyEgressGb - spec.egressFreeTierGb);
    const networkEgress = billableEgress * spec.egressPerGbUsd * (id === "on-premise" ? 1 : regionMult);

    const databaseAndPlatform =
      spec.basePlatformMonthlyUsd +
      spec.databaseBaseMonthlyUsd * (id === "saas" ? 0 : 1) +
      (id === "saas" ? 0 : (input.users / 100) * spec.databasePerGbUsersFactor * 8);

    const securityAndCompliance =
      (id === "saas" ? 18 : SHARED_PARAMETERS.securityBaselineMonthlyUsd) +
      (id === "on-premise" ? 0 : residencyAddon) +
      (id === "on-premise" || id.includes("iaas") ? osAddon : 0);

    const operationsAndLabor =
      (spec.opsHoursMonthlyBase + (input.users / 1000) * spec.opsHoursPer1kUsers) *
      spec.opsHourlyRateUsd;

    const totalMonthly =
      compute +
      storage +
      networkEgress +
      databaseAndPlatform +
      securityAndCompliance +
      operationsAndLabor +
      hardwareAmortizedMonthly +
      saasLicensing;

    const utilizationEfficiencyPct =
      id === "paas"
        ? clamp(72 + metrics.avgLoadPct * 0.24, 55, 96)
        : id === "saas"
        ? 94
        : id === "on-demand-iaas"
        ? clamp(54 + metrics.avgLoadPct * 0.35, 42, 90)
        : id === "reserved-iaas"
        ? clamp(42 + (100 / Math.max(1, metrics.peakToAvgRatio)) * 0.55, 32, 92)
        : clamp(32 + (100 / Math.max(1, metrics.peakToAvgRatio)) * 0.45, 22, 82);

    // Multi-month growth projection curve
    const growth = input.growthRatePctMonthly / 100;
    const monthlySeries = Array.from({ length: input.horizonMonths }, (_, idx) => {
      const m = idx + 1;
      const growthMult = Math.pow(1 + growth, idx);
      // Fixed/committed tiers step less elastically initially, then jump at capacity steps
      const costScale =
        id === "on-premise"
          ? Math.ceil(growthMult / 1.45) * 1.0 + idx * 0.015
          : id === "reserved-iaas"
          ? 0.72 + 0.28 * Math.pow(growthMult, 0.88)
          : Math.pow(growthMult, id === "saas" ? 0.92 : 0.82);
      const monthCost = round2(totalMonthly * costScale);
      return {
        month: m,
        label: `M${m}`,
        cost: monthCost,
        users: Math.round(input.users * growthMult),
      };
    });

    const horizonTotal = round2(monthlySeries.reduce((sum, pt) => sum + pt.cost, 0));

    // Eligibility check
    let eligible = true;
    let ineligibilityReason: string | undefined;
    if (input.requiresOsControl && id === "saas") {
      eligible = false;
      ineligibilityReason = "SaaS does not provide OS/kernel-level access.";
    }
    if (input.requiresCampusResidency && id === "saas") {
      eligible = false;
      ineligibilityReason = "Standard multi-tenant SaaS cannot guarantee campus-local data residency.";
    }

    return {
      spec,
      eligible,
      ineligibilityReason,
      breakdown: {
        compute: round2(compute),
        storage: round2(storage),
        networkEgress: round2(networkEgress),
        databaseAndPlatform: round2(databaseAndPlatform),
        securityAndCompliance: round2(securityAndCompliance),
        operationsAndLabor: round2(operationsAndLabor),
        hardwareAmortizedMonthly: round2(hardwareAmortizedMonthly),
        saasLicensing: round2(saasLicensing),
        totalMonthly: round2(totalMonthly),
        totalAnnual: round2(totalMonthly * 12),
        horizonTotal,
      },
      utilizationEfficiencyPct: round2(utilizationEfficiencyPct),
      monthlySeries,
    };
  });

  const minCost = Math.min(...rawEvaluations.map((e) => e.breakdown.totalMonthly));
  const maxCost = Math.max(...rawEvaluations.map((e) => e.breakdown.totalMonthly));

  // Build explainable rule traces
  const isSpiky = metrics.peakToAvgRatio >= 2.1;
  const isSteady = metrics.peakToAvgRatio < 1.85 && metrics.avgLoadPct >= 42;
  const isSaasFriendly =
    (input.applicationType === "office-application" || input.applicationType === "college-erp") &&
    !input.requiresOsControl &&
    !input.requiresCampusResidency;

  const ruleTraces: DecisionRuleTrace[] = [
    {
      ruleId: "R1",
      title: "Campus Data Residency Constraint",
      triggered: input.requiresCampusResidency,
      impact: input.requiresCampusResidency ? "Strongly favors On-Premise" : "No campus lock",
      detail: input.requiresCampusResidency
        ? "Data must remain inside campus infrastructure; SaaS is disqualified and public cloud options include compliance overhead."
        : "Public cloud regions including Mumbai (ap-south-1) are eligible without local campus hosting mandates.",
    },
    {
      ruleId: "R2",
      title: "OS-Level Control Requirement",
      triggered: input.requiresOsControl,
      impact: input.requiresOsControl ? "Disqualifies SaaS, boosts IaaS/On-Prem" : "Managed tiers eligible",
      detail: input.requiresOsControl
        ? "Root/OS access requirement eliminates SaaS and lowers PaaS score because runtimes abstract the operating system."
        : "No kernel/OS customization needed; PaaS and SaaS remain fully eligible for maximum operational simplicity.",
    },
    {
      ruleId: "R3",
      title: "Traffic Spikiness & Elasticity Bonus",
      triggered: isSpiky,
      impact: isSpiky ? `Peak/Avg ${metrics.peakToAvgRatio}× boosts PaaS & On-Demand` : "Moderate variance",
      detail: isSpiky
        ? `High traffic variance (Peak ${metrics.peakLoadPct}% vs Avg ${metrics.avgLoadPct}%) rewards elastic autoscaling over static capacity.`
        : "Traffic curve variance is moderate, so fixed capacity tiers suffer less idle waste.",
    },
    {
      ruleId: "R4",
      title: "Steady-State Commitment Advantage",
      triggered: isSteady,
      impact: isSteady ? "Boosts Reserved IaaS (+14)" : "Elasticity preferred",
      detail: isSteady
        ? "Consistent baseline demand makes 1-Year Reserved IaaS financially attractive with minimal stranded capacity."
        : "High idle troughs limit the advantage of long-term VM capacity commitments.",
    },
    {
      ruleId: "R5",
      title: "Turnkey SaaS Suitability",
      triggered: isSaasFriendly,
      impact: isSaasFriendly ? "SaaS competitive" : "Custom stack preferred",
      detail: isSaasFriendly
        ? `${input.applicationType} workloads without OS/campus locks often achieve lowest maintenance cost via SaaS.`
        : "Custom application logic, residency, or OS-level requirements reduce turnkey SaaS fit.",
    },
  ];

  // Score all 5 options
  const evaluated: OptionEvaluation[] = rawEvaluations.map((raw) => {
    const id = raw.spec.id;
    const costRange = Math.max(1, maxCost - minCost);
    const costEfficiency = round2(clamp(100 - ((raw.breakdown.totalMonthly - minCost) / costRange) * 62, 20, 100));

    let scalability = raw.spec.baseScalability;
    if (isSpiky && (id === "paas" || id === "on-demand-iaas")) scalability += 6;
    if (isSpiky && (id === "reserved-iaas" || id === "on-premise")) scalability -= 14;
    if (input.growthRatePctMonthly >= 12 && id === "on-premise") scalability -= 12;

    let operationalSimplicity = raw.spec.baseSimplicity;
    if (isSaasFriendly && id === "saas") operationalSimplicity += 2;

    let controlAndResidency = raw.spec.baseControl;
    if (input.requiresCampusResidency) {
      if (id === "on-premise") controlAndResidency = 100;
      else if (id === "saas") controlAndResidency = 10;
      else controlAndResidency -= 34;
    }
    if (input.requiresOsControl) {
      if (id === "saas") controlAndResidency = 5;
      if (id === "paas") controlAndResidency -= 28;
    }

    let reliability = raw.spec.baseReliability;
    if (input.availabilityTargetPct >= 99.95 && id === "on-premise") reliability -= 12;
    if (isSteady && id === "reserved-iaas") reliability += 4;

    // Steady-state commitment tweak on cost score
    let effectiveCostScore = costEfficiency;
    if (isSteady && id === "reserved-iaas") effectiveCostScore = Math.min(100, effectiveCostScore + 10);

    const scores = {
      costEfficiency: round2(clamp(effectiveCostScore, 0, 100)),
      scalability: round2(clamp(scalability, 0, 100)),
      operationalSimplicity: round2(clamp(operationalSimplicity, 0, 100)),
      controlAndResidency: round2(clamp(controlAndResidency, 0, 100)),
      reliability: round2(clamp(reliability, 0, 100)),
      weightedTotal: 0,
    };

    const weighted =
      scores.costEfficiency * weights.costEfficiency +
      scores.scalability * weights.scalability +
      scores.operationalSimplicity * weights.operationalSimplicity +
      scores.controlAndResidency * weights.controlAndResidency +
      scores.reliability * weights.reliability;

    scores.weightedTotal = round2(raw.eligible ? weighted : Math.max(0, weighted - 45));

    const prosMap: Record<CostOptionId, string[]> = {
      "on-demand-iaas": [
        "Full OS, firewall, and kernel flexibility with zero commitment",
        "Elastic auto-scaling absorbs unexpected traffic spikes",
        "Smooth migration path from legacy campus/VM systems",
      ],
      "reserved-iaas": [
        "~35% compute discount vs On-Demand for steady baseline demand",
        "Full OS-level control and predictable annual budgeting",
        "Strong price-to-performance for mature 24/7 platforms",
      ],
      paas: [
        "Lowest engineering maintenance burden with managed scaling",
        "Zero OS patching and fastest deployment velocity (3–7 days)",
        "Optimal idle-hour efficiency for spiky startup workloads",
      ],
      saas: [
        "Fastest time-to-value (1–2 days) with minimal IT staff required",
        "Predictable per-user licensing and vendor-managed SLAs",
        "Eliminates compute, backup, and runtime engineering overhead",
      ],
      "on-premise": [
        "100% physical campus data sovereignty and regulatory control",
        "Zero external cloud egress surprises for LAN/intranet traffic",
        "Predictable hardware amortization for constant multi-year loads",
      ],
    };

    const consMap: Record<CostOptionId, string[]> = {
      "on-demand-iaas": [
        "Higher hourly compute rates than 1-year reserved capacity",
        "Requires DevOps staff for patching, scaling, and security hardening",
      ],
      "reserved-iaas": [
        "12-month financial lock-in even if startup demand pivots",
        "Wasted capacity during low-traffic overnight hours",
      ],
      paas: [
        "Limited OS/kernel-level customization options",
        "Higher per-vCPU unit rate at very large steady-state scale",
      ],
      saas: [
        "Low customization and zero underlying OS control",
        "Per-seat costs scale steeply for large consumer user bases",
      ],
      "on-premise": [
        "High upfront hardware CapEx and 6–12 week procurement lead time",
        "Difficult to scale rapidly during viral or seasonal surges",
      ],
    };

    return {
      id,
      label: raw.spec.label,
      shortLabel: raw.spec.shortLabel,
      serviceModel: raw.spec.serviceModel,
      deploymentModel: raw.spec.defaultDeployment,
      pricingTag: raw.spec.pricingTag,
      color: raw.spec.color,
      breakdown: raw.breakdown,
      utilizationEfficiencyPct: raw.utilizationEfficiencyPct,
      scores,
      monthlySeries: raw.monthlySeries,
      eligible: raw.eligible,
      ineligibilityReason: raw.ineligibilityReason,
      pros: prosMap[id],
      cons: consMap[id],
      highlights: [
        raw.spec.setupTimeLabel,
        `${raw.utilizationEfficiencyPct}% avg utilization`,
        raw.spec.commitmentMonths > 0 ? `${raw.spec.commitmentMonths}-mo term` : "No lock-in",
      ],
      setupTimeLabel: raw.spec.setupTimeLabel,
      recommendedStack: raw.spec.recommendedStack,
    };
  });

  const sortedByScore = [...evaluated].sort((a, b) => b.scores.weightedTotal - a.scores.weightedTotal);
  const recommended = sortedByScore[0];
  const runnerUp = sortedByScore[1];
  const highestCost = [...evaluated].sort((a, b) => b.breakdown.totalMonthly - a.breakdown.totalMonthly)[0];
  const onDemandOption = evaluated.find((e) => e.id === "on-demand-iaas") ?? recommended;

  const estimatedMonthlySavings = round2(
    Math.max(0, highestCost.breakdown.totalMonthly - recommended.breakdown.totalMonthly)
  );
  const estimatedAnnualSavings = round2(estimatedMonthlySavings * 12);
  const savingsPctVsHighest =
    highestCost.breakdown.totalMonthly > 0
      ? round2((estimatedMonthlySavings / highestCost.breakdown.totalMonthly) * 100)
      : 0;
  const savingsPctVsOnDemand =
    onDemandOption.breakdown.totalMonthly > 0
      ? round2(
          ((onDemandOption.breakdown.totalMonthly - recommended.breakdown.totalMonthly) /
            onDemandOption.breakdown.totalMonthly) *
            100
        )
      : 0;

  const scoreMargin = recommended.scores.weightedTotal - runnerUp.scores.weightedTotal;
  const confidenceScore = round2(clamp(68 + scoreMargin * 2.1, 62, 98));

  const budgetDeltaMonthly = round2(input.monthlyBudgetUsd - recommended.breakdown.totalMonthly);
  const budgetStatus =
    budgetDeltaMonthly < 0
      ? "over-budget"
      : budgetDeltaMonthly < input.monthlyBudgetUsd * 0.12
      ? "near-limit"
      : "within-budget";

  const deploymentModel: DeploymentModelId = input.requiresCampusResidency
    ? recommended.id === "on-premise"
      ? "On-Premise"
      : "Hybrid Cloud"
    : recommended.id === "on-premise"
    ? "On-Premise"
    : input.requiresOsControl && input.availabilityTargetPct >= 99.95
    ? "Private Cloud"
    : "Public Cloud";

  const rationale: string[] = [
    `${recommended.label} leads with a weighted decision score of ${recommended.scores.weightedTotal}/100 (${confidenceScore}% confidence), ahead of ${runnerUp.label} (${runnerUp.scores.weightedTotal}/100).`,
    `At ${input.users.toLocaleString()} users with a ${metrics.peakToAvgRatio}× peak-to-average traffic curve, estimated monthly TCO is $${recommended.breakdown.totalMonthly.toLocaleString()} — saving $${estimatedMonthlySavings.toLocaleString()}/mo (${savingsPctVsHighest}%) versus ${highestCost.label}.`,
  ];
  if (input.requiresCampusResidency) {
    rationale.push(
      `Campus data residency is enabled, making ${deploymentModel} essential to preserve local institutional governance.`
    );
  }
  if (input.requiresOsControl) {
    rationale.push(
      "OS-level control requirement disqualified turnkey SaaS and prioritized controllable compute layers."
    );
  }
  rationale.push(
    budgetStatus === "over-budget"
      ? `Warning: Recommended TCO exceeds your monthly budget by $${Math.abs(budgetDeltaMonthly).toLocaleString()}. Consider optimizing storage/egress or scaling in phases.`
      : `Fits comfortably within your $${input.monthlyBudgetUsd.toLocaleString()}/mo budget with $${budgetDeltaMonthly.toLocaleString()}/mo headroom.`
  );

  const deploymentAlternatives = (
    ["Public Cloud", "Hybrid Cloud", "Private Cloud", "On-Premise"] as DeploymentModelId[]
  ).map((model) => {
    let fitScore = 70;
    let note = "Balanced deployment option.";
    if (model === "Public Cloud") {
      fitScore = input.requiresCampusResidency ? 42 : 94;
      note = input.requiresCampusResidency
        ? "Requires careful DPDP/sovereignty review for campus datasets."
        : "Fastest elasticity, global reach, and lowest upfront CapEx.";
    } else if (model === "Hybrid Cloud") {
      fitScore = input.requiresCampusResidency ? 91 : 74;
      note = "Keeps sensitive records on campus while bursting peak web traffic to public cloud.";
    } else if (model === "Private Cloud") {
      fitScore = input.requiresOsControl ? 82 : 60;
      note = "Dedicated isolation with stronger compliance control at higher cost.";
    } else {
      fitScore = input.requiresCampusResidency ? 95 : 44;
      note = "Total local ownership and data residency, high CapEx and scaling lag.";
    }
    return { model, fitScore, note };
  });

  // Ensure recommended deployment is reflected on recommended object too
  const finalOptions = evaluated.map((opt) =>
    opt.id === recommended.id ? { ...opt, deploymentModel } : opt
  );
  const finalRecommended = finalOptions.find((o) => o.id === recommended.id) ?? recommended;

  return {
    generatedAt,
    configVersion: CLOUD_CONFIG_VERSION,
    inputSummary: metrics,
    weightsUsed: weights,
    options: finalOptions,
    recommended: finalRecommended,
    runnerUp,
    highestCost,
    estimatedMonthlySavings,
    estimatedAnnualSavings,
    savingsPctVsHighest,
    savingsPctVsOnDemand,
    confidenceScore,
    budgetStatus,
    budgetDeltaMonthly,
    rationale,
    ruleTraces,
    deploymentAdvice: {
      recommended: deploymentModel,
      reason: input.requiresCampusResidency
        ? "Campus residency mandate favors local control or hybrid data-plane separation."
        : "Public cloud delivers the best elasticity and lowest operational overhead for your profile.",
      alternatives: deploymentAlternatives.sort((a, b) => b.fitScore - a.fitScore),
    },
  };
}
