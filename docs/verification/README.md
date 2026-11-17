# Chat relay verification

| Skill | What it checks | Tool |
| --- | --- | --- |
| [verify-sse-relay](../../.claude/skills/verify-sse-relay/SKILL.md) | Every streamed answer ends for the client and arrives in full | TLA+ / TLC, 24 states, plus `server/src/openaiSse.test.ts` |

The model found two relay bugs, now fixed:

1. An upstream failure mid-stream left the client's reply open forever (4af4c37).
2. CRLF frames were never split, and a last frame without a blank line was dropped (6f716bb).

## Ask the assistant

Generated with pstack `/statechart` from [AskAssistant.tla](flows/ask-the-assistant/AskAssistant.tla) ([TLC report](flows/ask-the-assistant/report.md)).

```mermaid
---
title: "Ask the assistant"
---
stateDiagram-v2
  state "Legend" as legend {
    lg0: done
    lg1: failed
    lg2: working
  }
  class lg0 teal
  class lg1 orange
  class lg2 blue
  s0: Typing a question
  s1: Error shown, stream closed
  s2: Waiting for the first words
  s3: Answer appearing
  s4: Answer complete
  [*] --> s0
  s0 --> s1: no Maple key is set
  s0 --> s2: you send the question
  s1 --> s0: you ask again
  s2 --> s1: the connection to Maple breaks or Maple refuses the request
  s2 --> s3: the first words arrive
  s3 --> s1: the connection to Maple breaks
  s3 --> s4: the model finishes
  s4 --> s0: you ask again
  class s0 blue
  class s1 orange
  class s2 blue
  class s3 blue
  class s4 teal
```
