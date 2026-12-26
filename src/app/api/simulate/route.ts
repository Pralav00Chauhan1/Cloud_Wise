import { NextResponse } from "next/server";
import { runElasticitySimulation } from "@/lib/simulation/elasticity-engine";
import { simulationInputSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = simulationInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid elasticity simulation parameters.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const result = runElasticitySimulation(parsed.data, new Date().toISOString());
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to run simulation.",
        code: "SIMULATION_ERROR",
      },
      { status: 500 }
    );
  }
}
