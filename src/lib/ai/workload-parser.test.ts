import test from "node:test";
import assert from "node:assert/strict";
import { parseWorkloadPromptFallback } from "./workload-parser.ts";

test("parseWorkloadPromptFallback extracts college ERP, users, storage, and campus residency", () => {
  const parsed = parseWorkloadPromptFallback(
    "I want to host a college ERP for 800 students with 100 GB storage. The student records must remain on campus."
  );

  assert.equal(parsed.applicationType, "college-erp");
  assert.equal(parsed.users, 800);
  assert.equal(parsed.storageGb, 100);
  assert.equal(parsed.requiresCampusResidency, true);
  assert.equal(parsed.requiresOsControl, false);
  assert.equal(parsed.trafficCurve24h.length, 24);
});

test("parseWorkloadPromptFallback extracts food delivery with OS control and TB storage", () => {
  const parsed = parseWorkloadPromptFallback(
    "Build a food delivery app for 15000 customers with 2 TB storage and OS-level root access."
  );

  assert.equal(parsed.applicationType, "food-delivery");
  assert.equal(parsed.users, 15000);
  assert.equal(parsed.storageGb, 2048);
  assert.equal(parsed.requiresOsControl, true);
  assert.equal(parsed.requiresCampusResidency, false);
});
