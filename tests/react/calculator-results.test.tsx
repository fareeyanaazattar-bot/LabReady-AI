import { renderToStaticMarkup } from "react-dom/server";

import { CalculatorResults } from "@/components/calculator/calculator-results";
import { solveOhmsLaw, type OhmsLawInput } from "@/lib/calc/ohms-law";
import { getCalculator } from "@/lib/calc/registry";
import type { CalcOutcome } from "@/lib/calc/types";

import { describe, expect, it } from "../support/harness";

/**
 * React-layer regression tests for the results panel.
 *
 * These render the real component with `react-dom/server` and assert on the
 * markup it produces. That is a genuine React render — the same code path Next
 * runs when it server-renders the page — so it covers the prop → JSX mapping
 * that the engine tests cannot see. What it does NOT cover is interaction:
 * typing, clicking, effects and event handlers need a DOM, and no DOM
 * implementation is installed (see docs/PHASE-1-AUDIT.md §8).
 */

/** React escapes these in text nodes; the assertions read prose, not markup. */
function decode(html: string): string {
  return html
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function render(outcome: CalcOutcome | null): string {
  return decode(renderToStaticMarkup(<CalculatorResults outcome={outcome} />));
}

function textsAfter(html: string, attribute: string): string[] {
  return [...html.matchAll(new RegExp(`${attribute}[^>]*>([^<]*)<`, "g"))].map(
    (match) => match[1].trim(),
  );
}

/** The single value in the highlighted hero block. */
function primaryOf(html: string): string | undefined {
  return textsAfter(html, "data-primary-result")[0];
}

/** The values in the smaller supporting cards. */
function supportingOf(html: string): string[] {
  return textsAfter(html, "data-supporting-result");
}

function okOutcome(outcome: CalcOutcome): Extract<CalcOutcome, { ok: true }> {
  if (!outcome.ok) throw new Error(`expected a result, got: ${outcome.errors.join("; ")}`);
  return outcome;
}

const MODES: { name: string; input: OhmsLawInput; primary: string }[] = [
  { name: "V and I derive R", input: { voltage: 12, current: 0.5 }, primary: "R" },
  { name: "V and R derive I", input: { voltage: 12, resistance: 4700 }, primary: "I" },
  { name: "V and P derive I", input: { voltage: 12, power: 6 }, primary: "I" },
  { name: "I and R derive V", input: { current: 0.5, resistance: 50 }, primary: "V" },
  { name: "I and P derive V", input: { current: 0.5, power: 5 }, primary: "V" },
  { name: "R and P derive V", input: { resistance: 10, power: 40 }, primary: "V" },
];

describe("CalculatorResults — Ohm's law headline", () => {
  for (const mode of MODES) {
    it(`highlights the computed quantity: ${mode.name}`, () => {
      const outcome = okOutcome(solveOhmsLaw(mode.input));
      const html = render(outcome);

      const expected = outcome.outputs.find((output) => output.symbol === mode.primary);
      expect(expected).toBeDefined();

      expect(primaryOf(html)).toBe(expected!.formatted);
    });

    it(`keeps the other three quantities visible: ${mode.name}`, () => {
      const outcome = okOutcome(solveOhmsLaw(mode.input));
      const html = render(outcome);

      const supporting = supportingOf(html);
      const others = outcome.outputs.filter((output) => output.symbol !== mode.primary);

      expect(supporting).toHaveLength(3);
      for (const output of others) {
        expect(supporting).toContain(output.formatted);
      }
    });

    it(`never promotes a supplied value to the headline: ${mode.name}`, () => {
      // The Phase 1 defect was that `outputs[0]` — always the voltage — was
      // highlighted, so a typed voltage was presented as though it were the
      // answer. Whenever the derived quantity is not the voltage, the headline
      // must therefore differ from the first output.
      const outcome = okOutcome(solveOhmsLaw(mode.input));
      const html = render(outcome);

      if (mode.primary !== "V") {
        expect(primaryOf(html)).not.toBe(outcome.outputs[0].formatted);
      }

      // And the headline must always be the quantity the engine named.
      expect(outcome.primary).toBe(mode.primary);
    });
  }

  it("reports the derived current for 12 V across 4.7 kΩ", () => {
    const outcome = okOutcome(solveOhmsLaw({ voltage: 12, resistance: 4700 }));
    const html = render(outcome);

    expect(primaryOf(html)).toBe("2.553 mA");
    expect(supportingOf(html)).toContain("12 V");
    expect(supportingOf(html)).toContain("4.7 kΩ");
  });
});

describe("CalculatorResults — calculators without a named primary", () => {
  it("falls back to the first output when the engine names none", () => {
    const spec = getCalculator("resistor-network");
    const outcome = okOutcome(spec.solve({ r1: 100, r2: 220 }, {}));
    const html = render(outcome);

    expect(outcome.primary).toBeUndefined();
    expect(primaryOf(html)).toBe(outcome.outputs[0].formatted);
  });
});

describe("CalculatorResults — states", () => {
  it("asks for input before anything is calculated", () => {
    const html = render(null);

    expect(html).toContain("Nothing calculated yet");
    expect(primaryOf(html)).toBeUndefined();
  });

  it("renders a refusal as an alert carrying the engine's reasons", () => {
    const outcome = solveOhmsLaw({});
    expect(outcome.ok).toBe(false);

    const html = render(outcome);
    expect(html).toContain('role="alert"');
    expect(html).toContain("These values cannot be used yet");
    expect(html).toContain("Enter two of voltage, current, resistance or power");
    expect(primaryOf(html)).toBeUndefined();
  });

  it("renders every working step with its formula and result", () => {
    const outcome = okOutcome(solveOhmsLaw({ voltage: 12, resistance: 4700 }));
    const html = render(outcome);

    for (const step of outcome.steps) {
      expect(html).toContain(step.formula);
      expect(html).toContain(step.substitution);
      expect(html).toContain(step.result);
    }
  });
});
