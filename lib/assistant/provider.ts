import { answerQuestion } from "./answer";
import type { AssistantAnswer, AssistantContext } from "./types";

/**
 * The seam a real AI provider will be connected through.
 *
 * There is exactly one implementation today — `localKnowledgeProvider` — and it
 * is not a placeholder: it is the whole answer engine, running on this machine
 * with no key and no network. It is expressed as a provider so that adding a
 * remote one later is a new file that satisfies this interface, not a rewrite
 * of the chat, the retrieval or the answer shapes.
 *
 * What a remote provider would have to do, and where:
 *
 * - Run on the **server**, in a route handler, so the key never reaches the
 *   browser. `lib/assistant` itself never reads `process.env`.
 * - Return the same `AssistantAnswer` shape, with the same `blocks`. The UI is
 *   written against the shape, not against this implementation.
 * - Keep the calculator branch deterministic. Arithmetic from a language model
 *   is exactly what this project refuses; a model may explain, but the number
 *   must still come from `lib/calc`.
 * - Say so when it is live. `live: true` and a `provenance` line that matches.
 *
 * Until that exists, `resolveProvider()` returns the local one and the UI
 * states plainly that no model is connected. There is deliberately no toggle:
 * a switch that changes nothing would be the fake integration this phase was
 * told not to build.
 */
export type AssistantProvider = {
  id: string;
  /** Shown beside the conversation header. */
  label: string;
  /** True only when a live model writes the answer. */
  live: boolean;
  /** One sentence the UI shows so the student knows where answers come from. */
  provenance: string;
  answer(question: string, context?: AssistantContext): AssistantAnswer;
};

export const LOCAL_PROVIDER_ID = "local-knowledge-base";

export const localKnowledgeProvider: AssistantProvider = {
  id: LOCAL_PROVIDER_ID,
  label: "Project knowledge base",
  live: false,
  provenance:
    "Retrieval over LabReady AI's own content, with arithmetic from the tested calculator engine. No model is called.",
  answer: answerQuestion,
};

/** The provider the app runs. One implementation, chosen honestly. */
export function resolveProvider(): AssistantProvider {
  return localKnowledgeProvider;
}
