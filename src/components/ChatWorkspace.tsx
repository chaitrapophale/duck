"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  Layers,
  Loader2,
  RotateCcw,
  Zap,
} from "lucide-react";
import { type PublicReport, ReportView } from "@/components/ReportView";
import type { ResearchMode } from "@/lib/types";

interface ChatTurn {
  id: string;
  question: string;
  mode: ResearchMode;
  report?: PublicReport;
  error?: string;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function ChatWorkspace({
  userName,
  initialQuestion = "",
}: {
  userName: string;
  initialQuestion?: string;
}) {
  const [question, setQuestion] = useState(initialQuestion);
  const [mode, setMode] = useState<ResearchMode>("quick");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const firstName = userName.trim().split(/\s+/)[0] || "there";

  useEffect(() => {
    if (turns.length > 0 || isRunning) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [turns, isRunning]);

  const askQuestion = useCallback(
    async (rawQ?: string, overrideMode?: ResearchMode) => {
      const targetQ = (rawQ ?? question).trim();
      const targetMode = overrideMode ?? mode;
      if (targetQ.length < 3 || isRunning) return;

      const turnId = crypto.randomUUID();
      setQuestion("");
      setIsRunning(true);
      setTurns((prev) => [...prev, { id: turnId, question: targetQ, mode: targetMode }]);

      try {
        const res = await fetch("/api/research", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: targetQ, mode: targetMode }),
        });

        const raw = await res.text();
        let data: { report?: PublicReport; error?: string } = {};
        try {
          data = JSON.parse(raw);
        } catch {
          throw new Error("The search service is busy. Please try again.");
        }

        if (!res.ok || data.error || !data.report) {
          throw new Error(data.error || "The search service is busy. Please try again.");
        }

        setTurns((prev) =>
          prev.map((t) => (t.id === turnId ? { ...t, report: data.report } : t))
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "The search service is busy. Please try again.";
        setTurns((prev) =>
          prev.map((t) => (t.id === turnId ? { ...t, error: msg } : t))
        );
      } finally {
        setIsRunning(false);
      }
    },
    [question, mode, isRunning]
  );

  const retryTurn = (turn: ChatTurn) => {
    setTurns((prev) => prev.filter((t) => t.id !== turn.id));
    askQuestion(turn.question, turn.mode);
  };

  const isEmpty = turns.length === 0;

  return (
    <div className="flex flex-1 flex-col">
      {isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center py-12 sm:py-20">
          <h1 className="font-display text-center text-3xl font-extrabold tracking-tight text-[#5B1A03] sm:text-4xl">
            {getGreeting()}, {firstName}
          </h1>
          <p className="mt-2.5 text-center text-sm text-[#84452E] sm:text-base">
            What would you like to research today?
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion();
            }}
            className="mt-8 w-full max-w-2xl"
          >
            <div className="rounded-3xl border border-[#EED49B] bg-white p-3 shadow-sm transition-shadow focus-within:border-[#EE7022] focus-within:shadow-md">
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    askQuestion();
                  }
                }}
                placeholder="Ask anything…"
                rows={3}
                className="w-full resize-none bg-transparent px-3 pt-2 text-[15px] text-[#5B1A03] placeholder:text-[#84452E]/60 focus:outline-none"
              />
              <div className="mt-2 flex items-center justify-between px-2 pb-1">
                <span className="text-xs font-medium text-[#84452E]">
                  {mode === "quick" ? "Short answer with sources" : "Detailed research report"}
                </span>
                <button
                  type="submit"
                  disabled={isRunning || question.trim().length < 3}
                  aria-label="Send question"
                  className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EE7022] text-[#5B1A03] shadow-sm transition-transform hover:scale-105 hover:bg-[#D96117] disabled:opacity-45 disabled:hover:scale-100"
                >
                  <ArrowUp className="h-5 w-5 stroke-[2.5]" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setMode("quick")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                  mode === "quick"
                    ? "border-[#EE7022] bg-[#FFC15C] text-[#5B1A03]"
                    : "border-[#EED49B] bg-white text-[#5B1A03] hover:bg-[#FFC15C]/40"
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                Quick Answer
              </button>
              <button
                type="button"
                onClick={() => setMode("deep")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-colors ${
                  mode === "deep"
                    ? "border-[#EE7022] bg-[#FFC15C] text-[#5B1A03]"
                    : "border-[#EED49B] bg-white text-[#5B1A03] hover:bg-[#FFC15C]/40"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Deep Research
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          <div className="flex-1 space-y-6 pb-8">
            {turns.map((turn) => (
              <div key={turn.id} className="space-y-3">
                {/* User bubble */}
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-3xl rounded-br-md border border-[#EED49B] bg-[#FFC15C]/65 px-5 py-3 text-sm font-medium text-[#5B1A03] shadow-xs">
                    {turn.question}
                  </div>
                </div>

                {/* Assistant response */}
                {turn.report ? (
                  <ReportView report={turn.report} />
                ) : turn.error ? (
                  <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#EE7022] bg-[#FFC15C]/45 p-4 text-sm text-[#5B1A03] sm:flex-row sm:items-center">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{turn.error}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => retryTurn(turn)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#EE7022] px-4 py-1.5 text-xs font-extrabold text-[#5B1A03] hover:bg-[#D96117]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-3xl border border-[#EED49B] bg-white px-5 py-3 text-sm font-semibold text-[#5B1A03] shadow-xs">
                    <Loader2 className="h-4 w-4 animate-spin text-[#EE7022]" />
                    <span>Searching...</span>
                  </div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Sticky follow-up input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion();
            }}
            className="sticky bottom-4 mt-auto"
          >
            <div className="flex items-end gap-2 rounded-3xl border border-[#EED49B] bg-white p-2.5 shadow-md focus-within:border-[#EE7022]">
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    askQuestion();
                  }
                }}
                placeholder="Ask a follow-up question…"
                rows={1}
                className="max-h-32 flex-1 resize-none bg-transparent px-3 py-2 text-sm text-[#5B1A03] placeholder:text-[#84452E]/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isRunning || question.trim().length < 3}
                aria-label="Send follow-up"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EE7022] text-[#5B1A03] transition-colors hover:bg-[#D96117] disabled:opacity-45"
              >
                <ArrowUp className="h-5 w-5 stroke-[2.5]" />
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
