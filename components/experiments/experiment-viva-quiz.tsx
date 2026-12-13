"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  RotateCcw,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import {
  filterExperimentQuizQuestions,
  isExperimentQuizAnswerCorrect,
  selectExperimentQuizQuestions,
  type ExperimentQuizAnswer,
  type ExperimentQuizAttempt,
  type ExperimentQuizDifficulty,
  type ExperimentQuizQuestion,
} from "@/lib/experiments";
import {
  saveExperimentQuizAttempt,
  useExperimentQuizHistory,
} from "@/lib/experiments/quiz-history";
import { cn } from "@/lib/utils";

const DIFFICULTIES: readonly (ExperimentQuizDifficulty | "All levels")[] = [
  "All levels",
  "Beginner",
  "Intermediate",
  "Advanced",
];

type Stage = "setup" | "question" | "results";

function attemptId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function performanceLabel(percentage: number): string {
  if (percentage >= 80) return "Strong understanding";
  if (percentage >= 50) return "Developing understanding";
  return "Review recommended";
}

export function ExperimentVivaQuiz({
  experimentSlug,
  experimentTitle,
  experimentSummary,
  questions,
}: {
  experimentSlug: string;
  experimentTitle: string;
  experimentSummary: string;
  questions: readonly ExperimentQuizQuestion[];
}) {
  const [stage, setStage] = useState<Stage>("setup");
  const [difficulty, setDifficulty] = useState<ExperimentQuizDifficulty | "All levels">(
    "All levels",
  );
  const [questionCount, setQuestionCount] = useState(1);
  const [session, setSession] = useState<readonly ExperimentQuizQuestion[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [answers, setAnswers] = useState<readonly ExperimentQuizAnswer[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [completedAttempt, setCompletedAttempt] = useState<ExperimentQuizAttempt | null>(null);
  const [reviewIncorrectOnly, setReviewIncorrectOnly] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  const history = useExperimentQuizHistory();
  const pool = useMemo(
    () => filterExperimentQuizQuestions(questions, difficulty),
    [questions, difficulty],
  );
  const experimentAttempts = history.attempts.filter(
    (attempt) => attempt.experimentSlug === experimentSlug,
  );
  const currentQuestion = session[questionIndex];

  function startQuiz() {
    const selected = selectExperimentQuizQuestions(
      pool,
      Math.min(questionCount, pool.length),
    );
    setSession(selected);
    setQuestionIndex(0);
    setSelectedOptionId("");
    setSubmitted(false);
    setAnswers([]);
    setStartedAt(Date.now());
    setCompletedAttempt(null);
    setSaveMessage(null);
    setSaveFailed(false);
    setStage("question");
  }

  function answerFor(
    question: ExperimentQuizQuestion,
    optionId: string,
  ): ExperimentQuizAnswer | null {
    const selected = question.options.find((option) => option.id === optionId);
    const correct = question.options.find(
      (option) => option.id === question.correctOptionId,
    );
    if (!selected || !correct) return null;

    return {
      questionId: question.id,
      question: question.question,
      topic: question.topic,
      selectedOptionId: selected.id,
      selectedOptionText: selected.text,
      correctOptionId: correct.id,
      correctOptionText: correct.text,
      isCorrect: isExperimentQuizAnswerCorrect(question, selected.id),
      explanation: question.explanation,
    };
  }

  async function completeQuiz(finalAnswers: readonly ExperimentQuizAnswer[]) {
    const correctCount = finalAnswers.filter((answer) => answer.isCorrect).length;
    const elapsed = startedAt === null
      ? 0
      : Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    const attempt: ExperimentQuizAttempt = {
      id: attemptId(),
      experimentSlug,
      experimentTitle,
      completedAt: new Date().toISOString(),
      difficulty,
      questionCount: finalAnswers.length,
      score: correctCount,
      percentage: finalAnswers.length === 0
        ? 0
        : Math.round((correctCount / finalAnswers.length) * 100),
      durationSeconds: elapsed,
      answers: finalAnswers,
    };
    setCompletedAttempt(attempt);
    setAnswers(finalAnswers);
    setStage("results");
    setSaving(true);

    const result = await saveExperimentQuizAttempt(attempt);
    setSaveMessage(result.message);
    setSaveFailed(!result.stored);
    setSaving(false);
  }

  async function continueAfterFeedback() {
    if (!currentQuestion || !submitted) return;
    const answer = answerFor(currentQuestion, selectedOptionId);
    if (!answer) return;

    const nextAnswers = [...answers, answer];
    if (questionIndex + 1 >= session.length) {
      await completeQuiz(nextAnswers);
      return;
    }

    setAnswers(nextAnswers);
    setQuestionIndex((index) => index + 1);
    setSelectedOptionId("");
    setSubmitted(false);
  }

  function returnToGuide() {
    setStage("setup");
    document.getElementById("viva")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="flex flex-col gap-4">
      {stage === "setup" && (
        <Card>
          <CardHeader>
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle>Practice this experiment</CardTitle>
              <p className="text-xs leading-5 text-ink-soft">
                Questions come from the selected experiment&apos;s reviewed quiz bank.
              </p>
            </div>
            <Badge tone="teal">{questions.length} questions</Badge>
          </CardHeader>
          <CardBody className="flex flex-col gap-5">
            <div className="rounded-xl border border-line bg-surface-2 px-4 py-3">
              <p className="text-sm font-semibold text-ink">{experimentTitle}</p>
              <p className="mt-1 text-xs leading-5 text-ink-soft">{experimentSummary}</p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="lr-label">Difficulty</span>
              <div role="group" aria-label="Quiz difficulty" className="flex flex-wrap gap-2">
                {DIFFICULTIES.map((entry) => {
                  const count = filterExperimentQuizQuestions(questions, entry).length;
                  return (
                    <button
                      key={entry}
                      type="button"
                      aria-pressed={difficulty === entry}
                      onClick={() => {
                        setDifficulty(entry);
                        setQuestionCount((current) => Math.min(current, Math.max(1, count)));
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                        difficulty === entry
                          ? "border-accent-solid bg-accent-solid text-white"
                          : "border-line bg-panel text-ink-soft hover:border-accent/40 hover:text-ink",
                      )}
                    >
                      {entry}
                      <span className={cn("ml-1.5 font-mono text-[10px]", difficulty === entry ? "text-white/75" : "text-ink-muted")}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)] sm:items-end">
              <label className="flex flex-col gap-1.5">
                <span className="lr-label">Questions in this attempt</span>
                <select
                  aria-label="Number of quiz questions"
                  value={Math.min(questionCount, pool.length)}
                  disabled={pool.length === 0}
                  onChange={(event) => setQuestionCount(Number(event.target.value))}
                  className="h-10 rounded-xl border border-field-line bg-panel px-3 text-sm text-ink"
                >
                  {Array.from({ length: pool.length }, (_, index) => index + 1).map((count) => (
                    <option key={count} value={count}>{count} question{count === 1 ? "" : "s"}</option>
                  ))}
                </select>
              </label>
              <p aria-live="polite" className="text-xs leading-5 text-ink-muted">
                {pool.length === 0
                  ? "No questions are available at this difficulty."
                  : `${pool.length} available · this attempt will use ${Math.min(questionCount, pool.length)} without repeats.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-[11px] leading-5 text-ink-muted">
                Answers are checked against the curated answer key; explanations are shown after each response.
              </p>
              <Button type="button" onClick={startQuiz} disabled={pool.length === 0}>
                <CircleHelp aria-hidden="true" className="size-4" />
                Start quiz
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {stage === "question" && currentQuestion && (
        <>
          <Card>
            <CardBody className="flex flex-col gap-3 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted">
                  Question {questionIndex + 1} of {session.length}
                </span>
                <Badge tone="teal">{currentQuestion.difficulty}</Badge>
              </div>
              <div
                role="progressbar"
                aria-label="Quiz progress"
                aria-valuemin={0}
                aria-valuemax={session.length}
                aria-valuenow={questionIndex + (submitted ? 1 : 0)}
                className="h-1.5 overflow-hidden rounded-full bg-surface-2"
              >
                <div
                  className="h-full rounded-full bg-accent-solid transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${((questionIndex + (submitted ? 1 : 0)) / session.length) * 100}%` }}
                />
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <Badge tone="neutral">{currentQuestion.topic}</Badge>
              </div>
              <h3 className="text-base font-semibold leading-7 text-ink">
                {currentQuestion.question}
              </h3>
              <fieldset disabled={submitted} className="flex flex-col gap-2">
                <legend className="sr-only">Choose one answer</legend>
                {currentQuestion.options.map((option) => {
                  const optionId = `experiment-quiz-${currentQuestion.id}-${option.id}`;
                  const isSelected = selectedOptionId === option.id;
                  const isCorrectOption = currentQuestion.correctOptionId === option.id;
                  return (
                    <label
                      key={option.id}
                      htmlFor={optionId}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 text-sm leading-6 transition-colors",
                        submitted && isCorrectOption
                          ? "border-success/45 bg-success-soft text-ink"
                          : submitted && isSelected
                            ? "border-danger/40 bg-danger-soft text-ink"
                            : isSelected
                              ? "border-accent/45 bg-accent-soft text-ink"
                              : "border-line bg-panel text-ink-soft hover:border-accent/35 hover:bg-surface-2",
                      )}
                    >
                      <input
                        id={optionId}
                        type="radio"
                        name={`question-${currentQuestion.id}`}
                        value={option.id}
                        checked={isSelected}
                        onChange={() => setSelectedOptionId(option.id)}
                        className="mt-1 accent-[var(--lr-blue)]"
                      />
                      <span className="min-w-0 flex-1">{option.text}</span>
                      {submitted && isCorrectOption && <Check aria-label="Correct answer" className="mt-1 size-4 shrink-0 text-success-ink" />}
                      {submitted && isSelected && !isCorrectOption && <X aria-label="Your selected answer" className="mt-1 size-4 shrink-0 text-danger-ink" />}
                    </label>
                  );
                })}
              </fieldset>

              {submitted && (
                <div
                  role="status"
                  className={cn(
                    "rounded-xl border px-4 py-3",
                    isExperimentQuizAnswerCorrect(currentQuestion, selectedOptionId)
                      ? "border-success/35 bg-success-soft"
                      : "border-warn/40 bg-warn-soft",
                  )}
                >
                  <p className="text-sm font-semibold text-ink">
                    {isExperimentQuizAnswerCorrect(currentQuestion, selectedOptionId)
                      ? "Correct"
                      : "Not quite — review the correct answer"}
                  </p>
                  <p className="mt-1 text-xs leading-6 text-ink-soft">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
                {!submitted ? (
                  <Button
                    type="button"
                    onClick={() => setSubmitted(true)}
                    disabled={!selectedOptionId}
                  >
                    Check answer
                  </Button>
                ) : (
                  <Button type="button" onClick={() => void continueAfterFeedback()}>
                    {questionIndex + 1 === session.length ? "See results" : "Next question"}
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Button>
                )}
              </div>
            </CardBody>
          </Card>
        </>
      )}

      {stage === "results" && completedAttempt && (
        <Card>
          <CardHeader>
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle>Quiz results</CardTitle>
              <p className="text-xs leading-5 text-ink-soft">{experimentTitle}</p>
            </div>
            <Badge tone="teal">{performanceLabel(completedAttempt.percentage)}</Badge>
          </CardHeader>
          <CardBody className="flex flex-col gap-5">
            <div className="grid gap-2 sm:grid-cols-4">
              {[
                { label: "Score", value: `${completedAttempt.score} / ${completedAttempt.questionCount}` },
                { label: "Percentage", value: `${completedAttempt.percentage}%` },
                { label: "Correct", value: String(completedAttempt.score) },
                { label: "Incorrect", value: String(completedAttempt.questionCount - completedAttempt.score) },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-line bg-surface-2 px-3.5 py-3">
                  <p className="font-mono text-xl font-semibold text-ink">{stat.value}</p>
                  <p className="mt-1 text-[11px] text-ink-muted">{stat.label}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 aria-hidden="true" className="size-3.5" />
                {completedAttempt.durationSeconds}s
              </span>
              <span>{completedAttempt.difficulty}</span>
              <span>{new Date(completedAttempt.completedAt).toLocaleString()}</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <TopicSummary
                title="Topics answered correctly"
                topics={[...new Set(answers.filter((answer) => answer.isCorrect).map((answer) => answer.topic))]}
                empty="No topics were fully correct in this attempt."
                tone="success"
              />
              <TopicSummary
                title="Topics to review"
                topics={[...new Set(answers.filter((answer) => !answer.isCorrect).map((answer) => answer.topic))]}
                empty="No incorrect answers — keep practising to reinforce these concepts."
                tone="warn"
              />
            </div>

            <section aria-labelledby="quiz-review-heading" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
                <h3 id="quiz-review-heading" className="text-sm font-semibold text-ink">Question review</h3>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  aria-pressed={reviewIncorrectOnly}
                  onClick={() => setReviewIncorrectOnly((value) => !value)}
                >
                  {reviewIncorrectOnly ? "Show all questions" : "Review incorrect answers"}
                </Button>
              </div>
              <ol className="flex flex-col gap-2">
                {answers
                  .filter((answer) => !reviewIncorrectOnly || !answer.isCorrect)
                  .map((answer, index) => (
                    <li
                      key={answer.questionId}
                      className="rounded-xl border border-line bg-panel px-3.5 py-3"
                    >
                      <div className="flex items-start gap-2">
                        {answer.isCorrect
                          ? <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success-ink" />
                          : <X aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger-ink" />}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium leading-5 text-ink">
                            {index + 1}. {answer.question}
                          </p>
                          <p className="mt-1 text-[11px] leading-5 text-ink-soft">
                            Your answer: {answer.selectedOptionText}
                          </p>
                          {!answer.isCorrect && (
                            <p className="text-[11px] leading-5 text-success-ink">
                              Correct answer: {answer.correctOptionText}
                            </p>
                          )}
                          <p className="mt-1 text-[11px] leading-5 text-ink-muted">{answer.explanation}</p>
                        </div>
                      </div>
                    </li>
                  ))}
              </ol>
              {reviewIncorrectOnly && !answers.some((answer) => !answer.isCorrect) && (
                <p className="text-xs text-ink-soft">There are no incorrect answers to review.</p>
              )}
            </section>

            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <Button type="button" onClick={startQuiz} disabled={saving}>
                <RotateCcw aria-hidden="true" className="size-4" />
                Retry quiz
              </Button>
              <Button type="button" variant="secondary" onClick={returnToGuide}>
                Return to Experiment Guide
              </Button>
            </div>
            <p
              role={saveFailed ? "alert" : "status"}
              className={cn("text-xs leading-5", saveFailed ? "text-warn-ink" : "text-ink-muted")}
            >
              {saving
                ? "Saving this completed attempt to local quiz history…"
                : saveMessage}
            </p>
          </CardBody>
        </Card>
      )}

      {stage === "setup" && (
        <Card>
          <CardHeader>
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle>Quiz history</CardTitle>
              <p className="text-xs leading-5 text-ink-soft">
                Completed attempts saved in this browser for this experiment.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              aria-expanded={historyOpen}
              onClick={() => setHistoryOpen((open) => !open)}
            >
              {historyOpen ? "Hide history" : `View history · ${experimentAttempts.length}`}
            </Button>
          </CardHeader>
          {historyOpen && (
            <CardBody>
              {history.error && (
                <p role="alert" className="text-xs leading-5 text-warn-ink">{history.error}</p>
              )}
              {!history.ready ? (
                <p className="text-xs text-ink-muted">Loading saved attempts…</p>
              ) : experimentAttempts.length === 0 ? (
                <p className="text-xs leading-5 text-ink-muted">No saved attempts for this experiment yet.</p>
              ) : (
                <ol className="flex flex-col gap-2">
                  {experimentAttempts.map((attempt) => (
                    <li key={attempt.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface-2 px-3.5 py-2.5">
                      <Award aria-hidden="true" className="size-4 shrink-0 text-teal-strong" />
                      <span className="min-w-32 flex-1 text-xs font-medium text-ink">
                        {attempt.score}/{attempt.questionCount} · {attempt.percentage}%
                      </span>
                      <span className="text-[11px] text-ink-soft">{attempt.difficulty}</span>
                      <time className="text-[11px] text-ink-muted" dateTime={attempt.completedAt}>
                        {new Date(attempt.completedAt).toLocaleString()}
                      </time>
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-3 border-t border-line pt-3 text-[11px] leading-5 text-ink-muted">
                History is stored in this browser&apos;s IndexedDB, not synced to an account or backend. Clearing site data removes it.
              </p>
            </CardBody>
          )}
        </Card>
      )}
    </div>
  );
}

function TopicSummary({
  title,
  topics,
  empty,
  tone,
}: {
  title: string;
  topics: readonly string[];
  empty: string;
  tone: "success" | "warn";
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 px-3.5 py-3">
      <h3 className="text-xs font-semibold text-ink">{title}</h3>
      {topics.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {topics.map((topic) => (
            <li key={topic}>
              <Badge tone={tone}>{topic}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-[11px] leading-5 text-ink-muted">{empty}</p>
      )}
    </div>
  );
}
