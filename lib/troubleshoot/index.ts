import { formatNumber } from "@/lib/calc/format";
import { getCircuit } from "@/lib/circuits";
import { getExperiment } from "@/lib/experiments";

import { BASIC_ELECTRICAL_PROBLEMS } from "./basic-electrical";
import { ELECTRONIC_DEVICES_PROBLEMS } from "./electronic-devices";
import { INSTRUMENT_PROBLEMS } from "./instruments";
import { OP_AMP_PROBLEMS } from "./op-amps";
import { RC_RL_PROBLEMS } from "./rc-rl";
import type {
  DiagnosisAnswer,
  DiagnosisTrace,
  DiagnosticConclusion,
  DiagnosticStep,
  ProblemFormInput,
  ProblemSummary,
  TroubleshootCategory,
  TroubleshootingProblem,
} from "./types";

/**
 * The troubleshooting knowledge base and its engine.
 *
 * The single place the app learns what faults exist. The picker, the guided
 * flow and the result panel are all derived from `PROBLEMS`, so adding a fault
 * is adding one object to a category module — no route, component or test has
 * to know about it.
 *
 * Everything below the catalogue is a pure function. That is deliberate: the
 * branching, the form validation and the reading comparison are the parts that
 * can be wrong, and they are testable without a browser.
 *
 * The engine is a rule base, not a model. No answer is generated at runtime, no
 * network call is made and no key is needed; the UI says so rather than
 * implying otherwise.
 */

export * from "./types";

export const CATEGORIES = [
  {
    id: "basic-electrical",
    label: "Basic electrical circuits",
    description: "Loops, nodes, shorts, opens and readings that do not add up.",
  },
  {
    id: "electronic-devices",
    label: "Electronic devices",
    description: "Diodes, LEDs, zener regulators, rectifiers and transistors.",
  },
  {
    id: "op-amps",
    label: "Operational amplifiers",
    description: "No output, clipping, wrong gain and inverted results.",
  },
  {
    id: "rc-rl",
    label: "RC and RL circuits",
    description: "Charging, time constants and transients that misbehave.",
  },
  {
    id: "instruments",
    label: "Measurement instruments",
    description: "Multimeters, the CRO and readings you cannot trust.",
  },
] as const satisfies readonly {
  id: TroubleshootCategory;
  label: string;
  description: string;
}[];

/** Catalogue order: basic electrical, devices, op-amps, transients, instruments. */
export const PROBLEMS: readonly TroubleshootingProblem[] = [
  ...BASIC_ELECTRICAL_PROBLEMS,
  ...ELECTRONIC_DEVICES_PROBLEMS,
  ...OP_AMP_PROBLEMS,
  ...RC_RL_PROBLEMS,
  ...INSTRUMENT_PROBLEMS,
];

/** The light projection the picker renders and the search matches against. */
export const PROBLEM_SUMMARIES: readonly ProblemSummary[] = PROBLEMS.map(
  (problem) => ({
    id: problem.id,
    category: problem.category,
    title: problem.title,
    symptom: problem.symptom,
    keywords: problem.keywords,
    relatedCircuit: problem.relatedCircuit,
    relatedExperiment: problem.relatedExperiment,
  }),
);

export type TroubleshootExperiment = { id: string; title: string };

/** Experiments represented by the existing troubleshooting catalogue. */
export function troubleshootExperiments(
  source: readonly ProblemSummary[] = PROBLEM_SUMMARIES,
): readonly TroubleshootExperiment[] {
  const seen = new Set<string>();
  const result: TroubleshootExperiment[] = [];

  for (const problem of source) {
    const id = problem.relatedExperiment;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const experiment = getExperiment(id);
    result.push({ id, title: experiment?.title ?? id });
  }

  return result.sort((a, b) => a.title.localeCompare(b.title));
}

/** Returns faults linked to an experiment selected by id or title search. */
export function filterProblemsByExperiment(
  query: string,
  source: readonly ProblemSummary[] = PROBLEM_SUMMARIES,
): readonly ProblemSummary[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return source;

  const ids = new Set(
    troubleshootExperiments(source)
      .filter((experiment) => experiment.id === normalized || experiment.title.toLowerCase().includes(normalized))
      .map((experiment) => experiment.id),
  );

  return source.filter((problem) => problem.relatedExperiment && ids.has(problem.relatedExperiment));
}

export function getProblem(id: string): TroubleshootingProblem | undefined {
  return PROBLEMS.find((problem) => problem.id === id);
}

export function categoryLabel(id: TroubleshootCategory): string {
  return CATEGORIES.find((category) => category.id === id)?.label ?? id;
}

/**
 * A link from a fault to the circuit or experiment it belongs to.
 *
 * The kind is carried separately rather than glued into the title, because
 * several circuit titles already end in "Circuit" — appending the word again
 * produced "PN Junction Diode Circuit circuit".
 */
export type RelatedLink = {
  kind: "circuit" | "experiment";
  title: string;
};

/**
 * The circuit and experiment a fault belongs to, resolved through the other
 * modules' own catalogues. Nothing is duplicated here: if a circuit is renamed
 * in `lib/circuits`, this follows it.
 */
export function relatedLabels(
  problem: TroubleshootingProblem,
): readonly RelatedLink[] {
  const links: RelatedLink[] = [];

  if (problem.relatedCircuit) {
    const circuit = getCircuit(problem.relatedCircuit);
    links.push({
      kind: "circuit",
      title: circuit ? circuit.title : problem.relatedCircuit,
    });
  }

  if (problem.relatedExperiment) {
    const experiment = getExperiment(problem.relatedExperiment);
    links.push({
      kind: "experiment",
      title: experiment ? experiment.title : problem.relatedExperiment,
    });
  }

  return links;
}

/**
 * The same links, resolved from an id.
 *
 * The picker only holds `ProblemSummary` records, which deliberately omit the
 * heavy sections; this keeps the cross-link lookup in one place instead of
 * making the component reconstruct a full problem.
 */
export function relatedLinksForId(id: string): readonly RelatedLink[] {
  const problem = getProblem(id);
  return problem ? relatedLabels(problem) : [];
}

// ---------------------------------------------------------------------------
// Search and filtering
// ---------------------------------------------------------------------------

export type CategoryFilter = TroubleshootCategory | "all";

/** Everything the search looks at, lowercased once per call. */
function haystack(problem: ProblemSummary): string {
  return [
    problem.title,
    problem.symptom,
    categoryLabel(problem.category),
    ...problem.keywords,
  ]
    .join(" ")
    .toLowerCase();
}

/**
 * Search and category filtering.
 *
 * A query is split into words and every word must appear somewhere in the
 * fault's title, symptom, category or keywords — so "zener not regulating"
 * narrows to the regulator rather than everything mentioning either word.
 *
 * Pure and synchronous, so it is covered by the suite without a DOM.
 */
export function filterProblems(
  query: string,
  category: CategoryFilter = "all",
  source: readonly ProblemSummary[] = PROBLEM_SUMMARIES,
): readonly ProblemSummary[] {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length > 0);

  return source.filter((problem) => {
    if (category !== "all" && problem.category !== category) return false;
    if (terms.length === 0) return true;

    const text = haystack(problem);
    return terms.every((term) => text.includes(term));
  });
}

/** How many faults each category holds, for the filter chips. */
export function categoryCounts(
  source: readonly ProblemSummary[] = PROBLEM_SUMMARIES,
): Record<CategoryFilter, number> {
  const counts: Record<CategoryFilter, number> = {
    all: source.length,
    "basic-electrical": 0,
    "electronic-devices": 0,
    "op-amps": 0,
    "rc-rl": 0,
    instruments: 0,
  };

  for (const problem of source) {
    counts[problem.category] += 1;
  }

  return counts;
}

/**
 * Rank faults against a free-text description.
 *
 * This is the "I do not know which fault this is" path, and it is a keyword
 * scorer, not a classifier: each keyword that appears in the description adds
 * one, and a hit on the fault's own title words adds two. The caller must
 * treat a low score as "no confident match" rather than as an answer — the UI
 * says exactly that when nothing scores, which is the honest outcome for a
 * description the rule base does not cover.
 *
 * Stop words are ignored so that "my led is not glowing" scores on "led" and
 * "glowing" rather than on "my" and "is".
 */
const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "can", "do", "does",
  "for", "from", "get", "has", "have", "i", "if", "in", "is", "it", "its",
  "me", "my", "no", "not", "of", "on", "or", "our", "out", "so", "that", "the",
  "their", "then", "there", "these", "they", "this", "to", "too", "was", "we",
  "were", "what", "when", "which", "why", "will", "with", "working", "works",
]);

export type ProblemMatch = {
  problem: ProblemSummary;
  score: number;
};

export function matchProblems(
  description: string,
  source: readonly ProblemSummary[] = PROBLEM_SUMMARIES,
): readonly ProblemMatch[] {
  const terms = description
    .toLowerCase()
    .split(/[^a-z0-9']+/)
    .filter((term) => term.length > 1 && !STOP_WORDS.has(term));

  if (terms.length === 0) return [];

  const matches: ProblemMatch[] = [];

  for (const problem of source) {
    const text = haystack(problem);
    const title = problem.title.toLowerCase();
    let score = 0;

    for (const term of terms) {
      if (title.includes(term)) score += 2;
      else if (text.includes(term)) score += 1;
    }

    if (score > 0) matches.push({ problem, score });
  }

  return matches.sort((a, b) => b.score - a.score);
}

/**
 * The score a match must reach before the module will offer a diagnosis.
 * One incidental keyword is not enough evidence to start a flow.
 */
export const CONFIDENT_MATCH_SCORE = 3;

// ---------------------------------------------------------------------------
// The guided flow
// ---------------------------------------------------------------------------

export function findStep(
  problem: TroubleshootingProblem,
  id: string,
): DiagnosticStep | undefined {
  return problem.steps.find((step) => step.id === id);
}

export function findConclusion(
  problem: TroubleshootingProblem,
  id: string,
): DiagnosticConclusion | undefined {
  return problem.conclusions.find((conclusion) => conclusion.id === id);
}

/**
 * Resolve one answer to the next node in the flow.
 *
 * Returns an error rather than a fallback when the option does not exist: a
 * flow that silently continues after a missing branch would look like a real
 * diagnosis while being invented, which is the one thing this module must not
 * do.
 */
export function resolveAnswer(
  problem: TroubleshootingProblem,
  stepId: string,
  optionId: string,
):
  | { ok: true; nextStep?: DiagnosticStep; conclusion?: DiagnosticConclusion }
  | { ok: false; error: string } {
  const step = findStep(problem, stepId);
  if (!step) return { ok: false, error: `No check "${stepId}" in this flow.` };

  const option = step.options.find((entry) => entry.id === optionId);
  if (!option) {
    return { ok: false, error: `No answer "${optionId}" for check "${stepId}".` };
  }

  const nextStep = findStep(problem, option.next);
  if (nextStep) return { ok: true, nextStep };

  const conclusion = findConclusion(problem, option.next);
  if (conclusion) return { ok: true, conclusion };

  return {
    ok: false,
    error: `Answer "${optionId}" of check "${stepId}" leads to "${option.next}", which does not exist.`,
  };
}

/**
 * Walk a list of answers from the start of the flow.
 *
 * This is what Back and Next are built on: the UI keeps the answer list and
 * replays it, so stepping back is removing one answer rather than trying to
 * un-render a previous screen. An answer that does not belong to the current
 * check is an error, not a silent restart.
 */
export function walkPath(
  problem: TroubleshootingProblem,
  answers: readonly DiagnosisAnswer[],
): DiagnosisTrace {
  const steps: DiagnosticStep[] = [];
  let current = findStep(problem, problem.start);

  if (!current) {
    return { ok: false, error: `The flow starts at "${problem.start}", which does not exist.` };
  }

  for (const answer of answers) {
    if (current.id !== answer.stepId) {
      return {
        ok: false,
        error: `Answer for "${answer.stepId}" arrived while the flow was at "${current.id}".`,
      };
    }

    steps.push(current);

    const resolved = resolveAnswer(problem, current.id, answer.optionId);
    if (!resolved.ok) return { ok: false, error: resolved.error };
    if (resolved.conclusion) return { ok: true, steps, conclusion: resolved.conclusion };
    if (!resolved.nextStep) {
      return { ok: false, error: `Check "${current.id}" leads nowhere.` };
    }

    current = resolved.nextStep;
  }

  steps.push(current);
  return { ok: true, steps };
}

/** The node the flow is waiting on after this many answers. */
export function currentStep(
  problem: TroubleshootingProblem,
  answers: readonly DiagnosisAnswer[],
): DiagnosticStep | undefined {
  const trace = walkPath(problem, answers);
  if (!trace.ok || trace.conclusion) return undefined;
  return trace.steps[trace.steps.length - 1];
}

/**
 * The longest number of checks any path through this flow asks.
 *
 * Used for the progress bar, and honest about branching: a path that finishes
 * in two checks shows 2 of 2, not 2 of 4. Cycles are guarded against so a
 * malformed flow cannot hang the render.
 */
export function maxDepth(problem: TroubleshootingProblem): number {
  const longest = (stepId: string, seen: ReadonlySet<string>): number => {
    if (seen.has(stepId)) return 0;

    const step = findStep(problem, stepId);
    if (!step) return 0;

    const nextSeen = new Set(seen).add(stepId);

    let deepest = 0;
    for (const option of step.options) {
      if (findStep(problem, option.next)) {
        deepest = Math.max(deepest, longest(option.next, nextSeen));
      }
    }

    return 1 + deepest;
  };

  return longest(problem.start, new Set());
}

/** Every conclusion reachable from the start of the flow, for the suite. */
export function reachableConclusions(
  problem: TroubleshootingProblem,
): readonly DiagnosticConclusion[] {
  const found = new Map<string, DiagnosticConclusion>();
  const visited = new Set<string>();

  const walk = (stepId: string) => {
    if (visited.has(stepId)) return;
    visited.add(stepId);

    const step = findStep(problem, stepId);
    if (!step) return;

    for (const option of step.options) {
      const conclusion = findConclusion(problem, option.next);
      if (conclusion) found.set(conclusion.id, conclusion);
      else walk(option.next);
    }
  };

  walk(problem.start);
  return [...found.values()];
}

// ---------------------------------------------------------------------------
// Readings
// ---------------------------------------------------------------------------

export type ParsedReading =
  | { kind: "empty" }
  | { kind: "overload" }
  | { kind: "number"; value: number; unit: string }
  | { kind: "invalid"; reason: string };

/**
 * Read a measurement the student typed.
 *
 * A reading is a number with an optional unit, or the meter's own overload
 * indication. "OL" and "---" are legitimate readings on a real instrument, so
 * they are accepted as their own kind rather than rejected as non-numeric —
 * and they are never converted into a number, because an overload is not one.
 *
 * Decimal commas are refused, matching the calculator's parser, so the two
 * modules agree on what a number looks like.
 */
export function parseReading(text: string): ParsedReading {
  const trimmed = text.trim();
  if (trimmed.length === 0) return { kind: "empty" };

  const lowered = trimmed.toLowerCase();
  if (["ol", "o.l", "o.l.", "overload", "over range", "---", "----"].includes(lowered)) {
    return { kind: "overload" };
  }

  const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)\s*([a-zA-Zµμ%°Ω]*)$/.exec(
    trimmed,
  );

  if (!match) {
    return {
      kind: "invalid",
      reason: "Enter a number with an optional unit, such as 4.98 V, or OL for overload.",
    };
  }

  const value = Number(match[1]);
  if (!Number.isFinite(value)) {
    return { kind: "invalid", reason: "That number is too large to represent." };
  }

  return { kind: "number", value, unit: match[2] };
}

export type ReadingComparison =
  | {
      ok: true;
      observed: number;
      expected: number;
      /** Signed percentage difference against the expected value. */
      percent: number;
      /** A sentence a student can read, with the sign and the direction. */
      text: string;
    }
  | { ok: false; reason: string };

/**
 * Compare what the student measured with what they expected.
 *
 * Plain arithmetic on the student's own two numbers — nothing is predicted. It
 * exists because "my reading is wrong" is not actionable until the size of the
 * error is stated: a 2 % difference is resistor tolerance, a 50 % difference is
 * a wrong topology.
 */
export function compareReadings(
  observedText: string,
  expectedText: string,
): ReadingComparison {
  const observed = parseReading(observedText);
  const expected = parseReading(expectedText);

  if (observed.kind === "empty" || expected.kind === "empty") {
    return { ok: false, reason: "Enter both an observed and an expected reading to compare them." };
  }

  if (observed.kind === "invalid") return { ok: false, reason: observed.reason };
  if (expected.kind === "invalid") return { ok: false, reason: expected.reason };

  if (observed.kind === "overload" || expected.kind === "overload") {
    return {
      ok: false,
      reason:
        "An overload reading is not a number, so it cannot be compared. Work out why the instrument is over range first.",
    };
  }

  if (expected.value === 0) {
    const difference = observed.value - expected.value;
    return {
      ok: true,
      observed: observed.value,
      expected: expected.value,
      percent: 0,
      text: `The expected value is zero, so a percentage difference is undefined. The reading is ${formatNumber(difference, 4)} above it.`,
    };
  }

  const percent = ((observed.value - expected.value) / Math.abs(expected.value)) * 100;
  const direction = percent > 0 ? "above" : percent < 0 ? "below" : "equal to";

  return {
    ok: true,
    observed: observed.value,
    expected: expected.value,
    percent,
    text:
      percent === 0
        ? "The reading matches the expected value exactly."
        : `The observed reading is ${formatNumber(Math.abs(percent), 3)} % ${direction} the expected value.`,
  };
}

// ---------------------------------------------------------------------------
// Form validation
// ---------------------------------------------------------------------------

export type FormErrors = Partial<Record<keyof ProblemFormInput, string>>;

export type FormValidation =
  | { ok: true; problemId: string; description: string }
  | { ok: false; errors: FormErrors };

/** The shortest description that can carry a symptom rather than a guess. */
export const MIN_DESCRIPTION = 15;

/**
 * Validate the problem-description form.
 *
 * Rules, in the order a student meets them:
 *
 * - A description is required and must say something: a two-word entry cannot
 *   be matched against a rule base without guessing.
 * - A category, if given, must be one that exists.
 * - A named fault, if given, must exist in the catalogue — otherwise the flow
 *   would start from nothing.
 * - Readings are optional, but a reading that is present must be readable.
 *
 * Returns every error at once so the form can show them all, rather than
 * making the student discover them one submit at a time.
 */
export function validateProblemForm(input: ProblemFormInput): FormValidation {
  const errors: FormErrors = {};

  const description = input.description.trim();
  if (description.length === 0) {
    errors.description = "Describe what you observed — even one sentence is enough.";
  } else if (description.length < MIN_DESCRIPTION) {
    errors.description = `Add a little more detail (at least ${MIN_DESCRIPTION} characters) so the checks can be matched.`;
  }

  if (input.category !== "all" && !CATEGORIES.some((entry) => entry.id === input.category)) {
    errors.category = "Choose a category from the list.";
  }

  if (input.problemId.length > 0 && !getProblem(input.problemId)) {
    errors.problemId = "That fault is not in the knowledge base.";
  }

  const observed = parseReading(input.observed);
  if (observed.kind === "invalid") errors.observed = observed.reason;

  const expected = parseReading(input.expected);
  if (expected.kind === "invalid") errors.expected = expected.reason;

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return { ok: true, problemId: input.problemId, description };
}
