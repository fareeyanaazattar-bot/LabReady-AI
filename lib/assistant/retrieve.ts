import { CIRCUITS, categoryLabel as circuitCategoryLabel } from "@/lib/circuits";
import type { Circuit } from "@/lib/circuits";
import { EXPERIMENTS, categoryLabel as experimentCategoryLabel } from "@/lib/experiments";
import type { Experiment } from "@/lib/experiments";
import { PROBLEMS, categoryLabel as problemCategoryLabel } from "@/lib/troubleshoot";
import type { TroubleshootingProblem } from "@/lib/troubleshoot";
import { QUESTIONS, subjectLabel } from "@/lib/viva";
import type { VivaQuestion } from "@/lib/viva";

import { normalise } from "./text";

/**
 * Retrieval over the catalogues that already exist.
 *
 * This is the part of the assistant that is not allowed to invent anything: it
 * reads `lib/viva`, `lib/experiments`, `lib/circuits` and `lib/troubleshoot`,
 * scores their records against the student's words, and hands the top ones to
 * the answer builder. No prose is copied into this module, so a correction to
 * an experiment reaches the assistant the same day it reaches the guide.
 *
 * The scorer is deliberately crude and explainable — a title hit is worth four,
 * a keyword hit three, a body hit one — because a student who gets a poor answer
 * should be able to see why: the words they used are not in the text they
 * wanted.
 */

export type Scored<T> = { item: T; score: number; titleHit: boolean };

/**
 * The score a record needs before the assistant will present it as an answer.
 *
 * One body hit (1) is a coincidence; one title hit (4) is the subject. This is
 * the threshold that turns "the knowledge base has nothing" into an honest
 * refusal rather than a page of loosely related material.
 */
export const CONFIDENT_SCORE = 4;

const TITLE_WEIGHT = 4;
const KEYWORD_WEIGHT = 3;
const BODY_WEIGHT = 1;

/**
 * Words that describe *how* a question is asked, not *what* it is about.
 *
 * These may add to a record's score, but they can never be the reason a record
 * qualifies. Without this list "Explain high-pass and low-pass filters" matched
 * the Common Emitter Amplifier — its text contains "low frequency" and
 * "bypass" — and the assistant answered a filter question with an amplifier.
 */
const GENERIC_TERMS = new Set([
  "high",
  "low",
  "pass",
  "band",
  "stop",
  "difference",
  "differences",
  "differ",
  "differentiate",
  "compare",
  "explain",
  "explanation",
  "describe",
  "define",
  "definition",
  "working",
  "work",
  "works",
  "principle",
  "principles",
  "function",
  "functions",
  "use",
  "uses",
  "used",
  "application",
  "applications",
  "type",
  "types",
  "kind",
  "basic",
  "simple",
  "main",
  "give",
  "tell",
  "mean",
  "means",
  "purpose",
  "purposes",
  "reason",
  "reasons",
  "importance",
  "important",
  "significance",
  "role",
  "roles",
  "advantage",
  "advantages",
  "disadvantage",
  "disadvantages",
  "benefit",
  "benefits",
  "example",
  "examples",
  "usage",
  "meaning",
  "overview",
  "summary",
  "detail",
  "details",
]);

/**
 * Does `haystack` contain `term` starting on a word boundary?
 *
 * The boundary is checked on the left only, so "rectifier" still matches
 * "rectifiers" — but "pass" no longer matches "bypass" and "low" no longer
 * matches "slow". Substring matching was the other half of the mis-answer:
 * it let a fragment of an unrelated word stand as evidence of a topic.
 */
function containsWord(haystack: string, term: string): boolean {
  let from = 0;

  for (;;) {
    const at = haystack.indexOf(term, from);
    if (at === -1) return false;

    const before = at === 0 ? "" : haystack[at - 1];
    const after = haystack[at + term.length] ?? "";
    // A plural "s" is the only suffix tolerated, so "rectifier" still matches
    // "rectifiers" while "electron" no longer matches "electronic".
    const leftOk = before === "" || !/[a-z0-9]/.test(before);
    const rightOk = after === "" || after === "s" || !/[a-z0-9]/.test(after);

    if (leftOk && rightOk) return true;
    from = at + 1;
  }
}

function scoreRecord(
  title: string,
  keywords: readonly string[],
  body: string,
  terms: readonly string[],
): { score: number; titleHit: boolean } {
  if (terms.length === 0) return { score: 0, titleHit: false };

  const titleText = normalise(title);
  const keywordText = normalise(keywords.join(" "));
  const bodyText = normalise(body);

  let score = 0;
  // Set only by a term that actually names a subject. A record matched purely
  // on "high", "low" or "pass" is a coincidence of phrasing, not an answer.
  let distinctive = false;

  for (const term of terms) {
    const generic = GENERIC_TERMS.has(term);

    if (containsWord(titleText, term)) {
      score += TITLE_WEIGHT;
      if (!generic) distinctive = true;
    } else if (containsWord(keywordText, term)) {
      score += KEYWORD_WEIGHT;
      if (!generic) distinctive = true;
    } else if (containsWord(bodyText, term)) {
      score += BODY_WEIGHT;
      if (!generic) distinctive = true;
    }
  }

  // The single most specific word the student used — the longest one that is
  // not a generic qualifier. A concept answer is only defensible when the
  // record's own title contains it. Without this, "conventional current and
  // electron flow" matched a Norton's-theorem question because that question
  // happens to say "what current flows", and a diode circuit because its
  // category label reads "Electronic".
  const distinctiveTerms = terms.filter((term) => !GENERIC_TERMS.has(term));

  const specific = distinctiveTerms.reduce<string | undefined>(
    (best, term) => (best === undefined || term.length > best.length ? term : best),
    undefined,
  );

  // How many of the student's subject words the record's title actually names.
  const inTitle = distinctiveTerms.filter((term) => containsWord(titleText, term)).length;
  // Two is the bar, except for a one-word question, which cannot offer two.
  const needed = Math.min(2, distinctiveTerms.length);

  const titleHit =
    specific !== undefined && containsWord(titleText, specific) && inTitle >= needed;

  return { score: distinctive ? score : 0, titleHit };
}



function rank<T>(
  records: readonly T[],
  project: (record: T) => { title: string; keywords: readonly string[]; body: string },
  terms: readonly string[],
): readonly Scored<T>[] {
  if (terms.length === 0) return [];

  const scored: Scored<T>[] = [];

  for (const record of records) {
    const { title, keywords, body } = project(record);
    const { score, titleHit } = scoreRecord(title, keywords, body, terms);
    if (score > 0) scored.push({ item: record, score, titleHit });
  }

  return scored.sort((a, b) => b.score - a.score);
}

// ---------------------------------------------------------------------------
// Per-catalogue projections
// ---------------------------------------------------------------------------

export function retrieveViva(
  terms: readonly string[],
  source: readonly VivaQuestion[] = QUESTIONS,
): readonly Scored<VivaQuestion>[] {
  return rank(
    source,
    (question) => ({
      title: `${question.question} ${question.topic}`,
      keywords: question.keywords,
      body: [
        question.answer,
        question.formula ?? "",
        question.example ?? "",
        question.difficulty,
        subjectLabel(question.subject),
      ].join(" "),
    }),
    terms,
  );
}

export function retrieveExperiments(
  terms: readonly string[],
  source: readonly Experiment[] = EXPERIMENTS,
): readonly Scored<Experiment>[] {
  return rank(
    source,
    (experiment) => ({
      title: `${experiment.title} ${experimentCategoryLabel(experiment.category)}`,
      keywords: experiment.keywords,
      body: [
        experiment.summary,
        experiment.level,
        experiment.objectives.join(" "),
        experiment.theory.map((section) => `${section.heading} ${section.paragraphs.join(" ")}`).join(" "),
        experiment.result.join(" "),
      ].join(" "),
    }),
    terms,
  );
}

export function retrieveCircuits(
  terms: readonly string[],
  source: readonly Circuit[] = CIRCUITS,
): readonly Scored<Circuit>[] {
  return rank(
    source,
    (circuit) => ({
      title: `${circuit.title} ${circuitCategoryLabel(circuit.category)}`,
      keywords: circuit.keywords,
      body: [
        circuit.summary,
        circuit.application,
        circuit.components.map((component) => `${component.name} ${component.role} ${component.here}`).join(" "),
        circuit.working.map((step) => `${step.title} ${step.detail}`).join(" "),
        circuit.applications.join(" "),
      ].join(" "),
    }),
    terms,
  );
}

export function retrieveProblems(
  terms: readonly string[],
  source: readonly TroubleshootingProblem[] = PROBLEMS,
): readonly Scored<TroubleshootingProblem>[] {
  return rank(
    source,
    (problem) => ({
      title: `${problem.title} ${problemCategoryLabel(problem.category)}`,
      keywords: problem.keywords,
      body: [
        problem.symptom,
        problem.causes.map((cause) => `${cause.label} ${cause.why}`).join(" "),
        problem.prevention.join(" "),
      ].join(" "),
    }),
    terms,
  );
}

/**
 * The best record that clears the confidence bar, or nothing.
 *
 * Returning `undefined` rather than the top-scoring record is the whole point:
 * the caller must handle "not in the knowledge base" as a real outcome.
 */
export function bestOf<T>(
  scored: readonly Scored<T>[],
  minimum: number = CONFIDENT_SCORE,
  options: { requireTitle?: boolean } = {},
): T | undefined {
  // A concept question has no marker to lean on, so only a record whose own
  // title names the subject may answer it. Otherwise "conventional current and
  // electron flow" answers with Norton's theorem, because the word "current"
  // appears in its body.
  const pool = options.requireTitle ? scored.filter((entry) => entry.titleHit) : scored;
  const top = pool[0];
  return top && top.score >= minimum ? top.item : undefined;
}

/** The top `limit` records that clear the bar, best first. */
export function takeOf<T>(
  scored: readonly Scored<T>[],
  limit: number,
  minimum: number = CONFIDENT_SCORE,
): readonly T[] {
  return scored
    .filter((entry) => entry.score >= minimum)
    .slice(0, limit)
    .map((entry) => entry.item);
}
