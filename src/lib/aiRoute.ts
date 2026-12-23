import { createUIMessageStreamResponse, toUIMessageStream, type ToolSet, type UIMessageChunk } from "ai";
import { TIMEOUT, userMessage } from "./errors";

const MAX_BODY_BYTES = 10 * 1024;
const tooLarge = () => new Response("That request is too large.", { status: 413 });

/** Reads a small JSON body. Returns a 413 Response when it is too big, and null for invalid JSON. */
export async function readBody(req: Request): Promise<unknown> {
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) return tooLarge();
  // content-length can be missing or wrong, so check what actually arrived too.
  const raw = await req.text().catch(() => "");
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return tooLarge();
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Returns a 500 naming the missing key, or null when the provider is configured. */
export function missingKey(name: string): Response | null {
  if (process.env[name]) return null;
  return new Response(
    `The AI provider isn't configured. Set ${name} in .env.local and restart the server.`,
    { status: 500 },
  );
}

/** Streams a model result to useChat with user-safe errors. `tap` sees each chunk after it is queued. */
export function streamToClient(
  req: Request,
  stream: Parameters<typeof toUIMessageStream<ToolSet>>[0]["stream"],
  tap?: (chunk: UIMessageChunk, controller: TransformStreamDefaultController<UIMessageChunk>) => Promise<void>,
): Response {
  const uiStream = toUIMessageStream({
    stream,
    onError: (error) => {
      console.error(error);
      return userMessage(error);
    },
    // Keep the tools' own user-facing messages (e.g. "Repository not found or private.").
    redactToolErrors: false,
    sendReasoning: false,
  });
  return createUIMessageStreamResponse({
    stream: uiStream.pipeThrough(
      new TransformStream<UIMessageChunk, UIMessageChunk>({
        async transform(chunk, controller) {
          // An abort the client didn't ask for is our own timeout; useChat ignores abort chunks.
          if (chunk.type === "abort" && !req.signal.aborted) {
            controller.enqueue({ type: "error", errorText: TIMEOUT });
            return;
          }
          controller.enqueue(chunk);
          await tap?.(chunk, controller);
        },
      }),
    ),
  });
}
