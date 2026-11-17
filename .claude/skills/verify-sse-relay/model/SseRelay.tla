------------------------------ MODULE SseRelay ------------------------------
\* One streamed answer through POST /api/text (server/src/index.ts) and
\* pipeOpenAiLikeStreamToSse (server/src/openaiSse.ts). The upstream sends
\* up to two tokens, then [DONE], a close without [DONE], or a failure.
\* Its line endings may be LF or CRLF.
\* Broken = TRUE is the code before the fix: a failure escaped the relay
\* without ending the reply, CRLF frames were never split, and text left
\* in the buffer at close was dropped.
EXTENDS Naturals

CONSTANT Broken

VARIABLES upstream, sent, buffered, relayed, reply, crlf

vars == <<upstream, sent, buffered, relayed, reply, crlf>>

Init ==
  /\ upstream = "open" /\ sent = 0 /\ buffered = 0 /\ relayed = 0
  /\ reply = "streaming" /\ crlf \in BOOLEAN

\* A token frame arrives. The old relay could not split CRLF frames, so they
\* stayed in the buffer.
Token ==
  /\ upstream = "open" /\ sent < 2
  /\ sent' = sent + 1
  /\ IF Broken /\ crlf THEN buffered' = buffered + 1 /\ UNCHANGED relayed
     ELSE relayed' = relayed + 1 /\ UNCHANGED buffered
  /\ UNCHANGED <<upstream, reply, crlf>>

Done ==
  /\ upstream = "open"
  /\ upstream' = "done"
  /\ IF Broken /\ crlf THEN UNCHANGED <<reply, relayed, buffered>>   \* [DONE] stuck too
     ELSE /\ reply' = "ended" /\ relayed' = relayed + buffered /\ buffered' = 0
  /\ UNCHANGED <<sent, crlf>>

\* The upstream closes. The fix relays whatever is still buffered.
Close ==
  /\ upstream = "open" \/ (upstream = "done" /\ reply = "streaming")
  /\ upstream' = "closed"
  /\ reply' = "ended"
  /\ IF Broken THEN UNCHANGED <<relayed, buffered>>
     ELSE relayed' = relayed + buffered /\ buffered' = 0
  /\ UNCHANGED <<sent, crlf>>

Fail ==
  /\ upstream = "open"
  /\ upstream' = "failed"
  /\ reply' = IF Broken THEN "streaming" ELSE "ended"
  /\ UNCHANGED <<sent, buffered, relayed, crlf>>

Stop == upstream # "open" /\ (reply = "ended" \/ upstream = "failed" \/ upstream = "closed") /\ UNCHANGED vars

Next == Token \/ Done \/ Close \/ Fail \/ Stop

Spec == Init /\ [][Next]_vars

\* Once the upstream is finished, the client's reply has ended.
ReplyAlwaysEnds == upstream \in {"failed", "closed"} => reply = "ended"

\* An answer that completed reached the client in full.
EveryTokenRelayed == upstream \in {"done", "closed"} /\ reply = "ended" => relayed = sent
=============================================================================
