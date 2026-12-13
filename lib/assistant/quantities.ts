import type { QuantityKind } from "./types";

/**
 * Recognising measured quantities in a typed question.
 *
 * This is the only place a number becomes an engine input, so it is strict on
 * purpose: a quantity is a number immediately followed by a unit the table
 * knows. "100 and 220 ohms" therefore yields one quantity, not two — guessing
 * that the bare 100 was also an ohm would be inventing an input, and an
 * invented input is an invented answer.
 *
 * The failure is handled in `answer.ts`, which says what it did recognise and
 * asks for the rest.
 */

export type ParsedQuantity = {
  /** The value in SI base units. */
  value: number;
  /** The unit exactly as the student typed it, for echoing back. */
  unit: string;
  kind: QuantityKind;
};

type UnitEntry = { kind: QuantityKind; scale: number };

/**
 * Unit spellings.
 *
 * Case matters for the prefixed symbols: "MΩ" is a megaohm and "mΩ" a
 * milliohm, so the lookup is case-sensitive first and only falls back to a
 * lowercased key for spelled-out words. Lowercasing everything would silently
 * turn 2.2 MΩ into 2.2 mΩ — a factor of a billion.
 */
const UNITS: Record<string, UnitEntry> = {
  // Voltage
  V: { kind: "voltage", scale: 1 },
  v: { kind: "voltage", scale: 1 },
  volt: { kind: "voltage", scale: 1 },
  volts: { kind: "voltage", scale: 1 },
  mV: { kind: "voltage", scale: 1e-3 },
  mv: { kind: "voltage", scale: 1e-3 },
  millivolt: { kind: "voltage", scale: 1e-3 },
  millivolts: { kind: "voltage", scale: 1e-3 },
  kV: { kind: "voltage", scale: 1e3 },
  kv: { kind: "voltage", scale: 1e3 },
  kilovolt: { kind: "voltage", scale: 1e3 },
  kilovolts: { kind: "voltage", scale: 1e3 },

  // Current
  A: { kind: "current", scale: 1 },
  a: { kind: "current", scale: 1 },
  amp: { kind: "current", scale: 1 },
  amps: { kind: "current", scale: 1 },
  ampere: { kind: "current", scale: 1 },
  amperes: { kind: "current", scale: 1 },
  mA: { kind: "current", scale: 1e-3 },
  ma: { kind: "current", scale: 1e-3 },
  milliamp: { kind: "current", scale: 1e-3 },
  milliamps: { kind: "current", scale: 1e-3 },
  milliampere: { kind: "current", scale: 1e-3 },
  milliamperes: { kind: "current", scale: 1e-3 },
  "µA": { kind: "current", scale: 1e-6 },
  uA: { kind: "current", scale: 1e-6 },
  ua: { kind: "current", scale: 1e-6 },
  microamp: { kind: "current", scale: 1e-6 },
  microamps: { kind: "current", scale: 1e-6 },

  // Resistance
  "Ω": { kind: "resistance", scale: 1 },
  ohm: { kind: "resistance", scale: 1 },
  ohms: { kind: "resistance", scale: 1 },
  R: { kind: "resistance", scale: 1 },
  r: { kind: "resistance", scale: 1 },
  "kΩ": { kind: "resistance", scale: 1e3 },
  kohm: { kind: "resistance", scale: 1e3 },
  kohms: { kind: "resistance", scale: 1e3 },
  kilohm: { kind: "resistance", scale: 1e3 },
  kilohms: { kind: "resistance", scale: 1e3 },
  kiloohm: { kind: "resistance", scale: 1e3 },
  kiloohms: { kind: "resistance", scale: 1e3 },
  k: { kind: "resistance", scale: 1e3 },
  K: { kind: "resistance", scale: 1e3 },
  "MΩ": { kind: "resistance", scale: 1e6 },
  megaohm: { kind: "resistance", scale: 1e6 },
  megaohms: { kind: "resistance", scale: 1e6 },
  megohm: { kind: "resistance", scale: 1e6 },
  megohms: { kind: "resistance", scale: 1e6 },
  M: { kind: "resistance", scale: 1e6 },
  meg: { kind: "resistance", scale: 1e6 },
  "mΩ": { kind: "resistance", scale: 1e-3 },
  milliohm: { kind: "resistance", scale: 1e-3 },
  milliohms: { kind: "resistance", scale: 1e-3 },

  // Power
  W: { kind: "power", scale: 1 },
  w: { kind: "power", scale: 1 },
  watt: { kind: "power", scale: 1 },
  watts: { kind: "power", scale: 1 },
  mW: { kind: "power", scale: 1e-3 },
  mw: { kind: "power", scale: 1e-3 },
  milliwatt: { kind: "power", scale: 1e-3 },
  milliwatts: { kind: "power", scale: 1e-3 },
  kW: { kind: "power", scale: 1e3 },
  kw: { kind: "power", scale: 1e3 },
  kilowatt: { kind: "power", scale: 1e3 },
  kilowatts: { kind: "power", scale: 1e3 },

  // Capacitance
  F: { kind: "capacitance", scale: 1 },
  f: { kind: "capacitance", scale: 1 },
  farad: { kind: "capacitance", scale: 1 },
  farads: { kind: "capacitance", scale: 1 },
  mF: { kind: "capacitance", scale: 1e-3 },
  mf: { kind: "capacitance", scale: 1e-3 },
  millifarad: { kind: "capacitance", scale: 1e-3 },
  millifarads: { kind: "capacitance", scale: 1e-3 },
  "µF": { kind: "capacitance", scale: 1e-6 },
  uF: { kind: "capacitance", scale: 1e-6 },
  uf: { kind: "capacitance", scale: 1e-6 },
  microfarad: { kind: "capacitance", scale: 1e-6 },
  microfarads: { kind: "capacitance", scale: 1e-6 },
  nF: { kind: "capacitance", scale: 1e-9 },
  nf: { kind: "capacitance", scale: 1e-9 },
  nanofarad: { kind: "capacitance", scale: 1e-9 },
  nanofarads: { kind: "capacitance", scale: 1e-9 },
  pF: { kind: "capacitance", scale: 1e-12 },
  pf: { kind: "capacitance", scale: 1e-12 },
  picofarad: { kind: "capacitance", scale: 1e-12 },
  picofarads: { kind: "capacitance", scale: 1e-12 },

  // Inductance
  H: { kind: "inductance", scale: 1 },
  h: { kind: "inductance", scale: 1 },
  henry: { kind: "inductance", scale: 1 },
  henries: { kind: "inductance", scale: 1 },
  henrys: { kind: "inductance", scale: 1 },
  mH: { kind: "inductance", scale: 1e-3 },
  mh: { kind: "inductance", scale: 1e-3 },
  millihenry: { kind: "inductance", scale: 1e-3 },
  millihenries: { kind: "inductance", scale: 1e-3 },
  "µH": { kind: "inductance", scale: 1e-6 },
  uH: { kind: "inductance", scale: 1e-6 },
  uh: { kind: "inductance", scale: 1e-6 },
  microhenry: { kind: "inductance", scale: 1e-6 },
  microhenries: { kind: "inductance", scale: 1e-6 },

  // Frequency
  Hz: { kind: "frequency", scale: 1 },
  hz: { kind: "frequency", scale: 1 },
  hertz: { kind: "frequency", scale: 1 },
  kHz: { kind: "frequency", scale: 1e3 },
  khz: { kind: "frequency", scale: 1e3 },
  kilohertz: { kind: "frequency", scale: 1e3 },
  MHz: { kind: "frequency", scale: 1e6 },
  mhz: { kind: "frequency", scale: 1e6 },
  megahertz: { kind: "frequency", scale: 1e6 },

  // Time — not a calculator input, but recognising it stops "5 ms" being read
  // as something else, and it is needed for a time-constant question.
  s: { kind: "time", scale: 1 },
  sec: { kind: "time", scale: 1 },
  secs: { kind: "time", scale: 1 },
  second: { kind: "time", scale: 1 },
  seconds: { kind: "time", scale: 1 },
  ms: { kind: "time", scale: 1e-3 },
  millisecond: { kind: "time", scale: 1e-3 },
  milliseconds: { kind: "time", scale: 1e-3 },
  "µs": { kind: "time", scale: 1e-6 },
  us: { kind: "time", scale: 1e-6 },
  microsecond: { kind: "time", scale: 1e-6 },
  microseconds: { kind: "time", scale: 1e-6 },
  ns: { kind: "time", scale: 1e-9 },
  nanosecond: { kind: "time", scale: 1e-9 },
  nanoseconds: { kind: "time", scale: 1e-9 },
};

/** A number, an optional space, then the run of letters (or Ω/µ) that follows. */
const QUANTITY = /(\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*([A-Za-zµμΩ]*)/g;

function lookup(unit: string): UnitEntry | undefined {
  if (unit.length === 0) return undefined;
  const exact = UNITS[unit];
  if (exact) return exact;

  // Greek mu and the micro sign are the same prefix; the table has both, so try
  // the swapped form before giving up.
  const swapped = unit.replace(/μ/g, "µ");
  if (swapped !== unit) return UNITS[swapped];

  return UNITS[unit.toLowerCase()];
}

/**
 * Every measured quantity in the text, in the order it was written.
 *
 * A bare number with no unit is skipped rather than assumed: "12 and 4700"
 * could be a voltage and a resistance or the reverse, and the assistant is not
 * allowed to pick.
 */
export function parseQuantities(text: string): ParsedQuantity[] {
  const found: ParsedQuantity[] = [];

  for (const match of text.matchAll(QUANTITY)) {
    const value = Number(match[1]);
    const entry = lookup(match[2]);
    if (!entry || !Number.isFinite(value)) continue;

    found.push({ value: value * entry.scale, unit: match[2], kind: entry.kind });
  }

  return found;
}

/** The quantities grouped by kind, keeping the order they were written in. */
export function groupQuantities(
  quantities: readonly ParsedQuantity[],
): Partial<Record<QuantityKind, number[]>> {
  const grouped: Partial<Record<QuantityKind, number[]>> = {};

  for (const quantity of quantities) {
    const bucket = grouped[quantity.kind];
    if (bucket) bucket.push(quantity.value);
    else grouped[quantity.kind] = [quantity.value];
  }

  return grouped;
}

/**
 * The quantity the student asked for, when they named one.
 *
 * "Calculate current when voltage is 12 V and resistance is 1 kΩ" derives a
 * pair, so the engine names its own primary; this exists so that a question
 * naming a *different* quantity in that pair ("… and the power?") is answered
 * with the power at the top rather than with whatever the engine derived first.
 */
const TARGETS: ReadonlyArray<readonly [QuantityKind, readonly string[]]> = [
  ["current", ["current", "amps", "amperes", "milliamps"]],
  ["voltage", ["voltage", "potential difference", "volts", "voltage drop"]],
  ["resistance", ["resistance", "ohms", "resistor value"]],
  ["power", ["power", "wattage", "watts", "dissipation"]],
  ["capacitance", ["capacitance", "farads"]],
  ["inductance", ["inductance", "henries"]],
  ["frequency", ["frequency", "hertz"]],
  ["time", ["time constant", "tau", "charging time", "time"]],
];

export function detectTarget(text: string): QuantityKind | undefined {
  const haystack = text.toLowerCase();

  for (const [kind, words] of TARGETS) {
    if (words.some((word) => haystack.includes(word))) return kind;
  }

  return undefined;
}

/** The symbol a quantity carries in the calculator engine's output list. */
export const QUANTITY_SYMBOLS: Readonly<Record<QuantityKind, readonly string[]>> = {
  voltage: ["V", "V_out"],
  current: ["I", "I_total", "I_C", "i_L", "I_Z"],
  resistance: ["R", "R_eq", "X_C", "X_L"],
  power: ["P", "P_total"],
  capacitance: ["C"],
  inductance: ["L"],
  frequency: ["f_c"],
  time: ["τ", "t₆₃", "t₉₉"],
};
