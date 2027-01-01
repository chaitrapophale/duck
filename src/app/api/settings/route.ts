import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, normalizePreferences } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SettingsSchema = z.object({
  answerStyle: z.enum(["simple", "expert"]),
  defaultMode: z.enum(["quick", "deep"]),
  language: z.string().trim().min(2).max(40),
  notificationsEnabled: z.boolean(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  return NextResponse.json({
    settings: normalizePreferences(user.preferences),
  });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  let parsed;
  try {
    parsed = SettingsSchema.safeParse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings." },
      { status: 400 }
    );
  }

  const nextSettings = normalizePreferences(parsed.data);
  const db = await getDb();
  await db.execute({
    sql: "UPDATE users SET preferences_json = ? WHERE id = ?",
    args: [JSON.stringify(nextSettings), user.id],
  });

  return NextResponse.json({ ok: true, settings: nextSettings });
}
