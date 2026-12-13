import { coerceFormValues } from "@/lib/calc/inputs";
import { CALCULATORS, getCalculator } from "@/lib/calc/registry";
import type { CalcStep } from "@/lib/calc/types";

/**
 * The report's bridge to the tested calculator engine.
 *
 * The report does not contain a second copy of any formula: when a student asks
 * for a calculation, the same `spec.solve` the calculator page calls runs here,
 * with the same `coerceFormValues` scaling units to SI. A number that appears in
 * a report therefore has exactly one provenance.
 *
 * The lines it returns are marked computed, and the report prints them as
 * computed. They are not observations and never claim to be.
 */

export type EngineRun =
  | {
      ok: true;
      calculatorId: string;
      calculatorName: string;
      steps: CalcStep[];
      /** The headline answer, e.g. "I = 2.553 mA". */
      summary: string;
    }
  | { ok: false; errors: string[] };

export const REPORT_CALCULATORS = CALCULATORS;

/** Re-exported so the editor imports one module for everything engine-related. */
export { getCalculator };

/** The mode a spec's select should start in, or "" when it has none. */
export function defaultMode(calculatorId: string): string {
  return getCalculator(calculatorId).select?.defaultValue ?? "";
}

export function runCalculator(
  calculatorId: string,
  raw: Record<string, string>,
  unitIndices: Record<string, number>,
  mode = defaultMode(calculatorId),
): EngineRun {
  const spec = getCalculator(calculatorId);
  const coerced = coerceFormValues(spec, raw, unitIndices, mode);
  if (!coerced.ok) return { ok: false, errors: coerced.errors };

  const outcome = spec.solve(coerced.values, coerced.options);
  if (!outcome.ok) return { ok: false, errors: outcome.errors };

  const primary =
    outcome.outputs.find((output) => output.symbol === outcome.primary) ?? outcome.outputs[0];

  return {
    ok: true,
    calculatorId: spec.id,
    calculatorName: spec.name,
    steps: outcome.steps,
    summary: `${primary.symbol} = ${primary.formatted}`,
  };
}
