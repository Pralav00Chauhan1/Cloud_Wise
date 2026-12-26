import { NextResponse } from "next/server";
import { EstimateValidationError, runCompleteEstimate } from "@/services/estimate.service";

export async function POST(req: Request) {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
        { status: 400 }
      );
    }

    const result = runCompleteEstimate(body);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof EstimateValidationError) {
      return NextResponse.json(
        {
          error: err.message,
          code: "VALIDATION_ERROR",
          details: err.details,
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to run workload estimate.",
        code: "ESTIMATE_ERROR",
      },
      { status: 500 }
    );
  }
}
