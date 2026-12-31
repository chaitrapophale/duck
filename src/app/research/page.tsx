"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  KeyRound,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { type PublicReport, ReportView } from "@/components/ReportView";
import { CATEGORIES } from "@/lib/categories";
import type { ResearchMode } from "@/lib/types";

interface ServiceStatus {
  produckConfigured: boolean;
  geminiConfigured: boolean;
}

function ResearchWorkspace() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";
  const initialMode = searchParams.get("mode") === "deep" ? "deep" : "quick";
  const initialCat = searchParams.get("category") ?? "auto";

  const [question, setQuestion] = useState(initialQ);
  const [mode, setMode] = useState<ResearchMode>(initialMode);
  const [category, setCategory] = useState<string>(initialCat);
  const [isRunning, setIsRunning] = useState(false);
  const [report, setReport] = useState<PublicReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [status, setStatus] = useState<ServiceStatus | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d: ServiceStatus) => setStatus(d))
      .catch(() => null);
  }, []);

  const runResearch = useCallback(
    async (overrideQ?: string, overrideMode?: ResearchMode) => {
      const targetQ = (overrideQ ?? question).trim();
      const targetMode = overrideMode ?? mode;

      if (targetQ.length < 3) {
        setErrorMsg("Please enter a question (at least 3 characters).");
        return;
      }

      if (overrideQ) setQuestion(overrideQ);
      if (overrideMode) setMode(overrideMode);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsRunning(true);
      setReport(null);
      setErrorMsg(null);

      try {
        const res = await fetch("/api/research", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: targetQ,
            mode: targetMode,
            category: category === "auto" ? null : category,
          }),
          signal: controller.signal,
        });

        const raw = await res.text();
        let data: { report?: PublicReport; error?: string } = {};
        try {
          data = JSON.parse(raw);
        } catch {
          // Never show raw HTML or non-JSON text to the user
          throw new Error("The search service is busy. Please try again.");
        }

        if (!res.ok || data.error) {
          throw new Error(data.error || "The search service is busy. Please try again.");
        }

        if (!data.report) {
          throw new Error("The search service is busy. Please try again.");
        }

        setReport(data.report);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "The search service is busy. Please try again."
          );
        }
      } finally {
        setIsRunning(false);
      }
    },
    [question, mode, category]
  );

  const missingKeys = status && (!status.produckConfigured || !status.geminiConfigured);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {missingKeys && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#EE7022] bg-[#FFC15C]/50 p-3.5 text-xs text-[#5B1A03]">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <strong>Setup needed:</strong> Add your search and AI keys to{" "}
            <code className="rounded bg-white px-1">.env</code> and restart the app.
          </p>
        </div>
      )}

      {/* Question Box */}
      <section className="rounded-3xl border border-[#EED49B] bg-white p-5 shadow-sm sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runResearch();
          }}
          className="space-y-3.5"
        >
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask anything — facts, concepts, news, comparisons, ideas, research…"
            rows={2}
            className="w-full resize-none rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-3 text-sm text-[#5B1A03] placeholder:text-[#84452E]/65 focus:border-[#EE7022] focus:outline-none focus:ring-2 focus:ring-[#EE7022]/30"
          />

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full border border-[#EED49B] bg-[#FFF9E6] p-1">
                <button
                  type="button"
                  onClick={() => setMode("quick")}
                  className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    mode === "quick"
                      ? "bg-[#EE7022] text-[#5B1A03]"
                      : "text-[#5B1A03] hover:bg-[#FFC15C]/50"
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  Quick
                </button>
                <button
                  type="button"
                  onClick={() => setMode("deep")}
                  className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    mode === "deep"
                      ? "bg-[#EE7022] text-[#5B1A03]"
                      : "text-[#5B1A03] hover:bg-[#FFC15C]/50"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Deep Research
                </button>
              </div>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Category (optional)"
                className="rounded-full border border-[#EED49B] bg-[#FFF9E6] px-3 py-1.5 text-xs font-semibold text-[#5B1A03] focus:border-[#EE7022] focus:outline-none"
              >
                <option value="auto">Auto-detect category</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={isRunning}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#EE7022] px-5 py-2 text-sm font-extrabold text-[#5B1A03] shadow-sm transition-colors hover:bg-[#D96117] disabled:opacity-60"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4 stroke-[2.5]" />
                  Ask
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Simple spinner only while working */}
      {isRunning && (
        <div className="flex items-center justify-center gap-2.5 rounded-3xl border border-[#EED49B] bg-white px-5 py-6 text-sm font-semibold text-[#5B1A03] shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-[#EE7022]" />
          <span>Searching...</span>
        </div>
      )}

      {/* Clean Error Card with Retry Button */}
      {errorMsg && !isRunning && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#EE7022] bg-[#FFC15C]/55 p-4 text-sm text-[#5B1A03] sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => runResearch()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#EE7022] px-4 py-1.5 text-xs font-extrabold text-[#5B1A03] hover:bg-[#D96117]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Answer / Deep Report */}
      {report && !isRunning && <ReportView report={report} />}
    </div>
  );
}

export default function ResearchPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="py-12 text-center text-sm text-[#84452E]">Loading…</div>
        }
      >
        <ResearchWorkspace />
      </Suspense>
    </AppShell>
  );
}
