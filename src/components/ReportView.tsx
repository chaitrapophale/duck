"use client";

import { ArrowUpRight, CheckCircle2, ShieldAlert } from "lucide-react";

export interface PublicReport {
  id: string;
  question: string;
  mode: "quick" | "deep";
  category: string;
  categoryAutoDetected: boolean;
  title: string;
  disclaimer?: string | null;
  shortAnswer: string;
  summary: string;
  sections: Array<{
    id: string;
    heading: string;
    body: string;
    bullets?: string[];
  }>;
  followUpQuestions: string[];
  sources: Array<{
    id: string;
    title: string;
    url: string;
    provider: string;
    snippet?: string;
    publishedAt?: string;
  }>;
  crossCheckNotes: string[];
  hasPartialFailures?: boolean;
  createdAt: string;
}

export function ReportView({ report }: { report: PublicReport }) {
  // Default short answer: 2-4 sentences, under 80 words, up to 3 sources. No headings or long summaries.
  if (report.mode === "quick") {
    return (
      <article className="rounded-3xl border border-[#EED49B] bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#FFC15C] px-3 py-1 text-xs font-bold text-[#5B1A03]">
            {report.category}
          </span>
          {report.categoryAutoDetected && (
            <span className="text-[11px] font-medium text-[#84452E]">
              Auto-detected
            </span>
          )}
        </div>

        <p className="text-[15px] leading-relaxed text-[#5B1A03]">
          {report.shortAnswer || report.summary}
        </p>

        {report.disclaimer && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#EE7022]/60 bg-[#FFC15C]/35 px-3.5 py-2.5 text-xs font-medium text-[#5B1A03]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{report.disclaimer}</span>
          </div>
        )}

        {report.hasPartialFailures && (
          <p className="text-xs text-[#84452E]">
            Note: Some sources were unavailable; answered using the available results.
          </p>
        )}

        {report.sources.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[#EED49B] pt-3">
            <span className="text-xs font-bold text-[#84452E]">Sources:</span>
            {report.sources.slice(0, 3).map((src) => (
              <a
                key={src.id}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#EED49B] bg-[#FFF9E6] px-3 py-1 text-xs font-semibold text-[#5B1A03] transition-colors hover:bg-[#FFC15C]"
              >
                <span className="truncate max-w-[210px]">{src.title}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0" />
              </a>
            ))}
          </div>
        )}
      </article>
    );
  }

  // Deep Research: full report without technical API paths or model names
  return (
    <article className="space-y-4">
      <div className="rounded-3xl border border-[#EED49B] bg-white p-6 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#EE7022] px-3 py-1 text-xs font-bold text-[#5B1A03]">
            Deep Research
          </span>
          <span className="rounded-full bg-[#FFC15C] px-3 py-1 text-xs font-bold text-[#5B1A03]">
            {report.category}
          </span>
          <span className="rounded-full border border-[#EED49B] bg-[#FFF9E6] px-3 py-1 text-xs font-semibold text-[#84452E]">
            {report.sources.length} source{report.sources.length === 1 ? "" : "s"}
          </span>
        </div>

        <h1 className="font-display text-2xl font-extrabold text-[#5B1A03]">
          {report.title}
        </h1>

        {report.disclaimer && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#EE7022]/60 bg-[#FFC15C]/40 px-4 py-3 text-xs font-medium text-[#5B1A03]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{report.disclaimer}</span>
          </div>
        )}

        <p className="mt-4 rounded-2xl border border-[#EED49B] bg-[#FFF9E6] p-4 text-sm leading-relaxed text-[#5B1A03]">
          {report.summary}
        </p>
      </div>

      {report.hasPartialFailures && (
        <p className="rounded-2xl border border-[#EED49B] bg-[#FFC15C]/30 px-4 py-2.5 text-xs text-[#5B1A03]">
          Note: Some sources were temporarily unavailable, so this report uses the sources that responded.
        </p>
      )}

      {report.sections.map((section) => (
        <section
          key={section.id}
          className="rounded-3xl border border-[#EED49B] bg-white p-5 shadow-sm"
        >
          <h2 className="font-display text-lg font-bold text-[#5B1A03]">
            {section.heading}
          </h2>
          {section.body && (
            <p className="mt-2 text-sm leading-relaxed text-[#5B1A03] whitespace-pre-line">
              {section.body}
            </p>
          )}
          {section.bullets && section.bullets.length > 0 && (
            <ul className="mt-2.5 space-y-1.5">
              {section.bullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-[#5B1A03]">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#EE7022]" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {report.crossCheckNotes.length > 0 && (
        <section className="rounded-3xl border border-[#EED49B] bg-[#FFC15C]/35 p-5">
          <h2 className="font-display text-base font-bold text-[#5B1A03]">
            Verification Notes
          </h2>
          <ul className="mt-2 space-y-1.5">
            {report.crossCheckNotes.map((note, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-[#5B1A03]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {report.sources.length > 0 && (
        <section className="rounded-3xl border border-[#EED49B] bg-white p-5 shadow-sm">
          <h2 className="font-display text-base font-bold text-[#5B1A03]">
            Sources ({report.sources.length})
          </h2>
          <div className="mt-3 space-y-2">
            {report.sources.map((src) => (
              <a
                key={src.id}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-2.5 text-sm text-[#5B1A03] hover:border-[#EE7022]"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold">{src.title}</div>
                  <div className="truncate text-[11px] text-[#84452E]">
                    {src.provider}
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </a>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
