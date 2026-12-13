"use client";

import { useState, type FormEvent } from "react";
import { Sigma } from "lucide-react";

import { CalculatorResults } from "@/components/calculator/calculator-results";
import { calculatorIcon } from "@/components/layout/nav-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatEngineering, parseNumericInput } from "@/lib/calc/format";
import { baseUnit, coerceFormValues, unitFor } from "@/lib/calc/inputs";
import {
  CALCULATORS,
  DEFAULT_CALCULATOR_ID,
  getCalculator,
  type CalculatorSpec,
} from "@/lib/calc/registry";
import type { CalcOutcome } from "@/lib/calc/types";
import { cn } from "@/lib/utils";

/**
 * The calculator UI, generic over `CALCULATORS`.
 *
 * It renders whatever fields, unit choices and select a spec declares and hands
 * the parsed SI values to `spec.solve`. Nothing here computes a formula: the
 * engine owns the arithmetic and is covered by the test suite, so the interface
 * cannot disagree with the answer.
 *
 * `runId` exists only so a new result can replay its entrance transition — the
 * answer itself is always whatever `spec.solve` returned.
 */

function defaultMode(spec: CalculatorSpec): string {
  return spec.select?.defaultValue ?? "";
}

export function CalculatorWorkbench({
  initialCalculatorId = DEFAULT_CALCULATOR_ID,
}: {
  /**
   * Which calculator the workbench opens on. Defaults to Ohm's law, so the page
   * is unchanged; naming one is what lets a test render another tab's form.
   */
  initialCalculatorId?: string;
} = {}) {
  const [activeId, setActiveId] = useState(initialCalculatorId);
  const spec = getCalculator(activeId);

  const [raw, setRaw] = useState<Record<string, string>>({});
  const [unitIndex, setUnitIndex] = useState<Record<string, number>>({});
  const [mode, setMode] = useState<string>(() =>
    defaultMode(getCalculator(DEFAULT_CALCULATOR_ID)),
  );
  const [outcome, setOutcome] = useState<CalcOutcome | null>(null);
  const [runId, setRunId] = useState(0);

  function selectCalculator(id: string) {
    const next = getCalculator(id);
    setActiveId(next.id);
    setRaw({});
    setUnitIndex({});
    setMode(defaultMode(next));
    setOutcome(null);
  }

  function updateRaw(key: string, value: string) {
    setRaw((current) => ({ ...current, [key]: value }));
    // A stale answer under new inputs is worse than no answer.
    setOutcome(null);
  }

  function updateUnit(key: string, index: number) {
    setUnitIndex((current) => ({ ...current, [key]: index }));
    setOutcome(null);
  }

  function clear() {
    setRaw({});
    setUnitIndex({});
    setMode(defaultMode(spec));
    setOutcome(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const coerced = coerceFormValues(spec, raw, unitIndex, mode);
    if (!coerced.ok) {
      setOutcome({ ok: false, errors: coerced.errors });
      setRunId((id) => id + 1);
      return;
    }

    setOutcome(spec.solve(coerced.values, coerced.options));
    setRunId((id) => id + 1);
  }

  return (
    <div className="flex flex-col gap-5">
      <div
        role="group"
        aria-label="Choose a calculator"
        className="grid grid-cols-2 gap-2 md:grid-cols-3"
      >
        {CALCULATORS.map((calculator) => {
          const Icon = calculatorIcon(calculator.id);
          const active = calculator.id === spec.id;

          return (
            <button
              key={calculator.id}
              type="button"
              aria-pressed={active}
              onClick={() => selectCalculator(calculator.id)}
              className={cn(
                "group flex items-center gap-2.5 rounded-xl border p-3 text-left transition-[background-color,border-color,box-shadow,transform] duration-200",
                active
                  ? "border-accent bg-accent-solid text-white shadow-[0_10px_24px_-14px_var(--lr-blue)]"
                  : "border-line bg-panel text-ink hover:-translate-y-px hover:border-accent/40 hover:bg-surface-2",
              )}
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-lg transition-colors duration-200",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-surface-2 text-ink-soft group-hover:text-accent-strong",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 text-[13px] font-medium leading-tight">
                {calculator.name}
              </span>
            </button>
          );
        })}
      </div>

      {/*
       * Two panels on desktop — inputs on the left, the answer and its working
       * on the right, so a result appears beside the field that produced it
       * instead of below the fold. They stack in the same order on phones.
       */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start">
        <Card>
          <CardHeader>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold tracking-tight text-ink">
                  {spec.name}
                </h2>
                <Badge tone="teal">Deterministic</Badge>
              </div>
              <p className="mt-1 text-sm leading-6 text-ink-soft">{spec.summary}</p>
            </div>
          </CardHeader>

          <CardBody>
            <form onSubmit={handleSubmit} noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                {spec.fields.map((field) => {
                  const unit = unitFor(field, unitIndex);
                  const inputId = `calc-${spec.id}-${field.key}`;
                  const parsed = parseNumericInput(raw[field.key] ?? "");
                  const preview =
                    parsed !== null && unit.scale !== 1
                      ? `= ${formatEngineering(parsed * unit.scale, baseUnit(field))}`
                      : null;

                  return (
                    <div key={field.key} className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <label htmlFor={inputId} className="text-[13px] font-medium text-ink">
                          {field.label}
                          {field.required && (
                            <span className="sr-only"> (required)</span>
                          )}
                          {field.required && (
                            <span aria-hidden="true" className="ml-0.5 text-danger-ink">
                              *
                            </span>
                          )}
                        </label>
                        <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                          {field.symbol}
                        </span>
                      </div>

                      <div className="flex items-stretch overflow-hidden rounded-xl border border-field-line bg-panel transition-[border-color,box-shadow] duration-200 focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/20">
                        <input
                          id={inputId}
                          name={field.key}
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="—"
                          value={raw[field.key] ?? ""}
                          onChange={(event) => updateRaw(field.key, event.target.value)}
                          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-sm text-ink outline-none placeholder:text-ink-muted"
                        />
                        <span aria-hidden="true" className="my-2 w-px shrink-0 bg-line" />
                        <select
                          aria-label={`${field.label} unit`}
                          value={String(unitIndex[field.key] ?? 0)}
                          onChange={(event) =>
                            updateUnit(field.key, Number(event.target.value))
                          }
                          className="shrink-0 bg-transparent px-2.5 py-2.5 font-mono text-[13px] text-ink-soft outline-none"
                        >
                          {field.units.map((option, index) => (
                            <option key={option.label} value={index}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <p className="min-h-4 font-mono text-[11px] leading-4 text-ink-muted">
                        {preview ?? field.hint ?? ""}
                      </p>
                    </div>
                  );
                })}

                {spec.select && (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor={`calc-${spec.id}-${spec.select.key}`}
                      className="text-[13px] font-medium text-ink"
                    >
                      {spec.select.label}
                    </label>
                    <select
                      id={`calc-${spec.id}-${spec.select.key}`}
                      value={mode}
                      onChange={(event) => {
                        setMode(event.target.value);
                        setOutcome(null);
                      }}
                      className="rounded-xl border border-field-line bg-panel px-3 py-2.5 text-sm text-ink transition-[border-color,box-shadow] duration-200 focus:border-accent focus:ring-[3px] focus:ring-accent/20 focus:outline-none"
                    >
                      {spec.select.options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
                <Button type="submit">
                  <Sigma aria-hidden="true" className="size-4" />
                  Calculate
                </Button>
                <Button type="button" variant="secondary" onClick={clear}>
                  Clear
                </Button>
                <p className="text-xs leading-5 text-ink-muted sm:ml-auto">
                  Units are converted to SI before the formula runs.
                </p>
              </div>
            </form>
          </CardBody>
        </Card>

        <section aria-label="Result panel" className="flex min-w-0 flex-col gap-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2.5">
            <h2 className="text-[13px] font-semibold tracking-tight text-ink">Result</h2>
            <span className="lr-label">SI units</span>
          </div>

          <div aria-live="polite" key={runId} className="animate-rise">
            <CalculatorResults outcome={outcome} />
          </div>
        </section>
      </div>
    </div>
  );

}
