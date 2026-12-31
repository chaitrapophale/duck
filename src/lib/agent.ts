import { randomUUID } from "node:crypto";
import { saveReportToDb } from "./db";
import { dedupeSources, extractFactsAndSources } from "./extractors";
import { generateGeminiJson } from "./gemini";
import { produckExecuteCode, produckSearchCode } from "./produck";
import type {
  ActivityEvent,
  DiscoveredRoute,
  GatheredSourceResult,
  ReportSection,
  ResearchMode,
  ResearchPlan,
  ResearchReport,
  SourceItem,
} from "./types";

type EmitFn = (event: ActivityEvent) => void;

function makeEvent(
  stage: ActivityEvent["stage"],
  status: ActivityEvent["status"],
  title: string,
  extra?: Partial<Pick<ActivityEvent, "detail" | "api" | "latencyMs">>
): ActivityEvent {
  return {
    id: randomUUID(),
    stage,
    status,
    title,
    detail: extra?.detail,
    api: extra?.api,
    latencyMs: extra?.latencyMs,
    timestamp: new Date().toISOString(),
  };
}

function detectFallbackDomain(question: string): ResearchReport["topicDomain"] {
  const q = question.toLowerCase();
  if (/\b(health|medical|medicine|symptom|disease|vaccine|drug|diet|mental health|clinical|cancer|diabetes|heart)\b/.test(q)) {
    return "health";
  }
  if (/\b(stock|share|invest|crypto|bitcoin|ethereum|inflation|currency|fx|forex|gdp|revenue|earnings|market cap|bond|etf|defi|finance|financial)\b/.test(q)) {
    return "finance";
  }
  if (/\b(paper|study|research|science|physics|biology|chemistry|climate|quantum|space|nasa|genome)\b/.test(q)) {
    return "science";
  }
  if (/\b(ai|llm|software|chip|semiconductor|cloud|cybersecurity|programming|startup|tech|robotics|open source)\b/.test(q)) {
    return "technology";
  }
  if (/\b(company|business|strategy|competitor|market size|funding|acquisition|industry|enterprise|saas)\b/.test(q)) {
    return "business";
  }
  if (/\b(news|latest|today|recent|headline|announcement|update|this week)\b/.test(q)) {
    return "news";
  }
  return "general";
}

function buildDisclaimer(domain: ResearchReport["topicDomain"]): string | null {
  if (domain === "health") {
    return "Health Disclaimer: This report is for informational and research purposes only and is not medical advice, diagnosis, or treatment. Always consult a qualified healthcare professional before making health decisions.";
  }
  if (domain === "finance") {
    return "Finance Disclaimer: This report is for informational and research purposes only and is not financial, investment, tax, or legal advice. Markets carry risk; consult a licensed financial advisor before making investment decisions.";
  }
  return null;
}

function extractTicker(question: string): string | null {
  const q = question.toUpperCase();
  const known: Record<string, string> = {
    APPLE: "AAPL",
    MICROSOFT: "MSFT",
    NVIDIA: "NVDA",
    GOOGLE: "GOOGL",
    ALPHABET: "GOOGL",
    AMAZON: "AMZN",
    TESLA: "TSLA",
    META: "META",
  };
  for (const [name, ticker] of Object.entries(known)) {
    if (new RegExp(`\\b${name}\\b`).test(q)) return ticker;
  }
  const dollarMatch = question.match(/\$([A-Z]{1,5})\b/);
  if (dollarMatch) return dollarMatch[1];
  return null;
}

function extractCryptoId(question: string): string | null {
  const q = question.toLowerCase();
  if (q.includes("bitcoin") || /\bbtc\b/.test(q)) return "bitcoin";
  if (q.includes("ethereum") || /\beth\b/.test(q)) return "ethereum";
  if (q.includes("solana") || /\bsol\b/.test(q)) return "solana";
  return null;
}

function guessWikiTitle(question: string): string {
  const cleaned = question
    .replace(/^(what is|who is|tell me about|research|explain|overview of|latest on|how does|compare)\s+/i, "")
    .replace(/[?.!]+$/g, "")
    .trim();
  return cleaned.split(/\s+/).slice(0, 4).join(" ");
}

function buildExecutionSpec(route: DiscoveredRoute, question: string, purpose: string): {
  route_id: string;
  query?: Record<string, string>;
  path_params?: Record<string, string>;
  body?: Record<string, unknown>;
} | null {
  const { routeId, providerId, path } = route;

  if (providerId === "tavily" && path === "/search") {
    return {
      route_id: routeId,
      body: {
        query: `${question} ${purpose}`.slice(0, 220).trim(),
        max_results: 5,
        include_answer: true,
      },
    };
  }
  if (providerId === "exa" && path === "/search") {
    return {
      route_id: routeId,
      body: {
        query: question,
        numResults: 5,
      },
    };
  }
  if (providerId === "openalex" && path === "/works") {
    return {
      route_id: routeId,
      query: {
        search: question.slice(0, 140),
        "per-page": "5",
        sort: "relevance_score:desc",
      },
    };
  }
  if (providerId === "wikipedia" && path === "/page/summary/{title}") {
    return {
      route_id: routeId,
      path_params: { title: guessWikiTitle(question).replace(/\s+/g, "_") },
    };
  }
  if (providerId === "hackernews" && (path === "/topstories.json" || path === "/beststories.json")) {
    return { route_id: routeId };
  }
  if (providerId === "frankfurter" && path === "/rates") {
    return {
      route_id: routeId,
      query: { base: "USD", quotes: "EUR,GBP,INR,JPY" },
    };
  }
  if (providerId === "coingecko" && path === "/simple/price") {
    return {
      route_id: routeId,
      query: {
        ids: extractCryptoId(question) ?? "bitcoin,ethereum",
        vs_currencies: "usd",
        include_24hr_change: "true",
      },
    };
  }
  if (providerId === "defillama" && path === "/protocols") {
    return { route_id: routeId };
  }
  if ((providerId === "finnhub" && path === "/quote") || (providerId === "twelve-data" && path === "/price")) {
    const ticker = extractTicker(question);
    if (!ticker) return null;
    return { route_id: routeId, query: { symbol: ticker } };
  }
  if (providerId === "gleif" && path === "/lei-records") {
    const name = guessWikiTitle(question).split(" ")[0];
    return {
      route_id: routeId,
      query: { "page[size]": "3", "filter[fulltext]": name || question.slice(0, 40) },
    };
  }

  return null;
}

export async function runResearchAgent(params: {
  question: string;
  mode: ResearchMode;
  emit: EmitFn;
}): Promise<ResearchReport> {
  const { question, mode } = params;
  const activity: ActivityEvent[] = [];

  const emit = (event: ActivityEvent) => {
    activity.push(event);
    params.emit(event);
  };

  // 1. Understand & Plan via Gemini
  emit(
    makeEvent("understand", "running", "Understanding your question", {
      detail: `Mode: ${mode === "deep" ? "Deep Research" : "Quick Answer"}`,
    })
  );

  const maxIntents = mode === "deep" ? 4 : 2;
  const planSystem = `You are a careful research planner for a Universal Research Agent.
Return ONLY valid JSON matching this schema:
{
  "topicDomain": "general" | "finance" | "health" | "science" | "technology" | "business" | "news",
  "subQuestions": string[],
  "apiIntents": [
    {
      "purpose": string,
      "searchQuery": string,
      "preferredHint": string
    }
  ],
  "reportSectionTitles": string[]
}
Rules:
- Generate ${mode === "deep" ? "3 to 4" : "2"} diverse apiIntents covering real-time web info plus domain-appropriate sources (e.g. scholarly papers for science/health, financial quotes/FX/crypto for finance, tech news for technology/news, encyclopedia/legal entity for business/general).
- For reportSectionTitles, pick 4 to 6 section titles adapted to the topic (covering Summary, Key Findings, Developments, Opportunities, Challenges, and Next Steps where appropriate).
- Never invent URLs or data.`;

  const planPrompt = `User question: "${question}"
Research mode: ${mode}
Plan the research and return the JSON object.`;

  const { data: planRaw, model: modelUsed } = await generateGeminiJson<ResearchPlan>({
    systemInstruction: planSystem,
    prompt: planPrompt,
    temperature: 0.2,
  });

  const plan: ResearchPlan = {
    topicDomain: planRaw.topicDomain || detectFallbackDomain(question),
    subQuestions: Array.isArray(planRaw.subQuestions) ? planRaw.subQuestions.slice(0, 6) : [question],
    apiIntents: Array.isArray(planRaw.apiIntents) && planRaw.apiIntents.length > 0
      ? planRaw.apiIntents.slice(0, maxIntents)
      : [
          { purpose: "Web search for current sources", searchQuery: "web search current articles" },
          ...(mode === "deep"
            ? [{ purpose: "Scholarly papers and research", searchQuery: "scholarly research works papers" }]
            : []),
        ],
    reportSectionTitles: Array.isArray(planRaw.reportSectionTitles) && planRaw.reportSectionTitles.length >= 3
      ? planRaw.reportSectionTitles.slice(0, 6)
      : [
          "Executive Summary",
          "Key Findings",
          "Recent Developments",
          "Opportunities",
          "Challenges & Risks",
          "Next Steps",
        ],
  };

  emit(
    makeEvent("plan", "success", `Planned ${plan.apiIntents.length} research angle(s)`, {
      detail: `Domain: ${plan.topicDomain} · Sub-questions: ${plan.subQuestions.length}`,
      api: `Gemini (${modelUsed})`,
    })
  );

  // 2. Discover routes via Produck /api/v1/search/code
  emit(
    makeEvent("discover", "running", "Searching Produck for the best APIs", {
      detail: plan.apiIntents.map((i) => i.purpose).join(" · "),
      api: "POST /api/v1/search/code",
    })
  );

  const discoverStart = Date.now();
  const discoveryCode = `async () => {
    const intents = ${JSON.stringify(plan.apiIntents)};
    const picked = [];
    const seenRoutes = new Set();
    const supported = new Set([
      "tavily:post:/search",
      "exa:post:/search",
      "openalex:get:/works",
      "wikipedia:get:/page/summary/{title}",
      "hackernews:get:/topstories.json",
      "frankfurter:get:/rates",
      "coingecko:get:/simple/price",
      "defillama:get:/protocols",
      "finnhub:get:/quote",
      "twelve-data:get:/price",
      "gleif:get:/lei-records"
    ]);
    for (const intent of intents) {
      const res = await produck.search(intent.searchQuery, { limit: 4 });
      const providers = res.providers || [];
      for (const p of providers) {
        const routeSearch = await produck.search(intent.searchQuery, { provider: p.id, limit: 3 });
        const candidates = routeSearch.candidates || [];
        const usable = candidates.find(
          (c) => (c.auth_status === "public" || c.auth_status === "instant") && supported.has(c.routeId) && !seenRoutes.has(c.routeId)
        );
        if (usable) {
          seenRoutes.add(usable.routeId);
          picked.push({
            routeId: usable.routeId,
            providerId: usable.providerId,
            method: usable.method,
            path: usable.path,
            summary: usable.summary || usable.providerId,
            authStatus: usable.auth_status,
            purpose: intent.purpose
          });
          break;
        }
      }
    }
    return picked;
  }`;

  const discoveredEnv = await produckSearchCode<DiscoveredRoute[]>(discoveryCode);
  const discovered: DiscoveredRoute[] = Array.isArray(discoveredEnv.result) ? discoveredEnv.result : [];

  // Ensure at least one web search route is included if discovery returned sparse results
  const ensureWebFallback = async () => {
    if (!discovered.some((d) => d.providerId === "tavily" || d.providerId === "exa")) {
      const extraEnv = await produckSearchCode<DiscoveredRoute[]>(`async () => {
        const out = [];
        for (const p of ["tavily", "exa"]) {
          const r = await produck.search("search web", { provider: p, limit: 3 });
          const c = (r.candidates || []).find((x) => x.routeId === p + ":post:/search" && (x.auth_status === "instant" || x.auth_status === "public"));
          if (c) out.push({
            routeId: c.routeId, providerId: c.providerId, method: c.method, path: c.path,
            summary: c.summary || c.providerId, authStatus: c.auth_status, purpose: "Current web search"
          });
        }
        return out;
      }`);
      if (Array.isArray(extraEnv.result) && extraEnv.result.length > 0) {
        discovered.unshift(extraEnv.result[0]);
      }
    }
  };

  if (discovered.length === 0 || !discovered.some((d) => d.providerId === "tavily" || d.providerId === "exa")) {
    await ensureWebFallback();
  }

  // In Deep Research mode, also discover OpenAlex/Wikipedia/HackerNews dynamically if relevant and missing
  if (mode === "deep" && discovered.length < 3) {
    const deepExtras = await produckSearchCode<DiscoveredRoute[]>(`async () => {
      const wants = [];
      for (const [p, q, rid, purpose] of [
        ["openalex", "works research papers", "openalex:get:/works", "Scholarly literature"],
        ["wikipedia", "article summary", "wikipedia:get:/page/summary/{title}", "Encyclopedia context"],
        ["exa", "search web", "exa:post:/search", "Cross-check web search"]
      ]) {
        const r = await produck.search(q, { provider: p, limit: 3 });
        const c = (r.candidates || []).find((x) => x.routeId === rid && (x.auth_status === "public" || x.auth_status === "instant"));
        if (c) wants.push({
          routeId: c.routeId, providerId: c.providerId, method: c.method, path: c.path,
          summary: c.summary || c.providerId, authStatus: c.auth_status, purpose
        });
      }
      return wants;
    }`);
    for (const item of deepExtras.result || []) {
      if (!discovered.some((d) => d.routeId === item.routeId)) {
        discovered.push(item);
      }
    }
  }

  const maxExec = mode === "deep" ? 4 : 2;
  const selectedRoutes = discovered.slice(0, maxExec);

  if (selectedRoutes.length === 0) {
    throw new Error("Produck did not return any usable public or instant API routes for this question.");
  }

  emit(
    makeEvent("discover", "success", `Selected ${selectedRoutes.length} API route(s) via Produck`, {
      detail: selectedRoutes.map((r) => `${r.routeId} (${r.authStatus})`).join(", "),
      api: "POST /api/v1/search/code",
      latencyMs: Date.now() - discoverStart,
    })
  );

  // 3. Execute selected routes via Produck /api/v1/execute
  const gathered: GatheredSourceResult[] = [];
  const allSources: SourceItem[] = [];
  const allFacts: string[] = [];
  const partialFailures: string[] = [];

  for (const route of selectedRoutes) {
    const spec = buildExecutionSpec(route, question, route.purpose);
    if (!spec) {
      const note = `Skipped ${route.routeId}: missing required parameter (for example, a stock ticker) for this question.`;
      partialFailures.push(note);
      emit(makeEvent("execute", "warning", `Skipped ${route.routeId}`, { detail: note, api: route.routeId }));
      continue;
    }

    emit(
      makeEvent("execute", "running", `Calling ${route.providerId}`, {
        detail: route.purpose,
        api: route.routeId,
      })
    );

    const start = Date.now();
    try {
      const execCode =
        route.providerId === "hackernews"
          ? `async () => {
              const idsRes = await produck.call(${JSON.stringify(spec)});
              const ids = Array.isArray(idsRes.body) ? idsRes.body.slice(0, 6) : [];
              const items = [];
              for (const id of ids) {
                try {
                  const it = await produck.call({ route_id: "hackernews:get:/item/{id}.json", path_params: { id: String(id) } });
                  if (it && it.body) items.push(it.body);
                } catch {}
              }
              return { status: idsRes.status, body: { items }, error: idsRes.error };
            }`
          : `async () => {
              const r = await produck.call(${JSON.stringify(spec)});
              return { status: r.status, body: r.body, error: r.error };
            }`;

      const env = await produckExecuteCode<{ status?: number; body?: unknown; error?: string | null }>(execCode);
      const latencyMs = Date.now() - start;
      const status = env.result?.status ?? 200;

      if (env.result?.error || status >= 400) {
        const msg = env.result?.error || `HTTP ${status}`;
        partialFailures.push(`${route.routeId} failed: ${msg}`);
        gathered.push({
          routeId: route.routeId,
          providerId: route.providerId,
          purpose: route.purpose,
          status: "failed",
          error: msg,
          latencyMs,
          extractedFacts: [],
          sources: [],
        });
        emit(
          makeEvent("execute", "error", `${route.providerId} failed`, {
            detail: msg,
            api: route.routeId,
            latencyMs,
          })
        );
        continue;
      }

      const { facts, sources } = extractFactsAndSources(route.providerId, route.routeId, env.result?.body);
      allFacts.push(...facts);
      allSources.push(...sources);

      gathered.push({
        routeId: route.routeId,
        providerId: route.providerId,
        purpose: route.purpose,
        status: "success",
        latencyMs,
        extractedFacts: facts,
        sources,
      });

      emit(
        makeEvent("execute", "success", `${route.providerId} succeeded`, {
          detail: `Collected ${facts.length} fact(s), ${sources.length} source link(s)`,
          api: route.routeId,
          latencyMs,
        })
      );
    } catch (err) {
      const latencyMs = Date.now() - start;
      const msg = err instanceof Error ? err.message : String(err);
      partialFailures.push(`${route.routeId} failed: ${msg}`);
      gathered.push({
        routeId: route.routeId,
        providerId: route.providerId,
        purpose: route.purpose,
        status: "failed",
        error: msg,
        latencyMs,
        extractedFacts: [],
        sources: [],
      });
      emit(
        makeEvent("execute", "error", `${route.providerId} failed`, {
          detail: msg,
          api: route.routeId,
          latencyMs,
        })
      );
    }
  }

  const dedupedSources = dedupeSources(allSources);
  const successfulCount = gathered.filter((g) => g.status === "success").length;

  if (successfulCount === 0) {
    throw new Error(
      `All Produck API calls failed (${partialFailures.join("; ") || "no data returned"}). Check your Produck key or try rephrasing the question.`
    );
  }

  // 4. Analyse, cross-check & write adapted report with Gemini
  emit(
    makeEvent("analyse", "running", "Analysing and cross-checking evidence", {
      detail: `Synthesizing ${allFacts.length} facts from ${successfulCount} working API(s) and ${dedupedSources.length} unique URL(s)`,
      api: `Gemini (${modelUsed})`,
    })
  );

  const reportSystem = `You are the Universal Research Agent writer.
Your job is to analyse and cross-check ONLY the provided API evidence and write a clear, accurate, well-structured report.

STRICT GROUNDING RULES:
1. NEVER invent facts, statistics, quotes, dates, or URLs.
2. Only reference information supported by the provided EVIDENCE. If evidence is limited or sources disagree, say so explicitly in crossCheckNotes and the relevant section.
3. Return ONLY valid JSON matching this exact schema:
{
  "title": string,
  "summary": string,
  "sections": [
    {
      "heading": string,
      "body": string,
      "bullets": string[]
    }
  ],
  "crossCheckNotes": string[],
  "followUpQuestions": string[]
}
4. Adapt the section headings to the topic (use the planned headings as a guide; typically 4-6 sections covering Summary/Overview, Key Findings, Developments, Opportunities, Challenges, and Next Steps).
5. In "followUpQuestions", return 3 to 4 concrete, helpful follow-up questions the user could ask next.`;

  const reportPrompt = `Question: "${question}"
Mode: ${mode}
Detected domain: ${plan.topicDomain}
Suggested section headings: ${JSON.stringify(plan.reportSectionTitles)}
Partial API failures: ${JSON.stringify(partialFailures)}

EVIDENCE FROM LIVE PRODUCK APIS:
${allFacts.slice(0, 40).join("\n")}

AVAILABLE SOURCE URLS (ONLY these URLs exist):
${dedupedSources.map((s) => `- [${s.provider}] ${s.title}: ${s.url}`).join("\n") || "(none returned directly as URLs)"}

Write the grounded JSON report now.`;

  const { data: synthesized } = await generateGeminiJson<{
    title: string;
    summary: string;
    sections: Array<{ heading: string; body: string; bullets?: string[] }>;
    crossCheckNotes?: string[];
    followUpQuestions?: string[];
  }>({
    systemInstruction: reportSystem,
    prompt: reportPrompt,
    temperature: 0.25,
  });

  emit(
    makeEvent("report", "success", "Report generated and saved", {
      detail: `${synthesized.sections?.length ?? 0} sections · ${dedupedSources.length} verified source URL(s)`,
      api: `Gemini (${modelUsed})`,
    })
  );

  const sections: ReportSection[] = (Array.isArray(synthesized.sections) ? synthesized.sections : []).map(
    (s, idx) => ({
      id: `sec-${idx + 1}`,
      heading: s.heading || `Section ${idx + 1}`,
      body: s.body || "",
      bullets: Array.isArray(s.bullets) ? s.bullets.filter((b) => typeof b === "string" && b.trim()) : [],
    })
  );

  const report: ResearchReport = {
    id: randomUUID(),
    question,
    mode,
    topicDomain: plan.topicDomain,
    title: synthesized.title || question,
    disclaimer: buildDisclaimer(plan.topicDomain),
    summary: synthesized.summary || "",
    sections,
    followUpQuestions: Array.isArray(synthesized.followUpQuestions)
      ? synthesized.followUpQuestions.slice(0, 4)
      : [],
    sources: dedupedSources,
    apisUsed: gathered.map((g) => ({
      routeId: g.routeId,
      provider: g.providerId,
      status: g.status,
      note: g.error || `${g.extractedFacts.length} facts in ${g.latencyMs}ms`,
    })),
    partialFailures,
    crossCheckNotes: Array.isArray(synthesized.crossCheckNotes) ? synthesized.crossCheckNotes : [],
    modelUsed,
    createdAt: new Date().toISOString(),
  };

  saveReportToDb(report, activity);

  emit(
    makeEvent("done", "success", "Research complete", {
      detail: `Saved to local SQLite database (report ID: ${report.id.slice(0, 8)})`,
    })
  );

  return report;
}
