import { CircleAlert, ShieldCheck, Sigma, TriangleAlert } from "lucide-react";

import type { CalcOutcome } from "@/lib/calc/types";

/**
 * Renders a `CalcOutcome`.
 *
 * Results, the working, and any refusal are three different shapes, and the
 * student needs all three: an answer to copy, the method to check, and an
 * explanation when the input cannot be honoured.
 *
 * The layout reads top-down like a worked report — answer, then formula, then
 * substitution, then the limits of the model — so it can be copied into a lab
 * record in the same order.
 */

function EmptyState() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-surface-2/60 px-6 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-xl border border-line bg-panel text-ink-muted">
        <Sigma aria-hidden="true" className="size-5" />
      </span>
      <p className="mt-3.5 text-sm font-medium text-ink">Nothing calculated yet</p>
      <p className="mt-1 max-w-sm text-sm leading-6 text-ink-soft">
        Enter the values you measured and press{" "}
        <span className="font-medium text-ink">Calculate</span>. The answer, the
        formula and every substitution appear here.
      </p>
    </div>
  );
}

function FailureState({ errors }: { errors: string[] }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-danger/30 bg-danger-soft px-5 py-4"
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-danger-ink">
        <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
        These values cannot be used yet
      </p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-6 text-sm leading-6 text-danger-ink">
        {errors.map((error) => (
          <li key={error}>{error}</li>
        ))}
      </ul>
    </div>
  );
}

export function CalculatorResults({ outcome }: { outcome: CalcOutcome | null }) {
  if (!outcome) return <EmptyState />;
  if (!outcome.ok) return <FailureState errors={outcome.errors} />;

  // The engine names the quantity it computed when that is not the first output
  // (Ohm's law derives a different pair for each input combination). Fall back
  // to the first output for calculators that always report one answer.
  const namedPrimary = outcome.primary;
  const primaryIndex = namedPrimary
    ? Math.max(
        0,
        outcome.outputs.findIndex((output) => output.symbol === namedPrimary),
      )
    : 0;
  const primary = outcome.outputs[primaryIndex];
  const supporting = outcome.outputs.filter((_, index) => index !== primaryIndex);

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Results" className="flex flex-col gap-3">
        <div className="rounded-2xl border border-teal/25 bg-teal-soft px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p className="text-sm font-medium text-teal-strong">{primary.label}</p>
            <span className="font-mono text-xs text-teal-strong">{primary.symbol}</span>
          </div>
          <p
            data-primary-result
            className="mt-2 font-mono text-[1.9rem] font-semibold leading-none tracking-tight text-ink sm:text-[2.35rem]"
          >
            {primary.formatted}
          </p>
        </div>

        {supporting.length > 0 && (
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {supporting.map((output) => (
              <div
                key={output.symbol}
                className="rounded-xl border border-line bg-panel px-4 py-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="truncate text-xs text-ink-soft">{output.label}</dt>
                  <span className="shrink-0 font-mono text-[11px] text-accent-strong">
                    {output.symbol}
                  </span>
                </div>
                <dd
                  data-supporting-result
                  className="mt-1 font-mono text-[15px] font-semibold tracking-tight text-ink"
                >
                  {output.formatted}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section aria-label="Working" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2 border-b border-line pb-2">
          <h3 className="lr-label">Working</h3>
          <span className="lr-label">
            {outcome.steps.length} {outcome.steps.length === 1 ? "step" : "steps"}
          </span>
        </div>

        <ol className="flex flex-col">
          {outcome.steps.map((step, index) => (
            <li key={`${step.label}-${index}`} className="flex gap-3 pb-4 last:pb-0">
              <div className="flex flex-col items-center">
                <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line bg-surface-2 font-mono text-[11px] text-ink-soft">
                  {index + 1}
                </span>
                {index < outcome.steps.length - 1 && (
                  <span aria-hidden="true" className="mt-1 w-px flex-1 bg-line" />
                )}
              </div>

              <div className="min-w-0 flex-1 rounded-xl border border-line bg-panel px-4 py-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                  {step.label}
                </p>
                <p className="mt-1.5 break-words font-mono text-[13px] leading-6 text-accent-strong">
                  {step.formula}
                </p>
                <p className="mt-0.5 break-words font-mono text-[13px] leading-6 text-ink-soft">
                  {step.substitution}
                </p>
                <p className="mt-1.5 break-words border-t border-line pt-1.5 font-mono text-sm font-semibold text-ink">
                  {step.result}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {outcome.notes.length > 0 && (
        <section aria-label="Assumptions and limits" className="flex flex-col gap-2">
          <h3 className="lr-label">Assumptions &amp; limits</h3>
          {outcome.notes.map((note) => (
            <p
              key={note}
              className="flex gap-2 rounded-xl border border-warn/35 bg-warn-soft px-4 py-3 text-sm leading-6 text-warn-ink"
            >
              <TriangleAlert aria-hidden="true" className="mt-1 size-3.5 shrink-0" />
              <span>{note}</span>
            </p>
          ))}
        </section>
      )}

      <p className="flex items-start gap-2 border-t border-line pt-4 text-xs leading-5 text-ink-muted">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-teal" />
        <span>
          Computed locally from the formulas above — no language model was
          involved, so the arithmetic is reproducible.
        </span>
      </p>
    </div>
  );
}
