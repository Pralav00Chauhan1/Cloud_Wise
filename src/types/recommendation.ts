import type { ApplicationTypeId } from "@/types/cloudwise";

export type CoreServiceModel = "IaaS" | "PaaS" | "SaaS";

export type CoreDeploymentModel =
  | "Public Cloud"
  | "Private Cloud"
  | "Hybrid Cloud"
  | "Community Cloud";

export interface RecommendationInput {
  users: number;
  applicationType: ApplicationTypeId;
  trafficCurve24h: number[]; // 24 hourly load values (0..100)
  storageGb: number;
  monthlyEgressGb: number;
  requiresOsControl: boolean;
  requiresCampusResidency: boolean;
  /** Optional: true when multiple colleges, departments, or partner organizations share the same cloud requirements. */
  sharedOrganizations?: boolean;
  /** Optional: true when the team builds custom server-side code rather than buying ready-made software. */
  customApplicationCode?: boolean;
}

export interface ComputedTrafficMetrics {
  peakLoadPct: number;
  avgLoadPct: number;
  minLoadPct: number;
  peakToAvgRatio: number;
  idleHoursCount: number;
  isSpiky: boolean;
  isSteady: boolean;
  isHighStorage: boolean;
  isHighEgress: boolean;
  isLargeUserBase: boolean;
}

export interface RuleMatchItem {
  ruleId: string;
  target: "Service Model" | "Deployment Model";
  title: string;
  matched: boolean;
  inputChecked: string;
  effectSummary: string;
  simpleExplanation: string;
}

export interface ServiceModelEvaluation {
  model: CoreServiceModel;
  fullName: string;
  score: number;
  eligible: boolean;
  shortReason: string;
  reasons: string[];
  benefits: string[];
  limitations: string[];
  examples: string[];
}

export interface DeploymentModelEvaluation {
  model: CoreDeploymentModel;
  score: number;
  eligible: boolean;
  shortReason: string;
  reasons: string[];
  benefits: string[];
  limitations: string[];
  idealFor: string;
}

export interface CloudRecommendationResult {
  engineVersion: string;
  inputsEvaluated: RecommendationInput;
  metrics: ComputedTrafficMetrics;
  recommendedServiceModel: CoreServiceModel;
  recommendedServiceFullName: string;
  recommendedDeploymentModel: CoreDeploymentModel;
  confidenceScore: number;
  confidenceLevel: "High" | "Moderate" | "Balanced";
  ruleMatchSummary: string;
  reasons: string[];
  benefits: string[];
  limitations: string[];
  alternativeServiceModels: ServiceModelEvaluation[];
  alternativeDeploymentModels: DeploymentModelEvaluation[];
  allServiceEvaluations: ServiceModelEvaluation[];
  allDeploymentEvaluations: DeploymentModelEvaluation[];
  ruleTraces: RuleMatchItem[];
  vivaSummary: string;
}
