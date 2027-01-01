import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT id, title, message, report_id, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40",
    args: [user.id],
  });

  return NextResponse.json({
    notifications: res.rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      message: String(r.message),
      reportId: r.report_id ? String(r.report_id) : null,
      isRead: Boolean(Number(r.is_read)),
      createdAt: String(r.created_at),
    })),
  });
}

export async function PATCH() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  const db = await getDb();
  await db.execute({
    sql: "UPDATE notifications SET is_read = 1 WHERE user_id = ?",
    args: [user.id],
  });
  return NextResponse.json({ ok: true });
}
