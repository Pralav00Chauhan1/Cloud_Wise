import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { updateScenarioSchema } from "@/lib/validation/schemas";
import { runCompleteEstimate } from "@/services/estimate.service";
import { ensureDatabaseConfigured, mapDatabaseError, prisma } from "@/db/prisma";
import type { WorkloadInput } from "@/types/cloudwise";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    ensureDatabaseConfigured();
    const { id } = await context.params;
    const scenario = await prisma.workloadScenario.findUnique({ where: { id } });

    if (!scenario) {
      return NextResponse.json(
        { error: "Scenario not found.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json({ scenario }, { status: 200 });
  } catch (err) {
    const mapped = mapDatabaseError(err);
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}

async function handleUpdate(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    ensureDatabaseConfigured();
    const { id } = await context.params;

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
        { status: 400 }
      );
    }

    const parsed = updateScenarioSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid update payload.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const existing = await prisma.workloadScenario.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Scenario not found.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    const nextName = parsed.data.name ?? existing.name;
    const nextDescription =
      parsed.data.description !== undefined ? parsed.data.description : existing.description;

    const data: Prisma.WorkloadScenarioUpdateInput = {
      name: nextName,
      description: nextDescription,
    };

    if (parsed.data.isFavorite !== undefined) data.isFavorite = parsed.data.isFavorite;
    if (parsed.data.tags !== undefined) data.tags = parsed.data.tags;

    if (parsed.data.input) {
      const nextInput: WorkloadInput = {
        ...parsed.data.input,
        name: nextName,
        description: nextDescription ?? undefined,
      };
      const estimate = runCompleteEstimate(nextInput);
      const cheapestInr =
        estimate.costBreakdown.cheapestFeasible?.components.totalMonthlyInr ??
        estimate.legacyAnalysis.recommended.breakdown.totalMonthly;

      data.industry = nextInput.applicationType;
      data.inputJson = estimate.workload as unknown as Prisma.InputJsonValue;
      data.trafficCurveJson = estimate.workload.trafficCurve24h as unknown as Prisma.InputJsonValue;
      data.recommendationJson = estimate.recommendation as unknown as Prisma.InputJsonValue;
      data.costBreakdownJson = estimate.costBreakdown as unknown as Prisma.InputJsonValue;
      data.elasticityJson = estimate.elasticitySimulation as unknown as Prisma.InputJsonValue;
      data.recommendedModel = estimate.recommendation.recommendedServiceModel;
      data.recommendedDeployment = estimate.recommendation.recommendedDeploymentModel;
      data.recommendedPricing =
        estimate.costBreakdown.cheapestFeasible?.label ??
        estimate.legacyAnalysis.recommended.pricingTag;
      data.estimatedMonthlyCost = cheapestInr;
      data.annualProjectedCost = Math.round(cheapestInr * 12 * 100) / 100;
      data.savingsVsWorst =
        Math.round(estimate.costBreakdown.savingsVsHighestFeasibleInr * 12 * 100) / 100;
      data.confidenceScore = estimate.recommendation.confidenceScore;
      data.analysisJson = estimate.legacyAnalysis as unknown as Prisma.InputJsonValue;
    }

    const updated = await prisma.workloadScenario.update({ where: { id }, data });
    return NextResponse.json({ scenario: updated }, { status: 200 });
  } catch (err) {
    const mapped = mapDatabaseError(err);
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleUpdate(req, context);
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  return handleUpdate(req, context);
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    ensureDatabaseConfigured();
    const { id } = await context.params;
    await prisma.workloadScenario.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (err) {
    const mapped = mapDatabaseError(err);
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}
