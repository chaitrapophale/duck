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
    console.error("[Gemini] GEMINI_API_KEY is not configured.");
    throw new GeminiError(
      "The research assistant is temporarily unavailable. Please try again later.",
      { code: "AUTH_MISSING", status: 503, retryable: false }
    );
  }
  return { apiKey, model };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractGeminiLogDetail(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed.error?.message) return parsed.error.message;
  } catch {
    // ignore parse failure
  }
  return raw.slice(0, 220).replace(/\s+/g, " ").trim();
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

  let lastError: GeminiError | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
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
        const detail = extractGeminiLogDetail(raw);
        console.warn(`[Gemini] attempt ${attempt}/${MAX_RETRIES + 1} HTTP ${response.status} (${model}): ${detail}`);

        if (response.status === 401 || response.status === 403) {
          throw new GeminiError(
            "The research assistant is temporarily unavailable. Please try again later.",
            { status: response.status, code: "AUTH_INVALID", retryable: false }
          );
        }
        if (response.status === 429) {
          const err = new GeminiError(
            "The AI service has reached its limit. Please wait a moment and try again.",
            { status: 429, code: "RATE_LIMIT", retryable: true }
          );
          if (attempt > MAX_RETRIES) throw err;
          lastError = err;
          await sleep(1000 * attempt);
          continue;
        }
        if (response.status === 404) {
          throw new GeminiError(
            "The research assistant is temporarily unavailable. Please try again later.",
            { status: 404, code: "MODEL_NOT_FOUND", retryable: false }
          );
        }

        const retryable = response.status === 500 || response.status === 502 || response.status === 503 || response.status === 504;
        const err = new GeminiError(
          "The AI service is busy. Please try again.",
          { status: response.status, code: retryable ? "SERVICE_BUSY" : "HTTP_ERROR", retryable }
        );
        if (!retryable || attempt > MAX_RETRIES) throw err;
        lastError = err;
        await sleep(800 * attempt);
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
        console.warn("[Gemini] Empty response:", json.promptFeedback?.blockReason, json.candidates?.[0]?.finishReason);
        throw new GeminiError(
          "Could not generate an answer for this question. Please try rephrasing it.",
          { code: "EMPTY_RESPONSE", retryable: false }
        );
      }

      const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const firstBrace = cleaned.indexOf("{");
      const lastBrace = cleaned.lastIndexOf("}");
      const jsonSlice =
        firstBrace >= 0 && lastBrace > firstBrace
          ? cleaned.slice(firstBrace, lastBrace + 1)
          : cleaned;
      try {
        const parsed = JSON.parse(jsonSlice) as T;
        return { data: parsed, model };
      } catch {
        console.warn(`[Gemini] attempt ${attempt}/${MAX_RETRIES + 1} invalid JSON response`);
        const err = new GeminiError(
          "The AI response could not be read properly. Please try again.",
          { code: "INVALID_JSON", retryable: true }
        );
        if (attempt > MAX_RETRIES) throw err;
        lastError = err;
        await sleep(500 * attempt);
        continue;
      }
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof GeminiError && !err.retryable) {
        throw err;
      }
      const isAbort = err instanceof Error && err.name === "AbortError";
      console.warn(`[Gemini] attempt ${attempt}/${MAX_RETRIES + 1} ${isAbort ? "timed out" : "failed"}:`, err);

      lastError = new GeminiError("The AI service is busy. Please try again.", {
        code: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
        retryable: true,
      });
      if (attempt > MAX_RETRIES) throw lastError;
      await sleep(800 * attempt);
    }
  }

  throw lastError ?? new GeminiError("The AI service is busy. Please try again.");
}

export function getGeminiStatus() {
  return {
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
  };
}
