export type AbesOptionId =
  | "on-demand-iaas"
  | "reserved-iaas"
  | "paas"
  | "saas"
  | "on-premise";

export type IaasTierId = "small" | "medium" | "large";

export interface AbesCostInput {
  users: number;
  peakTrafficRps: number;
  /** 24 hourly load percentages (0..100) relative to peakTrafficRps. */
  trafficCurve24h: number[];
  storageGb: number;
  monthlyTransferOutGb: number;
}

export interface AbesCostComponents {
  computeInr: number;
  storageInr: number;
  transferInr: number;
  totalMonthlyInr: number;
}

export interface AbesOptionCostResult {
  id: AbesOptionId;
  label: string;
  shortLabel: string;
  pricingRuleSummary: string;
  color: string;
  feasible: boolean;
  infeasibilityReason: string | null;
  capacityRpsTotal: number | "Unlimited";
  effectiveCapacityRps: number | "Unlimited";
  requiredInstances: number;
  minInstances: number;
  maxInstances: number;
  avgInstances: number;
  selectedIaasTier: IaasTierId | null;
  selectedIaasTierLabel: string | null;
  unitRateSummary: string;
  components: AbesCostComponents;
  isCheapestFeasible: boolean;
}

export interface AbesCostAnalysisResult {
  rateCardName: string;
  currency: "INR";
  systemParameters: {
    monthlyDays: number;
    monthlyHours: number;
    targetUtilization: number;
    minInstances: number;
  };
  inputNormalized: AbesCostInput;
  options: AbesOptionCostResult[];
  cheapestFeasible: AbesOptionCostResult | null;
  highestFeasible: AbesOptionCostResult | null;
  savingsVsHighestFeasibleInr: number;
  paasHourlySchedule: Array<{
    hour: number;
    label: string;
    trafficRps: number;
    instances: number;
    hourlyCostInr: number;
  }>;
}
