"use client";

import { CheckCircle2, CircleSlash, ListChecks, RotateCcw, Sigma, Wrench } from "lucide-react";

import { SafetyNotice } from "@/components/troubleshoot/safety-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import {
  categoryLabel,
  relatedLabels,
  type CauseLikelihood,
  type DiagnosisAnswer,
  type DiagnosticConclusion,
  type DiagnosticStep,
  type TroubleshootingProblem,
} from "@/lib/troubleshoot";

/**
 * The diagnostic summary.
 *
 * Three states are kept apart on purpose, because conflating them is how a rule
 * base becomes a fake diagnosis:
 *
 * - **Confirmed** — the student's answers establish this cause. At most one.
 * - **Still possible** — not ruled out and not confirmed. Ranked, not claimed.
 * - **Ruled out** — this path positively excluded it.
 *
 * A conclusion with no confirmed cause says so in the headline area rather than
 * picking the highest-ranked cause and presenting it as the finding.
 */

const LIKELIHOOD_LABEL: Record<CauseLikelihood, string> = {
  likely: "Likely",
  possible: "Possible",
};

export type DiagnosisResultProps = {
  problem: TroubleshootingProblem;
  answers: readonly DiagnosisAnswer[];
  steps: readonly DiagnosticStep[];
  conclusion: DiagnosticConclusion;
  comparison: string | null;
  onRestart: () => void;
  onExit: () => void;
};

export function DiagnosisResult({
  problem,
  answers,
  steps,
  conclusion,
  comparison,
  onRestart,
  onExit,
}: DiagnosisResultProps) {
  const confirmed = conclusion.confirmedCauseId
    ? problem.causes.find((cause) => cause.id === conclusion.confirmedCauseId)
    : undefined;

  const ruledOut = new Set(conclusion.ruledOut ?? []);
  const remaining = problem.causes.filter(
    (cause) => cause.id !== confirmed?.id && !ruledOut.has(cause.id),
  );
  const excluded = problem.causes.filter((cause) => ruledOut.has(cause.id));

  const links = relatedLabels(problem);

  return (
    <div aria-live="polite" className="flex flex-col gap-5">
      <section
        aria-labelledby="finding-heading"
        data-confirmed={confirmed ? "true" : "false"}
        className="overflow-hidden rounded-2xl border border-teal/30 bg-panel shadow-card"
      >
        <div className="border-b border-line bg-teal-soft px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">{categoryLabel(problem.category)}</Badge>
            <Badge tone={confirmed ? "success" : "neutral"}>
              {confirmed ? "Cause confirmed" : "No single cause confirmed"}
            </Badge>
            {links.map((link) => (
              <Badge key={`${link.kind}-${link.title}`} tone="neutral">
                {link.title}
              </Badge>
            ))}
          </div>

          <h2
            id="finding-heading"
            className="mt-2.5 text-[16px] font-semibold leading-7 tracking-tight text-ink sm:text-[17px]"
          >
            {conclusion.headline}
          </h2>

          {confirmed && (
            <p className="mt-1.5 text-[13px] leading-6 text-ink-soft">
              <span className="font-medium text-teal-strong">{confirmed.label}.</span>{" "}
              {confirmed.why}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4 px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-2">
            <p className="lr-label">What your answers established</p>
            <ol className="flex flex-col gap-2.5">
              {steps.map((step, index) => {
                const answer = answers[index];
                const chosen = step.options.find((option) => option.id === answer?.optionId);

                return (
                  <li key={step.id} className="flex flex-col gap-0.5">
                    <span className="text-[12.5px] leading-6 text-ink-soft">
                      {step.question}
                    </span>
                    <span className="text-[13px] font-medium leading-6 text-ink">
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
          </div>

          {comparison && (
            <p className="rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 font-mono text-[12px] leading-6 text-ink">
              {comparison}
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <ListChecks aria-hidden="true" className="size-4 text-accent-strong" />
                <CardTitle>What to do next</CardTitle>
              </div>
              <Badge tone="accent">{conclusion.actions.length} steps</Badge>
            </CardHeader>
            <CardBody>
              <ol className="flex flex-col gap-2.5">
                {conclusion.actions.map((action, index) => (
                  <li key={action} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-line bg-surface-2 font-mono text-[10px] font-medium text-ink-soft">
                      {index + 1}
                    </span>
                    <span className="text-[13px] leading-6 text-ink-soft">{action}</span>
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>

          {conclusion.formulas && conclusion.formulas.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Sigma aria-hidden="true" className="size-4 text-teal-strong" />
                  <CardTitle>Formulas that apply here</CardTitle>
                </div>
              </CardHeader>
              <CardBody className="flex flex-col gap-3">
                {conclusion.formulas.map((formula) => (
                  <div
                    key={formula.expression}
                    className="rounded-xl border border-line bg-surface-2 px-3.5 py-3"
                  >
                    <p className="overflow-x-auto font-mono text-[12.5px] leading-6 text-ink">
                      {formula.expression}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-5 text-ink-soft">
                      {formula.note}
                    </p>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Wrench aria-hidden="true" className="size-4 text-ink-soft" />
                <CardTitle>How to stop it happening again</CardTitle>
              </div>
            </CardHeader>
            <CardBody>
              <ul className="flex flex-col gap-2">
                {problem.prevention.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-[13px] leading-6 text-ink-soft"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2 size-1 shrink-0 rounded-full bg-teal"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <section
            aria-labelledby="causes-heading"
            className="rounded-2xl border border-line bg-panel shadow-card"
          >
            <div className="border-b border-line px-4 py-3">
              <h2 id="causes-heading" className="text-[13px] font-semibold tracking-tight text-ink">
                Causes
              </h2>
            </div>

            <div className="flex flex-col gap-3.5 px-4 py-3.5">
              {confirmed && (
                <div className="flex flex-col gap-1">
                  <span className="lr-label text-success-ink">Confirmed by your answers</span>
                  <p className="flex items-start gap-2 text-[12.5px] font-medium leading-6 text-ink">
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-1 size-3.5 shrink-0 text-success-ink"
                    />
                    {confirmed.label}
                  </p>
                </div>
              )}

              {remaining.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="lr-label">Still possible</span>
                  <ul className="flex flex-col gap-2">
                    {remaining.map((cause) => (
                      <li key={cause.id} className="flex flex-col gap-0.5">
                        <span className="flex flex-wrap items-center gap-2">
                          <Badge tone={cause.likelihood === "likely" ? "warn" : "neutral"}>
                            {LIKELIHOOD_LABEL[cause.likelihood]}
                          </Badge>
                          <span className="text-[12.5px] leading-5 text-ink">{cause.label}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {excluded.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="lr-label">Ruled out by your answers</span>
                  <ul className="flex flex-col gap-1.5">
                    {excluded.map((cause) => (
                      <li
                        key={cause.id}
                        className="flex items-start gap-2 text-[12px] leading-5 text-ink-muted"
                      >
                        <CircleSlash aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                        <span>{cause.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          <SafetyNotice items={problem.safety} title="Before you act on this" compact />

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={onRestart}>
              <RotateCcw aria-hidden="true" className="size-4" />
              Restart this diagnosis
            </Button>
            <Button type="button" variant="secondary" onClick={onExit}>
              Choose another fault
            </Button>
          </div>

          <p className="text-[11.5px] leading-5 text-ink-muted">
            This finding comes from a written rule base: the checks you answered selected it,
            and nothing was generated. No model is called and no key is needed.
          </p>
        </aside>
      </div>
    </div>
  );
}
