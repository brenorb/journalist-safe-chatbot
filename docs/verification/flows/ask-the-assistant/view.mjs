export const title = "Ask the assistant";
export const state = (v) => ({
  typing: "Typing a question",
  waiting: "Waiting for the first words",
  streaming: "Answer appearing",
  answered: "Answer complete",
  error: "Error shown, stream closed",
}[v.screen]);
const steps = {
  Send: "you send the question",
  NoKey: "no Maple key is set",
  FirstToken: "the first words arrive",
  Finished: "the model finishes",
  UpstreamRefuses: "Maple refuses the request",
  StreamBreaks: "the connection to Maple breaks",
  AskAgain: "you ask again",
};
export const step = (action) => steps[action] ?? null;
export const group = (v) => (v.screen === "answered" ? "done" : v.screen === "error" ? "failed" : "working");
export const colors = { done: "teal", failed: "orange", working: "blue" };
