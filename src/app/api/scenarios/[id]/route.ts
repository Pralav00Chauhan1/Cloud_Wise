import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { analyzeWorkload } from "@/lib/calculations/cloud-engine";
import { updateScenarioSchema } from "@/lib/validation/schemas";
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

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    ensureDatabaseConfigured();
    const { id } = await context.params;
    const body = await req.json();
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
      const analysis = analyzeWorkload(nextInput);
      data.industry = nextInput.applicationType;
      data.inputJson = nextInput as unknown as Prisma.InputJsonValue;
      data.recommendedModel = analysis.recommended.shortLabel;
      data.recommendedDeployment = analysis.deploymentAdvice.recommended;
      data.recommendedPricing = analysis.recommended.pricingTag;
      data.estimatedMonthlyCost = analysis.recommended.breakdown.totalMonthly;
      data.annualProjectedCost = analysis.recommended.breakdown.totalAnnual;
      data.savingsVsWorst = analysis.estimatedAnnualSavings;
      data.confidenceScore = analysis.confidenceScore;
      data.analysisJson = analysis as unknown as Prisma.InputJsonValue;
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
