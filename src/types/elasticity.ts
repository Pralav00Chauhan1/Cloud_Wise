export type ElasticityInstanceTypeId = "small-vm" | "medium-vm" | "large-vm" | "paas";

export type ScaleDownPolicy = "immediate" | "1h-cooldown";

export interface ElasticityEngineInput {
  instanceType: ElasticityInstanceTypeId;
  /** 24 hourly traffic values in requests per second (req/s). */
  hourlyTrafficRps: number[];
  scaleDownPolicy?: ScaleDownPolicy;
}

export interface ElasticityHourPoint {
  hour: number;
  label: string;
  trafficRps: number;
  requiredInstances: number;
  actualInstances: number;
  fixedInstances: number;
  actualCapacityRps: number;
  safeTargetCapacityRps: number;
  fixedCapacityRps: number;
  elasticHourlyCostInr: number;
  fixedHourlyCostInr: number;
  slaBreach: boolean;
  targetUtilizationExceeded: boolean;
  scaleEvent: "scale-up-pending" | "scale-up-active" | "scale-down" | "steady";
}

export interface ElasticityEngineMetrics {
  peakTrafficRps: number;
  avgTrafficRps: number;
  peakInstanceRequirement: number;
  totalElasticInstanceHours: number;
  totalFixedInstanceHours: number;
  fixedDailyCostInr: number;
  elasticDailyCostInr: number;
  fixedMonthlyCostInr: number;
  elasticMonthlyCostInr: number;
  dailySavingsInr: number;
  monthlySavingsInr: number;
  overProvisioningPct: number;
  slaBreachHoursCount: number;
  slaBreachHoursList: string[];
}

export interface ElasticityEngineResult {
  instanceSpec: {
    id: ElasticityInstanceTypeId;
    label: string;
    capacityRps: number;
    hourlyRateInr: number;
  };
  parameters: {
    targetUtilization: number;
    minInstances: number;
    scaleUpDelayHours: number;
    scaleDownPolicy: ScaleDownPolicy;
    scaleDownPolicyDescription: string;
  };
  hourlyTrafficRps: number[];
  timeline: ElasticityHourPoint[];
  metrics: ElasticityEngineMetrics;
  insights: string[];
}
