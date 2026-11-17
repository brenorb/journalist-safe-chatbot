import { test } from 'node:test';
import assert from 'node:assert/strict';

import { pipeOpenAiLikeStreamToSse } from './openaiSse.js';

// SseRelay.tla rules on the real relay: every stream the server starts
// ends, and every token the model sent reaches the client.
function upstreamFrom(chunks: string[], failAfter?: number): Response {
  let sent = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (failAfter !== undefined && sent === failAfter) {
        controller.error(new Error('connection reset'));
        return;
      }
      if (sent === chunks.length) {
        controller.close();
        return;
      }
      controller.enqueue(new TextEncoder().encode(chunks[sent++]));
    },
  });
  return new Response(body);
}

const frame = (token: string, eol = '\n') =>
  `data: ${JSON.stringify({ choices: [{ delta: { content: token } }] })}${eol}${eol}`;

async function relay(upstream: Response) {
  const tokens: string[] = [];
  const events: string[] = [];
  await pipeOpenAiLikeStreamToSse({
    upstream,
    onDelta: (delta) => tokens.push(delta),
    onDone: () => events.push('done'),
    onError: (message) => events.push(`error:${message}`),
  });
  return { tokens, events };
}

test('a stream that breaks midway still ends, with an error', async () => {
  const { tokens, events } = await relay(upstreamFrom([frame('Hel'), frame('lo')], 1));
  assert.deepEqual(tokens, ['Hel']);
  assert.deepEqual(events, ['error:connection reset']);
});

test('CRLF frames and a final frame without a blank line are relayed', async () => {
  const { tokens, events } = await relay(upstreamFrom([frame('Hel', '\r\n'), frame('lo', '\r\n').trimEnd()]));
  assert.deepEqual(tokens, ['Hel', 'lo']);
  assert.deepEqual(events, ['done']);
});
