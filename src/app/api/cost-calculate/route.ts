import { NextResponse } from "next/server";
import {
  AbesCostValidationError,
  calculateAbesCloudCosts,
} from "@/lib/calculations/abes-cost-engine";
import {
  calculateOnPremiseBreakEven,
  optimizeMixedIaasPricing,
} from "@/lib/calculations/advanced-finance";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const costResult = calculateAbesCloudCosts(body);
    const mixedOptimization = optimizeMixedIaasPricing(costResult.inputNormalized);

    const cloudBenchmark =
      costResult.options.find((o) => o.feasible && o.id !== "on-premise") ??
      costResult.cheapestFeasible ??
      costResult.options[0];
    const onPrem = costResult.options.find((o) => o.id === "on-premise");

    const breakEvenAnalysis = calculateOnPremiseBreakEven({
      cloudMonthlyExpenditureInr: cloudBenchmark.components.totalMonthlyInr,
      cloudOptionLabel: cloudBenchmark.shortLabel,
      storageGb: costResult.inputNormalized.storageGb,
      monthlyTransferOutGb: costResult.inputNormalized.monthlyTransferOutGb,
      onPremiseFeasible: Boolean(onPrem?.feasible),
      horizonMonths: 48,
    });

    return NextResponse.json(
      {
        ...costResult,
        mixedOptimization,
        breakEvenAnalysis,
      },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof AbesCostValidationError) {
      return NextResponse.json(
        { error: err.message, code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to calculate cloud costs.",
        code: "COST_CALCULATION_ERROR",
      },
      { status: 500 }
    );
  }
}
