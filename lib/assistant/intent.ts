import {
  containsAny,
  firstMatch,
  normalise,
  tokenise,
} from "./text";
import { detectTarget, parseQuantities, type ParsedQuantity } from "./quantities";
import type { AssistantIntentKind, QuantityKind } from "./types";

/**
 * Working out what the student is asking for.
 *
 * A keyword-and-shape classifier, not a model, and the UI never pretends
 * otherwise. The ordering below is the whole design:
 *
 * 1. **Two measured quantities is a calculation**, whatever else the sentence
 *    says. "Explain the current when voltage is 12 V and resistance is 1 kΩ"
 *    wants a number, not a paragraph.
 * 2. **Fault phrasing is a troubleshooting question** before it is a concept
 *    question — "why is my LED not glowing" is not a request for the physics of
 *    a PN junction.
 * 3. Then the module nouns, most specific first: viva, experiment, circuit.
 * 4. Anything else with content words is a concept question, and the retrieval
 *    layer decides whether the knowledge base can actually answer it.
 *
 * A question with no content words at all ("hi", "???") is `unsupported`, and
 * the module says so instead of guessing.
 */

export type Intent = {
  kind: AssistantIntentKind;
  /** Meaningful words after stop-word removal. */
  terms: readonly string[];
  /** The phrase that decided the kind, when one did. */
  marker?: string;
  quantities: readonly ParsedQuantity[];
  target?: QuantityKind;
};

/**
 * Phrasings that describe a broken circuit rather than ask about a working one.
 *
 * Kept deliberately specific. A broad marker like "is not" would swallow "what
 * is not a linear device", which is a perfectly good concept question, so the
 * list names symptoms instead.
 */
const FAULT_MARKERS: readonly string[] = [
  "not working",
  "isnt working",
  "is not working",
  "doesnt work",
  "does not work",
  "stopped working",
  "not glowing",
  "no light",
  "not conducting",
  "not regulating",
  "not switching",
  "not charging",
  "no output",
  "no current",
  "no reading",
  "no signal",
  "reads zero",
  "shows zero",
  "reading is zero",
  "wrong reading",
  "incorrect reading",
  "unstable reading",
  "why is my",
  "why does my",
  "why isnt my",
  "why is my",
  "troubleshoot",
  "troubleshooting",
  "burnt out",
  "blown",
  "distorted output",
  "output is distorted",
  "saturated output",
  "clipping",
  "short circuit",
  "open circuit",
];

const VIVA_MARKERS: readonly string[] = [
  "viva",
  "oral exam",
  "interview question",
  "question bank",
  "practice question",
  "questions about",
  "questions on",
];

const EXPERIMENT_MARKERS: readonly string[] = [
  "experiment",
  "practical",
  "apparatus",
  "procedure",
  "observation table",
  "aim of",
  "lab manual",
  "how do i perform",
  "how to perform",
  "connections for",
  "wiring",
];

const CIRCUIT_MARKERS: readonly string[] = [
  "circuit",
  "schematic",
  "circuit diagram",
  "working of",
  "how does a",
  "how does an",
  "how does the",
  "topology",
  "rectifier",
  "amplifier",
  "divider",
  "regulator",
  "wheatstone",
];

/**
 * Does the text carry enough to be a calculation?
 *
 * Two quantities, and either two different kinds or two resistors — the shapes
 * the engine can actually consume. Everything else falls through to the module
 * classifiers, so a single measured value in a sentence does not turn a concept
 * question into a failed calculation.
 */
const CALCULATION_VERBS: readonly string[] = [
  "calculate", "compute", "work out", "solve", "determine", "how much",
  "find the", "what is the current", "what is the voltage",
  "what is the resistance", "what is the power",
];

function isCalculation(quantities: readonly ParsedQuantity[], question: string): boolean {
  if (quantities.length < 2) return false;

  const kinds = new Set(quantities.map((quantity) => quantity.kind));
  if (kinds.size >= 2) return true;
  if (quantities[0].kind === "resistance") return true;

  // Two values of the same kind with no verb ("5 V and 10 V") is a question
  // about something, not a calculation. With "calculate" in front of it, it is
  // an attempt — and the honest answer is to say what was read and what is
  // missing, rather than to claim the topic is not covered.
  return containsAny(question, CALCULATION_VERBS);
}

export function detectIntent(question: string): Intent {
  const terms = tokenise(question);
  const quantities = parseQuantities(question);
  const target = detectTarget(question);

  if (isCalculation(quantities, question)) {
    return { kind: "calculation", terms, quantities, target };
  }

  const fault = firstMatch(question, FAULT_MARKERS);
  if (fault) return { kind: "troubleshoot", terms, marker: fault, quantities, target };

  const viva = firstMatch(question, VIVA_MARKERS);
  if (viva) return { kind: "viva", terms, marker: viva, quantities, target };

  const experiment = firstMatch(question, EXPERIMENT_MARKERS);
  if (experiment) {
    return { kind: "experiment", terms, marker: experiment, quantities, target };
  }

  const circuit = firstMatch(question, CIRCUIT_MARKERS);
  if (circuit) return { kind: "circuit", terms, marker: circuit, quantities, target };

  if (terms.length > 0) return { kind: "concept", terms, quantities, target };

  return { kind: "unsupported", terms, quantities, target };
}

/** A bare "another one" / "more" that should continue the previous answer. */
const FOLLOW_UP_MARKERS: readonly string[] = [
  "another",
  "another one",
  "more",
  "more please",
  "next",
  "next one",
  "show more",
  "again",
  "give me more",
  "continue",
];

/**
 * Is this a follow-up rather than a new question?
 *
 * Only true when the text is *just* the follow-up: "another one" continues the
 * last answer, while "more about zener diodes" is a new question about a new
 * subject and is classified as one.
 */
export function isFollowUp(question: string): boolean {
  const cleaned = normalise(question).replace(/[.!?]+$/, "").trim();
  return FOLLOW_UP_MARKERS.includes(cleaned);
}

/** Did the student ask to go deeper on the same subject? */
export function isExpandRequest(question: string): boolean {
  const cleaned = normalise(question);
  return (
    cleaned === "why" ||
    cleaned === "why?" ||
    cleaned === "how" ||
    cleaned.startsWith("explain more") ||
    cleaned.startsWith("tell me more") ||
    cleaned.startsWith("more detail") ||
    cleaned.startsWith("go deeper")
  );
}

/** Does the question carry any of these words? Used by the answer builders. */
export function mentions(question: string, words: readonly string[]): boolean {
  return containsAny(question, words);
}
