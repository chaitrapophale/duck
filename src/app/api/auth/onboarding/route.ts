import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, normalizePreferences } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Schema = z.object({
  interests: z.array(z.string().trim().min(1).max(60)).max(23).default([]),
  defaultMode: z.enum(["quick", "deep"]).default("quick"),
  answerStyle: z.enum(["simple", "expert", "concise", "balanced", "detailed"]).default("simple"),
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

  const db = await getDb();
  const preferences = normalizePreferences({
    ...user.preferences,
    defaultMode: parsed.data.defaultMode,
    answerStyle: parsed.data.answerStyle,
  });

  await db.execute({
    sql: "UPDATE users SET interests_json = ?, preferences_json = ?, onboarded = 1 WHERE id = ?",
    args: [JSON.stringify(parsed.data.interests), JSON.stringify(preferences), user.id],
  });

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
