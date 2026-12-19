import { describe, expect, it } from "../support/harness";

import { runSolver, type ExploreOutcome } from "../../lib/circuits/solve";
import { equivalentResistance, rcTiming, voltageDivider } from "../../lib/calc/circuits";

/**
 * The Circuit Explainer's solvers, checked against formulas written out
 * independently in each test.
 *
 * The point is not that the solver returns what it returned last time: every
 * expected number below is recomputed from the physics in the test itself, so a
 * regression in `lib/circuits/solve.ts` fails here rather than silently
 * teaching a student the wrong answer.
 */

/** Read one output by its symbol, failing loudly if the outcome is a refusal. */
function value(outcome: ExploreOutcome, symbol: string): number {
  if (!outcome.ok) throw new Error(`expected success, got: ${outcome.error}`);
  const found = [outcome.primary, ...outcome.others].find(
    (output) => output.symbol === symbol,
  );
  if (!found) {
    const seen = [outcome.primary, ...outcome.others].map((o) => o.symbol).join(", ");
    throw new Error(`no output "${symbol}" (have: ${seen})`);
  }
  return found.value;
}

function errorOf(outcome: ExploreOutcome): string {
  if (outcome.ok) throw new Error("expected a refusal, got a success");
  return outcome.error;
}

describe("series solver", () => {
  const v = { supply: 12, r1: 100, r2: 220 };

  it("computes the loop current from the total resistance", () => {
    const outcome = runSolver("series", v);
    const rEq = v.r1 + v.r2;
    expect(value(outcome, "I")).toBeCloseTo(v.supply / rEq, 12);
    expect(value(outcome, "R_eq")).toBeCloseTo(rEq, 12);
  });

  it("keeps KVL: the drops add back to the supply", () => {
    const outcome = runSolver("series", v);
    const v1 = value(outcome, "V_R1");
    const v2 = value(outcome, "V_R2");
    expect(v1 + v2).toBeCloseTo(v.supply, 12);
    // and each drop is I·R for that resistor
    expect(v1).toBeCloseTo(value(outcome, "I") * v.r1, 12);
  });

  it("gives the larger drop to the larger resistor", () => {
    const outcome = runSolver("series", v);
    expect(value(outcome, "V_R2")).toBeGreaterThan(value(outcome, "V_R1"));
  });

  it("matches the verified calculator engine for the same network", () => {
    const outcome = runSolver("series", v);
    const engine = equivalentResistance({
      resistances: [v.r1, v.r2],
      mode: "series",
    });
    if (!engine.ok) throw new Error("engine refused a valid series network");
    expect(value(outcome, "R_eq")).toBeCloseTo(engine.outputs[0].value, 12);
  });

  it("refuses a zero or negative resistance", () => {
    expect(errorOf(runSolver("series", { supply: 12, r1: 0, r2: 220 }))).toContain(
      "greater than zero",
    );
    expect(errorOf(runSolver("series", { supply: 12, r1: -5, r2: 220 }))).toContain(
      "greater than zero",
    );
  });
});

describe("NE555 astable solver", () => {
  it("computes standard high time, low time, frequency and duty cycle", () => {
    const outcome = runSolver("555-astable", { supply: 5, ra: 1, rb: 10, c: 0.01 });
    expect(value(outcome, "t_H")).toBeCloseTo(Math.LN2 * 11000 * 1e-8, 12);
    expect(value(outcome, "t_L")).toBeCloseTo(Math.LN2 * 10000 * 1e-8, 12);
    expect(value(outcome, "f")).toBeCloseTo(1 / (Math.LN2 * 21000 * 1e-8), 8);
    expect(value(outcome, "D")).toBeCloseTo((11000 / 21000) * 100, 8);
  });
});

describe("parallel solver", () => {
  const v = { supply: 12, r1: 100, r2: 220 };

  it("computes R_eq from the product over the sum", () => {
    const outcome = runSolver("parallel", v);
    expect(value(outcome, "R_eq")).toBeCloseTo((v.r1 * v.r2) / (v.r1 + v.r2), 12);
  });

  it("keeps KCL: the branch currents add to the total", () => {
    const outcome = runSolver("parallel", v);
    const i1 = value(outcome, "I_R1");
    const i2 = value(outcome, "I_R2");
    expect(i1 + i2).toBeCloseTo(value(outcome, "I_total"), 12);
    expect(i1).toBeCloseTo(v.supply / v.r1, 12);
  });

  it("gives an equivalent resistance below the smallest branch", () => {
    const outcome = runSolver("parallel", { supply: 5, r1: 47, r2: 1000 });
    expect(value(outcome, "R_eq")).toBeLessThan(47);
  });

  it("halves the resistance for two equal branches", () => {
    const outcome = runSolver("parallel", { supply: 9, r1: 100, r2: 100 });
    expect(value(outcome, "R_eq")).toBeCloseTo(50, 12);
  });
});

describe("series-parallel solver", () => {
  const v = { supply: 12, r1: 100, r2: 1000, r3: 1500 };

  it("reduces the pair before adding the series element", () => {
    const pair = (v.r2 * v.r3) / (v.r2 + v.r3);
    const outcome = runSolver("series-parallel", v);
    expect(value(outcome, "R_eq")).toBeCloseTo(v.r1 + pair, 12);
  });

  it("splits the pair's current in inverse proportion to resistance", () => {
    const outcome = runSolver("series-parallel", v);
    const i2 = value(outcome, "I_R2");
    const i3 = value(outcome, "I_R3");
    expect(i2 + i3).toBeCloseTo(value(outcome, "I_total"), 12);
    // the smaller resistor carries the larger current
    expect(i2).toBeGreaterThan(i3);
  });

  it("leaves less than the supply across the parallel pair", () => {
    const outcome = runSolver("series-parallel", v);
    expect(value(outcome, "V_pair")).toBeLessThan(v.supply);
    expect(value(outcome, "V_R1") + value(outcome, "V_pair")).toBeCloseTo(v.supply, 12);
  });
});

describe("divider solver", () => {
  it("computes V_out = V·R2/(R1+R2), converting kΩ to Ω", () => {
    const outcome = runSolver("divider", { supply: 9, r1: 2.2, r2: 3.3 });
    expect(value(outcome, "V_out")).toBeCloseTo(9 * (3300 / 5500), 12);
  });

  it("agrees exactly with the audited calculator engine", () => {
    const outcome = runSolver("divider", { supply: 12, r1: 10, r2: 4.7 });
    const engine = voltageDivider({ supplyVoltage: 12, r1: 10_000, r2: 4_700 });
    if (!engine.ok) throw new Error("engine refused a valid divider");
    expect(value(outcome, "V_out")).toBeCloseTo(engine.outputs[0].value, 12);
  });

  it("conserves power using the actual slider values", () => {
    const input = { supply: 9, r1: 2.2, r2: 3.3 };
    const outcome = runSolver("divider", input);
    const current = value(outcome, "I");
    const totalPower = value(outcome, "P_total");
    const powerR1 = value(outcome, "P_R1");
    const powerR2 = value(outcome, "P_R2");

    expect(value(outcome, "V_out")).toBeCloseTo(input.supply * (3300 / 5500), 12);
    expect(current).toBeCloseTo(input.supply / 5500, 12);
    expect(totalPower).toBeCloseTo(input.supply * current, 12);
    expect(powerR1).toBeCloseTo(current * current * 2200, 12);
    expect(powerR2).toBeCloseTo(current * current * 3300, 12);
    expect(powerR1 + powerR2).toBeCloseTo(totalPower, 12);
  });

  it("reports the tapped fraction as a percentage, not with an SI prefix", () => {
    // A lower leg under 1 % used to render as "467.8 m%" before the audit.
    const outcome = runSolver("divider", { supply: 10, r1: 10, r2: 0.047 });
    if (!outcome.ok) throw new Error(outcome.error);
    const ratio = [outcome.primary, ...outcome.others].find((o) => o.symbol === "ratio");
    expect(ratio).toBeDefined();
    expect(ratio?.formatted).toContain("%");
    expect(ratio?.formatted).not.toContain("m%");
  });

  it("refuses a zero resistance", () => {
    expect(errorOf(runSolver("divider", { supply: 9, r1: 0, r2: 1 }))).toContain(
      "greater than 0",
    );
  });
});

describe("RC charging solver", () => {
  const v = { supply: 5, r: 10, c: 100, t: 500 };

  it("computes τ = RC with kΩ and µF converted to SI", () => {
    const outcome = runSolver("rc-charge", v);
    expect(value(outcome, "τ")).toBeCloseTo(10_000 * 100e-6, 12);
  });

  it("follows v_C(t) = V(1 − e^(−t/τ))", () => {
    const outcome = runSolver("rc-charge", v);
    const tau = 10_000 * 100e-6;
    const expected = 5 * (1 - Math.exp(-0.5 / tau));
    expect(value(outcome, "v_C")).toBeCloseTo(expected, 12);
  });

  it("reaches 63.2 % of the supply after exactly one time constant", () => {
    // τ = 1 s here, so t = 1000 ms is one time constant.
    const outcome = runSolver("rc-charge", { supply: 5, r: 10, c: 100, t: 1000 });
    expect(value(outcome, "charged")).toBeCloseTo(63.21205588, 6);
  });

  it("starts at zero volts and full current at t = 0", () => {
    const outcome = runSolver("rc-charge", { supply: 5, r: 10, c: 100, t: 0 });
    expect(value(outcome, "v_C")).toBeCloseTo(0, 12);
    expect(value(outcome, "i")).toBeCloseTo(5 / 10_000, 12);
  });

  it("matches the verified calculator engine's time constant", () => {
    const outcome = runSolver("rc-charge", v);
    const engine = rcTiming({ resistance: 10_000, capacitance: 100e-6 });
    if (!engine.ok) throw new Error("engine refused a valid RC network");
    expect(value(outcome, "τ")).toBeCloseTo(engine.outputs[0].value, 12);
  });

  it("refuses a negative time", () => {
    expect(errorOf(runSolver("rc-charge", { supply: 5, r: 10, c: 100, t: -1 }))).toContain(
      "zero or greater",
    );
  });
});

describe("RL solver", () => {
  const v = { supply: 12, r: 100, l: 100, t: 1 };

  it("computes τ = L/R", () => {
    const outcome = runSolver("rl", v);
    expect(value(outcome, "τ")).toBeCloseTo(0.1 / 100, 12);
  });

  it("follows i(t) = (V/R)(1 − e^(−t/τ))", () => {
    const outcome = runSolver("rl", v);
    const tau = 0.1 / 100;
    expect(value(outcome, "i_L")).toBeCloseTo(0.12 * (1 - Math.exp(-0.001 / tau)), 12);
  });

  it("puts the whole supply across L at t = 0", () => {
    const outcome = runSolver("rl", { ...v, t: 0 });
    expect(value(outcome, "i_L")).toBeCloseTo(0, 12);
    expect(value(outcome, "V_L")).toBeCloseTo(12, 12);
    expect(value(outcome, "V_R")).toBeCloseTo(0, 12);
  });

  it("settles at V/R with no voltage across L", () => {
    const outcome = runSolver("rl", { ...v, t: 100_000 });
    expect(value(outcome, "i_L")).toBeCloseTo(0.12, 9);
    expect(value(outcome, "V_L")).toBeCloseTo(0, 9);
  });

  it("shortens the transient when R rises, because τ = L/R", () => {
    const slow = runSolver("rl", { ...v, r: 100 });
    const fast = runSolver("rl", { ...v, r: 400 });
    expect(value(fast, "τ")).toBeLessThan(value(slow, "τ"));
  });
});

describe("forward-biased diode solver", () => {
  it("computes I = (V_S − V_F)/R", () => {
    const outcome = runSolver("diode-forward", { supply: 5, r: 330, vf: 0.7 });
    expect(value(outcome, "I")).toBeCloseTo(4.3 / 330, 12);
  });

  it("gives the resistor the rest of the supply", () => {
    const outcome = runSolver("diode-forward", { supply: 5, r: 330, vf: 0.7 });
    expect(value(outcome, "V_R")).toBeCloseTo(5 - 0.7, 9);
  });

  it("reports zero current when the supply cannot forward bias the diode", () => {
    const outcome = runSolver("diode-forward", { supply: 0.5, r: 330, vf: 0.7 });
    expect(value(outcome, "I")).toBe(0);
    if (!outcome.ok) throw new Error("expected a success");
    expect(outcome.steps[0].result).toContain("not forward biased");
  });
});

describe("zener regulator solver", () => {
  const v = { supply: 12, rs: 470, vz: 6.2, rl: 1000 };

  it("computes I_Z = I_S − I_L", () => {
    const outcome = runSolver("zener", v);
    const is = (12 - 6.2) / 470;
    const il = 6.2 / 1000;
    expect(value(outcome, "I_S")).toBeCloseTo(is, 12);
    expect(value(outcome, "I_L")).toBeCloseTo(il, 12);
    expect(value(outcome, "I_Z")).toBeCloseTo(is - il, 12);
  });

  it("holds the output at V_Z while the zener conducts", () => {
    const outcome = runSolver("zener", v);
    expect(value(outcome, "V_out")).toBeCloseTo(6.2, 12);
  });

  it("reports a starved zener as negative current rather than pretending to regulate", () => {
    // 100 Ω load draws 62 mA; the series resistor can only supply 12.3 mA.
    const outcome = runSolver("zener", { ...v, rl: 100 });
    expect(value(outcome, "I_Z")).toBeLessThan(0);
    if (!outcome.ok) throw new Error("expected a success");
    expect(outcome.note).toContain("starved");
  });

  it("refuses a supply that cannot reach breakdown", () => {
    expect(errorOf(runSolver("zener", { ...v, supply: 5 }))).toContain("must exceed");
  });
});

describe("half-wave rectifier solver", () => {
  const v = { vrms: 12, frequency: 50, vf: 0.7 };

  it("computes the peak as √2 × V_rms", () => {
    const outcome = runSolver("half-wave", v);
    expect(value(outcome, "V_p")).toBeCloseTo(Math.SQRT2 * 12, 12);
  });

  it("computes V_dc = (V_p − V_F)/π", () => {
    const outcome = runSolver("half-wave", v);
    expect(value(outcome, "V_dc")).toBeCloseTo((Math.SQRT2 * 12 - 0.7) / Math.PI, 12);
  });

  it("reports the ripple at the supply frequency", () => {
    const outcome = runSolver("half-wave", v);
    expect(value(outcome, "f_r")).toBe(50);
  });

  it("reports the peak inverse voltage as the full peak", () => {
    const outcome = runSolver("half-wave", v);
    expect(value(outcome, "PIV")).toBeCloseTo(Math.SQRT2 * 12, 12);
  });

  it("refuses an input too small to overcome the diode drop", () => {
    expect(errorOf(runSolver("half-wave", { ...v, vrms: 0.3 }))).toContain("nothing rectifies");
  });
});

describe("bridge rectifier solver", () => {
  const v = { vrms: 12, frequency: 50, vf: 0.7 };

  it("computes V_dc = 2(V_p − 2V_F)/π", () => {
    const outcome = runSolver("bridge", v);
    expect(value(outcome, "V_dc")).toBeCloseTo((2 * (Math.SQRT2 * 12 - 1.4)) / Math.PI, 12);
  });

  it("doubles both the average and the ripple frequency against half-wave", () => {
    const half = runSolver("half-wave", v);
    const full = runSolver("bridge", v);
    expect(value(full, "f_r")).toBe(2 * value(half, "f_r"));
    // two diode drops, but twice the pulses: the bridge still wins
    expect(value(full, "V_dc")).toBeGreaterThan(value(half, "V_dc"));
  });

  it("loses two diode drops from the peak", () => {
    const outcome = runSolver("bridge", v);
    expect(value(outcome, "V_p,out")).toBeCloseTo(Math.SQRT2 * 12 - 1.4, 12);
  });
});

describe("BJT common-emitter solver", () => {
  const v = { vcc: 12, rb: 470, rc: 2.2, beta: 100 };

  it("computes I_B from a 0.7 V base-emitter drop", () => {
    const outcome = runSolver("bjt-ce", v);
    expect(value(outcome, "I_B")).toBeCloseTo((12 - 0.7) / 470_000, 12);
  });

  it("computes I_C = β I_B in the active region", () => {
    const outcome = runSolver("bjt-ce", v);
    const ib = (12 - 0.7) / 470_000;
    expect(value(outcome, "I_C")).toBeCloseTo(100 * ib, 12);
    expect(value(outcome, "V_CE")).toBeCloseTo(12 - 100 * ib * 2200, 9);
  });

  it("stays in the active region for the default bias", () => {
    const outcome = runSolver("bjt-ce", v);
    expect(value(outcome, "V_CE")).toBeGreaterThan(1);
    if (!outcome.ok) throw new Error("expected a success");
    expect(outcome.note).toContain("active region");
  });

  it("saturates instead of reporting a negative V_CE", () => {
    // A 10 kΩ base resistor drives far too much base current.
    const outcome = runSolver("bjt-ce", { ...v, rb: 10 });
    expect(value(outcome, "V_CE")).toBeCloseTo(0.2, 9);
    expect(value(outcome, "I_C")).toBeCloseTo((12 - 0.2) / 2200, 9);
    if (!outcome.ok) throw new Error("expected a success");
    expect(outcome.note).toContain("saturation");
  });

  it("refuses a supply below the base-emitter drop", () => {
    expect(errorOf(runSolver("bjt-ce", { ...v, vcc: 0.5 }))).toContain("must exceed");
  });
});

describe("inverting amplifier solver", () => {
  const v = { vin: 0.5, rin: 10, rf: 100, rail: 12 };

  it("computes A_v = −R_f/R_in and V_out = A_v·V_in", () => {
    const outcome = runSolver("inverting", v);
    expect(value(outcome, "A_v")).toBeCloseTo(-10, 12);
    expect(value(outcome, "V_out")).toBeCloseTo(-5, 12);
    expect(value(outcome, "I_in")).toBeCloseTo(0.00005, 12);
    expect(value(outcome, "I_f")).toBeCloseTo(0.00005, 12);
  });

  it("inverts the sign of the input", () => {
    const positive = runSolver("inverting", v);
    const negative = runSolver("inverting", { ...v, vin: -0.5 });
    expect(value(positive, "V_out")).toBeLessThan(0);
    expect(value(negative, "V_out")).toBeGreaterThan(0);
  });

  it("clips at the supply rail instead of exceeding it", () => {
    const outcome = runSolver("inverting", { ...v, vin: 2 });
    expect(value(outcome, "V_out")).toBeCloseTo(-12, 12);
    expect(value(outcome, "V_out,ideal")).toBeCloseTo(-20, 12);
    if (!outcome.ok) throw new Error("expected a success");
    expect(outcome.note).toContain("clips");
    expect(value(outcome, "I_f")).toBeCloseTo(0.00012, 12);
  });

  it("rejects zero and invalid resistor values", () => {
    expect(errorOf(runSolver("inverting", { ...v, rin: 0 }))).toContain("greater than zero");
    expect(errorOf(runSolver("inverting", { ...v, rf: Number.NaN }))).toContain("greater than zero");
  });
});

describe("non-inverting amplifier solver", () => {
  const v = { vin: 0.5, rf: 100, r1: 10, rail: 12 };

  it("computes A_v = 1 + R_f/R₁ and V_out = A_v·V_in", () => {
    const outcome = runSolver("non-inverting", v);
    expect(value(outcome, "A_v")).toBeCloseTo(11, 12);
    expect(value(outcome, "V_out")).toBeCloseTo(5.5, 12);
  });

  it("keeps the output in phase with the input", () => {
    const outcome = runSolver("non-inverting", { ...v, vin: -0.5 });
    expect(value(outcome, "V_out")).toBeLessThan(0);
  });

  it("cannot give a gain below 1", () => {
    const outcome = runSolver("non-inverting", { ...v, rf: 0 });
    expect(value(outcome, "A_v")).toBeCloseTo(1, 12);
    expect(value(outcome, "V_out")).toBeCloseTo(v.vin, 12);
  });

  it("clips at the rail", () => {
    const outcome = runSolver("non-inverting", { ...v, vin: 2 });
    expect(value(outcome, "V_out")).toBeCloseTo(12, 12);
  });
});

describe("solver registry", () => {
  it("rejects an unknown solver id", () => {
    // @ts-expect-error — deliberately not a SolverId
    const outcome = runSolver("does-not-exist", {});
    expect(errorOf(outcome)).toContain("No solver is registered");
  });

  it("never returns a non-finite value for any solver", () => {
    const ids = [
      "series",
      "parallel",
      "series-parallel",
      "divider",
      "rc-charge",
      "rl",
      "diode-forward",
      "zener",
      "half-wave",
      "bridge",
      "bjt-ce",
      "inverting",
      "non-inverting",
    ] as const;

    for (const id of ids) {
      // One set of plausible lab values per solver; all must produce finite output.
      const outcome = runSolver(id, {
        supply: 12,
        r1: 100,
        r2: 220,
        r3: 330,
        r: 100,
        c: 100,
        l: 100,
        t: 1,
        vf: 0.7,
        rs: 470,
        vz: 6.2,
        rl: 1000,
        vrms: 12,
        frequency: 50,
        vcc: 12,
        rb: 470,
        rc: 2.2,
        beta: 100,
        vin: 0.5,
        rin: 10,
        rf: 100,
        rail: 12,
      });

      if (!outcome.ok) continue;
      for (const output of [outcome.primary, ...outcome.others]) {
        expect(Number.isFinite(output.value)).toBe(true);
        expect(output.formatted).not.toBe("—");
      }
    }
  });
});

describe("RC filters", () => {
  // 10 kΩ and 10 nF give τ = 100 µs and f_c ≈ 1591.5 Hz.
  const values = { r: 10, c: 10, f: 1592, vin: 1 };

  it("computes the cutoff from 1/(2πRC)", () => {
    const expected = 1 / (2 * Math.PI * 10e3 * 10e-9);
    expect(value(runSolver("low-pass", values), "f_c")).toBeCloseTo(expected, 6);
    expect(value(runSolver("high-pass", values), "f_c")).toBeCloseTo(expected, 6);
  });

  it("gives 1/√2 at the cutoff for both kinds", () => {
    const atCutoff = { ...values, f: 1 / (2 * Math.PI * 10e3 * 10e-9) };
    expect(value(runSolver("low-pass", atCutoff), "|H|")).toBeCloseTo(1 / Math.SQRT2, 4);
    expect(value(runSolver("high-pass", atCutoff), "|H|")).toBeCloseTo(1 / Math.SQRT2, 4);
  });

  it("passes a low frequency through a low-pass filter", () => {
    const outcome = runSolver("low-pass", { ...values, f: 10 });
    // f/f_c = 0.00628, so |H| = 0.99998.
    expect(value(outcome, "|H|")).toBeCloseTo(0.99998, 4);
  });

  it("rejects a high frequency on a low-pass filter", () => {
    const outcome = runSolver("low-pass", { ...values, f: 100000 });
    // f/f_c = 62.8, so |H| = 0.0159.
    expect(value(outcome, "|H|")).toBeCloseTo(0.0159, 3);
  });

  it("does the opposite for a high-pass filter", () => {
    const low = runSolver("high-pass", { ...values, f: 10 });
    const high = runSolver("high-pass", { ...values, f: 100000 });
    expect(value(low, "|H|")).toBeLessThan(0.01);
    expect(value(high, "|H|")).toBeGreaterThan(0.99);
  });

  it("scales the output amplitude by the gain", () => {
    const outcome = runSolver("low-pass", { ...values, f: 1000, vin: 4 });
    const gain = value(outcome, "|H|");
    if (!outcome.ok) throw new Error("expected success");
    expect(outcome.primary.value).toBeCloseTo(4 * gain, 6);
  });

  it("reports the phase as a lag for low-pass and a lead for high-pass", () => {
    const atCutoff = { ...values, f: 1 / (2 * Math.PI * 10e3 * 10e-9) };
    expect(value(runSolver("low-pass", atCutoff), "φ")).toBeCloseTo(-45, 3);
    expect(value(runSolver("high-pass", atCutoff), "φ")).toBeCloseTo(45, 3);
  });

  it("reports the gain in decibels as 20 log₁₀|H|", () => {
    const outcome = runSolver("low-pass", { ...values, f: 100000 });
    const gain = value(outcome, "|H|");
    expect(value(outcome, "|H|_dB")).toBeCloseTo(20 * Math.log10(gain), 6);
  });

  it("computes the series current from the impedance", () => {
    const outcome = runSolver("high-pass", { ...values, f: 1591.5, vin: 2 });
    const reactance = 1 / (2 * Math.PI * 1591.5 * 10e-9);
    const expected = 2 / Math.hypot(10e3, reactance);
    expect(value(outcome, "I")).toBeCloseTo(expected, 6);
  });

  it("refuses a zero frequency rather than dividing by zero", () => {
    const outcome = runSolver("low-pass", { ...values, f: 0 });
    if (outcome.ok) throw new Error("expected a refusal");
    expect(outcome.error).toContain("frequency");
  });

  it("refuses a zero capacitance", () => {
    const outcome = runSolver("high-pass", { ...values, c: 0 });
    if (outcome.ok) throw new Error("expected a refusal");
    expect(outcome.error).toContain("capacitance");
  });

  it("shows the working, not just the answer", () => {
    const outcome = runSolver("low-pass", values);
    if (!outcome.ok) throw new Error("expected success");
    expect(outcome.steps).toHaveLength(4);
    expect(outcome.steps[1].formula).toContain("f_c = 1 / (2π R C)");
  });
});
