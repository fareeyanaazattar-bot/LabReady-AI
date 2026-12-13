"use client";

import { useState } from "react";
import { Calculator, Plus, Sigma, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { FormulaBlock } from "@/lib/experiments";
import { defaultMode, getCalculator, runCalculator, type EngineRun } from "@/lib/report/calc-bridge";
import {
  addCalculationLine,
  appendEngineLines,
  isBlankLine,
  removeCalculationLine,
  updateCalculationLine,
} from "@/lib/report/draft";
import type { ReportDraft } from "@/lib/report/types";

/**
 * The calculations section.
 *
 * Two ways to put working into a report, and they are kept visibly distinct:
 *
 * - **Your working.** Three free-text lines per step — formula, substitution,
 *   result — because a lab record is written by hand and not every calculation
 *   is one of the six tools.
 * - **Engine working.** Pick a calculator, type values, press run: the same
 *   `spec.solve` the calculator page calls produces the formula, the
 *   substitution and the answer, which are inserted into the report marked
 *   *computed*. A computed result is never presented as a measurement.
 */

export function CalculationEditor({
  draft,
  onDraft,
  formulas = [],
}: {
  draft: ReportDraft;
  onDraft: (next: ReportDraft) => void;
  formulas?: readonly FormulaBlock[];
}) {
  const [calculatorId, setCalculatorId] = useState("ohms-law");
  const [raw, setRaw] = useState<Record<string, string>>({});
  const [unitIndices, setUnitIndices] = useState<Record<string, number>>({});
  const [mode, setMode] = useState(() => defaultMode("ohms-law"));
  const [result, setResult] = useState<EngineRun | null>(null);

  const spec = getCalculator(calculatorId);

  function chooseCalculator(id: string) {
    setCalculatorId(id);
    setRaw({});
    setUnitIndices({});
    setMode(defaultMode(id));
    setResult(null);
  }

  function run() {
    const outcome = runCalculator(calculatorId, raw, unitIndices, mode);
    setResult(outcome);

    if (outcome.ok) {
      onDraft(appendEngineLines(draft, outcome.calculatorName, outcome.steps));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {formulas.length > 0 && (
        <details className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5">
          <summary className="cursor-pointer text-[12px] font-medium text-ink-soft">
            Reference formulas from the experiment guide
          </summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {formulas.map((formula) => (
              <li key={formula.caption} className="text-[12px] leading-5">
                <span className="font-mono text-ink">{formula.expression}</span>
                <span className="text-ink-muted"> — {formula.caption}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-5 text-ink-muted">
            Reference only. Copy a formula into your own working if it is the one you
            used.
          </p>
        </details>
      )}

      {/* Your own working ------------------------------------------------ */}
      <div className="flex flex-col gap-2">
        <p className="lr-label">Your working</p>

        {draft.calculations.filter((line) => line.source === "student").length === 0 && (
          <p className="rounded-lg border border-dashed border-line px-3 py-3 text-xs leading-5 text-ink-muted">
            No calculation lines yet. Add one, or run the calculator engine below.
          </p>
        )}

        <ul className="flex flex-col gap-2">
          {draft.calculations
            .filter((line) => line.source === "student")
            .map((line) => (
              <li key={line.id} className="rounded-xl border border-line bg-panel p-2.5">
                <div className="grid gap-1.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={line.expression}
                    aria-label="Formula"
                    placeholder="I = V / R"
                    onChange={(event) =>
                      onDraft(
                        updateCalculationLine(draft, line.id, {
                          expression: event.target.value,
                        }),
                      )
                    }
                    className="h-9 w-full rounded-lg border border-field-line bg-panel px-2.5 font-mono text-[12px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-accent focus:ring-[3px] focus:ring-accent/20"
                  />
                  <input
                    type="text"
                    value={line.substitution}
                    aria-label="Substitution"
                    placeholder="= 12 V / 4.7 kΩ"
                    onChange={(event) =>
                      onDraft(
                        updateCalculationLine(draft, line.id, {
                          substitution: event.target.value,
                        }),
                      )
                    }
                    className="h-9 w-full rounded-lg border border-field-line bg-panel px-2.5 font-mono text-[12px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-accent focus:ring-[3px] focus:ring-accent/20"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={line.result}
                      aria-label="Result"
                      placeholder="= 2.553 mA"
                      onChange={(event) =>
                        onDraft(
                          updateCalculationLine(draft, line.id, {
                            result: event.target.value,
                          }),
                        )
                      }
                      className="h-9 w-full rounded-lg border border-field-line bg-panel px-2.5 font-mono text-[12px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-accent focus:ring-[3px] focus:ring-accent/20"
                    />
                    <button
                      type="button"
                      onClick={() => onDraft(removeCalculationLine(draft, line.id))}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-2 hover:text-danger-ink"
                    >
                      <Trash2 aria-hidden="true" className="size-3.5" />
                      <span className="sr-only">
                        Remove calculation {line.expression || "line"}
                      </span>
                    </button>
                  </div>
                </div>
              </li>
            ))}
        </ul>

        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onDraft(addCalculationLine(draft))}
          >
            <Plus aria-hidden="true" className="size-3.5" />
            Calculation line
          </Button>
        </div>
      </div>

      {/* Engine ---------------------------------------------------------- */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-line bg-surface-2/60 p-3.5">
        <p className="lr-label flex items-center gap-1.5">
          <Calculator aria-hidden="true" className="size-3.5 text-teal-strong" />
          Run a calculator
        </p>
        <p className="text-[11px] leading-5 text-ink-muted">
          Uses the same tested engine as the Electrical Calculator. The lines it adds are
          marked <span className="font-medium text-ink-soft">computed</span> — they are
          worked examples, not measurements.
        </p>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="report-calculator" className="lr-label">
            Calculator
          </label>
          <select
            id="report-calculator"
            value={calculatorId}
            onChange={(event) => chooseCalculator(event.target.value)}
            className="h-9 w-full rounded-lg border border-field-line bg-panel px-2.5 text-[13px] text-ink outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-[3px] focus:ring-accent/20"
          >
            {[
              { id: "ohms-law", name: "Ohm's Law & Power" },
              { id: "resistor-network", name: "Resistor Networks" },
              { id: "voltage-divider", name: "Voltage Divider" },
              { id: "rc-timing", name: "RC Time Constant" },
              { id: "capacitive-reactance", name: "Capacitive Reactance" },
              { id: "inductive-reactance", name: "Inductive Reactance" },
            ].map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        </div>

        {spec.select && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="report-mode" className="lr-label">
              {spec.select.label}
            </label>
            <select
              id="report-mode"
              value={mode}
              onChange={(event) => setMode(event.target.value)}
              className="h-9 w-full rounded-lg border border-field-line bg-panel px-2.5 text-[13px] text-ink outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-[3px] focus:ring-accent/20"
            >
              {spec.select.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {spec.fields.map((field) => (
            <div key={field.key} className="flex flex-col gap-1">
              <label htmlFor={`report-field-${field.key}`} className="lr-label">
                {field.label}
                {field.required ? "" : " (optional)"}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id={`report-field-${field.key}`}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={raw[field.key] ?? ""}
                  onChange={(event) =>
                    setRaw((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                  className="h-9 min-w-0 flex-1 rounded-lg border border-field-line bg-panel px-2.5 font-mono text-[12px] text-ink outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-[3px] focus:ring-accent/20"
                />
                <select
                  aria-label={`Unit for ${field.label}`}
                  value={unitIndices[field.key] ?? 0}
                  onChange={(event) =>
                    setUnitIndices((current) => ({
                      ...current,
                      [field.key]: Number(event.target.value),
                    }))
                  }
                  className="h-9 w-16 shrink-0 rounded-lg border border-field-line bg-panel px-1.5 font-mono text-[12px] text-ink outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-[3px] focus:ring-accent/20"
                >
                  {field.units.map((unit, index) => (
                    <option key={unit.label} value={index}>
                      {unit.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" onClick={run}>
            <Sigma aria-hidden="true" className="size-3.5" />
            Run and add
          </Button>

          {result && !result.ok && (
            <p aria-live="polite" className="text-[11px] leading-5 text-danger-ink">
              {result.errors[0]}
            </p>
          )}
          {result?.ok && (
            <p aria-live="polite" className="flex items-center gap-2 text-[11px] text-ink-soft">
              <Badge tone="teal">computed</Badge>
              <span className="font-mono">{result.summary}</span>
            </p>
          )}
        </div>
      </div>

      {draft.calculations.some((line) => !isBlankLine(line)) && (
        <p className="text-[11px] leading-5 text-ink-muted">
          Calculations print in the order listed. Nothing here is measured data.
        </p>
      )}
    </div>
  );
}
