import { NextResponse } from "next/server";
import {
  getCloudRecommendation,
  RecommendationValidationError,
} from "@/services/recommendation.service";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = getCloudRecommendation(body);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof RecommendationValidationError) {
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
        error: err instanceof Error ? err.message : "Failed to compute cloud recommendation.",
        code: "RECOMMENDATION_ERROR",
      },
      { status: 500 }
    );
  }
}
