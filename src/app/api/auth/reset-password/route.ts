import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, hashToken } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Schema = z
  .object({
    token: z.string().trim().min(10, "Invalid reset link."),
    password: z.string().min(8, "Password must be at least 8 characters.").max(128),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export async function POST(req: Request) {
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
  const tokenHash = hashToken(parsed.data.token);
  const row = db
    .prepare("SELECT id, user_id, expires_at, used FROM password_resets WHERE token_hash = ?")
    .get(tokenHash) as
    | { id: string; user_id: string; expires_at: string; used: number }
    | undefined;

  if (!row || row.used || new Date(row.expires_at).getTime() <= Date.now()) {
    return NextResponse.json(
      { error: "This reset link is invalid or has expired. Please request a new one." },
      { status: 400 }
    );
  }

  const newHash = hashPassword(parsed.data.password);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(newHash, row.user_id);
  db.prepare("UPDATE password_resets SET used = 1 WHERE id = ?").run(row.id);
  // Invalidate existing sessions after password change
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.user_id);

  return NextResponse.json({ ok: true, message: "Password updated. Please log in." });
}
