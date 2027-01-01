import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionCookie, createUser, findUserByEmail } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SignupSchema = z
  .object({
    name: z.string().trim().min(2, "Please enter your name (at least 2 characters).").max(80),
    email: z.string().trim().email("Please enter a valid email address.").max(120),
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
    parsed = SignupSchema.safeParse(body);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const { name, email, password } = parsed.data;
  const existing = await findUserByEmail(email);
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists. Please log in." },
      { status: 409 }
    );
  }

  const user = await createUser({ name, email, password });
  await createSessionCookie(user.id);

  return NextResponse.json({ user }, { status: 201 });
}
