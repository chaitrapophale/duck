import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ReportView } from "@/components/ReportView";
import { getCurrentUser } from "@/lib/auth";
import { getReportByIdForUser } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SingleReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const found = await getReportByIdForUser(id, user.id);
  if (!found) notFound();

  const r = found.report;
  const publicReport = {
    id: r.id,
    question: r.question,
    mode: r.mode,
    category: r.category || r.topicDomain,
    categoryAutoDetected: r.categoryAutoDetected ?? true,
    title: r.title,
    disclaimer: r.disclaimer,
    shortAnswer: r.shortAnswer || r.summary,
    summary: r.summary,
    verdict: r.verdict ?? null,
    sections: r.sections ?? [],
    followUpQuestions: r.followUpQuestions ?? [],
    sources: r.sources ?? [],
    crossCheckNotes: r.crossCheckNotes ?? [],
    simpleActivity: r.simpleActivity ?? [],
    hasPartialFailures: (r.partialFailures?.length ?? 0) > 0,
    createdAt: r.createdAt,
  };

  return (
    <AppShell user={{ id: user.id, name: user.name, email: user.email }}>
      <div className="space-y-4">
        <Link
          href="/history"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#84452E] hover:text-[#5B1A03] print:hidden"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to History
        </Link>
        <ReportView report={publicReport} initialSaved={found.saved} />
      </div>
    </AppShell>
  );
}
