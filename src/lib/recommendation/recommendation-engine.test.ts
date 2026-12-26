import test from "node:test";
import assert from "node:assert/strict";
import {
  computeTrafficMetrics,
  evaluateCloudRecommendation,
} from "./recommendation-engine.ts";
import type { RecommendationInput } from "../../types/recommendation.ts";

const STEADY_CURVE = Array(24).fill(65);
const SPIKY_CURVE = [
  10, 6, 4, 4, 5, 8, 12, 20, 30, 35, 45, 92, 100, 88, 35, 25, 30, 55, 85, 98, 90, 60, 30, 15,
];

function makeInput(overrides: Partial<RecommendationInput> = {}): RecommendationInput {
  return {
    users: 2500,
    applicationType: "custom-web-api",
    trafficCurve24h: SPIKY_CURVE,
    storageGb: 250,
    monthlyEgressGb: 500,
    requiresOsControl: false,
    requiresCampusResidency: false,
    sharedOrganizations: false,
    ...overrides,
  };
}

test("recommends IaaS + Private Cloud when OS control and campus residency are both required", () => {
  const result = evaluateCloudRecommendation(
    makeInput({
      applicationType: "college-erp",
      users: 4000,
      trafficCurve24h: STEADY_CURVE,
      storageGb: 1500,
      monthlyEgressGb: 400,
      requiresOsControl: true,
      requiresCampusResidency: true,
    })
  );

  assert.equal(result.recommendedServiceModel, "IaaS");
  assert.equal(result.recommendedDeploymentModel, "Private Cloud");
  assert.ok(result.confidenceScore >= 58 && result.confidenceScore <= 98);
  assert.ok(result.reasons.length > 0);
  assert.ok(result.benefits.length > 0);
  assert.ok(result.limitations.length > 0);
  assert.ok(result.vivaSummary.includes("IaaS"));
  assert.ok(result.vivaSummary.includes("Private Cloud"));
});

test("recommends PaaS + Public Cloud for spiky custom app without OS or campus locks", () => {
  const result = evaluateCloudRecommendation(
    makeInput({
      applicationType: "food-delivery",
      users: 12000,
      trafficCurve24h: SPIKY_CURVE,
      storageGb: 400,
      monthlyEgressGb: 2400,
      requiresOsControl: false,
      requiresCampusResidency: false,
    })
  );

  assert.equal(result.recommendedServiceModel, "PaaS");
  assert.equal(result.recommendedDeploymentModel, "Public Cloud");
  assert.equal(result.metrics.isSpiky, true);
  assert.equal(result.alternativeServiceModels.length, 2);
  assert.equal(result.alternativeDeploymentModels.length, 3);
});

test("recommends SaaS + Public Cloud for small office application without OS or campus locks", () => {
  const result = evaluateCloudRecommendation(
    makeInput({
      applicationType: "office-application",
      users: 500,
      trafficCurve24h: [
        4, 3, 2, 2, 3, 5, 10, 22, 64, 88, 92, 85, 52, 80, 90, 84, 68, 35, 14, 8, 6, 5, 4, 3,
      ],
      storageGb: 200,
      monthlyEgressGb: 250,
      requiresOsControl: false,
      requiresCampusResidency: false,
      customApplicationCode: false,
    })
  );

  assert.equal(result.recommendedServiceModel, "SaaS");
  assert.equal(result.recommendedDeploymentModel, "Public Cloud");
});

test("recommends Hybrid Cloud when campus residency is required alongside spiky high-egress traffic", () => {
  const result = evaluateCloudRecommendation(
    makeInput({
      applicationType: "college-erp",
      users: 8000,
      trafficCurve24h: SPIKY_CURVE,
      storageGb: 600,
      monthlyEgressGb: 2500,
      requiresOsControl: false,
      requiresCampusResidency: true,
    })
  );

  assert.equal(result.recommendedDeploymentModel, "Hybrid Cloud");
  assert.equal(
    result.allDeploymentEvaluations.find((d) => d.model === "Public Cloud")?.eligible,
    false
  );
});

test("recommends Community Cloud when multiple organizations share infrastructure", () => {
  const result = evaluateCloudRecommendation(
    makeInput({
      applicationType: "college-erp",
      users: 6000,
      trafficCurve24h: STEADY_CURVE,
      requiresOsControl: false,
      requiresCampusResidency: true,
      sharedOrganizations: true,
    })
  );

  assert.equal(result.recommendedDeploymentModel, "Community Cloud");
});

test("is 100% deterministic for identical inputs (no randomness)", () => {
  const input = makeInput({ applicationType: "e-commerce", users: 9500 });
  const run1 = evaluateCloudRecommendation(input);
  const run2 = evaluateCloudRecommendation(input);

  assert.deepEqual(run1, run2);
});

test("computes accurate traffic metrics from 24-hour curve", () => {
  const metrics = computeTrafficMetrics(
    makeInput({
      trafficCurve24h: SPIKY_CURVE,
      storageGb: 1200,
      monthlyEgressGb: 2000,
      users: 6000,
    })
  );

  assert.equal(metrics.peakLoadPct, 100);
  assert.equal(metrics.minLoadPct, 4);
  assert.equal(metrics.isSpiky, true);
  assert.equal(metrics.isHighStorage, true);
  assert.equal(metrics.isHighEgress, true);
  assert.equal(metrics.isLargeUserBase, true);
});
