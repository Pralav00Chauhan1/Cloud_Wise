import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { analyzeWorkload } from "@/lib/calculations/cloud-engine";
import { createScenarioSchema } from "@/lib/validation/schemas";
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
    const body = await req.json();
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
    const analysis = analyzeWorkload({ ...input, name, description });

    const created = await prisma.workloadScenario.create({
      data: {
        name,
        description: description ?? null,
        industry: input.applicationType,
        teamSize: Math.max(1, Math.round(input.users / 500)),
        inputJson: { ...input, name, description } as unknown as Prisma.InputJsonValue,
        recommendedModel: analysis.recommended.shortLabel,
        recommendedDeployment: analysis.deploymentAdvice.recommended,
        recommendedPricing: analysis.recommended.pricingTag,
        estimatedMonthlyCost: analysis.recommended.breakdown.totalMonthly,
        annualProjectedCost: analysis.recommended.breakdown.totalAnnual,
        savingsVsWorst: analysis.estimatedAnnualSavings,
        confidenceScore: analysis.confidenceScore,
        analysisJson: analysis as unknown as Prisma.InputJsonValue,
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
