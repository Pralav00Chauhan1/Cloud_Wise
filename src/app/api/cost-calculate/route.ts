import { NextResponse } from "next/server";
import {
  AbesCostValidationError,
  calculateAbesCloudCosts,
} from "@/lib/calculations/abes-cost-engine";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = calculateAbesCloudCosts(body);
    return NextResponse.json(result, { status: 200 });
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
