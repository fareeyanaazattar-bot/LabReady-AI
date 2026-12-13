import type { VisualModeId } from "./types";

/**
 * The visualisation modes, in the order a student meets them.
 *
 * The catalogue lives here rather than in the component so the mode ids, their
 * labels and their colour keys are one fact the whole module agrees on: the
 * diagram, the selector and the tests all read this array.
 *
 * Each mode names the quantity it colours, because colour is doing real work in
 * this module — blue is current, teal is potential difference, amber is
 * resistance, violet is frequency. Nothing is coloured decoratively.
 */
export type VisualMode = {
  id: VisualModeId;
  label: string;
  /** One line, shown under the selector. */
  summary: string;
  /** The token class the overlays in this mode use. */
  tone: "current" | "voltage" | "resistance" | "behaviour" | "waveform" | "response" | "principle";
};

export const VISUAL_MODES: readonly VisualMode[] = [
  {
    id: "current",
    label: "Current",
    summary:
      "Conventional current leaves the positive terminal. Arrows show the path and the readout shows how much flows in each branch.",
    tone: "current",
  },
  {
    id: "voltage",
    label: "Voltage",
    summary:
      "Potential difference between two points, in volts. It does not flow; it is what pushes the current.",
    tone: "voltage",
  },
  {
    id: "resistance",
    label: "Resistance",
    summary:
      "Where the opposition to current sits, and what changing it does to the currents and voltages.",
    tone: "resistance",
  },
  {
    id: "behaviour",
    label: "Component behaviour",
    summary:
      "What each part is doing in this circuit right now — conducting, blocking, regulating or saturated.",
    tone: "behaviour",
  },
  {
    id: "waveform",
    label: "Waveforms",
    summary:
      "Input and output against time, drawn from the same equations as the readouts beside it.",
    tone: "waveform",
  },
  {
    id: "response",
    label: "Frequency response",
    summary:
      "Gain against frequency, in decibels, with the cutoff marked where the gain is 3 dB below the passband.",
    tone: "response",
  },
  {
    id: "principle",
    label: "Working principle",
    summary:
      "The order in which the circuit does its job, one step at a time.",
    tone: "principle",
  },
  {
    id: "input-output",
    label: "Input/Output",
    summary:
      "Trace the verified input and output parts of this circuit and how the output relates to the input.",
    tone: "principle",
  },
];

export function visualMode(id: VisualModeId): VisualMode {
  const found = VISUAL_MODES.find((mode) => mode.id === id);
  if (!found) throw new Error(`Unknown visual mode: ${id}`);
  return found;
}

/**
 * The colour each quantity carries. Blue/teal/amber/violet are the design
 * system's existing accent, teal, warn and accent tokens — no new palette is
 * introduced for this module.
 */
export const QUANTITY_CLASS = {
  current: "text-accent",
  voltage: "text-teal",
  resistance: "text-warn",
  frequency: "text-accent-bright",
} as const;

export type Quantity = keyof typeof QUANTITY_CLASS;

/**
 * Whether a mode is meaningful for a circuit that declares it. Used by the
 * tests: declaring "response" without a response spec would render an empty
 * panel, which would be a promise the page cannot keep.
 */
export function modeHasContent(
  id: VisualModeId,
  spec: {
    waveform?: unknown;
    response?: unknown;
    inputOutput?: unknown;
    behaviour: readonly unknown[];
  },
): boolean {
  if (id === "waveform") return spec.waveform !== undefined;
  if (id === "response") return spec.response !== undefined;
  if (id === "behaviour") return spec.behaviour.length > 0;
  if (id === "input-output") return spec.inputOutput !== undefined;
  return true;
}
