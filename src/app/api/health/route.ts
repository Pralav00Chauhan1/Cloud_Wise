import { NextResponse } from "next/server";
import { CLOUD_CONFIG_VERSION } from "@/config/cloud-pricing";
import { isDatabaseConfigured, prisma } from "@/db/prisma";

export async function GET() {
  const configured = isDatabaseConfigured();
  let dbStatus: "connected" | "not_configured" | "error" = configured
    ? "error"
    : "not_configured";
  let dbError: string | null = null;
  let latencyMs: number | null = null;

  if (configured) {
    const start = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      latencyMs = Date.now() - start;
      dbStatus = "connected";
    } catch (err) {
      dbStatus = "error";
      dbError = err instanceof Error ? err.message : "Database ping failed";
    }
  }

  return NextResponse.json(
    {
      status: "ok",
      service: "cloudwise-api",
      configVersion: CLOUD_CONFIG_VERSION,
      timestamp: new Date().toISOString(),
      database: {
        configured,
        status: dbStatus,
        latencyMs,
        error: dbError,
      },
    },
    { status: 200 }
  );
}
