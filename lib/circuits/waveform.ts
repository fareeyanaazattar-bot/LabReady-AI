/**
 * Deterministic waveform generators for the Circuit Explainer.
 *
 * These are closed-form expressions sampled at fixed intervals — not a SPICE
 * solver and not a measurement. Every function takes SI units, is pure, and is
 * covered by `tests/circuits/waveform.test.ts`, so the trace on screen is the
 * equation printed beside it.
 *
 * Sampling is fixed rather than animated: 160 points across the window, drawn
 * once. That keeps the plot honest (you can count the points), keeps the cost
 * flat on a low-power laptop, and means the same parameters always produce the
 * same picture.
 */

export const WAVE_SAMPLES = 160;

export type Trace = {
  label: string;
  /** Sample values, in `unit`. */
  points: readonly number[];
  unit: string;
};

export type Waveform = {
  traces: readonly Trace[];
  /** The time window the samples span, in seconds. */
  duration: number;
  /** The frequency the window was built around, when there is one. */
  frequency?: number;
  note?: string;
};

/** Sample a function of time across [0, duration]. */
function sample(duration: number, fn: (t: number) => number): number[] {
  const points: number[] = [];
  for (let index = 0; index < WAVE_SAMPLES; index += 1) {
    points.push(fn((index / (WAVE_SAMPLES - 1)) * duration));
  }
  return points;
}

// ---------------------------------------------------------------------------
// First-order transients
// ---------------------------------------------------------------------------

/**
 * RC charging from zero with the switch closed at t = 0.
 *
 * v_C(t) = V_S (1 − e^(−t/τ)) and i(t) = (V_S/R) e^(−t/τ), with τ = RC.
 */
export function rcChargeWave({
  supply,
  resistance,
  capacitance,
  timeConstants = 5,
}: {
  supply: number;
  resistance: number;
  capacitance: number;
  timeConstants?: number;
}): Waveform {
  const tau = resistance * capacitance;
  const duration = tau * timeConstants;

  return {
    duration,
    traces: [
      {
        label: "Capacitor voltage v_C",
        unit: "V",
        points: sample(duration, (t) => supply * (1 - Math.exp(-t / tau))),
      },
      {
        label: "Charging current i",
        unit: "A",
        points: sample(duration, (t) => (supply / resistance) * Math.exp(-t / tau)),
      },
    ],
    note:
      "The voltage rises and the current falls, both on the same time constant τ = RC. The current is largest at the instant the switch closes, when the capacitor is still uncharged.",
  };
}

/**
 * RL current rise with the supply applied at t = 0.
 *
 * i_L(t) = (V_S/R)(1 − e^(−t/τ)) with τ = L/R, so the inductor voltage decays
 * as V_S e^(−t/τ) and the resistor voltage rises to meet it.
 */
export function rlRiseWave({
  supply,
  resistance,
  inductance,
  timeConstants = 5,
}: {
  supply: number;
  resistance: number;
  inductance: number;
  timeConstants?: number;
}): Waveform {
  const tau = inductance / resistance;
  const duration = tau * timeConstants;
  const steady = supply / resistance;

  return {
    duration,
    traces: [
      {
        label: "Inductor current i_L",
        unit: "A",
        points: sample(duration, (t) => steady * (1 - Math.exp(-t / tau))),
      },
      {
        label: "Voltage across L",
        unit: "V",
        points: sample(duration, (t) => supply * Math.exp(-t / tau)),
      },
    ],
    note:
      "The inductor opposes a change in current, so the current starts at zero and climbs while the voltage across L decays. Once the current is steady, the inductor behaves as a plain wire.",
  };
}

// ---------------------------------------------------------------------------
// Rectifiers
// ---------------------------------------------------------------------------

/**
 * Half-wave and full-wave rectifier output.
 *
 * The diode model is a fixed forward drop: a conducting diode holds its drop
 * and passes the rest. Half-wave uses one diode drop, the bridge uses two
 * because the current always passes through a pair. The load is assumed purely
 * resistive — no smoothing capacitor — so the output follows the input and is
 * never flat-topped.
 */
export function rectifierWave({
  peak,
  drop,
  frequency,
  fullWave,
}: {
  peak: number;
  drop: number;
  frequency: number;
  fullWave: boolean;
}): Waveform {
  const duration = 2 / frequency;
  const omega = 2 * Math.PI * frequency;
  const input = sample(duration, (t) => peak * Math.sin(omega * t));

  const conductionDrop = fullWave ? 2 * drop : drop;
  const output = input.map((value) => {
    const source = fullWave ? Math.abs(value) : value;
    return source > conductionDrop ? source - conductionDrop : 0;
  });

  return {
    duration,
    frequency,
    traces: [
      { label: "Secondary voltage v_s", unit: "V", points: input },
      { label: "Load voltage v_L", unit: "V", points: output },
    ],
    note: fullWave
      ? "Both halves of the input reach the load. The output pulses at twice the input frequency, and two diode drops are lost because the current always passes through a pair."
      : "Only the positive half cycles reach the load, so the output pulses at the input frequency and one diode drop is lost. The negative half is blocked, not inverted.",
  };
}

// ---------------------------------------------------------------------------
// Amplifiers
// ---------------------------------------------------------------------------

/**
 * An amplifier's output with clipping at the supply rails.
 *
 * Ideal gain is linear until the ideal output would exceed a rail, at which
 * point the real device stops following. The clip is drawn rather than hidden,
 * because an over-driven amplifier is the most common bench fault.
 */
export function amplifierWave({
  peak,
  gain,
  rail,
  frequency,
}: {
  peak: number;
  gain: number;
  rail: number;
  frequency: number;
}): Waveform {
  const duration = 2 / frequency;
  const omega = 2 * Math.PI * frequency;
  const input = sample(duration, (t) => peak * Math.sin(omega * t));
  const output = input.map((value) =>
    Math.max(-rail, Math.min(rail, value * gain)),
  );

  const clipped = output.some((value) => Math.abs(value) >= rail - 1e-9);

  return {
    duration,
    frequency,
    traces: [
      { label: "Input", unit: "V", points: input },
      { label: "Output", unit: "V", points: output },
    ],
    note: clipped
      ? "The output is clamped at the supply rail: the ideal gain would need more voltage than the amplifier has. The waveform is now distorted, and the flat tops are the audible or visible symptom."
      : "The output is a scaled copy of the input while it stays inside the supply rails. Below the rails the gain is exactly the resistor ratio.",
  };
}

// ---------------------------------------------------------------------------
// First-order filters
// ---------------------------------------------------------------------------

/**
 * A sinusoidal input and the filtered output of a first-order RC filter.
 *
 * The output keeps the input's shape and frequency, and differs only in
 * amplitude and phase — that is what a linear filter does. |H| and the phase
 * come from the same transfer function the solver uses.
 */
export function filterWave({
  peak,
  frequency,
  cutoff,
  kind,
}: {
  peak: number;
  frequency: number;
  cutoff: number;
  kind: "low-pass" | "high-pass";
}): Waveform {
  const x = frequency / cutoff;
  const magnitude = kind === "low-pass" ? 1 / Math.sqrt(1 + x * x) : x / Math.sqrt(1 + x * x);
  const phase = kind === "low-pass" ? -Math.atan(x) : Math.PI / 2 - Math.atan(x);

  const duration = 2 / frequency;
  const omega = 2 * Math.PI * frequency;
  const input = sample(duration, (t) => peak * Math.sin(omega * t));
  const output = sample(
    duration,
    (t) => peak * magnitude * Math.sin(omega * t + phase),
  );

  return {
    duration,
    frequency,
    traces: [
      { label: "Input", unit: "V", points: input },
      { label: "Output", unit: "V", points: output },
    ],
    note: `At this frequency the output is ${(magnitude * 100).toFixed(1)} % of the input and ${
      phase < 0 ? "lags" : "leads"
    } it by ${Math.abs((phase * 180) / Math.PI).toFixed(1)}°. The shape is unchanged: a first-order filter scales amplitude and shifts phase, it does not distort a sine wave.`,
  };
}

/**
 * NE555 astable output and timing-capacitor voltage.
 *
 * The capacitor charges from 1/3 VCC to 2/3 VCC through RA + RB while pin 3
 * is high, then discharges back to 1/3 VCC through RB while pin 3 is low.
 * This is the standard ideal 555 timing model; it deliberately does not claim
 * output saturation or discharge-transistor storage behavior.
 */
export function astable555Wave({
  supply,
  ra,
  rb,
  capacitance,
}: {
  supply: number;
  ra: number;
  rb: number;
  capacitance: number;
}): Waveform {
  const high = Math.LN2 * (ra + rb) * capacitance;
  const low = Math.LN2 * rb * capacitance;
  const period = high + low;
  const duration = period * 2;
  const frequency = 1 / period;
  const points = sample(duration, (t) => {
    const phase = t % period;
    return phase < high ? supply : 0;
  });
  const capacitor = sample(duration, (t) => {
    const phase = t % period;
    if (phase < high) {
      return supply * (1 - (2 / 3) * Math.exp(-phase / ((ra + rb) * capacitance)));
    }
    return (supply * 2) / 3 * Math.exp(-(phase - high) / (rb * capacitance));
  });

  return {
    duration,
    frequency,
    traces: [
      { label: "Pin 3 output", unit: "V", points },
      { label: "Timing capacitor voltage", unit: "V", points: capacitor },
    ],
    note:
      "The output is high while the capacitor charges through R_A + R_B from 1/3 VCC to 2/3 VCC, then low while the 555 discharge transistor returns it through R_B to 1/3 VCC.",
  };
}

/** A four-bit R–2R DAC ramp: digital code and ideal analog staircase output. */
export function r2rDacWave({
  reference,
  bits = 4,
}: {
  reference: number;
  bits?: number;
}): Waveform {
  const levels = 2 ** bits;
  const points = sample(levels, (t) => Math.min(levels - 1, Math.floor((t / levels) * levels)));
  const output = points.map((code) => -reference * (code / levels));

  return {
    duration: levels,
    traces: [
      { label: "Digital input code", unit: "count", points },
      { label: "Analog DAC output", unit: "V", points: output },
    ],
    note:
      "The digital code increments from 0000 to 1111 and the ideal inverting R–2R network produces one analog staircase level per code: VOUT = −VREF × code / 2⁴ when R_F = R.",
  };
}

/** NE555 monostable: a trigger pulse starts one deterministic high output pulse. */
export function monostable555Wave({
  supply,
  resistance,
  capacitance,
}: {
  supply: number;
  resistance: number;
  capacitance: number;
}): Waveform {
  const width = 1.1 * resistance * capacitance;
  const duration = width * 2.5;
  const trigger = sample(duration, (t) => (t < width * 0.12 ? 0 : supply));
  const output = sample(duration, (t) => (t >= width * 0.12 && t < width * 1.12 ? supply : 0));
  const capacitor = sample(duration, (t) => {
    if (t < width * 0.12) return 0;
    const elapsed = t - width * 0.12;
    return Math.min((2 * supply) / 3, supply * (1 - Math.exp(-elapsed / (resistance * capacitance))));
  });
  return {
    duration,
    traces: [
      { label: "Trigger pulse", unit: "V", points: trigger },
      { label: "Pin 3 output", unit: "V", points: output },
      { label: "Timing capacitor voltage", unit: "V", points: capacitor },
    ],
    note: "A low trigger pulse sets the latch; pin 3 stays high while C charges through R until it reaches 2/3 VCC, then the discharge transistor resets the timing node.",
  };
}
