import { connection, NextResponse } from "next/server";
import { analyzeWorkload } from "@/lib/calculations/cloud-engine";
import { DEFAULT_WORKLOAD_INPUT } from "@/config/cloud-pricing";
import { isDatabaseConfigured, prisma } from "@/db/prisma";
import type { DashboardSummaryDTO } from "@/types/cloudwise";

export async function GET() {
  await connection();
  const baselineAnalysis = analyzeWorkload(DEFAULT_WORKLOAD_INPUT);
  const monthlyOverview = Array.from({ length: 12 }, (_, idx) => {
    const getVal = (id: string) =>
      baselineAnalysis.options.find((o) => o.id === id)?.monthlySeries[idx]?.cost ?? 0;
    return {
      month: `M${idx + 1}`,
      onDemandIaas: getVal("on-demand-iaas"),
      reservedIaas: getVal("reserved-iaas"),
      paas: getVal("paas"),
      saas: getVal("saas"),
      onPremise: getVal("on-premise"),
    };
  });

  if (!isDatabaseConfigured()) {
    const empty: DashboardSummaryDTO = {
      databaseConnected: false,
      totalScenarios: 0,
      totalSimulations: 0,
      totalReports: 0,
      avgMonthlyCost: 0,
      totalIdentifiedAnnualSavings: 0,
      avgConfidenceScore: 0,
      modelDistribution: [],
      recentScenarios: [],
      monthlyOverview,
    };
    return NextResponse.json(empty, { status: 200 });
  }

  try {
    const [scenarios, totalSimulations, totalReports] = await Promise.all([
      prisma.workloadScenario.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.simulationRun.count(),
      prisma.reportExport.count(),
    ]);

    const totalScenarios = scenarios.length;
    const avgMonthlyCost =
      totalScenarios > 0
        ? scenarios.reduce((s, x) => s + x.estimatedMonthlyCost, 0) / totalScenarios
        : 0;
    const totalIdentifiedAnnualSavings = scenarios.reduce((s, x) => s + x.savingsVsWorst, 0);
    const avgConfidenceScore =
      totalScenarios > 0
        ? scenarios.reduce((s, x) => s + x.confidenceScore, 0) / totalScenarios
        : 0;

    const counts = new Map<string, number>();
    for (const s of scenarios) {
      counts.set(s.recommendedModel, (counts.get(s.recommendedModel) ?? 0) + 1);
    }

    const modelDistribution = Array.from(counts.entries()).map(([model, count]) => ({
      model,
      count,
      percentage: totalScenarios > 0 ? Math.round((count / totalScenarios) * 100) : 0,
    }));

    const payload: DashboardSummaryDTO = {
      databaseConnected: true,
      totalScenarios,
      totalSimulations,
      totalReports,
      avgMonthlyCost: Math.round(avgMonthlyCost * 100) / 100,
      totalIdentifiedAnnualSavings: Math.round(totalIdentifiedAnnualSavings * 100) / 100,
      avgConfidenceScore: Math.round(avgConfidenceScore * 10) / 10,
      modelDistribution,
      recentScenarios: scenarios.slice(0, 6).map((s) => ({
        id: s.id,
        name: s.name,
        industry: s.industry,
        recommendedModel: s.recommendedModel,
        recommendedDeployment: s.recommendedDeployment,
        recommendedPricing: s.recommendedPricing,
        estimatedMonthlyCost: s.estimatedMonthlyCost,
        annualProjectedCost: s.annualProjectedCost,
        savingsVsWorst: s.savingsVsWorst,
        confidenceScore: s.confidenceScore,
        createdAt: s.createdAt.toISOString(),
      })),
      monthlyOverview,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch {
    const fallback: DashboardSummaryDTO = {
      databaseConnected: false,
      totalScenarios: 0,
      totalSimulations: 0,
      totalReports: 0,
      avgMonthlyCost: 0,
      totalIdentifiedAnnualSavings: 0,
      avgConfidenceScore: 0,
      modelDistribution: [],
      recentScenarios: [],
      monthlyOverview,
    };
    return NextResponse.json(fallback, { status: 200 });
  }
}
