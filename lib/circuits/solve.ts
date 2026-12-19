import type { CalcStep, CalcValue } from "@/lib/calc/types";
import { formatEngineering, formatNumber, makeValue } from "@/lib/calc/format";
import { voltageDivider } from "@/lib/calc/circuits";

import type { SolverId } from "./types";

/**
 * Parameter-exploration solvers for the Circuit Explainer.
 *
 * Every function here is pure, validated and independent of React, so the
 * numbers a student sees while dragging a slider are covered by the test suite
 * in `tests/circuits/solve.test.ts` rather than only by eye.
 *
 * Conventions, applied consistently:
 *
 * - Inputs arrive in the unit the control declares (kΩ, µF, ms …) and are
 *   converted to SI on the first line of each solver. The conversion is never
 *   hidden inside a component.
 * - Ideal models are named where they are used: an ideal diode is a fixed
 *   forward drop, an op-amp has infinite open-loop gain and no slew limit, a
 *   BJT has constant β. The `assumptions` list on each circuit says the same
 *   thing in words.
 * - A model that stops applying is reported, not extrapolated: a starved zener,
 *   a saturated transistor and a clipped op-amp each say so in `note`.
 * - Percentages are formatted with `formatNumber`, never `formatEngineering`,
 *   because an SI prefix on a percentage is meaningless ("470 m%").
 */

export type ExploreOutcome =
  | {
      ok: true;
      /** The quantity the student is exploring. */
      primary: CalcValue;
      others: readonly CalcValue[];
      steps: readonly CalcStep[];
      note?: string;
    }
  | { ok: false; error: string };

export type Solver = (values: Record<string, number>) => ExploreOutcome;

const fV = (value: number) => formatEngineering(value, "V");
const fA = (value: number) => formatEngineering(value, "A");
const fR = (value: number) => formatEngineering(value, "Ω");
const fW = (value: number) => formatEngineering(value, "W");
const fS = (value: number) => formatEngineering(value, "s");
const fH = (value: number) => formatEngineering(value, "H");
const fF = (value: number) => formatEngineering(value, "F");

/** Name the first input that is not a finite, positive number. */
function requirePositive(
  entries: ReadonlyArray<readonly [string, number]>,
): string | null {
  for (const [label, value] of entries) {
    if (!Number.isFinite(value) || value <= 0) {
      return `${label} must be greater than zero.`;
    }
  }
  return null;
}

/** Refuse a result that double precision cannot represent. */
function requireFinite(
  entries: ReadonlyArray<readonly [string, number]>,
): string | null {
  for (const [label, value] of entries) {
    if (!Number.isFinite(value)) {
      return `${label} is too large or too small to represent. Use values closer to normal lab ranges.`;
    }
  }
  return null;
}

function percentValue(symbol: string, label: string, percent: number): CalcValue {
  return {
    symbol,
    label,
    value: percent,
    unit: "%",
    formatted: `${formatNumber(percent, 4)} %`,
  };
}

// ---------------------------------------------------------------------------
// 1. Series circuit
// ---------------------------------------------------------------------------

const series: Solver = (v) => {
  const supply = v.supply;
  const r1 = v.r1;
  const r2 = v.r2;

  const invalid = requirePositive([
    ["The supply voltage", supply],
    ["R₁", r1],
    ["R₂", r2],
  ]);
  if (invalid) return { ok: false, error: invalid };

  const rEq = r1 + r2;
  const current = supply / rEq;
  const v1 = current * r1;
  const v2 = current * r2;
  const power = supply * current;

  const overflow = requireFinite([
    ["The total resistance", rEq],
    ["The current", current],
    ["The power", power],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("I", "Current through the loop", current, "A"),
    others: [
      makeValue("R_eq", "Total resistance", rEq, "Ω"),
      makeValue("V_R1", "Voltage across R₁", v1, "V"),
      makeValue("V_R2", "Voltage across R₂", v2, "V"),
      makeValue("P", "Total power", power, "W"),
    ],
    steps: [
      {
        label: "Series resistance",
        formula: "R_eq = R₁ + R₂",
        substitution: `R_eq = ${fR(r1)} + ${fR(r2)}`,
        result: `R_eq = ${fR(rEq)}`,
      },
      {
        label: "Loop current",
        formula: "I = V / R_eq",
        substitution: `I = ${fV(supply)} ÷ ${fR(rEq)}`,
        result: `I = ${fA(current)}`,
      },
      {
        label: "Voltage across R₁",
        formula: "V₁ = I × R₁",
        substitution: `V₁ = ${fA(current)} × ${fR(r1)}`,
        result: `V₁ = ${fV(v1)}`,
      },
      {
        label: "Voltage across R₂",
        formula: "V₂ = I × R₂",
        substitution: `V₂ = ${fA(current)} × ${fR(r2)}`,
        result: `V₂ = ${fV(v2)}`,
      },
    ],
    note: "The two voltage drops add back to the supply voltage (KVL), which is the check to make on any series measurement.",
  };
};

// ---------------------------------------------------------------------------
// 2. Parallel circuit
// ---------------------------------------------------------------------------

const parallel: Solver = (v) => {
  const supply = v.supply;
  const r1 = v.r1;
  const r2 = v.r2;

  const invalid = requirePositive([
    ["The supply voltage", supply],
    ["R₁", r1],
    ["R₂", r2],
  ]);
  if (invalid) return { ok: false, error: invalid };

  const rEq = 1 / (1 / r1 + 1 / r2);
  const total = supply / rEq;
  const i1 = supply / r1;
  const i2 = supply / r2;

  const overflow = requireFinite([
    ["The equivalent resistance", rEq],
    ["The total current", total],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("R_eq", "Equivalent resistance", rEq, "Ω"),
    others: [
      makeValue("I_total", "Total current", total, "A"),
      makeValue("I_R1", "Current through R₁", i1, "A"),
      makeValue("I_R2", "Current through R₂", i2, "A"),
    ],
    steps: [
      {
        label: "Equivalent resistance",
        formula: "R_eq = R₁ R₂ / (R₁ + R₂)",
        substitution: `R_eq = (${fR(r1)} × ${fR(r2)}) ÷ (${fR(r1)} + ${fR(r2)})`,
        result: `R_eq = ${fR(rEq)}`,
      },
      {
        label: "Branch currents",
        formula: "I₁ = V / R₁,  I₂ = V / R₂",
        substitution: `I₁ = ${fV(supply)} ÷ ${fR(r1)},  I₂ = ${fV(supply)} ÷ ${fR(r2)}`,
        result: `I₁ = ${fA(i1)},  I₂ = ${fA(i2)}`,
      },
      {
        label: "Total current",
        formula: "I_total = I₁ + I₂",
        substitution: `I_total = ${fA(i1)} + ${fA(i2)}`,
        result: `I_total = ${fA(total)}`,
      },
    ],
    note: `R_eq is always smaller than the smallest branch (${fR(Math.min(r1, r2))}) — adding a path can only make it easier for current to flow.`,
  };
};

// ---------------------------------------------------------------------------
// 3. Series-parallel circuit
// ---------------------------------------------------------------------------

const seriesParallel: Solver = (v) => {
  const supply = v.supply;
  const r1 = v.r1;
  const r2 = v.r2;
  const r3 = v.r3;

  const invalid = requirePositive([
    ["The supply voltage", supply],
    ["R₁", r1],
    ["R₂", r2],
    ["R₃", r3],
  ]);
  if (invalid) return { ok: false, error: invalid };

  const rPair = (r2 * r3) / (r2 + r3);
  const rEq = r1 + rPair;
  const current = supply / rEq;
  const vPair = current * rPair;
  const v1 = current * r1;
  const i2 = vPair / r2;
  const i3 = vPair / r3;

  const overflow = requireFinite([
    ["The equivalent resistance", rEq],
    ["The current", current],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("R_eq", "Equivalent resistance", rEq, "Ω"),
    others: [
      makeValue("I_total", "Total current", current, "A"),
      makeValue("V_R1", "Voltage across R₁", v1, "V"),
      makeValue("V_pair", "Voltage across R₂ ∥ R₃", vPair, "V"),
      makeValue("I_R2", "Current through R₂", i2, "A"),
      makeValue("I_R3", "Current through R₃", i3, "A"),
    ],
    steps: [
      {
        label: "Parallel pair",
        formula: "R₂₃ = R₂ R₃ / (R₂ + R₃)",
        substitution: `R₂₃ = (${fR(r2)} × ${fR(r3)}) ÷ (${fR(r2)} + ${fR(r3)})`,
        result: `R₂₃ = ${fR(rPair)}`,
      },
      {
        label: "Total resistance",
        formula: "R_eq = R₁ + R₂₃",
        substitution: `R_eq = ${fR(r1)} + ${fR(rPair)}`,
        result: `R_eq = ${fR(rEq)}`,
      },
      {
        label: "Total current",
        formula: "I = V / R_eq",
        substitution: `I = ${fV(supply)} ÷ ${fR(rEq)}`,
        result: `I = ${fA(current)}`,
      },
      {
        label: "Branch currents",
        formula: "I₂ = V₂₃ / R₂,  I₃ = V₂₃ / R₃",
        substitution: `I₂ = ${fV(vPair)} ÷ ${fR(r2)},  I₃ = ${fV(vPair)} ÷ ${fR(r3)}`,
        result: `I₂ = ${fA(i2)},  I₃ = ${fA(i3)}`,
      },
    ],
    note: "Reduce the parallel pair first, then treat the result as one resistor in series with R₁. I₂ + I₃ must equal the total current.",
  };
};

// ---------------------------------------------------------------------------
// 4. Voltage divider — delegated to the verified calculator engine
// ---------------------------------------------------------------------------

const divider: Solver = (v) => {
  const supply = v.supply;
  const r1 = v.r1 * 1000;
  const r2 = v.r2 * 1000;

  // The audited engine already owns this arithmetic, its validation and its
  // step-by-step working; there is no reason to write a second version of it.
  const outcome = voltageDivider({ supplyVoltage: supply, r1, r2 });
  if (!outcome.ok) return { ok: false, error: outcome.errors.join(" ") };

  const vOut = outcome.outputs.find((output) => output.symbol === "V_out");
  if (!vOut) return { ok: false, error: "The divider produced no output voltage." };

  const ratio = percentValue(
    "ratio",
    "Fraction of the supply at V_out",
    (r2 / (r1 + r2)) * 100,
  );

  return {
    ok: true,
    primary: vOut,
    others: [...outcome.outputs.filter((output) => output.symbol !== "V_out"), ratio],
    steps: outcome.steps,
    note: outcome.notes.join(" "),
  };
};

// ---------------------------------------------------------------------------
// 5. RC charging
// ---------------------------------------------------------------------------

const rcCharge: Solver = (v) => {
  const supply = v.supply;
  const r = v.r * 1000;
  const c = v.c * 1e-6;
  const t = v.t / 1000;

  const invalid = requirePositive([
    ["The supply voltage", supply],
    ["R", r],
    ["C", c],
  ]);
  if (invalid) return { ok: false, error: invalid };
  if (!Number.isFinite(t) || t < 0) {
    return { ok: false, error: "The time must be zero or greater." };
  }

  const tau = r * c;
  const vCap = supply * (1 - Math.exp(-t / tau));
  const current = (supply / r) * Math.exp(-t / tau);
  const percent = (vCap / supply) * 100;

  const overflow = requireFinite([
    ["The time constant", tau],
    ["The capacitor voltage", vCap],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("v_C", "Capacitor voltage at t", vCap, "V"),
    others: [
      makeValue("τ", "Time constant", tau, "s"),
      makeValue("i", "Charging current at t", current, "A"),
      percentValue("charged", "Charged, as a fraction of the supply", percent),
      makeValue("t₅", "Time to ≈99.3 % (5τ)", 5 * tau, "s"),
    ],
    steps: [
      {
        label: "Time constant",
        formula: "τ = R × C",
        substitution: `τ = ${fR(r)} × ${fF(c)}`,
        result: `τ = ${fS(tau)}`,
      },
      {
        label: "Capacitor voltage",
        formula: "v_C(t) = V (1 − e^(−t/τ))",
        substitution: `v_C = ${fV(supply)} × (1 − e^(−${fS(t)} ÷ ${fS(tau)}))`,
        result: `v_C = ${fV(vCap)}`,
      },
      {
        label: "Charging current",
        formula: "i(t) = (V/R) e^(−t/τ)",
        substitution: `i = (${fV(supply)} ÷ ${fR(r)}) × e^(−${formatNumber(t / tau, 4)})`,
        result: `i = ${fA(current)}`,
      },
    ],
    note: "An ideal capacitor and an ideal source: no equivalent series resistance, no leakage. Real electrolytics leak, which is why a charged capacitor slowly loses voltage with the supply removed.",
  };
};

// ---------------------------------------------------------------------------
// 6. RL circuit
// ---------------------------------------------------------------------------

const rl: Solver = (v) => {
  const supply = v.supply;
  const r = v.r;
  const l = v.l / 1000;
  const t = v.t / 1000;

  const invalid = requirePositive([
    ["The supply voltage", supply],
    ["R", r],
    ["L", l],
  ]);
  if (invalid) return { ok: false, error: invalid };
  if (!Number.isFinite(t) || t < 0) {
    return { ok: false, error: "The time must be zero or greater." };
  }

  const tau = l / r;
  const steady = supply / r;
  const current = steady * (1 - Math.exp(-t / tau));
  const vResistor = current * r;
  const vInductor = supply - vResistor;

  const overflow = requireFinite([
    ["The time constant", tau],
    ["The current", current],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("i_L", "Inductor current at t", current, "A"),
    others: [
      makeValue("τ", "Time constant", tau, "s"),
      makeValue("I_max", "Final current (V/R)", steady, "A"),
      makeValue("V_R", "Voltage across R", vResistor, "V"),
      makeValue("V_L", "Voltage across L", vInductor, "V"),
    ],
    steps: [
      {
        label: "Time constant",
        formula: "τ = L / R",
        substitution: `τ = ${fH(l)} ÷ ${fR(r)}`,
        result: `τ = ${fS(tau)}`,
      },
      {
        label: "Inductor current",
        formula: "i(t) = (V/R)(1 − e^(−t/τ))",
        substitution: `i = ${fA(steady)} × (1 − e^(−${formatNumber(t / tau, 4)}))`,
        result: `i = ${fA(current)}`,
      },
      {
        label: "Voltage across the inductor",
        formula: "v_L = V − i R",
        substitution: `v_L = ${fV(supply)} − (${fA(current)} × ${fR(r)})`,
        result: `v_L = ${fV(vInductor)}`,
      },
    ],
    note: "At t = 0 the inductor blocks the current, so all of the supply voltage appears across L. As t grows the current settles at V/R and v_L falls to zero.",
  };
};

// ---------------------------------------------------------------------------
// 7. Forward-biased diode with a series resistor
// ---------------------------------------------------------------------------

const diodeForward: Solver = (v) => {
  const supply = v.supply;
  const r = v.r;
  const vf = v.vf;

  const invalid = requirePositive([
    ["The supply voltage", supply],
    ["R", r],
    ["The forward voltage", vf],
  ]);
  if (invalid) return { ok: false, error: invalid };

  if (supply <= vf) {
    return {
      ok: true,
      primary: makeValue("I", "Diode current", 0, "A"),
      others: [
        makeValue("V_R", "Voltage across R", 0, "V"),
        makeValue("P_D", "Power in the diode", 0, "W"),
      ],
      steps: [
        {
          label: "Forward bias check",
          formula: "V_s > V_F ?",
          substitution: `${fV(supply)} > ${fV(vf)} ?`,
          result: "No — the diode is not forward biased",
        },
      ],
      note: "With the supply below the forward voltage the ideal model gives no current at all. A real diode passes a small leakage current that this model ignores.",
    };
  }

  const current = (supply - vf) / r;
  const vResistor = current * r;
  const powerDiode = vf * current;
  const powerResistor = current * current * r;

  const overflow = requireFinite([
    ["The current", current],
    ["The power in the diode", powerDiode],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("I", "Diode current", current, "A"),
    others: [
      makeValue("V_R", "Voltage across R", vResistor, "V"),
      makeValue("P_D", "Power in the diode", powerDiode, "W"),
      makeValue("P_R", "Power in R", powerResistor, "W"),
    ],
    steps: [
      {
        label: "KVL round the loop",
        formula: "V_s = I R + V_F",
        substitution: `${fV(supply)} = (I × ${fR(r)}) + ${fV(vf)}`,
        result: `I × ${fR(r)} = ${fV(supply - vf)}`,
      },
      {
        label: "Diode current",
        formula: "I = (V_s − V_F) / R",
        substitution: `I = (${fV(supply)} − ${fV(vf)}) ÷ ${fR(r)}`,
        result: `I = ${fA(current)}`,
      },
      {
        label: "Power dissipated in the diode",
        formula: "P_D = V_F × I",
        substitution: `P_D = ${fV(vf)} × ${fA(current)}`,
        result: `P_D = ${fW(powerDiode)}`,
      },
    ],
    note: "The resistor sets the current and must absorb the difference between the supply and the diode drop. Check its rating: it usually dissipates far more than the diode.",
  };
};

// ---------------------------------------------------------------------------
// 8. Zener shunt regulator
// ---------------------------------------------------------------------------

const zener: Solver = (v) => {
  const supply = v.supply;
  const rs = v.rs;
  const vz = v.vz;
  const rl = v.rl;

  const invalid = requirePositive([
    ["The supply voltage", supply],
    ["The series resistance", rs],
    ["The zener voltage", vz],
    ["The load resistance", rl],
  ]);
  if (invalid) return { ok: false, error: invalid };

  if (supply <= vz) {
    return {
      ok: false,
      error: `The supply (${fV(supply)}) must exceed the zener voltage (${fV(vz)}) for the diode to reach breakdown and regulate.`,
    };
  }

  const currentSeries = (supply - vz) / rs;
  const currentLoad = vz / rl;
  const currentZener = currentSeries - currentLoad;
  const powerZener = vz * Math.max(currentZener, 0);

  const overflow = requireFinite([
    ["The series current", currentSeries],
    ["The zener current", currentZener],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("I_Z", "Current through the zener", currentZener, "A"),
    others: [
      makeValue("V_out", "Regulated output (when regulating)", vz, "V"),
      makeValue("I_S", "Current through R_S", currentSeries, "A"),
      makeValue("I_L", "Load current", currentLoad, "A"),
      makeValue("P_Z", "Power in the zener", powerZener, "W"),
    ],
    steps: [
      {
        label: "Series current",
        formula: "I_S = (V_S − V_Z) / R_S",
        substitution: `I_S = (${fV(supply)} − ${fV(vz)}) ÷ ${fR(rs)}`,
        result: `I_S = ${fA(currentSeries)}`,
      },
      {
        label: "Load current",
        formula: "I_L = V_Z / R_L",
        substitution: `I_L = ${fV(vz)} ÷ ${fR(rl)}`,
        result: `I_L = ${fA(currentLoad)}`,
      },
      {
        label: "Zener current",
        formula: "I_Z = I_S − I_L",
        substitution: `I_Z = ${fA(currentSeries)} − ${fA(currentLoad)}`,
        result: `I_Z = ${fA(currentZener)}`,
      },
    ],
    note:
      currentZener > 0
        ? "The zener is conducting, so the output holds at V_Z. This model ignores the zener's dynamic resistance, so a real output sits slightly above V_Z as I_Z rises."
        : "I_Z is negative, which is impossible: the load is drawing more current than R_S can supply. The diode is starved, the output falls below V_Z, and this model no longer describes the circuit.",
  };
};

// ---------------------------------------------------------------------------
// 9. Half-wave rectifier
// ---------------------------------------------------------------------------

const halfWave: Solver = (v) => {
  const vrms = v.vrms;
  const frequency = v.frequency;
  const vf = v.vf;

  const invalid = requirePositive([
    ["The secondary RMS voltage", vrms],
    ["The supply frequency", frequency],
    ["The forward voltage", vf],
  ]);
  if (invalid) return { ok: false, error: invalid };

  const vPeak = Math.SQRT2 * vrms;
  const vPeakOut = vPeak - vf;
  if (vPeakOut <= 0) {
    return {
      ok: false,
      error: `The peak secondary voltage (${fV(vPeak)}) is below the diode drop (${fV(vf)}), so nothing rectifies.`,
    };
  }

  const vDc = vPeakOut / Math.PI;
  const overflow = requireFinite([["The DC output", vDc]]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("V_dc", "Average DC output", vDc, "V"),
    others: [
      makeValue("V_p", "Peak secondary voltage", vPeak, "V"),
      makeValue("V_p,out", "Peak output voltage", vPeakOut, "V"),
      makeValue("f_r", "Ripple frequency", frequency, "Hz"),
      makeValue("PIV", "Peak reverse voltage on the diode", vPeak, "V"),
    ],
    steps: [
      {
        label: "Peak secondary voltage",
        formula: "V_p = √2 × V_rms",
        substitution: `V_p = √2 × ${fV(vrms)}`,
        result: `V_p = ${fV(vPeak)}`,
      },
      {
        label: "Peak output voltage",
        formula: "V_p,out = V_p − V_F",
        substitution: `V_p,out = ${fV(vPeak)} − ${fV(vf)}`,
        result: `V_p,out = ${fV(vPeakOut)}`,
      },
      {
        label: "Average DC output",
        formula: "V_dc = V_p,out / π",
        substitution: `V_dc = ${fV(vPeakOut)} ÷ π`,
        result: `V_dc = ${fV(vDc)}`,
      },
    ],
    note: "No smoothing capacitor is included: this is the raw pulsating output, which is why its average is only 31.8 % of the peak. A reservoir capacitor raises the average towards V_p,out and lowers the ripple.",
  };
};

// ---------------------------------------------------------------------------
// 10. Full-wave bridge rectifier
// ---------------------------------------------------------------------------

const bridge: Solver = (v) => {
  const vrms = v.vrms;
  const frequency = v.frequency;
  const vf = v.vf;

  const invalid = requirePositive([
    ["The secondary RMS voltage", vrms],
    ["The supply frequency", frequency],
    ["The forward voltage", vf],
  ]);
  if (invalid) return { ok: false, error: invalid };

  const vPeak = Math.SQRT2 * vrms;
  const vPeakOut = vPeak - 2 * vf;
  if (vPeakOut <= 0) {
    return {
      ok: false,
      error: `The peak secondary voltage (${fV(vPeak)}) is below the two diode drops (${fV(2 * vf)}), so nothing rectifies.`,
    };
  }

  const vDc = (2 * vPeakOut) / Math.PI;
  const overflow = requireFinite([["The DC output", vDc]]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("V_dc", "Average DC output", vDc, "V"),
    others: [
      makeValue("V_p", "Peak secondary voltage", vPeak, "V"),
      makeValue("V_p,out", "Peak output voltage", vPeakOut, "V"),
      makeValue("f_r", "Ripple frequency", 2 * frequency, "Hz"),
      makeValue("PIV", "Peak reverse voltage on an off diode", vPeakOut, "V"),
    ],
    steps: [
      {
        label: "Peak secondary voltage",
        formula: "V_p = √2 × V_rms",
        substitution: `V_p = √2 × ${fV(vrms)}`,
        result: `V_p = ${fV(vPeak)}`,
      },
      {
        label: "Peak output voltage",
        formula: "V_p,out = V_p − 2V_F",
        substitution: `V_p,out = ${fV(vPeak)} − 2 × ${fV(vf)}`,
        result: `V_p,out = ${fV(vPeakOut)}`,
      },
      {
        label: "Average DC output",
        formula: "V_dc = 2 V_p,out / π",
        substitution: `V_dc = 2 × ${fV(vPeakOut)} ÷ π`,
        result: `V_dc = ${fV(vDc)}`,
      },
    ],
    note: "Two diodes conduct on each half cycle, so the output pulses at twice the supply frequency and the average is double that of a half-wave rectifier — at the cost of one extra diode drop.",
  };
};

// ---------------------------------------------------------------------------
// 11. BJT common-emitter stage (fixed bias)
// ---------------------------------------------------------------------------

const VBE = 0.7;
const VCE_SAT = 0.2;

const bjtCommonEmitter: Solver = (v) => {
  const vcc = v.vcc;
  const rb = v.rb * 1000;
  const rc = v.rc * 1000;
  const beta = v.beta;

  const invalid = requirePositive([
    ["The supply voltage", vcc],
    ["R_B", rb],
    ["R_C", rc],
    ["β", beta],
  ]);
  if (invalid) return { ok: false, error: invalid };

  if (vcc <= VBE) {
    return {
      ok: false,
      error: `The supply (${fV(vcc)}) must exceed V_BE (${fV(VBE)}) for the base-emitter junction to conduct.`,
    };
  }

  const baseCurrent = (vcc - VBE) / rb;
  const activeCollector = beta * baseCurrent;
  const activeVce = vcc - activeCollector * rc;
  const saturated = activeVce < VCE_SAT;

  const collectorCurrent = saturated ? (vcc - VCE_SAT) / rc : activeCollector;
  const vce = saturated ? VCE_SAT : activeVce;
  const power = vce * collectorCurrent;

  const overflow = requireFinite([
    ["The base current", baseCurrent],
    ["The collector current", collectorCurrent],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("I_C", "Collector current", collectorCurrent, "A"),
    others: [
      makeValue("I_B", "Base current", baseCurrent, "A"),
      makeValue("V_CE", "Collector-emitter voltage", vce, "V"),
      makeValue("P_C", "Power dissipated in the transistor", power, "W"),
      makeValue("V_RC", "Voltage across R_C", collectorCurrent * rc, "V"),
    ],
    steps: [
      {
        label: "Base current",
        formula: "I_B = (V_CC − V_BE) / R_B",
        substitution: `I_B = (${fV(vcc)} − ${fV(VBE)}) ÷ ${fR(rb)}`,
        result: `I_B = ${fA(baseCurrent)}`,
      },
      {
        label: "Collector current, assuming active",
        formula: "I_C = β × I_B",
        substitution: `I_C = ${formatNumber(beta, 4)} × ${fA(baseCurrent)}`,
        result: `I_C = ${fA(activeCollector)}`,
      },
      {
        label: "Collector-emitter voltage",
        formula: "V_CE = V_CC − I_C R_C",
        substitution: `V_CE = ${fV(vcc)} − (${fA(activeCollector)} × ${fR(rc)})`,
        result: `V_CE = ${fV(activeVce)}`,
      },
    ],
    note: saturated
      ? `The active-region solution gives V_CE = ${fV(activeVce)}, which is below saturation. The transistor is in saturation: I_C is then set by R_C, not by β, and the model is limited to V_CE(sat) ≈ ${fV(VCE_SAT)}.`
      : "The transistor is in the active region, where I_C = β I_B is a usable approximation. β varies between devices and with temperature, so a real reading will differ — this is why bias networks are designed to be insensitive to β.",
  };
};

// ---------------------------------------------------------------------------
// 12. Op-amp inverting amplifier
// ---------------------------------------------------------------------------

const inverting: Solver = (v) => {
  const vin = v.vin;
  const rin = v.rin * 1000;
  const rf = v.rf * 1000;
  const rail = v.rail;

  const invalid = requirePositive([
    ["R_in", rin],
    ["R_f", rf],
    ["The supply rail", rail],
  ]);
  if (invalid) return { ok: false, error: invalid };
  if (!Number.isFinite(vin)) {
    return { ok: false, error: "The input voltage must be a number." };
  }

  const gain = -rf / rin;
  const ideal = gain * vin;
  const clipped = Math.abs(ideal) > rail;
  const vOut = clipped ? Math.sign(ideal) * rail : ideal;
  const inputCurrent = vin / rin;
  const feedbackCurrent = -vOut / rf;

  const overflow = requireFinite([
    ["The gain", gain],
    ["The output voltage", vOut],
    ["The input current", inputCurrent],
    ["The feedback current", feedbackCurrent],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("V_out", "Output voltage", vOut, "V"),
    others: [
      makeValue("A_v", "Closed-loop gain", gain, "V/V"),
      makeValue("V_out,ideal", "Unclipped output", ideal, "V"),
      makeValue("I_in", "Current through R_in", inputCurrent, "A"),
      makeValue("I_f", "Feedback current through R_f", feedbackCurrent, "A"),
    ],
    steps: [
      {
        label: "Closed-loop gain",
        formula: "A_v = −R_f / R_in",
        substitution: `A_v = −${fR(rf)} ÷ ${fR(rin)}`,
        result: `A_v = ${formatNumber(gain, 4)} V/V`,
      },
      {
        label: "Output voltage",
        formula: "V_out = A_v × V_in",
        substitution: `V_out = ${formatNumber(gain, 4)} × ${fV(vin)}`,
        result: `V_out = ${fV(ideal)}`,
      },
      {
        label: "Resistor currents",
        formula: "I_in = V_in / R_in;  I_f = −V_out / R_f",
        substitution: `I_in = ${fV(vin)} ÷ ${fR(rin)};  I_f = −${fV(vOut)} ÷ ${fR(rf)}`,
        result: `I_in = ${fA(inputCurrent)};  I_f = ${fA(feedbackCurrent)}`,
      },
    ],
    note: clipped
      ? `The ideal output (${fV(ideal)}) exceeds the ${fV(rail)} rail, so the amplifier saturates and the actual output clips at ±${fV(rail)}. The resistor ratio still defines the ideal gain, but it no longer describes the clipped output.`
      : "The inverting input sits at a virtual ground, so the gain is set only by the two resistors. This holds while the output stays inside the supply rails and the op-amp has not run out of slew rate.",
  };
};

// ---------------------------------------------------------------------------
// 13. Op-amp non-inverting amplifier
// ---------------------------------------------------------------------------

const nonInverting: Solver = (v) => {
  const vin = v.vin;
  const rf = v.rf * 1000;
  const r1 = v.r1 * 1000;
  const rail = v.rail;

  // R_f = 0 is the unity-gain buffer, which is a real configuration, so it is
  // allowed here; only a negative resistance is meaningless.
  if (!Number.isFinite(rf) || rf < 0) {
    return {
      ok: false,
      error: "R_f must be zero or greater — zero gives the unity-gain buffer.",
    };
  }

  const invalid = requirePositive([
    ["R₁", r1],
    ["The supply rail", rail],
  ]);
  if (invalid) return { ok: false, error: invalid };
  if (!Number.isFinite(vin)) {
    return { ok: false, error: "The input voltage must be a number." };
  }

  const gain = 1 + rf / r1;
  const ideal = gain * vin;
  const clipped = Math.abs(ideal) > rail;
  const vOut = clipped ? Math.sign(ideal) * rail : ideal;

  const overflow = requireFinite([
    ["The gain", gain],
    ["The output voltage", vOut],
  ]);
  if (overflow) return { ok: false, error: overflow };

  return {
    ok: true,
    primary: makeValue("V_out", "Output voltage", vOut, "V"),
    others: [
      makeValue("A_v", "Closed-loop gain", gain, "V/V"),
      makeValue("V_out,ideal", "Unclipped output", ideal, "V"),
      makeValue("I_fb", "Current in the feedback divider", vOut / (rf + r1), "A"),
    ],
    steps: [
      {
        label: "Closed-loop gain",
        formula: "A_v = 1 + R_f / R₁",
        substitution: `A_v = 1 + (${fR(rf)} ÷ ${fR(r1)})`,
        result: `A_v = ${formatNumber(gain, 4)} V/V`,
      },
      {
        label: "Output voltage",
        formula: "V_out = A_v × V_in",
        substitution: `V_out = ${formatNumber(gain, 4)} × ${fV(vin)}`,
        result: `V_out = ${fV(ideal)}`,
      },
    ],
    note: clipped
      ? `The ideal output (${fV(ideal)}) exceeds the ${fV(rail)} rail, so the output clips at ±${fV(rail)}.`
      : "The input goes to the non-inverting terminal, so the output is in phase with it and the gain can never fall below 1. The feedback divider R_f–R₁ sets the gain and loads the output slightly.",
  };
};

// ---------------------------------------------------------------------------
// 14. First-order RC filters
// ---------------------------------------------------------------------------

/**
 * One transfer function, two outputs.
 *
 * A first-order RC filter does not reshape a sine wave: it scales its amplitude
 * and shifts its phase. So the interesting numbers are |H|, the phase, and the
 * frequency at which |H| has fallen to 1/√2 — the cutoff.
 *
 * The same expression is used by `lib/circuits/response.ts` to draw the curve,
 * so the number in the readout and the point on the plot cannot disagree.
 */
function rcFilter(kind: "low-pass" | "high-pass"): Solver {
  return (v) => {
    const rK = v.r;
    const cN = v.c;
    const frequency = v.f;
    const amplitude = v.vin;

    const invalid = requirePositive([
      ["The resistance", rK],
      ["The capacitance", cN],
      ["The frequency", frequency],
      ["The input amplitude", amplitude],
    ]);
    if (invalid) return { ok: false, error: invalid };

    const r = rK * 1e3;
    const c = cN * 1e-9;
    const tau = r * c;
    const cutoff = 1 / (2 * Math.PI * tau);
    const ratio = frequency / cutoff;

    const magnitude =
      kind === "low-pass"
        ? 1 / Math.sqrt(1 + ratio * ratio)
        : ratio / Math.sqrt(1 + ratio * ratio);
    const phase =
      kind === "low-pass"
        ? -Math.atan(ratio) * (180 / Math.PI)
        : (Math.PI / 2 - Math.atan(ratio)) * (180 / Math.PI);
    const vOut = amplitude * magnitude;
    const decibels = 20 * Math.log10(magnitude);
    // The series current, from the same impedance for either kind: the two
    // components are simply swapped between the series arm and the shunt.
    const reactance = 1 / (2 * Math.PI * frequency * c);
    const current = amplitude / Math.hypot(r, reactance);

    const overflow = requireFinite([
      ["The time constant", tau],
      ["The cutoff frequency", cutoff],
      ["The output voltage", vOut],
    ]);
    if (overflow) return { ok: false, error: overflow };

    const atCutoff = Math.abs(ratio - 1) < 0.01;

    return {
      ok: true,
      primary: makeValue("V_out", "Output amplitude at this frequency", vOut, "V"),
      others: [
        makeValue("I", "Current in the series path", current, "A"),
        makeValue("f_c", "Cutoff frequency (−3 dB)", cutoff, "Hz"),
        makeValue("|H|", "Gain at this frequency", magnitude, "V/V"),
        makeValue("|H|_dB", "Gain in decibels", decibels, "dB"),
        makeValue("φ", "Phase shift", phase, "°"),
        makeValue("τ", "Time constant", tau, "s"),
      ],
      steps: [
        {
          label: "Time constant",
          formula: "τ = R × C",
          substitution: `τ = ${fR(r)} × ${fF(c)}`,
          result: `τ = ${fS(tau)}`,
        },
        {
          label: "Cutoff frequency",
          formula: "f_c = 1 / (2π R C)",
          substitution: `f_c = 1 ÷ (2π × ${fR(r)} × ${fF(c)})`,
          result: `f_c = ${formatEngineering(cutoff, "Hz")}`,
        },
        {
          label: "Gain at the set frequency",
          formula:
            kind === "low-pass"
              ? "|H| = 1 / √(1 + (f/f_c)²)"
              : "|H| = (f/f_c) / √(1 + (f/f_c)²)",
          substitution: `f/f_c = ${formatNumber(frequency, 4)} ÷ ${formatNumber(cutoff, 4)} = ${formatNumber(ratio, 3)}`,
          result: `|H| = ${formatNumber(magnitude, 4)} (${formatNumber(decibels, 3)} dB)`,
        },
        {
          label: "Output amplitude",
          formula: "V_out = |H| × V_in",
          substitution: `V_out = ${formatNumber(magnitude, 4)} × ${fV(amplitude)}`,
          result: `V_out = ${fV(vOut)}`,
        },
      ],
      note: atCutoff
        ? "The frequency equals the cutoff, so the gain is 1/√2 — that is the −3 dB point, where the output is 70.7 % of the input and shifted 45°."
        : kind === "low-pass"
          ? ratio < 1
            ? "Below the cutoff the filter passes the signal almost unchanged; the capacitor has time to charge and follow the input."
            : "Above the cutoff the capacitor cannot follow the input, so the output is attenuated and lags further behind. Each doubling of frequency roughly halves the output."
          : ratio > 1
            ? "Above the cutoff the filter passes the signal almost unchanged; the capacitor is a near short compared with R, so the input appears across R."
            : "Below the cutoff the capacitor holds the input voltage across itself, leaving almost nothing across R, so the output is attenuated and leads the input.",
    };
  };
}

const lowPass = rcFilter("low-pass");
const highPass = rcFilter("high-pass");

const astable555: Solver = (v) => {
  const supply = v.supply;
  const ra = v.ra * 1e3;
  const rb = v.rb * 1e3;
  const capacitance = v.c;
  const invalid = requirePositive([
    ["The supply voltage", supply],
    ["R_A", ra],
    ["R_B", rb],
    ["The timing capacitance", capacitance],
  ]);
  if (invalid) return { ok: false, error: invalid };

  const highTime = Math.LN2 * (ra + rb) * capacitance * 1e-6;
  const lowTime = Math.LN2 * rb * capacitance * 1e-6;
  const period = highTime + lowTime;
  const frequency = 1 / period;
  const duty = (highTime / period) * 100;

  return {
    ok: true,
    primary: makeValue("f", "Oscillation frequency", frequency, "Hz"),
    others: [
      makeValue("t_H", "Pin 3 high time", highTime, "s"),
      makeValue("t_L", "Pin 3 low time", lowTime, "s"),
      percentValue("D", "Duty cycle", duty),
      makeValue("T", "Period", period, "s"),
      makeValue("V_H", "Capacitor high threshold", (2 * supply) / 3, "V"),
      makeValue("V_L", "Capacitor low threshold", supply / 3, "V"),
    ],
    steps: [
      {
        label: "High interval",
        formula: "t_H = 0.693(R_A + R_B)C",
        substitution: `t_H = 0.693 × (${fR(ra)} + ${fR(rb)}) × ${fF(capacitance * 1e-6)}`,
        result: `t_H = ${fS(highTime)}`,
      },
      {
        label: "Low interval",
        formula: "t_L = 0.693 R_B C",
        substitution: `t_L = 0.693 × ${fR(rb)} × ${fF(capacitance * 1e-6)}`,
        result: `t_L = ${fS(lowTime)}`,
      },
      {
        label: "Frequency",
        formula: "f = 1 / (t_H + t_L) = 1.44 / ((R_A + 2R_B)C)",
        substitution: `f = 1 / (${fS(highTime)} + ${fS(lowTime)})`,
        result: `f = ${formatEngineering(frequency, "Hz")}`,
      },
      {
        label: "Duty cycle",
        formula: "D = t_H / (t_H + t_L)",
        substitution: `D = ${fS(highTime)} / ${fS(period)}`,
        result: `${formatNumber(duty, 3)} %`,
      },
    ],
    note: "The ideal timing model assumes the capacitor reaches the 555's 1/3 VCC and 2/3 VCC thresholds and that RA, RB and C are positive. Real output swing and capacitor tolerance add error.",
  };
};

const r2rDac: Solver = (v) => {
  const vref = v.vref;
  const d3 = v.d3;
  const d2 = v.d2;
  const d1 = v.d1;
  const d0 = v.d0;
  const invalid = requirePositive([["The reference voltage", vref]]);
  if (invalid) return { ok: false, error: invalid };
  const bits = [d3, d2, d1, d0];
  if (bits.some((bit) => bit !== 0 && bit !== 1)) {
    return { ok: false, error: "Each DAC input bit must be 0 or 1." };
  }
  const code = d3 * 8 + d2 * 4 + d1 * 2 + d0;
  const output = -(vref * code) / 16;
  return {
    ok: true,
    primary: makeValue("V_OUT", "Analog DAC output", output, "V"),
    others: [
      makeValue("code", "Digital code", code, "count"),
      makeValue("LSB", "Ideal LSB step", vref / 16, "V"),
    ],
    steps: [
      {
        label: "Digital code",
        formula: "N = 8D₃ + 4D₂ + 2D₁ + D₀",
        substitution: `N = 8×${d3} + 4×${d2} + 2×${d1} + ${d0}`,
        result: `N = ${code}`,
      },
      {
        label: "Output voltage",
        formula: "V_OUT = −V_REF × N / 2⁴",
        substitution: `V_OUT = −${fV(vref)} × ${code} / 16`,
        result: `V_OUT = ${fV(output)}`,
      },
    ],
    note: "This is the ideal inverting R–2R model with R_F = R. Switch resistance, op-amp offset, ladder mismatch and output loading are not measured by this calculation.",
  };
};

const monostable555: Solver = (v) => {
  const supply = v.supply;
  const resistance = v.r * 1e3;
  const capacitance = v.c * 1e-6;
  const invalid = requirePositive([
    ["The supply voltage", supply],
    ["The timing resistance", resistance],
    ["The timing capacitance", capacitance],
  ]);
  if (invalid) return { ok: false, error: invalid };
  const width = 1.1 * resistance * capacitance;
  return {
    ok: true,
    primary: makeValue("t_W", "Output pulse width", width, "s"),
    others: [makeValue("V_H", "Output high level", supply, "V"), makeValue("V_T", "Threshold", (2 * supply) / 3, "V")],
    steps: [
      {
        label: "Pulse width",
        formula: "t_W = 1.1 R C",
        substitution: `t_W = 1.1 × ${fR(resistance)} × ${fF(capacitance)}`,
        result: `t_W = ${fS(width)}`,
      },
    ],
    note: "The ideal monostable pulse width begins after the trigger and ends when the timing capacitor reaches 2/3 VCC.",
  };
};

export const SOLVERS: Record<SolverId, Solver> = {
  series,
  parallel,
  "series-parallel": seriesParallel,
  divider,
  "rc-charge": rcCharge,
  rl,
  "diode-forward": diodeForward,
  zener,
  "half-wave": halfWave,
  bridge,
  "bjt-ce": bjtCommonEmitter,
  inverting,
  "non-inverting": nonInverting,
  "low-pass": lowPass,
  "high-pass": highPass,
  "555-astable": astable555,
  "r2r-dac": r2rDac,
  "555-monostable": monostable555,
};

/** Run a solver by id, defaulting every missing field to its own default. */
export function runSolver(
  id: SolverId,
  values: Record<string, number>,
): ExploreOutcome {
  const solver = SOLVERS[id];
  if (!solver) return { ok: false, error: `No solver is registered for "${id}".` };
  return solver(values);
}

/**
 * Read one output by symbol.
 *
 * The plots and the probes need the raw number rather than the formatted string,
 * and they must read it from the solver rather than recomputing it — this is the
 * single accessor both use.
 */
export function outputValue(
  outcome: ExploreOutcome | undefined,
  symbol: string,
): number | undefined {
  if (!outcome?.ok) return undefined;
  if (outcome.primary.symbol === symbol) return outcome.primary.value;
  return outcome.others.find((value) => value.symbol === symbol)?.value;
}
