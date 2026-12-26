import { NextResponse } from "next/server";
import { compareRequestSchema } from "@/lib/validation/schemas";
import { ensureDatabaseConfigured, mapDatabaseError, prisma } from "@/db/prisma";

export async function POST(req: Request) {
  try {
    ensureDatabaseConfigured();
    const body = await req.json();
    const parsed = compareRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Select between 2 and 4 saved scenarios to compare.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const scenarios = await prisma.workloadScenario.findMany({
      where: { id: { in: parsed.data.scenarioIds } },
    });

    if (scenarios.length < 2) {
      return NextResponse.json(
        { error: "At least 2 matching scenarios were not found.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    const lowestCost = [...scenarios].sort(
      (a, b) => a.estimatedMonthlyCost - b.estimatedMonthlyCost
    )[0];
    const highestConfidence = [...scenarios].sort(
      (a, b) => b.confidenceScore - a.confidenceScore
    )[0];

    return NextResponse.json(
      {
        scenarios,
        summary: {
          lowestCostId: lowestCost.id,
          lowestCostMonthly: lowestCost.estimatedMonthlyCost,
          highestConfidenceId: highestConfidence.id,
          maxMonthlyDelta:
            Math.max(...scenarios.map((s) => s.estimatedMonthlyCost)) -
            lowestCost.estimatedMonthlyCost,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    const mapped = mapDatabaseError(err);
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}
