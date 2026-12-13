/**
 * First-order frequency response for the Circuit Explainer.
 *
 * One transfer function, evaluated the same way everywhere:
 *
 *   low-pass   H(jω) = 1 / (1 + jω/ω_c)
 *   high-pass  H(jω) = (jω/ω_c) / (1 + jω/ω_c)
 *
 * with ω_c = 1/RC = 2πf_c. |H| is 1/√2 at f_c for both, which is the −3 dB
 * point students are taught to look for — the tests check that it really is,
 * rather than trusting the label.
 */

export type ResponsePoint = {
  frequency: number;
  /** Magnitude in decibels, 20 log₁₀|H|. */
  gainDb: number;
  /** Phase in degrees. Negative means the output lags the input. */
  phaseDeg: number;
};

export type ResponseKind = "low-pass" | "high-pass";

/** |H| at a frequency, dimensionless. */
export function filterMagnitude(
  frequency: number,
  cutoff: number,
  kind: ResponseKind,
): number {
  const x = frequency / cutoff;
  return kind === "low-pass"
    ? 1 / Math.sqrt(1 + x * x)
    : x / Math.sqrt(1 + x * x);
}

/** Phase of H, in degrees. */
export function filterPhase(
  frequency: number,
  cutoff: number,
  kind: ResponseKind,
): number {
  const x = frequency / cutoff;
  const radians =
    kind === "low-pass" ? -Math.atan(x) : Math.PI / 2 - Math.atan(x);
  return (radians * 180) / Math.PI;
}

export function toDecibels(magnitude: number): number {
  return 20 * Math.log10(magnitude);
}

/**
 * A log-frequency sweep centred on the cutoff.
 *
 * Four decades either side is enough to show the asymptotic slope without
 * spending samples on a flat region nobody reads.
 */
export function firstOrderResponse({
  cutoff,
  kind,
  points = 120,
  decades = 2,
}: {
  cutoff: number;
  kind: ResponseKind;
  points?: number;
  decades?: number;
}): readonly ResponsePoint[] {
  const start = Math.log10(cutoff) - decades;
  const end = Math.log10(cutoff) + decades;

  const sweep: ResponsePoint[] = [];
  for (let index = 0; index < points; index += 1) {
    const exponent = start + ((end - start) * index) / (points - 1);
    const frequency = 10 ** exponent;
    sweep.push({
      frequency,
      gainDb: toDecibels(filterMagnitude(frequency, cutoff, kind)),
      phaseDeg: filterPhase(frequency, cutoff, kind),
    });
  }
  return sweep;
}

/** Where the plot's vertical axis should end, so the passband is not clipped. */
export function responseTopDb(sweep: readonly ResponsePoint[]): number {
  const highest = sweep.reduce((max, point) => Math.max(max, point.gainDb), -Infinity);
  return Math.min(6, Math.ceil(highest / 6) * 6);
}

/** Where it should start: low enough for the stopband, but readable. */
export function responseBottomDb(sweep: readonly ResponsePoint[]): number {
  const lowest = sweep.reduce((min, point) => Math.min(min, point.gainDb), Infinity);
  return Math.max(-60, Math.floor(lowest / 6) * 6);
}
