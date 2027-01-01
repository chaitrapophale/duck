# Universal Research Agent

A warm, light-themed research and chat web app that answers questions on any topic using **Produck** (live API discovery and execution) and **Google Gemini** (planning, cross-checking, and writing).

---

## What the App Does

- **Accounts & Security:** Sign up (with password confirmation), log in, log out, forgot/reset password (one-time expiring link printed in the server terminal), change password, onboarding (interests and preferences), and password-confirmed permanent account deletion. Passwords are hashed with `scrypt` and sessions use HTTP-only cookies stored in SQLite. Each user sees only their own data.
- **Research Modes:**
  - **Quick Answer** — direct 2–4 sentence answer (under 80 words) with up to 3 relevant source links.
  - **Deep Research** — full structured report with summary, findings, cross-check notes, and citations.
  - **Trend Discovery** — emerging shifts, signals, and what to watch.
  - **Compare** — side-by-side comparison across topics or options.
  - **Business Intelligence** — market overview, competitors, opportunities, and risks.
  - **Fact Check** — claim verification with a clear verdict and supporting/conflicting evidence.
- **Direct Replies & Safety:** Small talk and account questions (like *"tell me my name"*) are answered directly with no web search. Healthcare, Law & Legal Studies, and Finance & Economics answers include a short *"not professional advice"* note.
- **Chat & Workspace:** Follow-up chat with retained context, clickable **Save**, **Copy**, **PDF** export (on detailed reports), **Regenerate**, **View activity** (simple wording, hidden by default), plus **History**, **Saved**, **Notifications**, **Profile**, and **Settings** (answer style: simple/expert, default mode, language, notifications on/off, change password, delete account).

---

## How Produck Is Used

All Produck calls happen strictly on the backend in `src/lib/produck.ts` and `src/lib/agent.ts` using **`@modelcontextprotocol/sdk`** (`Client` + `StreamableHTTPClientTransport`) connected to Produck's hosted MCP router (`https://agentic.tryproduck.com/mcp` with `Authorization: Bearer <PRODUCK_API_KEY>`):

1. **Discover (`search({ code })`):** Based on the user's question and mode, Gemini plans targeted search intents. The backend calls the MCP `search` tool with a read-only JavaScript snippet using `produck.search(...)` to dynamically pick relevant public/instant routes (such as Tavily, Exa, OpenAlex, Wikipedia, Hacker News, Frankfurter, CoinGecko, DefiLlama, Finnhub, Twelve Data, and GLEIF).
2. **Execute (`execute({ code })`):** The backend invokes each selected route via `produck.call(...)` inside the MCP `execute` tool with timeouts (20s) and up to 3 retries for transient errors (`429`, `500`, `502`, `503`, `504`, timeouts, and network errors). If one source fails, the agent logs the failure in the server terminal and continues with working sources.
3. **Strict Grounding:** Only facts and valid `http/https` URLs returned by the live APIs are passed to Gemini and shown as clickable sources.

---

## Stack

- **Next.js (App Router)** + **TypeScript**
- **Tailwind CSS v4** (warm palette: `#FFF4D2` cream, `#FFC15C` yellow, `#EE7022` orange, `#5B1A03` brown)
- **SQLite / Turso** (`@libsql/client` — Turso in production when `TURSO_DATABASE_URL` is set, local `./data/research.db` when unset)
- **Produck Hosted MCP Router** (`https://agentic.tryproduck.com/mcp` via `@modelcontextprotocol/sdk` Streamable HTTP: `search({ code })` & `execute({ code })`)
- **Google Gemini REST API** (configured via `.env`)

---

## How to Run

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your own keys:
   ```bash
   cp .env.example .env
   ```
   Variables in `.env`:
   - `PRODUCK_API_KEY` — your Produck API key
   - `PRODUCK_BASE_URL` — e.g. `https://agentic.tryproduck.com/api/v1`
   - `GEMINI_API_KEY` — your Google Gemini API key
   - `GEMINI_MODEL` — e.g. `gemini-2.5-flash`
   - `DATABASE_PATH` — e.g. `./data/research.db`

   Both `.env` and SQLite database files are excluded from Git via `.gitignore`.

3. Start the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. Production build:
   ```bash
   npm run build
   npm start
   ```
