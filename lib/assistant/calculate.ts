import { CALCULATORS, type CalcOptions, type CalcValues, type CalculatorSpec } from "@/lib/calc/registry";
import type { CalcOutcome } from "@/lib/calc/types";

import { groupQuantities, type ParsedQuantity } from "./quantities";
import type { QuantityKind } from "./types";

/**
 * Turning a typed question into a call on the real calculator engine.
 *
 * The assistant owns no arithmetic. It works out which quantities the student
 * supplied, picks the calculator whose fields they satisfy, and hands them to
 * `spec.solve` — the same function the calculator page calls. A number in an
 * answer therefore has exactly one provenance, and it is the engine's.
 *
 * Two consequences worth stating, because they are the reason this design was
 * chosen over a shortcut:
 *
 * - Nothing here is a worked example. Change the inputs and the answer changes,
 *   which is what the suite checks.
 * - When the engine refuses ("Resistance must be greater than 0 Ω"), the
 *   assistant shows that sentence. It does not soften it or compute anyway.
 */

export type CalculationPlan = {
  spec: CalculatorSpec;
  values: CalcValues;
  options: CalcOptions;
  /** The quantities the plan consumed, for the "I used these" line. */
  used: readonly QuantityKind[];
  /** Quantities present in the question that this calculator did not use. */
  unused: readonly ParsedQuantity[];
};

export type CalculationRun =
  | { ok: true; plan: CalculationPlan; outcome: Extract<CalcOutcome, { ok: true }> }
  | {
      ok: false;
      /** `no-plan` means the quantities do not fit any calculator. */
      reason: "no-plan" | "engine-refused";
      message: string;
      plan?: CalculationPlan;
    };

function firstValue(grouped: Partial<Record<QuantityKind, number[]>>, kind: QuantityKind): number | undefined {
  return grouped[kind]?.[0];
}

/** Which calculator, if any, can be fed exactly what the student supplied. */
function candidatePlans(
  text: string,
  quantities: readonly ParsedQuantity[],
): CalculationPlan[] {
  const grouped = groupQuantities(quantities);
  const plans: CalculationPlan[] = [];

  const ohms = CALCULATORS.find((spec) => spec.id === "ohms-law");
  const voltage = firstValue(grouped, "voltage");
  const current = firstValue(grouped, "current");
  const resistance = firstValue(grouped, "resistance");
  const power = firstValue(grouped, "power");

  if (ohms) {
    const values: CalcValues = {};
    const used: QuantityKind[] = [];
    if (voltage !== undefined) {
      values.voltage = voltage;
      used.push("voltage");
    }
    if (current !== undefined) {
      values.current = current;
      used.push("current");
    }
    if (resistance !== undefined) {
      values.resistance = resistance;
      used.push("resistance");
    }
    if (power !== undefined) {
      values.power = power;
      used.push("power");
    }

    // Ohm's law needs two of the four; one is not a question it can answer.
    if (used.length >= 2) {
      plans.push({ spec: ohms, values, options: {}, used, unused: [] });
    }
  }

  const resistances = grouped.resistance ?? [];
  const network = CALCULATORS.find((spec) => spec.id === "resistor-network");
  if (network && resistances.length >= 2) {
    const mode = /parallel/i.test(text) ? "parallel" : "series";
    const values: CalcValues = {};
    resistances.slice(0, 5).forEach((value, index) => {
      values[`r${index + 1}`] = value;
    });

    plans.push({
      spec: network,
      values,
      options: { mode },
      used: ["resistance"],
      unused: quantities.filter((quantity) => quantity.kind !== "resistance"),
    });
  }

  const divider = CALCULATORS.find((spec) => spec.id === "voltage-divider");
  if (divider && voltage !== undefined && resistances.length >= 2) {
    plans.push({
      spec: divider,
      values: { supplyVoltage: voltage, r1: resistances[0], r2: resistances[1] },
      options: {},
      used: ["voltage", "resistance"],
      unused: quantities.filter(
        (quantity) =>
          quantity.kind !== "voltage" && quantity.kind !== "resistance",
      ),
    });
  }

  const capacitance = firstValue(grouped, "capacitance");
  const inductance = firstValue(grouped, "inductance");
  const frequency = firstValue(grouped, "frequency");

  const rc = CALCULATORS.find((spec) => spec.id === "rc-timing");
  if (rc && resistance !== undefined && capacitance !== undefined) {
    plans.push({
      spec: rc,
      values: { resistance, capacitance },
      options: {},
      used: ["resistance", "capacitance"],
      unused: quantities.filter(
        (quantity) =>
          quantity.kind !== "resistance" && quantity.kind !== "capacitance",
      ),
    });
  }

  const capacitive = CALCULATORS.find((spec) => spec.id === "capacitive-reactance");
  if (capacitive && frequency !== undefined && capacitance !== undefined) {
    plans.push({
      spec: capacitive,
      values: { frequency, capacitance },
      options: {},
      used: ["frequency", "capacitance"],
      unused: quantities.filter(
        (quantity) =>
          quantity.kind !== "frequency" && quantity.kind !== "capacitance",
      ),
    });
  }

  const inductive = CALCULATORS.find((spec) => spec.id === "inductive-reactance");
  if (inductive && frequency !== undefined && inductance !== undefined) {
    plans.push({
      spec: inductive,
      values: { frequency, inductance },
      options: {},
      used: ["frequency", "inductance"],
      unused: quantities.filter(
        (quantity) =>
          quantity.kind !== "frequency" && quantity.kind !== "inductance",
      ),
    });
  }

  return plans;
}

/**
 * How many quantities a plan consumes, for ranking.
 *
 * One numeric field filled is one number the student supplied, which is exactly
 * the thing "12 V and two resistors" is asking us to prefer the divider for.
 */
function weight(plan: CalculationPlan): number {
  return Object.values(plan.values).filter((value) => typeof value === "number")
    .length;
}

/**
 * Rank the plans and take the best.
 *
 * Most quantities consumed wins, so 12 V with two resistors goes to the divider
 * rather than to Ohm's law with one of them ignored. Ties are broken by the
 * quantity the student named, then by declaration order — Ohm's law first,
 * because it is the one every other calculator is built on.
 */
function choosePlan(
  plans: readonly CalculationPlan[],
  target?: QuantityKind,
): CalculationPlan | undefined {
  if (plans.length === 0) return undefined;

  const targetSymbols: Record<QuantityKind, readonly string[]> = {
    voltage: ["V", "V_out"],
    current: ["I", "I_C", "I_Z", "i_L"],
    resistance: ["R", "R_eq", "X_C", "X_L"],
    power: ["P", "P_total"],
    capacitance: [],
    inductance: [],
    frequency: ["f_c"],
    time: ["τ", "t₆₃", "t₉₉"],
  };

  const rank = (plan: CalculationPlan): number => {
    let score = weight(plan) * 10;
    if (target && plan.used.includes(target)) score += 3;
    return score;
  };

  const sorted = [...plans].sort((a, b) => rank(b) - rank(a));
  const best = sorted[0];

  // A tie on weight with no target: prefer the plan whose own answer symbol
  // matches what the student asked for, if anything does.
  if (target) {
    const symbols = targetSymbols[target];
    if (symbols.length > 0) {
      const named = sorted.find((plan) => rank(plan) === rank(best) && plan.used.includes(target));
      if (named) return named;
    }
  }

  return best;
}

/** Work out the plan and run it through the engine. */
export function calculate(
  text: string,
  quantities: readonly ParsedQuantity[],
  target?: QuantityKind,
): CalculationRun {
  const plan = choosePlan(candidatePlans(text, quantities), target);

  if (!plan) {
    return {
      ok: false,
      reason: "no-plan",
      message:
        "I could not match those quantities to one of the six calculators. Ohm's law needs two of voltage, current, resistance or power; the resistor network needs two resistances; the RC and reactance tools need a resistance or reactance with a frequency.",
    };
  }

  const outcome = plan.spec.solve(plan.values, plan.options);

  if (!outcome.ok) {
    return {
      ok: false,
      reason: "engine-refused",
      message: outcome.errors.join(" "),
      plan,
    };
  }

  return { ok: true, plan, outcome };
}

/**
 * Which output the answer should lead with.
 *
 * The engine names its own primary when it derives a pair, which is right for
 * "12 V across 4.7 kΩ". It is wrong when the student asked for something else
 * in that pair — "…and what is the power?" — so a named target wins when the
 * engine actually produced it.
 */
export function choosePrimary(
  outcome: Extract<CalcOutcome, { ok: true }>,
  target?: QuantityKind,
): string | undefined {
  if (!target) return outcome.primary;

  const symbols: Record<QuantityKind, readonly string[]> = {
    voltage: ["V", "V_out"],
    current: ["I", "I_C", "I_Z", "i_L"],
    resistance: ["R", "R_eq", "X_C", "X_L"],
    power: ["P", "P_total"],
    capacitance: [],
    inductance: [],
    frequency: ["f_c"],
    time: ["τ"],
  };

  const wanted = symbols[target];
  const found = outcome.outputs.find((output) => wanted.includes(output.symbol));

  return found ? found.symbol : outcome.primary;
}
