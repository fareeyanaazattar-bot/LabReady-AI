"use client";

import { useId, useMemo, useState } from "react";
import { GraduationCap, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DIFFICULTIES,
  SUBJECTS,
  filterQuestions,
  topicsForSubject,
  type DifficultyFilter,
  type SubjectFilter,
  type VivaQuestion,
} from "@/lib/viva";
import { cn } from "@/lib/utils";

/**
 * Practice setup.
 *
 * The pool size is computed from the same `filterQuestions` the bank uses, so
 * the number on this screen is the number of questions that will actually be
 * drawn. A session can never promise more questions than exist: the count is
 * clamped by `selectQuestions`, and the line below the controls says so before
 * the student presses Start.
 */

const COUNTS = [5, 10, 15, 20] as const;

const CHIP =
  "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-[background-color,border-color,color] duration-200";
const CHIP_ON = "border-accent-solid bg-accent-solid text-white";
const CHIP_OFF = "border-line bg-panel text-ink-soft hover:border-accent/40 hover:text-ink";

export type PracticeConfig = {
  subject: SubjectFilter;
  topic: string;
  difficulty: DifficultyFilter;
  count: number;
};

export function PracticeSetup({
  questions,
  onStart,
  mode = "practice",
}: {
  questions: readonly VivaQuestion[];
  onStart: (config: PracticeConfig) => void;
  mode?: "practice" | "quiz";
}) {
  const [subject, setSubject] = useState<SubjectFilter>("all");
  const [topic, setTopic] = useState("all");
  const [difficulty, setDifficulty] = useState<DifficultyFilter>("all");
  const [count, setCount] = useState<number>(COUNTS[1]);

  const topicId = useId();
  const topics = useMemo(() => topicsForSubject(subject), [subject]);
  const pool = useMemo(
    () => filterQuestions({ subject, topic, difficulty }, questions),
    [subject, topic, difficulty, questions],
  );

  const planned = Math.min(count, pool.length);

  return (
    <Card>
      <CardHeader>
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>{mode === "quiz" ? "Set up an interactive quiz" : "Set up a viva session"}</CardTitle>
          <p className="text-xs leading-5 text-ink-soft">
            {mode === "quiz"
              ? "Choose a relevant scope, then answer multiple-choice questions without seeing the answers until you submit."
              : "Pick a scope, then answer one question at a time and mark yourself honestly."}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-teal/25 bg-teal-soft px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-teal-strong">
          <GraduationCap aria-hidden="true" className="size-3.5" />
          {mode === "quiz" ? "Auto scored" : "Self marked"}
        </span>
      </CardHeader>

      <CardBody className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="lr-label">Subject</span>
          <div role="group" aria-label="Practice subject" className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={subject === "all"}
              onClick={() => {
                setSubject("all");
                setTopic("all");
              }}
              className={cn(CHIP, subject === "all" ? CHIP_ON : CHIP_OFF)}
            >
              All subjects
            </button>
            {SUBJECTS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={subject === entry.id}
                onClick={() => {
                  setSubject(entry.id);
                  setTopic("all");
                }}
                className={cn(CHIP, subject === entry.id ? CHIP_ON : CHIP_OFF)}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={topicId} className="lr-label">
              Topic
            </label>
            <select
              id={topicId}
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              className="h-10 w-full rounded-xl border border-field-line bg-panel px-3 text-sm text-ink outline-none transition-colors focus:border-accent"
            >
              <option value="all">All topics</option>
              {topics.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="lr-label">Difficulty</span>
            <div role="group" aria-label="Practice difficulty" className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={difficulty === "all"}
                onClick={() => setDifficulty("all")}
                className={cn(CHIP, difficulty === "all" ? CHIP_ON : CHIP_OFF)}
              >
                Any
              </button>
              {DIFFICULTIES.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  aria-pressed={difficulty === entry}
                  onClick={() => setDifficulty(entry)}
                  className={cn(CHIP, difficulty === entry ? CHIP_ON : CHIP_OFF)}
                >
                  {entry}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="lr-label">Questions in this session</span>
          <div role="group" aria-label="Question count" className="flex flex-wrap items-center gap-2">
            {COUNTS.map((entry) => (
              <button
                key={entry}
                type="button"
                aria-pressed={count === entry}
                onClick={() => setCount(entry)}
                className={cn(
                  CHIP,
                  "font-mono",
                  count === entry ? CHIP_ON : CHIP_OFF,
                )}
              >
                {entry}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p aria-live="polite" className="text-xs leading-5 text-ink-muted">
            {pool.length === 0
              ? "No question matches this scope. Widen the subject, topic or difficulty."
              : `${pool.length} questions match this scope. This session will ask ${planned}.`}
          </p>

          <Button
            onClick={() => onStart({ subject, topic, difficulty, count })}
            disabled={pool.length === 0}
            className="shrink-0"
          >
            <Play aria-hidden="true" className="size-4" />
            {mode === "quiz" ? "Start quiz" : "Start session"}
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
