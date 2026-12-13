/**
 * Shared result shapes for the deterministic calculator engine.
 *
 * Every calculator returns a `CalcOutcome` rather than throwing: a student
 * typing 0 Ω should get an explanation, not a crashed page. Nothing in
 * `lib/calc` performs I/O or calls a model — it is plain arithmetic.
 */

/** One computed quantity, ready to render. */
export type CalcValue = {
  /** Symbol as used in the formula, e.g. "V", "R_eq", "X_C". */
  symbol: string;
  /** Human-readable name, e.g. "Voltage". */
  label: string;
  /** The value in SI base units. */
  value: number;
  /** SI base unit, e.g. "V", "Ω", "F". */
  unit: string;
  /** Display string with an engineering prefix, e.g. "4.7 kΩ". */
  formatted: string;
};

/** One line of working, so the student can check the method, not just the answer. */
export type CalcStep = {
  label: string;
  formula: string;
  substitution: string;
  result: string;
};

export type CalcSuccess = {
  ok: true;
  outputs: CalcValue[];
  steps: CalcStep[];
  notes: string[];
  /**
   * Symbol of the quantity that answers the question, when it is not simply the
   * first output.
   *
   * Ohm's law derives a different pair depending on what the student supplied,
   * so the headline result cannot be a fixed position in `outputs`. The engine
   * names the derived quantity here; the interface falls back to `outputs[0]`
   * when it is absent.
   */
  primary?: string;
};

export type CalcFailure = {
  ok: false;
  errors: string[];
};

export type CalcOutcome = CalcSuccess | CalcFailure;

/** Convenience constructor for a failure outcome. */
export function fail(...errors: string[]): CalcFailure {
  return { ok: false, errors };
}
