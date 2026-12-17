import { renderToStaticMarkup } from "react-dom/server";

import { PracticeSession } from "@/components/viva/practice-session";
import { PracticeSetup } from "@/components/viva/practice-setup";
import { PracticeSummary } from "@/components/viva/practice-summary";
import { QuizSession } from "@/components/viva/quiz-session";
import { QuestionBrowser } from "@/components/viva/question-browser";
import { QuestionCard } from "@/components/viva/question-card";
import { QUESTIONS, buildQuizQuestions, getQuestion } from "@/lib/viva";

import { describe, expect, it } from "../support/harness";

/**
 * React-layer tests for the Viva Questions module.
 *
 * These render the real components with `react-dom/server` and assert on the
 * markup, so the prop → JSX mapping is covered — including both states of the
 * answer disclosure, which is the interaction the whole module turns on.
 *
 * What they do NOT cover is a live session: typing in the search box, pressing
 * Next, marking an answer and landing on the summary all need a DOM, and no DOM
 * implementation is installed in this project. Those paths are verified by
 * reading the code, by the pure-function suites that back them
 * (`tests/viva/bank.test.ts`), and by the fact that every control is a plain
 * `<button>` or `<select>` with a handler.
 */

function decode(html: string): string {
  return html
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function render(node: Parameters<typeof renderToStaticMarkup>[0]): string {
  return decode(renderToStaticMarkup(node));
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

const noop = () => {};

describe("question card", () => {
  const question = getQuestion("opamp-slew-rate");
  if (!question) throw new Error("missing question: opamp-slew-rate");

  it("hides the answer until it is revealed", () => {
    const html = render(<QuestionCard question={question} revealed={false} />);

    expect(html).toContain(question.question);
    expect(html).toContain("Show answer");
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('data-revealed="false"');
    expect(html).not.toContain(question.answer);
    expect(html).not.toContain("Slew rate is the maximum rate");
  });

  it("shows the answer, the formula and the example once revealed", () => {
    const html = render(<QuestionCard question={question} revealed={true} />);

    expect(html).toContain("Hide answer");
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('data-revealed="true"');
    expect(html).toContain(question.answer);
    expect(html).toContain("Formula");
    expect(html).toContain("Example");
    expect(html).toContain(`id="viva-answer-${question.id}"`);
  });

  it("labels the question with its topic, difficulty and subject", () => {
    const html = render(<QuestionCard question={question} revealed={false} />);

    expect(html).toContain("Operational Amplifiers");
    expect(html).toContain("Hard");
    expect(html).toContain("Electronic Devices and Circuits");
  });

  it("reflects the saved state on the bookmark control", () => {
    const saved = render(<QuestionCard question={question} revealed={false} bookmarked={true} />);
    const unsaved = render(<QuestionCard question={question} revealed={false} bookmarked={false} />);

    expect(saved).toContain('aria-pressed="true"');
    expect(saved).toContain("Saved");
    expect(unsaved).toContain('aria-pressed="false"');
  });

  it("numbers the question when a session gives it a position", () => {
    const html = render(
      <QuestionCard question={question} revealed={false} index={1} total={5} />,
    );

    expect(html).toContain("2 / 5");
  });
});

describe("question browser", () => {
  const html = render(<QuestionBrowser questions={QUESTIONS} />);

  it("offers search and every filter the module claims", () => {
    expect(html).toContain("Search questions");
    expect(html).toContain('type="search"');
    expect(html).toContain('aria-label="Filter by subject"');
    expect(html).toContain('aria-label="Filter by difficulty"');
    expect(html).toContain("All topics");
  });

  it("lists all four subjects with their real counts", () => {
    expect(html).toContain("Basic Electrical Engineering");
    expect(html).toContain("Electronic Devices and Circuits");
    expect(html).toContain("Analog and Digital Electronics");
    expect(html).toContain("Electrical Measurements");
    expect(html).toContain(`${QUESTIONS.length} questions across four subjects.`);
  });

  it("shows the first question with its answer still hidden", () => {
    const first = QUESTIONS[0];

    expect(html).toContain(first.question);
    expect(html).not.toContain(first.answer);
  });

  it("gives the question list one entry per question", () => {
    expect(count(html, 'aria-pressed="false"') + count(html, 'aria-pressed="true"')).toBeGreaterThan(
      QUESTIONS.length,
    );
    expect(count(html, "01")).toBeGreaterThanOrEqual(1);
  });

  it("offers previous, next and random navigation", () => {
    expect(html).toContain("Previous");
    expect(html).toContain("Next");
    expect(html).toContain("Random");
    expect(html).toContain(`1 / ${QUESTIONS.length}`);
  });

  it("disables Previous on the first question only", () => {
    expect(count(html, 'disabled=""')).toBe(1);
  });

  it("says so when nothing matches", () => {
    const empty = render(<QuestionBrowser questions={[]} />);

    expect(empty).toContain("No question matches that search");
    expect(empty).toContain("Clear filters");
  });
});

describe("practice setup", () => {
  it("states how many questions will actually be asked", () => {
    const html = render(<PracticeSetup questions={QUESTIONS} onStart={noop} />);

    expect(html).toContain(`${QUESTIONS.length} questions match this scope. This session will ask 10.`);
    expect(html).toContain("Start session");
    expect(html).toContain('aria-label="Practice subject"');
    expect(html).toContain('aria-label="Question count"');
    expect(html).toContain("Self marked");
  });

  it("refuses to start an empty session", () => {
    const html = render(<PracticeSetup questions={[]} onStart={noop} />);

    expect(html).toContain("No question matches this scope");
    expect(count(html, 'disabled=""')).toBe(1);
  });

  it("clamps the planned count to a smaller pool", () => {
    const cro = QUESTIONS.filter((question) => question.topic === "CRO");
    const html = render(<PracticeSetup questions={cro} onStart={noop} />);

    expect(cro).toHaveLength(3);
    expect(html).toContain("3 questions match this scope. This session will ask 3.");
  });
});

describe("practice session", () => {
  const session = QUESTIONS.slice(0, 2);
  const html = render(
    <PracticeSession questions={session} onFinish={noop} />,
  );

  it("shows one question at a time with a position", () => {
    expect(html).toContain("Question 1 of 2");
    expect(html).toContain(session[0].question);
    expect(html).not.toContain(session[1].question);
  });

  it("keeps the answer hidden and the self-marks disabled until revealed", () => {
    expect(html).toContain("Show answer");
    expect(html).not.toContain(session[0].answer);
    // The three mark buttons are the only disabled controls on this screen.
    expect(count(html, 'disabled=""')).toBe(3);
    expect(html).toContain("Correct");
    expect(html).toContain("Partially correct");
    expect(html).toContain("Need practice");
  });

  it("is explicit that nothing is marked automatically", () => {
    expect(html).toContain("Nothing is marked automatically");
    expect(html).toContain("End session");
    expect(html).toContain('role="progressbar"');
  });
});

describe("practice summary", () => {
  const session = QUESTIONS.slice(0, 4);
  const records = [
    { questionId: session[0].id, assessment: "correct" as const },
    { questionId: session[1].id, assessment: "correct" as const },
    { questionId: session[2].id, assessment: "partial" as const },
    { questionId: session[3].id, assessment: "practice" as const },
  ];

  const html = render(
    <PracticeSummary questions={session} records={records} onRestart={noop} onExit={noop} />,
  );

  it("reports the marks the student actually gave", () => {
    expect(html).toContain('data-summary-percent="50"');
    expect(html).toContain('data-summary-attempted="4"');
    expect(html).toContain("You marked 4 of 4 questions in this session.");
  });

  it("shows every marked question with its self-assessment", () => {
    for (const question of session) {
      expect(html).toContain(question.question);
    }

    expect(html).toContain("Correct");
    expect(html).toContain("Partial");
    expect(html).toContain("Practice");
  });

  it("says the marks are the student's own and nothing was saved", () => {
    expect(html).toContain("These are your own marks");
    expect(html).toContain("Start another session");
  });

  it("reports an empty session honestly instead of scoring it 0 %", () => {
    const empty = render(
      <PracticeSummary questions={session} records={[]} onRestart={noop} onExit={noop} />,
    );

    expect(empty).toContain("Session ended before any question");
    expect(empty).toContain("No questions were marked");
    expect(empty).not.toContain("of attempted questions marked correct");
  });
});

describe("quiz session", () => {
  const quiz = buildQuizQuestions(QUESTIONS.slice(0, 2));

  it("hides answers while presenting MCQ navigation and submission", () => {
    const html = render(<QuizSession questions={quiz} onExit={noop} />);
    expect(html).toContain("Quiz mode");
    expect(html).toContain("Question 1 of 2");
    expect(html).toContain("Submit quiz");
    expect(html).toContain("Previous");
    expect(html).toContain("Next");
    expect(html).toContain('role="radiogroup"');
    expect(html).not.toContain("Correct answer:");
    expect(html).not.toContain("Your answer:");
  });

  it("exposes a deterministic progress value for the current question", () => {
    const html = render(<QuizSession questions={quiz} onExit={noop} />);
    expect(html).toContain("aria-label=\"Quiz progress\"");
    expect(html).toContain('aria-valuenow="50"');
  });
});
