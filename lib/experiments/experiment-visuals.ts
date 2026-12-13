import {
  rcChargeWave,
  rectifierWave,
  WAVE_SAMPLES,
  type Trace,
} from "@/lib/circuits/waveform";
import {
  bjtInputGraph,
  bjtOutputGraph,
  diodeForwardGraph,
  diodeReverseGraph,
  zenerGraph,
  type CharacteristicGraph,
} from "@/lib/experiments/characteristic";

/**
 * Which visualisation an experiment actually supports, and the maths behind it.
 *
 * The Waveform button used to answer every experiment with the same sentence —
 * "no waveform is invented for this experiment" — which is honest but useless:
 * a rectifier obviously has a waveform, and a diode obviously has a curve. This
 * module is the missing mapping. Each entry states, for one experiment and one
 * circuit configuration:
 *
 * - whether a CRO would measure a time-varying signal (`capture`),
 * - whether the experiment measures a device characteristic (`graphs`),
 * - what the student may adjust, and
 * - the assumptions the model rests on.
 *
 * Everything here is THEORETICAL: each trace is sampled from a closed-form
 * expression, so the picture on screen is the equation printed beside it. No
 * entry claims to be a CRO reading and none contains an observation.
 */

/** Where a visualisation came from. Only one of these may be claimed. */
export type VisualizationSource = "theoretical" | "reference" | "experimental";

/** A knob the student may turn. The value is always in `unit`. */
export type VisualParameter = {
  key: string;
  label: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  hint?: string;
};

/** One scope channel: what the probe touches and what it therefore shows. */
export type CroChannel = {
  channel: "CH1" | "CH2";
  /** The measurement point, in the language of the experiment. */
  probe: string;
  trace: Trace;
};

export type CroCapture = {
  duration: number;
  frequency?: number;
  channels: readonly [CroChannel, CroChannel];
  /** Peak-to-peak and phase, already formatted from the model. */
  amplitude: string;
  phase: string;
  note: string;
};

export type CroSetup = {
  /** Where each probe goes, and where the ground clip goes. */
  probes: readonly { channel: "CH1" | "CH2"; point: string }[];
  ground: string;
  /** What varies between scope models, stated rather than assumed. */
  modelNote: string;
};

export type ExperimentVisualization = {
  /** Which experiment and configuration this describes. */
  id: string;
  source: VisualizationSource;
  /** One sentence naming what is plotted and from which model. */
  summary: string;
  parameters: readonly VisualParameter[];
  capture?: CroCapture;
  cro?: CroSetup;
  graphs: readonly CharacteristicGraph[];
  assumptions: readonly string[];
  /** Set when there is genuinely nothing to plot, with the reason. */
  noVisualization?: string;
};

function param(
  key: string,
  label: string,
  symbol: string,
  unit: string,
  min: number,
  max: number,
  step: number,
  defaultValue: number,
  hint?: string,
): VisualParameter {
  return { key, label, symbol, unit, min, max, step, defaultValue, ...(hint ? { hint } : {}) };
}

function value(values: Record<string, number>, key: string, fallback: number): number {
  const raw = values[key];
  return typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
}

/** Sample a function of time across [0, duration] at the shared sample count. */
function sample(duration: number, fn: (t: number) => number): number[] {
  const points: number[] = [];
  for (let index = 0; index < WAVE_SAMPLES; index += 1) {
    points.push(fn((index / (WAVE_SAMPLES - 1)) * duration));
  }
  return points;
}

function peakOf(points: readonly number[]): number {
  return points.reduce((max, point) => Math.max(max, Math.abs(point)), 0);
}

function formatPeak(points: readonly number[], unit: string): string {
  const peak = peakOf(points);
  const magnitude = peak >= 1 ? peak.toFixed(2) : peak.toPrecision(2);
  return `${magnitude} ${unit} peak (${(peak * 2).toFixed(2)} ${unit} peak-to-peak)`;
}

/* -------------------------------------------------------------------------- */
/* Rectifiers                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * A bridge rectifier feeding a reservoir capacitor.
 *
 * Between peaks the capacitor supplies the load and decays as e^(−t/RC); when
 * the rectified source rises above the capacitor voltage the diodes conduct and
 * the capacitor is recharged to it. That is the peak-detector recurrence
 *
 *     v_C(t) = max( |v_s(t)| − 2V_d ,  v_C(t−dt) e^(−dt/RC) )
 *
 * integrated on a fine grid and then resampled onto the plot. The ripple that
 * appears therefore follows from C, R_L and f rather than being drawn in.
 */
export function filteredRectifierWave({
  peak,
  drop,
  frequency,
  resistance,
  capacitance,
  cycles = 6,
}: {
  peak: number;
  drop: number;
  frequency: number;
  resistance: number;
  capacitance: number;
  cycles?: number;
}): { duration: number; traces: Trace[]; ripple: number; average: number } {
  const period = 1 / frequency;
  const tau = resistance * capacitance;
  const total = period * cycles;
  const steps = 6000;
  const dt = total / steps;
  const omega = 2 * Math.PI * frequency;
  const conductionDrop = 2 * drop;

  const voltage: number[] = new Array(steps + 1).fill(0);
  const decay = Math.exp(-dt / tau);

  for (let index = 1; index <= steps; index += 1) {
    const time = index * dt;
    const source = Math.abs(peak * Math.sin(omega * time)) - conductionDrop;
    const held = voltage[index - 1] * decay;
    voltage[index] = Math.max(source, held);
  }

  // Keep the last two cycles: the first ones are the capacitor charging up, and
  // a scope on the bench settles before a student photographs it.
  const from = Math.round(steps * ((cycles - 2) / cycles));
  const window = voltage.slice(from);
  const sourceWindow = window.map((_, index) =>
    Math.max(0, Math.abs(peak * Math.sin(omega * ((from + index) * dt))) - conductionDrop),
  );

  const output: number[] = [];
  const source: number[] = [];
  for (let index = 0; index < WAVE_SAMPLES; index += 1) {
    const at = Math.round((index / (WAVE_SAMPLES - 1)) * (window.length - 1));
    output.push(window[at] ?? 0);
    source.push(sourceWindow[at] ?? 0);
  }

  const ripple = Math.max(...output) - Math.min(...output);
  const average = output.reduce((sum, point) => sum + point, 0) / output.length;

  return {
    duration: 2 * period,
    traces: [
      { label: "Rectified source |v_s| − 2V_d", unit: "V", points: source },
      { label: "Load voltage v_L (with C)", unit: "V", points: output },
    ],
    ripple,
    average,
  };
}

function rectifierVisualization(
  configurationId: string,
  values: Record<string, number>,
): ExperimentVisualization {
  const peak = value(values, "peak", 12);
  const frequency = value(values, "frequency", 50);
  const resistance = value(values, "loadResistance", 1) * 1e3;
  const capacitance = value(values, "capacitance", 470) * 1e-6;

  const parameters: VisualParameter[] = [
    param("peak", "Secondary peak voltage", "V_m", "V", 2, 20, 0.5, 12, "Peak of the AC across the secondary."),
    param("frequency", "Supply frequency", "f", "Hz", 10, 100, 1, 50),
    param("loadResistance", "Load resistance", "R_L", "kΩ", 0.1, 5, 0.1, 1),
    param("capacitance", "Reservoir capacitor", "C", "µF", 100, 2200, 10, 470, "Used by the filtered bridge only."),
  ];

  const cro: CroSetup = {
    probes: [
      { channel: "CH1", point: "Across the transformer secondary (AC input)" },
      { channel: "CH2", point: "Across the load resistor R_L (rectified output)" },
    ],
    ground: "Both channel grounds and the scope ground clip go to the common return of the secondary and the load. Clipping ground to the wrong side of the load inverts the trace and shorts half the bridge.",
    modelNote:
      "Channel count, input coupling and probe attenuation differ between scope models; set both channels to DC coupling so the rectified output is not shifted by the AC-coupling capacitor.",
  };

  if (configurationId === "bridge-filtered") {
    const model = filteredRectifierWave({
      peak,
      drop: 0.7,
      frequency,
      resistance,
      capacitance,
    });
    const output = model.traces[1].points;

    return {
      id: "rectifiers:bridge-filtered",
      source: "theoretical",
      summary: `Bridge rectifier with a ${capacitance * 1e6} µF reservoir capacitor, integrated from the peak-detector recurrence v_C = max(|v_s| − 2V_d, v_C e^(−t/RC)).`,
      parameters,
      capture: {
        duration: model.duration,
        frequency,
        channels: [
          { channel: "CH1", probe: "Transformer secondary", trace: model.traces[0] },
          { channel: "CH2", probe: "Across R_L", trace: model.traces[1] },
        ],
        amplitude: `CH2 ${formatPeak(output, "V")}, ripple ${model.ripple.toFixed(2)} V peak-to-peak`,
        phase: `Output pulses at ${frequency * 2} Hz — twice the input frequency — because both halves of the input reach the load.`,
        note: `The capacitor holds the load voltage up between peaks and discharges with τ = R_L·C = ${((resistance * capacitance) * 1e3).toFixed(1)} ms. The mean output is ${model.average.toFixed(2)} V, against ${(2 * (peak - 1.4) / Math.PI).toFixed(2)} V for the same bridge without a capacitor.`,
      },
      cro,
      graphs: [],
      assumptions: [
        "Diodes are modelled as a fixed 0.7 V drop with no forward resistance, so the peak is 2V_d below the secondary peak.",
        "The load is a pure resistance; the capacitor is ideal, with no ESR and no leakage.",
        "The source is an ideal sine of constant amplitude — no mains sag and no transformer regulation.",
      ],
    };
  }

  // `drop` is the total conduction loss for this configuration: one diode for
  // half-wave and the centre tap, two for the bridge, because the current
  // always passes through a pair in a bridge.
  const configuration =
    configurationId === "centre-tap-full-wave"
      ? { fullWave: true, drop: 0.7, label: "Centre-tap full-wave" }
      : configurationId === "half-wave"
        ? { fullWave: false, drop: 0.7, label: "Half-wave" }
        : { fullWave: true, drop: 1.4, label: "Bridge full-wave" };

  const wave = rectifierWave({
    peak,
    drop: configuration.drop / (configuration.fullWave ? 2 : 1),
    frequency,
    fullWave: configuration.fullWave,
  });

  const input = wave.traces[0].points;
  const output = wave.traces[1].points;
  const average = output.reduce((sum, point) => sum + point, 0) / output.length;

  return {
    id: `rectifiers:${configurationId || "bridge-full-wave"}`,
    source: "theoretical",
    summary: `${configuration.label} rectifier without a smoothing capacitor: the output is the input with the blocking half removed and ${configuration.drop.toFixed(1)} V lost across the conducting diode${configuration.fullWave ? " pair" : ""}.`,
    parameters,
    capture: {
      duration: wave.duration,
      frequency,
      channels: [
        { channel: "CH1", probe: "Transformer secondary", trace: wave.traces[0] },
        { channel: "CH2", probe: "Across R_L", trace: wave.traces[1] },
      ],
      amplitude: `CH1 ${formatPeak(input, "V")}, CH2 ${formatPeak(output, "V")}`,
      phase: configuration.fullWave
        ? `The output pulses at ${frequency * 2} Hz, twice the input frequency: each half cycle is steered through the load in the same direction.`
        : `The output pulses at ${frequency} Hz, the input frequency: one half cycle is blocked, not inverted.`,
      note: `Mean output ${average.toFixed(2)} V — ${configuration.fullWave ? "0.637" : "0.318"} of the peak, which is the ${configuration.fullWave ? "2V_m/π" : "V_m/π"} result. The trace is never flat-topped because there is no reservoir capacitor.`,
    },
    cro,
    graphs: [],
    assumptions: [
      "Each conducting diode is a fixed 0.7 V drop; a real diode's drop rises with current.",
      "The load is purely resistive, so the output follows the input shape exactly.",
      "No smoothing capacitor, no transformer leakage inductance and no diode reverse recovery.",
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Common-emitter amplifier                                                    */
/* -------------------------------------------------------------------------- */

/**
 * A common-emitter stage driven from the base and read at the collector.
 *
 * The output is taken at the collector, so raising the base voltage increases
 * the collector current, which drops more of the supply across R_C and pulls the
 * collector *down*. That inversion is the defining property of the stage:
 *
 *     v_C(t) = V_CEQ − A·v_in(t),   A = (R_C ∥ R_L)/r_e,   r_e = V_T/I_E
 *
 * and it is clamped by the supply above and by V_CE(sat) below.
 */
export function commonEmitterWave({
  inputPeak,
  frequency,
  supply,
  collectorResistance,
  baseResistance,
  beta,
  loadResistance,
}: {
  inputPeak: number;
  frequency: number;
  supply: number;
  collectorResistance: number;
  baseResistance: number;
  beta: number;
  loadResistance: number;
}): {
  duration: number;
  input: number[];
  output: number[];
  quiescent: number;
  gain: number;
  clipped: boolean;
} {
  const vbe = 0.7;
  const vceSat = 0.2;
  const baseCurrent = (supply - vbe) / baseResistance;
  const collectorCurrent = beta * baseCurrent;
  const quiescent = Math.max(vceSat, supply - collectorCurrent * collectorResistance);

  const emitterCurrent = collectorCurrent + baseCurrent;
  const re = 0.025_852 / Math.max(emitterCurrent, 1e-9);
  const parallel = (collectorResistance * loadResistance) / (collectorResistance + loadResistance);
  const gain = parallel / re;

  const duration = 2 / frequency;
  const omega = 2 * Math.PI * frequency;
  const input = sample(duration, (t) => inputPeak * Math.sin(omega * t));
  const output = input.map((value) =>
    Math.min(supply, Math.max(vceSat, quiescent - gain * value)),
  );

  return {
    duration,
    input,
    output,
    quiescent,
    gain,
    clipped: output.some((point) => point <= vceSat + 1e-9 || point >= supply - 1e-9),
  };
}

function amplifierVisualization(values: Record<string, number>): ExperimentVisualization {
  const inputPeak = value(values, "inputAmplitude", 0.02);
  const frequency = value(values, "frequency", 1000);
  const supply = value(values, "supply", 12);
  const collectorResistance = value(values, "collectorResistance", 2.2) * 1e3;
  const baseResistance = value(values, "baseResistance", 470) * 1e3;
  const beta = value(values, "beta", 200);
  const loadResistance = value(values, "loadResistance", 10) * 1e3;

  const model = commonEmitterWave({
    inputPeak,
    frequency,
    supply,
    collectorResistance,
    baseResistance,
    beta,
    loadResistance,
  });

  return {
    id: "bjt-common-emitter:amplifier",
    source: "theoretical",
    summary:
      "Common-emitter stage driven at the base and read at the collector. The output is the input inverted and multiplied by A = (R_C ∥ R_L)/r_e, clamped by the supply rails.",
    parameters: [
      // 2 mV, not 20 mV: at the gain this bias produces (~340), 20 mV would clip
      // the stage on first render and hide the inversion behind flat tops.
      param("inputAmplitude", "Input amplitude", "v_in", "V", 0.002, 0.2, 0.002, 0.002, "Peak of the signal applied to the base."),
      param("frequency", "Input frequency", "f", "Hz", 100, 10000, 100, 1000),
      param("supply", "Supply", "V_CC", "V", 5, 20, 0.5, 12),
      param("collectorResistance", "Collector resistor", "R_C", "kΩ", 0.5, 10, 0.1, 2.2),
      param("baseResistance", "Base resistor", "R_B", "kΩ", 100, 1000, 10, 470),
      param("beta", "Current gain", "β", "—", 100, 800, 10, 200, "BC547 h_FE spans roughly 110–800, so a real stage will differ."),
      param("loadResistance", "Load resistance", "R_L", "kΩ", 1, 100, 1, 10),
    ],
    capture: {
      duration: model.duration,
      frequency,
      channels: [
        {
          channel: "CH1",
          probe: "Base to emitter (input)",
          trace: { label: "Base-emitter input v_in", unit: "V", points: model.input },
        },
        {
          channel: "CH2",
          probe: "Collector to emitter (output)",
          trace: { label: "Collector output v_CE", unit: "V", points: model.output },
        },
      ],
      amplitude: `CH1 ${formatPeak(model.input, "V")}, CH2 swing about ${model.quiescent.toFixed(2)} V DC with A ≈ ${model.gain.toFixed(0)}`,
      phase: "The output is 180° out of phase with the input: both traces cross their own mean at the same instant but move in opposite directions.",
      note: `Quiescent collector voltage ${model.quiescent.toFixed(2)} V. The small-signal gain A = (R_C ∥ R_L)/r_e is ${model.gain.toFixed(0)} at this bias, so the output clips quickly — raise V_CC or reduce the input amplitude to keep the stage linear.${
        model.clipped ? " At these settings the output is already clamped at a rail and the waveform is distorted." : ""
      }`,
    },
    cro: {
      probes: [
        { channel: "CH1", point: "Probe on the base, ground clip on the emitter" },
        { channel: "CH2", point: "Probe on the collector, ground clip on the emitter" },
      ],
      ground: "The emitter is the common terminal, so both ground clips go there. With AC coupling selected on CH2 the trace centres on zero and the 180° relationship is easier to read, but the DC operating point disappears.",
      modelNote:
        "Scope front ends differ: some have separate coupling switches per channel, some share the ground reference between channels, and probe attenuation (×1 or ×10) changes the vertical scale. Check the model before assuming a shared ground or a fixed input impedance.",
    },
    graphs: [],
    assumptions: [
      "Small-signal hybrid-π model with a constant β and r_e = V_T/I_E; the transistor is not modelled from its Ebers–Moll equations.",
      "The base is driven from a stiff source through R_B, so the input is the voltage actually applied to the base, not the source EMF.",
      "Coupling capacitors, stray capacitance and the Miller effect are ignored, so the gain is frequency-independent and there is no bandwidth limit.",
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Op-amp amplifiers                                                           */
/* -------------------------------------------------------------------------- */

function opampVisualization(
  configurationId: string,
  values: Record<string, number>,
): ExperimentVisualization {
  const inverting = configurationId !== "opamp-noninverting";
  const inputPeak = value(values, "inputAmplitude", 0.5);
  const frequency = value(values, "frequency", 1000);
  const rin = value(values, "inputResistance", 10) * 1e3;
  const rf = value(values, "feedbackResistance", 100) * 1e3;
  const rail = value(values, "rail", 12);

  const gain = inverting ? -rf / rin : 1 + rf / rin;
  const duration = 2 / frequency;
  const omega = 2 * Math.PI * frequency;
  const input = sample(duration, (t) => inputPeak * Math.sin(omega * t));
  const output = input.map((sample_) => Math.max(-rail, Math.min(rail, sample_ * gain)));
  const clipped = output.some((point) => Math.abs(point) >= rail - 1e-9);

  return {
    id: `opamp:${configurationId || "opamp-inverting"}`,
    source: "theoretical",
    summary: inverting
      ? "Inverting amplifier: the output is A_v = −R_f/R_in times the input, so it is inverted and clipped by the supply rails."
      : "Non-inverting amplifier: the output is A_v = 1 + R_f/R_in times the input, in phase with it, and clipped by the supply rails.",
    parameters: [
      param("inputAmplitude", "Input amplitude", "v_in", "V", 0.05, 2, 0.05, 0.5),
      param("frequency", "Input frequency", "f", "Hz", 100, 10000, 100, 1000),
      param("inputResistance", "Input resistor", "R_in", "kΩ", 1, 47, 1, 10),
      param("feedbackResistance", "Feedback resistor", "R_f", "kΩ", 1, 220, 1, 100),
      param("rail", "Supply rail", "V_sat", "V", 5, 15, 0.5, 12),
    ],
    capture: {
      duration,
      frequency,
      channels: [
        {
          channel: "CH1",
          probe: inverting ? "Across the input resistor R_in (input)" : "At the non-inverting input (input)",
          trace: { label: "Input v_in", unit: "V", points: input },
        },
        {
          channel: "CH2",
          probe: "At the op-amp output (output)",
          trace: { label: "Output v_out", unit: "V", points: output },
        },
      ],
      amplitude: `CH1 ${formatPeak(input, "V")}, CH2 ${formatPeak(output, "V")}, |A_v| = ${Math.abs(gain).toFixed(1)}`,
      phase: inverting
        ? "180° out of phase: the inverting input is a virtual earth, so the output moves opposite to the input."
        : "In phase with the input: the signal is applied to the non-inverting input, so the output follows it.",
      note: `A_v = ${inverting ? `−R_f/R_in = −${(rf / rin).toFixed(1)}` : `1 + R_f/R_in = ${(1 + rf / rin).toFixed(1)}`}. ${
        clipped
          ? "The ideal output would exceed the supply rail, so the trace is flat-topped — the most common reason an op-amp stage sounds wrong."
          : "The output is a clean scaled copy of the input, inside the rails."
      }`,
    },
    cro: {
      probes: [
        { channel: "CH1", point: inverting ? "Input side of R_in" : "Non-inverting input" },
        { channel: "CH2", point: "Op-amp output pin" },
      ],
      ground: "Both ground clips go to the circuit common, which is the mid-point of a split supply or the negative rail of a single supply. Grounding to the output side of the load shorts the feedback path.",
      modelNote:
        "Single-supply and dual-supply op-amp circuits reference the output differently, and some scopes tie both channel grounds together. Confirm the common point before attaching two clips.",
    },
    graphs: [],
    assumptions: [
      "Infinite open-loop gain, infinite input impedance and zero output impedance — an ideal op-amp.",
      "The output saturates abruptly at the supply rails; real devices lose a volt or two and recover slowly.",
      "Slew rate is unlimited, so the output is never triangular even at the highest frequency offered.",
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* RC transients                                                               */
/* -------------------------------------------------------------------------- */

function rcVisualization(
  configurationId: string,
  values: Record<string, number>,
): ExperimentVisualization {
  const discharge = configurationId === "rc-discharge";
  const supply = value(values, "supply", 10);
  const resistance = value(values, "resistance", 10) * 1e3;
  const capacitance = value(values, "capacitance", 100) * 1e-6;
  const tau = resistance * capacitance;

  const parameters: VisualParameter[] = [
    param("supply", "Supply / initial voltage", "V_s", "V", 1, 15, 0.5, 10),
    param("resistance", "Resistance", "R", "kΩ", 1, 47, 1, 10),
    param("capacitance", "Capacitance", "C", "µF", 10, 470, 10, 100, "Electrolytic — mind the polarity."),
  ];

  const cro: CroSetup = {
    probes: discharge
      ? [
          { channel: "CH1", point: "Across the resistor R" },
          { channel: "CH2", point: "Across the capacitor C" },
        ]
      : [
          { channel: "CH1", point: "At the supply, to record the step" },
          { channel: "CH2", point: "Across the capacitor C" },
        ],
    ground: "The scope ground clip goes to the common node between R and C — the same point the supply return uses. Clipping ground across R instead puts the ground clip on a live node and shorts the capacitor.",
    modelNote:
      "Single-time-constant readings depend on the scope's input resistance: a ×1 probe loads the circuit with about 1 MΩ in parallel with the element it is across, which is significant when R is large. A ×10 probe reduces that load tenfold.",
  };

  if (discharge) {
    const duration = tau * 5;
    const capacitor = sample(duration, (t) => supply * Math.exp(-t / tau));
    const resistor = sample(duration, (t) => -supply * Math.exp(-t / tau));

    return {
      id: "rc:discharge",
      source: "theoretical",
      summary: "Discharge of a charged capacitor through R: V_C = V_0 e^(−t/τ), with the resistor voltage equal and opposite.",
      parameters,
      capture: {
        duration,
        channels: [
          { channel: "CH1", probe: "Across R", trace: { label: "Resistor voltage v_R", unit: "V", points: resistor } },
          { channel: "CH2", probe: "Across C", trace: { label: "Capacitor voltage v_C", unit: "V", points: capacitor } },
        ],
        amplitude: `CH2 ${formatPeak(capacitor, "V")}, starting at V_0 = ${supply.toFixed(2)} V`,
        phase: "v_R and v_C are equal and opposite at every instant: their sum is zero because the loop has no source.",
        note: `τ = RC = ${(tau * 1e3).toFixed(1)} ms. After one time constant the capacitor has fallen to 36.8 % of V_0; after five it is below 1 %, which is why the trace is drawn for 5τ.`,
      },
      cro,
      graphs: [],
      assumptions: [
        "The capacitor is ideal: no leakage, no dielectric absorption, no ESR.",
        "The resistor is constant with temperature and voltage.",
        "The supply is fully removed at t = 0; a real changeover switch leaves a small residual.",
      ],
    };
  }

  const charge = rcChargeWave({ supply, resistance, capacitance });
  const capacitor = charge.traces[0].points;
  const supplyStep = sample(charge.duration, () => supply);

  return {
    id: "rc:charge",
    source: "theoretical",
    summary: "Charging of C through R from a step: V_C = V_s(1 − e^(−t/τ)) with τ = RC.",
    parameters,
    capture: {
      duration: charge.duration,
      frequency: undefined,
      channels: [
        { channel: "CH1", probe: "At the supply (the step)", trace: { label: "Supply step v_s", unit: "V", points: supplyStep } },
        { channel: "CH2", probe: "Across C", trace: { label: "Capacitor voltage v_C", unit: "V", points: capacitor } },
      ],
      amplitude: `CH2 rises to ${supply.toFixed(2)} V; at t = τ it has reached ${(supply * (1 - Math.exp(-1))).toFixed(2)} V`,
      phase: "The capacitor voltage lags the step: it starts at zero and approaches the supply asymptotically, never reaching it in finite time.",
      note: `τ = RC = ${(tau * 1e3).toFixed(1)} ms, drawn over 5τ. The initial slope of v_C is V_s/τ, and the tangent from the origin meets the asymptote at exactly one time constant.`,
    },
    cro,
    graphs: [],
    assumptions: [
      "The supply is an ideal step with zero source resistance; a real bench supply has an output impedance that adds to R.",
      "The capacitor is ideal and initially fully discharged.",
      "The scope's own input capacitance and resistance are ignored, which matters when C is small or R is large.",
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Characteristic-only experiments                                             */
/* -------------------------------------------------------------------------- */

function diodeVisualization(values: Record<string, number>): ExperimentVisualization {
  const forwardMaxV = value(values, "forwardMaxVoltage", 0.8);
  const reverseMaxV = value(values, "reverseMaxVoltage", 60);
  const seriesResistance = value(values, "seriesResistance", 10);

  return {
    id: "pn-junction-diode:characteristic",
    source: "theoretical",
    summary:
      "Forward and reverse V–I characteristics of a silicon PN junction, sampled from Shockley's equation with a lumped series resistance.",
    parameters: [
      param("forwardMaxVoltage", "Forward sweep limit", "V_F", "V", 0.4, 1.2, 0.05, 0.8),
      param("reverseMaxVoltage", "Reverse sweep limit", "V_R", "V", 10, 80, 5, 60),
      param("seriesResistance", "Series resistance", "R_s", "Ω", 0, 20, 1, 10, "Bulk and contact resistance; flattens the top of the forward curve."),
    ],
    graphs: [
      diodeForwardGraph({ maxVoltage: forwardMaxV, seriesResistance }),
      diodeReverseGraph({ maxReverseVoltage: reverseMaxV }),
    ],
    assumptions: [
      "The junction is modelled by the Shockley equation with a constant ideality factor of 1.6.",
      "Temperature is fixed at 300 K, so V_T = 25.85 mV and the knee does not drift with self-heating.",
      "This experiment measures a device characteristic with a curve tracer or a stepped supply, not with a scope, so no CRO waveform is offered.",
    ],
  };
}

function zenerVisualization(values: Record<string, number>): ExperimentVisualization {
  const zenerVoltage = value(values, "zenerVoltage", 6.2);
  const dynamicResistance = value(values, "dynamicResistance", 20);
  const forwardMaxV = value(values, "forwardMaxVoltage", 0.8);

  return {
    id: "zener-diode:characteristic",
    source: "theoretical",
    summary:
      "Forward and reverse characteristic of a Zener diode, with the breakdown branch modelled as a voltage source of value V_Z behind a dynamic resistance r_z.",
    parameters: [
      param("zenerVoltage", "Zener voltage", "V_Z", "V", 3.3, 15, 0.1, 6.2),
      param("dynamicResistance", "Dynamic resistance", "r_z", "Ω", 5, 50, 1, 20, "Slope of the breakdown branch — smaller is a better regulator."),
      param("forwardMaxVoltage", "Forward sweep limit", "V_F", "V", 0.5, 1, 0.05, 0.8),
    ],
    graphs: [zenerGraph({ zenerVoltage, dynamicResistance, maxForwardVoltage: forwardMaxV })],
    assumptions: [
      "Breakdown is a straight branch of slope 1/r_z; the true knee is rounded and r_z varies with current.",
      "Power dissipation is not modelled, so the plot does not say which currents are safe for a given package.",
      "A Zener experiment measures a characteristic, so no CRO waveform is offered.",
    ],
  };
}

function bjtCharacteristicsVisualization(
  values: Record<string, number>,
): ExperimentVisualization {
  const vceMax = value(values, "collectorEmitterSweep", 12);

  // The same configuration is an amplifier, so this experiment genuinely has
  // both: the characteristics it measures, and the stage those characteristics
  // describe. Part 4 asks for both where both apply, and the amplifier stage is
  // where the 180° inversion lives.
  const amplifier = amplifierVisualization(values);

  return {
    id: "bjt-common-emitter:characteristics",
    source: "theoretical",
    summary:
      "The characteristics this experiment measures — input I_B against V_BE, output I_C against V_CE — from a piecewise small-signal model, together with the amplifier stage the same bias network forms.",
    parameters: [
      ...amplifier.parameters,
      param("collectorEmitterSweep", "Output sweep limit", "V_CE", "V", 5, 30, 1, 12),
    ],
    ...(amplifier.capture ? { capture: amplifier.capture } : {}),
    ...(amplifier.cro ? { cro: amplifier.cro } : {}),
    graphs: [bjtInputGraph(), bjtOutputGraph({ beta: value(values, "beta", 200), maxCollectorEmitterVoltage: vceMax })],
    assumptions: [
      "β is constant across the family, and the Early effect is a straight-line extrapolation.",
      "Junction heating is ignored: a real family of curves shifts as the device warms during a sweep.",
      ...amplifier.assumptions,
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* The mapping                                                                 */
/* -------------------------------------------------------------------------- */

const NO_VISUALIZATION =
  "This experiment measures a DC network rather than a device characteristic or a time-varying signal, so neither a waveform nor a characteristic curve is defined for it. The current, voltage and resistance views show what it does measure.";

/** The experiments that have no time-varying signal and no device curve. */
const DC_ONLY = new Set(["thevenin-theorem", "norton-theorem", "kirchhoff-laws"]);

/**
 * The visualisation for one experiment in one configuration.
 *
 * `values` holds the student's parameter choices, keyed by `VisualParameter.key`.
 * Anything missing falls back to the parameter's own default, so a first render
 * never shows an empty plot.
 */
export function experimentVisualization(
  slug: string,
  values: Record<string, number> = {},
  configurationId?: string,
): ExperimentVisualization {
  if (slug === "rectifiers") return rectifierVisualization(configurationId ?? "half-wave", values);
  if (slug === "pn-junction-diode") return diodeVisualization(values);
  if (slug === "zener-diode") return zenerVisualization(values);
  if (slug === "bjt-common-emitter") return bjtCharacteristicsVisualization(values);
  if (slug === "opamp-amplifiers") return opampVisualization(configurationId ?? "opamp-inverting", values);
  if (slug === "rc-transient-response") return rcVisualization(configurationId ?? "rc-charge", values);

  return {
    id: `${slug}:none`,
    source: "theoretical",
    summary: "",
    parameters: [],
    graphs: [],
    assumptions: [],
    noVisualization: DC_ONLY.has(slug)
      ? NO_VISUALIZATION
      : "No visualisation is mapped for this experiment yet. Nothing is drawn rather than substituting a generic waveform that does not belong to it.",
  };
}

/** The default parameter set for an experiment, used to seed the controls. */
export function defaultVisualizationValues(slug: string): Record<string, number> {
  const visualization = experimentVisualization(slug);
  const values: Record<string, number> = {};
  for (const parameter of visualization.parameters) {
    values[parameter.key] = parameter.defaultValue;
  }
  return values;
}
