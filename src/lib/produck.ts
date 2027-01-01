import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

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
const DEFAULT_MCP_URL = "https://agentic.tryproduck.com/mcp";
const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 800;

function getProduckConfig() {
  const apiKey = process.env.PRODUCK_API_KEY?.trim() ?? "";
  const mcpUrl = process.env.PRODUCK_MCP_URL?.trim() || DEFAULT_MCP_URL;
  if (!apiKey) {
    console.error("[Produck MCP] PRODUCK_API_KEY is not configured.");
    throw new ProduckError(
      "The search service is temporarily unavailable. Please try again later.",
      { code: "AUTH_MISSING", retryable: false, status: 503 }
    );
  }
  return { apiKey, mcpUrl };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractEnvelope<T>(rawResult: unknown): ProduckEnvelope<T> {
  const res = rawResult as {
    structuredContent?: ProduckEnvelope<T>;
    content?: Array<{ type?: string; text?: string }>;
    isError?: boolean;
  };

  if (res?.structuredContent && typeof res.structuredContent === "object") {
    return res.structuredContent;
  }

  const textPart = res?.content?.find((c) => c.type === "text" && typeof c.text === "string")?.text;
  if (textPart) {
    try {
      return JSON.parse(textPart) as ProduckEnvelope<T>;
    } catch {
      if (res?.isError) {
        return { result: null as T, error: textPart.slice(0, 220) };
      }
    }
  }

  throw new ProduckError("The search service returned an unexpected response. Please try again.", {
    code: "INVALID_RESPONSE",
    retryable: false,
  });
}

function isAuthErrorMessage(msg: string): boolean {
  return /\b(401|403|unauthorized|forbidden|invalid.*token|invalid.*key|auth)/i.test(msg);
}

function isTransientErrorMessage(msg: string): boolean {
  return /\b(429|500|502|503|504|timeout|timed out|abort|econnreset|enotfound|etimedout|network|fetch failed|gateway|busy|temporar)/i.test(
    msg
  );
}

async function callProduckMcp<T>(toolName: "search" | "execute", code: string): Promise<ProduckEnvelope<T>> {
  const { apiKey, mcpUrl } = getProduckConfig();
  let lastError: ProduckError | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
    const start = Date.now();
    const client = new Client({ name: "universal-research-agent", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(new URL(mcpUrl), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      },
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
      console.log(`[Produck MCP] Calling tool "${toolName}" (attempt ${attempt}/${MAX_RETRIES + 1})`);

      await client.connect(transport, { signal: controller.signal });
      const rawToolResult = await client.callTool(
        {
          name: toolName,
          arguments: { code },
        },
        undefined,
        { signal: controller.signal, timeout: DEFAULT_TIMEOUT_MS }
      );

      clearTimeout(timer);

      const envelope = extractEnvelope<T>(rawToolResult);
      if (envelope.error) {
        const errMsg = String(envelope.error);
        console.warn(
          `[Produck MCP] Tool "${toolName}" attempt ${attempt}/${MAX_RETRIES + 1} returned error: ${errMsg}`
        );

        const retryable = isTransientErrorMessage(errMsg);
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

      console.log(`[Produck MCP] Tool "${toolName}" succeeded in ${Date.now() - start}ms`);
      return envelope;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof ProduckError && !err.retryable) {
        throw err;
      }

      const rawMsg = err instanceof Error ? err.message : String(err);
      const isAbort =
        (err instanceof Error && err.name === "AbortError") || /abort|timed out|timeout/i.test(rawMsg);

      console.warn(
        `[Produck MCP] Tool "${toolName}" attempt ${attempt}/${MAX_RETRIES + 1} ${
          isAbort ? "timed out" : "failed"
        }: ${rawMsg.slice(0, 220)}`
      );

      if (isAuthErrorMessage(rawMsg)) {
        throw new ProduckError(
          "The search service is temporarily unavailable. Please try again later.",
          { status: 401, code: "AUTH_INVALID", retryable: false }
        );
      }

      const retryable = isAbort || isTransientErrorMessage(rawMsg);
      lastError = new ProduckError(
        retryable ? SERVICE_BUSY_MESSAGE : "The search service encountered an error. Please try again.",
        {
          code: isAbort ? "TIMEOUT" : retryable ? "SERVICE_BUSY" : "MCP_ERROR",
          retryable,
        }
      );

      if (!retryable || attempt > MAX_RETRIES) {
        throw lastError;
      }
      await sleep(RETRY_DELAY_MS * attempt);
    } finally {
      clearTimeout(timer);
      await transport.close().catch(() => {});
    }
  }

  throw lastError ?? new ProduckError(SERVICE_BUSY_MESSAGE, { code: "SERVICE_BUSY", retryable: true });
}

export async function produckSearchCode<T>(code: string): Promise<ProduckEnvelope<T>> {
  return callProduckMcp<T>("search", code);
}

export async function produckExecuteCode<T>(code: string): Promise<ProduckEnvelope<T>> {
  return callProduckMcp<T>("execute", code);
}

export function hasProduckKey(): boolean {
  return Boolean(process.env.PRODUCK_API_KEY?.trim());
}
