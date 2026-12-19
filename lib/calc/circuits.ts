import type { CalcFailure, CalcOutcome, CalcStep } from "./types";
import { fail } from "./types";
import { formatEngineering, formatNumber, makeValue } from "./format";

/**
 * Passive-network calculators: equivalent resistance, resistive dividers,
 * RC timing, and reactance.
 *
 * Every function validates before it divides, so a student who types 0 Ω gets
 * a sentence explaining why, never Infinity or NaN.
 */

const fR = (value: number) => formatEngineering(value, "Ω");
const fV = (value: number) => formatEngineering(value, "V");
const fI = (value: number) => formatEngineering(value, "A");
const fP = (value: number) => formatEngineering(value, "W");
const fC = (value: number) => formatEngineering(value, "F");
const fL = (value: number) => formatEngineering(value, "H");
const fHz = (value: number) => formatEngineering(value, "Hz");
const fS = (value: number) => formatEngineering(value, "s");

function allPositive(values: readonly number[]): boolean {
  return values.every((value) => Number.isFinite(value) && value > 0);
}

/**
 * Refuse a result that double precision cannot represent.
 *
 * Without this guard two 1.8e308 Ω resistors in series sum to Infinity, which
 * formats as "—" and would be handed to the student as though it were an answer.
 */
function unrepresentable(quantity: string): CalcFailure {
  return fail(
    `${quantity} is too large or too small to represent, so the answer would not be meaningful. Use values closer to normal lab ranges.`,
  );
}

/** Return a refusal naming the first quantity that is not a finite number. */
function guardFinite(
  quantities: ReadonlyArray<readonly [string, number]>,
): CalcFailure | null {
  for (const [label, value] of quantities) {
    if (!Number.isFinite(value)) return unrepresentable(label);
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1. Equivalent resistance of a series or parallel network
// ---------------------------------------------------------------------------

export type ResistorNetworkInput = {
  resistances: readonly number[];
  mode: "series" | "parallel";
};

export function equivalentResistance(input: ResistorNetworkInput): CalcOutcome {
  const values = input.resistances;

  if (values.length < 2) {
    return fail("Enter at least two resistors — a single resistor has no equivalent to compute.");
  }
  if (!allPositive(values)) {
    return fail("Every resistance must be greater than 0 Ω.");
  }

  if (input.mode === "series") {
    const total = values.reduce((sum, value) => sum + value, 0);
    const overflow = guardFinite([["The series equivalent resistance", total]]);
    if (overflow) return overflow;

    const steps: CalcStep[] = [
      {
        label: "Series sum",
        formula: "R_eq = R₁ + R₂ + … + Rₙ",
        substitution: `R_eq = ${values.map(fR).join(" + ")}`,
        result: `R_eq = ${fR(total)}`,
      },
    ];

    return {
      ok: true,
      outputs: [
        makeValue("R_eq", "Equivalent resistance", total, "Ω"),
        makeValue("n", "Resistors in series", values.length, ""),
      ],
      steps,
      notes: [
        `In series the same current flows through every resistor in the chain, so the resistances simply add.`,
        `R_eq (${fR(total)}) is larger than the largest resistor in the chain.`,
      ],
    };
  }

  const reciprocalSum = values.reduce((sum, value) => sum + 1 / value, 0);
  const total = 1 / reciprocalSum;
  // A parallel network of positive resistors always has R_eq > 0, so a zero here
  // means the reciprocal sum overflowed rather than that the answer is 0 Ω.
  if (!Number.isFinite(total) || total <= 0) {
    return unrepresentable("The parallel equivalent resistance");
  }
  const smallest = Math.min(...values);

  const steps: CalcStep[] = [
    {
      label: "Reciprocal sum",
      formula: "1 / R_eq = 1/R₁ + 1/R₂ + … + 1/Rₙ",
      substitution: `1 / R_eq = ${values.map((value) => `1/${fR(value)}`).join(" + ")}`,
      result: `1 / R_eq = ${formatEngineering(reciprocalSum, "S")}`,
    },
    {
      label: "Equivalent resistance",
      formula: "R_eq = 1 / (1/R₁ + 1/R₂ + … + 1/Rₙ)",
      substitution: `R_eq = 1 ÷ ${formatEngineering(reciprocalSum, "S")}`,
      result: `R_eq = ${fR(total)}`,
    },
  ];

  return {
    ok: true,
    outputs: [
      makeValue("R_eq", "Equivalent resistance", total, "Ω"),
      makeValue("n", "Resistors in parallel", values.length, ""),
    ],
    steps,
    notes: [
      `In parallel every resistor sees the same voltage, so conductances add: G = 1/R.`,
      `R_eq (${fR(total)}) is smaller than the smallest resistor (${fR(smallest)}) — always true for parallel networks.`,
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. Resistive voltage divider
// ---------------------------------------------------------------------------

export type VoltageDividerInput = {
  supplyVoltage: number;
  r1: number;
  r2: number;
};

export function voltageDivider(input: VoltageDividerInput): CalcOutcome {
  const { supplyVoltage, r1, r2 } = input;

  if (!Number.isFinite(supplyVoltage)) {
    return fail("Supply voltage must be a number.");
  }
  if (!Number.isFinite(r1) || r1 <= 0) {
    return fail("R₁ must be greater than 0 Ω.");
  }
  if (!Number.isFinite(r2) || r2 <= 0) {
    return fail("R₂ must be greater than 0 Ω.");
  }

  const totalResistance = r1 + r2;
  const current = supplyVoltage / totalResistance;
  const vOut = supplyVoltage * (r2 / totalResistance);
  const totalPower = supplyVoltage * current;
  const powerR1 = current * current * r1;
  const powerR2 = current * current * r2;
  const ratio = (r2 / totalResistance) * 100;

  const overflow = guardFinite([
    ["The total resistance", totalResistance],
    ["The output voltage", vOut],
    ["The divider current", current],
    ["The total power", totalPower],
    ["The power in R₁", powerR1],
    ["The power in R₂", powerR2],
  ]);
  if (overflow) return overflow;

  const steps: CalcStep[] = [
    {
      label: "Divider ratio",
      formula: "V_out = V_in × R₂ / (R₁ + R₂)",
      substitution: `V_out = ${fV(supplyVoltage)} × ${fR(r2)} ÷ (${fR(r1)} + ${fR(r2)})`,
      result: `V_out = ${fV(vOut)}`,
    },
    {
      label: "Divider current",
      formula: "I = V_in / (R₁ + R₂)",
      substitution: `I = ${fV(supplyVoltage)} ÷ ${fR(totalResistance)}`,
      result: `I = ${fI(current)}`,
    },
    {
      label: "Total power",
      formula: "P = V_in × I",
      substitution: `P = ${fV(supplyVoltage)} × ${fI(current)}`,
      result: `P = ${fP(totalPower)}`,
    },
    {
      label: "Resistor powers",
      formula: "P_R1 = I² × R₁;  P_R2 = I² × R₂",
      substitution: `P_R1 = (${fI(current)})² × ${fR(r1)};  P_R2 = (${fI(current)})² × ${fR(r2)}`,
      result: `P_R1 = ${fP(powerR1)};  P_R2 = ${fP(powerR2)}`,
    },
    {
      label: "Power conservation",
      formula: "P_R1 + P_R2 = P_total",
      substitution: `${fP(powerR1)} + ${fP(powerR2)} = ${fP(totalPower)}`,
      result: `P_R1 + P_R2 = ${fP(powerR1 + powerR2)}`,
    },
  ];

  return {
    ok: true,
    outputs: [
      makeValue("V_out", "Output voltage", vOut, "V"),
      makeValue("I", "Divider current", current, "A"),
      makeValue("R_total", "Total resistance", totalResistance, "Ω"),
      makeValue("P_total", "Total power", totalPower, "W"),
      makeValue("P_R1", "Power in R₁", powerR1, "W"),
      makeValue("P_R2", "Power in R₂", powerR2, "W"),
    ],
    steps,
    notes: [
      `R₂ taps off ${formatNumber(ratio, 4)} % of the supply, so V_out follows R₂ while R₁ and R₂ stay fixed.`,
      "This is the unloaded divider model. If a load R_L is connected, it must be included in the circuit as R₂ ∥ R_L; the present control set does not model a load.",
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. RC charge / discharge timing
// ---------------------------------------------------------------------------

export type RcTimingInput = {
  resistance: number;
  capacitance: number;
};

export function rcTiming(input: RcTimingInput): CalcOutcome {
  const { resistance, capacitance } = input;

  if (!Number.isFinite(resistance) || resistance <= 0) {
    return fail("Resistance must be greater than 0 Ω.");
  }
  if (!Number.isFinite(capacitance) || capacitance <= 0) {
    return fail("Capacitance must be greater than 0 F.");
  }

  const tau = resistance * capacitance;
  const cutoff = 1 / (2 * Math.PI * tau);
  const timeTo63 = tau;
  const timeTo99 = 5 * tau;

  const overflow = guardFinite([
    ["The time constant", tau],
    ["The cutoff frequency", cutoff],
    ["The 5τ charge time", timeTo99],
  ]);
  if (overflow) return overflow;

  const steps: CalcStep[] = [
    {
      label: "Time constant",
      formula: "τ = R × C",
      substitution: `τ = ${fR(resistance)} × ${fC(capacitance)}`,
      result: `τ = ${fS(tau)}`,
    },
    {
      label: "Cutoff frequency",
      formula: "f_c = 1 / (2πτ)",
      substitution: `f_c = 1 ÷ (2π × ${fS(tau)})`,
      result: `f_c = ${fHz(cutoff)}`,
    },
    {
      label: "Charge to 63.2 %",
      formula: "t₆₃ = τ",
      substitution: `t₆₃ = ${fS(tau)}`,
      result: `t₆₃ = ${fS(timeTo63)}`,
    },
    {
      label: "Charge to ≈99.3 %",
      formula: "t₉₉ = 5τ",
      substitution: `t₉₉ = 5 × ${fS(tau)}`,
      result: `t₉₉ = ${fS(timeTo99)}`,
    },
  ];

  return {
    ok: true,
    outputs: [
      makeValue("τ", "Time constant", tau, "s"),
      makeValue("f_c", "Cutoff frequency", cutoff, "Hz"),
      makeValue("t₆₃", "Time to 63.2 %", timeTo63, "s"),
      makeValue("t₉₉", "Time to ≈99.3 %", timeTo99, "s"),
    ],
    steps,
    notes: [
      "One time constant charges the capacitor to 63.2 % of the supply; five time constants is the usual 'fully charged' rule of thumb.",
      "This assumes an ideal source with no series resistance beyond R itself.",
    ],
  };
}

// ---------------------------------------------------------------------------
// 4. Reactance
// ---------------------------------------------------------------------------

export type CapacitiveReactanceInput = {
  frequency: number;
  capacitance: number;
};

export function capacitiveReactance(input: CapacitiveReactanceInput): CalcOutcome {
  const { frequency, capacitance } = input;

  if (!Number.isFinite(frequency) || frequency <= 0) {
    return fail("Frequency must be greater than 0 Hz.");
  }
  if (!Number.isFinite(capacitance) || capacitance <= 0) {
    return fail("Capacitance must be greater than 0 F.");
  }

  const reactance = 1 / (2 * Math.PI * frequency * capacitance);
  const period = 1 / frequency;

  // A reactance is positive for any finite f and C, so 0 means the product
  // 2πfC overflowed rather than that the capacitor is a short circuit.
  if (!Number.isFinite(reactance) || reactance <= 0) {
    return unrepresentable("The capacitive reactance");
  }
  const overflow = guardFinite([["The period", period]]);
  if (overflow) return overflow;

  const steps: CalcStep[] = [
    {
      label: "Capacitive reactance",
      formula: "X_C = 1 / (2π f C)",
      substitution: `X_C = 1 ÷ (2π × ${fHz(frequency)} × ${fC(capacitance)})`,
      result: `X_C = ${fR(reactance)}`,
    },
    {
      label: "Period",
      formula: "T = 1 / f",
      substitution: `T = 1 ÷ ${fHz(frequency)}`,
      result: `T = ${fS(period)}`,
    },
  ];

  return {
    ok: true,
    outputs: [
      makeValue("X_C", "Capacitive reactance", reactance, "Ω"),
      makeValue("T", "Period", period, "s"),
    ],
    steps,
    notes: [
      "X_C falls as frequency rises — a capacitor blocks DC and passes high frequencies.",
      "Reactance is the magnitude of impedance; the current leads the voltage by 90°.",
    ],
  };
}

export type InductiveReactanceInput = {
  frequency: number;
  inductance: number;
};

export function inductiveReactance(input: InductiveReactanceInput): CalcOutcome {
  const { frequency, inductance } = input;

  if (!Number.isFinite(frequency) || frequency <= 0) {
    return fail("Frequency must be greater than 0 Hz.");
  }
  if (!Number.isFinite(inductance) || inductance <= 0) {
    return fail("Inductance must be greater than 0 H.");
  }

  const reactance = 2 * Math.PI * frequency * inductance;
  const period = 1 / frequency;

  if (!Number.isFinite(reactance) || reactance <= 0) {
    return unrepresentable("The inductive reactance");
  }
  const overflow = guardFinite([["The period", period]]);
  if (overflow) return overflow;

  const steps: CalcStep[] = [
    {
      label: "Inductive reactance",
      formula: "X_L = 2π f L",
      substitution: `X_L = 2π × ${fHz(frequency)} × ${fL(inductance)}`,
      result: `X_L = ${fR(reactance)}`,
    },
    {
      label: "Period",
      formula: "T = 1 / f",
      substitution: `T = 1 ÷ ${fHz(frequency)}`,
      result: `T = ${fS(period)}`,
    },
  ];

  return {
    ok: true,
    outputs: [
      makeValue("X_L", "Inductive reactance", reactance, "Ω"),
      makeValue("T", "Period", period, "s"),
    ],
    steps,
    notes: [
      "X_L rises with frequency — an inductor passes DC and blocks high frequencies.",
      "Reactance is the magnitude of impedance; the current lags the voltage by 90°.",
    ],
  };
}
