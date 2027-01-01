import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionCookie, findUserByEmail, verifyPassword } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

export async function POST(req: Request) {
  let parsed;
  try {
    const body = await req.json();
    parsed = LoginSchema.safeParse(body);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;
  const row = await findUserByEmail(email);

  if (!row || !verifyPassword(password, row.password_hash)) {
    return NextResponse.json(
      { error: "Incorrect email or password." },
      { status: 401 }
    );
  }

  await createSessionCookie(row.id);

  let interests: string[] = [];
  let preferences = {};
  try { interests = JSON.parse(row.interests_json || "[]"); } catch {}
  try { preferences = JSON.parse(row.preferences_json || "{}"); } catch {}

  return NextResponse.json({
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      interests,
      preferences,
      onboarded: Boolean(row.onboarded),
      createdAt: row.created_at,
    },
  });
}
