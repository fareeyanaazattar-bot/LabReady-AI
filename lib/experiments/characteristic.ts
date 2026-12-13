/**
 * Device characteristic curves for the Experiment Guide.
 *
 * Every curve here comes from a closed-form electrical model with named
 * constants — Shockley's equation for a junction, a piecewise small-signal model
 * for a BJT — sampled at fixed intervals. Nothing is traced by hand, nothing is
 * copied from a picture, and nothing is a measurement.
 *
 * Two rules hold throughout, and they are the reason this is data rather than
 * JSX:
 *
 * 1. A graph carries its own axes, units and regions, so a plot cannot be drawn
 *    without saying what its numbers mean.
 * 2. A graph carries its `assumptions`, so the idealisations are printed beside
 *    the curve instead of being left for the student to guess.
 *
 * The curves are covered by `tests/experiments/characteristic.test.ts`, which
 * checks the physics the way a marker would: the knee voltage, the sign of the
 * reverse current, monotonicity, and the saturation/active boundary.
 */

export type CurvePoint = { x: number; y: number };

export type CharacteristicCurve = {
  /** What this curve is, including the parameter held fixed for it. */
  label: string;
  points: readonly CurvePoint[];
};

/** A named part of the plane, drawn behind the curves. */
export type CharacteristicRegion = {
  label: string;
  /** Horizontal extent, in the x-axis unit. */
  x?: readonly [number, number];
  /** Vertical extent, in the y-axis unit. */
  y?: readonly [number, number];
  note: string;
};

export type CharacteristicGraph = {
  id: string;
  title: string;
  xAxis: { label: string; unit: string; min: number; max: number };
  yAxis: { label: string; unit: string; min: number; max: number };
  curves: readonly CharacteristicCurve[];
  regions: readonly CharacteristicRegion[];
  /** What the curve represents, in one paragraph. */
  explanation: string;
  /** The idealisations the model rests on. Printed under the plot. */
  assumptions: readonly string[];
};

/* -------------------------------------------------------------------------- */
/* Model constants                                                             */
/* -------------------------------------------------------------------------- */

/** kT/q at 300 K. A junction at room temperature is modelled with this. */
export const THERMAL_VOLTAGE = 0.025_852;

/** Default reverse saturation current for a small-signal silicon junction. */
export const SATURATION_CURRENT = 1e-9;

/** Ideality factor chosen so the forward knee lands near 0.65 V at 10 mA. */
export const IDEALITY = 1.6;

/** How many samples a curve is drawn from. Fixed, so a plot is reproducible. */
export const CURVE_SAMPLES = 120;

function sampleRange(min: number, max: number, count = CURVE_SAMPLES): number[] {
  const values: number[] = [];
  for (let index = 0; index < count; index += 1) {
    values.push(min + ((max - min) * index) / (count - 1));
  }
  return values;
}

/** Round an axis limit up to a readable number so tick labels stay sane. */
function niceCeiling(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const scaled = value / magnitude;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return step * magnitude;
}

/* -------------------------------------------------------------------------- */
/* PN junction diode                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Forward current for an applied terminal voltage, including a series
 * resistance.
 *
 * Shockley's equation gives I = I_s (e^(V_j/nV_T) − 1) across the junction, but
 * a real curve is measured at the terminals, where the series resistance of the
 * bulk silicon drops I·R_s. That makes the equation implicit:
 *
 *     I = I_s (e^((V − I R_s)/nV_T) − 1)
 *
 * It is solved here by fixed-point iteration, which converges in a handful of
 * passes for every parameter range the UI offers. Without R_s the curve rises
 * vertically at the knee and hides the part of the characteristic a student
 * actually measures.
 */
export function forwardCurrent(
  voltage: number,
  {
    saturationCurrent = SATURATION_CURRENT,
    ideality = IDEALITY,
    seriesResistance = 0,
  }: { saturationCurrent?: number; ideality?: number; seriesResistance?: number } = {},
): number {
  if (!(voltage > 0)) return 0;

  const nVt = ideality * THERMAL_VOLTAGE;
  const junctionCurrent = (junctionVoltage: number) =>
    saturationCurrent * (Math.exp(junctionVoltage / nVt) - 1);

  if (seriesResistance <= 0) return junctionCurrent(voltage);

  // The equation is implicit because the series resistance drops I·R_s of the
  // applied voltage. Fixed-point iteration oscillates badly once I·R_s exceeds
  // V (it returns zero at 0.8 V with 10 Ω), so the root of
  //
  //     f(V_j) = V_j + I(V_j)·R_s − V
  //
  // is found by bisection instead. f is strictly increasing, so bisection cannot
  // fail; 60 halvings take the bracket below 1e-18 V.
  let low = 0;
  let high = voltage;
  for (let step = 0; step < 60; step += 1) {
    const mid = (low + high) / 2;
    const residual = mid + junctionCurrent(mid) * seriesResistance - voltage;
    if (residual > 0) high = mid;
    else low = mid;
  }

  const current = junctionCurrent((low + high) / 2);
  return Number.isFinite(current) ? current : 0;
}

export function diodeForwardGraph({
  maxVoltage = 0.8,
  seriesResistance = 10,
  ideality = IDEALITY,
}: {
  maxVoltage?: number;
  seriesResistance?: number;
  ideality?: number;
} = {}): CharacteristicGraph {
  const points = sampleRange(0, maxVoltage).map((voltage) => ({
    x: voltage,
    y: forwardCurrent(voltage, { seriesResistance, ideality }) * 1e3,
  }));

  const peak = points[points.length - 1]?.y ?? 0;

  return {
    id: "diode-forward",
    title: "Forward V–I characteristic",
    xAxis: { label: "Forward voltage V_F", unit: "V", min: 0, max: maxVoltage },
    yAxis: { label: "Forward current I_F", unit: "mA", min: 0, max: niceCeiling(peak) },
    curves: [{ label: "I_F against V_F", points }],
    regions: [
      {
        label: "Knee",
        x: [0.5, Math.min(0.75, maxVoltage)],
        note: "Below the knee the current is negligible; across it the current rises by decades for a few tens of millivolts.",
      },
      {
        label: "Conduction",
        x: [Math.min(0.75, maxVoltage), maxVoltage],
        note: "Past the knee the curve is almost a straight line whose slope is 1/R_s, not an exponential.",
      },
    ],
    explanation:
      "The forward characteristic is exponential in the junction voltage and linear in the terminal voltage once the bulk resistance dominates. The knee is where the exponential has risen far enough for the series resistance to matter, and it is the part of the curve a lab measurement resolves.",
    assumptions: [
      "Shockley diode equation with a constant ideality factor.",
      "I_s = 1 nA, n = 1.6, junction at 300 K — representative of a small silicon diode, not of one particular part.",
      "Series resistance is lumped and constant; junction heating is ignored, so a real curve drifts as it warms.",
    ],
  };
}

export function diodeReverseGraph({
  maxReverseVoltage = 60,
  breakdownVoltage = 50,
  saturationCurrent = SATURATION_CURRENT,
}: {
  maxReverseVoltage?: number;
  breakdownVoltage?: number;
  saturationCurrent?: number;
} = {}): CharacteristicGraph {
  // Reverse current is plotted in microamps: the saturation current is ~1 nA, so
  // a milliamp axis would flatten the whole curve onto the axis.
  const knee = Math.max(1, maxReverseVoltage - breakdownVoltage);

  const points = sampleRange(-maxReverseVoltage, 0).map((voltage) => {
    const magnitude = Math.abs(voltage);
    const excess = magnitude - breakdownVoltage;
    const avalanche =
      excess > 0 ? 1000 * (excess / knee) ** 4 : 0;
    return {
      x: voltage,
      y: -(saturationCurrent * 1e6 + avalanche),
    };
  });

  const floor = Math.min(...points.map((point) => point.y), -1);

  return {
    id: "diode-reverse",
    title: "Reverse V–I characteristic",
    xAxis: { label: "Reverse voltage V_R", unit: "V", min: -maxReverseVoltage, max: 0 },
    // Rounded rather than floored: a floor of −1001 µA gives tick labels of
    // −250.3, −500.5, −750.8, which read as measured values instead of a scale.
    yAxis: { label: "Reverse current I_R", unit: "µA", min: Math.round(floor), max: 0 },
    curves: [{ label: "I_R against V_R", points }],
    regions: [
      {
        label: "Saturation",
        x: [-breakdownVoltage, 0],
        note: "The reverse current is the saturation current: nanoamps, almost independent of voltage.",
      },
      {
        label: "Breakdown",
        x: [-maxReverseVoltage, -breakdownVoltage],
        note: "Past the breakdown voltage the current rises steeply. For a rectifier diode this is destructive; for a Zener it is the intended operating region.",
      },
    ],
    explanation:
      "Reverse-biased, the junction passes only its saturation current until the field across it is strong enough to free carriers by avalanche multiplication. That is the breakdown knee, and the nearly vertical rise past it is why an ordinary rectifier has a maximum reverse voltage rating.",
    assumptions: [
      "Reverse saturation current is constant with voltage.",
      "Breakdown is modelled as a smooth avalanche knee, not as a hard clamp, and no junction heating or device failure is modelled.",
      "Breakdown voltage is the generic 1N4001-class 50 V, not a measured value.",
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Zener diode                                                                 */
/* -------------------------------------------------------------------------- */

export function zenerGraph({
  zenerVoltage = 6.2,
  dynamicResistance = 20,
  maxForwardVoltage = 0.8,
  maxReverseVoltage,
}: {
  zenerVoltage?: number;
  dynamicResistance?: number;
  maxForwardVoltage?: number;
  maxReverseVoltage?: number;
} = {}): CharacteristicGraph {
  const reverseLimit = maxReverseVoltage ?? Math.min(zenerVoltage + 1.2, zenerVoltage * 1.2);
  const currentCeiling = (reverseLimit - zenerVoltage) / dynamicResistance;

  const forward = sampleRange(0, maxForwardVoltage).map((voltage) => ({
    x: voltage,
    y: forwardCurrent(voltage) * 1e3,
  }));

  const reverse = sampleRange(-reverseLimit, 0).map((voltage) => {
    const magnitude = Math.abs(voltage);
    if (magnitude <= zenerVoltage) {
      return { x: voltage, y: -SATURATION_CURRENT * 1e3 };
    }
    // Past V_Z the device behaves as a voltage source with a small series
    // resistance, which is exactly the near-vertical branch of the curve.
    return { x: voltage, y: -((magnitude - zenerVoltage) / dynamicResistance) * 1e3 };
  });

  const peak = Math.max(currentCeiling * 1e3, forward[forward.length - 1]?.y ?? 0);

  return {
    id: "zener",
    title: "Forward and reverse characteristic with the breakdown region",
    xAxis: {
      label: "Terminal voltage V_Z",
      unit: "V",
      min: -reverseLimit,
      max: maxForwardVoltage,
    },
    yAxis: { label: "Zener current I_Z", unit: "mA", min: Math.floor(-peak), max: niceCeiling(peak) },
    curves: [
      { label: "Reverse branch — regulation region", points: reverse },
      { label: "Forward branch — ordinary diode", points: forward },
    ],
    regions: [
      {
        label: "Zener breakdown",
        x: [-reverseLimit, -zenerVoltage],
        note: `The voltage stays within a few tenths of ${zenerVoltage} V while the current changes, which is what makes a Zener a shunt regulator.`,
      },
      {
        label: "Blocking",
        x: [-zenerVoltage, 0],
        note: "Between zero and the Zener voltage only leakage flows, so the diode regulates nothing here.",
      },
      {
        label: "Forward",
        x: [0, maxForwardVoltage],
        note: "Forward biased, a Zener is an ordinary silicon diode with a 0.6–0.7 V knee.",
      },
    ],
    explanation:
      "A Zener is doped so that reverse breakdown happens at a controlled, low voltage and does not destroy it. In breakdown the terminal voltage barely moves while the current changes widely: the slope of that branch is the dynamic resistance r_z, and the flatness of it is the quality of the regulator.",
    assumptions: [
      "Reverse breakdown is modelled as a straight branch of slope 1/r_z, which understates the curvature near the knee.",
      "r_z is treated as constant; in a real device it depends on the current.",
      "Power dissipation and self-heating are not modelled, so the plot says nothing about which currents are safe.",
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Bipolar junction transistor — common emitter                                */
/* -------------------------------------------------------------------------- */

/** Base current at V_BE = 0.7 V and V_CE = 5 V, the point the family is built around. */
const BASE_CURRENT_REFERENCE = 30e-6;

export function bjtInputGraph({
  baseEmissionCoefficient = 1.6,
  collectorEmitterVoltages = [1, 5, 10],
  maxBaseEmitterVoltage = 0.8,
}: {
  baseEmissionCoefficient?: number;
  collectorEmitterVoltages?: readonly number[];
  maxBaseEmitterVoltage?: number;
} = {}): CharacteristicGraph {
  const nVt = baseEmissionCoefficient * THERMAL_VOLTAGE;
  const referenceExponent = Math.exp(0.7 / nVt);

  const curves = collectorEmitterVoltages.map((vce) => ({
    label: `V_CE = ${vce} V`,
    points: sampleRange(0, maxBaseEmitterVoltage).map((voltage) => {
      // The base-emitter junction is a forward-biased diode; V_CE shifts it only
      // slightly, which is why the family sits almost on top of itself.
      const earlyInput = 1 + 0.004 * (vce - 5);
      const current = (BASE_CURRENT_REFERENCE / referenceExponent) * Math.exp(voltage / nVt) * earlyInput;
      return { x: voltage, y: current * 1e6 };
    }),
  }));

  const peak = Math.max(...curves.flatMap((curve) => curve.points.map((point) => point.y)));

  return {
    id: "bjt-input",
    title: "Input characteristic — base current against base-emitter voltage",
    xAxis: { label: "Base-emitter voltage V_BE", unit: "V", min: 0, max: maxBaseEmitterVoltage },
    yAxis: { label: "Base current I_B", unit: "µA", min: 0, max: niceCeiling(peak) },
    curves,
    regions: [
      {
        label: "Cut-off",
        x: [0, 0.5],
        note: "Below about 0.5 V the base-emitter junction is not conducting and the transistor is off.",
      },
      {
        label: "Conducting",
        x: [0.5, maxBaseEmitterVoltage],
        note: "The base current rises exponentially, exactly as in a forward-biased diode.",
      },
    ],
    explanation:
      "The input characteristic is a forward-biased PN junction: base current against base-emitter voltage is exponential, with a knee near 0.6–0.7 V. Each curve holds V_CE fixed, and raising V_CE barely moves it — the base-emitter junction does not care much what the collector is doing.",
    assumptions: [
      "The base-emitter junction is modelled as an ideal diode with an ideality factor of 1.6.",
      "The 30 µA at V_BE = 0.7 V is a representative small-signal operating point, not a BC547 datasheet guarantee.",
      "Base-width modulation is represented by a small linear shift, not by a physical Early-effect model.",
    ],
  };
}

export function bjtOutputGraph({
  beta = 200,
  earlyVoltage = 100,
  saturationVoltage = 0.2,
  baseCurrents = [20e-6, 40e-6, 60e-6, 80e-6],
  maxCollectorEmitterVoltage = 12,
}: {
  beta?: number;
  earlyVoltage?: number;
  saturationVoltage?: number;
  baseCurrents?: readonly number[];
  maxCollectorEmitterVoltage?: number;
} = {}): CharacteristicGraph {
  const curves = baseCurrents.map((baseCurrent) => ({
    label: `I_B = ${Math.round(baseCurrent * 1e6)} µA`,
    points: sampleRange(0, maxCollectorEmitterVoltage).map((vce) => {
      const active = beta * baseCurrent;
      // Saturation: the collector current is set by the external circuit and
      // rises almost linearly out of the origin instead of following I_B.
      const current =
        vce < saturationVoltage
          ? active * (vce / saturationVoltage)
          : active * (1 + (vce - saturationVoltage) / earlyVoltage);
      return { x: vce, y: current * 1e3 };
    }),
  }));

  const peak = Math.max(...curves.flatMap((curve) => curve.points.map((point) => point.y)));

  return {
    id: "bjt-output",
    title: "Output characteristic — collector current against collector-emitter voltage",
    xAxis: {
      label: "Collector-emitter voltage V_CE",
      unit: "V",
      min: 0,
      max: maxCollectorEmitterVoltage,
    },
    yAxis: { label: "Collector current I_C", unit: "mA", min: 0, max: niceCeiling(peak) },
    curves,
    regions: [
      {
        label: "Saturation",
        x: [0, saturationVoltage],
        note: "Both junctions are forward biased. I_C is set by the external circuit, not by I_B, so the curves bunch together.",
      },
      {
        label: "Active",
        x: [saturationVoltage, maxCollectorEmitterVoltage],
        note: `Each curve is flat at I_C ≈ β I_B and slopes gently upward by the Early effect. The spacing between curves is the current gain.`,
      },
    ],
    explanation:
      "In the active region the collector current is set by the base current and is almost independent of the collector-emitter voltage, so each curve is nearly horizontal. The small upward slope is the Early effect. To the left of V_CE(sat) the device is saturated and the curves collapse onto one another.",
    assumptions: [
      "β is treated as constant for the whole family; a real β varies with current, temperature and from device to device.",
      "The Early effect is a straight-line extrapolation with a constant Early voltage.",
      "V_CE(sat) = 0.2 V and the saturation knee is a straight line — a simplification of a curve that is genuinely soft.",
    ],
  };
}
