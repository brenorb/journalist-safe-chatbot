--------------------------- MODULE AskAssistant ---------------------------
\* A journalist asking the assistant a question in the web client.
VARIABLES screen

vars == <<screen>>

Init == screen = "typing"

Send == screen = "typing" /\ screen' = "waiting"
NoKey == screen = "typing" /\ screen' = "error"
FirstToken == screen = "waiting" /\ screen' = "streaming"
MoreTokens == screen = "streaming" /\ UNCHANGED screen
Finished == screen = "streaming" /\ screen' = "answered"
UpstreamRefuses == screen = "waiting" /\ screen' = "error"
StreamBreaks == screen \in {"waiting", "streaming"} /\ screen' = "error"
AskAgain == screen \in {"answered", "error"} /\ screen' = "typing"

Next == Send \/ NoKey \/ FirstToken \/ MoreTokens \/ Finished \/ UpstreamRefuses \/ StreamBreaks \/ AskAgain

Spec == Init /\ [][Next]_vars

Known == screen \in {"typing", "waiting", "streaming", "answered", "error"}
=============================================================================
