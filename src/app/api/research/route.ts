import { z } from "zod";
import { runResearchAgent } from "@/lib/agent";
import { GeminiError } from "@/lib/gemini";
import { ProduckError } from "@/lib/produck";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RequestSchema = z.object({
  question: z.string().trim().min(3, "Please enter a research question (at least 3 characters).").max(800),
  mode: z.enum(["quick", "deep"]).default("quick"),
});

function sseLine(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(req: Request) {
  let parsed;
  try {
    const body = await req.json();
    parsed = RequestSchema.safeParse(body);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON request body." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: parsed.error.issues[0]?.message || "Invalid request." }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const { question, mode } = parsed.data;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(sseLine(event, data)));
        } catch {
          // stream already closed
        }
      };

      try {
        const report = await runResearchAgent({
          question,
          mode,
          emit: (activityEvent) => {
            send("activity", activityEvent);
          },
        });
        send("report", report);
      } catch (err) {
        let errorCode = "RESEARCH_ERROR";
        let message = err instanceof Error ? err.message : "An unexpected error occurred.";

        if (err instanceof GeminiError) {
          errorCode = `GEMINI_${err.code}`;
          message = err.message;
        } else if (err instanceof ProduckError) {
          errorCode = `PRODUCK_${err.code}`;
          message = err.message;
        }

        send("activity", {
          id: crypto.randomUUID(),
          stage: "error",
          status: "error",
          title: "Research stopped",
          detail: message,
          timestamp: new Date().toISOString(),
        });
        send("agent_error", { code: errorCode, message });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
