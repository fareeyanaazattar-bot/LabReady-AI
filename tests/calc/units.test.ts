import { describe, expect, it } from "../support/harness";
import { CALCULATORS } from "../../lib/calc/registry";
import {
  CAPACITANCE_UNITS,
  CURRENT_UNITS,
  FREQUENCY_UNITS,
  INDUCTANCE_UNITS,
  POWER_UNITS,
  RESISTANCE_UNITS,
  VOLTAGE_UNITS,
  type UnitOption,
} from "../../lib/calc/units";

/**
 * SI conversion audit.
 *
 * Every number the student types is multiplied by `unit.scale` before the
 * engine sees it, so a single wrong scale silently corrupts every answer in
 * that family. The expected values below are written out independently of
 * `lib/calc/units.ts`, from the SI prefixes themselves, so a typo in the source
 * (µF as 1e-9, kΩ as 1e2) fails here instead of in the lab.
 */

const TRUE_SI_SCALE: Record<string, number> = {
  // V, mV (milli 1e-3), kV (kilo 1e3)
  V: 1,
  mV: 1e-3,
  kV: 1e3,
  // A, mA, µA (micro 1e-6)
  A: 1,
  mA: 1e-3,
  "µA": 1e-6,
  // Ω, kΩ, MΩ (mega 1e6), mΩ
  "Ω": 1,
  "kΩ": 1e3,
  "MΩ": 1e6,
  "mΩ": 1e-3,
  // W, mW, kW
  W: 1,
  mW: 1e-3,
  kW: 1e3,
  // F, mF, µF, nF (nano 1e-9), pF (pico 1e-12)
  F: 1,
  mF: 1e-3,
  "µF": 1e-6,
  nF: 1e-9,
  pF: 1e-12,
  // H, mH, µH
  H: 1,
  mH: 1e-3,
  "µH": 1e-6,
  // Hz, kHz, MHz
  Hz: 1,
  kHz: 1e3,
  MHz: 1e6,
};

const FAMILIES: ReadonlyArray<readonly [string, readonly UnitOption[]]> = [
  ["voltage", VOLTAGE_UNITS],
  ["current", CURRENT_UNITS],
  ["resistance", RESISTANCE_UNITS],
  ["power", POWER_UNITS],
  ["capacitance", CAPACITANCE_UNITS],
  ["inductance", INDUCTANCE_UNITS],
  ["frequency", FREQUENCY_UNITS],
];

describe("unit scales — the SI conversion every answer depends on", () => {
  it("matches the true SI value of every label", () => {
    const wrong: string[] = [];
    for (const [family, units] of FAMILIES) {
      for (const unit of units) {
        const expected = TRUE_SI_SCALE[unit.label];
        if (expected !== unit.scale) {
          wrong.push(`${family}: "${unit.label}" is ${unit.scale}, should be ${expected}`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("covers every unit offered by every calculator field", () => {
    // A new unit added to the registry without a scale here would otherwise
    // escape the audit above.
    const unaudited: string[] = [];
    for (const calculator of CALCULATORS) {
      for (const field of calculator.fields) {
        for (const unit of field.units) {
          if (!(unit.label in TRUE_SI_SCALE)) {
            unaudited.push(`${calculator.id}.${field.key}: "${unit.label}"`);
          }
        }
      }
    }
    expect(unaudited).toEqual([]);
  });

  it("has exactly one base unit (scale 1) per family, which is what baseUnit() finds", () => {
    const problems: string[] = [];
    for (const [family, units] of FAMILIES) {
      const base = units.filter((unit) => unit.scale === 1);
      if (base.length !== 1) {
        problems.push(`${family} has ${base.length} base units`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("lists each label only once within a family", () => {
    const duplicates: string[] = [];
    for (const [family, units] of FAMILIES) {
      const labels = units.map((unit) => unit.label);
      if (new Set(labels).size !== labels.length) duplicates.push(family);
    }
    expect(duplicates).toEqual([]);
  });

  it("converts a typed value to SI exactly as the meter would read it", () => {
    // 4.7 kΩ is 4700 Ω, 2.2 µF is 2.2e-6 F, 1 kHz is 1000 Hz.
    expect(4.7 * RESISTANCE_UNITS[1].scale).toBe(4700);
    expect(2.2 * CAPACITANCE_UNITS[2].scale).toBe(2.2e-6);
    expect(1 * FREQUENCY_UNITS[1].scale).toBe(1000);
    expect(470 * RESISTANCE_UNITS[3].scale).toBeCloseTo(0.47, 12);
    expect(3 * INDUCTANCE_UNITS[2].scale).toBe(3e-6);
  });
});
