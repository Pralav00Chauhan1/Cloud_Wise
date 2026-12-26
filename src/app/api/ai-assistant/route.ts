import { NextResponse } from "next/server";
import { z } from "zod";
import {
  parseWorkloadPromptFallback,
  type SuggestedWorkloadFields,
} from "@/lib/ai/workload-parser";

const aiRequestSchema = z.object({
  prompt: z.string().trim().min(6, "Please enter a brief workload description.").max(1000),
});

const aiOutputSchema = z.object({
  name: z.string().min(2).max(120),
  applicationType: z.enum([
    "college-erp",
    "food-delivery",
    "e-commerce",
    "office-application",
    "custom-web-api",
  ]),
  users: z.coerce.number().int().min(10).max(5_000_000),
  storageGb: z.coerce.number().min(1).max(1_000_000),
  monthlyEgressGb: z.coerce.number().min(0).max(1_000_000),
  requiresOsControl: z.boolean(),
  requiresCampusResidency: z.boolean(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = aiRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid workload description (at least 6 characters)." },
        { status: 400 }
      );
    }

    const prompt = parsed.data.prompt;
    const fallback = parseWorkloadPromptFallback(prompt);
    const hfKey = process.env.HUGGINGFACE_API_KEY?.trim();

    if (!hfKey) {
      return NextResponse.json(
        {
          mode: "fallback",
          provider: "Local Deterministic Parser (No HF API Key)",
          message:
            "Free Hugging Face API key not configured — extracted workload fields locally. Review and adjust any value manually before running analysis.",
          suggestedFields: fallback,
        },
        { status: 200 }
      );
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const hfRes = await fetch(
        "https://router.huggingface.co/hf-inference/models/Qwen/Qwen2.5-7B-Instruct/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${hfKey}`,
            "Content-Type": "application/json",
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: "Qwen/Qwen2.5-7B-Instruct",
            temperature: 0.1,
            max_tokens: 260,
            messages: [
              {
                role: "system",
                content:
                  'Extract cloud workload form fields as strict JSON ONLY with keys: name (string), applicationType ("college-erp"|"food-delivery"|"e-commerce"|"office-application"|"custom-web-api"), users (number), storageGb (number), monthlyEgressGb (number), requiresOsControl (boolean), requiresCampusResidency (boolean). Do not include prices or recommendations.',
              },
              { role: "user", content: prompt },
            ],
          }),
        }
      );
      clearTimeout(timeout);

      if (!hfRes.ok) {
        throw new Error(`Hugging Face returned ${hfRes.status}`);
      }

      const hfJson = await hfRes.json();
      const rawText: string = hfJson?.choices?.[0]?.message?.content ?? "";
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON object returned by AI model.");

      const validatedAi = aiOutputSchema.safeParse(JSON.parse(jsonMatch[0]));
      if (!validatedAi.success) throw new Error("AI JSON failed schema validation.");

      const merged: SuggestedWorkloadFields = {
        ...validatedAi.data,
        trafficCurve24h: fallback.trafficCurve24h,
      };

      return NextResponse.json(
        {
          mode: "ai",
          provider: "Hugging Face (Qwen2.5-7B-Instruct)",
          message:
            "Suggested form values extracted by Hugging Face AI. CloudWise's deterministic engines will compute all recommendations and costs.",
          suggestedFields: merged,
        },
        { status: 200 }
      );
    } catch {
      return NextResponse.json(
        {
          mode: "fallback",
          provider: "Local Fallback Parser (AI Service Unavailable)",
          message:
            "AI service is currently unavailable — fell back cleanly to local extraction. You can edit any form field manually.",
          suggestedFields: fallback,
        },
        { status: 200 }
      );
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse workload prompt." },
      { status: 500 }
    );
  }
}
