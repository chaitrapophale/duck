import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getReportByIdForUser } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    const found = getReportByIdForUser(id, user.id);
    if (!found) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }
    return NextResponse.json(found);
  } catch {
    return NextResponse.json({ error: "Could not load report." }, { status: 500 });
  }
}
