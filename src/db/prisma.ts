import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL;
  return Boolean(url && url.trim().length > 0 && url.startsWith("postgres"));
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export class DatabaseUnavailableError extends Error {
  public readonly code = "DATABASE_UNAVAILABLE";
  constructor(message = "PostgreSQL database is not configured or unreachable. Set DATABASE_URL and DIRECT_URL in .env.local (Neon or Supabase free tier) and run Prisma migrations.") {
    super(message);
    this.name = "DatabaseUnavailableError";
  }
}

export function ensureDatabaseConfigured(): void {
  if (!isDatabaseConfigured()) {
    throw new DatabaseUnavailableError();
  }
}

export function mapDatabaseError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  if (err instanceof DatabaseUnavailableError) {
    return { status: 503, code: err.code, message: err.message };
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes("Can't reach database server") ||
    msg.includes("Environment variable not found: DATABASE_URL") ||
    msg.includes("P1001") ||
    msg.includes("P1012") ||
    msg.includes("ECONNREFUSED")
  ) {
    return {
      status: 503,
      code: "DATABASE_UNAVAILABLE",
      message:
        "Unable to connect to PostgreSQL. Verify DATABASE_URL / DIRECT_URL in .env.local and ensure the database schema has been pushed (`npx prisma db push`).",
    };
  }
  if (msg.includes("P2025")) {
    return { status: 404, code: "NOT_FOUND", message: "Requested record was not found." };
  }
  if (msg.includes("P2002")) {
    return { status: 409, code: "CONFLICT", message: "A record with this unique value already exists." };
  }
  if (msg.includes("P2021")) {
    return {
      status: 503,
      code: "SCHEMA_NOT_INITIALIZED",
      message:
        "Database connected, but CloudWise tables are missing. Run `npx prisma db push` to create the schema.",
    };
  }
  return {
    status: 500,
    code: "INTERNAL_ERROR",
    message: "Database operation failed. Please check server logs.",
  };
}
