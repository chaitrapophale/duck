"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";

export interface PublicReport {
  id: string;
  question: string;
  mode: "quick" | "deep" | "trends" | "compare" | "business" | "factcheck";
  category: string;
  categoryAutoDetected: boolean;
  title: string;
  disclaimer?: string | null;
  shortAnswer: string;
  summary: string;
  verdict?: string | null;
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
  planSteps?: string[];
  simpleActivity?: string[];
  webSearchUsed?: boolean;
  hasPartialFailures?: boolean;
  directReply?: boolean;
  createdAt: string;
}

const MODE_LABELS: Record<PublicReport["mode"], string> = {
  quick: "Quick Answer",
  deep: "Deep Research",
  trends: "Trend Discovery",
  compare: "Comparison",
  business: "Business Intelligence",
  factcheck: "Fact Check",
};

export function ReportView({
  report,
  initialSaved = false,
  onRegenerate,
  onFollowUp,
}: {
  report: PublicReport;
  initialSaved?: boolean;
  onRegenerate?: () => void;
  onFollowUp?: (question: string) => void;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showActivity, setShowActivity] = useState(false);

  if (report.directReply) {
    return (
      <article className="inline-block max-w-[88%] rounded-3xl rounded-bl-md border border-[#EED49B] bg-white px-5 py-3 text-[15px] leading-relaxed text-[#5B1A03] shadow-xs">
        {report.shortAnswer || report.summary}
      </article>
    );
  }

  const handleToggleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(report.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saved: !saved }),
      });
      if (res.ok) {
        const d = await res.json();
        setSaved(Boolean(d.saved));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    const textParts = [
      report.mode === "quick" ? report.shortAnswer : report.title,
      report.mode !== "quick" ? report.summary : "",
      ...report.sections.map((s) => `${s.heading}\n${s.body}\n${(s.bullets ?? []).map((b) => `- ${b}`).join("\n")}`),
      report.sources.length > 0 ? `Sources:\n${report.sources.map((s) => `- ${s.title}: ${s.url}`).join("\n")}` : "",
    ].filter(Boolean);
    await navigator.clipboard.writeText(textParts.join("\n\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const actionsBar = (
    <div className="flex flex-wrap items-center gap-1.5 print:hidden">
      <button
        type="button"
        onClick={handleToggleSave}
        disabled={saving}
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
          saved
            ? "border-[#EE7022] bg-[#FFC15C] text-[#5B1A03]"
            : "border-[#EED49B] bg-[#FFF9E6] text-[#84452E] hover:bg-[#FFC15C]/50 hover:text-[#5B1A03]"
        }`}
      >
        <Bookmark className={`h-3 w-3 ${saved ? "fill-current" : ""}`} />
        {saved ? "Saved" : "Save"}
      </button>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 rounded-full border border-[#EED49B] bg-[#FFF9E6] px-2.5 py-1 text-[11px] font-bold text-[#84452E] hover:bg-[#FFC15C]/50 hover:text-[#5B1A03]"
      >
        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
        {copied ? "Copied" : "Copy"}
      </button>
      {report.mode !== "quick" && (
        <button
          type="button"
          onClick={handlePrintPdf}
          className="inline-flex items-center gap-1 rounded-full border border-[#EED49B] bg-[#FFF9E6] px-2.5 py-1 text-[11px] font-bold text-[#84452E] hover:bg-[#FFC15C]/50 hover:text-[#5B1A03]"
        >
          <Download className="h-3 w-3" />
          PDF
        </button>
      )}
      {onRegenerate && (
        <button
          type="button"
          onClick={onRegenerate}
          className="inline-flex items-center gap-1 rounded-full border border-[#EED49B] bg-[#FFF9E6] px-2.5 py-1 text-[11px] font-bold text-[#84452E] hover:bg-[#FFC15C]/50 hover:text-[#5B1A03]"
        >
          <RotateCcw className="h-3 w-3" />
          Regenerate
        </button>
      )}
    </div>
  );

  const activityToggle =
    report.simpleActivity && report.simpleActivity.length > 0 ? (
      <div className="pt-1 print:hidden">
        <button
          type="button"
          onClick={() => setShowActivity((v) => !v)}
          className="text-[11px] font-semibold text-[#84452E] underline decoration-[#EED49B] underline-offset-2 hover:text-[#5B1A03]"
        >
          {showActivity ? "Hide activity" : "View activity"}
        </button>
        {showActivity && (
          <ul className="mt-2 space-y-1 rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-3.5 py-2.5 text-xs text-[#84452E]">
            {report.simpleActivity.map((line, i) => (
              <li key={i}>• {line}</li>
            ))}
          </ul>
        )}
      </div>
    ) : null;

  // Quick Answer (default short response)
  if (report.mode === "quick") {
    return (
      <article className="rounded-3xl border border-[#EED49B] bg-white p-5 shadow-xs space-y-3 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-[#FFC15C] px-3 py-0.5 text-xs font-bold text-[#5B1A03]">
            {report.category}
          </span>
          {actionsBar}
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
                <span className="truncate max-w-[200px]">{src.title}</span>
                <ArrowUpRight className="h-3 w-3 shrink-0" />
              </a>
            ))}
          </div>
        )}

        {activityToggle}

        {onFollowUp && report.followUpQuestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1 print:hidden">
            {report.followUpQuestions.slice(0, 3).map((fq, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onFollowUp(fq)}
                className="rounded-full border border-[#EED49B] bg-white px-3 py-1 text-[11px] font-semibold text-[#5B1A03] hover:bg-[#FFC15C]/60"
              >
                {fq}
              </button>
            ))}
          </div>
        )}
      </article>
    );
  }

  // Detailed modes: Deep Research, Trend Discovery, Comparison, Business Intelligence, Fact Check
  return (
    <article className="space-y-4">
      <div className="rounded-3xl border border-[#EED49B] bg-white p-6 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#EE7022] px-3 py-1 text-xs font-bold text-[#5B1A03]">
              {MODE_LABELS[report.mode]}
            </span>
            <span className="rounded-full bg-[#FFC15C] px-3 py-1 text-xs font-bold text-[#5B1A03]">
              {report.category}
            </span>
            {report.verdict && (
              <span className="rounded-full border border-[#EE7022] bg-[#FFC15C]/50 px-3 py-1 text-xs font-extrabold text-[#5B1A03]">
                Verdict: {report.verdict}
              </span>
            )}
          </div>
          {actionsBar}
        </div>

        <h1 className="font-display text-2xl font-extrabold text-[#5B1A03]">
          {report.title}
        </h1>

        {report.disclaimer && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#EE7022]/60 bg-[#FFC15C]/40 px-4 py-3 text-xs font-medium text-[#5B1A03]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{report.disclaimer}</span>
          </div>
        )}

        <p className="rounded-2xl border border-[#EED49B] bg-[#FFF9E6] p-4 text-sm leading-relaxed text-[#5B1A03]">
          {report.summary}
        </p>

        {activityToggle}
      </div>

      {report.sections.map((section) => (
        <section
          key={section.id}
          className="rounded-3xl border border-[#EED49B] bg-white p-5 shadow-xs"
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
        <section className="rounded-3xl border border-[#EED49B] bg-white p-5 shadow-xs">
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

      {onFollowUp && report.followUpQuestions.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1 print:hidden">
          {report.followUpQuestions.map((fq, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onFollowUp(fq)}
              className="rounded-full border border-[#EED49B] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#5B1A03] hover:bg-[#FFC15C]/60"
            >
              {fq}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
