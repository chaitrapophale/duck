export class ProduckError extends Error {
  status?: number;
  code: string;
  retryable: boolean;

  constructor(message: string, options?: { status?: number; code?: string; retryable?: boolean }) {
    super(message);
    this.name = "ProduckError";
    this.status = options?.status;
    this.code = options?.code ?? "PRODUCK_ERROR";
    this.retryable = options?.retryable ?? false;
  }
}

interface ProduckEnvelope<T> {
  result: T;
  error: string | null;
  logs?: string[];
  latency_ms?: number;
}

const DEFAULT_TIMEOUT_MS = 25_000;
const MAX_RETRIES = 3;

function getProduckConfig() {
  const apiKey = process.env.PRODUCK_API_KEY?.trim() ?? "";
  const baseUrl = (process.env.PRODUCK_BASE_URL?.trim() || "https://agentic.tryproduck.com/api/v1").replace(
    /\/+$/,
    ""
  );
  if (!apiKey) {
    throw new ProduckError(
      "PRODUCK_API_KEY is missing in .env. Add your Produck API key and restart the server.",
      { code: "AUTH_MISSING", retryable: false, status: 401 }
    );
  }
  return { apiKey, baseUrl };
}

function isTransientStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postProduck<T>(endpoint: "/search/code" | "/execute", code: string): Promise<ProduckEnvelope<T>> {
  const { apiKey, baseUrl } = getProduckConfig();
  const url = `${baseUrl}${endpoint}`;
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code }),
        signal: controller.signal,
        cache: "no-store",
      });

      clearTimeout(timer);

      if (response.status === 401 || response.status === 403) {
        throw new ProduckError(
          `Produck authentication failed (HTTP ${response.status}). Check that PRODUCK_API_KEY in .env is valid and active.`,
          { status: response.status, code: "AUTH_INVALID", retryable: false }
        );
      }

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        const shortText = text.slice(0, 220).replace(/\s+/g, " ").trim();
        const retryable = isTransientStatus(response.status);
        const err = new ProduckError(
          `Produck ${endpoint} returned HTTP ${response.status}${shortText ? `: ${shortText}` : ""}`,
          { status: response.status, code: retryable ? "TRANSIENT_HTTP" : "HTTP_ERROR", retryable }
        );
        if (!retryable || attempt === MAX_RETRIES) throw err;
        lastError = err;
        await sleep(600 * Math.pow(2, attempt - 1));
        continue;
      }

      const data = (await response.json()) as ProduckEnvelope<T>;
      if (data.error) {
        const errMsg = String(data.error);
        const retryable = /timeout|temporar|rate.?limit|503|502|504/i.test(errMsg);
        const err = new ProduckError(`Produck ${endpoint} error: ${errMsg}`, {
          code: "PRODUCK_RUNTIME_ERROR",
          retryable,
        });
        if (!retryable || attempt === MAX_RETRIES) throw err;
        lastError = err;
        await sleep(600 * Math.pow(2, attempt - 1));
        continue;
      }

      return data;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof ProduckError && !err.retryable) {
        throw err;
      }

      const isAbort = err instanceof Error && err.name === "AbortError";
      const msg = isAbort
        ? `Produck ${endpoint} timed out after ${DEFAULT_TIMEOUT_MS / 1000}s.`
        : err instanceof Error
        ? err.message
        : String(err);

      lastError = new ProduckError(msg, {
        code: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
        retryable: true,
      });

      if (attempt === MAX_RETRIES) {
        throw lastError;
      }
      await sleep(600 * Math.pow(2, attempt - 1));
    }
  }

  throw lastError instanceof Error ? lastError : new ProduckError("Produck request failed.");
}

export async function produckSearchCode<T>(code: string): Promise<ProduckEnvelope<T>> {
  return postProduck<T>("/search/code", code);
}

export async function produckExecuteCode<T>(code: string): Promise<ProduckEnvelope<T>> {
  return postProduck<T>("/execute", code);
}

export function hasProduckKey(): boolean {
  return Boolean(process.env.PRODUCK_API_KEY?.trim());
}
