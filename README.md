# Universal Research Agent

A warm, light-themed web app that researches any topic using **Produck** (live API discovery and execution) and **Google Gemini** (planning, cross-checking, and report generation).

> **Current Progress:** Stage 1 complete (Landing with examples, New Research workspace with Quick Answer & Deep Research modes, live SSE activity log, grounded report with verified sources, SQLite persistence).

---

## Stack
- **Next.js (App Router)** + **TypeScript**
- **Tailwind CSS v4** (warm palette: `#FFF4D2` cream, `#FFC15C` yellow, `#EE7022` orange, `#5B1A03` brown)
- **SQLite** (via Node.js built-in `node:sqlite`, stored in `./data/research.db`)
- **Produck REST API** (`/api/v1/search/code` & `/api/v1/execute`)
- **Google Gemini API** (configured via `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env`)

---

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure `.env` (already created with empty key fields; see `.env.example`):
   ```env
   PRODUCK_API_KEY=your_produck_api_key
   PRODUCK_BASE_URL=https://agentic.tryproduck.com/api/v1

   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash

   DATABASE_PATH=./data/research.db
   ```
   Both `.env` and `data/` (`*.db`) are excluded from Git via `.gitignore`.

3. Run the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. Production build:
   ```bash
   npm run build
   npm start
   ```

---

## Architecture & Agent Flow

```
User Question (Quick Answer / Deep Research)
  │
  ▼
POST /api/research (Server-Sent Events stream)
  │
  ├─ 1. Understand & Plan (Gemini JSON)
  │      Detects topic domain, writes sub-questions,
  │      proposes API discovery intents & adapted report headings
  │
  ├─ 2. Discover APIs (Produck POST /api/v1/search/code)
  │      Searches Produck dynamically for each intent,
  │      picks public/instant routes that work without extra keys
  │
  ├─ 3. Execute APIs (Produck POST /api/v1/execute)
  │      Calls selected routes with timeouts & up to 3 retries;
  │      if one source fails, logs the error and continues
  │
  ├─ 4. Analyse & Cross-check (Gemini JSON)
  │      Synthesizes ONLY evidence returned by the live APIs;
  │      strictly forbids inventing facts or URLs
  │
  └─ 5. Report + Save to SQLite (./data/research.db)
         Adapted sections, cross-check notes, APIs used,
         partial failure notices, verified source URLs,
         and health/finance disclaimer when applicable
```

---

## How Produck Is Used

All Produck calls happen strictly on the backend in `src/lib/produck.ts`:
- `POST /api/v1/search/code` discovers candidate providers and routes dynamically from the Gemini-generated research plan.
- `POST /api/v1/execute` calls the selected routes via `produck.call(...)` with timeouts (25s) and up to 3 exponential-backoff retries for transient errors (HTTP 429/500/502/503/504, timeouts, network errors).
- Authentication errors (missing/invalid `PRODUCK_API_KEY`, HTTP 401/403) fail fast with clear messages.

### Key Files
- `src/lib/produck.ts` — Produck REST client (`/search/code`, `/execute`, retries, timeouts)
- `src/lib/gemini.ts` — Gemini REST client (configured model, retries, clear error codes)
- `src/lib/extractors.ts` — Safe fact & URL extractors for Tavily, Exa, OpenAlex, Wikipedia, Hacker News, Frankfurter, CoinGecko, DefiLlama, Finnhub, Twelve Data, and GLEIF
- `src/lib/agent.ts` — End-to-end research pipeline orchestrator
- `src/lib/db.ts` — SQLite persistence (`reports` table)
- `src/app/api/research/route.ts` — SSE streaming research endpoint
- `src/app/api/status/route.ts` — Key presence & model status check (never exposes keys)
- `src/app/api/reports/route.ts` & `src/app/api/reports/[id]/route.ts` — Stored report endpoints
- `src/app/page.tsx` — Landing page with category shortcuts & examples
- `src/app/research/page.tsx` — New Research workspace (modes, live activity log, report view)

---

## Roadmap
- **Stage 1 (Done):** Research input, Quick Answer & Deep Research modes, live activity log, adapted report with verified sources.
- **Stage 2:** Follow-up chat with report context, saved reports, history page.
- **Stage 3:** Sign up / login (hashed passwords), onboarding preferences, dashboard, settings.
- **Stage 4:** Compare mode, Trend Discovery, Business Intelligence, PDF export.
