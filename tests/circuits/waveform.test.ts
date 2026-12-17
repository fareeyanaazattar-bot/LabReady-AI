import { describe, expect, it } from "../support/harness";

import {
  filterMagnitude,
  filterPhase,
  firstOrderResponse,
  responseBottomDb,
  responseTopDb,
  toDecibels,
} from "../../lib/circuits/response";
import { runSolver } from "../../lib/circuits/solve";
import {
  WAVE_SAMPLES,
  amplifierWave,
  astable555Wave,
  filterWave,
  rcChargeWave,
  rectifierWave,
  rlRiseWave,
} from "../../lib/circuits/waveform";
import { waveformFor } from "../../lib/circuits/waveform-for";

/**
 * The plotted maths.
 *
 * A waveform that looks plausible is not evidence that it is right, so these
 * checks test the expressions themselves: the endpoints of a transient, the
 * average of a rectified sine against the textbook V_p/π, the −3 dB point, and
 * the fact that a first-order filter scales a sine without reshaping it.
 */

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function peakOf(values: readonly number[]): number {
  return values.reduce((max, value) => Math.max(max, value), 0);
}

function minimumOf(values: readonly number[]): number {
  return values.reduce((min, value) => Math.min(min, value), 0);
}

describe("RC transient", () => {
  const wave = rcChargeWave({ supply: 10, resistance: 1000, capacitance: 1e-3 });
  const voltage = wave.traces[0].points;
  const current = wave.traces[1].points;

  it("starts uncharged and settles at the supply", () => {
    expect(voltage[0]).toBe(0);
    // Five time constants is 99.3 % of the way there, not exactly there.
    expect(voltage[voltage.length - 1]).toBeGreaterThan(9.9);
    expect(voltage[voltage.length - 1]).toBeLessThanOrEqual(10);
  });

  it("reaches 63.2 % of the supply after one time constant", () => {
    // τ = 1 kΩ × 1 mF = 1 s, and the window is 5τ.
    const index = Math.round((WAVE_SAMPLES - 1) / 5);
    expect(voltage[index]).toBeCloseTo(10 * (1 - Math.exp(-1)), 1);
  });

  it("draws the current falling from its largest value", () => {
    expect(current[0]).toBeCloseTo(10 / 1000, 6);
    expect(current[current.length - 1]).toBeLessThan(current[0] / 100);
  });

  it("keeps the two traces in different units so they never share a scale", () => {
    expect(wave.traces[0].unit).toBe("V");
    expect(wave.traces[1].unit).toBe("A");
  });
});

describe("RL transient", () => {
  const wave = rlRiseWave({ supply: 12, resistance: 100, inductance: 0.1 });
  const current = wave.traces[0].points;
  const inductorVoltage = wave.traces[1].points;

  it("starts at zero current and settles at V/R", () => {
    expect(current[0]).toBe(0);
    expect(current[current.length - 1]).toBeCloseTo(0.12, 2);
  });

  it("puts the whole supply across the inductor at switch-on", () => {
    expect(inductorVoltage[0]).toBeCloseTo(12, 6);
    expect(inductorVoltage[inductorVoltage.length - 1]).toBeLessThan(0.1);
  });
});

describe("rectifiers", () => {
  const half = rectifierWave({ peak: 12, drop: 0.7, frequency: 50, fullWave: false });
  const full = rectifierWave({ peak: 12, drop: 0.7, frequency: 50, fullWave: true });

  it("never lets a rectified output go negative", () => {
    expect(minimumOf(half.traces[1].points)).toBe(0);
    expect(minimumOf(full.traces[1].points)).toBe(0);
  });

  it("loses one diode drop on a half-wave peak and two on a bridge peak", () => {
    expect(peakOf(half.traces[1].points)).toBeCloseTo(12 - 0.7, 1);
    expect(peakOf(full.traces[1].points)).toBeCloseTo(12 - 1.4, 1);
  });

  it("has a half-wave average close to V_p/π when the diode drop is ignored", () => {
    const ideal = rectifierWave({ peak: 12, drop: 0, frequency: 50, fullWave: false });
    expect(mean(ideal.traces[1].points)).toBeCloseTo(12 / Math.PI, 1);
  });

  it("has a full-wave average close to 2V_p/π when the diode drop is ignored", () => {
    const ideal = rectifierWave({ peak: 12, drop: 0, frequency: 50, fullWave: true });
    expect(mean(ideal.traces[1].points)).toBeCloseTo(24 / Math.PI, 1);
  });

  it("reduces the average once the diode drops are included", () => {
    // The textbook V_p/π and 2V_p/π forms are the zero-drop limits. With a real
    // drop the average falls by a little more than the drop itself, because the
    // diodes also stop conducting near the zero crossings.
    expect(mean(half.traces[1].points)).toBeLessThan(12 / Math.PI);
    expect(mean(full.traces[1].points)).toBeLessThan(24 / Math.PI);
    expect(mean(full.traces[1].points)).toBeGreaterThan(mean(half.traces[1].points));
  });

  it("leaves the input untouched in both cases", () => {
    expect(peakOf(half.traces[0].points)).toBeCloseTo(12, 1);
    expect(minimumOf(half.traces[0].points)).toBeCloseTo(-12, 1);
  });
});

describe("amplifier", () => {
  it("scales without clipping while the output fits inside the rails", () => {
    const wave = amplifierWave({ peak: 0.5, gain: 10, rail: 12, frequency: 1000 });
    expect(peakOf(wave.traces[1].points)).toBeCloseTo(5, 1);
    expect(wave.note).toContain("scaled copy");
  });

  it("clips at the rail and says so when the gain would need more", () => {
    const wave = amplifierWave({ peak: 2, gain: 10, rail: 12, frequency: 1000 });
    expect(peakOf(wave.traces[1].points)).toBeCloseTo(12, 1);
    expect(wave.note).toContain("clamped at the supply rail");
  });
});

describe("filters", () => {
  const cutoff = 1591.55;

  it("is 1/√2 at the cutoff, for both kinds", () => {
    expect(filterMagnitude(cutoff, cutoff, "low-pass")).toBeCloseTo(
      1 / Math.SQRT2,
      4,
    );
    expect(filterMagnitude(cutoff, cutoff, "high-pass")).toBeCloseTo(
      1 / Math.SQRT2,
      4,
    );
  });

  it("puts the phase at −45° and +45° at the cutoff", () => {
    expect(filterPhase(cutoff, cutoff, "low-pass")).toBeCloseTo(-45, 4);
    expect(filterPhase(cutoff, cutoff, "high-pass")).toBeCloseTo(45, 4);
  });

  it("approaches −20 dB per decade beyond the corner", () => {
    const decadeAbove = filterMagnitude(cutoff * 10, cutoff, "low-pass");
    const twoDecadesAbove = filterMagnitude(cutoff * 100, cutoff, "low-pass");
    expect(toDecibels(decadeAbove)).toBeCloseTo(-20.04, 0);
    expect(toDecibels(twoDecadesAbove)).toBeCloseTo(-40.01, 0);
  });

  it("sweeps symmetrically about the cutoff and brackets −3 dB", () => {
    const sweep = firstOrderResponse({ cutoff, kind: "low-pass" });
    expect(sweep).toHaveLength(120);
    expect(sweep[0].frequency).toBeLessThan(cutoff);
    expect(sweep[sweep.length - 1].frequency).toBeGreaterThan(cutoff);

    const atCutoff = sweep.reduce((closest, point) =>
      Math.abs(point.frequency - cutoff) < Math.abs(closest.frequency - cutoff)
        ? point
        : closest,
    );
    expect(atCutoff.gainDb).toBeCloseTo(-3, 0);
    expect(responseTopDb(sweep)).toBeGreaterThanOrEqual(0);
    expect(responseBottomDb(sweep)).toBeLessThanOrEqual(-40);
  });

  it("keeps the sine's shape and only changes its amplitude and phase", () => {
    const wave = filterWave({
      peak: 1,
      frequency: cutoff,
      cutoff,
      kind: "low-pass",
    });

    const input = wave.traces[0].points;
    const output = wave.traces[1].points;

    // Same frequency and shape: the RMS is scaled by |H|, and the output is
    // still a sine (a sine's peak-to-RMS ratio is √2 whatever its phase).
    const rms = (points: readonly number[]) =>
      Math.sqrt(mean(points.map((point) => point * point)));
    expect(rms(output) / rms(input)).toBeCloseTo(1 / Math.SQRT2, 1);
    expect(peakOf(output) / rms(output)).toBeCloseTo(Math.SQRT2, 0);

    // At the cutoff the output is 1/√2 of the input.
    expect(peakOf(output)).toBeCloseTo(peakOf(input) / Math.SQRT2, 1);
  });
});

describe("waveform for a set of controls", () => {
  it("builds an RC transient from the slider values in their own units", () => {
    const outcome = runSolver("rc-charge", { supply: 5, r: 10, c: 100, t: 500 });
    const wave = waveformFor("rc-charge", { supply: 5, r: 10, c: 100, t: 500 }, outcome);

    expect(wave).toBeDefined();
    // τ = 10 kΩ × 100 µF = 1 s.
    expect(wave?.duration).toBeCloseTo(5, 6);
  });

  it("builds a rectifier trace from the solver's own peak", () => {
    const values = { vrms: 12, frequency: 50, vf: 0.7 };
    const outcome = runSolver("half-wave", values);
    const wave = waveformFor("half-wave", values, outcome);

    expect(wave).not.toBeNull();
    // 12 V RMS is 16.97 V peak, less one 0.7 V drop.
    expect(peakOf(wave?.traces[1].points ?? [])).toBeCloseTo(16.27, 1);
  });

  it("builds a filter trace at the cutoff the solver computed", () => {
    const values = { r: 10, c: 10, f: 1592, vin: 1 };
    const outcome = runSolver("low-pass", values);
    const wave = waveformFor("filter", values, outcome, "low-pass");

    expect(wave).toBeDefined();
    expect(peakOf(wave?.traces[1].points ?? [])).toBeCloseTo(0.707, 2);
  });

  it("returns nothing rather than a shape the model does not support", () => {
    expect(waveformFor("rc-charge", { supply: 5 }, undefined)).toBeNull();
    expect(waveformFor("filter", { r: 10 }, undefined, "low-pass")).toBeNull();
    expect(waveformFor("amplifier", { vin: 0, rail: 12 }, undefined)).toBeNull();
  });
});

describe("NE555 astable waveform", () => {
  it("shows a square output and capacitor thresholds", () => {
    const wave = astable555Wave({ supply: 5, ra: 1e3, rb: 10e3, capacitance: 10e-9 });
    const output = wave.traces[0].points;
    const capacitor = wave.traces[1].points;

    expect(output[0]).toBe(5);
    expect(Math.min(...output)).toBe(0);
    expect(Math.max(...output)).toBe(5);
    expect(capacitor[0]).toBeCloseTo(5 / 3, 5);
    expect(Math.max(...capacitor)).toBeCloseTo((2 * 5) / 3, 2);
    expect(wave.note).toContain("R_A + R_B");
  });
});
