import { randomUUID } from "node:crypto";
import {
  CATEGORIES,
  type Category,
  detectCategoryFallback,
  getAdviceDisclaimer,
  normalizeCategory,
  scoreRelevance,
} from "./categories";
import { saveReportToDb } from "./db";
import { extractFactsAndSources, rankAndFilterSources } from "./extractors";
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

function clampToWordLimit(text: string, maxWords = 80): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ");
  if (words.length <= maxWords) return cleaned;
  const sliced = words.slice(0, maxWords).join(" ");
  const lastPeriod = Math.max(sliced.lastIndexOf("."), sliced.lastIndexOf("!"), sliced.lastIndexOf("?"));
  if (lastPeriod > sliced.length * 0.5) {
    return sliced.slice(0, lastPeriod + 1);
  }
  return `${sliced.replace(/[,;:\s]+$/, "")}.`;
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

function isRouteRelevantToQuestion(route: DiscoveredRoute, question: string): boolean {
  const q = question.toLowerCase();
  if (route.providerId === "hackernews") {
    return /\b(hacker news|hn|startup|tech news|developer news|trending tech|programming)\b/.test(q);
  }
  if (route.providerId === "defillama") {
    return /\b(defi|tvl|crypto|ethereum|solana|blockchain|protocol|web3)\b/.test(q);
  }
  if (route.providerId === "coingecko") {
    return /\b(crypto|bitcoin|btc|ethereum|eth|solana|sol|coin|token)\b/.test(q);
  }
  if (route.providerId === "frankfurter") {
    return /\b(currency|exchange rate|forex|fx|usd|eur|inr|gbp|jpy|dollar|rupee|euro)\b/.test(q);
  }
  if (route.providerId === "finnhub" || route.providerId === "twelve-data") {
    return extractTicker(question) !== null;
  }
  return true;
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
        query: question.slice(0, 240).trim(),
        max_results: 6,
        include_answer: true,
      },
    };
  }
  if (providerId === "exa" && path === "/search") {
    return {
      route_id: routeId,
      body: {
        query: `${question} ${purpose}`.slice(0, 240).trim(),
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
  userId: string;
  optionalCategory?: string | null;
  emit: EmitFn;
}): Promise<ResearchReport> {
  const { question, mode, userId, optionalCategory } = params;
  const activity: ActivityEvent[] = [];

  const emit = (event: ActivityEvent) => {
    activity.push(event);
    params.emit(event);
  };

  const userChoseCategory = Boolean(optionalCategory && optionalCategory.trim() && optionalCategory !== "auto");

  // 1. Understand & Plan via Gemini
  emit(
    makeEvent("understand", "running", "Understanding your question", {
      detail: `Mode: ${mode === "deep" ? "Deep Research" : "Quick Answer"}${
        userChoseCategory ? ` · Category: ${optionalCategory}` : " · Auto-detecting category"
      }`,
    })
  );

  const maxIntents = mode === "deep" ? 4 : 2;
  const planSystem = `You are a research planner for a Universal Research Agent.
Pick the single best category from this EXACT list:
${CATEGORIES.join(", ")}

Return ONLY valid JSON:
{
  "category": string (one exact value from the list above),
  "subQuestions": string[],
  "apiIntents": [
    { "purpose": string, "searchQuery": string }
  ],
  "reportSectionTitles": string[]
}
Rules:
- Generate ${mode === "deep" ? "3 to 4" : "2"} relevant apiIntents (prefer web search first; add scholarly papers for Science/Healthcare/Law, finance APIs only for Finance & Economics questions with tickers/crypto/FX).
- Never invent URLs or data.`;

  const { data: planRaw, model: modelUsed } = await generateGeminiJson<ResearchPlan>({
    systemInstruction: planSystem,
    prompt: `Question: "${question}"
Mode: ${mode}
${userChoseCategory ? `User selected category: "${optionalCategory}"` : "Auto-detect the best category."}`,
    temperature: 0.2,
  });

  const resolvedCategory: Category = userChoseCategory
    ? normalizeCategory(optionalCategory)
    : normalizeCategory(planRaw.category || detectCategoryFallback(question));

  const plan: ResearchPlan = {
    category: resolvedCategory,
    subQuestions: Array.isArray(planRaw.subQuestions) ? planRaw.subQuestions.slice(0, 6) : [question],
    apiIntents:
      Array.isArray(planRaw.apiIntents) && planRaw.apiIntents.length > 0
        ? planRaw.apiIntents.slice(0, maxIntents)
        : [{ purpose: "Web search for accurate sources", searchQuery: "web search articles" }],
    reportSectionTitles:
      Array.isArray(planRaw.reportSectionTitles) && planRaw.reportSectionTitles.length >= 3
        ? planRaw.reportSectionTitles.slice(0, 6)
        : [
            "Summary",
            "Key Findings",
            "Recent Developments",
            "Opportunities",
            "Challenges & Risks",
            "Next Steps",
          ],
  };

  emit(
    makeEvent("plan", "success", `Category: ${resolvedCategory}`, {
      detail: `Planned ${plan.apiIntents.length} search angle(s)`,
      api: `Gemini (${modelUsed})`,
    })
  );

  // 2. Discover routes via Produck /api/v1/search/code
  emit(
    makeEvent("discover", "running", "Searching Produck for relevant APIs", {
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
      for (const p of (res.providers || [])) {
        const routeSearch = await produck.search(intent.searchQuery, { provider: p.id, limit: 3 });
        const usable = (routeSearch.candidates || []).find(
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
  let discovered: DiscoveredRoute[] = (Array.isArray(discoveredEnv.result) ? discoveredEnv.result : []).filter(
    (r) => isRouteRelevantToQuestion(r, question)
  );

  // Always include at least one focused web search route (Tavily/Exa) for relevant citations
  if (!discovered.some((d) => d.providerId === "tavily" || d.providerId === "exa")) {
    const webEnv = await produckSearchCode<DiscoveredRoute[]>(`async () => {
      const out = [];
      for (const p of ["tavily", "exa"]) {
        const r = await produck.search("web search", { provider: p, limit: 3 });
        const c = (r.candidates || []).find(
          (x) => x.routeId === p + ":post:/search" && (x.auth_status === "instant" || x.auth_status === "public")
        );
        if (c) out.push({
          routeId: c.routeId, providerId: c.providerId, method: c.method, path: c.path,
          summary: c.summary || c.providerId, authStatus: c.auth_status, purpose: "Current web search"
        });
      }
      return out;
    }`);
    if (Array.isArray(webEnv.result) && webEnv.result.length > 0) {
      discovered.unshift(webEnv.result[0]);
    }
  }

  // In Deep Research mode, add scholarly/reference source if room
  if (mode === "deep" && discovered.length < 3) {
    const extraEnv = await produckSearchCode<DiscoveredRoute[]>(`async () => {
      const wants = [];
      for (const [p, q, rid, purpose] of [
        ["openalex", "works research papers", "openalex:get:/works", "Scholarly literature"],
        ["exa", "web search", "exa:post:/search", "Cross-check web search"]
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
    for (const item of extraEnv.result || []) {
      if (!discovered.some((d) => d.routeId === item.routeId)) {
        discovered.push(item);
      }
    }
  }

  const maxExec = mode === "deep" ? 4 : 2;
  const selectedRoutes = discovered.slice(0, maxExec);

  if (selectedRoutes.length === 0) {
    throw new Error("Produck did not return any usable API routes for this question.");
  }

  emit(
    makeEvent("discover", "success", `Selected ${selectedRoutes.length} route(s)`, {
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
      continue;
    }

    emit(
      makeEvent("execute", "running", `Calling ${route.providerId}`, {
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
        emit(makeEvent("execute", "error", `${route.providerId} failed`, { detail: msg, api: route.routeId, latencyMs }));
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
          detail: `${facts.length} facts, ${sources.length} URLs`,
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
      emit(makeEvent("execute", "error", `${route.providerId} failed`, { detail: msg, api: route.routeId, latencyMs }));
    }
  }

  const maxSources = mode === "deep" ? 8 : 3;
  const relevantSources = rankAndFilterSources(allSources, question, scoreRelevance, maxSources);
  const successfulCount = gathered.filter((g) => g.status === "success").length;

  if (successfulCount === 0) {
    throw new Error(
      `All Produck API calls failed (${partialFailures.join("; ") || "no data returned"}).`
    );
  }

  // 4. Write SHORT answer (default) or FULL report (Deep Research only)
  emit(
    makeEvent("analyse", "running", mode === "deep" ? "Cross-checking & writing detailed report" : "Writing concise answer", {
      api: `Gemini (${modelUsed})`,
    })
  );

  let shortAnswer = "";
  let title = question;
  let summary = "";
  let sections: ReportSection[] = [];
  let crossCheckNotes: string[] = [];
  let followUpQuestions: string[] = [];

  if (mode === "quick") {
    const quickSystem = `You are a concise, accurate Universal Research Agent answering in the "${resolvedCategory}" category.
STRICT RULES:
1. Answer directly in 2 to 4 short sentences, STRICTLY under 80 words total.
2. NO headings, NO markdown, NO bullet lists, NO long summaries.
3. ONLY use facts present in the EVIDENCE. Never invent facts, numbers, or URLs.
4. Return ONLY valid JSON:
{
  "shortAnswer": string,
  "followUpQuestions": string[] (2 to 3 short questions)
}`;

    const quickPrompt = `Question: "${question}"
Category: ${resolvedCategory}

EVIDENCE:
${allFacts.slice(0, 20).join("\n")}

Answer directly in 2 to 4 sentences (under 80 words).`;

    const { data } = await generateGeminiJson<{
      shortAnswer: string;
      followUpQuestions?: string[];
    }>({
      systemInstruction: quickSystem,
      prompt: quickPrompt,
      temperature: 0.2,
    });

    shortAnswer = clampToWordLimit(data.shortAnswer || "No concise answer could be generated from the retrieved sources.", 80);
    summary = shortAnswer;
    followUpQuestions = Array.isArray(data.followUpQuestions) ? data.followUpQuestions.slice(0, 3) : [];
  } else {
    const deepSystem = `You are the Universal Research Agent writing a detailed Deep Research report in the "${resolvedCategory}" category.
STRICT RULES:
1. NEVER invent facts, statistics, dates, or URLs.
2. Use ONLY the provided EVIDENCE. Note any gaps or disagreements in crossCheckNotes.
3. Return ONLY valid JSON:
{
  "title": string,
  "shortAnswer": string (2-3 sentences, under 80 words),
  "summary": string,
  "sections": [
    { "heading": string, "body": string, "bullets": string[] }
  ],
  "crossCheckNotes": string[],
  "followUpQuestions": string[] (3 to 4 questions)
}`;

    const deepPrompt = `Question: "${question}"
Category: ${resolvedCategory}
Suggested headings: ${JSON.stringify(plan.reportSectionTitles)}
Partial failures: ${JSON.stringify(partialFailures)}

EVIDENCE:
${allFacts.slice(0, 40).join("\n")}

RELEVANT SOURCE URLS:
${relevantSources.map((s) => `- [${s.provider}] ${s.title}: ${s.url}`).join("\n") || "(none)"}`;

    const { data } = await generateGeminiJson<{
      title: string;
      shortAnswer: string;
      summary: string;
      sections: Array<{ heading: string; body: string; bullets?: string[] }>;
      crossCheckNotes?: string[];
      followUpQuestions?: string[];
    }>({
      systemInstruction: deepSystem,
      prompt: deepPrompt,
      temperature: 0.25,
    });

    title = data.title || question;
    shortAnswer = clampToWordLimit(data.shortAnswer || data.summary || "", 80);
    summary = data.summary || shortAnswer;
    sections = (Array.isArray(data.sections) ? data.sections : []).map((s, idx) => ({
      id: `sec-${idx + 1}`,
      heading: s.heading || `Section ${idx + 1}`,
      body: s.body || "",
      bullets: Array.isArray(s.bullets) ? s.bullets.filter((b) => typeof b === "string" && b.trim()) : [],
    }));
    crossCheckNotes = Array.isArray(data.crossCheckNotes) ? data.crossCheckNotes : [];
    followUpQuestions = Array.isArray(data.followUpQuestions) ? data.followUpQuestions.slice(0, 4) : [];
  }

  emit(
    makeEvent("report", "success", mode === "deep" ? "Detailed report ready" : "Short answer ready", {
      detail: `${relevantSources.length} relevant source(s)`,
      api: `Gemini (${modelUsed})`,
    })
  );

  const report: ResearchReport = {
    id: randomUUID(),
    question,
    mode,
    category: resolvedCategory,
    categoryAutoDetected: !userChoseCategory,
    topicDomain: resolvedCategory.toLowerCase(),
    title,
    disclaimer: getAdviceDisclaimer(resolvedCategory),
    shortAnswer,
    summary,
    sections,
    followUpQuestions,
    sources: relevantSources,
    apisUsed: gathered.map((g) => ({
      routeId: g.routeId,
      provider: g.providerId,
      status: g.status,
      note: g.error || `${g.extractedFacts.length} facts in ${g.latencyMs}ms`,
    })),
    partialFailures,
    crossCheckNotes,
    modelUsed,
    createdAt: new Date().toISOString(),
  };

  saveReportToDb(report, activity, userId);
  emit(makeEvent("done", "success", "Done"));

  return report;
}
