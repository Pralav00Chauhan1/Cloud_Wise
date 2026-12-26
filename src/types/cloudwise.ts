export type CostOptionId =
  | "on-demand-iaas"
  | "reserved-iaas"
  | "paas"
  | "saas"
  | "on-premise";

export type ServiceModelId = "IaaS" | "PaaS" | "SaaS" | "On-Premise";

export type DeploymentModelId = "Public Cloud" | "Hybrid Cloud" | "Private Cloud" | "On-Premise";

export type ApplicationTypeId =
  | "college-erp"
  | "food-delivery"
  | "e-commerce"
  | "office-application"
  | "custom-web-api";

export type RegionId =
  | "ap-south-1"
  | "us-east-1"
  | "us-west-2"
  | "eu-west-1"
  | "ap-southeast-1";

export type CurrencyCode = "USD" | "INR";

export interface DecisionWeights {
  costEfficiency: number;
  scalability: number;
  operationalSimplicity: number;
  controlAndResidency: number;
  reliability: number;
}

export interface WorkloadInput {
  name: string;
  description?: string;
  applicationType: ApplicationTypeId;
  users: number;
  trafficCurve24h: number[]; // 24 hourly values (0..100 normalized intensity or relative % of peak)
  storageGb: number;
  monthlyEgressGb: number;
  requiresOsControl: boolean;
  requiresCampusResidency: boolean;
  region: RegionId;
  growthRatePctMonthly: number;
  horizonMonths: number;
  availabilityTargetPct: number;
  monthlyBudgetUsd: number;
}

export interface CostOptionBreakdown {
  compute: number;
  storage: number;
  networkEgress: number;
  databaseAndPlatform: number;
  securityAndCompliance: number;
  operationsAndLabor: number;
  hardwareAmortizedMonthly: number;
  saasLicensing: number;
  totalMonthly: number;
  totalAnnual: number;
  horizonTotal: number;
}

export interface OptionEvaluation {
  id: CostOptionId;
  label: string;
  shortLabel: string;
  serviceModel: ServiceModelId;
  deploymentModel: DeploymentModelId;
  pricingTag: string;
  color: string;
  breakdown: CostOptionBreakdown;
  utilizationEfficiencyPct: number;
  scores: {
    costEfficiency: number;
    scalability: number;
    operationalSimplicity: number;
    controlAndResidency: number;
    reliability: number;
    weightedTotal: number;
  };
  monthlySeries: Array<{
    month: number;
    label: string;
    cost: number;
    users: number;
  }>;
  eligible: boolean;
  ineligibilityReason?: string;
  pros: string[];
  cons: string[];
  highlights: string[];
  setupTimeLabel: string;
  recommendedStack: string;
}

export interface DecisionRuleTrace {
  ruleId: string;
  title: string;
  triggered: boolean;
  impact: string;
  detail: string;
}

export interface AnalysisResult {
  generatedAt: string;
  configVersion: string;
  inputSummary: {
    peakLoadPct: number;
    avgLoadPct: number;
    peakToAvgRatio: number;
    idleHoursCount: number;
    estimatedPeakRps: number;
    estimatedMonthlyRequestsM: number;
    requiredVcpuPeak: number;
    requiredRamGbPeak: number;
  };
  weightsUsed: DecisionWeights;
  options: OptionEvaluation[];
  recommended: OptionEvaluation;
  runnerUp: OptionEvaluation;
  highestCost: OptionEvaluation;
  estimatedMonthlySavings: number;
  estimatedAnnualSavings: number;
  savingsPctVsHighest: number;
  savingsPctVsOnDemand: number;
  confidenceScore: number;
  budgetStatus: "within-budget" | "near-limit" | "over-budget";
  budgetDeltaMonthly: number;
  rationale: string[];
  ruleTraces: DecisionRuleTrace[];
  deploymentAdvice: {
    recommended: DeploymentModelId;
    reason: string;
    alternatives: Array<{ model: DeploymentModelId; fitScore: number; note: string }>;
  };
}

export interface ElasticitySimulationInput {
  scenarioName: string;
  workloadInput: WorkloadInput;
  peakMultiplier: number;
  autoScaleResponseMin: number;
  spikeStartHour: number;
  spikeDurationHours: number;
  baselineBufferPct: number;
}

export interface ElasticityHourlyPoint {
  hour: number;
  label: string;
  demandRps: number;
  loadPct: number;
  fixedCapacityRps: number;
  elasticCapacityRps: number;
  onDemandIaasCost: number;
  reservedIaasCost: number;
  paasCost: number;
  onPremiseCost: number;
  utilizationPct: number;
  wasteRps: number;
  underProvisioned: boolean;
}

export interface ElasticitySimulationResult {
  generatedAt: string;
  input: ElasticitySimulationInput;
  timeline: ElasticityHourlyPoint[];
  summary: {
    peakRps: number;
    avgRps: number;
    totalRequests24h: number;
    fixedProvisionCost24h: number;
    elasticPaasCost24h: number;
    onDemandIaasCost24h: number;
    reservedIaasCost24h: number;
    onPremiseCost24h: number;
    avgFixedUtilizationPct: number;
    avgElasticUtilizationPct: number;
    underProvisionedHours: number;
    dailyWasteCostUsd: number;
    monthlySavingsWithElasticity: number;
    bestScalingOption: string;
  };
  insights: string[];
}

export interface ScenarioDTO {
  id: string;
  name: string;
  description: string | null;
  industry: string;
  teamSize: number;
  inputJson: WorkloadInput;
  trafficCurveJson?: number[];
  recommendationJson?: import("@/types/recommendation").CloudRecommendationResult;
  costBreakdownJson?: import("@/types/abes-cost").AbesCostAnalysisResult;
  elasticityJson?: import("@/types/elasticity").ElasticityEngineResult;
  recommendedModel: string;
  recommendedDeployment: string;
  recommendedPricing: string;
  estimatedMonthlyCost: number;
  annualProjectedCost: number;
  savingsVsWorst: number;
  confidenceScore: number;
  analysisJson: AnalysisResult;
  tags: string[];
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SystemSettingsDTO {
  id: string;
  organizationName: string;
  currency: CurrencyCode;
  exchangeRateToInr: number;
  defaultRegion: RegionId;
  defaultGrowthRatePct: number;
  customWeightsJson: Partial<DecisionWeights> | null;
  rateCardOverridesJson: Partial<Record<string, number>> | null;
  updatedAt: string;
}

export interface DashboardSummaryDTO {
  databaseConnected: boolean;
  totalScenarios: number;
  totalSimulations: number;
  totalReports: number;
  avgMonthlyCost: number;
  totalIdentifiedAnnualSavings: number;
  avgConfidenceScore: number;
  modelDistribution: Array<{ model: string; count: number; percentage: number }>;
  recentScenarios: Array<{
    id: string;
    name: string;
    industry: string;
    recommendedModel: string;
    recommendedDeployment: string;
    recommendedPricing: string;
    estimatedMonthlyCost: number;
    annualProjectedCost: number;
    savingsVsWorst: number;
    confidenceScore: number;
    createdAt: string;
  }>;
  monthlyOverview: Array<{
    month: string;
    onDemandIaas: number;
    reservedIaas: number;
    paas: number;
    saas: number;
    onPremise: number;
  }>;
}
