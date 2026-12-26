import { connection, NextResponse } from "next/server";
import { getHealthPayload } from "@/services/health.service";

/**
 * Mandatory Hackathon Health Endpoint (GET /health).
 * Returns configured university roll number, problem number (2),
 * actual Git commit hash, and live PostgreSQL connectivity status.
 */
export async function GET() {
  await connection();
  const payload = await getHealthPayload();
  return NextResponse.json(payload, { status: 200 });
}
