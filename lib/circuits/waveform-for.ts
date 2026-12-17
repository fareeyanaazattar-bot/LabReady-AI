import { outputValue } from "./solve";
import type { ExploreOutcome } from "./solve";
import type { WaveformKind } from "./types";
import {
  amplifierWave,
  astable555Wave,
  r2rDacWave,
  filterWave,
  monostable555Wave,
  rcChargeWave,
  rectifierWave,
  rlRiseWave,
  type Waveform,
} from "./waveform";

/**
 * Build the waveform a circuit's controls currently describe.
 *
 * The mapping from a slider to a waveform parameter is the only circuit-specific
 * part, so it lives here as a pure function rather than inside a component: the
 * tests can then check that a given set of slider values produces the trace the
 * equations predict.
 *
 * When a value the trace needs is missing — no operating point, no amplitude —
 * this returns null. The UI then says the trace is not available instead of
 * drawing a shape that does not follow from the model.
 */

/** One accessor for reading an output, shared with the plots and the probes. */
const output = outputValue;

function isPositive(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isFinite_(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function waveformFor(
  kind: WaveformKind,
  values: Record<string, number>,
  outcome: ExploreOutcome | undefined,
  filterKind?: "low-pass" | "high-pass",
): Waveform | null {
  switch (kind) {
    case "rc-charge": {
      // Slider units are kΩ and µF; the generator works in SI.
      const supply = values.supply;
      const resistance = values.r === undefined ? undefined : values.r * 1e3;
      const capacitance = values.c === undefined ? undefined : values.c * 1e-6;
      if (!isPositive(supply) || !isPositive(resistance) || !isPositive(capacitance)) {
        return null;
      }
      return rcChargeWave({ supply, resistance, capacitance });
    }

    case "rl-rise": {
      const supply = values.supply;
      const resistance = values.r;
      const inductance = values.l === undefined ? undefined : values.l * 1e-3;
      if (!isPositive(supply) || !isPositive(resistance) || !isPositive(inductance)) {
        return null;
      }
      return rlRiseWave({ supply, resistance, inductance });
    }

    case "half-wave":
    case "full-wave": {
      const peak = output(outcome, "V_p");
      const drop = values.vf;
      // The rectifier controls key the frequency as `frequency`, unlike the
      // filters, which use `f`.
      const frequency = values.frequency;
      if (!isPositive(peak) || !isPositive(frequency) || !isFinite_(drop)) return null;
      return rectifierWave({
        peak,
        drop,
        frequency,
        fullWave: kind === "full-wave",
      });
    }

    case "amplifier": {
      const amplitude = values.vin;
      const gain = output(outcome, "A_v");
      const rail = values.rail;
      if (!isFinite_(amplitude) || !isPositive(rail) || !isFinite_(gain)) return null;
      const peak = Math.abs(amplitude);
      if (peak === 0) return null;
      return amplifierWave({ peak, gain, rail, frequency: 1000 });
    }

    case "filter": {
      const peak = values.vin;
      const frequency = values.f;
      const cutoff = output(outcome, "f_c");
      if (!isPositive(peak) || !isPositive(frequency) || !isPositive(cutoff)) return null;
      return filterWave({
        peak,
        frequency,
        cutoff,
        kind: filterKind ?? "low-pass",
      });
    }

    case "555-astable": {
      const supply = values.supply;
      const ra = values.ra === undefined ? undefined : values.ra * 1e3;
      const rb = values.rb === undefined ? undefined : values.rb * 1e3;
      const capacitance = values.c === undefined ? undefined : values.c * 1e-6;
      if (!isPositive(supply) || !isPositive(ra) || !isPositive(rb) || !isPositive(capacitance)) {
        return null;
      }
      return astable555Wave({ supply, ra, rb, capacitance });
    }

    case "r2r-dac": {
      const reference = values.vref;
      if (!isPositive(reference)) return null;
      return r2rDacWave({ reference });
    }

    case "555-monostable": {
      const supply = values.supply;
      const resistance = values.r === undefined ? undefined : values.r * 1e3;
      const capacitance = values.c === undefined ? undefined : values.c * 1e-6;
      if (!isPositive(supply) || !isPositive(resistance) || !isPositive(capacitance)) return null;
      return monostable555Wave({ supply, resistance, capacitance });
    }

    default:
      return null;
  }
}
