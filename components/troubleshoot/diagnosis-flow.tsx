"use client";

import { useEffect, useRef } from "react";
import { ArrowLeft, Check, RotateCcw, ShieldAlert, X } from "lucide-react";

import { DiagnosisResult } from "@/components/troubleshoot/diagnosis-result";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  categoryLabel,
  currentStep,
  maxDepth,
  relatedLabels,
  walkPath,
  type CauseLikelihood,
  type DiagnosisAnswer,
  type TroubleshootingProblem,
} from "@/lib/troubleshoot";
import { cn } from "@/lib/utils";

/**
 * The guided diagnostic flow.
 *
 * The component holds no flow state of its own: the answer list is owned by the
 * workspace and replayed through `walkPath` on every render. That is what makes
 * Back exact — stepping back removes one answer, and the flow recomputes from
 * the start rather than trying to remember what it showed before.
 *
 * The question is focused when it changes, so a keyboard or screen-reader user
 * lands on the new check instead of having to hunt for it. The focus call is a
 * DOM side effect in an effect, not state.
 */

const LIKELIHOOD_TONE: Record<CauseLikelihood, BadgeTone> = {
  likely: "warn",
  possible: "neutral",
};

export type DiagnosisFlowProps = {
  problem: TroubleshootingProblem;
  answers: readonly DiagnosisAnswer[];
  comparison: string | null;
  onAnswer: (stepId: string, optionId: string) => void;
  onBack: () => void;
  onRestart: () => void;
  onExit: () => void;
};

export function DiagnosisFlow({
  problem,
  answers,
  comparison,
  onAnswer,
  onBack,
  onRestart,
  onExit,
}: DiagnosisFlowProps) {
  const trace = walkPath(problem, answers);
  const step = currentStep(problem, answers);
  const questionRef = useRef<HTMLHeadingElement>(null);

  const stepId = step?.id ?? null;

  useEffect(() => {
    if (stepId) questionRef.current?.focus();
  }, [stepId]);

  if (!trace.ok) {
    return (
      <div className="rounded-2xl border border-warn/40 bg-warn-soft px-5 py-4">
        <p className="text-[13px] font-semibold text-warn-ink">
          This flow could not be followed
        </p>
        <p className="mt-1 text-[12.5px] leading-6 text-ink-soft">{trace.error}</p>
        <Button type="button" variant="secondary" className="mt-3" onClick={onRestart}>
          <RotateCcw aria-hidden="true" className="size-4" />
          Restart this diagnosis
        </Button>
      </div>
    );
  }

  if (trace.conclusion) {
    return (
      <DiagnosisResult
        problem={problem}
        answers={answers}
        steps={trace.steps}
        conclusion={trace.conclusion}
        comparison={comparison}
        onRestart={onRestart}
        onExit={onExit}
      />
    );
  }

  if (!step) return null;

  const checks = trace.steps.length;
  const longest = maxDepth(problem);
  const links = relatedLabels(problem);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
      <section
        aria-labelledby="current-check-heading"
        className="flex flex-col gap-4 rounded-2xl border border-line bg-panel p-4 shadow-card sm:p-6"
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">{categoryLabel(problem.category)}</Badge>
            <Badge tone="accent">Check {checks} of up to {longest}</Badge>
            {links.map((link) => (
              <Badge key={`${link.kind}-${link.title}`} tone="neutral">
                {link.title}
              </Badge>
            ))}
          </div>

          <div
            role="progressbar"
            aria-label="Diagnosis progress"
            aria-valuemin={0}
            aria-valuemax={longest}
            aria-valuenow={checks - 1}
            aria-valuetext={`Check ${checks} of up to ${longest}`}
            className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
          >
            <div
              className="h-full rounded-full bg-accent-solid transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${((checks - 1) / longest) * 100}%` }}
            />
          </div>

          <h2
            id="current-check-heading"
            ref={questionRef}
            tabIndex={-1}
            className="text-[16px] font-semibold leading-7 tracking-tight text-ink outline-none sm:text-[17px]"
          >
            {step.question}
          </h2>

          <div className="rounded-xl border border-line bg-surface-2 px-3.5 py-3">
            <p className="lr-label">Why this check</p>
            <p className="mt-1 text-[13px] leading-6 text-ink-soft">{step.rationale}</p>
          </div>

          {step.safety && (
            <p className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-[12.5px] leading-6 text-ink-soft">
              <ShieldAlert
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-warn-ink"
              />
              <span>{step.safety}</span>
            </p>
          )}
        </div>

        <div
          role="group"
          aria-labelledby="current-check-heading"
          className="flex flex-col gap-2"
        >
          {step.options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onAnswer(step.id, option.id)}
              data-option-id={option.id}
              className={cn(
                "group flex w-full items-start gap-3 rounded-xl border border-line bg-panel px-3.5 py-3 text-left transition-[border-color,background-color,transform] duration-200",
                "hover:-translate-y-0.5 hover:border-accent/45 hover:bg-surface-2",
              )}
            >
              <span
                aria-hidden="true"
                className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-line-strong text-[10px] font-medium text-ink-muted transition-colors group-hover:border-accent/50 group-hover:text-accent-strong"
              >
                <Check className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
              </span>
              <span className="min-w-0 flex-1 text-[13.5px] leading-6 text-ink">
                {option.label}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
          <Button type="button" variant="secondary" size="sm" onClick={onBack} disabled={answers.length === 0}>
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Back
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onRestart}>
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Restart
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onExit}>
              <X aria-hidden="true" className="size-3.5" />
              Choose another fault
            </Button>
          </div>
        </div>
      </section>

      <aside className="flex flex-col gap-4">
        <section
          aria-labelledby="causes-heading"
          className="rounded-2xl border border-line bg-panel shadow-card"
        >
          <div className="border-b border-line px-4 py-3">
            <h2
              id="causes-heading"
              className="text-[13px] font-semibold tracking-tight text-ink"
            >
              Causes under consideration
            </h2>
            <p className="mt-0.5 text-[11.5px] leading-5 text-ink-muted">
              Ranked by how the physics usually fails. None is confirmed yet — that is what the
              checks are for.
            </p>
          </div>

          <ul className="flex flex-col gap-2.5 px-4 py-3.5">
            {problem.causes.map((cause) => (
              <li key={cause.id} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={LIKELIHOOD_TONE[cause.likelihood]}>
                    {cause.likelihood === "likely" ? "Likely" : "Possible"}
                  </Badge>
                  <span className="text-[12.5px] font-medium leading-5 text-ink">
                    {cause.label}
                  </span>
                </div>
                <p className="text-[11.5px] leading-5 text-ink-soft">{cause.why}</p>
              </li>
            ))}
          </ul>
        </section>

        {answers.length > 0 && (
          <section
            aria-labelledby="answered-heading"
            className="rounded-2xl border border-line bg-panel shadow-card"
          >
            <div className="border-b border-line px-4 py-3">
              <h2
                id="answered-heading"
                className="text-[13px] font-semibold tracking-tight text-ink"
              >
                Checks you have answered
              </h2>
            </div>
            <ol className="flex flex-col gap-3 px-4 py-3.5">
              {trace.steps.slice(0, -1).map((answered, index) => {
                const answer = answers[index];
                const chosen = answered.options.find(
                  (option) => option.id === answer?.optionId,
                );

                return (
                  <li key={answered.id} className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                      Check {index + 1}
                    </span>
                    <span className="text-[12px] leading-5 text-ink-soft">
                      {answered.question}
                    </span>
                    <span className="text-[12.5px] font-medium leading-5 text-ink">
                      {chosen?.label}
                    </span>
                    {chosen && (
                      <span className="text-[11.5px] leading-5 text-ink-muted">
                        {chosen.means}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </aside>
    </div>
  );
}
