/**
 * Troubleshooting Assistant content model.
 *
 * Same rule as the Experiment Guide, the Circuit Explainer and Viva Questions:
 * content is plain data, never JSX. Adding a fault means adding one object to a
 * category module — no route, component or test has to change.
 *
 * Three constraints are baked into the shapes rather than left to prose:
 *
 * 1. A conclusion may only name a cause as *confirmed* when the student's own
 *    answers establish it. `confirmedCauseId` points at one of the problem's
 *    `causes`, and the suite checks that every id it names exists. Nothing here
 *    is inferred from the problem description alone.
 * 2. Every check carries a `rationale` — why it is worth doing and what it
 *    separates. A check with no discriminating power does not belong in a flow.
 * 3. Safety is a field, not a footnote. A step that involves touching a
 *    connection carries its own `safety` line, and the flows that involve
 *    stored energy or mains carry a problem-level warning.
 *
 * Nothing in this module is generated at runtime and no model is called: the
 * guidance is written rules, and the UI says so plainly.
 */

export type TroubleshootCategory =
  | "basic-electrical"
  | "electronic-devices"
  | "op-amps"
  | "rc-rl"
  | "instruments";

/**
 * How strongly the knowledge base ranks a cause before any checks are made.
 * This is an ordering of plausibility taken from the physics and from the
 * mistakes students actually make — it is not a probability, and it is never
 * presented as a diagnosis on its own.
 */
export type CauseLikelihood = "likely" | "possible";

export type FaultCause = {
  /** Stable within its problem; conclusions refer to it by this id. */
  id: string;
  label: string;
  likelihood: CauseLikelihood;
  /** Why it is ranked where it is — the mechanism, in one or two sentences. */
  why: string;
};

/** One answer a student can give to a check. */
export type CheckOption = {
  id: string;
  label: string;
  /**
   * What that answer means for the diagnosis — the expected observation and
   * its interpretation. Shown after the answer is chosen, so the student learns
   * why the branch went where it did.
   */
  means: string;
  /** Where this answer leads: a step id or a conclusion id. */
  next: string;
};

export type DiagnosticStep = {
  id: string;
  /** What the student is asked to do or observe, as one imperative sentence. */
  question: string;
  /** Why this check is recommended, and what it rules in or out. */
  rationale: string;
  options: readonly CheckOption[];
  /** A step-specific safety line, when the check involves touching anything. */
  safety?: string;
};

/**
 * Where a path through the flow ends.
 *
 * `confirmedCauseId` is the whole point of the guided flow: it is set only when
 * the answers actually establish a cause. When the answers narrow the fault but
 * do not identify it, it stays unset and the UI says so instead of guessing.
 */
export type DiagnosticConclusion = {
  id: string;
  /** One sentence stating what the answers establish, in the student's terms. */
  headline: string;
  /** A cause from this problem's list that the answers confirm, if any. */
  confirmedCauseId?: string;
  /** Causes this path has positively excluded. */
  ruledOut?: readonly string[];
  /** What to do next, in order. The first action is always the safe one. */
  actions: readonly string[];
  /** Equations that apply here, with the units spelled out. */
  formulas?: readonly { expression: string; note: string }[];
};

export type TroubleshootingProblem = {
  id: string;
  category: TroubleshootCategory;
  title: string;
  /** The symptom in the student's own words, for the picker card. */
  symptom: string;
  /** Extra search terms a student would actually type. */
  keywords: readonly string[];
  /** The circuit in `lib/circuits` this fault belongs to, when there is one. */
  relatedCircuit?: string;
  /** The experiment in `lib/experiments` this fault belongs to, when there is one. */
  relatedExperiment?: string;
  /** Every cause the knowledge base knows about, ranked, before any checks. */
  causes: readonly FaultCause[];
  /** The first check. Every path starts here. */
  start: string;
  steps: readonly DiagnosticStep[];
  conclusions: readonly DiagnosticConclusion[];
  /** How to stop the fault happening again. */
  prevention: readonly string[];
  /** Problem-level hazards: stored energy, mains, heat, polarity. */
  safety: readonly string[];
  /** What a subject reviewer should confirm before this is called syllabus-ready. */
  contentNotes?: readonly string[];
};

/** What the picker and the search index need; no heavy sections. */
export type ProblemSummary = Pick<
  TroubleshootingProblem,
  "id" | "category" | "title" | "symptom" | "keywords" | "relatedCircuit" | "relatedExperiment"
>;

/** One answer the student gave, kept so Back can undo exactly one decision. */
export type DiagnosisAnswer = {
  stepId: string;
  optionId: string;
};

/** Where a walk through the flow stopped. */
export type DiagnosisTrace =
  | {
      ok: true;
      /** The steps the student has actually been asked, in order. */
      steps: readonly DiagnosticStep[];
      /** The conclusion reached, once one has been. */
      conclusion?: DiagnosticConclusion;
    }
  | { ok: false; error: string };

/** The problem-description form, as the student typed it. */
export type ProblemFormInput = {
  category: TroubleshootCategory | "all";
  problemId: string;
  description: string;
  observed: string;
  expected: string;
};
