import { answerEmpty, SUGGESTED_QUESTIONS } from "./answer";
import { LOCAL_PROVIDER_ID, resolveProvider } from "./provider";

/**
 * The AI Lab Assistant's public surface.
 *
 * The module is split so each part can be tested on its own:
 *
 * - `intent.ts` — what is the student asking for
 * - `quantities.ts` — which measured values did they give
 * - `calculate.ts` — which calculator, fed with those values
 * - `retrieve.ts` — which records in the catalogues match
 * - `answer.ts` — how those become the blocks a student reads
 * - `provider.ts` — the seam a live model will be connected through
 *
 * Nothing here calls a network, reads an environment variable or needs a key.
 * The chat component is the only part that knows about React.
 */

export * from "./types";
export { answerQuestion, answerEmpty, SUGGESTED_QUESTIONS } from "./answer";
export { detectIntent, isFollowUp, isExpandRequest, type Intent } from "./intent";
export { parseQuantities, detectTarget, type ParsedQuantity } from "./quantities";
export { calculate, choosePrimary, type CalculationPlan, type CalculationRun } from "./calculate";
export {
  CONFIDENT_SCORE,
  bestOf,
  retrieveCircuits,
  retrieveExperiments,
  retrieveProblems,
  retrieveViva,
  takeOf,
  type Scored,
} from "./retrieve";
export {
  LOCAL_PROVIDER_ID,
  localKnowledgeProvider,
  resolveProvider,
  type AssistantProvider,
} from "./provider";

/** The greeting the chat opens with. States what the module is and is not. */
export const WELCOME = {
  headline: "Ask about your lab work",
  body: "I answer from LabReady AI's own content — the calculator engine, the ten experiments, the thirteen circuits, the 83 viva questions and the 24 troubleshooting flows. No language model is connected, so I will tell you when something is not in the knowledge base rather than guess.",
} as const;

/** The provider the chat runs, resolved once so the UI cannot drift from it. */
export const ACTIVE_PROVIDER = resolveProvider();

export const IS_LIVE_PROVIDER = ACTIVE_PROVIDER.id !== LOCAL_PROVIDER_ID;

/** Every suggested prompt, exported for the welcome state and the tests. */
export const SUGGESTIONS = SUGGESTED_QUESTIONS;

/** An empty answer, for a conversation that has not started. */
export const EMPTY_ANSWER = answerEmpty;
