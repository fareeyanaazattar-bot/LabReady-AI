import { parseNumericInput } from "./format";
import type { CalcOptions, CalcValues, CalculatorSpec, FieldSpec } from "./registry";
import type { UnitOption } from "./units";

/**
 * Turning a filled-in form into engine input.
 *
 * This is the only logic between the student's typing and the tested
 * arithmetic, so it lives here as a pure function and is covered by the test
 * suite: units are scaled to SI, blank optional fields become `null`, and
 * anything unusable comes back as an explanation rather than a number.
 */

export type CoercedForm =
  | { ok: true; values: CalcValues; options: CalcOptions }
  | { ok: false; errors: string[] };

/** The unit a field is currently set to, falling back to its first option. */
export function unitFor(field: FieldSpec, unitIndex: Record<string, number>): UnitOption {
  return field.units[unitIndex[field.key] ?? 0] ?? field.units[0];
}

/** The SI unit for a field, used to show what the engine actually receives. */
export function baseUnit(field: FieldSpec): string {
  return field.units.find((unit) => unit.scale === 1)?.label ?? field.units[0].label;
}

export function coerceFormValues(
  spec: CalculatorSpec,
  raw: Record<string, string>,
  unitIndex: Record<string, number>,
  mode: string,
): CoercedForm {
  const values: CalcValues = {};
  const missing: string[] = [];

  for (const field of spec.fields) {
    const text = (raw[field.key] ?? "").trim();

    if (text === "") {
      values[field.key] = null;
      if (field.required) missing.push(field.label);
      continue;
    }

    const parsed = parseNumericInput(text);
    if (parsed === null) {
      return {
        ok: false,
        errors: [`${field.label} must be a number — “${text}” is not.`],
      };
    }

    values[field.key] = parsed * unitFor(field, unitIndex).scale;
  }

  if (missing.length > 0) {
    return {
      ok: false,
      errors: [`Enter ${missing.join(" and ")} before calculating.`],
    };
  }

  const options: CalcOptions = spec.select ? { [spec.select.key]: mode } : {};
  return { ok: true, values, options };
}
