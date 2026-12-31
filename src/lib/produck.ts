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

export const SERVICE_BUSY_MESSAGE = "The search service is busy. Please try again.";
const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 800;

function getProduckConfig() {
  const apiKey = process.env.PRODUCK_API_KEY?.trim() ?? "";
  const baseUrl = (process.env.PRODUCK_BASE_URL?.trim() || "https://agentic.tryproduck.com/api/v1").replace(
    /\/+$/,
    ""
  );
  if (!apiKey) {
    console.error("[Produck] PRODUCK_API_KEY is not configured.");
    throw new ProduckError(
      "The search service is temporarily unavailable. Please try again later.",
      { code: "AUTH_MISSING", retryable: false, status: 503 }
    );
  }
  return { apiKey, baseUrl };
}

function isBusyStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function isTransientStatus(status: number): boolean {
  return isBusyStatus(status) || status === 500;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postProduck<T>(endpoint: "/search/code" | "/execute", code: string): Promise<ProduckEnvelope<T>> {
  const { apiKey, baseUrl } = getProduckConfig();
  const url = `${baseUrl}${endpoint}`;
  let lastError: ProduckError | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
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
        console.error(`[Produck] Auth error HTTP ${response.status} on ${endpoint}`);
        throw new ProduckError(
          "The search service is temporarily unavailable. Please try again later.",
          { status: response.status, code: "AUTH_INVALID", retryable: false }
        );
      }

      if (!response.ok) {
        const rawText = await response.text().catch(() => "");
        const shortLog = rawText.replace(/\s+/g, " ").trim().slice(0, 200);
        console.warn(`[Produck] ${endpoint} attempt ${attempt}/${MAX_RETRIES + 1} HTTP ${response.status}: ${shortLog}`);

        const retryable = isTransientStatus(response.status);
        const busy = isBusyStatus(response.status);
        const err = new ProduckError(
          busy ? SERVICE_BUSY_MESSAGE : "The search service encountered an error. Please try again.",
          { status: response.status, code: busy ? "SERVICE_BUSY" : "HTTP_ERROR", retryable }
        );

        if (!retryable || attempt > MAX_RETRIES) {
          throw err;
        }
        lastError = err;
        await sleep(RETRY_DELAY_MS * attempt);
        continue;
      }

      const data = (await response.json()) as ProduckEnvelope<T>;
      if (data.error) {
        const errMsg = String(data.error);
        console.warn(`[Produck] ${endpoint} attempt ${attempt}/${MAX_RETRIES + 1} runtime error: ${errMsg}`);
        const retryable = /timeout|temporar|rate.?limit|502|503|504|busy/i.test(errMsg);
        const err = new ProduckError(
          retryable ? SERVICE_BUSY_MESSAGE : "The search service could not complete this request. Please try again.",
          { code: retryable ? "SERVICE_BUSY" : "PRODUCK_RUNTIME_ERROR", retryable }
        );
        if (!retryable || attempt > MAX_RETRIES) {
          throw err;
        }
        lastError = err;
        await sleep(RETRY_DELAY_MS * attempt);
        continue;
      }

      return data;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof ProduckError && !err.retryable) {
        throw err;
      }

      const isAbort = err instanceof Error && err.name === "AbortError";
      const logMsg = err instanceof Error ? err.message : String(err);
      console.warn(
        `[Produck] ${endpoint} attempt ${attempt}/${MAX_RETRIES + 1} ${isAbort ? "timed out" : "failed"}: ${logMsg}`
      );

      lastError = new ProduckError(SERVICE_BUSY_MESSAGE, {
        code: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
        retryable: true,
      });

      if (attempt > MAX_RETRIES) {
        throw lastError;
      }
      await sleep(RETRY_DELAY_MS * attempt);
    }
  }

  throw lastError ?? new ProduckError(SERVICE_BUSY_MESSAGE, { code: "SERVICE_BUSY", retryable: true });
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
