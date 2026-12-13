import type {
  CircuitCurrentPath,
  CircuitElement,
  CircuitNode,
  CircuitVoltageReference,
  ExperimentCircuitAnalysis,
  ExperimentCircuitScene,
} from "./types";

const n = (id: string, x: number, y: number, label?: string): CircuitNode => ({
  id,
  x,
  y,
  ...(label ? { label } : {}),
});

const e = (
  id: string,
  type: CircuitElement["type"],
  from: string,
  to: string,
  label?: string,
  value?: string,
  valueBasis?: CircuitElement["valueBasis"],
): CircuitElement => ({
  id,
  type,
  from,
  to,
  ...(label ? { label } : {}),
  ...(value ? { value } : {}),
  ...(valueBasis ? { valueBasis } : {}),
});

const path = (
  id: string,
  label: string,
  ...steps: CircuitCurrentPath["steps"][number][]
): CircuitCurrentPath => ({ id, label, steps });

const voltage = (
  id: string,
  label: string,
  positiveNode: string,
  negativeNode: string,
  value?: string,
  valueBasis?: CircuitVoltageReference["valueBasis"],
): CircuitVoltageReference => ({
  id,
  label,
  positiveNode,
  negativeNode,
  ...(value ? { value } : {}),
  ...(valueBasis ? { valueBasis } : {}),
});

const nominal = "apparatus-nominal" as const;
const setting = "procedure-setting" as const;
const derived = "illustrative-derived" as const;

const dividerSource = e("vs", "voltage-source", "supply+", "supply-", "Vₛ", "10 V", setting);
const dividerR1 = e("r1", "resistor", "supply+", "a", "R₁", "1 kΩ", nominal);
const dividerR2 = e("r2", "resistor", "a", "b", "R₂", "2.2 kΩ", nominal);
const dividerReturn = e("return", "wire", "b", "supply-");
const dividerOpen = [
  n("supply+", 80, 60, "Supply +"),
  n("supply-", 80, 240, "Supply −"),
  n("a", 300, 60, "A"),
  n("b", 300, 240, "B"),
];

const theveninOriginal: ExperimentCircuitScene = {
  id: "original-loaded",
  title: "Original network with load",
  caption: "The 1 kΩ load is connected across terminals A–B, in parallel with R₂.",
  nodes: [
    ...dividerOpen,
    n("load-top", 470, 60),
    n("load-bottom", 470, 240),
  ],
  elements: [
    dividerSource,
    dividerR1,
    dividerR2,
    dividerReturn,
    e("feed-load", "wire", "a", "load-top"),
    e("load-return", "wire", "load-bottom", "b"),
    e("rl", "load", "load-top", "load-bottom", "R_L", "1 kΩ", nominal),
  ],
  currentPaths: [
    path(
      "source-and-series",
      "Iₛ through source and R₁",
      { elementId: "vs", direction: "reverse" },
      { elementId: "r1", direction: "forward" },
    ),
    path(
      "r2-branch",
      "I through R₂",
      { elementId: "r2", direction: "forward" },
    ),
    path(
      "load-branch",
      "I_L through the load",
      { elementId: "feed-load", direction: "forward" },
      { elementId: "rl", direction: "forward" },
      { elementId: "load-return", direction: "forward" },
    ),
    path(
      "common-return",
      "Combined return current",
      { elementId: "return", direction: "forward" },
    ),
  ],
  voltageReferences: [
    voltage("source-voltage", "Vₛ", "supply+", "supply-", "10 V", setting),
    voltage("load-voltage", "V_L", "load-top", "load-bottom", "4.074 V", derived),
  ],
  resistanceComponents: ["r1", "r2", "rl"],
  inputComponents: ["vs"],
  outputComponents: ["rl"],
  principle:
    "The source and divider resistors form the original two-terminal network. The load remains across A–B while the terminal response is compared with the equivalent network.",
  equations: ["R₂ ∥ R_L = 687.5 Ω", "I_L = 4.074 mA (illustrative calculation)"],
};

const theveninOpen: ExperimentCircuitScene = {
  id: "open-circuit-voltage",
  title: "Remove the load: measure Vₜₕ",
  caption: "The load branch is open. A high-impedance voltmeter measures the open-circuit voltage across A–B.",
  nodes: [
    ...dividerOpen,
    n("a-terminal", 470, 60, "A"),
    n("b-terminal", 470, 240, "B"),
    n("meter-top", 470, 120),
    n("meter-bottom", 470, 180),
  ],
  elements: [
    dividerSource,
    dividerR1,
    dividerR2,
    dividerReturn,
    e("a-terminal-wire", "wire", "a", "a-terminal"),
    e("b-terminal-wire", "wire", "b", "b-terminal"),
    e("meter-top-lead", "wire", "a-terminal", "meter-top"),
    e("meter-bottom-lead", "wire", "b-terminal", "meter-bottom"),
    e("voltmeter", "voltmeter", "meter-top", "meter-bottom", "V"),
  ],
  currentPaths: [
    path(
      "divider-current",
      "Conventional divider current",
      { elementId: "vs", direction: "reverse" },
      { elementId: "r1", direction: "forward" },
      { elementId: "r2", direction: "forward" },
      { elementId: "return", direction: "forward" },
    ),
  ],
  voltageReferences: [
    voltage("source-voltage", "Vₛ", "supply+", "supply-", "10 V", setting),
    voltage("vth", "Vₜₕ = V_oc", "a-terminal", "b-terminal", "6.875 V", derived),
  ],
  resistanceComponents: ["r1", "r2"],
  inputComponents: ["vs"],
  outputComponents: [],
  principle:
    "With no load connected, the terminal voltage is the Thevenin voltage. The voltmeter measures a potential difference; voltage is not a flowing quantity.",
  equations: ["Vₜₕ = V_oc = Vₛ × R₂/(R₁ + R₂)", "Vₜₕ = 6.875 V (illustrative calculation)"],
};

const theveninResistance: ExperimentCircuitScene = {
  id: "source-suppressed-resistance",
  title: "Suppress the source: measure Rₜₕ",
  caption: "The ideal voltage source is replaced by a short. R₁ and R₂ are then in parallel as seen from A–B.",
  nodes: [
    ...dividerOpen,
    n("meter-top", 470, 120),
    n("meter-bottom", 470, 180),
  ],
  elements: [
    e("source-short", "wire", "supply+", "supply-", "Vₛ = 0 (short)"),
    dividerR1,
    dividerR2,
    dividerReturn,
    e("meter-top-lead", "wire", "a", "meter-top"),
    e("meter-bottom-lead", "wire", "b", "meter-bottom"),
    e("ohmmeter", "ohmmeter", "meter-top", "meter-bottom", "Ω meter"),
  ],
  currentPaths: [],
  voltageReferences: [],
  resistanceComponents: ["r1", "r2", "ohmmeter"],
  inputComponents: [],
  outputComponents: ["ohmmeter"],
  principle:
    "Disconnect the live supply and replace the ideal voltage source with a short before measuring resistance. The meter sees R₁ ∥ R₂; it must never be connected to an energized circuit.",
  equations: ["Rₜₕ = R₁ ∥ R₂", "Rₜₕ = 687.5 Ω (illustrative calculation)"],
};

const nortonResistance: ExperimentCircuitScene = {
  ...theveninResistance,
  id: "source-suppressed-norton-resistance",
  title: "Suppress the source: measure Rₙ",
  caption: "The ideal voltage source is replaced by a short. The resistance seen from A–B is Rₙ = R₁ ∥ R₂.",
  principle:
    "With the independent voltage source replaced by a short, measure the dead network from A–B. Norton's resistance equals Thevenin's resistance for the same two-terminal network.",
  equations: ["Rₙ = Rₜₕ = R₁ ∥ R₂", "Rₙ = 687.5 Ω (illustrative calculation)"],
};

const theveninEquivalent: ExperimentCircuitScene = {
  id: "thevenin-equivalent-loaded",
  title: "Thevenin equivalent with load reconnected",
  caption: "A 6.875 V source in series with 687.5 Ω drives the same 1 kΩ load across A–B.",
  nodes: [
    n("source+", 80, 60, "Source +"),
    n("source-", 80, 240, "Source −"),
    n("a", 330, 60, "A"),
    n("b", 330, 240, "B"),
  ],
  elements: [
    e("vth-source", "voltage-source", "source+", "source-", "Vₜₕ", "6.875 V", derived),
    e("rth", "resistor", "source+", "a", "Rₜₕ", "687.5 Ω", derived),
    e("rl", "load", "a", "b", "R_L", "1 kΩ", nominal),
    e("return", "wire", "b", "source-"),
  ],
  currentPaths: [
    path(
      "load-current",
      "Conventional load current I_L",
      { elementId: "vth-source", direction: "reverse" },
      { elementId: "rth", direction: "forward" },
      { elementId: "rl", direction: "forward" },
      { elementId: "return", direction: "forward" },
    ),
  ],
  voltageReferences: [
    voltage("source-voltage", "Vₜₕ", "source+", "source-", "6.875 V", derived),
    voltage("load-voltage", "V_L", "a", "b", "4.074 V", derived),
  ],
  resistanceComponents: ["rth", "rl"],
  inputComponents: ["vth-source"],
  outputComponents: ["rl"],
  principle:
    "The simplified source and series resistance reproduce the original network's terminal behaviour. Reconnecting the same load gives the same predicted load voltage and current in both circuits.",
  equations: [
    "Vₜₕ = 6.875 V; Rₜₕ = 687.5 Ω",
    "I_L = Vₜₕ/(Rₜₕ + R_L) = 4.074 mA (illustrative calculation)",
  ],
};

const nortonOriginal: ExperimentCircuitScene = {
  ...theveninOpen,
  id: "original-open-circuit",
  title: "Original network",
  caption: "The same two-resistor network is used. Its open-circuit voltage can be checked before the short-circuit measurement.",
  principle:
    "Norton's current is the short-circuit current at A–B. Keep R₁ in series: it limits the current during the brief ammeter measurement.",
  equations: ["V_oc = 6.875 V (illustrative calculation)", "I_N is measured with A–B shorted through an ammeter"],
};

const nortonShort: ExperimentCircuitScene = {
  id: "short-circuit-current",
  title: "Short A–B through an ammeter",
  caption: "The ammeter replaces the load and shorts A–B. R₁ remains in series; R₂ is bypassed by the ideal short.",
  nodes: [
    ...dividerOpen,
    n("ammeter-top", 470, 120),
    n("ammeter-bottom", 470, 180),
  ],
  elements: [
    dividerSource,
    dividerR1,
    dividerR2,
    dividerReturn,
    e("ammeter-feed", "wire", "a", "ammeter-top"),
    e("ammeter-return", "wire", "ammeter-bottom", "b"),
    e("ammeter", "ammeter", "ammeter-top", "ammeter-bottom", "Iₛc", "10 mA", derived),
  ],
  currentPaths: [
    path(
      "short-current",
      "Conventional short-circuit current Iₙ",
      { elementId: "vs", direction: "reverse" },
      { elementId: "r1", direction: "forward" },
      { elementId: "ammeter-feed", direction: "forward" },
      { elementId: "ammeter", direction: "forward" },
      { elementId: "ammeter-return", direction: "forward" },
      { elementId: "return", direction: "forward" },
    ),
  ],
  voltageReferences: [
    voltage("source-voltage", "Vₛ", "supply+", "supply-", "10 V", setting),
    voltage("shorted-output", "V_AB", "a", "b", "≈ 0 V while shorted"),
  ],
  resistanceComponents: ["r1", "r2"],
  inputComponents: ["vs"],
  outputComponents: ["ammeter"],
  principle:
    "The ammeter is a short across the output terminals, not across the supply. With an ideal short, terminal voltage is approximately zero and the branch current is limited by R₁; switch off promptly after recording.",
  equations: ["Iₙ = I_sc = Vₛ/R₁ = 10 mA (illustrative ideal calculation)"],
};

const nortonEquivalent: ExperimentCircuitScene = {
  id: "norton-equivalent-loaded",
  title: "Norton equivalent with load reconnected",
  caption: "The Norton source, Rₙ and the 1 kΩ load are parallel branches across the same output terminals.",
  nodes: [
    n("source-top", 150, 60),
    n("resistor-top", 300, 60, "A"),
    n("load-top", 450, 60),
    n("source-bottom", 150, 240),
    n("resistor-bottom", 300, 240, "B"),
    n("load-bottom", 450, 240),
  ],
  elements: [
    e("top-left", "wire", "source-top", "resistor-top"),
    e("top-right", "wire", "resistor-top", "load-top"),
    e("bottom-left", "wire", "source-bottom", "resistor-bottom"),
    e("bottom-right", "wire", "resistor-bottom", "load-bottom"),
    e("in", "current-source", "source-bottom", "source-top", "Iₙ ↑", "10 mA", derived),
    e("rn", "resistor", "resistor-top", "resistor-bottom", "Rₙ", "687.5 Ω", derived),
    e("rl", "load", "load-top", "load-bottom", "R_L", "1 kΩ", nominal),
  ],
  currentPaths: [
    path(
      "norton-source-current",
      "Iₙ source current from B to A",
      { elementId: "in", direction: "forward" },
    ),
    path(
      "norton-resistor-current",
      "Branch current through Rₙ",
      { elementId: "rn", direction: "forward" },
    ),
    path(
      "norton-load-current",
      "Load current I_L",
      { elementId: "rl", direction: "forward" },
    ),
  ],
  voltageReferences: [
    voltage("output-voltage", "V_AB", "resistor-top", "resistor-bottom", "4.074 V", derived),
  ],
  resistanceComponents: ["rn", "rl"],
  inputComponents: ["in"],
  outputComponents: ["rl"],
  principle:
    "The current source arrow points from B to A. Its current splits between Rₙ and the reconnected load; the terminal voltage and load response match the Thevenin form.",
  equations: ["Iₙ = Vₜₕ/Rₜₕ = 10 mA", "Rₙ = Rₜₕ = 687.5 Ω"],
};

const kirchhoffNodes = [
  n("supply+", 70, 65, "Supply +"),
  n("junction", 300, 65, "Node A"),
  n("r3-top", 470, 65),
  n("r2-bottom", 300, 235),
  n("r3-bottom", 470, 235),
  n("supply-", 70, 235, "Supply −"),
];

const kirchhoffElements = [
  e("vs", "voltage-source", "supply+", "supply-", "Vₛ", "10 V", setting),
  e("r1", "resistor", "supply+", "junction", "R₁", "1 kΩ", nominal),
  e("r2", "resistor", "junction", "r2-bottom", "R₂", "2.2 kΩ", nominal),
  e("r3-feed", "wire", "junction", "r3-top"),
  e("r3", "resistor", "r3-top", "r3-bottom", "R₃", "3.3 kΩ", nominal),
  e("bottom-branch", "wire", "r2-bottom", "r3-bottom"),
  e("return", "wire", "r3-bottom", "supply-"),
];

const kirchhoffCurrentPaths = [
  path("i1", "I₁ entering Node A", { elementId: "r1", direction: "forward" }),
  path("i2", "I₂ leaving Node A", { elementId: "r2", direction: "forward" }),
  path(
    "i3",
    "I₃ leaving Node A",
    { elementId: "r3-feed", direction: "forward" },
    { elementId: "r3", direction: "forward" },
  ),
];

const kirchhoffVoltages = [
  voltage("vs", "Vₛ", "supply+", "supply-", "10 V", setting),
  voltage("vr1", "V_R₁", "supply+", "junction", "4.310 V", derived),
  voltage("vr2", "V_R₂", "junction", "r2-bottom", "5.689 V", derived),
  voltage("vr3", "V_R₃", "r3-top", "r3-bottom", "5.689 V", derived),
];

const kirchhoffKcl: ExperimentCircuitScene = {
  id: "kcl-node",
  title: "KCL at the branch junction",
  caption: "I₁ enters Node A; I₂ and I₃ leave through the two resistor branches.",
  nodes: kirchhoffNodes,
  elements: kirchhoffElements,
  currentPaths: kirchhoffCurrentPaths,
  voltageReferences: kirchhoffVoltages,
  resistanceComponents: ["r1", "r2", "r3"],
  inputComponents: ["vs"],
  outputComponents: ["r2", "r3"],
  principle:
    "Conventional current enters Node A through R₁ and leaves through R₂ and R₃. Charge conservation requires the entering current to equal the sum leaving the junction.",
  equations: [
    "I₁ = I₂ + I₃",
    "4.310 mA = 2.586 mA + 1.724 mA (illustrative calculation)",
  ],
};

const kirchhoffKvl: ExperimentCircuitScene = {
  ...kirchhoffKcl,
  id: "kvl-loops",
  title: "KVL around each closed loop",
  caption: "Polarity marks show voltage drops from the source-positive side around the two resistor loops.",
  principle:
    "Traverse each loop clockwise from the supply's negative terminal: the source is a rise (+Vₛ) and each resistor is a drop (−V_R). Each signed loop sum is zero.",
  equations: [
    "Loop 1: +Vₛ − V_R₁ − V_R₂ = 0",
    "Loop 2: +Vₛ − V_R₁ − V_R₃ = 0",
    "10.000 V − 4.310 V − 5.689 V ≈ 0 V (rounding)",
  ],
};

export const THEVENIN_CIRCUIT_ANALYSIS: ExperimentCircuitAnalysis = {
  kind: "thevenin",
  scenes: [theveninOriginal, theveninOpen, theveninResistance, theveninEquivalent],
  relationship:
    "Thevenin's form is an ideal voltage source in series with Rₜₕ. For this divider, Vₜₕ = 6.875 V and Rₜₕ = 687.5 Ω are calculated from the stated nominal setup values; they are not measured readings.",
  accuracyNote:
    "Values shown are nominal apparatus/procedure settings or clearly marked ideal calculations. Record measured values in the guide's observation table; do not treat these examples as laboratory results.",
};

export const NORTON_CIRCUIT_ANALYSIS: ExperimentCircuitAnalysis = {
  kind: "norton",
  scenes: [nortonOriginal, nortonShort, nortonResistance, nortonEquivalent],
  relationship:
    "Thevenin and Norton describe the same two-terminal network: Rₙ = Rₜₕ and Iₙ = Vₜₕ/Rₜₕ. Here the ideal calculated values are 687.5 Ω and 10 mA, respectively.",
  accuracyNote:
    "Values shown are nominal apparatus/procedure settings or clearly marked ideal calculations. The short-circuit current is an illustrative ideal calculation, not an observed reading; R₁ must remain in series.",
};

export const KIRCHHOFF_CIRCUIT_ANALYSIS: ExperimentCircuitAnalysis = {
  kind: "kirchhoff",
  scenes: [kirchhoffKcl, kirchhoffKvl],
  relationship:
    "KCL is charge conservation at a node; KVL is energy conservation around a closed loop. The diagram and signs use the nominal 10 V example from the guide, not bench measurements.",
  accuracyNote:
    "Currents and voltage drops are ideal illustrative calculations using the guide's nominal 10 V setting and listed resistor values. The observation table is intentionally blank for measured data.",
};

const pnForward: ExperimentCircuitScene = {
  id: "pn-forward",
  title: "Forward bias",
  caption: "The 1 kΩ series resistor limits current; the 1N4007 anode is positive with respect to its banded cathode.",
  nodes: [n("supply+", 70, 150, "Supply +"), n("r-end", 250, 150), n("diode-end", 410, 150), n("supply-", 70, 250, "Supply −")],
  elements: [
    e("source", "voltage-source", "supply+", "supply-", "DC supply"),
    e("r1", "resistor", "supply+", "r-end", "1 kΩ series resistor", "1 kΩ", nominal),
    e("diode", "resistor", "r-end", "diode-end", "1N4007 anode → cathode"),
    e("return", "wire", "diode-end", "supply-"),
  ],
  currentPaths: [path("forward-current", "Conventional forward current", { elementId: "source", direction: "reverse" }, { elementId: "r1", direction: "forward" }, { elementId: "diode", direction: "forward" }, { elementId: "return", direction: "forward" })],
  voltageReferences: [voltage("vf", "V_D forward", "r-end", "diode-end")],
  resistanceComponents: ["r1"],
  inputComponents: ["source"],
  outputComponents: ["diode"],
  principle: "A series resistor is mandatory. The anode is the unbanded side and is connected toward the positive supply; the band marks the cathode.",
  equations: ["I = (V_supply − V_D) / 1 kΩ", "Maximum 20 mA forward current in the procedure"],
};

const pnReverse: ExperimentCircuitScene = {
  id: "pn-reverse",
  title: "Reverse bias",
  caption: "The 1N4007 is reversed and its cathode band points toward the positive supply. Use a microammeter and do not exceed the instructor-set limit.",
  nodes: [n("supply+", 70, 150, "Supply +"), n("diode-cathode", 250, 150), n("diode-anode", 410, 150), n("supply-", 70, 250, "Supply −")],
  elements: [
    e("source", "voltage-source", "supply+", "supply-", "DC supply"),
    e("diode-reverse", "resistor", "diode-cathode", "diode-anode", "1N4007 cathode → anode"),
    e("microammeter", "ammeter", "diode-anode", "supply-", "µA"),
    e("feed", "wire", "supply+", "diode-cathode"),
  ],
  currentPaths: [],
  voltageReferences: [voltage("vr", "Reverse V_D", "diode-cathode", "diode-anode")],
  resistanceComponents: [],
  inputComponents: ["source"],
  outputComponents: ["microammeter"],
  principle: "This stage measures the small reverse leakage characteristic. No forward conducting-path arrow is shown.",
  equations: ["I ≈ I_S over the normal reverse-voltage range", "Stop below the stated reverse breakdown limit"],
};

export const PN_DIODE_CIRCUIT_ANALYSIS: ExperimentCircuitAnalysis = {
  kind: "experiment-configuration",
  scenes: [pnForward, pnReverse],
  accuracyNote: "Forward and reverse scenes follow the guide's 1N4007 and 1 kΩ setup. The reverse voltage limit and leakage reading are measurement-dependent and are not assigned fabricated values.",
};

const rectifierSourceTop = [n("source+", 80, 150, "12 V secondary"), n("ground", 80, 250, "0 V / common")];
const rectifierLoad = [n("load+", 440, 150, "Output +"), n("load-", 440, 250, "Output −")];

const halfRectifier: ExperimentCircuitScene = {
  id: "half-wave",
  title: "Half-wave rectifier",
  caption: "One diode in series with the load; the oscilloscope ground is on the load common end.",
  nodes: [...rectifierSourceTop, ...rectifierLoad, n("diode-out", 260, 150)],
  elements: [
    e("source", "voltage-source", "source+", "ground", "12 V secondary"),
    e("diode", "resistor", "source+", "diode-out", "D₁ anode → cathode"),
    e("load", "load", "load+", "load-", "R_L"),
    e("top-wire", "wire", "diode-out", "load+"),
    e("bottom-wire", "wire", "load-", "ground"),
  ],
  currentPaths: [path("positive-half", "Positive half-cycle to the load", { elementId: "source", direction: "reverse" }, { elementId: "diode", direction: "forward" }, { elementId: "top-wire", direction: "forward" }, { elementId: "load", direction: "forward" }, { elementId: "bottom-wire", direction: "forward" })],
  voltageReferences: [voltage("output", "Load output", "load+", "load-")],
  resistanceComponents: ["load"],
  inputComponents: ["source"],
  outputComponents: ["load"],
  principle: "The diode conducts on the positive half-cycle and blocks the negative half-cycle. No fixed DC arrow is shown outside conduction.",
  equations: ["V_dc = V_m / π for the ideal unfiltered half-wave model"],
};

const centreTap: ExperimentCircuitScene = {
  id: "centre-tap-full-wave",
  title: "Centre-tap full-wave rectifier",
  caption: "Two diodes share opposite secondary ends. Their cathodes join at the load output; the centre tap is the common return.",
  nodes: [n("secondary-a", 80, 80, "12 V end"), n("centre", 80, 150, "Centre tap"), n("secondary-b", 80, 220, "12 V end"), n("cathodes", 300, 150), n("load+", 440, 150), n("load-", 440, 250, "0 V")],
  elements: [
    e("d1", "resistor", "secondary-a", "cathodes", "D₁"),
    e("d2", "resistor", "secondary-b", "cathodes", "D₂"),
    e("load", "load", "load+", "load-", "R_L"),
    e("output", "wire", "cathodes", "load+"),
    e("return", "wire", "load-", "centre"),
  ],
  currentPaths: [path("d1-positive", "D₁ conducting path", { elementId: "d1", direction: "forward" }, { elementId: "output", direction: "forward" }, { elementId: "load", direction: "forward" }, { elementId: "return", direction: "forward" }), path("d2-positive", "D₂ conducting path", { elementId: "d2", direction: "forward" }, { elementId: "output", direction: "forward" }, { elementId: "load", direction: "forward" }, { elementId: "return", direction: "forward" })],
  voltageReferences: [voltage("output", "Load output", "load+", "load-")],
  resistanceComponents: ["load"],
  inputComponents: ["d1", "d2"],
  outputComponents: ["load"],
  principle: "Alternate diodes conduct on alternate half-cycles, producing full-wave pulsating DC across the load.",
  equations: ["V_dc = 2 V_m / π", "Ripple frequency = 2 f"],
};

const bridgeRectifierScene: ExperimentCircuitScene = {
  id: "bridge-full-wave",
  title: "Bridge full-wave rectifier",
  caption: "Four diodes steer either half-cycle through the load. The positive and negative terminals go to the load; the centre tap is not used.",
  nodes: [n("ac-a", 80, 150, "AC terminal"), n("ac-b", 80, 250, "AC terminal"), n("plus", 300, 150, "Bridge +"), n("minus", 300, 250, "Bridge −"), n("load+", 440, 150), n("load-", 440, 250)],
  elements: [
    e("d1", "resistor", "ac-a", "plus", "D₁"),
    e("d2", "resistor", "minus", "ac-a", "D₂"),
    e("d3", "resistor", "ac-b", "minus", "D₃"),
    e("d4", "resistor", "plus", "ac-b", "D₄"),
    e("load", "load", "load+", "load-", "R_L"),
    e("out", "wire", "plus", "load+"),
    e("return", "wire", "load-", "minus"),
  ],
  currentPaths: [
    path("pair-a", "D₁/D₃ conducting pair", { elementId: "d1", direction: "forward" }, { elementId: "out", direction: "forward" }, { elementId: "load", direction: "forward" }, { elementId: "return", direction: "forward" }),
    path("pair-b", "D₂/D₄ conducting pair", { elementId: "d2", direction: "forward" }),
  ],
  voltageReferences: [voltage("output", "Load output", "load+", "load-")],
  resistanceComponents: ["load"],
  inputComponents: ["d1", "d2", "d3", "d4"],
  outputComponents: ["load"],
  principle: "Two diodes conduct in series on each half-cycle, so the load receives same-polarity pulsating DC.",
  equations: ["V_dc = 2 V_m / π", "Two diode drops in the conducting path"],
};

const bridgeFiltered: ExperimentCircuitScene = {
  ...bridgeRectifierScene,
  id: "bridge-filtered",
  title: "Bridge rectifier with reservoir capacitor",
  caption: "A 470 µF electrolytic capacitor is placed across the load with its positive terminal at the rectifier output.",
  nodes: [...bridgeRectifierScene.nodes, n("capacitor-bottom", 440, 220)],
  elements: [
    ...bridgeRectifierScene.elements,
    e("reservoir", "resistor", "load+", "load-", "C 470 µF", "470 µF", nominal),
  ],
  principle: "The capacitor charges toward the peak and discharges through the load between diode conduction intervals. Reversing an electrolytic capacitor is unsafe.",
  equations: ["V_r ≈ I_L / (f C)", "Use ripple frequency 2 f for full-wave"],
};

export const RECTIFIER_CIRCUIT_ANALYSIS: ExperimentCircuitAnalysis = {
  kind: "experiment-configuration",
  scenes: [halfRectifier, centreTap, bridgeRectifierScene, bridgeFiltered],
  accuracyNote: "The four scenes reflect the rectifier guide's half-wave, centre-tap, bridge and 470 µF bridge-filter configurations. The guide does not assign a fixed source peak or load value; no observation is inferred.",
};

const rcCharge: ExperimentCircuitScene = {
  id: "rc-charge",
  title: "RC charging",
  caption: "The 10 kΩ resistor feeds the positive terminal of the 100 µF electrolytic capacitor. The voltmeter is across the capacitor.",
  nodes: [n("source+", 80, 150, "Supply +"), n("resistor-end", 260, 150), n("capacitor+", 440, 150), n("common", 80, 250, "Common")],
  elements: [
    e("source", "voltage-source", "source+", "common", "DC step"),
    e("r", "resistor", "source+", "resistor-end", "R", "10 kΩ", nominal),
    e("cap-lead", "wire", "resistor-end", "capacitor+"),
    e("capacitor", "resistor", "capacitor+", "common", "C", "100 µF", nominal),
  ],
  currentPaths: [path("charge", "Charging current", { elementId: "source", direction: "reverse" }, { elementId: "r", direction: "forward" }, { elementId: "cap-lead", direction: "forward" }, { elementId: "capacitor", direction: "forward" })],
  voltageReferences: [voltage("vc", "V_C", "capacitor+", "common")],
  resistanceComponents: ["r"],
  inputComponents: ["source"],
  outputComponents: ["capacitor"],
  principle: "The capacitor voltage cannot change instantaneously. Charging current is largest at t = 0 and decays as the capacitor approaches the supply.",
  equations: ["τ = RC = 10 kΩ × 100 µF = 1 s", "V_C(t) = V_s(1 − e^(−t/τ))"],
};

const rcDischarge: ExperimentCircuitScene = {
  id: "rc-discharge",
  title: "RC discharge",
  caption: "Disconnect the supply, remove the discharge link before the run, and connect the charged capacitor directly across the 10 kΩ resistor.",
  nodes: [n("capacitor+", 260, 100, "C +"), n("resistor-end", 440, 100), n("capacitor-", 260, 240, "C −"), n("r-end", 440, 240)],
  elements: [
    e("capacitor", "resistor", "capacitor+", "capacitor-", "C", "100 µF", nominal),
    e("discharge-wire", "wire", "capacitor+", "resistor-end"),
    e("r", "resistor", "resistor-end", "r-end", "R", "10 kΩ", nominal),
    e("return", "wire", "r-end", "capacitor-"),
  ],
  currentPaths: [path("discharge", "Conventional discharge current", { elementId: "capacitor", direction: "reverse" }, { elementId: "discharge-wire", direction: "forward" }, { elementId: "r", direction: "forward" }, { elementId: "return", direction: "forward" })],
  voltageReferences: [voltage("vc", "V_C", "capacitor+", "capacitor-")],
  resistanceComponents: ["r"],
  inputComponents: ["capacitor"],
  outputComponents: ["r"],
  principle: "The supply is disconnected. The capacitor is the source of the discharge loop and the resistor determines the decay rate.",
  equations: ["τ = RC = 1 s", "V_C(t) = V_0 e^(−t/τ)"],
};

export const RC_TRANSIENT_CIRCUIT_ANALYSIS: ExperimentCircuitAnalysis = {
  kind: "experiment-configuration",
  scenes: [rcCharge, rcDischarge],
  accuracyNote: "The charging and discharge scenes use only the guide's stated 10 kΩ and 100 µF apparatus values. Supply voltage and measured timing values are left for the student to enter.",
};

const opAmpInverting: ExperimentCircuitScene = {
  id: "opamp-inverting",
  title: "Inverting amplifier",
  caption: "A ±12 V dual supply, 1 kΩ input resistor and 10 kΩ feedback resistor. The non-inverting input is grounded.",
  nodes: [n("vin", 80, 150, "V_in"), n("inv", 250, 150, "Inverting −"), n("noninv", 250, 210, "Non-inverting +"), n("out", 470, 150, "V_out"), n("ground", 250, 260, "Ground"), n("plus", 470, 60, "+12 V"), n("minus", 470, 260, "−12 V")],
  elements: [
    e("rin", "resistor", "vin", "inv", "R₁", "1 kΩ", nominal),
    e("rf", "resistor", "inv", "out", "R_f", "10 kΩ", nominal),
    e("inv-ground", "wire", "inv", "ground"),
    e("noninv-ground", "wire", "noninv", "ground"),
    e("vplus", "voltage-source", "plus", "ground", "+12 V supply"),
    e("vminus", "voltage-source", "minus", "ground", "−12 V supply"),
    e("rail-common", "wire", "minus", "ground"),
  ],
  currentPaths: [path("input-feedback", "R₁/R_f current through the virtual ground", { elementId: "rin", direction: "forward" }, { elementId: "rf", direction: "forward" })],
  voltageReferences: [voltage("vin", "V_in", "vin", "ground"), voltage("vout", "V_out", "out", "ground"), voltage("railp", "+12 V rail", "plus", "ground"), voltage("railn", "−12 V rail", "minus", "ground")],
  resistanceComponents: ["rin", "rf"],
  inputComponents: ["rin"],
  outputComponents: ["rf"],
  principle: "Ideal negative feedback holds the inverting node at virtual ground. The guide's resistor pair gives A_v = −10.",
  equations: ["A_v = −R_f/R₁ = −10", "1 kHz input, about 0.5 V peak in the procedure"],
};

const opAmpNonInverting: ExperimentCircuitScene = {
  id: "opamp-noninverting",
  title: "Non-inverting amplifier",
  caption: "The signal enters pin 3. R₁ goes from pin 2 to ground and R_f joins pin 2 to the output pin.",
  nodes: [n("vin", 80, 150, "V_in"), n("inv", 250, 150, "Inverting −"), n("noninv", 250, 210, "Non-inverting +"), n("out", 470, 150, "V_out"), n("ground", 250, 260, "Ground"), n("plus", 470, 60, "+12 V"), n("minus", 470, 260, "−12 V")],
  elements: [
    e("vin-input", "wire", "vin", "noninv"),
    e("r1", "resistor", "inv", "ground", "R₁", "1 kΩ", nominal),
    e("rf", "resistor", "inv", "out", "R_f", "10 kΩ", nominal),
    e("vplus", "voltage-source", "plus", "ground", "+12 V supply"),
    e("vminus", "voltage-source", "minus", "ground", "−12 V supply"),
    e("rail-common", "wire", "minus", "ground"),
  ],
  currentPaths: [path("divider-feedback", "Feedback divider current", { elementId: "rf", direction: "reverse" }, { elementId: "r1", direction: "forward" })],
  voltageReferences: [voltage("vin", "V_in", "vin", "ground"), voltage("vout", "V_out", "out", "ground"), voltage("vrailp", "+12 V rail", "plus", "ground"), voltage("vrailn", "−12 V rail", "minus", "ground")],
  resistanceComponents: ["r1", "rf"],
  inputComponents: ["vin-input"],
  outputComponents: ["rf"],
  principle: "Negative feedback makes the inverting input follow the non-inverting input. The guide's resistor pair gives in-phase gain A_v = 11.",
  equations: ["A_v = 1 + R_f/R₁ = 11", "The input is not inverted"],
};

export const OPAMP_CIRCUIT_ANALYSIS: ExperimentCircuitAnalysis = {
  kind: "experiment-configuration",
  scenes: [opAmpInverting, opAmpNonInverting],
  accuracyNote: "Both scenes use the guide's 1 kΩ/10 kΩ resistor pair and ±12 V dual supply. The ±12 V limits and 741 pin names are configuration details, not measured observations.",
};

const zenerNoLoad: ExperimentCircuitScene = {
  id: "zener-no-load",
  title: "Zener reverse-bias characteristic",
  caption: "The 390 Ω series resistor limits current. The Zener cathode band faces the positive supply terminal.",
  nodes: [n("supply+", 80, 150, "Supply +"), n("zener-cathode", 280, 150, "Zener cathode"), n("zener-anode", 280, 250, "Zener anode"), n("supply-", 80, 250, "Supply −")],
  elements: [
    e("source", "voltage-source", "supply+", "supply-", "DC supply"),
    e("rs", "resistor", "supply+", "zener-cathode", "R_S", "390 Ω", nominal),
    e("zener", "resistor", "zener-cathode", "zener-anode", "6.2 V Zener", "6.2 V", nominal),
    e("return", "wire", "zener-anode", "supply-"),
  ],
  currentPaths: [path("zener-path", "Reverse-bias current limited by R_S", { elementId: "source", direction: "reverse" }, { elementId: "rs", direction: "forward" }, { elementId: "zener", direction: "forward" }, { elementId: "return", direction: "forward" })],
  voltageReferences: [voltage("vz", "V_Z", "zener-cathode", "zener-anode", "marked value; confirm on part")],
  resistanceComponents: ["rs"],
  inputComponents: ["source"],
  outputComponents: ["zener"],
  principle: "The Zener is reverse biased. R_S absorbs V_in − V_Z and limits Zener plus load current.",
  equations: ["I_S = I_Z + I_L", "R_S = (V_in − V_Z)/(I_Z + I_L)"],
};

const zenerWithLoad: ExperimentCircuitScene = {
  ...zenerNoLoad,
  id: "zener-loaded",
  title: "Zener regulator with load",
  caption: "A 1 kΩ or 470 Ω load is connected across the Zener; the load branch does not change the Zener polarity.",
  nodes: [...zenerNoLoad.nodes, n("load-top", 440, 150), n("load-bottom", 440, 250)],
  elements: [
    zenerNoLoad.elements[0],
    zenerNoLoad.elements[1],
    zenerNoLoad.elements[2],
    zenerNoLoad.elements[3],
    e("load-feed", "wire", "zener-cathode", "load-top"),
    e("load", "load", "load-top", "load-bottom", "R_L", "1 kΩ or 470 Ω", nominal),
    e("load-return", "wire", "load-bottom", "zener-anode"),
  ],
  currentPaths: [path("total-path", "Series source current", { elementId: "source", direction: "reverse" }, { elementId: "rs", direction: "forward" }, { elementId: "load-feed", direction: "forward" }, { elementId: "load", direction: "forward" }, { elementId: "load-return", direction: "forward" }), path("zener-shunt", "Zener branch current", { elementId: "zener", direction: "forward" })],
  voltageReferences: [voltage("vz", "V_Z / V_out", "zener-cathode", "zener-anode")],
  resistanceComponents: ["rs", "load"],
  inputComponents: ["source"],
  outputComponents: ["load", "zener"],
  principle: "The Zener and load are parallel across the output. Increasing load current reduces Zener current while regulation remains possible.",
  equations: ["I_S = I_Z + I_L", "V_out ≈ V_Z while in breakdown"],
};

export const ZENER_CIRCUIT_ANALYSIS: ExperimentCircuitAnalysis = {
  kind: "experiment-configuration",
  scenes: [zenerNoLoad, zenerWithLoad],
  accuracyNote: "This scene uses the guide's 390 Ω series resistor and 6.2 V Zener, plus 1 kΩ/470 Ω load choices. The exact Zener voltage must be confirmed on the issued part.",
};
