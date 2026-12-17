import { ANALOG_DIGITAL_QUESTIONS } from "./analog-digital";
import { BASIC_ELECTRICAL_QUESTIONS } from "./basic-electrical";
import { ELECTRONIC_DEVICES_QUESTIONS } from "./electronic-devices";
import { MEASUREMENTS_QUESTIONS } from "./measurements";
import type {
  SelfAssessment,
  SessionRecord,
  SessionSummary,
  SubjectTopic,
  QuizAnswer,
  QuizQuestion,
  QuizScore,
  QuizOption,
  VivaDifficulty,
  VivaQuestion,
  VivaSubject,
} from "./types";

/**
 * The viva question bank.
 *
 * The single place the app learns what questions exist. The browser, the
 * practice session and the summary are all derived from `QUESTIONS`, so adding a
 * question is adding one object to a subject module — no route, component or
 * test has to know about it.
 *
 * Everything below the catalogue is a pure function. That is deliberate: search,
 * random selection and session arithmetic are the parts that can be wrong, and
 * they are testable without a browser.
 */

export * from "./types";

/**
 * Subjects and the topics each one is organised into.
 *
 * A question may only use a topic listed here for its own subject. The suite
 * enforces that, so a question cannot drift into a filter that does not exist.
 */
export const SUBJECTS = [
  {
    id: "basic-electrical",
    label: "Basic Electrical Engineering",
    description: "Laws, network theorems and transients every lab assumes.",
    topics: [
      "Ohm's Law",
      "Kirchhoff's Laws",
      "Thevenin's Theorem",
      "Norton's Theorem",
      "Superposition Theorem",
      "Series and Parallel Circuits",
      "RC and RL Circuits",
    ],
  },
  {
    id: "electronic-devices",
    label: "Electronic Devices and Circuits",
    description: "Diodes, rectifiers, transistors and op-amps on the bench.",
    topics: [
      "PN Junction Diode",
      "Zener Diode",
      "Rectifiers",
      "BJT Characteristics",
      "Common Emitter Amplifier",
      "Operational Amplifiers",
    ],
  },
  {
    id: "analog-digital",
    label: "Analog and Digital Electronics",
    description: "Gates, Boolean algebra, flip-flops and number systems.",
    topics: [
      "Logic Gates",
      "Boolean Algebra",
      "Flip-Flops",
      "Counters",
      "Multiplexers",
      "Number Systems",
    ],
  },
  {
    id: "measurements",
    label: "Electrical Measurements",
    description: "Instruments, the CRO, meters and what an error really is.",
    topics: ["Measuring Instruments", "CRO", "Multimeter", "Errors and Accuracy", "Measurement Techniques"],
  },
] as const satisfies readonly SubjectTopic[];

/** Catalogue order: basic electrical, electronic devices, analog-digital, measurements. */
export const QUESTIONS: readonly VivaQuestion[] = [
  ...BASIC_ELECTRICAL_QUESTIONS,
  ...ELECTRONIC_DEVICES_QUESTIONS,
  ...ANALOG_DIGITAL_QUESTIONS,
  ...MEASUREMENTS_QUESTIONS,
];

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;

export function getQuestion(id: string): VivaQuestion | undefined {
  return QUESTIONS.find((question) => question.id === id);
}

export type SubjectFilter = VivaSubject | "all";
export type DifficultyFilter = VivaDifficulty | "all";

export function subjectLabel(id: VivaSubject): string {
  return SUBJECTS.find((subject) => subject.id === id)?.label ?? id;
}

/** Every topic of one subject, or of the whole bank when the filter is "all". */
export function topicsForSubject(subject: SubjectFilter): readonly string[] {
  return SUBJECTS.filter((entry) => subject === "all" || entry.id === subject).flatMap(
    (entry) => [...entry.topics],
  );
}

/** Everything the search looks at. Answer text is included on purpose. */
function haystack(question: VivaQuestion): string {
  return [
    question.question,
    question.answer,
    question.topic,
    subjectLabel(question.subject),
    question.difficulty,
    question.formula ?? "",
    question.example ?? "",
    ...question.keywords,
  ]
    .join(" ")
    .toLowerCase();
}

export type VivaFilters = {
  query?: string;
  subject?: SubjectFilter;
  topic?: string;
  difficulty?: DifficultyFilter;
};

/**
 * Search and filtering.
 *
 * A query is split into words and every word must appear somewhere in the
 * question, its answer, its topic, its formula, its example or its keywords — so
 * "zener temperature" narrows to the temperature-coefficient question instead of
 * everything mentioning either word.
 *
 * Pure and synchronous, so it is covered by the suite without a DOM.
 */
export function filterQuestions(
  filters: VivaFilters = {},
  source: readonly VivaQuestion[] = QUESTIONS,
): readonly VivaQuestion[] {
  const { query = "", subject = "all", topic = "all", difficulty = "all" } = filters;

  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length > 0);

  return source.filter((question) => {
    if (subject !== "all" && question.subject !== subject) return false;
    if (topic !== "all" && question.topic !== topic) return false;
    if (difficulty !== "all" && question.difficulty !== difficulty) return false;
    if (terms.length === 0) return true;

    const text = haystack(question);
    return terms.every((term) => text.includes(term));
  });
}

/** How many questions each subject holds, for the filter chips. */
export function subjectCounts(
  source: readonly VivaQuestion[] = QUESTIONS,
): Record<SubjectFilter, number> {
  const counts: Record<SubjectFilter, number> = {
    all: source.length,
    "basic-electrical": 0,
    "electronic-devices": 0,
    "analog-digital": 0,
    measurements: 0,
  };

  for (const question of source) {
    counts[question.subject] += 1;
  }

  return counts;
}

/** How many questions each difficulty holds, for the practice setup. */
export function difficultyCounts(
  source: readonly VivaQuestion[] = QUESTIONS,
): Record<DifficultyFilter, number> {
  const counts: Record<DifficultyFilter, number> = { all: source.length, Easy: 0, Medium: 0, Hard: 0 };

  for (const question of source) {
    counts[question.difficulty] += 1;
  }

  return counts;
}

/**
 * Pick `count` distinct questions from `pool` in random order.
 *
 * Fisher–Yates over a copy, with the randomness injected so a test can pin it.
 * The count is clamped to the pool, because asking for 20 questions from a pool
 * of 6 must return 6 — silently repeating questions would make a practice
 * session look longer than it is.
 */
export function selectQuestions(
  pool: readonly VivaQuestion[],
  count: number,
  random: () => number = Math.random,
): readonly VivaQuestion[] {
  const wanted = Math.max(0, Math.min(Math.floor(count), pool.length));
  const shuffled = [...pool];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const held = shuffled[index];
    shuffled[index] = shuffled[swap];
    shuffled[swap] = held;
  }

  return shuffled.slice(0, wanted);
}

function stableRandom(seed: string): () => number {
  let value = 2166136261;
  for (const character of seed) value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleOptions(options: readonly QuizOption[], random: () => number): readonly QuizOption[] {
  const shuffled = [...options];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
  }
  return shuffled;
}

/** Build deterministic four-option MCQs from the reviewed Viva answer bank. */
export function buildQuizQuestions(
  questions: readonly VivaQuestion[],
  source: readonly VivaQuestion[] = QUESTIONS,
): readonly QuizQuestion[] {
  return questions.flatMap((question) => {
    const related = source.filter((candidate) => candidate.id !== question.id);
    const candidates = [
      ...related.filter((candidate) => candidate.subject === question.subject && candidate.topic === question.topic),
      ...related.filter((candidate) => candidate.subject === question.subject && candidate.topic !== question.topic),
      ...related.filter((candidate) => candidate.subject !== question.subject),
    ];
    const distractors: VivaQuestion[] = [];
    const seen = new Set([question.answer]);
    for (const candidate of candidates) {
      if (seen.has(candidate.answer)) continue;
      seen.add(candidate.answer);
      distractors.push(candidate);
      if (distractors.length === 3) break;
    }
    if (distractors.length < 3) return [];
    const options = shuffleOptions(
      [
        { id: "correct", text: question.answer },
        ...distractors.map((candidate, index) => ({ id: `distractor-${index + 1}`, text: candidate.answer })),
      ],
      stableRandom(question.id),
    );
    return [{ question, options, correctOptionId: "correct" }];
  });
}

/** Score a submitted quiz deterministically; unanswered questions are wrong. */
export function scoreQuiz(
  questions: readonly QuizQuestion[],
  answers: readonly QuizAnswer[],
  passPercent = 60,
): QuizScore {
  const answerMap = new Map(answers.map((answer) => [answer.questionId, answer.optionId]));
  const correct = questions.filter((entry) => answerMap.get(entry.question.id) === entry.correctOptionId).length;
  const answered = questions.filter((entry) => answerMap.has(entry.question.id)).length;
  const total = questions.length;
  const percent = total === 0 ? 0 : Math.round((correct / total) * 100);
  return {
    total,
    answered,
    correct,
    incorrect: answered - correct,
    unanswered: total - answered,
    percent,
    passed: total > 0 && percent >= passPercent,
  };
}

/**
 * The next index for a "random question" button: always a different question
 * when there is more than one to choose from.
 */
export function nextRandomIndex(
  length: number,
  currentIndex: number,
  random: () => number = Math.random,
): number {
  if (length <= 1) return 0;

  const candidate = Math.floor(random() * (length - 1));
  return candidate >= currentIndex ? candidate + 1 : candidate;
}

/**
 * Session arithmetic.
 *
 * Every number comes from the records the student produced. Nothing is
 * predicted, weighted or estimated — a self-assessment is an honest input, and
 * the summary is only a count of it.
 */
export function summariseSession(records: readonly SessionRecord[]): SessionSummary {
  const tally: Record<SelfAssessment, number> = { correct: 0, partial: 0, practice: 0 };

  for (const record of records) {
    tally[record.assessment] += 1;
  }

  const attempted = records.length;

  return {
    attempted,
    correct: tally.correct,
    partial: tally.partial,
    practice: tally.practice,
    percentCorrect: attempted === 0 ? 0 : Math.round((tally.correct / attempted) * 100),
  };
}

/**
 * Bookmarks, read back from `localStorage`.
 *
 * Parsing is pure and defensive: a hand-edited or truncated value must not throw
 * and must not resurrect an id that no longer exists. Unknown ids are dropped
 * against the live catalogue, so removing a question can never leave a ghost
 * bookmark behind.
 */
export function parseBookmarks(
  raw: string | null,
  known: ReadonlySet<string> = new Set(QUESTIONS.map((question) => question.id)),
): readonly string[] {
  if (!raw) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) return [];

  const seen = new Set<string>();
  for (const entry of parsed) {
    if (typeof entry === "string" && known.has(entry)) seen.add(entry);
  }

  return [...seen];
}

/** The value written back to storage. Sorted, so the string is stable. */
export function serialiseBookmarks(ids: readonly string[]): string {
  return JSON.stringify([...new Set(ids)].sort());
}
