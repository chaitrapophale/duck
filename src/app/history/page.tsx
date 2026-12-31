"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Loader2, Search, Trash2 } from "lucide-react";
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

export default function HistoryPage() {
  const [user, setUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/reports").then((r) => r.json()),
    ])
      .then(([me, rep]) => {
        setUser(me.user ?? null);
        setReports(Array.isArray(rep.reports) ? rep.reports : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setReports((prev) => prev.filter((r) => r.id !== id));
    }
  };

  const handleToggleSave = async (item: ReportSummary) => {
    const res = await fetch(`/api/reports/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saved: !item.saved }),
    });
    if (res.ok) {
      setReports((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, saved: !r.saved } : r))
      );
    }
  };

  const filtered = reports.filter((r) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return r.title.toLowerCase().includes(q) || r.question.toLowerCase().includes(q) || r.topicDomain.toLowerCase().includes(q);
  });

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#5B1A03]">History</h1>
            <p className="text-sm text-[#84452E]">Your past research and answers</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#84452E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter history…"
              className="w-full rounded-full border border-[#EED49B] bg-white py-2 pl-9 pr-4 text-xs text-[#5B1A03] placeholder:text-[#84452E]/60 focus:border-[#EE7022] focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-[#84452E]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#EE7022]" />
            Loading history…
          </div>
        ) : !user ? (
          <div className="rounded-3xl border border-[#EED49B] bg-white p-8 text-center text-sm text-[#84452E]">
            Please <Link href="/login" className="font-bold text-[#5B1A03] underline">log in</Link> to view your research history.
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#EED49B] bg-white p-8 text-center text-sm text-[#84452E]">
            No research history yet. Start a new research query to see it here.
          </div>
        ) : (
          <ul className="space-y-3">
            {filtered.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-3xl border border-[#EED49B] bg-white p-4 shadow-xs"
              >
                <Link href={`/reports/${item.id}`} className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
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
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleSave(item)}
                    aria-label={item.saved ? "Unsave" : "Save"}
                    className={`rounded-xl border p-2 ${
                      item.saved
                        ? "border-[#EE7022] bg-[#FFC15C] text-[#5B1A03]"
                        : "border-[#EED49B] bg-[#FFF9E6] text-[#84452E] hover:bg-[#FFC15C]/50"
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${item.saved ? "fill-current" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete"
                    className="rounded-xl border border-[#EED49B] bg-[#FFF9E6] p-2 text-[#84452E] hover:border-[#EE7022] hover:text-[#5B1A03]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
