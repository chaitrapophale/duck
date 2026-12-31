import type { SourceItem } from "./types";

function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function cleanSnippet(text: unknown, maxLen = 360): string {
  if (typeof text !== "string") return "";
  return text.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function reconstructOpenAlexAbstract(invertedIndex: unknown): string {
  if (!invertedIndex || typeof invertedIndex !== "object") return "";
  const words: Array<{ pos: number; word: string }> = [];
  for (const [word, positions] of Object.entries(invertedIndex as Record<string, unknown>)) {
    if (Array.isArray(positions)) {
      for (const p of positions) {
        if (typeof p === "number") words.push({ pos: p, word });
      }
    }
  }
  words.sort((a, b) => a.pos - b.pos);
  return cleanSnippet(words.map((w) => w.word).join(" "), 400);
}

export function extractFactsAndSources(
  providerId: string,
  routeId: string,
  body: unknown
): { facts: string[]; sources: SourceItem[] } {
  const facts: string[] = [];
  const sources: SourceItem[] = [];

  if (!body || typeof body !== "object") {
    return { facts, sources };
  }

  const record = body as Record<string, unknown>;

  // Tavily /search
  if (providerId === "tavily") {
    if (typeof record.answer === "string" && record.answer.trim()) {
      facts.push(`Tavily summary answer: ${cleanSnippet(record.answer, 600)}`);
    }
    if (Array.isArray(record.results)) {
      for (const item of record.results.slice(0, 8)) {
        if (!item || typeof item !== "object") continue;
        const r = item as Record<string, unknown>;
        const url = r.url;
        const title = cleanSnippet(r.title, 180) || "Web Result";
        const snippet = cleanSnippet(r.content, 420);
        if (isValidHttpUrl(url)) {
          sources.push({
            id: `src-${providerId}-${sources.length + 1}`,
            title,
            url,
            provider: "Tavily",
            snippet,
            publishedAt: typeof r.published_date === "string" ? r.published_date : undefined,
          });
          if (snippet) facts.push(`[Tavily] ${title}: ${snippet}`);
        }
      }
    }
    return { facts, sources };
  }

  // Exa /search
  if (providerId === "exa") {
    if (Array.isArray(record.results)) {
      for (const item of record.results.slice(0, 8)) {
        if (!item || typeof item !== "object") continue;
        const r = item as Record<string, unknown>;
        const url = r.url;
        const title = cleanSnippet(r.title, 180) || "Exa Result";
        const snippet = cleanSnippet(r.text || r.summary || (Array.isArray(r.highlights) ? r.highlights.join(" ") : ""), 420);
        if (isValidHttpUrl(url)) {
          sources.push({
            id: `src-${providerId}-${sources.length + 1}`,
            title,
            url,
            provider: "Exa",
            snippet,
            publishedAt: typeof r.publishedDate === "string" ? r.publishedDate : undefined,
          });
          if (snippet) facts.push(`[Exa] ${title}: ${snippet}`);
          else facts.push(`[Exa] Found source: ${title}`);
        }
      }
    }
    return { facts, sources };
  }

  // OpenAlex /works
  if (providerId === "openalex") {
    const items = Array.isArray(record.results) ? record.results : [record];
    for (const item of items.slice(0, 6)) {
      if (!item || typeof item !== "object") continue;
      const w = item as Record<string, unknown>;
      const title = cleanSnippet(w.title || w.display_name, 200);
      const doiUrl = typeof w.doi === "string" && isValidHttpUrl(w.doi) ? w.doi : null;
      const primaryLoc = w.primary_location as Record<string, unknown> | undefined;
      const landingUrl =
        typeof primaryLoc?.landing_page_url === "string" && isValidHttpUrl(primaryLoc.landing_page_url)
          ? primaryLoc.landing_page_url
          : null;
      const openAlexId = typeof w.id === "string" && isValidHttpUrl(w.id) ? w.id : null;
      const url = doiUrl || landingUrl || openAlexId;
      const year = typeof w.publication_year === "number" ? String(w.publication_year) : undefined;
      const citations = typeof w.cited_by_count === "number" ? w.cited_by_count : undefined;
      const abstract = reconstructOpenAlexAbstract(w.abstract_inverted_index);

      if (title && url) {
        const meta = [year ? `Year: ${year}` : "", citations !== undefined ? `Citations: ${citations}` : ""]
          .filter(Boolean)
          .join(", ");
        const snippet = [meta, abstract].filter(Boolean).join(" — ");
        sources.push({
          id: `src-${providerId}-${sources.length + 1}`,
          title,
          url,
          provider: "OpenAlex",
          snippet: cleanSnippet(snippet, 420),
          publishedAt: year,
        });
        facts.push(`[OpenAlex] "${title}" (${meta || "peer-reviewed/scholarly record"})${abstract ? `: ${abstract}` : ""}`);
      }
    }
    return { facts, sources };
  }

  // Wikipedia /page/summary/{title}
  if (providerId === "wikipedia") {
    const title = cleanSnippet(record.title, 180);
    const extract = cleanSnippet(record.extract, 600);
    const contentUrls = record.content_urls as Record<string, Record<string, unknown>> | undefined;
    const url = contentUrls?.desktop?.page;
    if (title && extract) {
      facts.push(`[Wikipedia] ${title}: ${extract}`);
    }
    if (isValidHttpUrl(url)) {
      sources.push({
        id: `src-${providerId}-${sources.length + 1}`,
        title: title || "Wikipedia Article",
        url,
        provider: "Wikipedia",
        snippet: extract,
      });
    }
    return { facts, sources };
  }

  // Hacker News (either topstories array of IDs or individual items already enriched)
  if (providerId === "hackernews") {
    const items = Array.isArray(body) ? body : Array.isArray(record.items) ? record.items : [];
    for (const item of items.slice(0, 6)) {
      if (!item || typeof item !== "object") continue;
      const it = item as Record<string, unknown>;
      const title = cleanSnippet(it.title, 180);
      const hnId = it.id;
      const url = isValidHttpUrl(it.url)
        ? it.url
        : typeof hnId === "number"
        ? `https://news.ycombinator.com/item?id=${hnId}`
        : null;
      const score = typeof it.score === "number" ? `score ${it.score}` : "";
      if (title && url) {
        sources.push({
          id: `src-${providerId}-${sources.length + 1}`,
          title,
          url,
          provider: "Hacker News",
          snippet: score ? `Hacker News story (${score})` : "Hacker News story",
        });
        facts.push(`[Hacker News] ${title}${score ? ` (${score})` : ""}`);
      }
    }
    return { facts, sources };
  }

  // Finance providers: Frankfurter, CoinGecko, DefiLlama, Finnhub, Twelve Data
  if (providerId === "frankfurter") {
    if (record.rates || typeof record.rate === "number" || Array.isArray(body)) {
      facts.push(`[Frankfurter FX] ${cleanSnippet(JSON.stringify(body), 500)}`);
    }
    return { facts, sources };
  }

  if (providerId === "coingecko") {
    facts.push(`[CoinGecko] ${cleanSnippet(JSON.stringify(body), 500)}`);
    return { facts, sources };
  }

  if (providerId === "defillama") {
    if (Array.isArray(body)) {
      const top = body.slice(0, 8).map((p: Record<string, unknown>) => ({
        name: p.name,
        category: p.category,
        tvl: p.tvl,
        url: p.url,
      }));
      facts.push(`[DefiLlama top protocols] ${cleanSnippet(JSON.stringify(top), 600)}`);
      for (const p of top.slice(0, 4)) {
        if (typeof p.name === "string" && isValidHttpUrl(p.url)) {
          sources.push({
            id: `src-${providerId}-${sources.length + 1}`,
            title: `${p.name} (DefiLlama Protocol)`,
            url: p.url,
            provider: "DefiLlama",
            snippet: p.category ? `Category: ${String(p.category)}` : undefined,
          });
        }
      }
    } else {
      facts.push(`[DefiLlama] ${cleanSnippet(JSON.stringify(body), 500)}`);
    }
    return { facts, sources };
  }

  if (providerId === "finnhub" || providerId === "twelve-data") {
    facts.push(`[${providerId}] ${routeId}: ${cleanSnippet(JSON.stringify(body), 450)}`);
    return { facts, sources };
  }

  // GLEIF legal entity lookup
  if (providerId === "gleif" && Array.isArray(record.data)) {
    for (const entry of record.data.slice(0, 5)) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const attrs = e.attributes as Record<string, unknown> | undefined;
      const entity = attrs?.entity as Record<string, unknown> | undefined;
      const legalName = (entity?.legalName as Record<string, unknown> | undefined)?.name;
      const status = entity?.status;
      const jurisdiction = entity?.jurisdiction;
      if (typeof legalName === "string") {
        facts.push(`[GLEIF] Legal entity: ${legalName} (status: ${String(status ?? "unknown")}, jurisdiction: ${String(jurisdiction ?? "unknown")})`);
      }
    }
    return { facts, sources };
  }

  // Fallback for any other dynamically discovered route
  const raw = cleanSnippet(JSON.stringify(body), 600);
  if (raw) {
    facts.push(`[${providerId} ${routeId}] ${raw}`);
  }
  return { facts, sources };
}

export function dedupeSources(sources: SourceItem[]): SourceItem[] {
  const seen = new Set<string>();
  const out: SourceItem[] = [];
  for (const s of sources) {
    const key = s.url.trim().toLowerCase().replace(/\/+$/, "");
    if (!seen.has(key) && isValidHttpUrl(s.url)) {
      seen.add(key);
      out.push({ ...s, id: `src-${out.length + 1}` });
    }
  }
  return out;
}

export function rankAndFilterSources(
  sources: SourceItem[],
  question: string,
  scoreFn: (query: string, text: string) => number,
  maxCount: number
): SourceItem[] {
  const deduped = dedupeSources(sources);
  const scored = deduped
    .map((s) => {
      const hay = `${s.title} ${s.snippet ?? ""} ${s.url}`;
      const score = scoreFn(question, hay);
      // Slight bonus for authoritative web search / academic sources
      const bonus =
        s.provider === "OpenAlex" || s.provider === "Wikipedia" ? 0.05 : s.provider === "Tavily" || s.provider === "Exa" ? 0.04 : 0;
      return { ...s, relevance: Number((score + bonus).toFixed(3)) };
    })
    .sort((a, b) => (b.relevance ?? 0) - (a.relevance ?? 0));

  // Keep only relevant sources when we have at least one matching source
  const matching = scored.filter((s) => (s.relevance ?? 0) >= 0.2);
  const chosen = matching.length > 0 ? matching : scored.filter((s) => (s.relevance ?? 0) > 0);
  const finalPool = chosen.length > 0 ? chosen : scored;

  return finalPool.slice(0, maxCount).map((s, idx) => ({
    ...s,
    id: `src-${idx + 1}`,
  }));
}
