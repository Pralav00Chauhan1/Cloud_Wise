export type ServiceModelId = "IaaS" | "PaaS" | "FaaS" | "CaaS";

export type DeploymentModelId = "Public" | "Hybrid" | "Private" | "Multi-Cloud";

export type PricingOptionId =
  | "On-Demand"
  | "Reserved-1yr"
  | "Reserved-3yr"
  | "Spot-Mixed"
  | "Serverless-PayPerUse";

export type RegionId =
  | "us-east-1"
  | "us-west-2"
  | "eu-west-1"
  | "ap-south-1"
  | "ap-southeast-1";

export type TrafficPatternId =
  | "steady"
  | "spiky"
  | "business-hours"
  | "seasonal"
  | "unpredictable-viral";

export type ComplianceLevel = "standard" | "gdpr" | "soc2" | "hipaa" | "pci-dss" | "rbi-local";

export type LatencyRequirement = "relaxed" | "standard" | "low" | "ultra-low";

export type TeamExpertise = "beginner" | "intermediate" | "advanced";

export type CurrencyCode = "USD" | "INR";

export interface DecisionWeights {
  costEfficiency: number;
  scalability: number;
  operationalSimplicity: number;
  complianceAndControl: number;
  performanceAndLatency: number;
  vendorPortability: number;
}

export interface WorkloadInput {
  name: string;
  description?: string;
  industry: string;
  teamSize: number;
  devopsExpertise: TeamExpertise;
  monthlyActiveUsers: number;
  requestsPerMonthMillions: number;
  avgExecutionTimeMs: number;
  avgVcpuRequired: number;
  avgMemoryGb: number;
  storageGb: number;
  databaseStorageGb: number;
  monthlyEgressGb: number;
  trafficPattern: TrafficPatternId;
  peakToAvgRatio: number;
  availabilityTargetPct: number;
  latencyRequirement: LatencyRequirement;
  complianceLevel: ComplianceLevel;
  region: RegionId;
  monthlyGrowthRatePct: number;
  horizonMonths: number;
  monthlyBudgetUsd: number;
  customControlPreference: "low" | "medium" | "high";
  multiCloudPreferred: boolean;
  workloadType:
    | "web-app"
    | "rest-api"
    | "event-driven"
    | "microservices"
    | "data-pipeline"
    | "ai-inference";
  expectedIdlePct: number;
  statelessArchitecture: boolean;
}

export interface CostBreakdown {
  compute: number;
  memory: number;
  storage: number;
  database: number;
  networkEgress: number;
  loadBalancingAndPlatform: number;
  monitoringAndSecurity: number;
  devopsLaborOverhead: number;
  totalMonthly: number;
  totalAnnual: number;
  projectedHorizonTotal: number;
}

export interface ModelEvaluation {
  model: ServiceModelId;
  deployment: DeploymentModelId;
  pricingOption: PricingOptionId;
  cost: CostBreakdown;
  utilizationEfficiencyPct: number;
  monthlyCostSeries: Array<{
    month: number;
    label: string;
    infraCost: number;
    opsCost: number;
    totalCost: number;
    users: number;
  }>;
  scores: {
    costEfficiency: number;
    scalability: number;
    operationalSimplicity: number;
    complianceAndControl: number;
    performanceAndLatency: number;
    vendorPortability: number;
    weightedTotal: number;
  };
  pros: string[];
  cons: string[];
  riskFlags: string[];
  estimatedColdStartMs: number;
  estimatedSetupWeeks: number;
  recommendedInstanceProfile: string;
}

export interface RecommendationFactor {
  criterion: keyof DecisionWeights;
  label: string;
  weight: number;
  winnerScore: number;
  runnerUpScore: number;
  delta: number;
  reason: string;
}

export interface AnalysisResult {
  generatedAt: string;
  region: RegionId;
  configVersion: string;
  weightsUsed: DecisionWeights;
  evaluations: ModelEvaluation[];
  recommended: ModelEvaluation;
  runnerUp: ModelEvaluation;
  highestCost: ModelEvaluation;
  confidenceScore: number;
  monthlySavingsVsRunnerUp: number;
  monthlySavingsVsHighest: number;
  annualSavingsVsHighest: number;
  savingsPercentageVsHighest: number;
  budgetStatus: "within-budget" | "near-limit" | "over-budget";
  budgetDeltaMonthly: number;
  rationale: string[];
  factorBreakdown: RecommendationFactor[];
  deploymentComparison: Array<{
    deployment: DeploymentModelId;
    estimatedMonthlyCost: number;
    complianceScore: number;
    controlScore: number;
    opsComplexity: number;
    fitScore: number;
    summary: string;
  }>;
  pricingComparison: Array<{
    pricing: PricingOptionId;
    estimatedMonthlyCost: number;
    discountPct: number;
    flexibilityScore: number;
    commitmentMonths: number;
    recommended: boolean;
    summary: string;
  }>;
  architectureBlueprint: {
    computeLayer: string;
    dataLayer: string;
    edgeAndNetwork: string;
    observability: string;
    scalingStrategy: string;
    securityBaseline: string;
  };
}

export interface ElasticitySimulationInput {
  scenarioName: string;
  workloadInput: WorkloadInput;
  durationHours: number;
  trafficPattern: TrafficPatternId;
  peakMultiplier: number;
  baseRps: number;
  autoScaleLatencySec: number;
  coldStartToleranceMs: number;
  burstWindowStartHour: number;
  burstDurationHours: number;
}

export interface ElasticityPoint {
  hour: number;
  label: string;
  rps: number;
  iaasInstances: number;
  caasReplicas: number;
  paasInstances: number;
  iaasCost: number;
  paasCost: number;
  caasCost: number;
  faasCost: number;
  iaasUtilizationPct: number;
  faasColdStartEvents: number;
  slaBreachRisk: number;
}

export interface ElasticitySimulationResult {
  generatedAt: string;
  input: ElasticitySimulationInput;
  timeline: ElasticityPoint[];
  totals: Record<
    ServiceModelId,
    {
      totalCost: number;
      avgUtilizationPct: number;
      peakCostPerHour: number;
      overProvisionedHours: number;
      slaBreachRiskAvg: number;
      estimatedMonthlyExtrapolated: number;
      coldStartEvents: number;
    }
  >;
  winner: ServiceModelId;
  savingsVsFixedIaas: number;
  savingsPctVsFixedIaas: number;
  insights: string[];
}

export interface ScenarioDTO {
  id: string;
  name: string;
  description: string | null;
  industry: string;
  teamSize: number;
  inputJson: WorkloadInput;
  recommendedModel: ServiceModelId;
  recommendedDeployment: DeploymentModelId;
  recommendedPricing: PricingOptionId;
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

export interface ApiErrorResponse {
  error: string;
  code: string;
  details?: unknown;
}

export interface DashboardSummaryDTO {
  databaseConnected: boolean;
  totalScenarios: number;
  totalSimulations: number;
  totalReports: number;
  avgMonthlyCost: number;
  totalIdentifiedAnnualSavings: number;
  avgConfidenceScore: number;
  modelDistribution: Array<{ model: ServiceModelId; count: number; percentage: number }>;
  recentScenarios: Array<{
    id: string;
    name: string;
    industry: string;
    recommendedModel: ServiceModelId;
    recommendedDeployment: DeploymentModelId;
    recommendedPricing: PricingOptionId;
    estimatedMonthlyCost: number;
    annualProjectedCost: number;
    savingsVsWorst: number;
    confidenceScore: number;
    createdAt: string;
  }>;
  industryBreakdown: Array<{ industry: string; count: number; avgMonthlyCost: number }>;
  costTrend: Array<{ date: string; avgCost: number; savings: number; count: number }>;
}
