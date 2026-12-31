"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  KeyRound,
  Layers,
  Loader2,
  Search,
  Zap,
} from "lucide-react";
import { ActivityLog } from "@/components/ActivityLog";
import { AppShell } from "@/components/AppShell";
import { ReportView } from "@/components/ReportView";
import type { ActivityEvent, ResearchMode, ResearchReport } from "@/lib/types";

interface ApiStatus {
  produckConfigured: boolean;
  geminiConfigured: boolean;
  geminiModel: string;
}

function ResearchWorkspace() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";
  const initialMode = searchParams.get("mode") === "deep" ? "deep" : "quick";

  const [question, setQuestion] = useState(initialQ);
  const [mode, setMode] = useState<ResearchMode>(initialMode);
  const [isRunning, setIsRunning] = useState(false);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [report, setReport] = useState<ResearchReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [status, setStatus] = useState<ApiStatus | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d: ApiStatus) => setStatus(d))
      .catch(() => null);
  }, []);

  const runResearch = useCallback(
    async (overrideQ?: string, overrideMode?: ResearchMode) => {
      const targetQ = (overrideQ ?? question).trim();
      const targetMode = overrideMode ?? mode;

      if (targetQ.length < 3) {
        setErrorMsg("Please enter a research question (at least 3 characters).");
        return;
      }

      if (overrideQ) setQuestion(overrideQ);
      if (overrideMode) setMode(overrideMode);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsRunning(true);
      setEvents([]);
      setReport(null);
      setErrorMsg(null);

      try {
        const res = await fetch("/api/research", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: targetQ, mode: targetMode }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
          throw new Error(errJson.error || `Request failed (HTTP ${res.status})`);
        }

        if (!res.body) {
          throw new Error("Server did not return a live response stream.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() ?? "";

          for (const chunk of chunks) {
            const lines = chunk.split("\n");
            let eventType = "message";
            let dataRaw = "";

            for (const line of lines) {
              if (line.startsWith("event:")) {
                eventType = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataRaw += line.slice(5).trim();
              }
            }

            if (!dataRaw) continue;
            const parsed = JSON.parse(dataRaw);

            if (eventType === "activity") {
              setEvents((prev) => [...prev, parsed as ActivityEvent]);
            } else if (eventType === "report") {
              setReport(parsed as ResearchReport);
            } else if (eventType === "agent_error") {
              setErrorMsg(parsed.message || "Research failed.");
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setErrorMsg(err instanceof Error ? err.message : "Failed to run research.");
        }
      } finally {
        setIsRunning(false);
      }
    },
    [question, mode]
  );

  const missingKeys =
    status && (!status.produckConfigured || !status.geminiConfigured);

  return (
    <div className="space-y-6">
      {/* Missing Key Warning */}
      {missingKeys && (
        <div className="flex items-start gap-3 rounded-3xl border border-[#EE7022] bg-[#FFC15C]/50 p-4 text-sm text-[#5B1A03]">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#5B1A03]" />
          <div>
            <p className="font-bold">API keys needed in .env</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              {!status.produckConfigured && (
                <span className="mr-2 font-semibold">• PRODUCK_API_KEY is empty.</span>
              )}
              {!status.geminiConfigured && (
                <span className="font-semibold">• GEMINI_API_KEY is empty.</span>
              )}{" "}
              Paste your keys into <code className="rounded bg-white px-1.5 py-0.5 font-mono">.env</code> and restart <code className="rounded bg-white px-1.5 py-0.5 font-mono">npm run dev</code>.
              Configured Gemini model: <code className="rounded bg-white px-1.5 py-0.5 font-mono">{status.geminiModel}</code>.
            </p>
          </div>
        </div>
      )}

      {/* Search Card */}
      <section className="rounded-3xl border border-[#EED49B] bg-white p-6 shadow-sm">
        <h1 className="font-display text-2xl font-extrabold text-[#5B1A03]">
          New Research
        </h1>
        <p className="mt-1 text-sm text-[#84452E]">
          Ask about any topic. Choose Quick Answer for a focused lookup or Deep Research for cross-checked multi-source depth.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runResearch();
          }}
          className="mt-4 space-y-4"
        >
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g., What are the opportunities and challenges of grid-scale solar energy in India?"
            rows={3}
            className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-3 text-sm text-[#5B1A03] placeholder:text-[#84452E]/65 focus:border-[#EE7022] focus:outline-none focus:ring-2 focus:ring-[#EE7022]/30"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Mode toggle */}
            <div className="inline-flex rounded-full border border-[#EED49B] bg-[#FFF9E6] p-1">
              <button
                type="button"
                onClick={() => setMode("quick")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                  mode === "quick"
                    ? "bg-[#EE7022] text-[#5B1A03] shadow-sm"
                    : "text-[#5B1A03] hover:bg-[#FFC15C]/50"
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                Quick Answer
              </button>
              <button
                type="button"
                onClick={() => setMode("deep")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                  mode === "deep"
                    ? "bg-[#EE7022] text-[#5B1A03] shadow-sm"
                    : "text-[#5B1A03] hover:bg-[#FFC15C]/50"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Deep Research
              </button>
            </div>

            <button
              type="submit"
              disabled={isRunning}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#EE7022] px-6 py-2.5 text-sm font-extrabold text-[#5B1A03] shadow-sm transition-colors hover:bg-[#D96117] disabled:opacity-60"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Researching...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4 stroke-[2.5]" />
                  Run Research
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Error Card */}
      {errorMsg && (
        <div className="flex items-start gap-3 rounded-3xl border border-[#EE7022] bg-[#FFC15C]/55 p-5">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#5B1A03]" />
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#5B1A03]">
              Research Error
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#5B1A03]">
              {errorMsg}
            </p>
          </div>
        </div>
      )}

      {/* Main Split View: Live Activity + Report */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-24">
            <ActivityLog events={events} isRunning={isRunning} />
          </div>
        </div>

        <div className="lg:col-span-8">
          {report ? (
            <ReportView
              report={report}
              onFollowUp={(fq) => runResearch(fq, mode)}
            />
          ) : isRunning ? (
            <div className="rounded-3xl border border-[#EED49B] bg-white p-10 text-center shadow-sm">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#EE7022]" />
              <h2 className="mt-4 font-display text-lg font-bold text-[#5B1A03]">
                Gathering &amp; cross-checking sources…
              </h2>
              <p className="mt-1 text-sm text-[#84452E]">
                Follow the Live Activity Log on the left to see each API call as it finishes.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-[#EED49B] bg-white/80 p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFC15C] text-[#5B1A03]">
                <Search className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-[#5B1A03]">
                Your research report will appear here
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-[#84452E]">
                Enter any question above and pick Quick Answer or Deep Research to generate an adapted report with verified API sources.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResearchPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="py-12 text-center text-sm text-[#84452E]">
            Loading research workspace…
          </div>
        }
      >
        <ResearchWorkspace />
      </Suspense>
    </AppShell>
  );
}
