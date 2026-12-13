"use client";

import { useId } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { useCircuitState } from "@/components/circuits/circuit-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import type { ExploreOutcome } from "@/lib/circuits/solve";
import type { ExploreSpec } from "@/lib/circuits/types";

/**
 * Parameter exploration.
 *
 * Every control maps to an input of a pure solver in `lib/circuits/solve.ts`,
 * and every displayed number is that solver's output — nothing here computes
 * arithmetic of its own, so a value can never drift from the tested formula.
 *
 * Range inputs are used rather than free-text fields because the useful ranges
 * are physical: a resistance slider cannot be dragged to 0 Ω or a negative
 * voltage, and the extremes of a slider are the extremes of a lab bench rather
 * than the extremes of a double.
 */
export function ExplorePanel({ spec }: { spec: ExploreSpec }) {
  const { values, setField, reset, dirty, outcome: state } = useCircuitState();
  const groupId = useId();

  // Every circuit that offers controls has a solver, so the provider always has
  // an outcome here. The fallback keeps the type honest rather than asserting.
  const outcome: ExploreOutcome =
    state ?? { ok: false, error: "No parameters are defined for this circuit." };


  return (
    <Card>
      <CardHeader>
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>{spec.title}</CardTitle>
          <p className="text-xs leading-5 text-ink-soft">{spec.description}</p>
        </div>
        <button
          type="button"
          onClick={reset}
          disabled={!dirty}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-panel px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent-strong disabled:pointer-events-none disabled:opacity-50"
        >
          <RotateCcw aria-hidden="true" className="size-3.5" />
          Reset
        </button>
      </CardHeader>

      <CardBody className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          {spec.fields.map((field) => {
            const inputId = `${groupId}-${field.key}`;
            const value = values[field.key] ?? field.defaultValue;

            return (
              <div key={field.key} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={inputId} className="text-[13px] font-medium text-ink">
                    {field.label}
                    <span className="ml-1.5 font-mono text-[11px] text-ink-muted">
                      {field.symbol}
                    </span>
                  </label>
                  <output
                    htmlFor={inputId}
                    className="rounded-md border border-line bg-surface-2 px-2 py-0.5 font-mono text-[12px] tabular-nums text-ink"
                  >
                    {value} {field.unit}
                  </output>
                </div>
                <input
                  id={inputId}
                  type="range"
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={value}
                  onChange={(event) => setField(field.key, Number(event.target.value))}
                  className="lr-range"
                />
                <div className="flex justify-between font-mono text-[10px] text-ink-muted">
                  <span>
                    {field.min} {field.unit}
                  </span>
                  <span>
                    {field.max} {field.unit}
                  </span>
                </div>
              </div>
            );
          })}

          <p className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-xs leading-5 text-ink-soft">
            {spec.note}
          </p>
        </div>

        <div aria-live="polite" className="flex flex-col gap-3">
          {outcome.ok ? (
            <>
              <div className="rounded-xl border border-teal/30 bg-teal-soft px-4 py-3.5">
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-teal-strong">
                  {outcome.primary.label}
                </p>
                <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-ink">
                  {outcome.primary.formatted}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                  {outcome.primary.symbol} = {outcome.primary.formatted}
                </p>
              </div>

              <dl className="grid gap-2 sm:grid-cols-2">
                {outcome.others.map((output) => (
                  <div
                    key={output.symbol}
                    className="rounded-lg border border-line bg-panel px-3 py-2"
                  >
                    <dt className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                      {output.label}
                    </dt>
                    <dd className="mt-0.5 font-mono text-[13px] tabular-nums text-ink">
                      {output.formatted}
                    </dd>
                  </div>
                ))}
              </dl>

              {outcome.steps.length > 0 && (
                <div className="rounded-xl border border-line bg-surface-2 px-4 py-3">
                  <p className="lr-label">Working</p>
                  <ol className="mt-2 flex flex-col gap-2">
                    {outcome.steps.map((step) => (
                      <li key={step.label} className="text-xs leading-5">
                        <span className="font-medium text-ink">{step.label}</span>
                        <span className="block font-mono text-[11px] text-ink-soft">
                          {step.formula}
                        </span>
                        <span className="block font-mono text-[11px] text-ink-muted">
                          {step.substitution}
                        </span>
                        <span className="block font-mono text-[11px] font-medium text-ink">
                          {step.result}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {outcome.note && (
                <p className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-xs leading-5 text-ink-soft">
                  <Badge tone="warn" className="mt-0.5">
                    Note
                  </Badge>
                  <span>{outcome.note}</span>
                </p>
              )}
            </>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger-soft px-4 py-3.5">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
              <div>
                <p className="text-[13px] font-medium text-ink">
                  Those values do not describe a working circuit
                </p>
                <p className="mt-0.5 text-xs leading-5 text-ink-soft">{outcome.error}</p>
              </div>
            </div>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
