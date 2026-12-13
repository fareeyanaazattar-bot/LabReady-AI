import { describe, expect, it } from "../support/harness";

import {
  IDEALITY,
  THERMAL_VOLTAGE,
  bjtInputGraph,
  bjtOutputGraph,
  diodeForwardGraph,
  diodeReverseGraph,
  forwardCurrent,
  zenerGraph,
} from "../../lib/experiments/characteristic";

/**
 * The device curves.
 *
 * A curve that looks like the textbook picture is not evidence that it is right,
 * so these check the physics a marker would check: the knee voltage, the sign
 * and magnitude of the reverse current, monotonicity, and the boundary between
 * the saturation and active regions of a transistor.
 */

function lastPoint(points: readonly { x: number; y: number }[]) {
  return points[points.length - 1];
}

describe("diode forward characteristic", () => {
  it("is negligible well below the knee and reaches ~10 mA near 0.67 V", () => {
    // n = 1.6, I_s = 1 nA: the knee is where a real 1N4001-class part sits.
    const atFourHundred = forwardCurrent(0.4);
    const atKnee = forwardCurrent(0.667);

    expect(atFourHundred).toBeLessThan(1e-4);
    expect(atKnee).toBeGreaterThan(5e-3);
    expect(atKnee).toBeLessThan(2e-2);
  });

  it("rises monotonically with voltage", () => {
    let previous = -Infinity;
    for (let voltage = 0; voltage <= 0.9; voltage += 0.01) {
      const current = forwardCurrent(voltage);
      expect(current).toBeGreaterThanOrEqual(previous);
      previous = current;
    }
  });

  it("uses the stated thermal voltage and ideality factor", () => {
    expect(THERMAL_VOLTAGE).toBeCloseTo(0.025852, 6);
    expect(IDEALITY).toBe(1.6);

    // One decade of current is n·V_T·ln(10) ≈ 95 mV of junction voltage, which
    // is the diagnostic that separates a real diode model from a straight line.
    const low = forwardCurrent(0.5);
    const high = forwardCurrent(0.5 + IDEALITY * THERMAL_VOLTAGE * Math.LN10);
    expect(high / low).toBeCloseTo(10, 1);
  });

  it("flattens the top of the curve when a series resistance is added", () => {
    const ideal = forwardCurrent(0.8, { seriesResistance: 0 });
    const resistive = forwardCurrent(0.8, { seriesResistance: 20 });
    expect(resistive).toBeLessThan(ideal);
  });

  it("draws a forward graph with axes in volts and milliamps", () => {
    const graph = diodeForwardGraph({ maxVoltage: 0.8, seriesResistance: 10 });
    expect(graph.xAxis.unit).toBe("V");
    expect(graph.yAxis.unit).toBe("mA");
    expect(graph.xAxis.min).toBe(0);
    expect(graph.xAxis.max).toBe(0.8);
    expect(graph.curves).toHaveLength(1);
    expect(lastPoint(graph.curves[0].points).x).toBeCloseTo(0.8, 6);
    expect(lastPoint(graph.curves[0].points).y).toBeGreaterThan(0);
    expect(graph.assumptions.length).toBeGreaterThan(0);
  });
});

describe("diode reverse characteristic", () => {
  it("sits at the saturation current until breakdown, then rises steeply", () => {
    const graph = diodeReverseGraph({ maxReverseVoltage: 60, breakdownVoltage: 50 });
    const points = graph.curves[0].points;
    expect(graph.yAxis.unit).toBe("µA");

    const beforeBreakdown = points.find((point) => Math.abs(point.x + 20) < 0.3);
    const pastBreakdown = points.find((point) => Math.abs(point.x + 55) < 0.3);
    expect(beforeBreakdown).toBeDefined();
    expect(pastBreakdown).toBeDefined();

    // Current is negative (opposite to the forward direction) everywhere.
    expect(points.every((point) => point.y <= 0)).toBe(true);
    // And the breakdown current is orders of magnitude larger.
    expect(Math.abs(pastBreakdown!.y)).toBeGreaterThan(Math.abs(beforeBreakdown!.y) * 100);
  });

  it("never becomes positive, even at the far end of the sweep", () => {
    const graph = diodeReverseGraph({ maxReverseVoltage: 80, breakdownVoltage: 50 });
    expect(graph.curves[0].points.every((point) => point.y <= 0)).toBe(true);
  });
});

describe("zener characteristic", () => {
  it("regulates: the breakdown branch moves little in voltage for a large change in current", () => {
    const graph = zenerGraph({ zenerVoltage: 6.2, dynamicResistance: 20 });
    const reverse = graph.curves[0].points;

    const nearKnee = reverse.filter((point) => point.y < -5);
    expect(nearKnee.length).toBeGreaterThan(0);

    // Every point past the knee sits on the line |V| = V_Z + I·r_z, which is
    // what "regulates" means: the current changes, the voltage barely does.
    for (const point of nearKnee) {
      const magnitude = Math.abs(point.x);
      expect(magnitude).toBeGreaterThanOrEqual(6.2 - 1e-9);
      expect(magnitude).toBeCloseTo(6.2 + (Math.abs(point.y) / 1000) * 20, 9);
    }
  });

  it("still behaves as an ordinary diode in forward bias", () => {
    const graph = zenerGraph({ zenerVoltage: 6.2 });
    const forward = graph.curves[1].points;
    expect(forward[0].y).toBeCloseTo(0, 6);
    expect(lastPoint(forward).y).toBeGreaterThan(0);
  });

  it("spans both quadrants, so one graph shows forward and reverse", () => {
    const graph = zenerGraph({ zenerVoltage: 6.2 });
    expect(graph.xAxis.min).toBeLessThan(0);
    expect(graph.xAxis.max).toBeGreaterThan(0);
    expect(graph.curves).toHaveLength(2);
  });
});

describe("BJT input characteristic", () => {
  it("is exponential and separates the V_CE curves only slightly", () => {
    const graph = bjtInputGraph();
    expect(graph.xAxis.unit).toBe("V");
    expect(graph.yAxis.unit).toBe("µA");
    expect(graph.curves).toHaveLength(3);

    for (const curve of graph.curves) {
      const atKnee = curve.points.find((point) => Math.abs(point.x - 0.7) < 0.005);
      expect(atKnee).toBeDefined();
      expect(atKnee!.y).toBeGreaterThan(10);
      expect(atKnee!.y).toBeLessThan(60);
    }

    // The three curves at 0.7 V must be within a few microamps of each other.
    const atKnee = graph.curves.map(
      (curve) => curve.points.find((point) => Math.abs(point.x - 0.7) < 0.005)!.y,
    );
    const spread = Math.max(...atKnee) - Math.min(...atKnee);
    expect(spread).toBeLessThan(5);
  });
});

describe("BJT output characteristic", () => {
  it("separates the curves by beta times the base current", () => {
    const graph = bjtOutputGraph({
      beta: 200,
      baseCurrents: [20e-6, 40e-6],
      maxCollectorEmitterVoltage: 12,
    });

    const atTwelve = graph.curves.map(
      (curve) => curve.points.find((point) => Math.abs(point.x - 12) < 0.06)!.y,
    );
    // β·I_B in mA, allowing for the Early-effect slope.
    expect(atTwelve[0]).toBeGreaterThan(3.5);
    expect(atTwelve[0]).toBeLessThan(4.5);
    expect(atTwelve[1]).toBeGreaterThan(7.5);
    expect(atTwelve[1]).toBeLessThan(9);
  });

  it("shows a saturation region where the curves collapse together", () => {
    const graph = bjtOutputGraph({ beta: 200, baseCurrents: [20e-6, 80e-6] });
    const atZero = graph.curves.map((curve) => curve.points[0].y);
    expect(atZero[0]).toBeCloseTo(0, 6);
    expect(atZero[1]).toBeCloseTo(0, 6);

    // Halfway through the saturation knee the higher base current is only
    // proportionally higher — it has not yet reached β·I_B.
    const atKnee = graph.curves.map(
      (curve) => curve.points.find((point) => Math.abs(point.x - 0.2) < 0.06)!.y,
    );
    expect(atKnee[1] / atKnee[0]).toBeCloseTo(4, 0);
  });

  it("names the regions it draws", () => {
    const graph = bjtOutputGraph();
    const labels = graph.regions.map((region) => region.label);
    expect(labels).toContain("Saturation");
    expect(labels).toContain("Active");
  });
});
