"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  XCircle,
} from "lucide-react";
import type { ActivityEvent } from "@/lib/types";

const STAGE_LABELS: Record<ActivityEvent["stage"], string> = {
  understand: "Understand",
  plan: "Plan",
  discover: "Discover APIs",
  execute: "Execute",
  analyse: "Cross-check",
  report: "Report",
  error: "Error",
  done: "Complete",
};

function StatusIcon({ status }: { status: ActivityEvent["status"] }) {
  if (status === "running") {
    return <Loader2 className="h-4 w-4 animate-spin text-[#EE7022] shrink-0" />;
  }
  if (status === "success") {
    return <CheckCircle2 className="h-4 w-4 text-[#5B1A03] shrink-0" />;
  }
  if (status === "warning") {
    return <AlertTriangle className="h-4 w-4 text-[#EE7022] shrink-0" />;
  }
  return <XCircle className="h-4 w-4 text-[#5B1A03] shrink-0" />;
}

export function ActivityLog({
  events,
  isRunning,
}: {
  events: ActivityEvent[];
  isRunning: boolean;
}) {
  return (
    <div className="rounded-3xl border border-[#EED49B] bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-[#5B1A03]">
            Live Activity Log
          </h2>
          <p className="text-xs text-[#84452E]">
            Shows each research step, API route used, and status
          </p>
        </div>
        {isRunning && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC15C] px-3 py-1 text-xs font-bold text-[#5B1A03]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Working
          </span>
        )}
      </div>

      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#EED49B] bg-[#FFF9E6] px-4 py-8 text-center text-sm text-[#84452E]">
          Ask any question to watch the agent plan, discover APIs via Produck, execute calls, and build your report.
        </div>
      ) : (
        <ol className="space-y-3">
          {events.map((ev) => {
            const bgClass =
              ev.status === "error"
                ? "bg-[#FFC15C]/45 border-[#EE7022]"
                : ev.status === "warning"
                ? "bg-[#FFC15C]/30 border-[#FFC15C]"
                : ev.status === "running"
                ? "bg-[#FFF9E6] border-[#EE7022]/60"
                : "bg-[#FFF9E6] border-[#EED49B]";

            return (
              <li
                key={ev.id}
                className={`rounded-2xl border p-3.5 transition-colors ${bgClass}`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5">
                    <StatusIcon status={ev.status} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#FFC15C] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#5B1A03]">
                        {STAGE_LABELS[ev.stage]}
                      </span>
                      <span className="text-sm font-bold text-[#5B1A03]">
                        {ev.title}
                      </span>
                      {typeof ev.latencyMs === "number" && (
                        <span className="ml-auto text-[11px] font-medium text-[#84452E]">
                          {ev.latencyMs}ms
                        </span>
                      )}
                    </div>
                    {ev.api && (
                      <div className="mt-1 inline-block rounded-lg bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#5B1A03] border border-[#EED49B]">
                        {ev.api}
                      </div>
                    )}
                    {ev.detail && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[#84452E] break-words">
                        {ev.detail}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
