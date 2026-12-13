import { renderToStaticMarkup } from "react-dom/server";

import { CalculatorWorkbench } from "@/components/calculator/calculator-workbench";
import { coerceFormValues } from "@/lib/calc/inputs";
import { CALCULATORS, getCalculator } from "@/lib/calc/registry";

import { describe, expect, it } from "../support/harness";

/**
 * React-layer regression tests for the calculator form.
 *
 * The workbench is rendered with `react-dom/server`, so these assert on the
 * form the student actually receives: which fields carry a required marker,
 * how many inputs each calculator exposes, and that the marker agrees with what
 * `coerceFormValues` refuses to submit. Interaction (typing, pressing Calculate)
 * needs a DOM and is not covered here — see docs/PHASE-1-AUDIT.md §8.
 */

function decode(html: string): string {
  return html
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function render(initialCalculatorId?: string): string {
  return decode(renderToStaticMarkup(<CalculatorWorkbench initialCalculatorId={initialCalculatorId} />));
}

/** Field labels the form marks required, read out of the rendered markup. */
function requiredLabels(html: string): string[] {
  return [...html.matchAll(/([^<>]+)<span class="sr-only"> \(required\)<\/span>/g)].map(
    (match) => match[1].trim(),
  );
}

/** The labels `coerceFormValues` refuses an empty form for. */
function refusedLabels(specId: string): string[] {
  const spec = getCalculator(specId);
  const coerced = coerceFormValues(spec, {}, {}, spec.select?.defaultValue ?? "");
  if (coerced.ok) return [];
  const [, list = ""] = /^Enter (.+) before calculating\.$/.exec(coerced.errors[0]) ?? [];
  return list.split(" and ").map((label) => label.trim());
}

describe("CalculatorWorkbench — resistor networks and optional fields", () => {
  it("marks R1 required and leaves R2 optional", () => {
    const html = render("resistor-network");

    expect(requiredLabels(html)).toEqual(["Resistor 1"]);
    expect(html).toContain("Resistor 2");
    expect(html).toContain("Optional");
  });

  it("accepts R1 + R3 without R2 through the form's own coercion", () => {
    // What the form does with a filled R1 and R3 and an untouched R2: the blank
    // becomes `null`, not zero, and the engine solves the two-resistor network.
    const spec = getCalculator("resistor-network");
    const coerced = coerceFormValues(spec, { r1: "100", r3: "470" }, {}, "series");

    expect(coerced.ok).toBe(true);
    if (!coerced.ok) return;

    expect(coerced.values.r2).toBeNull();
    const outcome = spec.solve(coerced.values, coerced.options);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.outputs[0].formatted).toBe("570 Ω");
  });

  it("still refuses a network with only one resistor", () => {
    const spec = getCalculator("resistor-network");
    const coerced = coerceFormValues(spec, { r1: "100" }, {}, "series");
    expect(coerced.ok).toBe(true);
    if (!coerced.ok) return;

    const outcome = spec.solve(coerced.values, coerced.options);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.errors[0]).toContain("at least two resistors");
  });

  it("refuses an empty required field with a message naming it", () => {
    const spec = getCalculator("resistor-network");
    const coerced = coerceFormValues(spec, { r2: "220" }, {}, "series");

    expect(coerced.ok).toBe(false);
    if (coerced.ok) return;
    expect(coerced.errors[0]).toBe("Enter Resistor 1 before calculating.");
  });
});

describe("CalculatorWorkbench — required markers match validation", () => {
  for (const spec of CALCULATORS) {
    it(`agrees with coerceFormValues for ${spec.name}`, () => {
      const html = render(spec.id);

      // The rendered asterisks and the fields validation refuses an empty form
      // for are two independent code paths; they must name the same fields.
      expect(requiredLabels(html)).toEqual(refusedLabels(spec.id));
    });

    it(`renders one input per declared field for ${spec.name}`, () => {
      const html = render(spec.id);
      const inputs = html.match(/<input\b/g) ?? [];

      expect(inputs).toHaveLength(spec.fields.length);
    });
  }
});

describe("CalculatorWorkbench — preserved behaviour", () => {
  it("opens on Ohm's law and lists all six calculators", () => {
    const html = render();

    expect(html).toContain("Ohm's Law &amp; Power".replace("&amp;", "&"));
    for (const spec of CALCULATORS) {
      expect(html).toContain(spec.name);
    }
    expect(requiredLabels(html)).toEqual([]);
  });

  it("offers Calculate and Clear, and states that units are converted", () => {
    const html = render();

    expect(html).toContain("Calculate");
    expect(html).toContain("Clear");
    expect(html).toContain("Units are converted to SI before the formula runs.");
    expect(html).toContain("Nothing calculated yet");
  });

  it("shows the deterministic badge rather than implying a model is used", () => {
    const html = render();
    expect(html).toContain("Deterministic");
  });

  it("renders every calculator's fields with a unit selector", () => {
    for (const spec of CALCULATORS) {
      const html = render(spec.id);
      const selects = html.match(/<select\b/g) ?? [];
      const expected = spec.fields.length + (spec.select ? 1 : 0);
      expect(selects).toHaveLength(expected);
    }
  });
});
