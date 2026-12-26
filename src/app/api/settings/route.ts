import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { DEFAULT_DECISION_WEIGHTS } from "@/config/cloud-pricing";
import { settingsUpdateSchema } from "@/lib/validation/schemas";
import { ensureDatabaseConfigured, isDatabaseConfigured, mapDatabaseError, prisma } from "@/db/prisma";

const DEFAULT_SETTINGS = {
  id: "default",
  organizationName: "CloudWise Advisory Lab",
  currency: "USD" as const,
  exchangeRateToInr: 84,
  defaultRegion: "ap-south-1" as const,
  defaultGrowthRatePct: 12,
  customWeightsJson: DEFAULT_DECISION_WEIGHTS,
  rateCardOverridesJson: null,
  updatedAt: new Date().toISOString(),
};

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { settings: DEFAULT_SETTINGS, persisted: false },
      { status: 200 }
    );
  }
  try {
    const settings = await prisma.systemSettings.upsert({
      where: { id: "default" },
      update: {},
      create: {
        id: "default",
        organizationName: DEFAULT_SETTINGS.organizationName,
        currency: DEFAULT_SETTINGS.currency,
        exchangeRateToInr: DEFAULT_SETTINGS.exchangeRateToInr,
        defaultRegion: DEFAULT_SETTINGS.defaultRegion,
        defaultGrowthRatePct: DEFAULT_SETTINGS.defaultGrowthRatePct,
      },
    });
    return NextResponse.json({ settings, persisted: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { settings: DEFAULT_SETTINGS, persisted: false },
      { status: 200 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    ensureDatabaseConfigured();
    const body = await req.json();
    const parsed = settingsUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid settings parameters.",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const updateData: Prisma.SystemSettingsUpdateInput = {};
    if (parsed.data.organizationName !== undefined)
      updateData.organizationName = parsed.data.organizationName;
    if (parsed.data.currency !== undefined) updateData.currency = parsed.data.currency;
    if (parsed.data.exchangeRateToInr !== undefined)
      updateData.exchangeRateToInr = parsed.data.exchangeRateToInr;
    if (parsed.data.defaultRegion !== undefined)
      updateData.defaultRegion = parsed.data.defaultRegion;
    if (parsed.data.defaultGrowthRatePct !== undefined)
      updateData.defaultGrowthRatePct = parsed.data.defaultGrowthRatePct;
    if (parsed.data.customWeightsJson !== undefined) {
      updateData.customWeightsJson =
        parsed.data.customWeightsJson === null
          ? Prisma.JsonNull
          : (parsed.data.customWeightsJson as unknown as Prisma.InputJsonValue);
    }

    const settings = await prisma.systemSettings.upsert({
      where: { id: "default" },
      update: updateData,
      create: {
        id: "default",
        organizationName: parsed.data.organizationName ?? DEFAULT_SETTINGS.organizationName,
        currency: parsed.data.currency ?? DEFAULT_SETTINGS.currency,
        exchangeRateToInr: parsed.data.exchangeRateToInr ?? DEFAULT_SETTINGS.exchangeRateToInr,
        defaultRegion: parsed.data.defaultRegion ?? DEFAULT_SETTINGS.defaultRegion,
        defaultGrowthRatePct:
          parsed.data.defaultGrowthRatePct ?? DEFAULT_SETTINGS.defaultGrowthRatePct,
      },
    });

    return NextResponse.json({ settings, persisted: true }, { status: 200 });
  } catch (err) {
    const mapped = mapDatabaseError(err);
    return NextResponse.json(
      { error: mapped.message, code: mapped.code },
      { status: mapped.status }
    );
  }
}
