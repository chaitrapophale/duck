import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { runResearchAgent } from "@/lib/agent";
import { getCurrentUser } from "@/lib/auth";
import { getDirectAccountOrSmallTalkReply } from "@/lib/directReply";
import { GeminiError } from "@/lib/gemini";
import { ProduckError, SERVICE_BUSY_MESSAGE } from "@/lib/produck";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RequestSchema = z.object({
  question: z.string().trim().min(1, "Please enter a question.").max(1000),
  mode: z.enum(["quick", "deep", "trends", "compare", "business", "factcheck"]).default("quick"),
  category: z.string().trim().max(60).optional().nullable(),
  customTopic: z.string().trim().max(120).optional().nullable(),
  depth: z.enum(["concise", "standard", "thorough"]).optional(),
  dateRange: z.enum(["any", "day", "week", "month", "year"]).default("any"),
  webSearch: z.boolean().default(true),
  includePlan: z.boolean().default(false),
  conversationContext: z.string().trim().max(2500).optional().nullable(),
});

function sanitizeUserError(message: string): string {
  if (/<html|<body|<!doctype/i.test(message)) return SERVICE_BUSY_MESSAGE;
  if (/\/api\/v\d+|generativelanguage|gemini-\d/i.test(message)) return SERVICE_BUSY_MESSAGE;
  return message;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in to continue." }, { status: 401 });
  }

  let parsed;
  try {
    const body = await req.json();
    parsed = RequestSchema.safeParse(body);
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid request." },
      { status: 400 }
    );
  }

  const {
    question,
    mode,
    category,
    customTopic,
    depth,
    dateRange,
    webSearch,
    includePlan,
    conversationContext,
  } = parsed.data;

  // Answer personal account questions & small talk directly — NO web search, NO sources
  const directText = getDirectAccountOrSmallTalkReply(question, user);
  if (directText) {
    console.log(`[Research] Direct reply for "${question.slice(0, 60)}" (no web search)`);
    return NextResponse.json({
      report: {
        id: randomUUID(),
        question,
        mode: "quick",
        category: "General Knowledge",
        categoryAutoDetected: true,
        title: question,
        disclaimer: null,
        shortAnswer: directText,
        summary: directText,
        verdict: null,
        sections: [],
        followUpQuestions: [],
        sources: [],
        crossCheckNotes: [],
        planSteps: [],
        simpleActivity: [],
        webSearchUsed: false,
        hasPartialFailures: false,
        directReply: true,
        createdAt: new Date().toISOString(),
      },
    });
  }

  if (question.length < 3) {
    return NextResponse.json(
      { error: "Please enter a question (at least 3 characters)." },
      { status: 400 }
    );
  }

  console.log(`[Research] Starting (${mode}) "${question.slice(0, 100)}"`);

  try {
    const report = await runResearchAgent({
      question,
      mode,
      userId: user.id,
      optionalCategory: category,
      customTopic,
      depth,
      dateRange,
      webSearch,
      includePlan,
      conversationContext,
      answerStyle: user.preferences.answerStyle === "expert" ? "expert" : "simple",
      language: user.preferences.language || "English",
      notificationsEnabled: user.preferences.notificationsEnabled !== false,
      emit: (ev) => {
        const meta = [ev.api, typeof ev.latencyMs === "number" ? `${ev.latencyMs}ms` : ""].filter(Boolean).join(" · ");
        console.log(`[Research][${ev.stage}][${ev.status}] ${ev.title}${meta ? ` (${meta})` : ""}${ev.detail ? ` — ${ev.detail}` : ""}`);
      },
    });

    const publicReport = {
      id: report.id,
      question: report.question,
      mode: report.mode,
      category: report.category,
      categoryAutoDetected: report.categoryAutoDetected,
      title: report.title,
      disclaimer: report.disclaimer,
      shortAnswer: report.shortAnswer,
      summary: report.summary,
      verdict: report.verdict ?? null,
      sections: report.sections,
      followUpQuestions: report.followUpQuestions,
      sources: report.sources,
      crossCheckNotes: report.crossCheckNotes,
      planSteps: report.planSteps ?? [],
      simpleActivity: report.simpleActivity ?? [],
      webSearchUsed: report.webSearchUsed ?? webSearch,
      hasPartialFailures: report.partialFailures.length > 0,
      createdAt: report.createdAt,
    };

    return NextResponse.json({ report: publicReport });
  } catch (err) {
    console.error("[Research] Failed:", err);

    let message = SERVICE_BUSY_MESSAGE;
    let status = 500;

    if (err instanceof GeminiError) {
      message = sanitizeUserError(err.message);
      status = err.status ?? 503;
    } else if (err instanceof ProduckError) {
      message = sanitizeUserError(err.message);
      status = err.status ?? 503;
    } else if (err instanceof Error) {
      const lower = err.message.toLowerCase();
      if (/502|503|504|timeout|timed out|busy|network|failed/.test(lower)) {
        message = SERVICE_BUSY_MESSAGE;
        status = 503;
      } else {
        message = sanitizeUserError(err.message);
      }
    }

    return NextResponse.json({ error: message }, { status });
  }
}
