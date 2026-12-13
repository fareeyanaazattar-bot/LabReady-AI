"use client";

import { useState } from "react";
import { Check, Info, Minus, RefreshCw, X } from "lucide-react";

import { QuestionCard } from "@/components/viva/question-card";
import { Card, CardBody } from "@/components/ui/card";
import type { SelfAssessment, SessionRecord, VivaQuestion } from "@/lib/viva";
import { cn } from "@/lib/utils";

/**
 * One question at a time, self-marked.
 *
 * The three buttons stay disabled until the answer has been revealed, which
 * enforces the order the module is for: attempt it out loud, then check, then
 * mark. Nothing here evaluates an answer — the mark is the student's own
 * judgement, and the summary only counts what they chose.
 */

const MARKS: readonly {
  id: SelfAssessment;
  label: string;
  icon: typeof Check;
  className: string;
}[] = [
  {
    id: "correct",
    label: "Correct",
    icon: Check,
    className: "border-success/45 bg-success-soft text-success-ink hover:border-success/70",
  },
  {
    id: "partial",
    label: "Partially correct",
    icon: Minus,
    className: "border-warn/45 bg-warn-soft text-warn-ink hover:border-warn/70",
  },
  {
    id: "practice",
    label: "Need practice",
    icon: X,
    className: "border-danger/40 bg-danger-soft text-danger-ink hover:border-danger/65",
  },
];

export function PracticeSession({
  questions,
  onFinish,
}: {
  questions: readonly VivaQuestion[];
  /** Called with the marks so far, whether the session ran out or was ended early. */
  onFinish: (records: readonly SessionRecord[]) => void;
}) {
  const [index, setIndex] = useState(0);
  const [records, setRecords] = useState<readonly SessionRecord[]>([]);
  const [revealed, setRevealed] = useState(false);

  const current = questions[index];
  if (!current) return null;

  const total = questions.length;
  const position = index + 1;
  const progress = Math.round((index / total) * 100);

  function mark(assessment: SelfAssessment) {
    const next = [...records, { questionId: current.id, assessment }];

    if (index + 1 >= total) {
      onFinish(next);
      return;
    }

    setRecords(next);
    setIndex(index + 1);
    setRevealed(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardBody className="flex flex-col gap-3 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted">
                Question {position} of {total}
              </span>
              <span className="rounded-full border border-teal/25 bg-teal-soft px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-teal-strong">
                Practice
              </span>
            </div>

            <button
              type="button"
              onClick={() => onFinish(records)}
              className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-panel px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent-strong"
            >
              <RefreshCw aria-hidden="true" className="size-3.5" />
              End session
            </button>
          </div>

          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label="Session progress"
            className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-accent-solid transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </CardBody>
      </Card>

      <QuestionCard
        question={current}
        revealed={revealed}
        onToggle={() => setRevealed((value) => !value)}
        index={index}
        total={total}
      />

      <Card>
        <CardBody className="flex flex-col gap-3 py-4">
          <div className="flex flex-col gap-1">
            <span className="lr-label">Mark your own answer</span>
            <p className="text-xs leading-5 text-ink-soft">
              {revealed
                ? "Compare what you said with the answer above, then mark yourself."
                : "Say your answer out loud first, then reveal the answer to mark yourself."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {MARKS.map((entry) => {
              const Icon = entry.icon;

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => mark(entry.id)}
                  disabled={!revealed}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] font-medium transition-[background-color,border-color,color] duration-200 disabled:pointer-events-none disabled:opacity-45",
                    entry.className,
                  )}
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                  {entry.label}
                </button>
              );
            })}
          </div>

          <p className="flex items-start gap-2 border-t border-line pt-3 text-xs leading-5 text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Nothing is marked automatically. There is no speech recognition and no model
              involved — the session summary is a count of the marks you choose.
            </span>
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
