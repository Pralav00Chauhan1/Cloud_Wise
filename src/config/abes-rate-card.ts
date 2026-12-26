import type { IaasTierId } from "../types/abes-cost.ts";

/**
 * Centralized ABES Cloud Rate Card & System Parameters.
 * Fictional rate card strictly for CloudWise (no AWS, Azure, or GCP pricing).
 */
export const ABES_RATE_CARD = {
  name: "ABES Cloud Standard Rate Card",
  currency: "INR" as const,
  systemParameters: {
    monthlyDays: 30,
    monthlyHours: 720,
    targetUtilization: 0.7,
    minInstances: 1,
  },
  iaasTiers: {
    small: {
      id: "small" as IaasTierId,
      label: "IaaS Small",
      hourlyRateInr: 4,
      capacityRps: 100,
      vcpu: 2,
      ramGb: 4,
    },
    medium: {
      id: "medium" as IaasTierId,
      label: "IaaS Medium",
      hourlyRateInr: 8,
      capacityRps: 200,
      vcpu: 4,
      ramGb: 8,
    },
    large: {
      id: "large" as IaasTierId,
      label: "IaaS Large",
      hourlyRateInr: 16,
      capacityRps: 400,
      vcpu: 8,
      ramGb: 16,
    },
  },
  reservedIaas: {
    discountMultiplier: 0.6, // 40% discount => On-demand rate × 0.60
    discountPct: 40,
  },
  paas: {
    hourlyRatePerInstanceInr: 6,
    capacityPerInstanceRps: 150,
  },
  saas: {
    monthlyPerUserInr: 150,
  },
  onPremise: {
    initialServerCostInr: 240000,
    amortizationMonths: 36,
    monthlyMaintenanceInr: 3000,
    capacityRps: 400,
    maxServers: 1,
  },
  storage: {
    perGbMonthInr: 2,
  },
  transferOut: {
    perGbInr: 5,
  },
} as const;
