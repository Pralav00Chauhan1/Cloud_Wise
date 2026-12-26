import { NextResponse } from "next/server";
import { analyzeWorkload } from "@/lib/calculations/cloud-engine";
import { workloadInputSchema } from "@/lib/validation/schemas";
import { isDatabaseConfigured, prisma } from "@/db/prisma";
import type { DecisionWeights } from "@/types/cloudwise";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = workloadInputSchema.safeParse(body?.input ?? body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid workload input parameters.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    let customWeights: Partial<DecisionWeights> | null = body?.customWeights ?? null;

    if (!customWeights && isDatabaseConfigured()) {
      try {
        const settings = await prisma.systemSettings.findUnique({ where: { id: "default" } });
        if (settings?.customWeightsJson) {
          customWeights = settings.customWeightsJson as Partial<DecisionWeights>;
        }
      } catch {
        // Fall back to default weights from centralized config if settings table is not yet initialized
      }
    }

    const analysis = analyzeWorkload(parsed.data, customWeights, new Date().toISOString());
    return NextResponse.json({ input: parsed.data, analysis }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to analyze workload.",
        code: "ANALYZE_ERROR",
      },
      { status: 500 }
    );
  }
}
