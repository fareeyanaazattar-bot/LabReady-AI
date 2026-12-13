import type { CalcOutcome } from "./types";
import { solveOhmsLaw } from "./ohms-law";
import {
  capacitiveReactance,
  equivalentResistance,
  inductiveReactance,
  rcTiming,
  voltageDivider,
} from "./circuits";
import {
  CAPACITANCE_UNITS,
  CURRENT_UNITS,
  FREQUENCY_UNITS,
  INDUCTANCE_UNITS,
  POWER_UNITS,
  RESISTANCE_UNITS,
  VOLTAGE_UNITS,
  type UnitOption,
} from "./units";

/**
 * Declarative catalogue of the calculators.
 *
 * The UI is generic: it renders whatever `fields` and `select` a spec declares
 * and hands the parsed SI values to `solve`. Adding a calculator therefore
 * means adding one entry here plus a tested function in the engine — no UI work.
 */

export type FieldSpec = {
  key: string;
  label: string;
  /** Symbol shown in the formula, e.g. "R₁". */
  symbol: string;
  units: readonly UnitOption[];
  required?: boolean;
  hint?: string;
};

export type SelectSpec = {
  key: string;
  label: string;
  options: readonly { value: string; label: string }[];
  defaultValue: string;
};

export type CalcValues = Record<string, number | null>;
export type CalcOptions = Record<string, string>;

export type CalculatorSpec = {
  id: string;
  name: string;
  /** One line shown in the calculator picker. */
  summary: string;
  fields: FieldSpec[];
  select?: SelectSpec;
  solve: (values: CalcValues, options: CalcOptions) => CalcOutcome;
};

function present(values: CalcValues, keys: string[]): number[] {
  return keys
    .map((key) => values[key])
    .filter((value): value is number => typeof value === "number");
}

export const CALCULATORS: readonly CalculatorSpec[] = [
  {
    id: "ohms-law",
    name: "Ohm's Law & Power",
    summary: "Any two of V, I, R, P — the other two are derived.",
    fields: [
      {
        key: "voltage",
        label: "Voltage",
        symbol: "V",
        units: VOLTAGE_UNITS,
        hint: "Leave blank if unknown",
      },
      {
        key: "current",
        label: "Current",
        symbol: "I",
        units: CURRENT_UNITS,
        hint: "Leave blank if unknown",
      },
      {
        key: "resistance",
        label: "Resistance",
        symbol: "R",
        units: RESISTANCE_UNITS,
        hint: "Leave blank if unknown",
      },
      {
        key: "power",
        label: "Power",
        symbol: "P",
        units: POWER_UNITS,
        hint: "Leave blank if unknown",
      },
    ],
    solve: (values) =>
      solveOhmsLaw({
        voltage: values.voltage,
        current: values.current,
        resistance: values.resistance,
        power: values.power,
      }),
  },
  {
    id: "resistor-network",
    name: "Resistor Networks",
    summary: "Equivalent resistance of resistors in series or parallel.",
    fields: [
      {
        key: "r1",
        label: "Resistor 1",
        symbol: "R₁",
        units: RESISTANCE_UNITS,
        required: true,
        hint: "Enter at least two resistors",
      },
      // R₂ is optional like R₃–R₅: a network of R₁ and R₃ is a real question.
      { key: "r2", label: "Resistor 2", symbol: "R₂", units: RESISTANCE_UNITS, hint: "Optional" },
      { key: "r3", label: "Resistor 3", symbol: "R₃", units: RESISTANCE_UNITS, hint: "Optional" },
      { key: "r4", label: "Resistor 4", symbol: "R₄", units: RESISTANCE_UNITS, hint: "Optional" },
      { key: "r5", label: "Resistor 5", symbol: "R₅", units: RESISTANCE_UNITS, hint: "Optional" },
    ],
    select: {
      key: "mode",
      label: "Connection",
      options: [
        { value: "series", label: "Series" },
        { value: "parallel", label: "Parallel" },
      ],
      defaultValue: "series",
    },
    solve: (values, options) =>
      equivalentResistance({
        resistances: present(values, ["r1", "r2", "r3", "r4", "r5"]),
        mode: options.mode === "parallel" ? "parallel" : "series",
      }),
  },
  {
    id: "voltage-divider",
    name: "Voltage Divider",
    summary: "Output voltage of a two-resistor divider, with power in each resistor.",
    fields: [
      { key: "supplyVoltage", label: "Supply voltage", symbol: "V_in", units: VOLTAGE_UNITS, required: true },
      { key: "r1", label: "Upper resistor", symbol: "R₁", units: RESISTANCE_UNITS, required: true },
      { key: "r2", label: "Lower resistor", symbol: "R₂", units: RESISTANCE_UNITS, required: true },
    ],
    solve: (values) =>
      voltageDivider({
        supplyVoltage: values.supplyVoltage ?? Number.NaN,
        r1: values.r1 ?? Number.NaN,
        r2: values.r2 ?? Number.NaN,
      }),
  },
  {
    id: "rc-timing",
    name: "RC Time Constant",
    summary: "τ, cutoff frequency, and charge time for an RC network.",
    fields: [
      { key: "resistance", label: "Resistance", symbol: "R", units: RESISTANCE_UNITS, required: true },
      { key: "capacitance", label: "Capacitance", symbol: "C", units: CAPACITANCE_UNITS, required: true },
    ],
    solve: (values) =>
      rcTiming({
        resistance: values.resistance ?? Number.NaN,
        capacitance: values.capacitance ?? Number.NaN,
      }),
  },
  {
    id: "capacitive-reactance",
    name: "Capacitive Reactance",
    summary: "X_C for a capacitor at a given frequency.",
    fields: [
      { key: "frequency", label: "Frequency", symbol: "f", units: FREQUENCY_UNITS, required: true },
      { key: "capacitance", label: "Capacitance", symbol: "C", units: CAPACITANCE_UNITS, required: true },
    ],
    solve: (values) =>
      capacitiveReactance({
        frequency: values.frequency ?? Number.NaN,
        capacitance: values.capacitance ?? Number.NaN,
      }),
  },
  {
    id: "inductive-reactance",
    name: "Inductive Reactance",
    summary: "X_L for an inductor at a given frequency.",
    fields: [
      { key: "frequency", label: "Frequency", symbol: "f", units: FREQUENCY_UNITS, required: true },
      { key: "inductance", label: "Inductance", symbol: "L", units: INDUCTANCE_UNITS, required: true },
    ],
    solve: (values) =>
      inductiveReactance({
        frequency: values.frequency ?? Number.NaN,
        inductance: values.inductance ?? Number.NaN,
      }),
  },
];

export const DEFAULT_CALCULATOR_ID = CALCULATORS[0].id;

export function getCalculator(id: string): CalculatorSpec {
  return CALCULATORS.find((calculator) => calculator.id === id) ?? CALCULATORS[0];
}
