import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listRecentReportsForUser } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in to view your research." }, { status: 401 });
  }
  try {
    const reports = await listRecentReportsForUser(user.id, 30);
    return NextResponse.json({ reports });
  } catch {
    return NextResponse.json({ error: "Could not load reports." }, { status: 500 });
  }
}
