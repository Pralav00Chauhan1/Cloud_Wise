import type {
  ComplianceLevel,
  DecisionWeights,
  DeploymentModelId,
  PricingOptionId,
  RegionId,
  ServiceModelId,
  TrafficPatternId,
  WorkloadInput,
} from "@/types/cloudwise";

export const CLOUD_CONFIG_VERSION = "2026.1-hackathon";

export interface ServiceModelSpec {
  id: ServiceModelId;
  name: string;
  shortTagline: string;
  description: string;
  examples: string[];
  vcpuHourlyUsd: number;
  memoryGbHourlyUsd: number;
  faasPerMillionRequestsUsd: number;
  faasPerGbSecondUsd: number;
  faasFreeRequestsMillions: number;
  faasFreeGbSeconds: number;
  basePlatformFeeMonthlyUsd: number;
  loadBalancerMonthlyUsd: number;
  monitoringPerResourceMonthlyUsd: number;
  managedDbMultiplier: number;
  minIdleProvisionRatio: number;
  autoscalingOverheadRatio: number;
  devopsHoursBase: number;
  devopsHoursPer10kUsers: number;
  setupWeeksBase: number;
  coldStartMs: number;
  baseScalability: number;
  baseOperationalSimplicity: number;
  baseControl: number;
  basePerformance: number;
  basePortability: number;
  color: string;
}

export const SERVICE_MODELS: Record<ServiceModelId, ServiceModelSpec> = {
  IaaS: {
    id: "IaaS",
    name: "Infrastructure as a Service",
    shortTagline: "Maximum control over VMs, OS, and networking",
    description:
      "Provision virtual machines, block storage, and VPC networking directly. Ideal for steady, predictable workloads or strict compliance environments.",
    examples: ["AWS EC2", "Azure VMs", "GCP Compute Engine"],
    vcpuHourlyUsd: 0.048,
    memoryGbHourlyUsd: 0.0064,
    faasPerMillionRequestsUsd: 0,
    faasPerGbSecondUsd: 0,
    faasFreeRequestsMillions: 0,
    faasFreeGbSeconds: 0,
    basePlatformFeeMonthlyUsd: 18,
    loadBalancerMonthlyUsd: 24,
    monitoringPerResourceMonthlyUsd: 14,
    managedDbMultiplier: 1.0,
    minIdleProvisionRatio: 0.72,
    autoscalingOverheadRatio: 1.24,
    devopsHoursBase: 26,
    devopsHoursPer10kUsers: 3.4,
    setupWeeksBase: 4.0,
    coldStartMs: 45,
    baseScalability: 64,
    baseOperationalSimplicity: 42,
    baseControl: 96,
    basePerformance: 88,
    basePortability: 84,
    color: "#1e3a8a",
  },
  PaaS: {
    id: "PaaS",
    name: "Platform as a Service",
    shortTagline: "Fastest delivery with managed runtime and CI/CD",
    description:
      "Deploy application code directly without managing servers, OS patches, or cluster orchestration. Strong default for lean startup teams.",
    examples: ["Vercel / Render", "AWS Elastic Beanstalk", "GCP App Engine"],
    vcpuHourlyUsd: 0.068,
    memoryGbHourlyUsd: 0.0092,
    faasPerMillionRequestsUsd: 0,
    faasPerGbSecondUsd: 0,
    faasFreeRequestsMillions: 0,
    faasFreeGbSeconds: 0,
    basePlatformFeeMonthlyUsd: 29,
    loadBalancerMonthlyUsd: 12,
    monitoringPerResourceMonthlyUsd: 9,
    managedDbMultiplier: 1.12,
    minIdleProvisionRatio: 0.45,
    autoscalingOverheadRatio: 1.12,
    devopsHoursBase: 8,
    devopsHoursPer10kUsers: 1.1,
    setupWeeksBase: 1.2,
    coldStartMs: 120,
    baseScalability: 82,
    baseOperationalSimplicity: 92,
    baseControl: 56,
    basePerformance: 82,
    basePortability: 62,
    color: "#2563eb",
  },
  CaaS: {
    id: "CaaS",
    name: "Containers as a Service",
    shortTagline: "Portable microservices orchestration with Kubernetes",
    description:
      "Run containerized services on managed Kubernetes or serverless container fleets. Balances operational efficiency, portability, and scale.",
    examples: ["AWS EKS / Fargate", "GCP GKE / Cloud Run", "Azure AKS"],
    vcpuHourlyUsd: 0.056,
    memoryGbHourlyUsd: 0.0074,
    faasPerMillionRequestsUsd: 0,
    faasPerGbSecondUsd: 0,
    faasFreeRequestsMillions: 0,
    faasFreeGbSeconds: 0,
    basePlatformFeeMonthlyUsd: 73,
    loadBalancerMonthlyUsd: 22,
    monitoringPerResourceMonthlyUsd: 12,
    managedDbMultiplier: 1.06,
    minIdleProvisionRatio: 0.35,
    autoscalingOverheadRatio: 1.1,
    devopsHoursBase: 18,
    devopsHoursPer10kUsers: 2.0,
    setupWeeksBase: 2.8,
    coldStartMs: 280,
    baseScalability: 92,
    baseOperationalSimplicity: 64,
    baseControl: 84,
    basePerformance: 86,
    basePortability: 96,
    color: "#0ea5e9",
  },
  FaaS: {
    id: "FaaS",
    name: "Serverless / Functions (FaaS)",
    shortTagline: "Scale-to-zero execution billed per invocation",
    description:
      "Pay strictly for request invocations and GB-seconds of execution. Eliminates idle compute spend for spiky, event-driven, or MVP traffic.",
    examples: ["AWS Lambda", "Cloudflare Workers", "GCP Cloud Functions"],
    vcpuHourlyUsd: 0.085,
    memoryGbHourlyUsd: 0.011,
    faasPerMillionRequestsUsd: 0.2,
    faasPerGbSecondUsd: 0.0000166667,
    faasFreeRequestsMillions: 1.0,
    faasFreeGbSeconds: 400000,
    basePlatformFeeMonthlyUsd: 5,
    loadBalancerMonthlyUsd: 8,
    monitoringPerResourceMonthlyUsd: 7,
    managedDbMultiplier: 1.18,
    minIdleProvisionRatio: 0.02,
    autoscalingOverheadRatio: 1.02,
    devopsHoursBase: 6,
    devopsHoursPer10kUsers: 0.8,
    setupWeeksBase: 1.0,
    coldStartMs: 650,
    baseScalability: 97,
    baseOperationalSimplicity: 88,
    baseControl: 38,
    basePerformance: 72,
    basePortability: 48,
    color: "#14b8a6",
  },
};

export const SHARED_RATE_CARD = {
  hoursPerMonth: 730,
  storagePerGbMonthlyUsd: 0.08,
  databasePerGbMonthlyUsd: 0.23,
  databaseBaseMonthlyUsd: 25,
  egressFreeTierGb: 100,
  egressPerGbUsd: 0.09,
  highAvailabilityMultiplier99_9: 1.25,
  highAvailabilityMultiplier99_95: 1.48,
  highAvailabilityMultiplier99_99: 1.85,
  securityBaselineMonthlyUsd: 22,
  devopsHourlyRateUsd: 45, // Startup blended engineering hourly cost
  complianceSecurityAddOns: {
    standard: 0,
    gdpr: 35,
    soc2: 140,
    hipaa: 290,
    "pci-dss": 340,
    "rbi-local": 210,
  } as Record<ComplianceLevel, number>,
};

export interface RegionSpec {
  id: RegionId;
  label: string;
  location: string;
  priceMultiplier: number;
  dataResidencyTag: string;
}

export const REGIONS: Record<RegionId, RegionSpec> = {
  "us-east-1": {
    id: "us-east-1",
    label: "US East (N. Virginia)",
    location: "North America",
    priceMultiplier: 1.0,
    dataResidencyTag: "US",
  },
  "us-west-2": {
    id: "us-west-2",
    label: "US West (Oregon)",
    location: "North America",
    priceMultiplier: 1.03,
    dataResidencyTag: "US",
  },
  "eu-west-1": {
    id: "eu-west-1",
    label: "Europe (Ireland)",
    location: "Europe",
    priceMultiplier: 1.09,
    dataResidencyTag: "EU / GDPR",
  },
  "ap-south-1": {
    id: "ap-south-1",
    label: "Asia Pacific (Mumbai)",
    location: "India",
    priceMultiplier: 0.96,
    dataResidencyTag: "India / DPDP / RBI",
  },
  "ap-southeast-1": {
    id: "ap-southeast-1",
    label: "Asia Pacific (Singapore)",
    location: "Southeast Asia",
    priceMultiplier: 1.12,
    dataResidencyTag: "APAC",
  },
};

export interface DeploymentSpec {
  id: DeploymentModelId;
  label: string;
  costMultiplier: number;
  complianceBonus: number;
  controlScore: number;
  opsComplexity: number;
  summary: string;
}

export const DEPLOYMENT_MODELS: Record<DeploymentModelId, DeploymentSpec> = {
  Public: {
    id: "Public",
    label: "Public Cloud",
    costMultiplier: 1.0,
    complianceBonus: 0,
    controlScore: 62,
    opsComplexity: 32,
    summary: "Lowest upfront cost, instant elastic capacity, ideal for startups.",
  },
  Hybrid: {
    id: "Hybrid",
    label: "Hybrid Cloud",
    costMultiplier: 1.32,
    complianceBonus: 18,
    controlScore: 86,
    opsComplexity: 74,
    summary: "Sensitive data stays private/on-prem while burst workloads use public cloud.",
  },
  Private: {
    id: "Private",
    label: "Private Cloud",
    costMultiplier: 1.65,
    complianceBonus: 26,
    controlScore: 98,
    opsComplexity: 88,
    summary: "Dedicated isolated infrastructure for strict sovereignty and predictable scale.",
  },
  "Multi-Cloud": {
    id: "Multi-Cloud",
    label: "Multi-Cloud",
    costMultiplier: 1.24,
    complianceBonus: 14,
    controlScore: 80,
    opsComplexity: 84,
    summary: "Distributes workloads across clouds to reduce lock-in and maximize resilience.",
  },
};

export interface PricingSpec {
  id: PricingOptionId;
  label: string;
  discountFactor: number;
  flexibilityScore: number;
  commitmentMonths: number;
  summary: string;
}

export const PRICING_OPTIONS: Record<PricingOptionId, PricingSpec> = {
  "On-Demand": {
    id: "On-Demand",
    label: "On-Demand",
    discountFactor: 1.0,
    flexibilityScore: 96,
    commitmentMonths: 0,
    summary: "No commitment; pay hourly or monthly as capacity changes.",
  },
  "Reserved-1yr": {
    id: "Reserved-1yr",
    label: "1-Year Reserved / Savings Plan",
    discountFactor: 0.69,
    flexibilityScore: 62,
    commitmentMonths: 12,
    summary: "~31% compute discount for steady baseline workloads with 1-year commit.",
  },
  "Reserved-3yr": {
    id: "Reserved-3yr",
    label: "3-Year Reserved / Committed Use",
    discountFactor: 0.48,
    flexibilityScore: 34,
    commitmentMonths: 36,
    summary: "~52% compute discount; best for mature, highly predictable workloads.",
  },
  "Spot-Mixed": {
    id: "Spot-Mixed",
    label: "Spot / Preemptible Mixed",
    discountFactor: 0.56,
    flexibilityScore: 78,
    commitmentMonths: 0,
    summary: "Mixes 60% spot capacity with 40% on-demand fallback for fault-tolerant jobs.",
  },
  "Serverless-PayPerUse": {
    id: "Serverless-PayPerUse",
    label: "Pay-Per-Invocation",
    discountFactor: 1.0,
    flexibilityScore: 100,
    commitmentMonths: 0,
    summary: "Billed purely per request and millisecond; free tier included.",
  },
};

export const DEFAULT_DECISION_WEIGHTS: DecisionWeights = {
  costEfficiency: 0.30,
  scalability: 0.18,
  operationalSimplicity: 0.20,
  complianceAndControl: 0.14,
  performanceAndLatency: 0.10,
  vendorPortability: 0.08,
};

export const TRAFFIC_PATTERN_PROFILES: Record<
  TrafficPatternId,
  { label: string; description: string; idleRatioDefault: number }
> = {
  steady: {
    label: "Steady 24/7",
    description: "Consistent traffic with minimal variance across hours.",
    idleRatioDefault: 12,
  },
  "business-hours": {
    label: "Business Hours",
    description: "High load from 9 AM to 7 PM, quiet overnight and weekends.",
    idleRatioDefault: 48,
  },
  spiky: {
    label: "Spiky / Flash Bursts",
    description: "Low baseline with sudden sharp spikes (marketing, drops, webhooks).",
    idleRatioDefault: 68,
  },
  seasonal: {
    label: "Seasonal Peaks",
    description: "Moderate base load with massive scheduled campaign surges.",
    idleRatioDefault: 42,
  },
  "unpredictable-viral": {
    label: "Unpredictable / Viral",
    description: "Rapid, unannounced surges requiring instant elastic scaling.",
    idleRatioDefault: 75,
  },
};

export const INDUSTRY_OPTIONS = [
  "SaaS / B2B",
  "FinTech",
  "E-Commerce",
  "EdTech",
  "HealthTech",
  "AI / ML Startup",
  "Logistics",
  "Media & Social",
  "Developer Tools",
] as const;

export const COMPLIANCE_OPTIONS: Array<{
  id: ComplianceLevel;
  label: string;
  description: string;
}> = [
  { id: "standard", label: "Standard Security", description: "TLS, IAM, basic backups" },
  { id: "gdpr", label: "GDPR", description: "EU data privacy & residency controls" },
  { id: "soc2", label: "SOC 2 Type II", description: "Enterprise audit logs & controls" },
  { id: "hipaa", label: "HIPAA", description: "Healthcare PHI isolation & encryption" },
  { id: "pci-dss", label: "PCI-DSS", description: "Payment card processing controls" },
  { id: "rbi-local", label: "RBI / India Localization", description: "Strict in-country banking data residency" },
];

export const WORKLOAD_PRESETS: Array<{
  id: string;
  label: string;
  badge: string;
  description: string;
  input: WorkloadInput;
}> = [
  {
    id: "saas-mvp",
    label: "B2B SaaS MVP",
    badge: "Lean Startup",
    description: "Small team shipping a web dashboard and API with moderate business-hours traffic.",
    input: {
      name: "B2B SaaS MVP Platform",
      description: "Early-stage CRM and workflow app targeting SMB customers.",
      industry: "SaaS / B2B",
      teamSize: 4,
      devopsExpertise: "beginner",
      monthlyActiveUsers: 12000,
      requestsPerMonthMillions: 8,
      avgExecutionTimeMs: 140,
      avgVcpuRequired: 2,
      avgMemoryGb: 4,
      storageGb: 120,
      databaseStorageGb: 40,
      monthlyEgressGb: 240,
      trafficPattern: "business-hours",
      peakToAvgRatio: 3.5,
      availabilityTargetPct: 99.9,
      latencyRequirement: "standard",
      complianceLevel: "standard",
      region: "us-east-1",
      monthlyGrowthRatePct: 18,
      horizonMonths: 12,
      monthlyBudgetUsd: 1200,
      customControlPreference: "low",
      multiCloudPreferred: false,
      workloadType: "web-app",
      expectedIdlePct: 50,
      statelessArchitecture: true,
    },
  },
  {
    id: "event-webhooks",
    label: "Event & Webhook Processor",
    badge: "Spiky Load",
    description: "Burst-heavy notification & webhook microservice that sits idle 75% of the day.",
    input: {
      name: "Real-Time Webhook Engine",
      description: "Asynchronous event ingestion, transforms, and third-party dispatches.",
      industry: "Developer Tools",
      teamSize: 5,
      devopsExpertise: "intermediate",
      monthlyActiveUsers: 45000,
      requestsPerMonthMillions: 22,
      avgExecutionTimeMs: 85,
      avgVcpuRequired: 3,
      avgMemoryGb: 4,
      storageGb: 80,
      databaseStorageGb: 25,
      monthlyEgressGb: 180,
      trafficPattern: "spiky",
      peakToAvgRatio: 12,
      availabilityTargetPct: 99.9,
      latencyRequirement: "standard",
      complianceLevel: "standard",
      region: "us-east-1",
      monthlyGrowthRatePct: 22,
      horizonMonths: 12,
      monthlyBudgetUsd: 900,
      customControlPreference: "low",
      multiCloudPreferred: false,
      workloadType: "event-driven",
      expectedIdlePct: 76,
      statelessArchitecture: true,
    },
  },
  {
    id: "fintech-core",
    label: "Regulated FinTech Core",
    badge: "Compliance",
    description: "High-trust payment ledger requiring PCI-DSS, India residency, and low latency.",
    input: {
      name: "FinTech Payments Ledger API",
      description: "Core UPI/card reconciliation and settlement platform.",
      industry: "FinTech",
      teamSize: 18,
      devopsExpertise: "advanced",
      monthlyActiveUsers: 220000,
      requestsPerMonthMillions: 180,
      avgExecutionTimeMs: 55,
      avgVcpuRequired: 16,
      avgMemoryGb: 64,
      storageGb: 1200,
      databaseStorageGb: 450,
      monthlyEgressGb: 1800,
      trafficPattern: "steady",
      peakToAvgRatio: 2.4,
      availabilityTargetPct: 99.99,
      latencyRequirement: "ultra-low",
      complianceLevel: "rbi-local",
      region: "ap-south-1",
      monthlyGrowthRatePct: 14,
      horizonMonths: 12,
      monthlyBudgetUsd: 8500,
      customControlPreference: "high",
      multiCloudPreferred: true,
      workloadType: "rest-api",
      expectedIdlePct: 10,
      statelessArchitecture: false,
    },
  },
  {
    id: "microservices-scale",
    label: "Multi-Service E-Commerce",
    badge: "Growth Scale",
    description: "Containerized checkout, catalog, and search fleet with seasonal flash sales.",
    input: {
      name: "E-Commerce Microservices Fleet",
      description: "Storefront APIs, inventory sync, and recommendation engine.",
      industry: "E-Commerce",
      teamSize: 12,
      devopsExpertise: "advanced",
      monthlyActiveUsers: 140000,
      requestsPerMonthMillions: 95,
      avgExecutionTimeMs: 110,
      avgVcpuRequired: 10,
      avgMemoryGb: 32,
      storageGb: 600,
      databaseStorageGb: 180,
      monthlyEgressGb: 1200,
      trafficPattern: "seasonal",
      peakToAvgRatio: 6.5,
      availabilityTargetPct: 99.95,
      latencyRequirement: "low",
      complianceLevel: "soc2",
      region: "ap-south-1",
      monthlyGrowthRatePct: 16,
      horizonMonths: 12,
      monthlyBudgetUsd: 4500,
      customControlPreference: "high",
      multiCloudPreferred: true,
      workloadType: "microservices",
      expectedIdlePct: 32,
      statelessArchitecture: true,
    },
  },
];

export const NAVIGATION_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard", group: "Overview" },
  { label: "Workload Advisor", href: "/advisor", icon: "SlidersHorizontal", group: "Advisor" },
  { label: "Recommendations", href: "/recommendations", icon: "Sparkles", group: "Advisor" },
  { label: "Cost Comparison", href: "/cost-comparison", icon: "BarChart3", group: "Analysis" },
  { label: "Elasticity Simulator", href: "/simulator", icon: "Activity", group: "Analysis" },
  { label: "Saved Scenarios", href: "/scenarios", icon: "FolderKanban", group: "Workspace" },
  { label: "Compare Scenarios", href: "/compare", icon: "GitCompareArrows", group: "Workspace" },
  { label: "How We Decide", href: "/methodology", icon: "BookOpenCheck", group: "Governance" },
  { label: "Reports", href: "/reports", icon: "FileBarChart2", group: "Governance" },
  { label: "Settings", href: "/settings", icon: "Settings", group: "System" },
] as const;

export const DEFAULT_WORKLOAD_INPUT: WorkloadInput = WORKLOAD_PRESETS[0].input;
