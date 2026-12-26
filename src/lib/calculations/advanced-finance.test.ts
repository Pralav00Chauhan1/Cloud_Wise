import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateOnPremiseBreakEven,
  optimizeMixedIaasPricing,
} from "./advanced-finance.ts";

test("calculateOnPremiseBreakEven computes exact break-even month when cloud exceeds ongoing on-prem cost", () => {
  // Initial = 240,000; Storage 100GB = 200; Transfer 100GB = 500; Power = 3,000 => Ongoing = 3,700
  // Cloud = 15,700/mo => Net excess = 12,000/mo => Exact break-even = 240,000 / 12,000 = 20 months
  const res = calculateOnPremiseBreakEven({
    cloudMonthlyExpenditureInr: 15700,
    cloudOptionLabel: "PaaS",
    storageGb: 100,
    monthlyTransferOutGb: 100,
    onPremiseFeasible: true,
    horizonMonths: 36,
  });

  assert.equal(res.initialServerInvestmentInr, 240000);
  assert.equal(res.monthlyAmortizationInr, 6666.67);
  assert.equal(res.monthlyPowerAndMaintenanceInr, 3000);
  assert.equal(res.onPremiseOngoingMonthlyInr, 3700);
  assert.equal(res.breaksEven, true);
  assert.equal(res.breakEvenExactMonths, 20);
  assert.equal(res.breakEvenMonth, 20);
  // At month 20: On-Prem = 240,000 + 20 * 3,700 = 314,000; Cloud = 20 * 15,700 = 314,000
  assert.equal(res.timeline[20].onPremiseCumulativeInr, 314000);
  assert.equal(res.timeline[20].cloudCumulativeInr, 314000);
});

test("calculateOnPremiseBreakEven detects when on-premise never breaks even", () => {
  const res = calculateOnPremiseBreakEven({
    cloudMonthlyExpenditureInr: 3200,
    cloudOptionLabel: "Reserved IaaS",
    storageGb: 100,
    monthlyTransferOutGb: 100,
    onPremiseFeasible: true,
  });

  assert.equal(res.breaksEven, false);
  assert.equal(res.breakEvenMonth, null);
  assert.equal(res.breakEvenExactMonths, null);
});

test("optimizeMixedIaasPricing combines Reserved base + On-Demand peak for lowest feasible cost", () => {
  // 20 quiet hours at 10% of 280 req/s (28 req/s -> 1 Small VM), 4 peak hours at 100% (280 req/s -> 4 Small VMs)
  const curve = Array.from({ length: 24 }, (_, h) => (h >= 18 && h <= 21 ? 100 : 10));
  const opt = optimizeMixedIaasPricing({
    users: 1000,
    peakTrafficRps: 280,
    trafficCurve24h: curve,
    storageGb: 100,
    monthlyTransferOutGb: 50,
  });

  // Base = 1 Reserved instance (40% off) + 0..3 On-Demand burst instances for 4 peak hours
  assert.ok(opt.reservedInstanceCount >= 1);
  assert.ok(opt.totalMonthlyExpenditureInr <= opt.pureOnDemandPeakMonthlyInr);
  assert.ok(opt.totalMonthlyExpenditureInr <= opt.pureOnDemandHourlyScaledMonthlyInr);
  assert.ok(opt.savingsVsPureOnDemandPeakInr > 0);
  assert.equal(opt.onDemandInstancesByHour.length, 24);
  // Every hour must have reserved + onDemand >= required
  for (const h of opt.onDemandInstancesByHour) {
    assert.ok(h.reservedInstances + h.onDemandInstances >= h.requiredInstances);
  }
});
