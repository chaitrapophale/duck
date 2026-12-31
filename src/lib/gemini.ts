export class GeminiError extends Error {
  status?: number;
  code: string;
  retryable: boolean;

  constructor(message: string, options?: { status?: number; code?: string; retryable?: boolean }) {
    super(message);
    this.name = "GeminiError";
    this.status = options?.status;
    this.code = options?.code ?? "GEMINI_ERROR";
    this.retryable = options?.retryable ?? false;
  }
}

const DEFAULT_TIMEOUT_MS = 45_000;
const MAX_RETRIES = 3;

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  if (!apiKey) {
    throw new GeminiError(
      "GEMINI_API_KEY is missing in .env. Add your Google Gemini API key and restart the server.",
      { code: "AUTH_MISSING", status: 401, retryable: false }
    );
  }
  return { apiKey, model };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractGeminiErrorMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; status?: string } };
    if (parsed.error?.message) return parsed.error.message;
  } catch {
    // ignore JSON parse failure
  }
  return raw.slice(0, 260).replace(/\s+/g, " ").trim();
}

export async function generateGeminiJson<T>(params: {
  systemInstruction: string;
  prompt: string;
  temperature?: number;
}): Promise<{ data: T; model: string }> {
  const { apiKey, model } = getGeminiConfig();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const body = {
    system_instruction: {
      parts: [{ text: params.systemInstruction }],
    },
    contents: [
      {
        role: "user",
        parts: [{ text: params.prompt }],
      },
    ],
    generationConfig: {
      temperature: params.temperature ?? 0.2,
      responseMimeType: "application/json",
    },
  };

  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
      });

      clearTimeout(timer);

      if (!response.ok) {
        const raw = await response.text().catch(() => "");
        const detail = extractGeminiErrorMessage(raw);

        if (response.status === 401 || response.status === 403) {
          throw new GeminiError(
            `Gemini authentication failed (HTTP ${response.status}): ${detail || "Invalid GEMINI_API_KEY."}`,
            { status: response.status, code: "AUTH_INVALID", retryable: false }
          );
        }
        if (response.status === 429) {
          const err = new GeminiError(
            `Gemini rate limit or quota exceeded (HTTP 429): ${detail || "Wait a moment or check your Gemini quota."}`,
            { status: 429, code: "RATE_LIMIT", retryable: true }
          );
          if (attempt === MAX_RETRIES) throw err;
          lastError = err;
          await sleep(1200 * Math.pow(2, attempt - 1));
          continue;
        }
        if (response.status === 404) {
          throw new GeminiError(
            `Gemini model "${model}" was not found (HTTP 404). Update GEMINI_MODEL in .env. ${detail}`,
            { status: 404, code: "MODEL_NOT_FOUND", retryable: false }
          );
        }

        const retryable = response.status === 500 || response.status === 502 || response.status === 503 || response.status === 504;
        const err = new GeminiError(
          `Gemini API error (HTTP ${response.status}): ${detail || "Unexpected error."}`,
          { status: response.status, code: retryable ? "TRANSIENT_HTTP" : "HTTP_ERROR", retryable }
        );
        if (!retryable || attempt === MAX_RETRIES) throw err;
        lastError = err;
        await sleep(800 * Math.pow(2, attempt - 1));
        continue;
      }

      const json = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
          finishReason?: string;
        }>;
        promptFeedback?: { blockReason?: string };
      };

      const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
      if (!text) {
        const blockReason = json.promptFeedback?.blockReason;
        const finishReason = json.candidates?.[0]?.finishReason;
        throw new GeminiError(
          `Gemini returned an empty response${blockReason ? ` (blocked: ${blockReason})` : ""}${
            finishReason ? ` (finishReason: ${finishReason})` : ""
          }.`,
          { code: "EMPTY_RESPONSE", retryable: false }
        );
      }

      // Parse JSON safely (handles accidental markdown fences)
      const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      try {
        const parsed = JSON.parse(cleaned) as T;
        return { data: parsed, model };
      } catch {
        throw new GeminiError(
          `Gemini returned invalid JSON for model "${model}". Try again or choose another model in GEMINI_MODEL.`,
          { code: "INVALID_JSON", retryable: false }
        );
      }
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof GeminiError && !err.retryable) {
        throw err;
      }
      const isAbort = err instanceof Error && err.name === "AbortError";
      const msg = isAbort
        ? `Gemini timed out after ${DEFAULT_TIMEOUT_MS / 1000}s.`
        : err instanceof Error
        ? err.message
        : String(err);

      lastError = new GeminiError(msg, {
        code: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
        retryable: true,
      });
      if (attempt === MAX_RETRIES) throw lastError;
      await sleep(800 * Math.pow(2, attempt - 1));
    }
  }

  throw lastError instanceof Error ? lastError : new GeminiError("Gemini request failed.");
}

export function getGeminiStatus() {
  return {
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
  };
}
