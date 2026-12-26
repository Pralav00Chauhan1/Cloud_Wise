import type { ApplicationTypeId } from "../../types/cloudwise.ts";

export interface SuggestedWorkloadFields {
  name: string;
  applicationType: ApplicationTypeId;
  users: number;
  storageGb: number;
  monthlyEgressGb: number;
  requiresOsControl: boolean;
  requiresCampusResidency: boolean;
  trafficCurve24h: number[];
}

const CURVES: Record<ApplicationTypeId, number[]> = {
  "college-erp": [
    6, 5, 4, 4, 6, 12, 24, 45, 78, 92, 95, 86, 62, 82, 88, 76, 58, 36, 26, 22, 18, 14, 10, 7,
  ],
  "food-delivery": [
    14, 8, 5, 4, 5, 8, 15, 28, 36, 40, 52, 88, 98, 84, 42, 32, 38, 62, 88, 100, 94, 72, 46, 25,
  ],
  "e-commerce": [
    18, 12, 8, 6, 8, 14, 22, 34, 48, 56, 62, 68, 72, 66, 60, 64, 74, 86, 94, 100, 96, 84, 58, 32,
  ],
  "office-application": [
    3, 2, 2, 2, 3, 5, 10, 22, 64, 88, 92, 85, 52, 80, 90, 84, 68, 35, 14, 8, 6, 5, 4, 3,
  ],
  "custom-web-api": [
    15, 12, 10, 10, 12, 18, 28, 42, 60, 72, 76, 78, 74, 76, 78, 72, 68, 62, 58, 52, 44, 34, 24, 18,
  ],
};

/**
 * Deterministic fallback parser when Hugging Face free AI is unavailable or unconfigured.
 * Extracts ONLY workload form fields — never invents costs or overrides engines.
 */
export function parseWorkloadPromptFallback(prompt: string): SuggestedWorkloadFields {
  const lower = prompt.toLowerCase();

  let applicationType: ApplicationTypeId = "custom-web-api";
  let defaultName = "Custom Cloud Workload";
  if (/(college|erp|university|student|campus|lms|academic)/.test(lower)) {
    applicationType = "college-erp";
    defaultName = "College ERP Workload";
  } else if (/(food|delivery|restaurant|meal|courier|zomato|swiggy)/.test(lower)) {
    applicationType = "food-delivery";
    defaultName = "Food Delivery Platform";
  } else if (/(e-?commerce|shop|store|cart|checkout|retail)/.test(lower)) {
    applicationType = "e-commerce";
    defaultName = "E-Commerce Storefront";
  } else if (/(office|hr|docs|mail|internal|intranet|employee)/.test(lower)) {
    applicationType = "office-application";
    defaultName = "Office Application Suite";
  }

  // Extract users/students/employees count
  const userMatch = prompt.match(/(\d[\d,]*)\s*(students|users|employees|customers|members|people|staff)/i);
  const users = userMatch
    ? Math.max(10, Math.min(5_000_000, Number(userMatch[1].replace(/,/g, ""))))
    : 1000;

  // Extract storage in GB or TB
  const storageMatch = prompt.match(/(\d[\d,.]*)\s*(tb|gb)\s*(of\s*)?(storage|disk|data|space)?/i);
  let storageGb = 200;
  if (storageMatch) {
    const rawNum = Number(storageMatch[1].replace(/,/g, ""));
    storageGb =
      storageMatch[2].toLowerCase() === "tb"
        ? Math.round(rawNum * 1024)
        : Math.max(1, Math.round(rawNum));
  }

  // Extract monthly transfer out
  const transferMatch = prompt.match(/(\d[\d,.]*)\s*(tb|gb)\s*(transfer|egress|bandwidth|out)/i);
  const monthlyEgressGb = transferMatch
    ? transferMatch[2].toLowerCase() === "tb"
      ? Math.round(Number(transferMatch[1].replace(/,/g, "")) * 1024)
      : Math.max(0, Math.round(Number(transferMatch[1].replace(/,/g, ""))))
    : Math.max(50, Math.round(users * 0.25));

  const requiresOsControl = /(os[- ]level|root access|kernel|custom os|linux vm|ssh|system admin)/.test(
    lower
  );
  const requiresCampusResidency =
    /(on campus|remain on campus|campus residency|campus control|local campus|on-premise|in-house|must stay local)/.test(
      lower
    );

  return {
    name: defaultName,
    applicationType,
    users,
    storageGb,
    monthlyEgressGb,
    requiresOsControl,
    requiresCampusResidency,
    trafficCurve24h: [...CURVES[applicationType]],
  };
}
