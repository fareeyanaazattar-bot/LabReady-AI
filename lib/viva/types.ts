/**
 * Viva Questions content model.
 *
 * Same rule as the Experiment Guide and the Circuit Explainer: content is plain
 * data, never JSX. Adding a question means adding an object to one of the four
 * subject modules — no route, component or test has to change.
 *
 * Two constraints are baked into the shapes rather than left to prose:
 *
 * 1. A question names a `topic` that its subject declares. A question cannot
 *    drift into a topic the filter does not offer, and the test suite enforces
 *    the link.
 * 2. `answer` is written content, reviewed by a person. Nothing in this module
 *    is generated at runtime and no model is called — the UI says so plainly
 *    rather than implying otherwise.
 */

export type VivaSubject =
  | "basic-electrical"
  | "electronic-devices"
  | "analog-digital"
  | "measurements";

export type VivaDifficulty = "Easy" | "Medium" | "Hard";

/** How a student marks their own attempt. There is no automatic marking. */
export type SelfAssessment = "correct" | "partial" | "practice";

export type VivaQuestion = {
  /** Stable and unique; also the bookmark key, so it must never be reused. */
  id: string;
  subject: VivaSubject;
  /** Must be one of the topic labels the subject declares in `lib/viva/index.ts`. */
  topic: string;
  difficulty: VivaDifficulty;
  question: string;
  /** The answer a student could say out loud in a viva, in full sentences. */
  answer: string;
  /** Only where the answer genuinely rests on one. Plain text, SI symbols. */
  formula?: string;
  /** A worked instance or bench observation. Never presented as a measurement. */
  example?: string;
  /** Extra terms a student would actually type into the search box. */
  keywords: readonly string[];
};

/** One answered question in a practice session. */
export type SessionRecord = {
  questionId: string;
  assessment: SelfAssessment;
};

/**
 * What a session actually produced. Every number is derived from the records
 * the student created — nothing here is predicted, estimated or invented.
 */
export type SessionSummary = {
  attempted: number;
  correct: number;
  partial: number;
  practice: number;
  /** Whole-number percentage of attempted questions marked fully correct. */
  percentCorrect: number;
};

/** A subject and the topic groups it is organised into, for the filter menus. */
export type SubjectTopic = {
  id: VivaSubject;
  label: string;
  description: string;
  topics: readonly string[];
};

export type QuizOption = { id: string; text: string };

export type QuizQuestion = {
  question: VivaQuestion;
  options: readonly QuizOption[];
  correctOptionId: string;
};

export type QuizAnswer = { questionId: string; optionId: string };

export type QuizScore = {
  total: number;
  answered: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  percent: number;
  passed: boolean;
};
