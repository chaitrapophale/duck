"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  MessageSquarePlus,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import type { ResearchReport } from "@/lib/types";

export function ReportView({
  report,
  onFollowUp,
}: {
  report: ResearchReport;
  onFollowUp?: (question: string) => void;
}) {
  return (
    <article className="space-y-5">
      {/* Header Card */}
      <div className="rounded-3xl border border-[#EED49B] bg-white p-6 shadow-sm sm:p-7">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#EE7022] px-3 py-1 text-xs font-bold capitalize text-[#5B1A03]">
            {report.mode === "deep" ? "Deep Research" : "Quick Answer"}
          </span>
          <span className="rounded-full bg-[#FFC15C] px-3 py-1 text-xs font-bold capitalize text-[#5B1A03]">
            {report.topicDomain}
          </span>
          <span className="rounded-full border border-[#EED49B] bg-[#FFF9E6] px-3 py-1 text-xs font-semibold text-[#84452E]">
            Model: {report.modelUsed}
          </span>
          <span className="rounded-full border border-[#EED49B] bg-[#FFF9E6] px-3 py-1 text-xs font-semibold text-[#84452E]">
            {report.sources.length} source{report.sources.length === 1 ? "" : "s"}
          </span>
        </div>

        <h1 className="font-display text-2xl font-extrabold leading-tight text-[#5B1A03] sm:text-3xl">
          {report.title}
        </h1>
        <p className="mt-2 text-xs font-medium text-[#84452E]">
          Original question: &ldquo;{report.question}&rdquo;
        </p>

        {report.disclaimer && (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#EE7022] bg-[#FFC15C]/45 p-4">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#5B1A03]" />
            <p className="text-sm font-medium leading-relaxed text-[#5B1A03]">
              {report.disclaimer}
            </p>
          </div>
        )}

        <div className="mt-5 rounded-2xl bg-[#FFF9E6] border border-[#EED49B] p-4">
          <h2 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#84452E]">
            Executive Summary
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#5B1A03] sm:text-[15px]">
            {report.summary}
          </p>
        </div>
      </div>

      {/* Partial Failure Notice */}
      {report.partialFailures.length > 0 && (
        <div className="rounded-3xl border border-[#EE7022]/70 bg-[#FFC15C]/35 p-5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#5B1A03]" />
            <div>
              <h3 className="font-display text-sm font-bold text-[#5B1A03]">
                Partial Source Notice
              </h3>
              <p className="mt-1 text-xs text-[#5B1A03]">
                Some API calls could not complete, so the agent continued with the working sources:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#5B1A03]">
                {report.partialFailures.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Adaptive Sections */}
      <div className="grid gap-4">
        {report.sections.map((section) => (
          <section
            key={section.id}
            className="rounded-3xl border border-[#EED49B] bg-white p-6 shadow-sm"
          >
            <h2 className="font-display text-xl font-bold text-[#5B1A03]">
              {section.heading}
            </h2>
            {section.body && (
              <p className="mt-2.5 text-sm leading-relaxed text-[#5B1A03] whitespace-pre-line">
                {section.body}
              </p>
            )}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="mt-3 space-y-2">
                {section.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-[#5B1A03]">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#EE7022]" />
                    <span className="leading-relaxed">{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {/* Cross-check Notes */}
      {report.crossCheckNotes.length > 0 && (
        <section className="rounded-3xl border border-[#EED49B] bg-[#FFC15C]/40 p-6">
          <h2 className="font-display text-lg font-bold text-[#5B1A03]">
            Cross-check &amp; Verification Notes
          </h2>
          <ul className="mt-3 space-y-2">
            {report.crossCheckNotes.map((note, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-[#5B1A03]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5B1A03]" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* APIs Used */}
      <section className="rounded-3xl border border-[#EED49B] bg-white p-6 shadow-sm">
        <h2 className="font-display text-lg font-bold text-[#5B1A03]">
          APIs Used via Produck
        </h2>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {report.apisUsed.map((api, idx) => (
            <div
              key={`${api.routeId}-${idx}`}
              className="flex items-start gap-2.5 rounded-2xl border border-[#EED49B] bg-[#FFF9E6] p-3"
            >
              {api.status === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5B1A03]" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EE7022]" />
              )}
              <div className="min-w-0">
                <div className="truncate font-mono text-xs font-bold text-[#5B1A03]">
                  {api.routeId}
                </div>
                <div className="mt-0.5 text-xs text-[#84452E]">
                  {api.note || api.status}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Sources */}
      <section className="rounded-3xl border border-[#EED49B] bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-[#EE7022]" />
          <h2 className="font-display text-lg font-bold text-[#5B1A03]">
            Verified Sources ({report.sources.length})
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#84452E]">
          Only URLs returned directly by the live APIs are listed below.
        </p>

        {report.sources.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-[#FFF9E6] p-4 text-sm text-[#84452E]">
            The APIs returned structured facts without direct web page URLs for this query.
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {report.sources.map((src) => (
              <li
                key={src.id}
                className="rounded-2xl border border-[#EED49B] bg-[#FFF9E6] p-3.5 transition-colors hover:border-[#EE7022]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#FFC15C] px-2 py-0.5 text-[10px] font-bold uppercase text-[#5B1A03]">
                        {src.provider}
                      </span>
                      {src.publishedAt && (
                        <span className="text-[11px] font-medium text-[#84452E]">
                          {src.publishedAt}
                        </span>
                      )}
                    </div>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 block font-semibold text-sm text-[#5B1A03] underline decoration-[#EE7022] underline-offset-2 hover:text-[#EE7022]"
                    >
                      {src.title}
                    </a>
                    {src.snippet && (
                      <p className="mt-1 text-xs leading-relaxed text-[#84452E]">
                        {src.snippet}
                      </p>
                    )}
                    <p className="mt-1 truncate font-mono text-[11px] text-[#84452E]">
                      {src.url}
                    </p>
                  </div>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${src.title}`}
                    className="rounded-xl bg-[#FFC15C]/60 p-2 text-[#5B1A03] hover:bg-[#EE7022]"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Follow-up Questions */}
      {report.followUpQuestions.length > 0 && (
        <section className="rounded-3xl border border-[#EED49B] bg-[#FFC15C]/35 p-6">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-[#5B1A03]" />
            <h2 className="font-display text-lg font-bold text-[#5B1A03]">
              Suggested Follow-up Questions
            </h2>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {report.followUpQuestions.map((fq, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onFollowUp?.(fq)}
                className="rounded-2xl border border-[#EED49B] bg-white px-4 py-2.5 text-left text-xs font-semibold text-[#5B1A03] shadow-sm transition-colors hover:bg-[#EE7022]"
              >
                {fq}
              </button>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
