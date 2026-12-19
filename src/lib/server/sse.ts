import type { ApiErrorBody } from "@/lib/services/protocol";

/**
 * Server helpers for the streaming API routes.
 * Server-only: nothing here is imported by a client component.
 */

const HEADERS = {
  "content-type": "text/event-stream; charset=utf-8",
  // No caching, no buffering: every event must reach the browser as it happens.
  "cache-control": "no-cache, no-transform",
  "x-accel-buffering": "no",
} as const;

/** An error whose message was written by us and is safe to show. */
export class PublicError extends Error {}

/**
 * Wraps a producer in a `text/event-stream` response. The producer pushes events
 * with `send`, and anything it throws becomes a final `{ type: "error" }` event,
 * so the browser always sees a reason instead of a broken stream. Only PublicError
 * messages are sent as written: anything else may quote an upstream service (its
 * address, part of a key), so it goes to the server log.
 */
export function eventStream(run: (send: (event: unknown) => void) => Promise<void>): Response {
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (event: unknown) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          // The reader went away (tab closed, navigation): stop writing quietly.
          open = false;
        }
      };

      try {
        await run(send);
      } catch (error) {
        if (!(error instanceof PublicError)) console.error("[api stream]", error);
        send({
          type: "error",
          message: error instanceof PublicError ? error.message : "The service is unavailable right now. Try again in a moment.",
        });
      } finally {
        open = false;
        try {
          controller.close();
        } catch {
          // already closed by the consumer
        }
      }
    },
  });

  return new Response(stream, { headers: HEADERS });
}

export function jsonError(status: number, error: ApiErrorBody["error"], message?: string): Response {
  return Response.json({ error, message } satisfies ApiErrorBody, { status });
}
