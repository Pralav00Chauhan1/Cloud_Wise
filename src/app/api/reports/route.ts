import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { ensureDatabaseConfigured, isDatabaseConfigured, mapDatabaseError, prisma } from "@/db/prisma";

const createReportSchema = z.object({
  title: z.string().trim().min(2).max(120),
  format: z.enum(["PDF_PRINT", "JSON", "CSV"]),
  scenarioIds: z.array(z.string()).default([]),
  summaryJson: z.record(z.string(), z.unknown()).default({}),
});

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ reports: [], databaseConnected: false }, { status: 200 });
  }
  try {
    const reports = await prisma.reportExport.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
    });
    return NextResponse.json({ reports, databaseConnected: true }, { status: 200 });
  } catch {
    return NextResponse.json({ reports: [], databaseConnected: false }, { status: 200 });
  }
}

export async function POST(req: Request) {
  try {
    ensureDatabaseConfigured();
    const body = await req.json();
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid report metadata.", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }
    const created = await prisma.reportExport.create({
      data: {
        title: parsed.data.title,
        format: parsed.data.format,
        scenarioIds: parsed.data.scenarioIds,
        summaryJson: parsed.data.summaryJson as Prisma.InputJsonValue,
      },
    });
    return NextResponse.json({ report: created }, { status: 201 });
  } catch (err) {
    const mapped = mapDatabaseError(err);
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}
