import { NextResponse } from "next/server";
import { z } from "zod";
import {
  findUserByEmail,
  getCurrentUser,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Please enter your current password."),
    newPassword: z.string().min(8, "New password must be at least 8 characters.").max(128),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "New passwords do not match.",
    path: ["confirmPassword"],
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: "New password must be different from your current password.",
    path: ["newPassword"],
  });

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  let parsed;
  try {
    parsed = ChangePasswordSchema.safeParse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const row = await findUserByEmail(user.email);
  if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 401 }
    );
  }

  const db = await getDb();
  const newHash = hashPassword(parsed.data.newPassword);
  await db.execute({ sql: "UPDATE users SET password_hash = ? WHERE id = ?", args: [newHash, user.id] });

  return NextResponse.json({ ok: true, message: "Password updated." });
}
