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
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, title, message, report_id, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40"
    )
    .all(user.id) as Array<{
    id: string;
    title: string;
    message: string;
    report_id: string | null;
    is_read: number;
    created_at: string;
  }>;

  return NextResponse.json({
    notifications: rows.map((r) => ({
      id: r.id,
      title: r.title,
      message: r.message,
      reportId: r.report_id,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    })),
  });
}

export async function PATCH() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  const db = getDb();
  db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(user.id);
  return NextResponse.json({ ok: true });
}
