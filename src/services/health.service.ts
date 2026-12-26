import { execSync } from "node:child_process";
import { CLOUD_CONFIG_VERSION } from "@/config/cloud-pricing";
import { ABES_RATE_CARD } from "@/config/abes-rate-card";
import { isDatabaseConfigured, prisma } from "@/db/prisma";

function resolveGitCommitHash(): string | null {
  const envSha =
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    process.env.GIT_COMMIT_SHA?.trim() ||
    null;
  if (envSha) return envSha;

  try {
    const sha = execSync("git rev-parse HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 1500,
    })
      .toString()
      .trim();
    return sha || null;
  } catch {
    return null;
  }
}

export async function getHealthPayload() {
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

  const rawRoll = process.env.UNIVERSITY_ROLL_NUMBER?.trim() || null;
  const gitCommitHash = resolveGitCommitHash();

  return {
    status: "ok" as const,
    service: "cloudwise-backend",
    problemNumber: 2,
    universityRollNumber: rawRoll,
    rollNumberConfigured: Boolean(rawRoll),
    gitCommitHash,
    configVersion: CLOUD_CONFIG_VERSION,
    rateCard: ABES_RATE_CARD.name,
    timestamp: new Date().toISOString(),
    database: {
      configured,
      status: dbStatus,
      latencyMs,
      error: dbError,
    },
  };
}
