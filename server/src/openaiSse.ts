// Minimal parser for OpenAI-compatible SSE stream.
// We forward tokens as they arrive.

// Exactly one of onDone and onError is called, so the caller can always end
// the response it has already started.
export async function pipeOpenAiLikeStreamToSse(args: {
  upstream: Response;
  onDelta: (delta: string) => void;
  onDone: () => void;
  onError?: (message: string) => void;
}) {
  const { upstream, onDelta, onDone } = args;
  const onError = args.onError ?? (() => onDone());

  if (!upstream.body) throw new Error('Upstream response has no body');

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();

  let buffer = '';

  while (true) {
    let chunk: ReadableStreamReadResult<Uint8Array>;
    try {
      chunk = await reader.read();
    } catch (error) {
      onError(error instanceof Error ? error.message : String(error));
      return;
    }
    const { value, done } = chunk;
    if (done) break;

    // SSE allows CRLF line endings; split frames on LF only.
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, '\n');

    // SSE frames separated by \n\n
    while (true) {
      const idx = buffer.indexOf('\n\n');
      if (idx === -1) break;

      const frame = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);

      if (relayFrame(frame, onDelta)) {
        onDone();
        return;
      }
    }
  }

  // A last frame may end without the blank line that closes a frame.
  if (buffer.trim()) relayFrame(buffer, onDelta);
  onDone();
}

/** Relay one SSE frame's tokens; returns true at the [DONE] marker. */
function relayFrame(frame: string, onDelta: (delta: string) => void): boolean {
  for (const line of frame.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;

    const data = trimmed.slice('data:'.length).trim();
    if (data === '[DONE]') return true;

    try {
      const json = JSON.parse(data);
      const delta: string | undefined =
        json?.choices?.[0]?.delta?.content ??
        json?.choices?.[0]?.message?.content;
      if (delta) onDelta(delta);
    } catch {
      // ignore partial/invalid lines
    }
  }
  return false;
}
