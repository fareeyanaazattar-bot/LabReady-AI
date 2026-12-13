import { describe, expect, it } from "../support/harness";

import { CIRCUITS, getCircuit } from "../../lib/circuits";
import { VISUAL_MODES, modeHasContent, visualMode } from "../../lib/circuits/visuals";

/**
 * The visualisation layer's integrity.
 *
 * These checks are structural: they cannot tell whether a sentence about a
 * zener is right, but they do guarantee that a mode button never leads to an
 * empty panel, that a behaviour note never points at a component the circuit
 * does not have, and that a circuit without a single DC path never claims to
 * show one.
 */

describe("visual modes", () => {
  it("offers every circuit at least three ways of looking at it", () => {
    for (const circuit of CIRCUITS) {
      expect(circuit.visuals.modes.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("only names modes the catalogue defines", () => {
    const known = new Set(VISUAL_MODES.map((mode) => mode.id));
    for (const circuit of CIRCUITS) {
      for (const id of circuit.visuals.modes) {
        expect(known).toContain(id);
      }
    }
  });

  it("does not repeat a mode within a circuit", () => {
    for (const circuit of CIRCUITS) {
      expect(new Set(circuit.visuals.modes).size).toBe(circuit.visuals.modes.length);
    }
  });

  it("never offers a mode with nothing behind it", () => {
    for (const circuit of CIRCUITS) {
      for (const id of circuit.visuals.modes) {
        expect(modeHasContent(id, circuit.visuals)).toBe(true);
      }
    }
  });

  it("offers the working principle everywhere, because it is the lesson", () => {
    for (const circuit of CIRCUITS) {
      expect(circuit.visuals.modes).toContain("principle");
    }
  });

  it("explains what the arrows mean on every circuit", () => {
    for (const circuit of CIRCUITS) {
      expect(circuit.visuals.currentNote.length).toBeGreaterThan(40);
    }
  });
});

describe("component behaviour", () => {
  it("points only at components the circuit declares", () => {
    for (const circuit of CIRCUITS) {
      const ids = new Set(circuit.components.map((part) => part.id));
      for (const note of circuit.visuals.behaviour) {
        expect(ids).toContain(note.partId);
      }
    }
  });

  it("gives every part a state and a reason", () => {
    for (const circuit of CIRCUITS) {
      for (const note of circuit.visuals.behaviour) {
        expect(note.state.length).toBeGreaterThan(2);
        expect(note.detail.length).toBeGreaterThan(20);
      }
    }
  });

  it("covers every component at least once", () => {
    for (const circuit of CIRCUITS) {
      const covered = new Set(circuit.visuals.behaviour.map((note) => note.partId));
      for (const part of circuit.components) {
        expect(covered).toContain(part.id);
      }
    }
  });
});

describe("honesty about what can be drawn", () => {
  it("describes rectifier current as phase-dependent rather than one steady path", () => {
    const bridge = getCircuit("bridge-rectifier");
    const halfWave = getCircuit("half-wave-rectifier");
    if (!bridge || !halfWave) throw new Error("rectifier model missing");

    expect(bridge.diagram.showsCurrent).toBe(true);
    expect(bridge.visuals.currentNote).toContain("alternates");
    expect(halfWave.diagram.showsCurrent).toBe(true);
    expect(halfWave.visuals.currentNote).toContain("positive half-cycle");
  });

  it("offers a frequency response only on the two first-order filters", () => {
    const withResponse = CIRCUITS.filter((circuit) =>
      circuit.visuals.modes.includes("response"),
    ).map((circuit) => circuit.slug);

    expect(withResponse).toHaveLength(2);
    expect(withResponse).toContain("low-pass-filter");
    expect(withResponse).toContain("high-pass-filter");
  });

  it("offers waveforms only where a waveform spec exists", () => {
    for (const circuit of CIRCUITS) {
      expect(circuit.visuals.modes.includes("waveform")).toBe(
        circuit.visuals.waveform !== undefined,
      );
    }
  });

  it("gives each waveform an input, an output and a note", () => {
    for (const circuit of CIRCUITS) {
      const spec = circuit.visuals.waveform;
      if (!spec) continue;
      expect(spec.inputLabel.length).toBeGreaterThan(2);
      expect(spec.outputLabel.length).toBeGreaterThan(2);
      expect(spec.note.length).toBeGreaterThan(30);
    }
  });
});

describe("mode catalogue", () => {
  it("covers the existing views and the input/output analysis mode", () => {
    const ids = VISUAL_MODES.map((mode) => mode.id);
    for (const required of [
      "current",
      "voltage",
      "resistance",
      "behaviour",
      "waveform",
      "response",
      "principle",
      "input-output",
    ]) {
      expect(ids).toContain(required);
    }
  });

  it("gives every mode a label and a one-line summary", () => {
    for (const mode of VISUAL_MODES) {
      expect(mode.label.length).toBeGreaterThan(2);
      expect(mode.summary.length).toBeGreaterThan(30);
    }
  });

  it("throws rather than inventing a mode", () => {
    let threw = false;
    try {
      visualMode("not-a-mode" as never);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
  });
});
