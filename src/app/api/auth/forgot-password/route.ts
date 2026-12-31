import { randomBytes, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { findUserByEmail, hashToken } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Schema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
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
      { error: parsed.error.issues[0]?.message || "Invalid email." },
      { status: 400 }
    );
  }

  const user = findUserByEmail(parsed.data.email);
  if (user) {
    const db = getDb();
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes

    db.prepare("DELETE FROM password_resets WHERE user_id = ?").run(user.id);
    db.prepare(
      "INSERT INTO password_resets (id, user_id, token_hash, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, ?)"
    ).run(randomUUID(), user.id, tokenHash, expiresAt.toISOString(), now.toISOString());

    const origin = req.headers.get("origin") || "http://localhost:3000";
    const resetLink = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}`;

    // No email service configured — print strictly in the server terminal only
    console.log("\n==================================================");
    console.log(`[Password Reset] For: ${user.email}`);
    console.log(`[Password Reset] Link (expires in 30 min): ${resetLink}`);
    console.log("==================================================\n");
  }

  // Generic safe response to avoid leaking whether an email exists
  return NextResponse.json({
    ok: true,
    message:
      "If an account exists for that email, a one-time reset link has been generated (printed in the server terminal).",
  });
}
