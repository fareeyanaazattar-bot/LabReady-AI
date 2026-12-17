"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw, Send, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { scoreQuiz, type QuizAnswer, type QuizQuestion } from "@/lib/viva";
import { cn } from "@/lib/utils";

export function QuizSession({
  questions,
  onExit,
}: {
  questions: readonly QuizQuestion[];
  onExit: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<readonly QuizAnswer[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  if (questions.length === 0) return null;
  const current = questions[index];
  const selected = answers.find((answer) => answer.questionId === current.question.id)?.optionId;
  const unanswered = questions.length - answers.length;
  const result = submitted ? scoreQuiz(questions, answers) : null;

  function choose(optionId: string) {
    setAnswers((currentAnswers) => [
      ...currentAnswers.filter((answer) => answer.questionId !== current.question.id),
      { questionId: current.question.id, optionId },
    ]);
  }

  function submit() {
    if (unanswered > 0) {
      setConfirming(true);
      return;
    }
    setSubmitted(true);
  }

  if (result) {
    return (
      <div className="flex flex-col gap-4">
        <Card>
          <CardBody className="flex flex-col gap-4 py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="lr-label">Quiz result</p>
                <h2 className="mt-1 text-xl font-semibold text-ink">
                  {result.passed ? "Passed" : "Keep practising"}
                </h2>
              </div>
              <div className="rounded-2xl border border-accent/25 bg-accent-soft px-5 py-3 text-center">
                <p className="font-mono text-3xl font-semibold text-accent-strong">{result.percent}%</p>
                <p className="text-xs text-ink-soft">{result.correct} / {result.total} correct</p>
              </div>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-3">
              <p className="rounded-xl border border-success/30 bg-success-soft px-3 py-2 text-success-ink">Correct: {result.correct}</p>
              <p className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-danger-ink">Incorrect: {result.incorrect}</p>
              <p className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-ink-soft">Unanswered: {result.unanswered}</p>
            </div>
          </CardBody>
        </Card>

        {questions.map((entry, questionIndex) => {
          const answer = answers.find((item) => item.questionId === entry.question.id)?.optionId;
          return (
            <Card key={entry.question.id}>
              <CardBody className="flex flex-col gap-3 py-4">
                <p className="font-mono text-[11px] text-ink-muted">Question {questionIndex + 1}</p>
                <h3 className="text-sm font-semibold leading-6 text-ink">{entry.question.question}</h3>
                <p className="text-sm leading-6 text-ink-soft">
                  Your answer: {entry.options.find((option) => option.id === answer)?.text ?? "Not answered"}
                </p>
                <p className="text-sm leading-6 text-success-ink">
                  Correct answer: {entry.question.answer}
                </p>
                <p className="border-t border-line pt-3 text-sm leading-6 text-ink-soft">{entry.question.answer}</p>
              </CardBody>
            </Card>
          );
        })}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onExit}><RotateCcw aria-hidden="true" className="size-4" /> Exit quiz</Button>
          <Button onClick={() => { setAnswers([]); setIndex(0); setSubmitted(false); }}><RotateCcw aria-hidden="true" className="size-4" /> Retry quiz</Button>
        </div>
      </div>
    );
  }

  const progress = Math.round(((index + 1) / questions.length) * 100);
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardBody className="flex flex-col gap-3 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted">Question {index + 1} of {questions.length}</span>
            <span className="rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-accent-strong">Quiz mode</span>
          </div>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Quiz progress" className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent-solid transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex flex-col gap-5 py-5">
          <div>
            <p className="lr-label">{current.question.topic}</p>
            <h2 className="mt-2 text-lg font-semibold leading-7 text-ink">{current.question.question}</h2>
          </div>
          <div role="radiogroup" aria-label="Answer options" className="flex flex-col gap-2">
            {current.options.map((option, optionIndex) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected === option.id}
                onClick={() => choose(option.id)}
                className={cn("flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm leading-6 transition-colors", selected === option.id ? "border-accent bg-accent-soft text-ink" : "border-line bg-panel text-ink-soft hover:border-accent/45")}
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full border border-current font-mono text-[11px]">{String.fromCharCode(65 + optionIndex)}</span>
                <span>{option.text}</span>
              </button>
            ))}
          </div>
          {confirming && (
            <div role="alert" className="flex flex-col gap-3 rounded-xl border border-warn/40 bg-warn-soft px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-medium text-warn-ink"><ShieldAlert aria-hidden="true" className="size-4" /> {unanswered} question{unanswered === 1 ? "" : "s"} unanswered.</p>
              <p className="text-xs leading-5 text-ink-soft">You can return to answer them, or submit now and receive no credit for unanswered questions.</p>
              <div className="flex flex-wrap gap-2"><Button variant="secondary" size="sm" onClick={() => setConfirming(false)}>Continue quiz</Button><Button size="sm" onClick={() => { setConfirming(false); setSubmitted(true); }}><Send aria-hidden="true" className="size-3.5" /> Submit anyway</Button></div>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={() => setIndex((value) => Math.max(0, value - 1))} disabled={index === 0}><ChevronLeft aria-hidden="true" className="size-4" /> Previous</Button>
            <div className="flex gap-2"><Button variant="secondary" onClick={() => setIndex((value) => Math.min(questions.length - 1, value + 1))} disabled={index === questions.length - 1}>Next <ChevronRight aria-hidden="true" className="size-4" /></Button><Button onClick={submit}><Send aria-hidden="true" className="size-4" /> Submit quiz</Button></div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
