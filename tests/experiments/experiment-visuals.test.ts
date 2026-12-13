import { describe, expect, it } from "../support/harness";

import {
  commonEmitterWave,
  defaultVisualizationValues,
  experimentVisualization,
  filteredRectifierWave,
} from "../../lib/experiments/experiment-visuals";
import { EXPERIMENTS } from "../../lib/experiments";

/**
 * The experiment-to-visualisation mapping.
 *
 * The claim this module makes is narrow and testable: for every experiment, the
 * Waveform button shows either a signal derived from that experiment's own
 * equations, or a characteristic curve, or an explanation of why neither
 * applies — never an empty panel and never a generic sine wave.
 *
 * The physics is checked the way the experiment is marked: a rectifier must
 * rectify, an amplifier must invert, and a capacitor must charge on RC.
 */

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function peakOf(values: readonly number[]): number {
  return values.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
}

const WAVE_EXPERIMENTS = [
  ["rectifiers", "half-wave"],
  ["rectifiers", "centre-tap-full-wave"],
  ["rectifiers", "bridge-full-wave"],
  ["rectifiers", "bridge-filtered"],
  ["opamp-amplifiers", "opamp-inverting"],
  ["opamp-amplifiers", "opamp-noninverting"],
  ["rc-transient-response", "rc-charge"],
  ["rc-transient-response", "rc-discharge"],
  ["bjt-common-emitter", "bjt-characteristics"],
] as const;

const GRAPH_EXPERIMENTS = ["pn-junction-diode", "zener-diode", "bjt-common-emitter"] as const;

describe("experiment visualisation mapping", () => {
  it("never returns an empty panel for any experiment in the library", () => {
    for (const experiment of EXPERIMENTS) {
      const visualization = experimentVisualization(experiment.slug);
      const hasContent =
        visualization.capture !== undefined ||
        visualization.graphs.length > 0 ||
        typeof visualization.noVisualization === "string";

      expect(hasContent).toBe(true);
      if (visualization.capture === undefined && visualization.graphs.length === 0) {
        expect((visualization.noVisualization ?? "").length).toBeGreaterThan(40);
      }
    }
  });

  it("labels every visualisation as theoretical", () => {
    for (const experiment of EXPERIMENTS) {
      expect(experimentVisualization(experiment.slug).source).toBe("theoretical");
    }
  });

  it("discloses its idealisations whenever it draws something", () => {
    for (const experiment of EXPERIMENTS) {
      const visualization = experimentVisualization(experiment.slug);
      if (visualization.capture || visualization.graphs.length > 0) {
        expect(visualization.assumptions.length).toBeGreaterThan(0);
      }
    }
  });

  it("explains why a DC network has neither a waveform nor a curve", () => {
    for (const slug of ["thevenin-theorem", "norton-theorem", "kirchhoff-laws"]) {
      const visualization = experimentVisualization(slug);
      expect(visualization.capture).toBeUndefined();
      expect(visualization.graphs).toHaveLength(0);
      expect(visualization.noVisualization).toMatch(/DC network/i);
    }
  });

  it("gives every waveform experiment two named CRO channels and a probe plan", () => {
    for (const [slug, configuration] of WAVE_EXPERIMENTS) {
      const visualization = experimentVisualization(slug, {}, configuration);
      expect(visualization.capture).toBeDefined();
      expect(visualization.capture!.channels).toHaveLength(2);
      expect(visualization.capture!.channels[0].channel).toBe("CH1");
      expect(visualization.capture!.channels[1].channel).toBe("CH2");
      expect(visualization.cro?.probes).toHaveLength(2);
      expect((visualization.cro?.ground ?? "").length).toBeGreaterThan(20);
      expect((visualization.cro?.modelNote ?? "").length).toBeGreaterThan(20);
      expect(visualization.capture!.amplitude.length).toBeGreaterThan(5);
      expect(visualization.capture!.phase.length).toBeGreaterThan(5);
    }
  });

  it("gives every characteristic experiment at least one graph with labelled axes", () => {
    for (const slug of GRAPH_EXPERIMENTS) {
      const visualization = experimentVisualization(slug);
      expect(visualization.graphs.length).toBeGreaterThan(0);
      for (const graph of visualization.graphs) {
        expect(graph.xAxis.unit.length).toBeGreaterThan(0);
        expect(graph.yAxis.unit.length).toBeGreaterThan(0);
        expect(graph.xAxis.max).toBeGreaterThan(graph.xAxis.min);
        expect(graph.yAxis.max).toBeGreaterThan(graph.yAxis.min);
        expect(graph.curves.length).toBeGreaterThan(0);
        expect(graph.explanation.length).toBeGreaterThan(40);
      }
    }
  });

  it("seeds every parameter to a value inside its own range", () => {
    for (const experiment of EXPERIMENTS) {
      const values = defaultVisualizationValues(experiment.slug);
      for (const parameter of experimentVisualization(experiment.slug).parameters) {
        const value = values[parameter.key];
        expect(value).toBeGreaterThanOrEqual(parameter.min);
        expect(value).toBeLessThanOrEqual(parameter.max);
      }
    }
  });
});

describe("rectifier waveforms", () => {
  it("half-wave blocks the negative half instead of inverting it", () => {
    const visualization = experimentVisualization("rectifiers", {}, "half-wave");
    const input = visualization.capture!.channels[0].trace.points;
    const output = visualization.capture!.channels[1].trace.points;

    // The input must go negative; the output must never do so.
    expect(peakOf(input)).toBeGreaterThan(0);
    expect(Math.min(...input)).toBeLessThan(0);
    expect(Math.min(...output)).toBeGreaterThanOrEqual(0);

    // And the output must be flat for a full half of the input period.
    const flat = output.filter((point) => point === 0).length;
    expect(flat / output.length).toBeGreaterThan(0.4);
  });

  it("half-wave averages to the textbook V_m/π, allowing for the diode drop", () => {
    const visualization = experimentVisualization("rectifiers", { peak: 12 }, "half-wave");
    const output = visualization.capture!.channels[1].trace.points;

    // Exact mean of max(0, V sinθ − Vd) over a full cycle:
    //   (1/π)[ V cosθ₁ − Vd (π/2 − θ₁) ],  θ₁ = asin(Vd/V)
    // The familiar V_m/π is the Vd = 0 special case; with a real drop the output
    // is lower by roughly half a diode drop, which is what a meter reads.
    const theta = Math.asin(0.7 / 12);
    const expected = (1 / Math.PI) * (12 * Math.cos(theta) - 0.7 * (Math.PI / 2 - theta));

    expect(expected).toBeGreaterThan(3.4);
    expect(mean(output)).toBeCloseTo(expected, 1);
  });

  it("full-wave reaches the load on both half cycles and loses one drop", () => {
    const centreTap = experimentVisualization("rectifiers", { peak: 12 }, "centre-tap-full-wave");
    const output = centreTap.capture!.channels[1].trace.points;

    expect(Math.min(...output)).toBeGreaterThanOrEqual(0);
    // Both halves reach the load, so the output is flat only at the zero
    // crossings, not for a whole half cycle.
    expect(output.filter((point) => point === 0).length / output.length).toBeLessThan(0.05);
    expect(peakOf(output)).toBeCloseTo(12 - 0.7, 1);

    // Twice the half-wave mean, from the same integral.
    const theta = Math.asin(0.7 / 12);
    const expected =
      (2 / Math.PI) * (12 * Math.cos(theta) - 0.7 * (Math.PI / 2 - theta));
    expect(mean(output)).toBeCloseTo(expected, 1);
  });

  it("a bridge loses two diode drops, not one", () => {
    const bridge = experimentVisualization("rectifiers", { peak: 12 }, "bridge-full-wave");
    const centreTap = experimentVisualization("rectifiers", { peak: 12 }, "centre-tap-full-wave");

    expect(peakOf(bridge.capture!.channels[1].trace.points)).toBeCloseTo(12 - 1.4, 1);
    expect(peakOf(bridge.capture!.channels[1].trace.points)).toBeLessThan(
      peakOf(centreTap.capture!.channels[1].trace.points),
    );
  });

  it("a reservoir capacitor raises the mean output and leaves a ripple", () => {
    const unfiltered = experimentVisualization("rectifiers", { peak: 12 }, "bridge-full-wave");
    const filtered = experimentVisualization("rectifiers", { peak: 12 }, "bridge-filtered");

    const unfilteredMean = mean(unfiltered.capture!.channels[1].trace.points);
    const filteredOutput = filtered.capture!.channels[1].trace.points;
    const filteredMean = mean(filteredOutput);

    expect(filteredMean).toBeGreaterThan(unfilteredMean);

    const ripple = peakOf(filteredOutput) - Math.min(...filteredOutput);
    expect(ripple).toBeGreaterThan(0);
    expect(ripple).toBeLessThan(peakOf(filteredOutput));
  });

  it("ripple grows when the capacitor is made smaller", () => {
    const big = filteredRectifierWave({
      peak: 12,
      drop: 0.7,
      frequency: 50,
      resistance: 1000,
      capacitance: 2200e-6,
    });
    const small = filteredRectifierWave({
      peak: 12,
      drop: 0.7,
      frequency: 50,
      resistance: 1000,
      capacitance: 100e-6,
    });
    expect(small.ripple).toBeGreaterThan(big.ripple);
  });
});

describe("common-emitter amplifier waveform", () => {
  it("inverts the input: the output falls when the input rises", () => {
    const model = commonEmitterWave({
      // Small signal, so the stage stays inside its rails and the inversion is
      // measured on the linear part of the curve rather than through a clip.
      inputPeak: 0.002,
      frequency: 1000,
      supply: 12,
      collectorResistance: 2200,
      baseResistance: 470_000,
      beta: 200,
      loadResistance: 10_000,
    });

    expect(model.clipped).toBe(false);

    // A 180° inversion is a correlation of −1 between input and output. Testing
    // the correlation rather than sample signs avoids the degenerate samples at
    // the zero crossings, where both traces are zero.
    const inputMean = mean(model.input);
    const outputMean = mean(model.output);
    let covariance = 0;
    let inputVariance = 0;
    let outputVariance = 0;

    for (let index = 0; index < model.input.length; index += 1) {
      const dx = model.input[index] - inputMean;
      const dy = model.output[index] - outputMean;
      covariance += dx * dy;
      inputVariance += dx * dx;
      outputVariance += dy * dy;
    }

    const correlation = covariance / Math.sqrt(inputVariance * outputVariance);
    expect(correlation).toBeLessThan(-0.99);
  });

  it("is biased at V_CC − I_C R_C, above the saturation floor", () => {
    const model = commonEmitterWave({
      inputPeak: 0.001,
      frequency: 1000,
      supply: 12,
      collectorResistance: 2200,
      baseResistance: 470_000,
      beta: 200,
      loadResistance: 10_000,
    });

    // I_B = (12 − 0.7)/470 kΩ = 24 µA, I_C = 4.8 mA, V_CE = 12 − 4.8m × 2.2k ≈ 1.44 V.
    expect(model.quiescent).toBeCloseTo(1.44, 1);
    expect(model.gain).toBeGreaterThan(10);
  });

  it("clips at the rails when driven hard, rather than leaving the supply", () => {
    const model = commonEmitterWave({
      inputPeak: 0.2,
      frequency: 1000,
      supply: 12,
      collectorResistance: 2200,
      baseResistance: 470_000,
      beta: 200,
      loadResistance: 10_000,
    });

    expect(model.clipped).toBe(true);
    expect(Math.max(...model.output)).toBeLessThanOrEqual(12 + 1e-9);
    expect(Math.min(...model.output)).toBeGreaterThanOrEqual(0.2 - 1e-9);
  });
});

describe("RC transients", () => {
  it("charging reaches 63.2 % of the supply after one time constant", () => {
    const visualization = experimentVisualization(
      "rc-transient-response",
      { supply: 10, resistance: 10, capacitance: 100 },
      "rc-charge",
    );
    const points = visualization.capture!.channels[1].trace.points;
    const duration = visualization.capture!.duration;
    const atTau = points[Math.round(points.length / 5)];

    // Five time constants are drawn, so the one-τ sample sits a fifth of the way in.
    expect(atTau).toBeGreaterThan(6);
    expect(atTau).toBeLessThan(6.7);
    expect(duration).toBeCloseTo(5, 1);
  });

  it("discharging decays to 36.8 % after one time constant", () => {
    const visualization = experimentVisualization(
      "rc-transient-response",
      { supply: 10, resistance: 10, capacitance: 100 },
      "rc-discharge",
    );
    const points = visualization.capture!.channels[1].trace.points;
    const atTau = points[Math.round(points.length / 5)];

    expect(atTau).toBeGreaterThan(3.4);
    expect(atTau).toBeLessThan(4);
  });

  it("the resistor and capacitor voltages are equal and opposite in discharge", () => {
    const visualization = experimentVisualization(
      "rc-transient-response",
      {},
      "rc-discharge",
    );
    const resistor = visualization.capture!.channels[0].trace.points;
    const capacitor = visualization.capture!.channels[1].trace.points;

    for (let index = 0; index < resistor.length; index += 17) {
      expect(resistor[index] + capacitor[index]).toBeCloseTo(0, 9);
    }
  });
});

describe("op-amp amplifiers", () => {
  it("inverts for the inverting configuration and not for the non-inverting one", () => {
    const inverting = experimentVisualization(
      "opamp-amplifiers",
      { inputAmplitude: 0.2, feedbackResistance: 100, inputResistance: 10 },
      "opamp-inverting",
    );
    const nonInverting = experimentVisualization(
      "opamp-amplifiers",
      { inputAmplitude: 0.2, feedbackResistance: 100, inputResistance: 10 },
      "opamp-noninverting",
    );

    const inOut = inverting.capture!.channels[1].trace.points;
    const inIn = inverting.capture!.channels[0].trace.points;
    const nonOut = nonInverting.capture!.channels[1].trace.points;
    const nonIn = nonInverting.capture!.channels[0].trace.points;

    expect(Math.sign(inOut[10])).toBe(-Math.sign(inIn[10]));
    expect(Math.sign(nonOut[10])).toBe(Math.sign(nonIn[10]));
  });

  it("applies A = −R_f/R_in and A = 1 + R_f/R_in", () => {
    const inverting = experimentVisualization(
      "opamp-amplifiers",
      { inputAmplitude: 0.2, feedbackResistance: 100, inputResistance: 10, rail: 15 },
      "opamp-inverting",
    );
    const nonInverting = experimentVisualization(
      "opamp-amplifiers",
      { inputAmplitude: 0.2, feedbackResistance: 100, inputResistance: 10, rail: 15 },
      "opamp-noninverting",
    );

    expect(peakOf(inverting.capture!.channels[1].trace.points)).toBeCloseTo(2, 1);
    expect(peakOf(nonInverting.capture!.channels[1].trace.points)).toBeCloseTo(2.2, 1);
  });
});
