import { describe, expect, it } from "../support/harness";
import { EXPERIMENTS } from "../../lib/experiments";
import type { ExperimentCircuitAnalysis } from "../../lib/experiments/types";

function assertConnectedTopology(analysis: ExperimentCircuitAnalysis) {
  for (const scene of analysis.scenes) {
    const nodeIds = new Set(scene.nodes.map((node) => node.id));
    const elements = new Map(scene.elements.map((element) => [element.id, element]));

    expect(nodeIds.size).toBe(scene.nodes.length);
    expect(elements.size).toBe(scene.elements.length);

    for (const element of scene.elements) {
      expect(nodeIds.has(element.from)).toBe(true);
      expect(nodeIds.has(element.to)).toBe(true);
      expect(element.from).not.toBe(element.to);
    }

    for (const flow of scene.currentPaths) {
      expect(flow.steps.length).toBeGreaterThan(0);
      let endNode: string | undefined;

      for (const step of flow.steps) {
        const element = elements.get(step.elementId);
        expect(element).not.toBe(undefined);
        if (!element) throw new Error(`Missing current-path element: ${step.elementId}`);
        const start = step.direction === "forward" ? element.from : element.to;
        const end = step.direction === "forward" ? element.to : element.from;
        if (endNode) expect(start).toBe(endNode);
        endNode = end;
      }

      const firstStep = flow.steps[0];
      const firstElement = firstStep ? elements.get(firstStep.elementId) : undefined;
      expect(firstElement).not.toBe(undefined);
      expect(endNode).not.toBe(undefined);
    }

    for (const reference of scene.voltageReferences) {
      expect(nodeIds.has(reference.positiveNode)).toBe(true);
      expect(nodeIds.has(reference.negativeNode)).toBe(true);
      expect(reference.positiveNode).not.toBe(reference.negativeNode);
    }

    for (const componentId of [
      ...scene.resistanceComponents,
      ...scene.inputComponents,
      ...scene.outputComponents,
    ]) {
      expect(elements.has(componentId)).toBe(true);
    }
  }
}

describe("experiment-specific circuit analyses", () => {
  const analyses = EXPERIMENTS.flatMap((experiment) =>
    experiment.circuitAnalysis
      ? [{ experiment, analysis: experiment.circuitAnalysis }]
      : [],
  );

  it("uses the canonical experiment records for every special circuit", () => {
    expect(analyses.map(({ experiment }) => experiment.slug).sort()).toEqual([
      "kirchhoff-laws",
      "norton-theorem",
      "opamp-amplifiers",
      "pn-junction-diode",
      "rc-transient-response",
      "rectifiers",
      "thevenin-theorem",
      "zener-diode",
    ]);
  });

  it("has connected components, current paths and voltage references in every scene", () => {
    for (const { analysis } of analyses) assertConnectedTopology(analysis);
  });

  it("shows all stages needed to derive and reconnect the Thevenin equivalent", () => {
    const analysis = EXPERIMENTS.find((experiment) => experiment.slug === "thevenin-theorem")?.circuitAnalysis;
    expect(analysis?.scenes.map((scene) => scene.id)).toEqual([
      "original-loaded",
      "open-circuit-voltage",
      "source-suppressed-resistance",
      "thevenin-equivalent-loaded",
    ]);
    expect(analysis?.scenes[1]?.voltageReferences.some((item) => item.label.includes("Vₜₕ"))).toBe(true);
    expect(analysis?.scenes[2]?.equations[0]).toBe("Rₜₕ = R₁ ∥ R₂");
    expect(analysis?.scenes[3]?.elements.some((item) => item.id === "rl")).toBe(true);
  });

  it("shows Norton short-circuit measurement, resistance and loaded equivalent", () => {
    const analysis = EXPERIMENTS.find((experiment) => experiment.slug === "norton-theorem")?.circuitAnalysis;
    expect(analysis?.scenes.map((scene) => scene.id)).toEqual([
      "original-open-circuit",
      "short-circuit-current",
      "source-suppressed-norton-resistance",
      "norton-equivalent-loaded",
    ]);
    expect(analysis?.scenes[1]?.elements.some((item) => item.type === "ammeter")).toBe(true);
    expect(analysis?.scenes[2]?.equations[0]).toBe("Rₙ = Rₜₕ = R₁ ∥ R₂");
    expect(analysis?.scenes[3]?.elements.some((item) => item.type === "current-source")).toBe(true);
    expect(analysis?.scenes[3]?.elements.some((item) => item.id === "rl")).toBe(true);
    expect(analysis?.relationship).toContain("Iₙ = Vₜₕ/Rₜₕ");
  });

  it("separates KCL junction currents from KVL signed loop drops", () => {
    const analysis = EXPERIMENTS.find((experiment) => experiment.slug === "kirchhoff-laws")?.circuitAnalysis;
    expect(analysis?.scenes.map((scene) => scene.id)).toEqual(["kcl-node", "kvl-loops"]);
    expect(analysis?.scenes[0]?.currentPaths.map((item) => item.label)).toEqual([
      "I₁ entering Node A",
      "I₂ leaving Node A",
      "I₃ leaving Node A",
    ]);
    expect(analysis?.scenes[1]?.equations[0]).toContain("+Vₛ − V_R₁ − V_R₂ = 0");
    expect(analysis?.scenes[1]?.voltageReferences.find((item) => item.id === "vr1")?.positiveNode).toBe("supply+");
    expect(analysis?.scenes[1]?.voltageReferences.find((item) => item.id === "vr1")?.negativeNode).toBe("junction");
  });

  it("covers each verified variant with its exact laboratory configuration", () => {
    const pn = EXPERIMENTS.find((experiment) => experiment.slug === "pn-junction-diode")?.circuitAnalysis;
    expect(pn?.scenes.map((scene) => scene.id)).toEqual(["pn-forward", "pn-reverse"]);
    expect(pn?.scenes[0]?.elements.find((item) => item.id === "r1")?.value).toBe("1 kΩ");

    const zener = EXPERIMENTS.find((experiment) => experiment.slug === "zener-diode")?.circuitAnalysis;
    expect(zener?.scenes.map((scene) => scene.id)).toEqual(["zener-no-load", "zener-loaded"]);
    expect(zener?.scenes[0]?.elements.find((item) => item.id === "rs")?.value).toBe("390 Ω");

    const rectifiers = EXPERIMENTS.find((experiment) => experiment.slug === "rectifiers")?.circuitAnalysis;
    expect(rectifiers?.scenes.map((scene) => scene.id)).toEqual([
      "half-wave",
      "centre-tap-full-wave",
      "bridge-full-wave",
      "bridge-filtered",
    ]);
    expect(rectifiers?.scenes[3]?.elements.find((item) => item.id === "reservoir")?.value).toBe("470 µF");

    const opamp = EXPERIMENTS.find((experiment) => experiment.slug === "opamp-amplifiers")?.circuitAnalysis;
    expect(opamp?.scenes.map((scene) => scene.id)).toEqual([
      "opamp-inverting",
      "opamp-noninverting",
    ]);
    expect(opamp?.scenes[0]?.elements.find((item) => item.id === "rin")?.value).toBe("1 kΩ");
    expect(opamp?.scenes[0]?.elements.find((item) => item.id === "rf")?.value).toBe("10 kΩ");

    const rc = EXPERIMENTS.find((experiment) => experiment.slug === "rc-transient-response")?.circuitAnalysis;
    expect(rc?.scenes.map((scene) => scene.id)).toEqual(["rc-charge", "rc-discharge"]);
    expect(rc?.scenes[0]?.elements.find((item) => item.id === "r")?.value).toBe("10 kΩ");
    expect(rc?.scenes[0]?.elements.find((item) => item.id === "capacitor")?.value).toBe("100 µF");
  });
});
