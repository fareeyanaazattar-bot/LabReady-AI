"use client";

import { useId, useState } from "react";
import { Search, Sparkles, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CATEGORIES,
  CONFIDENT_MATCH_SCORE,
  categoryLabel,
  compareReadings,
  filterProblems,
  matchProblems,
  validateProblemForm,
  type CategoryFilter,
  type FormErrors,
  type ProblemFormInput,
  type ProblemMatch,
  type ProblemSummary,
} from "@/lib/troubleshoot";
import { cn } from "@/lib/utils";

/**
 * The problem-description form.
 *
 * Two ways in, both honest:
 *
 * - If the student names a fault they recognise, the diagnosis starts there.
 * - If they only describe the symptom, the description is scored against the
 *   knowledge base. When nothing scores highly enough the form says the rules
 *   cannot identify the fault, and offers the closest matches as a suggestion
 *   rather than presenting a weak match as an answer.
 *
 * The readings are optional, but a reading that is present must be readable:
 * "OL" is accepted as an overload, "about five volts" is not a measurement.
 */

const EXAMPLES: readonly string[] = [
  "The LED stays dark although the supply is on",
  "The zener output sags as soon as I connect the load",
  "There is no waveform on the scope, just a flat line",
  "The capacitor never reaches the supply voltage",
  "The rectifier output ripple is at the wrong frequency",
];

export type DescribeProblemProps = {
  problems: readonly ProblemSummary[];
  onStart: (id: string, comparison: string | null) => void;
};

type Status =
  | { kind: "idle" }
  | { kind: "matched"; matches: readonly ProblemMatch[] }
  | { kind: "weak"; matches: readonly ProblemMatch[] }
  | { kind: "none" };

export function DescribeProblem({ problems, onStart }: DescribeProblemProps) {
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [problemId, setProblemId] = useState("");
  const [description, setDescription] = useState("");
  const [observed, setObserved] = useState("");
  const [expected, setExpected] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const categoryId = useId();
  const problemFieldId = useId();
  const descriptionId = useId();
  const observedId = useId();
  const expectedId = useId();

  const inCategory = filterProblems("", category, problems);

  function reset() {
    setCategory("all");
    setProblemId("");
    setDescription("");
    setObserved("");
    setExpected("");
    setErrors({});
    setStatus({ kind: "idle" });
  }

  function submit() {
    const input: ProblemFormInput = {
      category,
      problemId,
      description,
      observed,
      expected,
    };

    const result = validateProblemForm(input);
    if (!result.ok) {
      setErrors(result.errors);
      setStatus({ kind: "idle" });
      return;
    }

    setErrors({});

    const comparison = compareReadings(observed, expected);
    const note = comparison.ok ? comparison.text : null;

    // A named fault wins: the student has told us which flow to run.
    if (result.problemId) {
      onStart(result.problemId, note);
      return;
    }

    const matches = matchProblems(result.description, inCategory);

    if (matches.length === 0) {
      setStatus({ kind: "none" });
      return;
    }

    if (matches[0].score < CONFIDENT_MATCH_SCORE) {
      setStatus({ kind: "weak", matches: matches.slice(0, 3) });
      return;
    }

    setStatus({
      kind: "matched",
      matches: matches.filter((match) => match.score >= CONFIDENT_MATCH_SCORE).slice(0, 3),
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4 rounded-2xl border border-line bg-panel p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-[15px] font-semibold tracking-tight text-ink">
          Describe the problem
        </h2>
        <p className="text-[13px] leading-6 text-ink-soft">
          Say what you see and what you measured. The rules will suggest a fault and then
          walk you through the checks one at a time.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={categoryId} className="lr-label">
          Category
        </label>
        <select
          id={categoryId}
          value={category}
          onChange={(event) => {
            setCategory(event.target.value as CategoryFilter);
            setProblemId("");
            setStatus({ kind: "idle" });
          }}
          className="h-[42px] w-full rounded-xl border border-field-line bg-panel px-3 text-sm text-ink outline-none transition-colors focus:border-accent"
        >
          <option value="all">All categories</option>
          {CATEGORIES.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={problemFieldId} className="lr-label">
          Known circuit or experiment
        </label>
        <select
          id={problemFieldId}
          value={problemId}
          onChange={(event) => {
            setProblemId(event.target.value);
            setStatus({ kind: "idle" });
          }}
          aria-describedby={errors.problemId ? `${problemFieldId}-error` : undefined}
          className="h-[42px] w-full rounded-xl border border-field-line bg-panel px-3 text-sm text-ink outline-none transition-colors focus:border-accent"
        >
          <option value="">Not sure — match my description</option>
          {CATEGORIES.map((entry) => {
            const items = inCategory.filter((problem) => problem.category === entry.id);
            if (items.length === 0) return null;

            return (
              <optgroup key={entry.id} label={entry.label}>
                {items.map((problem) => (
                  <option key={problem.id} value={problem.id}>
                    {problem.title}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
        {errors.problemId && (
          <p id={`${problemFieldId}-error`} role="alert" className="text-xs text-danger-ink">
            {errors.problemId}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={descriptionId} className="lr-label">
          What happens?
        </label>
        <textarea
          id={descriptionId}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            setStatus({ kind: "idle" });
          }}
          rows={3}
          placeholder="The LED is connected with a 330 Ω resistor but stays dark, and the resistor is not getting warm."
          aria-describedby={errors.description ? `${descriptionId}-error` : undefined}
          aria-invalid={errors.description ? true : undefined}
          className="w-full resize-y rounded-xl border border-field-line bg-panel px-3 py-2.5 text-sm leading-6 text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-accent"
        />
        {errors.description && (
          <p id={`${descriptionId}-error`} role="alert" className="text-xs text-danger-ink">
            {errors.description}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={observedId} className="lr-label">
            Observed reading <span className="normal-case tracking-normal">(optional)</span>
          </label>
          <input
            id={observedId}
            value={observed}
            onChange={(event) => setObserved(event.target.value)}
            placeholder="0 V, 4.2 mA, OL"
            aria-describedby={errors.observed ? `${observedId}-error` : undefined}
            aria-invalid={errors.observed ? true : undefined}
            className="h-[42px] w-full rounded-xl border border-field-line bg-panel px-3 font-mono text-[13px] text-ink outline-none transition-colors placeholder:font-sans placeholder:text-ink-muted focus:border-accent"
          />
          {errors.observed && (
            <p id={`${observedId}-error`} role="alert" className="text-xs text-danger-ink">
              {errors.observed}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={expectedId} className="lr-label">
            Expected reading <span className="normal-case tracking-normal">(optional)</span>
          </label>
          <input
            id={expectedId}
            value={expected}
            onChange={(event) => setExpected(event.target.value)}
            placeholder="2 V, 10 mA"
            aria-describedby={errors.expected ? `${expectedId}-error` : undefined}
            aria-invalid={errors.expected ? true : undefined}
            className="h-[42px] w-full rounded-xl border border-field-line bg-panel px-3 font-mono text-[13px] text-ink outline-none transition-colors placeholder:font-sans placeholder:text-ink-muted focus:border-accent"
          />
          {errors.expected && (
            <p id={`${expectedId}-error`} role="alert" className="text-xs text-danger-ink">
              {errors.expected}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit">
          <Search aria-hidden="true" className="size-4" />
          Diagnose this problem
        </Button>
        <Button type="button" variant="secondary" onClick={reset}>
          Clear
        </Button>
      </div>

      <div className="flex flex-col gap-2 border-t border-line pt-3.5">
        <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted">
          <Sparkles aria-hidden="true" className="size-3.5" />
          Example problems
        </p>
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setDescription(example);
                setStatus({ kind: "idle" });
              }}
              className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-left text-[11.5px] leading-5 text-ink-soft transition-colors hover:border-accent/40 hover:text-ink"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {status.kind !== "idle" && (
        <div aria-live="polite" className="border-t border-line pt-3.5">
          {status.kind === "none" ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-3">
              <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-warn-ink"
              />
              <div className="flex flex-col gap-1">
                <p className="text-[13px] font-semibold text-warn-ink">
                  The rules cannot identify this fault
                </p>
                <p className="text-[12.5px] leading-6 text-ink-soft">
                  Nothing in the knowledge base matches that description, so this module will
                  not guess. Try naming the symptom more plainly — “LED not glowing”, “ripple
                  wrong”, “no trace” — or pick the closest fault from the list beside this form
                  and follow its checks.
                </p>
              </div>
            </div>
          ) : status.kind === "weak" ? (
            <div className="flex flex-col gap-2.5">
              <p className="text-[13px] font-semibold text-ink">
                No confident match — the rules cannot confirm a cause from that description
              </p>
              <p className="text-[12.5px] leading-6 text-ink-soft">
                These are the closest faults in the knowledge base. Open one to see its checks;
                treat the suggestion as a starting point, not a diagnosis.
              </p>
              <MatchList matches={status.matches} onStart={onStart} note={null} />
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <p className="text-[13px] font-semibold text-ink">
                {status.matches.length === 1
                  ? "One fault matches your description"
                  : `${status.matches.length} faults match your description`}
              </p>
              <MatchList
                matches={status.matches}
                onStart={onStart}
                note={readingNote(observed, expected)}
              />
            </div>
          )}
        </div>
      )}
    </form>
  );
}

/** The comparison sentence, when both readings are usable. */
function readingNote(observed: string, expected: string): string | null {
  const compared = compareReadings(observed, expected);
  return compared.ok ? compared.text : null;
}

function MatchList({
  matches,
  onStart,
  note,
}: {
  matches: readonly ProblemMatch[];
  onStart: (id: string, comparison: string | null) => void;
  note: string | null;
}) {
  return (
    <ul className="flex flex-col gap-1.5">
      {matches.map((match) => (
        <li key={match.problem.id}>
          <button
            type="button"
            onClick={() => onStart(match.problem.id, note)}
            className={cn(
              "flex w-full flex-col gap-1 rounded-xl border border-line bg-panel px-3 py-2.5 text-left transition-[border-color,background-color] duration-200",
              "hover:border-accent/45 hover:bg-surface-2",
            )}
          >
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-medium text-ink">{match.problem.title}</span>
              <Badge tone="neutral">{categoryLabel(match.problem.category)}</Badge>
            </span>
            <span className="text-[12px] leading-5 text-ink-soft">{match.problem.symptom}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
