/**
 * Reads a `text/event-stream` response from our own /api routes and yields the
 * parsed `data:` payloads. Shared by the judge and Barista clients.
 */
export async function* readEventStream<T>(response: Response): AsyncGenerator<T> {
  if (!response.body) throw new Error("The server sent no stream.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let cut = buffer.indexOf("\n\n");
      while (cut !== -1) {
        const frame = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 2);
        cut = buffer.indexOf("\n\n");

        for (const line of frame.split("\n")) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          yield JSON.parse(payload) as T;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
