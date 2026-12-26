import { connection, NextResponse } from "next/server";
import { getHealthPayload } from "@/services/health.service";

export async function GET() {
  await connection();
  const payload = await getHealthPayload();
  return NextResponse.json(payload, { status: 200 });
}
