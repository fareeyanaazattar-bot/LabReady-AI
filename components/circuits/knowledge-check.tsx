"use client";

import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";

import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import type { QuizQuestion } from "@/lib/circuits/types";
import { cn } from "@/lib/utils";

/**
 * Knowledge check.
 *
 * Every question is about the circuit on the page, and the explanation is shown
 * once an option is chosen — right or wrong — so the feedback teaches rather
 * than only scoring. Nothing is stored: the answers live in component state and
 * vanish on reload, which is the honest behaviour for a page with no account.
 */
export function KnowledgeCheck({ questions }: { questions: readonly QuizQuestion[] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const answered = Object.keys(answers).length;
  const correct = Object.entries(answers).filter(
    ([index, choice]) => questions[Number(index)]?.correctIndex === choice,
  ).length;

  function choose(questionIndex: number, optionIndex: number) {
    setAnswers((current) => ({ ...current, [questionIndex]: optionIndex }));
  }

  function reset() {
    setAnswers({});
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>Knowledge check</CardTitle>
          <p className="text-xs leading-5 text-ink-soft">
            {questions.length} questions on this circuit. Pick an answer to see why.
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          disabled={answered === 0}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-panel px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent-strong disabled:pointer-events-none disabled:opacity-50"
        >
          <RotateCcw aria-hidden="true" className="size-3.5" />
          Reset
        </button>
      </CardHeader>

      <CardBody className="flex flex-col gap-5">
        <ol className="flex flex-col gap-5">
          {questions.map((question, questionIndex) => {
            const choice = answers[questionIndex];
            const hasAnswer = choice !== undefined;
            const isCorrect = choice === question.correctIndex;

            return (
              <li key={question.question} className="flex flex-col gap-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 shrink-0 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-soft">
                    Q{questionIndex + 1}
                  </span>
                  <p className="text-sm font-medium leading-6 text-ink">
                    {question.question}
                  </p>
                </div>

                <div role="group" aria-label={`Answer options for question ${questionIndex + 1}`} className="flex flex-col gap-1.5 pl-[2.4rem]">
                  {question.options.map((option, optionIndex) => {
                    const chosen = choice === optionIndex;
                    const revealCorrect = hasAnswer && optionIndex === question.correctIndex;

                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => choose(questionIndex, optionIndex)}
                        className={cn(
                          "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-[13px] leading-5 transition-[background-color,border-color,color] duration-200",
                          revealCorrect
                            ? "border-success/45 bg-success-soft text-ink"
                            : chosen
                              ? "border-danger/45 bg-danger-soft text-ink"
                              : "border-line bg-panel text-ink-soft hover:border-accent/40 hover:bg-surface-2 hover:text-ink",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-5 shrink-0 place-items-center rounded-full border font-mono text-[10px]",
                            revealCorrect
                              ? "border-success/50 bg-success/15 text-success-ink"
                              : chosen
                                ? "border-danger/50 bg-danger/15 text-danger-ink"
                                : "border-line-strong text-ink-muted",
                          )}
                        >
                          {revealCorrect ? (
                            <Check aria-hidden="true" className="size-3" />
                          ) : chosen ? (
                            <X aria-hidden="true" className="size-3" />
                          ) : (
                            String.fromCharCode(65 + optionIndex)
                          )}
                        </span>
                        <span className="min-w-0 flex-1">{option}</span>
                      </button>
                    );
                  })}
                </div>

                {hasAnswer && (
                  <div
                    aria-live="polite"
                    className={cn(
                      "ml-[2.4rem] rounded-lg border px-3 py-2 text-xs leading-5",
                      isCorrect
                        ? "border-success/35 bg-success-soft text-ink-soft"
                        : "border-warn/40 bg-warn-soft text-ink-soft",
                    )}
                  >
                    <span className="font-medium text-ink">
                      {isCorrect ? "Correct. " : "Not quite. "}
                    </span>
                    {question.explanation}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <p aria-live="polite" className="border-t border-line pt-3 text-xs leading-5 text-ink-muted">
          {answered === 0
            ? "No answers yet. Nothing is scored or saved."
            : `${correct} of ${answered} answered correctly so far. Answers are not saved when you leave the page.`}
        </p>
      </CardBody>
    </Card>
  );
}
