/**
 * Unit choices offered beside each numeric input.
 *
 * `scale` converts the typed number into SI base units, so a student can type
 * "4.7" and pick "kΩ" and the engine only ever sees 4700 Ω.
 */

export type UnitOption = { label: string; scale: number };

export const VOLTAGE_UNITS: readonly UnitOption[] = [
  { label: "V", scale: 1 },
  { label: "mV", scale: 1e-3 },
  { label: "kV", scale: 1e3 },
];

export const CURRENT_UNITS: readonly UnitOption[] = [
  { label: "A", scale: 1 },
  { label: "mA", scale: 1e-3 },
  { label: "µA", scale: 1e-6 },
];

export const RESISTANCE_UNITS: readonly UnitOption[] = [
  { label: "Ω", scale: 1 },
  { label: "kΩ", scale: 1e3 },
  { label: "MΩ", scale: 1e6 },
  { label: "mΩ", scale: 1e-3 },
];

export const POWER_UNITS: readonly UnitOption[] = [
  { label: "W", scale: 1 },
  { label: "mW", scale: 1e-3 },
  { label: "kW", scale: 1e3 },
];

export const CAPACITANCE_UNITS: readonly UnitOption[] = [
  { label: "F", scale: 1 },
  { label: "mF", scale: 1e-3 },
  { label: "µF", scale: 1e-6 },
  { label: "nF", scale: 1e-9 },
  { label: "pF", scale: 1e-12 },
];

export const INDUCTANCE_UNITS: readonly UnitOption[] = [
  { label: "H", scale: 1 },
  { label: "mH", scale: 1e-3 },
  { label: "µH", scale: 1e-6 },
];

export const FREQUENCY_UNITS: readonly UnitOption[] = [
  { label: "Hz", scale: 1 },
  { label: "kHz", scale: 1e3 },
  { label: "MHz", scale: 1e6 },
];
