import { NextResponse } from "next/server";
import { z } from "zod";
import {
  destroyCurrentSession,
  findUserByEmail,
  getCurrentUser,
  normalizePreferences,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  interests: z.array(z.string().trim().min(1).max(60)).max(23).default([]),
  defaultMode: z.enum(["quick", "deep"]).default("quick"),
  answerStyle: z.enum(["simple", "expert", "concise", "balanced", "detailed"]).default("simple"),
});

const DeleteSchema = z.object({
  password: z.string().min(1, "Please enter your password to delete your account."),
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  let parsed;
  try {
    parsed = UpdateSchema.safeParse(await req.json());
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
    sql: "UPDATE users SET name = ?, interests_json = ?, preferences_json = ? WHERE id = ?",
    args: [
      parsed.data.name,
      JSON.stringify(parsed.data.interests),
      JSON.stringify(preferences),
      user.id,
    ],
  });

  return NextResponse.json({
    ok: true,
    user: { ...user, name: parsed.data.name, interests: parsed.data.interests, preferences },
  });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  let parsed;
  try {
    parsed = DeleteSchema.safeParse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Password is required." },
      { status: 400 }
    );
  }

  const row = await findUserByEmail(user.email);
  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  }

  const db = await getDb();
  await db.execute({ sql: "DELETE FROM reports WHERE user_id = ?", args: [user.id] });
  await db.execute({ sql: "DELETE FROM notifications WHERE user_id = ?", args: [user.id] });
  await db.execute({ sql: "DELETE FROM password_resets WHERE user_id = ?", args: [user.id] });
  await db.execute({ sql: "DELETE FROM sessions WHERE user_id = ?", args: [user.id] });
  await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [user.id] });
  await destroyCurrentSession();

  return NextResponse.json({ ok: true });
}
