import {
  APPLICATION_PROFILE_META,
  DEPLOYMENT_MODEL_CATALOG,
  RECOMMENDATION_ENGINE_VERSION,
  RECOMMENDATION_THRESHOLDS,
  SCORING_POINTS,
  SERVICE_MODEL_CATALOG,
} from "../../config/recommendation-rules.ts";
import type {
  CloudRecommendationResult,
  ComputedTrafficMetrics,
  CoreDeploymentModel,
  CoreServiceModel,
  DeploymentModelEvaluation,
  RecommendationInput,
  RuleMatchItem,
  ServiceModelEvaluation,
} from "../../types/recommendation.ts";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeTrafficMetrics(input: RecommendationInput): ComputedTrafficMetrics {
  const curve = input.trafficCurve24h;
  const peakLoadPct = Math.max(...curve);
  const minLoadPct = Math.min(...curve);
  const avgLoadPct = curve.reduce((sum, val) => sum + val, 0) / curve.length;
  const peakToAvgRatio = peakLoadPct / Math.max(1, avgLoadPct);
  const idleHoursCount = curve.filter(
    (v) => v <= RECOMMENDATION_THRESHOLDS.idleLoadPctCutoff
  ).length;

  return {
    peakLoadPct: round1(peakLoadPct),
    avgLoadPct: round1(avgLoadPct),
    minLoadPct: round1(minLoadPct),
    peakToAvgRatio: round1(peakToAvgRatio),
    idleHoursCount,
    isSpiky: peakToAvgRatio >= RECOMMENDATION_THRESHOLDS.spikyPeakToAvgRatio,
    isSteady:
      peakToAvgRatio <= RECOMMENDATION_THRESHOLDS.steadyMaxPeakToAvgRatio &&
      avgLoadPct >= RECOMMENDATION_THRESHOLDS.steadyMinAvgLoadPct,
    isHighStorage: input.storageGb >= RECOMMENDATION_THRESHOLDS.highStorageGb,
    isHighEgress: input.monthlyEgressGb >= RECOMMENDATION_THRESHOLDS.highEgressGb,
    isLargeUserBase: input.users >= RECOMMENDATION_THRESHOLDS.largeUserBase,
  };
}

/**
 * Pure, deterministic CloudWise Intelligent Cloud Recommendation Engine.
 * Evaluates IaaS / PaaS / SaaS and Public / Private / Hybrid / Community Cloud
 * strictly from actual input values with zero randomness.
 */
export function evaluateCloudRecommendation(
  input: RecommendationInput
): CloudRecommendationResult {
  const appMeta = APPLICATION_PROFILE_META[input.applicationType];
  const metrics = computeTrafficMetrics(input);
  const sharedOrg = Boolean(input.sharedOrganizations);
  const customCode = input.customApplicationCode ?? appMeta.isCustomDynamicApp;
  const ruleTraces: RuleMatchItem[] = [];

  // Initialize deterministic scores and reason logs
  const serviceScores: Record<CoreServiceModel, number> = {
    IaaS: SERVICE_MODEL_CATALOG.IaaS.baseScore,
    PaaS: SERVICE_MODEL_CATALOG.PaaS.baseScore,
    SaaS: SERVICE_MODEL_CATALOG.SaaS.baseScore,
  };
  const serviceReasons: Record<CoreServiceModel, string[]> = {
    IaaS: [],
    PaaS: [],
    SaaS: [],
  };

  const deploymentScores: Record<CoreDeploymentModel, number> = {
    "Public Cloud": DEPLOYMENT_MODEL_CATALOG["Public Cloud"].baseScore,
    "Private Cloud": DEPLOYMENT_MODEL_CATALOG["Private Cloud"].baseScore,
    "Hybrid Cloud": DEPLOYMENT_MODEL_CATALOG["Hybrid Cloud"].baseScore,
    "Community Cloud": DEPLOYMENT_MODEL_CATALOG["Community Cloud"].baseScore,
  };
  const deploymentReasons: Record<CoreDeploymentModel, string[]> = {
    "Public Cloud": [],
    "Private Cloud": [],
    "Hybrid Cloud": [],
    "Community Cloud": [],
  };

  // =========================================================================
  // SERVICE MODEL RULES (IaaS / PaaS / SaaS)
  // =========================================================================

  // S1: OS-level control requirement -> strongly favors IaaS
  ruleTraces.push({
    ruleId: "S1",
    target: "Service Model",
    title: "OS-Level Control Requirement",
    matched: input.requiresOsControl,
    inputChecked: `requiresOsControl = ${input.requiresOsControl}`,
    effectSummary: input.requiresOsControl
      ? "IaaS +42, PaaS -32, SaaS disqualified (-50)"
      : "No OS lock — PaaS and SaaS remain fully eligible",
    simpleExplanation: input.requiresOsControl
      ? "Because you need direct control over the operating system (like installing custom drivers or root settings), IaaS is needed and SaaS cannot be used."
      : "Because you do not need to manage the operating system yourself, simpler options like PaaS or SaaS can save time and effort.",
  });
  if (input.requiresOsControl) {
    serviceScores.IaaS += SCORING_POINTS.service.osControlIaasBonus;
    serviceScores.PaaS += SCORING_POINTS.service.osControlPaasPenalty;
    serviceScores.SaaS += SCORING_POINTS.service.osControlSaasPenalty;
    serviceReasons.IaaS.push(
      "You need OS-level control, which only virtual machines in IaaS give you directly."
    );
    serviceReasons.PaaS.push(
      "PaaS hides the operating system, so it cannot satisfy strict OS-level customization needs."
    );
    serviceReasons.SaaS.push(
      "SaaS is locked by the vendor and does not allow OS-level access."
    );
  } else {
    serviceReasons.PaaS.push(
      "No OS-level access is required, so PaaS lets your team skip server patching and setup."
    );
  }

  // S2: Application Type (Ready-made SaaS vs Custom Application)
  const saasEligibleApp = appMeta.isReadyMadeSaasFriendly && !customCode;
  ruleTraces.push({
    ruleId: "S2",
    target: "Service Model",
    title: "Application Type Fit (Ready-Made vs Custom)",
    matched: true,
    inputChecked: `applicationType = ${input.applicationType}, customCode = ${customCode}`,
    effectSummary: saasEligibleApp
      ? "SaaS +36 (ready-to-use software matches well)"
      : "PaaS +24, SaaS -26 (custom application logic preferred)",
    simpleExplanation: saasEligibleApp
      ? `${appMeta.label} covers standard workflows (${appMeta.plainDescription}), so ready-made SaaS software fits naturally if no OS/campus lock blocks it.`
      : `${appMeta.label} relies on custom features (${appMeta.plainDescription}), so deploying your own code on PaaS or IaaS works much better than turnkey SaaS.`,
  });
  if (saasEligibleApp) {
    serviceScores.SaaS += SCORING_POINTS.service.saasAppFriendlyBonus;
    serviceReasons.SaaS.push(
      `${appMeta.label} is a standardized workload where ready-to-use software avoids building everything from scratch.`
    );
  } else {
    serviceScores.PaaS += SCORING_POINTS.service.customAppPaasBonus;
    serviceScores.SaaS += SCORING_POINTS.service.customAppSaasPenalty;
    serviceReasons.PaaS.push(
      `${appMeta.label} benefits from custom application code hosted on a managed platform that scales automatically.`
    );
  }
  if (customCode) {
    serviceScores.PaaS += SCORING_POINTS.service.customCodePaasBonus;
    serviceScores.SaaS += SCORING_POINTS.service.customCodeSaasPenalty;
  }

  // S3: Campus residency impact on service model (SaaS vendors rarely host inside campus)
  ruleTraces.push({
    ruleId: "S3",
    target: "Service Model",
    title: "Campus Data Residency Impact on Service Model",
    matched: input.requiresCampusResidency,
    inputChecked: `requiresCampusResidency = ${input.requiresCampusResidency}`,
    effectSummary: input.requiresCampusResidency
      ? "IaaS +12, SaaS -38 (vendor-hosted SaaS conflicts with campus-only data)"
      : "No campus lock restricting SaaS",
    simpleExplanation: input.requiresCampusResidency
      ? "Most SaaS apps store data on the vendor's outside cloud servers, so IaaS or controlled PaaS is safer when data must stay on campus."
      : "Without a campus-only storage rule, cloud-hosted SaaS, PaaS, and IaaS are all free to use.",
  });
  if (input.requiresCampusResidency) {
    serviceScores.IaaS += SCORING_POINTS.service.campusResidencyIaasBonus;
    serviceScores.SaaS += SCORING_POINTS.service.campusResidencySaasPenalty;
    serviceReasons.IaaS.push(
      "Campus data residency requires direct infrastructure control that IaaS supports cleanly."
    );
    serviceReasons.SaaS.push(
      "Standard SaaS keeps data on external vendor servers, conflicting with campus-only residency rules."
    );
  }

  // S4: 24-hour Traffic Curve Pattern (Spiky vs Steady)
  ruleTraces.push({
    ruleId: "S4",
    target: "Service Model",
    title: "24-Hour Traffic Pattern & Autoscaling",
    matched: metrics.isSpiky || metrics.isSteady,
    inputChecked: `peak=${metrics.peakLoadPct}%, avg=${metrics.avgLoadPct}%, peak/avg=${metrics.peakToAvgRatio}x`,
    effectSummary: metrics.isSpiky
      ? "Spiky traffic → PaaS +20, IaaS +6, SaaS -8"
      : metrics.isSteady
      ? "Steady traffic → IaaS +14, PaaS +6"
      : "Balanced daily curve → mild advantage to PaaS",
    simpleExplanation: metrics.isSpiky
      ? `Your traffic jumps sharply (${metrics.peakToAvgRatio}× higher at peak than average) with ${metrics.idleHoursCount} quiet hour(s). PaaS auto-scales up and down smoothly without manual server management.`
      : metrics.isSteady
      ? `Your traffic stays fairly steady across the 24 hours (${metrics.peakToAvgRatio}× peak/average). Predictable demand is easy to size on IaaS virtual machines.`
      : `Your traffic has normal daytime highs and mild dips (${metrics.peakToAvgRatio}× peak/average), keeping both PaaS and IaaS efficient.`,
  });
  if (metrics.isSpiky) {
    serviceScores.PaaS += SCORING_POINTS.service.spikyPaasBonus;
    serviceScores.IaaS += SCORING_POINTS.service.spikyIaasBonus;
    serviceScores.SaaS += SCORING_POINTS.service.spikySaasPenalty;
    serviceReasons.PaaS.push(
      `Your spiky 24-hour traffic (${metrics.peakToAvgRatio}× peak-to-average) works best with automatic scaling in PaaS.`
    );
  } else if (metrics.isSteady) {
    serviceScores.IaaS += SCORING_POINTS.service.steadyIaasBonus;
    serviceScores.PaaS += SCORING_POINTS.service.steadyPaasBonus;
    serviceReasons.IaaS.push(
      `Your steady traffic (${metrics.peakToAvgRatio}× peak-to-average) allows predictable, cost-effective VM sizing on IaaS.`
    );
  }

  // S5: User base scale & licensing effect
  const isSmallUserBase = input.users <= RECOMMENDATION_THRESHOLDS.smallOfficeUsersMax;
  ruleTraces.push({
    ruleId: "S5",
    target: "Service Model",
    title: "User Base Size & Licensing Scaling",
    matched: metrics.isLargeUserBase || isSmallUserBase,
    inputChecked: `users = ${input.users.toLocaleString()}`,
    effectSummary: metrics.isLargeUserBase
      ? "Large user base → IaaS +8, SaaS -18 (per-seat cost rises fast)"
      : isSmallUserBase
      ? "Small/medium user base → SaaS +14"
      : "Medium user base → neutral",
    simpleExplanation: metrics.isLargeUserBase
      ? `With ${input.users.toLocaleString()} users, paying a monthly SaaS fee per user gets expensive compared to running shared infrastructure on PaaS or IaaS.`
      : isSmallUserBase
      ? `With ${input.users.toLocaleString()} users, per-user SaaS pricing stays affordable and saves engineering time.`
      : `At ${input.users.toLocaleString()} users, user count does not heavily penalize any single service model.`,
  });
  if (metrics.isLargeUserBase) {
    serviceScores.IaaS += SCORING_POINTS.service.largeUsersIaasBonus;
    serviceScores.SaaS += SCORING_POINTS.service.largeUsersSaasPenalty;
    serviceReasons.IaaS.push(
      `Serving ${input.users.toLocaleString()} users is often cheaper on dedicated/scalable compute than per-seat SaaS plans.`
    );
  } else if (isSmallUserBase) {
    serviceScores.SaaS += SCORING_POINTS.service.smallUsersSaasBonus;
    serviceReasons.SaaS.push(
      `With ${input.users.toLocaleString()} users, turnkey SaaS subscriptions remain budget-friendly and simple to manage.`
    );
  }

  // S6: Storage & egress scale
  if (metrics.isHighStorage) {
    serviceScores.IaaS += SCORING_POINTS.service.highStorageIaasBonus;
    serviceReasons.IaaS.push(
      `Large storage requirement (${input.storageGb.toLocaleString()} GB) benefits from customizable block/volume options in IaaS.`
    );
  }
  if (metrics.isHighEgress) {
    serviceScores.PaaS += SCORING_POINTS.service.highEgressPaasBonus;
    serviceReasons.PaaS.push(
      `High monthly outbound data transfer (${input.monthlyEgressGb.toLocaleString()} GB) works well with built-in CDN/edge delivery on PaaS.`
    );
  }

  // =========================================================================
  // DEPLOYMENT MODEL RULES (Public / Private / Hybrid / Community)
  // =========================================================================

  // D1: Community Cloud for shared multi-organization requirements
  ruleTraces.push({
    ruleId: "D1",
    target: "Deployment Model",
    title: "Multi-Organization Shared Infrastructure (Community Cloud)",
    matched: sharedOrg,
    inputChecked: `sharedOrganizations = ${sharedOrg}`,
    effectSummary: sharedOrg
      ? "Community Cloud +54, Public -12, Private -10"
      : "Single organization — Community Cloud stays as an alternative",
    simpleExplanation: sharedOrg
      ? "Multiple colleges or organizations share the same system and compliance needs, so Community Cloud lets them pool costs and governance together."
      : "Because this workload serves a single startup or institution, a shared multi-organization Community Cloud is usually unnecessary.",
  });
  if (sharedOrg) {
    deploymentScores["Community Cloud"] += SCORING_POINTS.deployment.sharedOrgCommunityBonus;
    deploymentScores["Private Cloud"] += SCORING_POINTS.deployment.sharedOrgPrivatePenalty;
    deploymentScores["Public Cloud"] += SCORING_POINTS.deployment.sharedOrgPublicPenalty;
    deploymentReasons["Community Cloud"].push(
      "Multiple organizations share similar requirements, allowing costs and compliance controls to be split in a Community Cloud."
    );
  }

  // D2: Campus Data Residency -> Public vs Private/Hybrid
  ruleTraces.push({
    ruleId: "D2",
    target: "Deployment Model",
    title: "Campus Data Residency Constraint",
    matched: input.requiresCampusResidency,
    inputChecked: `requiresCampusResidency = ${input.requiresCampusResidency}`,
    effectSummary: input.requiresCampusResidency
      ? "Private +34, Hybrid +26, Community +14, Public -36"
      : "No campus restriction → Public Cloud +28",
    simpleExplanation: input.requiresCampusResidency
      ? "Data must remain under campus control, so pure Public Cloud is penalized. Private Cloud keeps everything on campus, while Hybrid keeps sensitive data local and bursts extra web traffic outside."
      : "There is no campus-only data restriction, so Public Cloud gives you the lowest upfront cost and fastest scaling.",
  });
  if (input.requiresCampusResidency) {
    deploymentScores["Public Cloud"] += SCORING_POINTS.deployment.residencyPublicPenalty;
    deploymentScores["Private Cloud"] += SCORING_POINTS.deployment.residencyPrivateBonus;
    deploymentScores["Hybrid Cloud"] += SCORING_POINTS.deployment.residencyHybridBonus;
    deploymentScores["Community Cloud"] += SCORING_POINTS.deployment.residencyCommunityBonus;
    deploymentReasons["Private Cloud"].push(
      "Campus data residency requires keeping sensitive servers and records strictly under institutional control."
    );
    deploymentReasons["Hybrid Cloud"].push(
      "Hybrid Cloud keeps sensitive campus records local while allowing non-sensitive traffic or peak bursts to run on public cloud."
    );
    deploymentReasons["Public Cloud"].push(
      "Pure Public Cloud stores data outside campus buildings, which conflicts with campus-only residency rules."
    );
  } else {
    deploymentScores["Public Cloud"] += SCORING_POINTS.deployment.noResidencyPublicBonus;
    deploymentScores["Private Cloud"] += SCORING_POINTS.deployment.noResidencyPrivatePenalty;
    deploymentScores["Hybrid Cloud"] += SCORING_POINTS.deployment.noResidencyHybridPenalty;
    deploymentReasons["Public Cloud"].push(
      "No campus-only data restriction applies, so Public Cloud delivers instant scalability with zero hardware upfront cost."
    );
  }

  // D3: Traffic Spikiness & High Egress on Deployment (favors Hybrid over pure Private when campus-locked)
  const needsBurst = metrics.isSpiky || metrics.isHighEgress;
  ruleTraces.push({
    ruleId: "D3",
    target: "Deployment Model",
    title: "Burst Capacity & Bandwidth Demand",
    matched: needsBurst,
    inputChecked: `peak/avg = ${metrics.peakToAvgRatio}x, egress = ${input.monthlyEgressGb} GB/mo`,
    effectSummary: needsBurst
      ? input.requiresCampusResidency
        ? "Hybrid +22/14 (burst safely to public cloud), Private penalized"
        : "Public +10/+10 for elastic bandwidth and scaling"
      : "Predictable load supports Private Cloud comfortably when campus-locked",
    simpleExplanation: needsBurst
      ? "Sharp traffic peaks or heavy data transfer out are hard for fixed campus servers to handle alone. Hybrid or Public Cloud absorbs bursts without buying idle hardware."
      : "Without extreme bursts or massive bandwidth needs, local Private Cloud servers stay predictable and well-utilized.",
  });
  if (metrics.isSpiky) {
    deploymentScores["Public Cloud"] += SCORING_POINTS.deployment.spikyPublicBonus;
    deploymentScores["Hybrid Cloud"] += SCORING_POINTS.deployment.spikyHybridBonus;
    deploymentScores["Private Cloud"] += SCORING_POINTS.deployment.spikyPrivatePenalty;
    if (input.requiresCampusResidency) {
      deploymentReasons["Hybrid Cloud"].push(
        `Your spiky ${metrics.peakToAvgRatio}× traffic curve can overflow into public cloud instead of overloading campus servers.`
      );
    }
  } else if (metrics.isSteady && input.requiresCampusResidency) {
    deploymentScores["Private Cloud"] += SCORING_POINTS.deployment.steadyPrivateBonus;
    deploymentReasons["Private Cloud"].push(
      `Steady 24-hour demand (${metrics.avgLoadPct}% avg) avoids the worst idle waste of fixed on-campus servers.`
    );
  }

  if (metrics.isHighEgress) {
    deploymentScores["Hybrid Cloud"] += SCORING_POINTS.deployment.highEgressHybridBonus;
    deploymentScores["Public Cloud"] += SCORING_POINTS.deployment.highEgressPublicBonus;
    deploymentScores["Private Cloud"] += SCORING_POINTS.deployment.highEgressPrivatePenalty;
    if (input.requiresCampusResidency) {
      deploymentReasons["Hybrid Cloud"].push(
        `High monthly transfer (${input.monthlyEgressGb.toLocaleString()} GB) benefits from offloading public static/API delivery to the cloud.`
      );
    }
  }

  if (input.requiresOsControl && input.requiresCampusResidency) {
    deploymentScores["Private Cloud"] += SCORING_POINTS.deployment.osControlPrivateBonus;
    deploymentReasons["Private Cloud"].push(
      "Needing both OS-level control and campus residency strongly favors full Private Cloud ownership."
    );
  }

  if (metrics.isLargeUserBase) {
    deploymentScores["Public Cloud"] += SCORING_POINTS.deployment.largeUsersPublicBonus;
    if (input.requiresCampusResidency) {
      deploymentScores["Hybrid Cloud"] += SCORING_POINTS.deployment.largeUsersHybridBonus;
    }
  }

  // Build final Service Model evaluation array
  const allServiceEvaluations: ServiceModelEvaluation[] = (
    ["IaaS", "PaaS", "SaaS"] as CoreServiceModel[]
  )
    .map((model) => {
      const cat = SERVICE_MODEL_CATALOG[model];
      const eligible =
        model === "SaaS" ? !input.requiresOsControl && !input.requiresCampusResidency : true;
      const finalScore = round1(clamp(serviceScores[model], 5, 100));
      const reasonsList =
        serviceReasons[model].length > 0
          ? serviceReasons[model]
          : [`${model} scored ${finalScore}/100 based on your workload size and traffic pattern.`];

      return {
        model,
        fullName: cat.fullName,
        score: finalScore,
        eligible,
        shortReason: reasonsList[0],
        reasons: reasonsList,
        benefits: cat.benefits,
        limitations: cat.limitations,
        examples: cat.examples,
      };
    })
    .sort((a, b) => b.score - a.score);

  // Build final Deployment Model evaluation array
  const allDeploymentEvaluations: DeploymentModelEvaluation[] = (
    ["Public Cloud", "Private Cloud", "Hybrid Cloud", "Community Cloud"] as CoreDeploymentModel[]
  )
    .map((model) => {
      const cat = DEPLOYMENT_MODEL_CATALOG[model];
      const eligible = model === "Public Cloud" ? !input.requiresCampusResidency : true;
      const finalScore = round1(clamp(deploymentScores[model], 5, 100));
      const reasonsList =
        deploymentReasons[model].length > 0
          ? deploymentReasons[model]
          : [`${model} scored ${finalScore}/100 based on residency, scaling, and sharing inputs.`];

      return {
        model,
        score: finalScore,
        eligible,
        shortReason: reasonsList[0],
        reasons: reasonsList,
        benefits: cat.benefits,
        limitations: cat.limitations,
        idealFor: cat.idealFor,
      };
    })
    .sort((a, b) => b.score - a.score);

  const bestService = allServiceEvaluations[0];
  const secondService = allServiceEvaluations[1];
  const bestDeployment = allDeploymentEvaluations[0];
  const secondDeployment = allDeploymentEvaluations[1];

  // Confidence strictly derived from deterministic score margins
  const serviceMargin = bestService.score - secondService.score;
  const deploymentMargin = bestDeployment.score - secondDeployment.score;
  const confidenceScore = round1(
    clamp(58 + serviceMargin * 0.9 + deploymentMargin * 0.65, 58, 98)
  );
  const confidenceLevel: "High" | "Moderate" | "Balanced" =
    confidenceScore >= 82 ? "High" : confidenceScore >= 70 ? "Moderate" : "Balanced";

  const matchedRuleCount = ruleTraces.filter((r) => r.matched).length;
  const ruleMatchSummary = `${matchedRuleCount} of ${ruleTraces.length} decision rules matched your workload inputs. ${bestService.model} led by ${round1(serviceMargin)} points over ${secondService.model}, and ${bestDeployment.model} led by ${round1(deploymentMargin)} points over ${secondDeployment.model}.`;

  const reasons = [
    ...bestService.reasons,
    ...bestDeployment.reasons.filter((r) => !bestService.reasons.includes(r)),
  ];

  const benefits = [
    ...bestService.benefits.slice(0, 2),
    ...bestDeployment.benefits.slice(0, 2),
  ];

  const limitations = [
    ...bestService.limitations.slice(0, 2),
    ...bestDeployment.limitations.slice(0, 2),
  ];

  const vivaSummary = `For our ${appMeta.label} workload with ${input.users.toLocaleString()} users, ${input.storageGb.toLocaleString()} GB storage, and ${input.monthlyEgressGb.toLocaleString()} GB monthly transfer, CloudWise recommends ${bestService.model} (${bestService.fullName}) deployed on a ${bestDeployment.model}. ${
    input.requiresOsControl
      ? "We picked IaaS because the app needs OS-level control. "
      : bestService.model === "SaaS"
      ? "We picked SaaS because it is ready-to-use software and needs no OS control or campus server lock. "
      : "We picked PaaS because no OS-level control is needed and it scales automatically for our traffic curve. "
  }${
    bestDeployment.model === "Community Cloud"
      ? "We chose Community Cloud because multiple organizations share the same system requirements and compliance rules."
      : bestDeployment.model === "Private Cloud"
      ? "We chose Private Cloud because sensitive data must stay under campus control and traffic is manageable locally."
      : bestDeployment.model === "Hybrid Cloud"
      ? "We chose Hybrid Cloud so sensitive records stay on campus while heavy spikes or high data transfer burst safely to the public cloud."
      : "We chose Public Cloud because there is no campus-only data restriction, keeping upfront hardware cost zero."
  }`;

  return {
    engineVersion: RECOMMENDATION_ENGINE_VERSION,
    inputsEvaluated: input,
    metrics,
    recommendedServiceModel: bestService.model,
    recommendedServiceFullName: bestService.fullName,
    recommendedDeploymentModel: bestDeployment.model,
    confidenceScore,
    confidenceLevel,
    ruleMatchSummary,
    reasons,
    benefits,
    limitations,
    alternativeServiceModels: allServiceEvaluations.slice(1),
    alternativeDeploymentModels: allDeploymentEvaluations.slice(1),
    allServiceEvaluations,
    allDeploymentEvaluations,
    ruleTraces,
    vivaSummary,
  };
}
