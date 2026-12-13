import type { CalcValue } from "./types";

/**
 * Number and unit presentation for the calculator.
 *
 * Engineering notation is the convention students read off lab equipment, so
 * 4700 Ω is shown as "4.7 kΩ" rather than "4700 Ω" or "4.7e3 Ω".
 */

const SI_PREFIXES: ReadonlyArray<{ exponent: number; symbol: string }> = [
  { exponent: 12, symbol: "T" },
  { exponent: 9, symbol: "G" },
  { exponent: 6, symbol: "M" },
  { exponent: 3, symbol: "k" },
  { exponent: 0, symbol: "" },
  { exponent: -3, symbol: "m" },
  { exponent: -6, symbol: "µ" },
  { exponent: -9, symbol: "n" },
  { exponent: -12, symbol: "p" },
];

/** Strip float noise: 4.700000000000001 -> "4.7". */
function trimNumber(value: number, significantDigits: number): string {
  const rounded = Number(value.toPrecision(significantDigits));
  if (!Number.isFinite(rounded)) return "—";
  if (rounded === 0) return "0";
  if (Math.abs(rounded) >= 1e-4 && Math.abs(rounded) < 1e7) {
    return rounded.toString();
  }
  return rounded.toExponential(2);
}

/**
 * Format a value in SI base units with the closest engineering prefix.
 *
 * `formatEngineering(4700, "Ω")` -> `"4.7 kΩ"`
 * `formatEngineering(0.000001, "F")` -> `"1 µF"`
 */
export function formatEngineering(
  value: number,
  unit: string,
  significantDigits = 4,
): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return `0 ${unit}`.trim();

  const magnitude = Math.abs(value);
  const chosen =
    SI_PREFIXES.find((prefix) => magnitude >= 10 ** prefix.exponent) ??
    SI_PREFIXES[SI_PREFIXES.length - 1];

  const scaled = value / 10 ** chosen.exponent;
  const text = trimNumber(scaled, significantDigits);
  return `${text} ${chosen.symbol}${unit}`.trim();
}

/**
 * Format a plain number with no unit prefix — used inside substitution strings
 * where the unit is already shown beside the formula.
 */
export function formatNumber(value: number, significantDigits = 6): string {
  if (!Number.isFinite(value)) return "—";
  return trimNumber(value, significantDigits);
}

/**
 * Parse a numeric form field. Returns null for anything that is not a finite
 * number, so the caller can report a precise error instead of computing NaN.
 */
export function parseNumericInput(raw: string): number | null {
  const text = raw.trim();
  if (text === "") return null;
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

/** Build a `CalcValue`, formatting it in one place so every card looks alike. */
export function makeValue(
  symbol: string,
  label: string,
  value: number,
  unit: string,
): CalcValue {
  return { symbol, label, value, unit, formatted: formatEngineering(value, unit) };
}
