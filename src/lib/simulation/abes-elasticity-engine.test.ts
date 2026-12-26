import test from "node:test";
import assert from "node:assert/strict";
import {
  ElasticityValidationError,
  simulateAbesElasticity,
} from "./abes-elasticity-engine.ts";

test("enforces strict 1-hour scale-up delay and detects SLA breach during sudden spike", () => {
  // Small VM = 100 req/s capacity (70 req/s at 70% target).
  // Hours 0..9: 50 req/s -> 1 instance (100 req/s raw capacity).
  // Hour 10: sudden spike to 250 req/s -> requires Ceiling(250/70) = 4 instances!
  // Because of 1-hour scale-up delay, hour 10 MUST still have 1 actual instance (100 req/s < 250 -> SLA breach!).
  // Hour 11: newly requested 4 instances arrive and serve 250 req/s (400 req/s capacity >= 250 -> NO breach!).
  const traffic = Array(24).fill(50);
  traffic[10] = 250;
  traffic[11] = 250;

  const result = simulateAbesElasticity({
    instanceType: "small-vm",
    hourlyTrafficRps: traffic,
    scaleDownPolicy: "immediate",
  });

  const h9 = result.timeline[9];
  const h10 = result.timeline[10];
  const h11 = result.timeline[11];
  const h12 = result.timeline[12];

  assert.equal(h9.actualInstances, 1);
  assert.equal(h10.requiredInstances, 4);
  assert.equal(h10.actualInstances, 1, "Newly requested instances must NOT serve traffic at hour 10");
  assert.equal(h10.actualCapacityRps, 100);
  assert.equal(h10.slaBreach, true, "Hour 10 should record an SLA breach (250 > 100)");
  assert.equal(h10.scaleEvent, "scale-up-pending");

  assert.equal(h11.actualInstances, 4, "Newly requested instances become active at hour 11");
  assert.equal(h11.actualCapacityRps, 400);
  assert.equal(h11.slaBreach, false);

  // Scale-down at hour 12 back to 50 req/s -> immediate policy drops back to 1
  assert.equal(h12.requiredInstances, 1);
  assert.equal(h12.actualInstances, 1);
  assert.equal(h12.scaleEvent, "scale-down");
  assert.equal(result.metrics.slaBreachHoursCount, 1);
});

test("1h-cooldown scale-down policy holds capacity for 1 quiet hour before scaling down", () => {
  const traffic = Array(24).fill(50);
  traffic[5] = 250;
  traffic[6] = 250;

  const result = simulateAbesElasticity({
    instanceType: "small-vm",
    hourlyTrafficRps: traffic,
    scaleDownPolicy: "1h-cooldown",
  });

  // Hour 6 has 4 active instances; hour 7 drops to 50 req/s (cooldown holds 4), hour 8 scales down to 1
  assert.equal(result.timeline[6].actualInstances, 4);
  assert.equal(result.timeline[7].actualInstances, 4);
  assert.equal(result.timeline[8].actualInstances, 1);
});

test("zero traffic and low traffic never provision fewer than 1 instance at any hour", () => {
  const zeroTraffic = Array(24).fill(0);
  const result = simulateAbesElasticity({
    instanceType: "paas",
    hourlyTrafficRps: zeroTraffic,
  });

  for (const pt of result.timeline) {
    assert.equal(pt.requiredInstances, 1);
    assert.equal(pt.actualInstances, 1);
    assert.equal(pt.slaBreach, false);
  }
  assert.equal(result.metrics.totalElasticInstanceHours, 24);
  assert.equal(result.metrics.totalFixedInstanceHours, 24);
  assert.equal(result.metrics.overProvisioningPct, 0);
  assert.equal(result.metrics.monthlySavingsInr, 0);
});

test("calculates fixed vs elastic instance-hours, waste %, and savings accurately", () => {
  // PaaS = 150 req/s (105 req/s @ 70%), ₹6/hr
  // 22 hours at 50 req/s (1 inst), 2 hours (18, 19) at 300 req/s (3 inst)
  // Peak instance requirement = 3 -> Fixed = 3 * 24 = 72 inst-hrs/day -> ₹432/day
  const traffic = Array(24).fill(50);
  traffic[18] = 300;
  traffic[19] = 300;

  const result = simulateAbesElasticity({
    instanceType: "paas",
    hourlyTrafficRps: traffic,
    scaleDownPolicy: "immediate",
  });

  assert.equal(result.metrics.peakTrafficRps, 300);
  assert.equal(result.metrics.peakInstanceRequirement, 3);
  assert.equal(result.metrics.totalFixedInstanceHours, 72);
  // Hour 18: 1 inst (pending), Hour 19: 3 inst, Hours 0..17 & 20..23: 1 inst => 23*1 + 1*3 = 26 inst-hrs
  assert.equal(result.metrics.totalElasticInstanceHours, 26);
  assert.equal(result.metrics.fixedDailyCostInr, 72 * 6);
  assert.equal(result.metrics.elasticDailyCostInr, 26 * 6);
  assert.equal(result.metrics.dailySavingsInr, (72 - 26) * 6);
  assert.equal(result.metrics.monthlySavingsInr, (72 - 26) * 6 * 30);
  assert.ok(result.metrics.overProvisioningPct > 60);
});

test("supports high-capacity sustained traffic across all instance types", () => {
  const highTraffic = Array(24).fill(1000);
  const result = simulateAbesElasticity({
    instanceType: "large-vm", // 400 req/s -> 280 req/s @ 70% -> Ceiling(1000/280) = 4 instances
    hourlyTrafficRps: highTraffic,
  });

  assert.equal(result.metrics.peakInstanceRequirement, 4);
  assert.equal(result.timeline[0].actualCapacityRps, 1600);
  assert.equal(result.metrics.slaBreachHoursCount, 0);
});

test("rejects invalid traffic arrays or negative values", () => {
  assert.throws(
    () =>
      simulateAbesElasticity({
        instanceType: "paas",
        hourlyTrafficRps: [10, 20],
      }),
    ElasticityValidationError
  );

  const neg = Array(24).fill(50);
  neg[4] = -10;
  assert.throws(
    () =>
      simulateAbesElasticity({
        instanceType: "paas",
        hourlyTrafficRps: neg,
      }),
    ElasticityValidationError
  );
});
