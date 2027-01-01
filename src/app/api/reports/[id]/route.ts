import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getDb, getReportByIdForUser } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PatchSchema = z.object({
  saved: z.boolean(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in to view this report." }, { status: 401 });
  }
  try {
    const { id } = await context.params;
    const found = await getReportByIdForUser(id, user.id);
    if (!found) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }
    return NextResponse.json(found);
  } catch {
    return NextResponse.json({ error: "Could not load report." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }
  const { id } = await context.params;
  let parsed;
  try {
    parsed = PatchSchema.safeParse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input." }, { status: 400 });
  }

  const db = await getDb();
  const result = await db.execute({
    sql: "UPDATE reports SET saved = ? WHERE id = ? AND user_id = ?",
    args: [parsed.data.saved ? 1 : 0, id, user.id],
  });

  if (result.rowsAffected === 0) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  if (parsed.data.saved && user.preferences.notificationsEnabled !== false) {
    await db.execute({
      sql: "INSERT INTO notifications (id, user_id, title, message, report_id, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
      args: [
        randomUUID(),
        user.id,
        "Report saved",
        "Added to your Saved research.",
        id,
        new Date().toISOString(),
      ],
    });
  }

  return NextResponse.json({ ok: true, saved: parsed.data.saved });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }
  const { id } = await context.params;
  const db = await getDb();
  const result = await db.execute({
    sql: "DELETE FROM reports WHERE id = ? AND user_id = ?",
    args: [id, user.id],
  });

  if (result.rowsAffected === 0) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
