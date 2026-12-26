import type { ApplicationTypeId } from "@/types/cloudwise";
import type { CoreDeploymentModel, CoreServiceModel } from "@/types/recommendation";

export const RECOMMENDATION_ENGINE_VERSION = "2.0-viva";

export const RECOMMENDATION_THRESHOLDS = {
  spikyPeakToAvgRatio: 2.0,
  steadyMaxPeakToAvgRatio: 1.75,
  steadyMinAvgLoadPct: 45,
  highStorageGb: 1000,
  highEgressGb: 1500,
  largeUserBase: 5000,
  smallOfficeUsersMax: 1500,
  idleLoadPctCutoff: 25,
} as const;

export const APPLICATION_PROFILE_META: Record<
  ApplicationTypeId,
  {
    label: string;
    isReadyMadeSaasFriendly: boolean;
    isCustomDynamicApp: boolean;
    defaultMultiOrgShared: boolean;
    plainDescription: string;
  }
> = {
  "college-erp": {
    label: "College ERP",
    isReadyMadeSaasFriendly: true,
    isCustomDynamicApp: false,
    defaultMultiOrgShared: false,
    plainDescription: "student records, attendance, exams, timetable, and fees",
  },
  "food-delivery": {
    label: "Food Delivery",
    isReadyMadeSaasFriendly: false,
    isCustomDynamicApp: true,
    defaultMultiOrgShared: false,
    plainDescription: "real-time orders, live delivery tracking, and meal-time traffic bursts",
  },
  "e-commerce": {
    label: "E-commerce",
    isReadyMadeSaasFriendly: false,
    isCustomDynamicApp: true,
    defaultMultiOrgShared: false,
    plainDescription: "online catalog, shopping cart, payments, and sudden flash-sale spikes",
  },
  "office-application": {
    label: "Office Application",
    isReadyMadeSaasFriendly: true,
    isCustomDynamicApp: false,
    defaultMultiOrgShared: false,
    plainDescription: "email, documents, spreadsheets, HR, and daily team collaboration",
  },
  "custom-web-api": {
    label: "Custom Web / API",
    isReadyMadeSaasFriendly: false,
    isCustomDynamicApp: true,
    defaultMultiOrgShared: false,
    plainDescription: "custom software backend, REST APIs, and user dashboards",
  },
};

export const SERVICE_MODEL_CATALOG: Record<
  CoreServiceModel,
  {
    fullName: string;
    baseScore: number;
    benefits: string[];
    limitations: string[];
    examples: string[];
  }
> = {
  IaaS: {
    fullName: "Infrastructure as a Service",
    baseScore: 50,
    benefits: [
      "Gives full control over the operating system, installed packages, firewall, and networking.",
      "Easy to customize server hardware sizing or run specialized legacy software.",
      "Avoids heavy vendor lock-in because standard virtual machines can move between providers.",
    ],
    limitations: [
      "Requires a system admin or DevOps team to handle OS updates, security patches, and backups.",
      "Takes longer to set up and tune compared to PaaS or SaaS.",
      "Can waste money if virtual machines are left running during low-traffic night hours.",
    ],
    examples: ["AWS EC2", "Microsoft Azure Virtual Machines", "Google Compute Engine"],
  },
  PaaS: {
    fullName: "Platform as a Service",
    baseScore: 56,
    benefits: [
      "Developers only focus on writing application code; the cloud manages OS patches and servers.",
      "Built-in automatic scaling handles sudden lunch, dinner, or flash-sale traffic spikes smoothly.",
      "Much faster deployment and lower day-to-day maintenance cost for small teams.",
    ],
    limitations: [
      "No root/kernel access, so deep OS-level customization is not allowed.",
      "Applications may rely on provider-specific platform features (moderate vendor lock-in).",
      "Can become pricier per unit at very large, constant 24/7 scale compared to reserved VMs.",
    ],
    examples: ["Vercel", "Render", "AWS Elastic Beanstalk", "Google App Engine / Cloud Run"],
  },
  SaaS: {
    fullName: "Software as a Service",
    baseScore: 44,
    benefits: [
      "Ready to use immediately in a web browser with almost zero setup time.",
      "No servers, operating systems, databases, or software upgrades for your team to manage.",
      "Predictable subscription pricing with vendor-managed uptime and backups.",
    ],
    limitations: [
      "Very limited customization — you cannot modify the underlying source code or operating system.",
      "Data is usually hosted on vendor servers, which may conflict with strict campus-only residency rules.",
      "Per-user subscription fees grow quickly when thousands of external consumers use the app.",
    ],
    examples: ["Google Workspace", "Microsoft 365", "Zoho ERP", "Salesforce"],
  },
};

export const DEPLOYMENT_MODEL_CATALOG: Record<
  CoreDeploymentModel,
  {
    baseScore: number;
    benefits: string[];
    limitations: string[];
    idealFor: string;
  }
> = {
  "Public Cloud": {
    baseScore: 60,
    benefits: [
      "No upfront hardware purchase — pay only for the cloud capacity you actually use.",
      "Instant scalability for traffic spikes and growing user counts across regions.",
      "High reliability with professionally managed data centers and global CDNs.",
    ],
    limitations: [
      "Data lives on third-party provider servers rather than inside the campus building.",
      "Large monthly outbound data transfer (egress) can add recurring bandwidth bills.",
      "Less direct physical control over underlying server racks.",
    ],
    idealFor: "Startups, public apps, e-commerce, and workloads without campus-only data restrictions.",
  },
  "Private Cloud": {
    baseScore: 42,
    benefits: [
      "Sensitive data and servers stay completely inside campus control for maximum privacy.",
      "Dedicated hardware eliminates noisy neighbors and ensures strict security compliance.",
      "Predictable internal LAN performance with zero public egress fees for on-campus users.",
    ],
    limitations: [
      "High upfront cost for buying servers, UPS power, cooling, and networking gear.",
      "Difficult to scale up fast when unexpected exam-day or viral traffic spikes occur.",
      "Requires dedicated local IT staff for 24/7 maintenance, backups, and fault recovery.",
    ],
    idealFor: "Sensitive campus databases, exam records, or institutions requiring full local control.",
  },
  "Hybrid Cloud": {
    baseScore: 46,
    benefits: [
      "Best of both worlds: sensitive data stays safely on campus while peak web traffic bursts to public cloud.",
      "Protects campus residency rules without forcing you to buy expensive servers just for rare traffic peaks.",
      "Smooth gradual migration path from legacy campus hardware to modern cloud services.",
    ],
    limitations: [
      "More complex networking setup (VPNs, firewalls, and sync pipelines between campus and cloud).",
      "Requires clear policies so teams know which data stays local and which goes to the cloud.",
      "Still carries both partial on-campus maintenance and public cloud operating bills.",
    ],
    idealFor: "Colleges and enterprises with local data rules plus heavy spikes or external internet users.",
  },
  "Community Cloud": {
    baseScore: 34,
    benefits: [
      "Multiple colleges or partner organizations share hardware and compliance costs fairly.",
      "Built specifically around shared industry standards (such as university or education regulations).",
      "Stronger privacy and trust than open public cloud while cheaper than building alone.",
    ],
    limitations: [
      "Requires governance agreements and coordination between all participating organizations.",
      "Shared bandwidth and capacity must be managed carefully during simultaneous peaks (e.g. university exams).",
      "Less elastic than hyperscale public clouds for sudden worldwide consumer traffic.",
    ],
    idealFor: "University groups, affiliated colleges, or partner organizations sharing common requirements.",
  },
};

export const SCORING_POINTS = {
  service: {
    osControlIaasBonus: 42,
    osControlPaasPenalty: -32,
    osControlSaasPenalty: -50,
    campusResidencyIaasBonus: 12,
    campusResidencySaasPenalty: -38,
    spikyPaasBonus: 20,
    spikyIaasBonus: 6,
    spikySaasPenalty: -8,
    steadyIaasBonus: 14,
    steadyPaasBonus: 6,
    saasAppFriendlyBonus: 36,
    customAppPaasBonus: 24,
    customAppSaasPenalty: -26,
    smallUsersSaasBonus: 14,
    largeUsersSaasPenalty: -18,
    largeUsersIaasBonus: 8,
    highStorageIaasBonus: 10,
    highEgressPaasBonus: 6,
    customCodePaasBonus: 14,
    customCodeSaasPenalty: -24,
  },
  deployment: {
    noResidencyPublicBonus: 28,
    noResidencyPrivatePenalty: -18,
    noResidencyHybridPenalty: -10,
    residencyPublicPenalty: -36,
    residencyPrivateBonus: 34,
    residencyHybridBonus: 26,
    residencyCommunityBonus: 14,
    sharedOrgCommunityBonus: 54,
    sharedOrgPrivatePenalty: -10,
    sharedOrgPublicPenalty: -12,
    spikyPublicBonus: 10,
    spikyHybridBonus: 22,
    spikyPrivatePenalty: -16,
    highEgressHybridBonus: 14,
    highEgressPublicBonus: 10,
    highEgressPrivatePenalty: -8,
    osControlPrivateBonus: 10,
    steadyPrivateBonus: 14,
    largeUsersHybridBonus: 10,
    largeUsersPublicBonus: 8,
  },
} as const;
