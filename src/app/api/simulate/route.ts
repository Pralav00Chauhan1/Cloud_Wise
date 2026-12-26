import { NextResponse } from "next/server";
import {
  ElasticityValidationError,
  simulateAbesElasticity,
} from "@/lib/simulation/abes-elasticity-engine";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = simulateAbesElasticity(body);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof ElasticityValidationError) {
      return NextResponse.json(
        { error: err.message, code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to run elasticity simulation.",
        code: "SIMULATION_ERROR",
      },
      { status: 500 }
    );
  }
}
