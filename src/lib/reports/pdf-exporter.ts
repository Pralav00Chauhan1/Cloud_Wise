import { jsPDF } from "jspdf";
import type { WorkloadInput } from "@/types/cloudwise";
import type { CloudRecommendationResult } from "@/types/recommendation";
import type { AbesCostAnalysisResult } from "@/types/abes-cost";
import type { ElasticityEngineResult } from "@/types/elasticity";
import type {
  BreakEvenAnalysisResult,
  MixedPricingOptimizationResult,
} from "@/lib/calculations/advanced-finance";

function inr(val: number): string {
  return `Rs. ${val.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function generateCloudWisePdfReport(params: {
  organizationName: string;
  workload: WorkloadInput;
  recommendation: CloudRecommendationResult;
  costAnalysis: AbesCostAnalysisResult;
  elasticity: ElasticityEngineResult;
  breakEven: BreakEvenAnalysisResult;
  mixedOptimization: MixedPricingOptimizationResult;
}) {
  const {
    organizationName,
    workload,
    recommendation,
    costAnalysis,
    elasticity,
    breakEven,
    mixedOptimization,
  } = params;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 0;

  // 1. CloudWise Branding Header
  doc.setFillColor(11, 21, 40); // #0b1528
  doc.rect(0, 0, pageWidth, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("CloudWise — Cloud Service Model & Cost Advisory Report", 14, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(147, 197, 253);
  doc.text(
    `${organizationName}  |  ABES Cloud Rate Card (INR)  |  Generated ${new Date().toLocaleDateString()}`,
    14,
    21
  );

  y = 36;
  const ensureSpace = (needed: number) => {
    if (y + needed > 280) {
      doc.addPage();
      y = 18;
    }
  };

  const sectionHeading = (title: string) => {
    ensureSpace(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(30, 58, 138);
    doc.text(title, 14, y);
    y += 2;
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y, pageWidth - 14, y);
    y += 5;
  };

  // 2. Scenario Details & Workload Information
  sectionHeading("1. Scenario Details & Workload Information");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Scenario Name: ${workload.name}`, 14, y);
  doc.text(`Application Type: ${workload.applicationType}`, 110, y);
  y += 5;
  doc.text(`Users: ${workload.users.toLocaleString("en-IN")}`, 14, y);
  doc.text(`Peak Traffic: ${elasticity.metrics.peakTrafficRps} req/s`, 110, y);
  y += 5;
  doc.text(`Storage: ${workload.storageGb} GB`, 14, y);
  doc.text(`Monthly Data Transfer Out: ${workload.monthlyEgressGb} GB`, 110, y);
  y += 5;
  doc.text(`OS-Level Control: ${workload.requiresOsControl ? "Required" : "Not Needed"}`, 14, y);
  doc.text(`Campus Residency: ${workload.requiresCampusResidency ? "Required" : "Flexible"}`, 110, y);
  y += 8;

  // 3. Recommendation Results
  sectionHeading("2. Intelligent Recommendation Results");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(
    `Service Model: ${recommendation.recommendedServiceModel} (${recommendation.recommendedServiceFullName})`,
    14,
    y
  );
  y += 5;
  doc.text(
    `Deployment Model: ${recommendation.recommendedDeploymentModel}   |   Confidence: ${recommendation.confidenceScore}% (${recommendation.confidenceLevel})`,
    14,
    y
  );
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const vivaLines = doc.splitTextToSize(recommendation.vivaSummary, pageWidth - 28);
  doc.text(vivaLines, 14, y);
  y += vivaLines.length * 4.2 + 4;

  // 4. Monthly Cost Comparison & Cost Breakdown
  sectionHeading("3. Monthly Cost Comparison & Itemized Breakdown (ABES Rate Card)");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Option", 14, y);
  doc.text("Status", 70, y);
  doc.text("Compute", 102, y);
  doc.text("Storage", 132, y);
  doc.text("Transfer", 156, y);
  doc.text("Total / Mo", 180, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);

  for (const opt of costAnalysis.options) {
    ensureSpace(6);
    if (opt.isCheapestFeasible) doc.setFont("helvetica", "bold");
    doc.text(opt.shortLabel, 14, y);
    doc.text(
      opt.isCheapestFeasible ? "Cheapest Feasible" : opt.feasible ? "Feasible" : "Infeasible",
      70,
      y
    );
    doc.text(inr(opt.components.computeInr), 102, y);
    doc.text(inr(opt.components.storageInr), 132, y);
    doc.text(inr(opt.components.transferInr), 156, y);
    doc.text(inr(opt.components.totalMonthlyInr), 180, y);
    doc.setFont("helvetica", "normal");
    y += 5;
  }
  y += 4;

  // 5. Elasticity Chart (24-Hour Active Instances Bar Chart) & SLA Breach Analysis
  sectionHeading("4. Elasticity Chart (24-Hour Active Instances) & SLA Breach Analysis");
  ensureSpace(44);
  const chartX = 14;
  const chartY = y + 2;
  const chartW = pageWidth - 28;
  const chartH = 26;
  doc.setDrawColor(203, 213, 225);
  doc.rect(chartX, chartY, chartW, chartH);

  const maxInst = Math.max(1, ...elasticity.timeline.map((t) => t.actualInstances));
  const barSlot = chartW / 24;
  elasticity.timeline.forEach((pt, idx) => {
    const barH = (pt.actualInstances / maxInst) * (chartH - 4);
    if (pt.slaBreach) {
      doc.setFillColor(220, 38, 38); // Red for SLA breach hour
    } else {
      doc.setFillColor(37, 99, 235); // Blue for healthy elastic hour
    }
    doc.rect(
      chartX + idx * barSlot + 1,
      chartY + chartH - barH - 1,
      Math.max(2, barSlot - 2),
      barH,
      "F"
    );
  });
  y = chartY + chartH + 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Peak Traffic: ${elasticity.metrics.peakTrafficRps} req/s  |  Peak Instances: ${elasticity.metrics.peakInstanceRequirement}  |  Elastic Inst-Hrs/Day: ${elasticity.metrics.totalElasticInstanceHours} vs Fixed: ${elasticity.metrics.totalFixedInstanceHours}`,
    14,
    y
  );
  y += 4.5;
  doc.text(
    `SLA Breach Analysis (1-Hr Scale-Up Delay): ${elasticity.metrics.slaBreachHoursCount} breach hour(s)${
      elasticity.metrics.slaBreachHoursCount > 0
        ? ` at ${elasticity.metrics.slaBreachHoursList.join(", ")}`
        : " (100% SLA Compliant)"
    }. Over-provisioning waste eliminated: ${elasticity.metrics.overProvisioningPct}%.`,
    14,
    y
  );
  y += 7;

  // 6. Savings Analysis (Break-Even & Mixed Pricing Optimization)
  sectionHeading("5. Savings Analysis (Mixed Pricing & On-Premise Break-Even)");
  doc.setFontSize(9);
  doc.text(
    `Mixed IaaS Optimizer: ${mixedOptimization.reservedInstanceCount} Reserved ${mixedOptimization.selectedTierLabel} + hourly On-Demand burst = ${inr(mixedOptimization.totalMonthlyExpenditureInr)}/mo (saves ${inr(mixedOptimization.savingsVsPureOnDemandPeakInr)}/mo or ${mixedOptimization.savingsPctVsPureOnDemandPeak}% vs fixed On-Demand).`,
    14,
    y,
    { maxWidth: pageWidth - 28 }
  );
  y += 9;
  doc.text(
    `On-Premise Break-Even: Initial CapEx ${inr(breakEven.initialServerInvestmentInr)}, Amortization ${inr(breakEven.monthlyAmortizationInr)}/mo, Upkeep ${inr(breakEven.monthlyPowerAndMaintenanceInr)}/mo. ${
      breakEven.breaksEven
        ? `Breaks even against ${breakEven.cloudOptionLabel} at Month ${breakEven.breakEvenMonth}.`
        : `Never breaks even against ${breakEven.cloudOptionLabel}.`
    }`,
    14,
    y,
    { maxWidth: pageWidth - 28 }
  );
  y += 12;

  // 7. Final Recommendation Box
  ensureSpace(24);
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(14, y, pageWidth - 28, 20, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(30, 58, 138);
  doc.text("Final Recommendation", 18, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Deploy ${recommendation.recommendedServiceModel} on ${recommendation.recommendedDeploymentModel}. Cheapest feasible option: ${
      costAnalysis.cheapestFeasible?.label ?? "N/A"
    } at ${inr(costAnalysis.cheapestFeasible?.components.totalMonthlyInr ?? 0)}/month.`,
    18,
    y + 13,
    { maxWidth: pageWidth - 36 }
  );

  const safeSlug = workload.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  doc.save(`cloudwise-report-${safeSlug}.pdf`);
}
