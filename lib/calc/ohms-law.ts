import type { CalcOutcome, CalcStep } from "./types";
import { fail } from "./types";
import { formatEngineering, makeValue } from "./format";

/**
 * Ohm's law and DC power solver.
 *
 * The student supplies exactly two of {voltage, current, resistance, power} and
 * the remaining two are derived from:
 *
 *   V = I · R          P = V · I = I² · R = V² / R
 *
 * Arithmetic only — this is never delegated to a model, because a confident
 * wrong formula is worse than no answer in a lab.
 */

export type OhmsLawInput = {
  voltage?: number | null;
  current?: number | null;
  resistance?: number | null;
  power?: number | null;
};

function given(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

const fV = (value: number) => formatEngineering(value, "V");
const fI = (value: number) => formatEngineering(value, "A");
const fR = (value: number) => formatEngineering(value, "Ω");
const fP = (value: number) => formatEngineering(value, "W");

export function solveOhmsLaw(input: OhmsLawInput): CalcOutcome {
  const v0 = given(input.voltage);
  const i0 = given(input.current);
  const r0 = given(input.resistance);
  const p0 = given(input.power);

  const supplied = [v0, i0, r0, p0].filter((value) => value !== null).length;

  if (supplied < 2) {
    return fail(
      "Enter two of voltage, current, resistance or power — the calculator derives the other two.",
    );
  }
  if (supplied > 2) {
    return fail(
      "Enter exactly two values. Four quantities are linked by V = I × R and P = V × I, so two are enough.",
    );
  }
  if (r0 !== null && r0 <= 0) {
    return fail("Resistance must be greater than 0 Ω.");
  }
  if (p0 !== null && p0 < 0) {
    return fail("Power cannot be negative.");
  }

  let voltage = v0;
  let current = i0;
  let resistance = r0;
  let power = p0;
  const steps: CalcStep[] = [];
  /**
   * Symbol of the quantity the working derives first.
   *
   * That is the answer to what the student asked, so it becomes the headline
   * result — the supplied values must never be presented as the answer.
   */
  let primary: string | null = null;

  if (v0 !== null && i0 !== null) {
    if (i0 === 0) {
      return fail("Current is 0 A, so resistance is undefined. Enter a non-zero current.");
    }
    resistance = v0 / i0;
    power = v0 * i0;
    primary = "R";
    steps.push({
      label: "Resistance",
      formula: "R = V ÷ I",
      substitution: `R = ${fV(v0)} ÷ ${fI(i0)}`,
      result: `R = ${fR(resistance)}`,
    });
    steps.push({
      label: "Power",
      formula: "P = V × I",
      substitution: `P = ${fV(v0)} × ${fI(i0)}`,
      result: `P = ${fP(power)}`,
    });
  } else if (v0 !== null && r0 !== null) {
    current = v0 / r0;
    power = v0 * current;
    primary = "I";
    steps.push({
      label: "Current",
      formula: "I = V ÷ R",
      substitution: `I = ${fV(v0)} ÷ ${fR(r0)}`,
      result: `I = ${fI(current)}`,
    });
    steps.push({
      label: "Power",
      formula: "P = V² ÷ R",
      substitution: `P = (${fV(v0)})² ÷ ${fR(r0)}`,
      result: `P = ${fP(power)}`,
    });
  } else if (v0 !== null && p0 !== null) {
    if (v0 === 0) {
      return fail("Voltage is 0 V, so current and resistance cannot be derived from power.");
    }
    if (p0 === 0) {
      return fail("Power is 0 W, so resistance cannot be derived. Enter a non-zero power.");
    }
    current = p0 / v0;
    resistance = v0 / current;
    primary = "I";
    steps.push({
      label: "Current",
      formula: "I = P ÷ V",
      substitution: `I = ${fP(p0)} ÷ ${fV(v0)}`,
      result: `I = ${fI(current)}`,
    });
    steps.push({
      label: "Resistance",
      formula: "R = V ÷ I",
      substitution: `R = ${fV(v0)} ÷ ${fI(current)}`,
      result: `R = ${fR(resistance)}`,
    });
  } else if (i0 !== null && r0 !== null) {
    voltage = i0 * r0;
    power = i0 * i0 * r0;
    primary = "V";
    steps.push({
      label: "Voltage",
      formula: "V = I × R",
      substitution: `V = ${fI(i0)} × ${fR(r0)}`,
      result: `V = ${fV(voltage)}`,
    });
    steps.push({
      label: "Power",
      formula: "P = I² × R",
      substitution: `P = (${fI(i0)})² × ${fR(r0)}`,
      result: `P = ${fP(power)}`,
    });
  } else if (i0 !== null && p0 !== null) {
    if (i0 === 0) {
      return fail("Current is 0 A, so voltage cannot be derived from power.");
    }
    if (p0 === 0) {
      return fail(
        "0 W with a non-zero current implies 0 Ω, which is not a physical resistance. Check the inputs.",
      );
    }
    voltage = p0 / i0;
    resistance = voltage / i0;
    primary = "V";
    steps.push({
      label: "Voltage",
      formula: "V = P ÷ I",
      substitution: `V = ${fP(p0)} ÷ ${fI(i0)}`,
      result: `V = ${fV(voltage)}`,
    });
    steps.push({
      label: "Resistance",
      formula: "R = V ÷ I",
      substitution: `R = ${fV(voltage)} ÷ ${fI(i0)}`,
      result: `R = ${fR(resistance)}`,
    });
  } else if (r0 !== null && p0 !== null) {
    voltage = Math.sqrt(p0 * r0);
    current = Math.sqrt(p0 / r0);
    primary = "V";
    steps.push({
      label: "Voltage",
      formula: "V = √(P × R)",
      substitution: `V = √(${fP(p0)} × ${fR(r0)})`,
      result: `V = ${fV(voltage)}`,
    });
    steps.push({
      label: "Current",
      formula: "I = √(P ÷ R)",
      substitution: `I = √(${fP(p0)} ÷ ${fR(r0)})`,
      result: `I = ${fI(current)}`,
    });
  }

  if (
    primary === null ||
    voltage === null ||
    current === null ||
    resistance === null ||
    power === null ||
    !Number.isFinite(voltage) ||
    !Number.isFinite(current) ||
    !Number.isFinite(resistance) ||
    !Number.isFinite(power)
  ) {
    return fail("Those inputs do not produce a finite result. Check the values.");
  }
  if (resistance <= 0) {
    return fail("The resulting resistance is not positive, which is not physical. Check the inputs.");
  }

  return {
    ok: true,
    primary,
    outputs: [
      makeValue("V", "Voltage", voltage, "V"),
      makeValue("I", "Current", current, "A"),
      makeValue("R", "Resistance", resistance, "Ω"),
      makeValue("P", "Power", power, "W"),
    ],
    steps,
    notes: [
      "V = I × R and P = V × I link all four quantities, so any two determine the rest.",
    ],
  };
}
