import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Schema = z.object({
  interests: z.array(z.string().trim().min(1).max(60)).max(23).default([]),
  defaultMode: z.enum(["quick", "deep"]).default("quick"),
  answerStyle: z.enum(["concise", "balanced", "detailed"]).default("concise"),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  let parsed;
  try {
    const body = await req.json();
    parsed = Schema.safeParse(body);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const db = getDb();
  const preferences = {
    defaultMode: parsed.data.defaultMode,
    answerStyle: parsed.data.answerStyle,
  };

  db.prepare(
    "UPDATE users SET interests_json = ?, preferences_json = ?, onboarded = 1 WHERE id = ?"
  ).run(JSON.stringify(parsed.data.interests), JSON.stringify(preferences), user.id);

  return NextResponse.json({
    ok: true,
    user: {
      ...user,
      interests: parsed.data.interests,
      preferences,
      onboarded: true,
    },
  });
}
