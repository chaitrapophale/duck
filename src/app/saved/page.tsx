"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface ReportSummary {
  id: string;
  question: string;
  mode: string;
  topicDomain: string;
  title: string;
  createdAt: string;
  saved: boolean;
  sourceCount: number;
}

export default function SavedPage() {
  const [user, setUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/reports").then((r) => r.json()),
    ])
      .then(([me, rep]) => {
        setUser(me.user ?? null);
        const list = Array.isArray(rep.reports) ? rep.reports : [];
        setReports(list.filter((r: ReportSummary) => r.saved));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleUnsave = async (id: string) => {
    const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saved: false }),
    });
    if (res.ok) setReports((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#5B1A03]">Saved</h1>
          <p className="text-sm text-[#84452E]">Research reports you bookmarked</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-[#84452E]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#EE7022]" />
            Loading saved reports…
          </div>
        ) : !user ? (
          <div className="rounded-3xl border border-[#EED49B] bg-white p-8 text-center text-sm text-[#84452E]">
            Please <Link href="/login" className="font-bold text-[#5B1A03] underline">log in</Link> to view your saved reports.
          </div>
        ) : reports.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#EED49B] bg-white p-8 text-center text-sm text-[#84452E]">
            No saved reports yet. Click <strong>Save</strong> on any answer to keep it here.
          </div>
        ) : (
          <ul className="space-y-3">
            {reports.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-3xl border border-[#EED49B] bg-white p-4 shadow-xs"
              >
                <Link href={`/reports/${item.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#FFC15C] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#5B1A03]">
                      {item.mode}
                    </span>
                    <span className="text-[11px] text-[#84452E]">
                      {new Date(item.createdAt).toLocaleDateString()} · {item.sourceCount} sources
                    </span>
                  </div>
                  <div className="mt-1 truncate font-display text-sm font-bold text-[#5B1A03]">
                    {item.title}
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => handleUnsave(item.id)}
                  aria-label="Remove bookmark"
                  className="rounded-xl border border-[#EE7022] bg-[#FFC15C] p-2 text-[#5B1A03]"
                >
                  <Bookmark className="h-4 w-4 fill-current" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
