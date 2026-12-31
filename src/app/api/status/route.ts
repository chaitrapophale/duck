import { NextResponse } from "next/server";
import { getGeminiStatus } from "@/lib/gemini";
import { hasProduckKey } from "@/lib/produck";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const gemini = getGeminiStatus();
  return NextResponse.json({
    produckConfigured: hasProduckKey(),
    geminiConfigured: gemini.configured,
    geminiModel: gemini.model,
  });
}
