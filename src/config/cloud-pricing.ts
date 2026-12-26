import type {
  ApplicationTypeId,
  CostOptionId,
  DecisionWeights,
  RegionId,
  WorkloadInput,
} from "@/types/cloudwise";

export const CLOUD_CONFIG_VERSION = "2026.2";

export interface RateCardOptionSpec {
  id: CostOptionId;
  label: string;
  shortLabel: string;
  serviceModel: "IaaS" | "PaaS" | "SaaS" | "On-Premise";
  defaultDeployment: "Public Cloud" | "Hybrid Cloud" | "Private Cloud" | "On-Premise";
  pricingTag: string;
  color: string;
  vcpuHourlyUsd: number;
  memoryGbHourlyUsd: number;
  storagePerGbMonthlyUsd: number;
  egressPerGbUsd: number;
  egressFreeTierGb: number;
  basePlatformMonthlyUsd: number;
  databaseBaseMonthlyUsd: number;
  databasePerGbUsersFactor: number;
  saasSeatMonthlyUsd: number;
  opsHoursMonthlyBase: number;
  opsHoursPer1kUsers: number;
  opsHourlyRateUsd: number;
  hardwareCapexPerVcpuUsd: number;
  hardwareAmortizationMonths: number;
  powerAndCoolingMonthlyPerVcpuUsd: number;
  setupTimeLabel: string;
  recommendedStack: string;
  baseScalability: number;
  baseSimplicity: number;
  baseControl: number;
  baseReliability: number;
  commitmentMonths: number;
  discountPct: number;
  description: string;
}

export const COST_OPTIONS_CONFIG: Record<CostOptionId, RateCardOptionSpec> = {
  "on-demand-iaas": {
    id: "on-demand-iaas",
    label: "On-Demand IaaS",
    shortLabel: "On-Demand IaaS",
    serviceModel: "IaaS",
    defaultDeployment: "Public Cloud",
    pricingTag: "Pay-As-You-Go VMs",
    color: "#1e3a8a",
    vcpuHourlyUsd: 0.048,
    memoryGbHourlyUsd: 0.0064,
    storagePerGbMonthlyUsd: 0.08,
    egressPerGbUsd: 0.09,
    egressFreeTierGb: 100,
    basePlatformMonthlyUsd: 24, // VPC + Load Balancer
    databaseBaseMonthlyUsd: 28,
    databasePerGbUsersFactor: 0.025,
    saasSeatMonthlyUsd: 0,
    opsHoursMonthlyBase: 22,
    opsHoursPer1kUsers: 2.2,
    opsHourlyRateUsd: 40,
    hardwareCapexPerVcpuUsd: 0,
    hardwareAmortizationMonths: 36,
    powerAndCoolingMonthlyPerVcpuUsd: 0,
    setupTimeLabel: "2–4 weeks",
    recommendedStack: "AWS EC2 / Azure VMs + Auto Scaling Group + Managed RDS",
    baseScalability: 78,
    baseSimplicity: 48,
    baseControl: 92,
    baseReliability: 86,
    commitmentMonths: 0,
    discountPct: 0,
    description: "Zero commitment virtual machines with full OS and networking control. Ideal for elastic or transitional workloads needing kernel-level access.",
  },
  "reserved-iaas": {
    id: "reserved-iaas",
    label: "Reserved IaaS (1-Yr)",
    shortLabel: "Reserved IaaS",
    serviceModel: "IaaS",
    defaultDeployment: "Public Cloud",
    pricingTag: "1-Year Committed · ~35% Off",
    color: "#2563eb",
    vcpuHourlyUsd: 0.031,
    memoryGbHourlyUsd: 0.0042,
    storagePerGbMonthlyUsd: 0.075,
    egressPerGbUsd: 0.09,
    egressFreeTierGb: 100,
    basePlatformMonthlyUsd: 24,
    databaseBaseMonthlyUsd: 22,
    databasePerGbUsersFactor: 0.02,
    saasSeatMonthlyUsd: 0,
    opsHoursMonthlyBase: 20,
    opsHoursPer1kUsers: 1.9,
    opsHourlyRateUsd: 40,
    hardwareCapexPerVcpuUsd: 0,
    hardwareAmortizationMonths: 36,
    powerAndCoolingMonthlyPerVcpuUsd: 0,
    setupTimeLabel: "2–4 weeks",
    recommendedStack: "1-Yr Reserved EC2 / Azure Reservations + Burst ASG",
    baseScalability: 68,
    baseSimplicity: 52,
    baseControl: 92,
    baseReliability: 89,
    commitmentMonths: 12,
    discountPct: 35,
    description: "Committed 1-year VM capacity delivering major savings for steady, predictable 24/7 systems with sustained utilization.",
  },
  paas: {
    id: "paas",
    label: "Platform as a Service (PaaS)",
    shortLabel: "PaaS",
    serviceModel: "PaaS",
    defaultDeployment: "Public Cloud",
    pricingTag: "Managed Runtime & Autoscaling",
    color: "#0ea5e9",
    vcpuHourlyUsd: 0.062,
    memoryGbHourlyUsd: 0.0082,
    storagePerGbMonthlyUsd: 0.1,
    egressPerGbUsd: 0.085,
    egressFreeTierGb: 150,
    basePlatformMonthlyUsd: 19,
    databaseBaseMonthlyUsd: 35,
    databasePerGbUsersFactor: 0.03,
    saasSeatMonthlyUsd: 0,
    opsHoursMonthlyBase: 6,
    opsHoursPer1kUsers: 0.65,
    opsHourlyRateUsd: 40,
    hardwareCapexPerVcpuUsd: 0,
    hardwareAmortizationMonths: 36,
    powerAndCoolingMonthlyPerVcpuUsd: 0,
    setupTimeLabel: "3–7 days",
    recommendedStack: "Vercel / Cloud Run / Render / Elastic Beanstalk + Managed PostgreSQL",
    baseScalability: 92,
    baseSimplicity: 94,
    baseControl: 54,
    baseReliability: 90,
    commitmentMonths: 0,
    discountPct: 0,
    description: "Managed hosting with automatic scaling, zero OS patching, and rapid deployments. Often the lowest total cost of ownership for lean teams.",
  },
  saas: {
    id: "saas",
    label: "Software as a Service (SaaS)",
    shortLabel: "SaaS",
    serviceModel: "SaaS",
    defaultDeployment: "Public Cloud",
    pricingTag: "Per-User Subscription",
    color: "#14b8a6",
    vcpuHourlyUsd: 0,
    memoryGbHourlyUsd: 0,
    storagePerGbMonthlyUsd: 0.12,
    egressPerGbUsd: 0.0,
    egressFreeTierGb: 100000,
    basePlatformMonthlyUsd: 0,
    databaseBaseMonthlyUsd: 0,
    databasePerGbUsersFactor: 0,
    saasSeatMonthlyUsd: 1.45, // Blended effective active-user seat/licensing baseline
    opsHoursMonthlyBase: 2,
    opsHoursPer1kUsers: 0.25,
    opsHourlyRateUsd: 40,
    hardwareCapexPerVcpuUsd: 0,
    hardwareAmortizationMonths: 36,
    powerAndCoolingMonthlyPerVcpuUsd: 0,
    setupTimeLabel: "1–2 days",
    recommendedStack: "Turnkey SaaS Suite (e.g., Google Workspace / Zoho / Hosted ERP)",
    baseScalability: 95,
    baseSimplicity: 98,
    baseControl: 26,
    baseReliability: 93,
    commitmentMonths: 0,
    discountPct: 0,
    description: "Ready-to-use vendor-managed software billed per user. Fastest launch with near-zero maintenance, best for standardized office or ERP workflows.",
  },
  "on-premise": {
    id: "on-premise",
    label: "On-Premise Infrastructure",
    shortLabel: "On-Premise",
    serviceModel: "On-Premise",
    defaultDeployment: "On-Premise",
    pricingTag: "36-Mo Amortized CapEx + Power",
    color: "#64748b",
    vcpuHourlyUsd: 0,
    memoryGbHourlyUsd: 0,
    storagePerGbMonthlyUsd: 0.035,
    egressPerGbUsd: 0.015, // Local ISP transit
    egressFreeTierGb: 500,
    basePlatformMonthlyUsd: 210, // Rack, UPS, firewall, backup appliance amortized
    databaseBaseMonthlyUsd: 45,
    databasePerGbUsersFactor: 0.012,
    saasSeatMonthlyUsd: 0,
    opsHoursMonthlyBase: 36,
    opsHoursPer1kUsers: 2.8,
    opsHourlyRateUsd: 40,
    hardwareCapexPerVcpuUsd: 480,
    hardwareAmortizationMonths: 36,
    powerAndCoolingMonthlyPerVcpuUsd: 18,
    setupTimeLabel: "6–12 weeks",
    recommendedStack: "Campus Server Rack + Proxmox/VMware + Local SAN + Dual UPS",
    baseScalability: 38,
    baseSimplicity: 30,
    baseControl: 100,
    baseReliability: 74,
    commitmentMonths: 36,
    discountPct: 0,
    description: "Physical campus-hosted servers guaranteeing full data sovereignty and local control, offset by high upfront hardware CapEx and maintenance burden.",
  },
};

export const SHARED_PARAMETERS = {
  hoursPerMonth: 730,
  hoursPerDay: 24,
  securityBaselineMonthlyUsd: 28,
  campusComplianceAddonMonthlyUsd: 160,
  osHardeningAddonMonthlyUsd: 45,
  highAvailabilityMultipliers: {
    99.5: 1.0,
    99.9: 1.18,
    99.95: 1.38,
    99.99: 1.72,
  } as Record<number, number>,
  requestsPerActiveUserPerDay: {
    "college-erp": 42,
    "food-delivery": 88,
    "e-commerce": 65,
    "office-application": 35,
    "custom-web-api": 55,
  } as Record<ApplicationTypeId, number>,
  saasSuitabilityMultiplier: {
    "college-erp": 0.9,
    "food-delivery": 2.4, // Turnkey SaaS rarely fits custom delivery marketplaces
    "e-commerce": 1.35,
    "office-application": 0.62, // Very strong SaaS fit
    "custom-web-api": 2.2,
  } as Record<ApplicationTypeId, number>,
  computeWeightPer1000Users: {
    "college-erp": 1.4,
    "food-delivery": 2.6,
    "e-commerce": 2.2,
    "office-application": 0.95,
    "custom-web-api": 1.7,
  } as Record<ApplicationTypeId, number>,
  memoryPerVcpuGb: 4,
};

export interface RegionSpec {
  id: RegionId;
  label: string;
  location: string;
  priceMultiplier: number;
  residencyLabel: string;
}

export const REGIONS: Record<RegionId, RegionSpec> = {
  "ap-south-1": {
    id: "ap-south-1",
    label: "Asia Pacific (Mumbai)",
    location: "India",
    priceMultiplier: 0.96,
    residencyLabel: "India / DPDP",
  },
  "us-east-1": {
    id: "us-east-1",
    label: "US East (N. Virginia)",
    location: "North America",
    priceMultiplier: 1.0,
    residencyLabel: "United States",
  },
  "us-west-2": {
    id: "us-west-2",
    label: "US West (Oregon)",
    location: "North America",
    priceMultiplier: 1.03,
    residencyLabel: "United States",
  },
  "eu-west-1": {
    id: "eu-west-1",
    label: "Europe (Ireland)",
    location: "Europe",
    priceMultiplier: 1.09,
    residencyLabel: "EU / GDPR",
  },
  "ap-southeast-1": {
    id: "ap-southeast-1",
    label: "Asia Pacific (Singapore)",
    location: "Southeast Asia",
    priceMultiplier: 1.12,
    residencyLabel: "APAC",
  },
};

export const DEFAULT_DECISION_WEIGHTS: DecisionWeights = {
  costEfficiency: 0.32,
  scalability: 0.2,
  operationalSimplicity: 0.2,
  controlAndResidency: 0.16,
  reliability: 0.12,
};

export const APPLICATION_TYPES: Array<{
  id: ApplicationTypeId;
  label: string;
  description: string;
  saasCompatible: boolean;
}> = [
  {
    id: "college-erp",
    label: "College ERP",
    description: "Student portal, attendance, exams, LMS, fee payments",
    saasCompatible: true,
  },
  {
    id: "food-delivery",
    label: "Food Delivery",
    description: "Real-time ordering, rider tracking, surge meal peaks",
    saasCompatible: false,
  },
  {
    id: "e-commerce",
    label: "E-commerce",
    description: "Catalog, cart, checkout, flash-sale seasonal bursts",
    saasCompatible: true,
  },
  {
    id: "office-application",
    label: "Office Application",
    description: "Internal docs, email, HR, collaboration & reporting",
    saasCompatible: true,
  },
  {
    id: "custom-web-api",
    label: "Custom Web / API",
    description: "Startup SaaS platform, REST/GraphQL APIs & dashboards",
    saasCompatible: false,
  },
];

// Four exact predefined workload input templates
export const WORKLOAD_TEMPLATES: Array<{
  id: string;
  name: string;
  tagline: string;
  badge: string;
  input: WorkloadInput;
}> = [
  {
    id: "college-erp",
    name: "College ERP",
    tagline: "Campus-hours load with exam-day spikes and strict local residency.",
    badge: "Campus / Residency",
    input: {
      name: "ABES Campus ERP System",
      description: "Academic ERP managing admissions, attendance, timetables, exams, and library records.",
      applicationType: "college-erp",
      users: 4500,
      trafficCurve24h: [
        6, 5, 4, 4, 6, 12, 24, 45, 78, 92, 95, 86, 62, 82, 88, 76, 58, 36, 26, 22, 18, 14, 10, 7,
      ],
      storageGb: 650,
      monthlyEgressGb: 850,
      requiresOsControl: false,
      requiresCampusResidency: true,
      region: "ap-south-1",
      growthRatePctMonthly: 4,
      horizonMonths: 12,
      availabilityTargetPct: 99.9,
      monthlyBudgetUsd: 2600,
    },
  },
  {
    id: "food-delivery",
    name: "Food Delivery",
    tagline: "Sharp lunch & dinner surges with high real-time scalability needs.",
    badge: "Burst Traffic",
    input: {
      name: "CampusBites Food Delivery",
      description: "Live ordering, restaurant dispatch, courier GPS updates, and payment webhooks.",
      applicationType: "food-delivery",
      users: 12000,
      trafficCurve24h: [
        14, 8, 5, 4, 5, 8, 15, 28, 36, 40, 52, 88, 98, 84, 42, 32, 38, 62, 88, 100, 94, 72, 46, 25,
      ],
      storageGb: 480,
      monthlyEgressGb: 2400,
      requiresOsControl: false,
      requiresCampusResidency: false,
      region: "ap-south-1",
      growthRatePctMonthly: 18,
      horizonMonths: 12,
      availabilityTargetPct: 99.95,
      monthlyBudgetUsd: 3800,
    },
  },
  {
    id: "e-commerce",
    name: "E-commerce",
    tagline: "Evening shopping peaks, media egress, and flash-sale elasticity.",
    badge: "Elastic Scale",
    input: {
      name: "StyleGrid E-Commerce Store",
      description: "Multi-vendor storefront, catalog search, checkout, and order notifications.",
      applicationType: "e-commerce",
      users: 18000,
      trafficCurve24h: [
        18, 12, 8, 6, 8, 14, 22, 34, 48, 56, 62, 68, 72, 66, 60, 64, 74, 86, 94, 100, 96, 84, 58, 32,
      ],
      storageGb: 1200,
      monthlyEgressGb: 3600,
      requiresOsControl: false,
      requiresCampusResidency: false,
      region: "ap-south-1",
      growthRatePctMonthly: 14,
      horizonMonths: 12,
      availabilityTargetPct: 99.95,
      monthlyBudgetUsd: 4500,
    },
  },
  {
    id: "office-application",
    name: "Office Application",
    tagline: "Steady 9-to-6 internal productivity tools with low ops overhead.",
    badge: "SaaS-Friendly",
    input: {
      name: "Internal Office Suite",
      description: "Employee mail, docs, spreadsheets, ticketing, and HR attendance tools.",
      applicationType: "office-application",
      users: 600,
      trafficCurve24h: [
        3, 2, 2, 2, 3, 5, 10, 22, 64, 88, 92, 85, 52, 80, 90, 84, 68, 35, 14, 8, 6, 5, 4, 3,
      ],
      storageGb: 350,
      monthlyEgressGb: 320,
      requiresOsControl: false,
      requiresCampusResidency: false,
      region: "us-east-1",
      growthRatePctMonthly: 5,
      horizonMonths: 12,
      availabilityTargetPct: 99.9,
      monthlyBudgetUsd: 1500,
    },
  },
];

export const DEFAULT_WORKLOAD_INPUT: WorkloadInput = WORKLOAD_TEMPLATES[0].input;

export const HOUR_LABELS = Array.from({ length: 24 }, (_, i) =>
  `${String(i).padStart(2, "0")}:00`
);

// Exact 9 sidebar navigation items requested
export const NAVIGATION_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
  { label: "Workload Advisor", href: "/advisor", icon: "SlidersHorizontal" },
  { label: "Cost Comparison", href: "/cost-comparison", icon: "BarChart3" },
  { label: "Elasticity Simulator", href: "/simulator", icon: "Activity" },
  { label: "Saved Scenarios", href: "/scenarios", icon: "FolderKanban" },
  { label: "Compare Scenarios", href: "/compare", icon: "GitCompareArrows" },
  { label: "How We Decide", href: "/methodology", icon: "BookOpenCheck" },
  { label: "Reports", href: "/reports", icon: "FileBarChart2" },
  { label: "Settings", href: "/settings", icon: "Settings" },
] as const;

export const DECISION_RULES_DOC = [
  {
    id: "R1",
    title: "Campus Data Residency Constraint",
    category: "Compliance",
    condition: "requiresCampusResidency = true",
    effect: "Boosts On-Premise (+32 control score) and marks public multi-tenant options with residency risk warnings unless hosted in approved sovereign regions.",
  },
  {
    id: "R2",
    title: "OS-Level Control Requirement",
    category: "Architecture",
    condition: "requiresOsControl = true",
    effect: "Disqualifies SaaS and penalizes PaaS (-28 control score). Prioritizes On-Demand IaaS, Reserved IaaS, or On-Premise infrastructure.",
  },
  {
    id: "R3",
    title: "Traffic Spikiness & Elasticity Bonus",
    category: "Performance",
    condition: "peakToAvgRatio ≥ 2.4",
    effect: "Rewards PaaS and On-Demand IaaS for elastic autoscaling; penalizes fixed Reserved IaaS and On-Premise capacity due to idle over-provisioning.",
  },
  {
    id: "R4",
    title: "Steady-State Commitment Advantage",
    category: "Cost Optimization",
    condition: "peakToAvgRatio < 1.9 AND avgLoadPct ≥ 45%",
    effect: "Applies Reserved IaaS predictability bonus, rewarding ~35% 1-year committed compute discounts over On-Demand pricing.",
  },
  {
    id: "R5",
    title: "Office / Turnkey SaaS Affinity",
    category: "Simplicity",
    condition: "applicationType ∈ {office-application, college-erp} AND !requiresOsControl",
    effect: "Evaluates SaaS licensing competitiveness when custom backend code or kernel access is unnecessary.",
  },
  {
    id: "R6",
    title: "Total Cost of Ownership (TCO)",
    category: "Financial",
    condition: "Always active (default 32% weight)",
    effect: "Aggregates compute, memory, storage, egress, database, security/compliance add-ons, amortized hardware CapEx, and blended DevOps labor hours.",
  },
];
