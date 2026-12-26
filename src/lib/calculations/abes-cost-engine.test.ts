import test from "node:test";
import assert from "node:assert/strict";
import {
  AbesCostValidationError,
  calculateAbesCloudCosts,
  calculateRequiredInstances,
} from "./abes-cost-engine.ts";
import { ABES_RATE_CARD } from "../../config/abes-rate-card.ts";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

const FLAT_100_CURVE = Array(24).fill(100);
const SPIKY_24H_CURVE = [
  5, 5, 5, 5, 5, 5, 10, 20, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 100, 100, 100, 20, 10, 5,
];

test("calculateRequiredInstances enforces 70% target utilization and minimum 1 instance", () => {
  // Zero traffic -> minimum 1 instance
  assert.equal(calculateRequiredInstances(0, 100), 1);
  // 70 req/s on 100 req/s capacity -> 70 / (100 * 0.70) = 1
  assert.equal(calculateRequiredInstances(70, 100), 1);
  // 71 req/s on 100 req/s capacity -> Ceiling(71 / 70) = 2
  assert.equal(calculateRequiredInstances(71, 100), 2);
  // 280 req/s on 400 req/s capacity -> 280 / (400 * 0.70) = 1
  assert.equal(calculateRequiredInstances(280, 400), 1);
  // 281 req/s on 400 req/s capacity -> Ceiling(281 / 280) = 2
  assert.equal(calculateRequiredInstances(281, 400), 2);
});

test("verifies exact component sum invariant (total === compute + storage + transfer) for every option", () => {
  const result = calculateAbesCloudCosts({
    users: 320,
    peakTrafficRps: 210,
    trafficCurve24h: SPIKY_24H_CURVE,
    storageGb: 500,
    monthlyTransferOutGb: 200,
  });

  // Storage = 500 * 2 = 1000; Transfer = 200 * 5 = 1000
  for (const opt of result.options) {
    assert.equal(opt.components.storageInr, 1000);
    assert.equal(opt.components.transferInr, 1000);
    assert.equal(
      opt.components.totalMonthlyInr,
      round2(
        opt.components.computeInr +
          opt.components.storageInr +
          opt.components.transferInr
      ),
      `Total mismatch for ${opt.id}`
    );
  }
});

test("calculates exact ABES rate card values for On-Demand IaaS, Reserved IaaS, PaaS, SaaS, and On-Premise", () => {
  // Peak = 140 req/s -> IaaS Medium (200 * 0.70 = 140) needs 1 instance at ₹8/hr
  const result = calculateAbesCloudCosts({
    users: 100,
    peakTrafficRps: 140,
    trafficCurve24h: FLAT_100_CURVE,
    storageGb: 100,
    monthlyTransferOutGb: 50,
  });

  const storageExpected = 100 * 2; // ₹200
  const transferExpected = 50 * 5; // ₹250

  const onDemand = result.options.find((o) => o.id === "on-demand-iaas")!;
  assert.equal(onDemand.selectedIaasTier, "medium");
  assert.equal(onDemand.requiredInstances, 1);
  assert.equal(onDemand.components.computeInr, 8 * 720); // ₹5,760
  assert.equal(onDemand.components.totalMonthlyInr, 5760 + storageExpected + transferExpected);

  const reserved = result.options.find((o) => o.id === "reserved-iaas")!;
  assert.equal(reserved.components.computeInr, round2(8 * 0.6 * 720)); // ₹3,456
  assert.equal(reserved.components.totalMonthlyInr, 3456 + storageExpected + transferExpected);

  // PaaS at 140 req/s: Ceiling(140 / (150 * 0.70)) = Ceiling(140 / 105) = 2 instances/hr * 720 * ₹6 = ₹8,640
  const paas = result.options.find((o) => o.id === "paas")!;
  assert.equal(paas.components.computeInr, 2 * 6 * 720);

  // SaaS: 100 users * ₹150 = ₹15,000
  const saas = result.options.find((o) => o.id === "saas")!;
  assert.equal(saas.components.computeInr, 15000);

  // On-Premise: (240000 / 36) + 3000 = 9666.67, feasible because 140 <= 280
  const onPrem = result.options.find((o) => o.id === "on-premise")!;
  assert.equal(onPrem.feasible, true);
  assert.equal(
    onPrem.components.computeInr,
    round2(ABES_RATE_CARD.onPremise.initialServerCostInr / 36 + 3000)
  );
  assert.equal(onPrem.components.computeInr, 9666.67);
});

test("handles zero traffic and zero users cleanly with minimum 1 instance", () => {
  const result = calculateAbesCloudCosts({
    users: 0,
    peakTrafficRps: 0,
    trafficCurve24h: Array(24).fill(0),
    storageGb: 0,
    monthlyTransferOutGb: 0,
  });

  const onDemand = result.options.find((o) => o.id === "on-demand-iaas")!;
  assert.equal(onDemand.requiredInstances, 1);
  assert.equal(onDemand.selectedIaasTier, "small");
  assert.equal(onDemand.components.computeInr, 4 * 720); // ₹2,880

  const paas = result.options.find((o) => o.id === "paas")!;
  assert.equal(paas.minInstances, 1);
  assert.equal(paas.components.computeInr, 6 * 720); // ₹4,320

  const saas = result.options.find((o) => o.id === "saas")!;
  assert.equal(saas.components.computeInr, 0);
});

test("never picks an infeasible option as cheapest feasible when peak traffic exceeds on-premise capacity", () => {
  // 500 req/s exceeds single On-Premise server effective capacity (400 * 0.70 = 280 req/s)
  // On-Premise compute is ₹9,666.67 while Reserved IaaS needs 2x Large (₹16 * 0.60 * 2 * 720 = ₹13,824),
  // so On-Premise is cheaper on paper, MUST be infeasible, and MUST NOT be cheapestFeasible!
  const result = calculateAbesCloudCosts({
    users: 5000,
    peakTrafficRps: 500,
    trafficCurve24h: FLAT_100_CURVE,
    storageGb: 200,
    monthlyTransferOutGb: 100,
  });

  const onPrem = result.options.find((o) => o.id === "on-premise")!;
  assert.equal(onPrem.feasible, false);
  assert.equal(onPrem.isCheapestFeasible, false);
  assert.ok(onPrem.infeasibilityReason);
  assert.notEqual(result.cheapestFeasible?.id, "on-premise");
  assert.equal(result.cheapestFeasible?.feasible, true);
});

test("PaaS hourly scaling beats fixed On-Demand IaaS for spiky traffic curves", () => {
  const result = calculateAbesCloudCosts({
    users: 1000,
    peakTrafficRps: 280,
    trafficCurve24h: SPIKY_24H_CURVE,
    storageGb: 100,
    monthlyTransferOutGb: 100,
  });

  const onDemand = result.options.find((o) => o.id === "on-demand-iaas")!;
  const paas = result.options.find((o) => o.id === "paas")!;
  assert.ok(
    paas.components.totalMonthlyInr < onDemand.components.totalMonthlyInr,
    `Expected PaaS (${paas.components.totalMonthlyInr}) < On-Demand IaaS (${onDemand.components.totalMonthlyInr})`
  );
});

test("rejects invalid inputs (negative values, NaN, bad curve length)", () => {
  assert.throws(
    () =>
      calculateAbesCloudCosts({
        users: -5,
        peakTrafficRps: 100,
        trafficCurve24h: FLAT_100_CURVE,
        storageGb: 50,
        monthlyTransferOutGb: 10,
      }),
    AbesCostValidationError
  );

  assert.throws(
    () =>
      calculateAbesCloudCosts({
        users: 100,
        peakTrafficRps: Number.NaN,
        trafficCurve24h: FLAT_100_CURVE,
        storageGb: 50,
        monthlyTransferOutGb: 10,
      }),
    AbesCostValidationError
  );

  assert.throws(
    () =>
      calculateAbesCloudCosts({
        users: 100,
        peakTrafficRps: 100,
        trafficCurve24h: [50, 50],
        storageGb: 50,
        monthlyTransferOutGb: 10,
      }),
    AbesCostValidationError
  );
});
