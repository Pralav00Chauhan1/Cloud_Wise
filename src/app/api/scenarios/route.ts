import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { createScenarioSchema } from "@/lib/validation/schemas";
import { runCompleteEstimate } from "@/services/estimate.service";
import { ensureDatabaseConfigured, mapDatabaseError, prisma } from "@/db/prisma";

export async function GET(req: Request) {
  try {
    ensureDatabaseConfigured();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() ?? "";
    const model = searchParams.get("model")?.trim() ?? "";
    const favoritesOnly = searchParams.get("favorites") === "true";

    const where: Prisma.WorkloadScenarioWhereInput = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { industry: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }
    if (model && model !== "all") {
      where.recommendedModel = model;
    }
    if (favoritesOnly) {
      where.isFavorite = true;
    }

    const scenarios = await prisma.workloadScenario.findMany({
      where,
      orderBy: [{ isFavorite: "desc" }, { updatedAt: "desc" }],
    });

    return NextResponse.json({ scenarios }, { status: 200 });
  } catch (err) {
    const mapped = mapDatabaseError(err);
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}

export async function POST(req: Request) {
  try {
    ensureDatabaseConfigured();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
        { status: 400 }
      );
    }

    const parsed = createScenarioSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid scenario payload.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { name, description, input, tags } = parsed.data;
    const estimate = runCompleteEstimate({ ...input, name, description });
    const cheapestInr =
      estimate.costBreakdown.cheapestFeasible?.components.totalMonthlyInr ??
      estimate.legacyAnalysis.recommended.breakdown.totalMonthly;

    const created = await prisma.workloadScenario.create({
      data: {
        name,
        description: description ?? null,
        industry: input.applicationType,
        teamSize: Math.max(1, Math.round(input.users / 500)),
        inputJson: estimate.workload as unknown as Prisma.InputJsonValue,
        trafficCurveJson: estimate.workload.trafficCurve24h as unknown as Prisma.InputJsonValue,
        recommendationJson: estimate.recommendation as unknown as Prisma.InputJsonValue,
        costBreakdownJson: estimate.costBreakdown as unknown as Prisma.InputJsonValue,
        elasticityJson: estimate.elasticitySimulation as unknown as Prisma.InputJsonValue,
        recommendedModel: estimate.recommendation.recommendedServiceModel,
        recommendedDeployment: estimate.recommendation.recommendedDeploymentModel,
        recommendedPricing:
          estimate.costBreakdown.cheapestFeasible?.label ??
          estimate.legacyAnalysis.recommended.pricingTag,
        estimatedMonthlyCost: cheapestInr,
        annualProjectedCost: Math.round(cheapestInr * 12 * 100) / 100,
        savingsVsWorst: Math.round(estimate.costBreakdown.savingsVsHighestFeasibleInr * 12 * 100) / 100,
        confidenceScore: estimate.recommendation.confidenceScore,
        analysisJson: estimate.legacyAnalysis as unknown as Prisma.InputJsonValue,
        tags: tags ?? [input.applicationType],
      },
    });

    return NextResponse.json({ scenario: created }, { status: 201 });
  } catch (err) {
    const mapped = mapDatabaseError(err);
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}
