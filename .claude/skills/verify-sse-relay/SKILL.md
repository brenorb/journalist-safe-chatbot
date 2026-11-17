---
name: verify-sse-relay
description: Check that every streamed chat answer from the journalist chatbot server ends for the client and reaches it in full, whether the upstream finishes, closes early, fails, or uses CRLF line endings. Use when changing pipeOpenAiLikeStreamToSse in server/src/openaiSse.ts or the streaming branch of POST /api/text in server/src/index.ts.
---

# Verify the SSE relay

**Properties.** `ReplyAlwaysEnds`: once the upstream has failed or closed, the client's reply has ended. `EveryTokenRelayed`: a completed answer reached the client with every token the model sent.

**Harm if broken.** A journalist waits on a spinner that never stops, or reads an answer with words missing.

## Run

```sh
export TLA2TOOLS=/absolute/path/to/tla2tools.jar   # TLC 1.7.4 release
export JAVA=/path/to/java                          # Java 11 or later
bash scripts/verification/check-model.sh .claude/skills/verify-sse-relay/model/SseRelay.tla
bash scripts/verification/check-model.sh .claude/skills/verify-sse-relay/model/SseRelay.tla --mutant
cd server && npm test
```

The model must pass (24 distinct states, two initial states for LF and CRLF). The `--mutant` run replays the code before commits 4af4c37 and 6f716bb and must report a violation. With one rule per config, `ReplyAlwaysEnds` fails on an upstream failure, and `EveryTokenRelayed` on a CRLF token followed by a close. `server/src/openaiSse.test.ts` replays both on the real relay. Read every TLC result with the pstack `/statechart` skill.

## Coverage

Synced with the code at commit `6f716bb`. Move this forward only after you confirm that the model still describes the code at the new commit.

| Model step | Code |
| --- | --- |
| `Token` | `pipeOpenAiLikeStreamToSse` → `relayFrame` → `onDelta` |
| `Done` | the `[DONE]` marker → `onDone` → `data: [DONE]` and `reply.raw.end()` |
| `Close` | the read loop ends; the leftover buffer is relayed, then `onDone` |
| `Fail` | `reader.read()` throws → `onError` → error event and `reply.raw.end()` |

## Not covered

The client disconnecting (the upstream keeps streaming), the non-streaming branch, the Maple proxy itself, and the voice WebSocket, which is still a placeholder.
