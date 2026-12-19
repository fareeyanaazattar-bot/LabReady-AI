import type { Circuit } from "./types";

/**
 * Electronic circuits.
 *
 * Each of these is a standard bench circuit, drawn with the polarity and
 * terminal order that the device actually has: the diode bar is the cathode,
 * the NPN arrow points out of the emitter, and the op-amp's inverting input is
 * marked with the minus sign. Where a model needs a condition to hold — the
 * transistor in its active region, the zener above breakdown, the op-amp inside
 * its rails — that condition is stated in `assumptions` and checked by the
 * solver rather than assumed silently.
 */

export const ELECTRONIC_CIRCUITS: readonly Circuit[] = [
  {
    slug: "pn-junction-diode",
    title: "PN Junction Diode Circuit",
    category: "electronic",
    summary:
      "A diode with a series resistor: forward biased it drops about 0.7 V and conducts, reverse biased it blocks.",
    application:
      "Reverse-polarity protection, freewheeling across coils, and the basis of every rectifier and clamp.",
    keywords: ["diode", "pn junction", "forward bias", "reverse bias", "0.7 v", "cathode", "anode"],
    objectives: [
      "Identify the anode and cathode from the symbol and from the physical package.",
      "Explain why a diode conducts in one direction only.",
      "Calculate the current in a forward-biased diode circuit using the constant-drop model.",
    ],
    diagram: {
      caption:
        "V_S driving R and a forward-biased diode. The triangle points in the direction of conventional current; the bar is the cathode.",
      showsCurrent: true,
      note: "The bar of the symbol is the cathode (the marked end on a real package). Current flows anode → cathode.",
    },
    topology: {
      nodes: [
        { id: "source-positive", label: "Supply +", kind: "source-positive" },
        { id: "diode-anode", label: "Diode anode", kind: "terminal" },
        { id: "diode-cathode", label: "Diode cathode", kind: "terminal" },
        { id: "source-negative", label: "Supply −", kind: "source-negative" },
      ],
      edges: [
        { id: "source-edge", componentId: "source", from: "source-positive", to: "source-negative", direction: "reverse" },
        { id: "r-edge", componentId: "r1", from: "source-positive", to: "diode-anode", direction: "forward" },
        { id: "diode-edge", componentId: "diode", from: "diode-anode", to: "diode-cathode", direction: "forward" },
        { id: "return-edge", from: "diode-cathode", to: "source-negative", direction: "reverse" },
      ],
      terminals: [
        { id: "input", nodeId: "source-positive", label: "Supply positive" },
        { id: "anode", nodeId: "diode-anode", label: "Diode anode" },
        { id: "cathode", nodeId: "diode-cathode", label: "Diode cathode" },
      ],
      currentPaths: [
        { id: "forward-loop", label: "Supply + → R → anode → cathode → return", edgeIds: ["r-edge", "diode-edge"] },
      ],
      voltageReferences: [
        { id: "vs", label: "V_S", positiveNode: "source-positive", negativeNode: "source-negative" },
        { id: "vd", label: "V_D", positiveNode: "diode-anode", negativeNode: "diode-cathode" },
      ],
      validationNote: "The forward-bias connection has the anode toward supply positive and the cathode toward return.",
    },
    components: [
      {
        id: "source",
        symbol: "V_S",
        name: "DC supply",
        role: "Forward biases the junction when its positive terminal reaches the anode.",
        characteristic: "Must exceed the diode's forward drop before any current flows.",
        here: "Sets the voltage that the diode drop and R share between them.",
      },
      {
        id: "r1",
        symbol: "R",
        name: "Series resistor",
        role: "Limits the forward current to a safe value.",
        characteristic: "Without it, a forward-biased silicon diode would draw destructive current.",
        here: "Absorbs the difference V_S − V_F, so it sets the current.",
      },
      {
        id: "diode",
        symbol: "D",
        name: "PN junction diode",
        role: "Conducts in one direction and blocks in the other.",
        characteristic:
          "Silicon needs about 0.6–0.7 V to conduct; germanium about 0.2–0.3 V. Reverse breakdown is not modelled here.",
        here: "Its constant forward drop is what makes the current (V_S − V_F)/R.",
      },
      {
        id: "ammeter",
        symbol: "A",
        name: "Ammeter",
        role: "Measures the forward current.",
        characteristic: "In series, with low resistance.",
        here: "Reads the same current through the resistor and the diode.",
      },
    ],
    working: [
      {
        title: "Forward bias",
        detail:
          "With the anode positive, the depletion region narrows. Once the applied voltage passes roughly 0.7 V for silicon, the junction conducts and the current rises steeply.",
      },
      {
        title: "The resistor sets the current",
        detail:
          "The diode holds about 0.7 V across itself whatever current flows, so the rest of the supply appears across R: I = (V_S − 0.7)/R.",
      },
      {
        title: "Reverse bias",
        detail:
          "Reversing the supply widens the depletion region and only a tiny leakage current flows — microamps for silicon. The diode is effectively an open circuit.",
      },
      {
        title: "Reverse breakdown",
        detail:
          "Above the rated peak reverse voltage the diode breaks down and conducts heavily. For a normal rectifier diode this is destructive; for a zener it is the intended operating mode.",
      },
    ],
    formulas: [
      {
        expression: "I = (V_S − V_F) / R",
        caption: "The constant-drop model: the diode holds V_F and the resistor takes the rest.",
        variables: [
          { symbol: "I", meaning: "Forward current", unit: "A" },
          { symbol: "V_S", meaning: "Supply voltage", unit: "V" },
          { symbol: "V_F", meaning: "Forward voltage drop", unit: "V" },
          { symbol: "R", meaning: "Series resistance", unit: "Ω" },
        ],
        assumptions: "V_S > V_F and the diode is conducting. The drop is treated as constant.",
      },
      {
        expression: "P_D = V_F × I",
        caption: "Power dissipated in the diode, which sets the package it needs.",
        variables: [{ symbol: "P_D", meaning: "Diode power", unit: "W" }],
      },
      {
        expression: "I = I_S (e^(V/nV_T) − 1)",
        caption:
          "The Shockley equation — the physical reason the forward characteristic is exponential rather than linear.",
        variables: [
          { symbol: "I_S", meaning: "Reverse saturation current", unit: "A" },
          { symbol: "n", meaning: "Ideality factor, 1–2", unit: "—" },
          { symbol: "V_T", meaning: "Thermal voltage, about 26 mV at 300 K", unit: "V" },
        ],
        assumptions: "Explains the shape of the curve; the constant-drop model above is used for arithmetic.",
      },
    ],
    assumptions: [
      "Constant forward drop: a real diode's V_F rises logarithmically with current, so a heavier load drops slightly more.",
      "Silicon is assumed, with V_F ≈ 0.7 V. A germanium or Schottky part has a different drop.",
      "Leakage in reverse bias is ignored, as is reverse breakdown.",
      "No heating effect: V_F falls as the junction warms, which is why a diode can run away if the current is not limited.",
    ],
    applications: [
      "Reverse-polarity protection on a battery input.",
      "Freewheeling across relays and motors.",
      "Clamping and clipping circuits.",
      "Every rectifier, including the two in this module.",
    ],
    mistakes: [
      "Reversing the diode. The circuit simply does not conduct, and the reading is zero rather than wrong.",
      "Omitting the series resistor and destroying the diode on the first switch-on.",
      "Assuming the diode drops 0.7 V at every current; at microamps it is nearer 0.5 V, and at amps it can approach 1 V.",
      "Judging the cathode by the printed band on the wrong end of the package — the band is the cathode.",
      "Reading a forward voltage with the meter in series instead of across the diode.",
    ],
    quiz: [
      {
        question:
          "A silicon diode with V_F = 0.7 V and R = 330 Ω is driven from 5 V. What is the current?",
        options: ["13.0 mA", "15.2 mA", "6.4 mA", "0 mA"],
        correctIndex: 0,
        explanation:
          "I = (5 − 0.7) ÷ 330 = 13.0 mA. The diode takes its 0.7 V first; the resistor takes the remaining 4.3 V.",
      },
      {
        question: "Which end of the diode symbol is the cathode?",
        options: [
          "The bar the triangle points at",
          "The flat side of the triangle",
          "The wire on the left",
          "Either end, it is symmetric",
        ],
        correctIndex: 0,
        explanation:
          "The triangle points in the direction of conventional current, so current enters at the anode (flat side) and leaves at the cathode (the bar).",
      },
      {
        question: "The supply is reversed. What current flows in this model?",
        options: [
          "Essentially none — the diode blocks",
          "The same current, reversed",
          "Double the current",
          "Exactly 0.7 V worth",
        ],
        correctIndex: 0,
        explanation:
          "Reverse bias widens the depletion region and the diode behaves as an open circuit. Only a tiny leakage current flows, which this model ignores.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "behaviour", "principle"],
      inputOutput: {
        inputLabel: "DC supply",
        outputLabel: "Diode V–I response",
        inputParts: ["source", "r1"],
        outputParts: ["diode"],
        note: "The series resistor limits current. The measured output is the diode's voltage and current; reversing the diode changes its operating region.",
      },
      currentNote:
        "Conventional current flows anode → cathode, into the flat side of the triangle and out through the bar. In reverse it is blocked, so the current is either this forward value or essentially zero — there is no half-way state.",
      behaviour: [
        {
          partId: "source",
          state: "Forward-biasing the diode",
          detail:
            "Pushes the anode positive with respect to the cathode, which is the only polarity in which the diode conducts.",
        },
        {
          partId: "r1",
          state: "Limiting the current",
          detail:
            "Takes the voltage the diode does not: V_R = V_S − V_F. Without it the diode current would be limited only by the supply.",
        },
        {
          partId: "diode",
          state: "Conducting",
          detail:
            "Holds an almost fixed forward drop (about 0.7 V for silicon) rather than acting like a resistor.",
        },
        {
          partId: "ammeter",
          state: "Reading the forward current",
          detail:
            "In series with the diode, so it reads the same current the diode carries.",
        },
      ],
    },
    explore: {
      solver: "diode-forward",
      title: "Explore the forward characteristic",
      description:
        "Change the supply, the series resistor and the assumed forward drop, and read the current and the power in the diode.",
      fields: [
        { key: "supply", label: "Supply voltage", symbol: "V_S", unit: "V", min: 0.5, max: 24, step: 0.1, defaultValue: 5 },
        { key: "r", label: "Series resistance", symbol: "R", unit: "Ω", min: 10, max: 10000, step: 10, defaultValue: 330 },
        { key: "vf", label: "Forward voltage", symbol: "V_F", unit: "V", min: 0.2, max: 1.2, step: 0.05, defaultValue: 0.7 },
      ],
      note: "Constant-drop model, silicon assumed. Lower the supply below V_F to see the diode stop conducting.",
    },
    contentNotes: [
      "The Shockley equation is shown to explain the shape of the curve but is not used for arithmetic; the constant-drop model is what a lab calculation expects.",
      "Reverse breakdown is described but not modelled, to avoid implying a reverse-bias simulation that does not exist.",
    ],
  },

  {
    slug: "zener-regulator",
    title: "Zener Diode Voltage Regulator",
    category: "electronic",
    summary:
      "A zener operated in reverse breakdown holds a fixed voltage while the series resistor absorbs whatever the supply and the load do not.",
    application:
      "Cheap fixed reference rails, overvoltage clamps, and protecting an input from a supply that drifts.",
    keywords: ["zener", "regulator", "breakdown", "shunt", "clamp", "reference"],
    objectives: [
      "Explain why a zener is used in reverse bias rather than forward bias.",
      "Calculate the series current, the load current and therefore the zener current.",
      "State the condition under which regulation fails.",
    ],
    diagram: {
      caption:
        "R_S from the supply to the output node; the zener cathode at the output, anode at ground; the load across the output.",
      note: "The zener is reverse biased: cathode up, anode down. Reversing it would clamp at 0.7 V forward instead of at V_Z.",
      showsCurrent: true,
    },
    topology: {
      nodes: [
        { id: "source-positive", label: "Supply +", kind: "source-positive" },
        { id: "output-node", label: "Zener/load node", kind: "junction" },
        { id: "source-negative", label: "Supply −", kind: "source-negative" },
      ],
      edges: [
        { id: "source-edge", componentId: "source", from: "source-positive", to: "source-negative", direction: "reverse" },
        { id: "rs-edge", componentId: "rs", from: "source-positive", to: "output-node", direction: "forward" },
        { id: "zener-edge", componentId: "zener", from: "output-node", to: "source-negative", direction: "forward" },
        { id: "load-edge", componentId: "load", from: "output-node", to: "source-negative", direction: "forward" },
      ],
      terminals: [
        { id: "input", nodeId: "source-positive", label: "Unregulated input" },
        { id: "output", nodeId: "output-node", label: "Regulated output" },
        { id: "common", nodeId: "source-negative", label: "Common" },
      ],
      currentPaths: [
        { id: "source-zener", label: "Supply → R_S → Zener → return", edgeIds: ["rs-edge", "zener-edge"] },
        { id: "source-load", label: "Supply → R_S → load → return", edgeIds: ["rs-edge", "load-edge"] },
      ],
      voltageReferences: [
        { id: "vin", label: "V_in", positiveNode: "source-positive", negativeNode: "source-negative" },
        { id: "vout", label: "V_Z / V_out", positiveNode: "output-node", negativeNode: "source-negative" },
      ],
      validationNote: "R_S is in series with the output node; the Zener and load are parallel branches, with cathode on the positive node.",
    },
    components: [
      {
        id: "source",
        symbol: "V_S",
        name: "Unregulated supply",
        role: "Provides more voltage than the load needs, by design.",
        characteristic: "Must always exceed V_Z, with margin for the series resistor to work.",
        here: "Any excess over V_Z is dropped across R_S.",
      },
      {
        id: "rs",
        symbol: "R_S",
        name: "Series resistor",
        role: "Drops the surplus voltage and limits the zener current.",
        characteristic: "Sets the maximum current available; too large and the zener is starved, too small and the zener burns.",
        here: "The single component that makes the regulator work, and the one that must be sized by hand.",
      },
      {
        id: "zener",
        symbol: "D_Z",
        name: "Zener diode",
        role: "Conducts in reverse breakdown at a nearly fixed voltage.",
        characteristic:
          "Defined by V_Z and a power rating. Below the knee current it does not hold V_Z; above the rating it overheats.",
        here: "Clamps the output node at V_Z while it has current to spare.",
      },
      {
        id: "load",
        symbol: "R_L",
        name: "Load",
        role: "Draws the current the regulator is there to supply.",
        characteristic: "A heavier load (lower R_L) takes more current, leaving less for the zener.",
        here: "If the load takes more than R_S can supply, the output falls out of regulation.",
      },
    ],
    working: [
      {
        title: "The zener enters breakdown",
        detail:
          "With V_S above V_Z, the zener is reverse biased past its knee and conducts, holding approximately V_Z across the output.",
      },
      {
        title: "R_S carries the total",
        detail:
          "The current through R_S is (V_S − V_Z)/R_S. It is fixed by the supply and R_S alone, independent of the load.",
      },
      {
        title: "The load takes its share",
        detail:
          "The load draws V_Z/R_L. Whatever is left over flows through the zener, which is how the regulator absorbs the difference.",
      },
      {
        title: "Regulation fails when the zener is starved",
        detail:
          "If the load current exceeds the series current, the zener has no current left and stops clamping. The output then sags below V_Z and follows the load — the circuit is no longer regulating.",
      },
      {
        title: "Supply changes are absorbed too",
        detail:
          "A rise in V_S increases the series current, which the zener simply swallows, so the output barely moves. That is the whole point of a shunt regulator.",
      },
    ],
    formulas: [
      {
        expression: "I_S = (V_S − V_Z) / R_S",
        caption: "Series current, set by the supply and the series resistor.",
        variables: [
          { symbol: "I_S", meaning: "Current through R_S", unit: "A" },
          { symbol: "V_S", meaning: "Unregulated input", unit: "V" },
          { symbol: "V_Z", meaning: "Zener voltage", unit: "V" },
          { symbol: "R_S", meaning: "Series resistance", unit: "Ω" },
        ],
        assumptions: "The zener is in breakdown, so the output node sits at V_Z.",
      },
      {
        expression: "I_L = V_Z / R_L",
        caption: "Load current at the regulated voltage.",
        variables: [{ symbol: "I_L", meaning: "Load current", unit: "A" }],
      },
      {
        expression: "I_Z = I_S − I_L",
        caption: "What is left for the zener. It must be positive for regulation to hold.",
        variables: [{ symbol: "I_Z", meaning: "Zener current", unit: "A" }],
        assumptions: "I_Z must stay between the knee current and the rating; this model cannot know either without a datasheet.",
      },
      {
        expression: "P_Z = V_Z × I_Z",
        caption: "Power the zener must dissipate — the figure that decides the package.",
        variables: [{ symbol: "P_Z", meaning: "Zener power", unit: "W" }],
      },
    ],
    assumptions: [
      "Ideal zener: the voltage is exactly V_Z whenever any reverse current flows.",
      "A real zener has a dynamic resistance, so the output rises slightly as I_Z increases.",
      "The knee current and the power rating are datasheet figures that this model does not know; check them for the actual part.",
      "The load is purely resistive and constant.",
    ],
    applications: [
      "A cheap 5.1 V or 6.2 V reference for a comparator threshold.",
      "Overvoltage clamping at an input connector.",
      "Protecting a microcontroller pin from an out-of-range signal.",
      "The reference leg of a discrete linear regulator.",
    ],
    mistakes: [
      "Connecting the zener the same way as a rectifier diode. Forward biased it clamps at about 0.7 V, not at V_Z.",
      "Choosing R_S for the no-load case only. The resistor must still pass enough current at full load to keep the zener in breakdown.",
      "Ignoring the zener's power dissipation at no load, when all of I_S flows through it.",
      "Assuming the output holds V_Z when the load is too heavy. It does not, and the reading will show it.",
      "Forgetting that a shunt regulator wastes the surplus current as heat even when the load needs none.",
    ],
    quiz: [
      {
        question:
          "V_S = 12 V, R_S = 470 Ω, V_Z = 6.2 V, R_L = 1 kΩ. What is the zener current?",
        options: ["6.13 mA", "12.34 mA", "18.47 mA", "0 mA"],
        correctIndex: 0,
        explanation:
          "I_S = (12 − 6.2) ÷ 470 = 12.34 mA and I_L = 6.2 ÷ 1000 = 6.20 mA, so I_Z = 12.34 − 6.20 = 6.13 mA.",
      },
      {
        question: "Why is the zener operated in reverse bias?",
        options: [
          "Its breakdown voltage is stable and defined; forward bias would clamp at 0.7 V",
          "It conducts better that way",
          "It is cooler in reverse bias",
          "Because the symbol requires it",
        ],
        correctIndex: 0,
        explanation:
          "The useful property is the sharp reverse breakdown at V_Z. Forward biased, a zener is just an ordinary diode dropping about 0.7 V.",
      },
      {
        question: "The load draws more current than R_S can supply. What happens to the output?",
        options: [
          "It falls below V_Z and regulation is lost",
          "It stays at V_Z",
          "It rises above V_Z",
          "It becomes zero instantly",
        ],
        correctIndex: 0,
        explanation:
          "With no current left in the zener it stops clamping, and the output follows the load. That is the load-regulation limit of a shunt regulator.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "behaviour", "principle"],
      inputOutput: {
        inputLabel: "Unregulated supply V_S",
        outputLabel: "Regulated output V_out",
        inputParts: ["source", "rs"],
        outputParts: ["zener", "load"],
        note: "The series resistor feeds the output node. The reverse-biased zener and load share that node voltage while the zener remains in regulation.",
      },
      currentNote:
        "The series resistor carries the total current, which then splits between the zener and the load. The zener takes the difference — that is how it holds the output steady while the load changes.",
      behaviour: [
        {
          partId: "source",
          state: "Unregulated input",
          detail:
            "Its voltage may wander; the regulator's job is to stop that reaching the load.",
        },
        {
          partId: "rs",
          state: "Dropping V_S − V_Z",
          detail:
            "Sets the current available to the zener and the load. Too large a value starves the zener; too small a value overheats it.",
        },
        {
          partId: "zener",
          state: "Reverse breakdown",
          detail:
            "Operated reverse-biased, in breakdown, where it holds V_Z and absorbs the current the load does not take.",
        },
        {
          partId: "load",
          state: "Held at V_Z",
          detail:
            "Sees the zener voltage as long as the zener has current. It draws V_Z/R_L, and the zener takes the rest.",
        },
      ],
    },
    explore: {
      solver: "zener",
      title: "Explore the regulator",
      description:
        "Change the supply, the series resistor, the zener voltage and the load, and see how much current the zener is left with.",
      fields: [
        { key: "supply", label: "Input voltage", symbol: "V_S", unit: "V", min: 1, max: 30, step: 0.5, defaultValue: 12 },
        { key: "rs", label: "Series resistance", symbol: "R_S", unit: "Ω", min: 10, max: 2000, step: 10, defaultValue: 470 },
        { key: "vz", label: "Zener voltage", symbol: "V_Z", unit: "V", min: 1, max: 24, step: 0.1, defaultValue: 6.2 },
        { key: "rl", label: "Load resistance", symbol: "R_L", unit: "Ω", min: 50, max: 10000, step: 50, defaultValue: 1000 },
      ],
      note: "Ideal zener with no dynamic resistance. Lower R_L until I_Z goes negative to see the regulator fall out of regulation.",
    },
    contentNotes: [
      "The knee current and maximum zener current are not modelled: they need a specific part number, and inventing one would be a fabricated specification.",
    ],
  },

  {
    slug: "half-wave-rectifier",
    title: "Half-Wave Rectifier",
    category: "electronic",
    summary:
      "One diode passes every other half cycle, giving a pulsating DC whose average is V_peak/π and whose ripple is at the supply frequency.",
    application:
      "Low-current supplies, signal demodulation, and the first stage taught in every rectifier lab.",
    keywords: ["rectifier", "half wave", "ripple", "piv", "peak inverse", "dc average"],
    objectives: [
      "Trace which half cycle the diode conducts on.",
      "Calculate the average DC output from the peak secondary voltage.",
      "Explain why the ripple frequency equals the supply frequency here but twice it in a bridge.",
    ],
    diagram: {
      caption:
        "Transformer secondary feeding one diode and a load resistor. The diode conducts on the half cycle that makes its anode positive.",
      note: "The transformer is shown as a secondary only; it provides isolation and the voltage being rectified.",
      // The overlay is phase-gated so it disappears while the diode blocks.
      showsCurrent: true,
    },
    topology: {
      nodes: [
        { id: "ac-positive", label: "Secondary active", kind: "source-positive" },
        { id: "ac-negative", label: "Secondary return", kind: "source-negative" },
        { id: "load-positive", label: "Load positive", kind: "terminal" },
      ],
      edges: [
        { id: "source-edge", componentId: "source", from: "ac-positive", to: "ac-negative", direction: "forward" },
        { id: "diode-edge", componentId: "diode", from: "ac-positive", to: "load-positive", direction: "forward" },
        { id: "load-edge", componentId: "load", from: "load-positive", to: "ac-negative", direction: "forward" },
      ],
      terminals: [
        { id: "ac-in", nodeId: "ac-positive", label: "Secondary active" },
        { id: "dc-plus", nodeId: "load-positive", label: "Rectified output +" },
        { id: "dc-minus", nodeId: "ac-negative", label: "Rectified output −" },
      ],
      currentPaths: [
        { id: "conducting-half", label: "Active secondary → diode → load → return", edgeIds: ["diode-edge", "load-edge"] },
      ],
      voltageReferences: [
        { id: "vac", label: "V_secondary", positiveNode: "ac-positive", negativeNode: "ac-negative" },
        { id: "vout", label: "V_load", positiveNode: "load-positive", negativeNode: "ac-negative" },
      ],
      validationNote: "The same half-wave conducting path is phase-gated; the negative half-cycle is not represented as a forward current.",
    },
    components: [
      {
        id: "source",
        symbol: "V_S",
        name: "Transformer secondary",
        role: "Supplies an AC voltage to be rectified.",
        characteristic: "Rated by RMS voltage; the peak is √2 times that.",
        here: "The peak of this waveform sets the output peak and the diode's reverse voltage.",
      },
      {
        id: "diode",
        symbol: "D",
        name: "Rectifier diode",
        role: "Conducts on one half cycle and blocks the other.",
        characteristic:
          "Must withstand a peak inverse voltage of the full secondary peak, and carry the load current.",
        here: "Removes one half of the waveform, which is what makes the output unidirectional.",
      },
      {
        id: "load",
        symbol: "R_L",
        name: "Load resistor",
        role: "Stands in for whatever the supply feeds.",
        characteristic: "Its current is the output voltage divided by its resistance.",
        here: "The voltage across it is the rectified output being measured.",
      },
    ],
    working: [
      {
        title: "Positive half cycle",
        detail:
          "The secondary makes the anode positive, so the diode is forward biased and conducts. The load sees the secondary voltage minus the diode drop.",
      },
      {
        title: "Negative half cycle",
        detail:
          "The anode is now negative and the diode is reverse biased. No current flows and the load sees zero volts.",
      },
      {
        title: "The output is one-sided",
        detail:
          "The result is a series of positive humps separated by gaps. It is unidirectional but far from steady.",
      },
      {
        title: "The average is what a meter reads",
        detail:
          "The mean of a half-rectified sine is V_peak/π ≈ 0.318 V_peak. A DC meter reads that average, not the peak.",
      },
      {
        title: "Adding a reservoir capacitor",
        detail:
          "A capacitor across the load holds the voltage up between humps, raising the average towards V_peak and reducing the ripple. This module does not model the capacitor.",
      },
    ],
    formulas: [
      {
        expression: "V_p = √2 × V_rms",
        caption: "Peak secondary voltage from the RMS rating.",
        variables: [
          { symbol: "V_p", meaning: "Peak voltage", unit: "V" },
          { symbol: "V_rms", meaning: "RMS secondary voltage", unit: "V" },
        ],
        assumptions: "A sinusoidal waveform with no distortion.",
      },
      {
        expression: "V_dc = V_p / π",
        caption: "Average of a half-rectified sine — 31.8 % of the peak.",
        variables: [{ symbol: "V_dc", meaning: "Average DC output", unit: "V" }],
        assumptions: "Ideal diode. With a real drop, use (V_p − V_F)/π.",
      },
      {
        expression: "f_ripple = f_supply",
        caption: "One output pulse per input cycle.",
        variables: [{ symbol: "f_ripple", meaning: "Ripple frequency", unit: "Hz" }],
      },
      {
        expression: "PIV = V_p",
        caption: "Peak inverse voltage the diode must withstand.",
        variables: [{ symbol: "PIV", meaning: "Peak inverse voltage", unit: "V" }],
        assumptions: "Ideal diode, no capacitor. A capacitor raises the reverse voltage seen by the diode towards 2V_p.",
      },
    ],
    assumptions: [
      "Ideal diode apart from the stated forward drop: no reverse recovery time, no junction capacitance.",
      "Sinusoidal supply, and a purely resistive load.",
      "No smoothing capacitor. With one fitted, both the average and the peak inverse voltage change.",
      "The transformer is ideal: no winding resistance, no leakage inductance, no core loss.",
    ],
    applications: [
      "Small, uncritical DC supplies where a large ripple is tolerable.",
      "AM envelope detection, where the diode recovers the modulation.",
      "Demonstrating rectification before introducing the bridge.",
    ],
    mistakes: [
      "Reversing the diode and getting a negative output — the meter reading is right, the interpretation is not.",
      "Quoting the peak voltage as the DC output. A DC meter reads the average, V_p/π.",
      "Expecting the ripple frequency to be 2f. That is the bridge; here it is f.",
      "Forgetting the diode's forward drop, which matters at low voltages — at 6 V peak it is a 12 % error.",
      "Assuming the PIV is still V_p once a reservoir capacitor is fitted.",
    ],
    quiz: [
      {
        question: "A 12 V RMS secondary feeds a half-wave rectifier. What is the average DC output?",
        options: ["5.4 V", "12 V", "17 V", "10.8 V"],
        correctIndex: 0,
        explanation:
          "V_p = √2 × 12 = 17.0 V, so V_dc = 17.0 ÷ π = 5.4 V — ignoring the diode drop, which would take it to about 5.2 V.",
      },
      {
        question: "What is the ripple frequency for a 50 Hz supply?",
        options: ["50 Hz", "100 Hz", "25 Hz", "0 Hz"],
        correctIndex: 0,
        explanation:
          "Half-wave rectification passes one pulse per cycle, so the ripple is at the supply frequency. A bridge gives 100 Hz.",
      },
      {
        question: "What peak inverse voltage must the diode withstand?",
        options: [
          "The full peak secondary voltage",
          "Half the peak secondary voltage",
          "The average DC output",
          "Zero",
        ],
        correctIndex: 0,
        explanation:
          "On the blocked half cycle the diode sees the whole secondary peak across it. That is why the diode's PIV rating must exceed V_p.",
      },
    ],
    visuals: {
      modes: ["voltage", "behaviour", "waveform", "principle"],
      inputOutput: {
        inputLabel: "Transformer secondary",
        outputLabel: "Load voltage",
        inputParts: ["source", "diode"],
        outputParts: ["load"],
        note: "The diode passes the positive half-cycle to the load and blocks the negative half-cycle, producing a one-sided pulsating output.",
      },
      currentNote:
        "The diode and load carry conventional current only on the positive half-cycle. The arrows appear on that conducting path; current is zero in this ideal model on the negative half-cycle.",
      behaviour: [
        {
          partId: "source",
          state: "Swinging both ways",
          detail:
            "The secondary voltage reverses every half cycle, which is exactly what a rectifier has to deal with.",
        },
        {
          partId: "diode",
          state: "Conducts half the time",
          detail:
            "Forward-biased and conducting on the positive half cycle; reverse-biased and blocking on the negative one. The load therefore sees one pulse per cycle.",
        },
        {
          partId: "load",
          state: "Receiving pulses",
          detail:
            "Sees the positive half cycles minus one diode drop, and 0 V for the rest of the period. With no smoothing capacitor the output is pulsed, not steady DC.",
        },
      ],
      waveform: {
        kind: "half-wave",
        inputLabel: "Secondary voltage v_s",
        outputLabel: "Load voltage v_L",
        note:
          "Two cycles are drawn so the missing half is obvious. The output pulses at the input frequency, and the area under it — not its peak — is what the average DC value measures.",
      },
    },
    explore: {
      solver: "half-wave",
      title: "Explore the rectifier output",
      description:
        "Set the secondary voltage, the supply frequency and the diode drop, and read the average DC output and the ripple frequency.",
      fields: [
        { key: "vrms", label: "Secondary RMS voltage", symbol: "V_rms", unit: "V", min: 1, max: 60, step: 0.5, defaultValue: 12 },
        { key: "frequency", label: "Supply frequency", symbol: "f", unit: "Hz", min: 10, max: 1000, step: 10, defaultValue: 50 },
        { key: "vf", label: "Diode forward drop", symbol: "V_F", unit: "V", min: 0.2, max: 1.2, step: 0.05, defaultValue: 0.7 },
      ],
      note: "Ideal diode apart from the forward drop, resistive load, no smoothing capacitor. Compare the result with √2·V_rms/π.",
    },
    contentNotes: [
      "The capacitor-filter case is described but not computed: it needs a ripple formula that depends on load current and capacitor value, which would be a different model.",
    ],
  },

  {
    slug: "bridge-rectifier",
    title: "Full-Wave Bridge Rectifier",
    category: "electronic",
    summary:
      "Four diodes steer both half cycles through the load in the same direction, doubling the average output and the ripple frequency.",
    application:
      "The input stage of almost every mains-powered DC supply.",
    keywords: ["bridge", "full wave", "rectifier", "ripple", "four diode", "dc average"],
    objectives: [
      "Identify which pair of diodes conducts on each half cycle.",
      "Show why the load current direction is the same on both half cycles.",
      "Compare the average output and ripple frequency with the half-wave case.",
    ],
    diagram: {
      caption:
        "Four diodes in a bridge with the AC input across one diagonal and the load across the other. On each half cycle one diagonal pair conducts.",
      note: "The output is taken across the opposite diagonal of the bridge, which is what makes both half cycles deliver current in the same direction.",
      showsCurrent: true,
    },
    topology: {
      nodes: [
        { id: "ac-a", label: "AC input A", kind: "source-positive" },
        { id: "ac-b", label: "AC input B", kind: "source-negative" },
        { id: "bridge-plus", label: "Bridge output +", kind: "terminal" },
        { id: "bridge-minus", label: "Bridge output −", kind: "terminal" },
        { id: "load-plus", label: "Load positive", kind: "terminal" },
        { id: "load-minus", label: "Load negative", kind: "terminal" },
      ],
      edges: [
        { id: "d1-edge", componentId: "d1", from: "ac-a", to: "bridge-plus", direction: "forward" },
        { id: "d2-edge", componentId: "d2", from: "bridge-minus", to: "ac-a", direction: "forward" },
        { id: "d3-edge", componentId: "d3", from: "bridge-minus", to: "ac-b", direction: "forward" },
        { id: "d4-edge", componentId: "d4", from: "ac-b", to: "bridge-plus", direction: "forward" },
        { id: "load-edge", componentId: "load", from: "load-plus", to: "load-minus", direction: "forward" },
        { id: "plus-wire", from: "bridge-plus", to: "load-plus", direction: "forward" },
        { id: "minus-wire", from: "load-minus", to: "bridge-minus", direction: "forward" },
      ],
      terminals: [
        { id: "ac-a-terminal", nodeId: "ac-a", label: "AC A" },
        { id: "ac-b-terminal", nodeId: "ac-b", label: "AC B" },
        { id: "dc-plus", nodeId: "load-plus", label: "DC output +" },
        { id: "dc-minus", nodeId: "load-minus", label: "DC output −" },
      ],
      currentPaths: [
        { id: "pair-a", label: "AC A → D₁ → load → D₃ → AC B", edgeIds: ["d1-edge", "plus-wire", "load-edge", "minus-wire", "d3-edge"] },
        { id: "pair-b", label: "AC B → D₄ → load → D₂ → AC A", edgeIds: ["d4-edge", "plus-wire", "load-edge", "minus-wire", "d2-edge"] },
      ],
      voltageReferences: [
        { id: "vac", label: "V_AC diagonal", positiveNode: "ac-a", negativeNode: "ac-b" },
        { id: "vout", label: "V_load", positiveNode: "load-plus", negativeNode: "load-minus" },
      ],
      validationNote: "Bridge topology has two alternating conducting pairs; the load-current direction is held across the same load polarity.",
    },
    components: [
      {
        id: "source",
        symbol: "V_S",
        name: "AC input",
        role: "The waveform to be rectified, connected across one diagonal.",
        characteristic: "Rated by RMS voltage; the peak is √2 times that.",
        here: "Both half cycles are used, unlike the half-wave rectifier.",
      },
      {
        id: "d1",
        symbol: "D₁",
        name: "Bridge diode 1",
        role: "One of the two diodes conducting on the positive half cycle.",
        characteristic: "Must carry the load current and withstand the peak output in reverse.",
        here: "Steers the positive half cycle into the load.",
      },
      {
        id: "d2",
        symbol: "D₂",
        name: "Bridge diode 2",
        role: "The second diode of the conducting pair on the positive half cycle.",
        characteristic: "Same rating as D₁.",
        here: "Completes the path back to the source on the positive half cycle.",
      },
      {
        id: "d3",
        symbol: "D₃",
        name: "Bridge diode 3",
        role: "Conducts on the negative half cycle, replacing D₁'s role.",
        characteristic: "Same rating as D₁.",
        here: "Keeps the load current in the same direction when the input reverses.",
      },
      {
        id: "d4",
        symbol: "D₄",
        name: "Bridge diode 4",
        role: "The fourth diode, completing the pair on the negative half cycle.",
        characteristic: "Same rating as D₁.",
        here: "Returns the negative-half-cycle current to the source.",
      },
      {
        id: "load",
        symbol: "R_L",
        name: "Load",
        role: "Receives current in the same direction on both half cycles.",
        characteristic: "Its voltage is the rectified output.",
        here: "Sees two pulses per input cycle, which is what doubles the ripple frequency.",
      },
    ],
    working: [
      {
        title: "Positive half cycle",
        detail:
          "The input makes one diagonal pair (D₁ and D₂) forward biased. Current flows through the load from that pair only.",
      },
      {
        title: "Negative half cycle",
        detail:
          "The input reverses, so the other pair (D₃ and D₄) becomes forward biased and steers the current through the load in the same direction as before.",
      },
      {
        title: "Two diodes in series with the load",
        detail:
          "Each path passes through two diodes, so the output peak is V_p minus two forward drops — twice the drop of a half-wave rectifier.",
      },
      {
        title: "Double the average, double the ripple frequency",
        detail:
          "Two pulses per cycle means V_dc = 2V_p/π and ripple at 2f, which is far easier to smooth.",
      },
      {
        title: "No centre tap needed",
        detail:
          "The bridge gets full-wave rectification from a single secondary winding, which is why it displaced the centre-tapped design in most equipment.",
      },
    ],
    formulas: [
      {
        expression: "V_p = √2 × V_rms",
        caption: "Peak AC input voltage.",
        variables: [{ symbol: "V_p", meaning: "Peak input voltage", unit: "V" }],
      },
      {
        expression: "V_dc = 2 V_p / π",
        caption: "Average of a full-rectified sine — 63.7 % of the peak.",
        variables: [{ symbol: "V_dc", meaning: "Average DC output", unit: "V" }],
        assumptions: "Ideal diodes. With real drops, use 2(V_p − 2V_F)/π.",
      },
      {
        expression: "f_ripple = 2 f_supply",
        caption: "Two output pulses per input cycle.",
        variables: [{ symbol: "f_ripple", meaning: "Ripple frequency", unit: "Hz" }],
      },
      {
        expression: "V_PIV ≈ V_p,out",
        caption:
          "Peak reverse voltage across an off diode: the conducting pair holds the output at V_p,out, so the off pair sees that across themselves.",
        variables: [{ symbol: "V_PIV", meaning: "Peak reverse voltage per diode", unit: "V" }],
        assumptions: "Ideal diodes, no smoothing capacitor.",
      },
    ],
    assumptions: [
      "Ideal diodes apart from a constant forward drop each.",
      "Sinusoidal input and a resistive load.",
      "No smoothing capacitor. With one fitted, the average approaches V_p,out and the diodes see a higher reverse voltage.",
      "The four diodes are matched; in practice a bridge is a single package chosen for that reason.",
    ],
    applications: [
      "The front end of bench power supplies and phone chargers.",
      "Automotive alternators, where six diodes form a three-phase bridge.",
      "Battery chargers and any supply that must deliver a low-ripple DC from AC.",
    ],
    mistakes: [
      "Assuming the output peak is V_p. Two diode drops are lost on every path.",
      "Expecting the ripple at f rather than 2f.",
      "Connecting the load across the same diagonal as the AC input — that bypasses the bridge entirely and puts AC on the load.",
      "Reversing one diode in a discrete bridge, which short-circuits the supply through two diodes on one half cycle.",
      "Using diodes rated for the RMS voltage instead of the peak reverse voltage.",
    ],
    quiz: [
      {
        question: "How many diodes conduct at any instant in a bridge rectifier?",
        options: ["Two", "One", "Four", "None"],
        correctIndex: 0,
        explanation:
          "One diagonal pair conducts on each half cycle: two diodes in series with the load. The other two are reverse biased.",
      },
      {
        question: "A 12 V RMS input feeds a bridge. What is the average DC output, ignoring diode drops?",
        options: ["10.8 V", "5.4 V", "17 V", "12 V"],
        correctIndex: 0,
        explanation:
          "V_p = 17.0 V and V_dc = 2 × 17.0 ÷ π = 10.8 V — exactly double the half-wave figure.",
      },
      {
        question: "What is the ripple frequency for a 50 Hz input?",
        options: ["100 Hz", "50 Hz", "25 Hz", "200 Hz"],
        correctIndex: 0,
        explanation:
          "Both half cycles are rectified, so there are two output pulses per input cycle: 2 × 50 = 100 Hz.",
      },
    ],
    visuals: {
      modes: ["voltage", "behaviour", "waveform", "principle"],
      inputOutput: {
        inputLabel: "AC bridge input",
        outputLabel: "Load voltage",
        inputParts: ["source"],
        outputParts: ["d1", "d2", "d3", "d4", "load"],
        note: "The conducting diode pair alternates each half-cycle. Both paths drive current through the load in the same direction, so the output is full-wave rectified.",
      },
      currentNote:
        "The conducting pair alternates: D₁/D₄ on one half-cycle and D₂/D₃ on the other. The animated paths alternate too, while the load-current direction stays the same.",
      behaviour: [
        {
          partId: "source",
          state: "Swinging both ways",
          detail:
            "Its two terminals alternate polarity, so which pair conducts depends on which half cycle it is.",
        },
        {
          partId: "d1",
          state: "Conducts on one half",
          detail:
            "Forward-biased together with D₄ during one half cycle, steering current through the load.",
        },
        {
          partId: "d2",
          state: "Conducts on the other half",
          detail:
            "Forward-biased together with D₃ on the opposite half cycle, steering current through the load in the same direction.",
        },
        {
          partId: "d3",
          state: "Alternates with D₂",
          detail:
            "The return path for the half cycle in which D₂ conducts.",
        },
        {
          partId: "d4",
          state: "Alternates with D₁",
          detail:
            "The return path for the half cycle in which D₁ conducts.",
        },
        {
          partId: "load",
          state: "Always the same polarity",
          detail:
            "Receives a pulse every half cycle, so its output pulses at twice the input frequency. Two diode drops are lost in the process.",
        },
      ],
      waveform: {
        kind: "full-wave",
        inputLabel: "Input voltage v_s",
        outputLabel: "Load voltage v_L",
        note:
          "Both halves reach the load, so the ripple is at twice the supply frequency and a smoothing capacitor has half as long to discharge. The cost is two diode drops instead of one.",
      },
    },
    explore: {
      solver: "bridge",
      title: "Explore the bridge output",
      description:
        "Set the AC input, the frequency and the diode drop, and read the average DC output, ripple frequency and peak reverse voltage.",
      fields: [
        { key: "vrms", label: "Input RMS voltage", symbol: "V_rms", unit: "V", min: 1, max: 60, step: 0.5, defaultValue: 12 },
        { key: "frequency", label: "Supply frequency", symbol: "f", unit: "Hz", min: 10, max: 1000, step: 10, defaultValue: 50 },
        { key: "vf", label: "Forward drop per diode", symbol: "V_F", unit: "V", min: 0.2, max: 1.2, step: 0.05, defaultValue: 0.7 },
      ],
      note: "Two diode drops per path, resistive load, no smoothing capacitor. Set the same values in the half-wave circuit to compare.",
    },
    contentNotes: [
      "Drawn as four discrete diodes rather than a bridge block, so the conducting paths can be explained; real equipment usually uses a single four-diode package.",
    ],
  },

  {
    slug: "bjt-common-emitter",
    title: "BJT Common Emitter Circuit",
    category: "electronic",
    summary:
      "A small base current controls a much larger collector current, so the stage amplifies — until it runs out of supply and saturates.",
    application:
      "Audio preamplifiers, switching transistors driving relays, and the input stage of countless analogue circuits.",
    keywords: ["bjt", "transistor", "common emitter", "beta", "active region", "saturation", "npn"],
    objectives: [
      "Identify the three terminals of an NPN transistor and its direction of current flow.",
      "Calculate the base current, collector current and collector-emitter voltage in the active region.",
      "Recognise when the transistor has left the active region and saturated.",
    ],
    diagram: {
      caption:
        "NPN transistor in common emitter: R_B from V_CC to the base, R_C from V_CC to the collector, emitter grounded.",
      note: "The arrow on the emitter points out of the device, which is what identifies it as NPN.",
      // The base and collector branches are shown independently, not as one loop.
      showsCurrent: true,
    },
    components: [
      {
        id: "vcc",
        symbol: "V_CC",
        name: "Collector supply",
        role: "Provides the energy the transistor controls.",
        characteristic: "Must exceed V_BE for the base junction to conduct at all.",
        here: "Sets both the base current through R_B and the maximum collector voltage.",
      },
      {
        id: "rb",
        symbol: "R_B",
        name: "Base resistor",
        role: "Limits the base current into the base-emitter junction.",
        characteristic: "Too small and the base current destroys the junction or saturates the device.",
        here: "Sets I_B = (V_CC − 0.7)/R_B, and therefore the collector current.",
      },
      {
        id: "rc",
        symbol: "R_C",
        name: "Collector resistor",
        role: "Converts the collector current into a voltage.",
        characteristic: "Sets the load line; its value decides where the operating point sits.",
        here: "V_CE = V_CC − I_C R_C, so the output voltage is taken across the transistor.",
      },
      {
        id: "transistor",
        symbol: "Q₁",
        name: "NPN bipolar transistor",
        role: "Uses a small base current to control a much larger collector current.",
        characteristic:
          "In the active region I_C = β I_B, with β typically 50–300 and strongly device-dependent.",
        here: "The amplifying element; its operating region decides whether the linear model applies.",
      },
    ],
    working: [
      {
        title: "The base-emitter junction turns on",
        detail:
          "V_CC through R_B forward biases the base-emitter junction, which behaves like a diode: it holds about 0.7 V and passes I_B = (V_CC − 0.7)/R_B.",
      },
      {
        title: "The collector current is amplified",
        detail:
          "In the active region the collector current is β times the base current, so a small base current controls a much larger collector current.",
      },
      {
        title: "The output voltage develops",
        detail:
          "That collector current flows through R_C, dropping I_C R_C. The remaining voltage is V_CE = V_CC − I_C R_C, which is the stage's output.",
      },
      {
        title: "Saturation limits the swing",
        detail:
          "If I_C R_C would exceed V_CC, V_CE cannot go below about 0.2 V. The transistor is saturated: the collector current is then set by R_C, not by β.",
      },
      {
        title: "Cut-off is the other limit",
        detail:
          "With the base current at zero the transistor is off, I_C ≈ 0 and V_CE sits at V_CC. Between cut-off and saturation the device amplifies.",
      },
    ],
    formulas: [
      {
        expression: "I_B = (V_CC − V_BE) / R_B",
        caption: "Base current, with the base-emitter junction acting as a 0.7 V diode.",
        variables: [
          { symbol: "I_B", meaning: "Base current", unit: "A" },
          { symbol: "V_BE", meaning: "Base-emitter drop, about 0.7 V for silicon", unit: "V" },
          { symbol: "R_B", meaning: "Base resistance", unit: "Ω" },
        ],
        assumptions: "The transistor is on and in the active region.",
      },
      {
        expression: "I_C = β I_B",
        caption: "Active-region current gain.",
        variables: [
          { symbol: "I_C", meaning: "Collector current", unit: "A" },
          { symbol: "β", meaning: "DC current gain (h_FE)", unit: "—" },
        ],
        assumptions: "Active region only. In saturation this relation does not hold.",
      },
      {
        expression: "V_CE = V_CC − I_C R_C",
        caption: "Collector-emitter voltage, taken round the collector loop.",
        variables: [{ symbol: "V_CE", meaning: "Collector-emitter voltage", unit: "V" }],
      },
      {
        expression: "Saturation when I_C R_C ≥ V_CC − V_CE(sat)",
        caption: "The condition for leaving the active region.",
        variables: [{ symbol: "V_CE(sat)", meaning: "Saturation voltage, about 0.2 V", unit: "V" }],
      },
    ],
    assumptions: [
      "Silicon device with V_BE ≈ 0.7 V and V_CE(sat) ≈ 0.2 V.",
      "β is a constant. In reality it varies between devices of the same type, with temperature, and with collector current.",
      "The Early effect is ignored, so I_C does not rise with V_CE in the active region.",
      "Fixed bias as drawn: no emitter resistor and no feedback, so the operating point is very sensitive to β.",
    ],
    applications: [
      "Audio preamplifier stages, where the stage must stay in the active region.",
      "Switching a relay or LED from a logic output, where it is deliberately driven into saturation.",
      "Sensor front ends and the input stage of discrete amplifiers.",
    ],
    mistakes: [
      "Applying I_C = β I_B after the transistor has saturated; the collector current is then set by R_C.",
      "Assuming β is a fixed, known number. Two devices of the same type can differ by a factor of three.",
      "Confusing the three terminals. On an NPN the arrow is on the emitter, pointing out.",
      "Measuring V_CE with the meter's ground clip on the collector instead of the emitter, which inverts the reading.",
      "Forgetting that the base-emitter junction is a diode: with no base resistor the base current is limited only by the supply.",
    ],
    quiz: [
      {
        question:
          "V_CC = 12 V, R_B = 470 kΩ, R_C = 2.2 kΩ, β = 100. What is the collector current, assuming the active region?",
        options: ["2.40 mA", "0.024 mA", "24 mA", "240 mA"],
        correctIndex: 0,
        explanation:
          "I_B = (12 − 0.7) ÷ 470 000 = 24.0 µA, so I_C = 100 × 24.0 µA = 2.40 mA. Then V_CE = 12 − 2.40 mA × 2.2 kΩ = 6.7 V, which confirms the active region.",
      },
      {
        question: "What does the arrow on the emitter of an NPN transistor indicate?",
        options: [
          "Conventional current flowing out of the emitter",
          "Electron flow into the base",
          "The direction of the base current",
          "Nothing — it is decorative",
        ],
        correctIndex: 0,
        explanation:
          "The emitter arrow shows the direction of conventional current. On an NPN it points away from the base; on a PNP it points towards it.",
      },
      {
        question: "The collector current would give V_CE below 0.2 V. What is the state of the transistor?",
        options: [
          "Saturated — I_C is set by R_C, not by β",
          "In the active region",
          "Cut off",
          "Damaged",
        ],
        correctIndex: 0,
        explanation:
          "The collector cannot go below the saturation voltage, so the active-region formula stops applying. The current is then limited by R_C and the supply.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "behaviour", "principle"],
      inputOutput: {
        inputLabel: "Base-bias path through R_B",
        outputLabel: "Collector-emitter voltage V_CE",
        inputParts: ["rb"],
        outputParts: ["rc", "transistor"],
        note: "Base current controls collector current. The collector resistor converts that change into a voltage change at the transistor output.",
      },
      currentNote:
        "Two currents, not one: the small base current through R_B and the much larger collector current through R_C. They meet in the emitter, so the emitter current is their sum — this is not a single loop.",
      behaviour: [
        {
          partId: "vcc",
          state: "Supplying the collector",
          detail:
            "Provides the energy for the collector current. The base current only controls how much of it flows.",
        },
        {
          partId: "rb",
          state: "Setting the base current",
          detail:
            "Fixes I_B ≈ (V_CC − 0.7)/R_B, and I_C = β I_B follows from it.",
        },
        {
          partId: "rc",
          state: "Converting current to voltage",
          detail:
            "Turns the collector current into a voltage drop, so V_CE = V_CC − I_C R_C. This is where the amplification appears.",
        },
        {
          partId: "transistor",
          state: "Active region",
          detail:
            "Base-emitter forward-biased, collector-base reverse-biased: the state in which the device amplifies. The readout says so when the operating point leaves it.",
        },
      ],
    },
    explore: {
      solver: "bjt-ce",
      title: "Explore the operating point",
      description:
        "Change the supply, the two resistors and β, and see the base current, collector current and V_CE — including the point where it saturates.",
      fields: [
        { key: "vcc", label: "Collector supply", symbol: "V_CC", unit: "V", min: 1, max: 30, step: 0.5, defaultValue: 12 },
        { key: "rb", label: "Base resistance", symbol: "R_B", unit: "kΩ", min: 1, max: 1000, step: 1, defaultValue: 470 },
        { key: "rc", label: "Collector resistance", symbol: "R_C", unit: "kΩ", min: 0.1, max: 20, step: 0.1, defaultValue: 2.2 },
        { key: "beta", label: "Current gain", symbol: "β", unit: "—", min: 10, max: 500, step: 5, defaultValue: 100 },
      ],
      note: "Fixed bias, V_BE = 0.7 V, V_CE(sat) = 0.2 V, constant β. Lower R_B until the note reports saturation.",
    },
    contentNotes: [
      "The circuit is the fixed-bias stage, matching the model. The characteristic-curve experiment (varying V_BB and V_CC and plotting I_C against V_CE) is a different arrangement and is covered in the Experiment Guide.",
      "β is treated as a constant, which is the standard textbook simplification. A real design must tolerate a 3:1 spread.",
    ],
  },

  {
    slug: "inverting-amplifier",
    title: "Op-Amp Inverting Amplifier",
    category: "electronic",
    summary:
      "Two resistors set a gain of −R_f/R_in. With negative feedback operating within the supply rails, the inverting input is approximately at virtual ground.",
    application:
      "Signal conditioning, summing and scaling, and the standard way to invert and amplify a sensor signal.",
    keywords: ["op amp", "opamp", "inverting", "virtual ground", "gain", "feedback", "741"],
    objectives: [
      "Explain what the virtual ground at the inverting input means.",
      "Calculate the closed-loop gain from the two resistors.",
      "Recognise when the output clips at the supply rails.",
    ],
    diagram: {
      caption:
        "V_in passes through R₁ to the inverting (−) input; R_f returns from V_out to that same summing node. The non-inverting (+) input is grounded, and U₁ is powered by +Vcc and −Vee.",
      note: "The output is taken from U₁'s output terminal. With negative feedback operating and the output unsaturated, the inverting node is approximately a virtual ground; it is not physically shorted to ground.",
      showsCurrent: false,
    },
    topology: {
      nodes: [
        { id: "input", label: "Input V_in", kind: "source-positive" },
        { id: "inverting", label: "Inverting input", kind: "junction" },
        { id: "output", label: "Amplifier output", kind: "terminal" },
        { id: "ground", label: "Ground / common", kind: "ground" },
      ],
      edges: [
        { id: "source-edge", componentId: "source", from: "input", to: "ground", direction: "forward" },
        { id: "rin-edge", componentId: "rin", from: "input", to: "inverting", direction: "forward" },
        { id: "rf-edge", componentId: "rf", from: "inverting", to: "output", direction: "forward" },
      ],
      terminals: [
        { id: "input-terminal", nodeId: "input", label: "Signal input" },
        { id: "output-terminal", nodeId: "output", label: "Amplified output" },
        { id: "common", nodeId: "ground", label: "Common ground" },
      ],
      currentPaths: [
        { id: "rin-rf", label: "Input R_in → summing node → feedback R_f", edgeIds: ["rin-edge", "rf-edge"] },
      ],
      voltageReferences: [
        { id: "vin", label: "V_in", positiveNode: "input", negativeNode: "ground" },
        { id: "vout", label: "V_out", positiveNode: "output", negativeNode: "ground" },
        { id: "virtual-ground", label: "V−", positiveNode: "inverting", negativeNode: "ground" },
      ],
      validationNote:
        "With negative feedback operating and the output not saturated, the ideal op-amp holds the inverting input approximately at virtual ground and draws no input current.",
    },
    components: [
      {
        id: "source",
        symbol: "V_in",
        name: "Input signal",
        role: "The voltage to be amplified.",
        characteristic: "Any waveform within the amplifier's input range.",
        here: "Its current through R_in is what the feedback loop must match.",
      },
      {
        id: "rin",
        symbol: "R_in",
        name: "Input resistor",
        role: "Converts the input voltage into a current into the summing node.",
        characteristic: "Sets the input impedance of the stage, which is approximately R_in.",
        here: "Together with R_f it fixes the gain: A_v = −R_f/R_in.",
      },
      {
        id: "rf",
        symbol: "R_f",
        name: "Feedback resistor",
        role: "Returns a fraction of the output to the inverting input.",
        characteristic:
          "Larger R_f increases the signal gain and, with R_in fixed, increases noise gain and reduces the approximate closed-loop bandwidth.",
        here: "Carries the same current as R_in because no current enters the op-amp input.",
      },
      {
        id: "opamp",
        symbol: "U₁",
        name: "Operational amplifier",
        role: "Drives its output so that the two inputs are at the same voltage.",
        characteristic:
          "Ideal here: infinite open-loop gain and infinite input impedance, powered from a dual supply.",
        here: "When negative feedback is operating and the output is not saturated, its feedback action holds the inverting input approximately at virtual ground.",
      },
    ],
    working: [
      {
        title: "Negative feedback balances the inputs",
        detail:
          "While negative feedback is operating and the output is not saturated, the op-amp adjusts its output until the inverting input approximately matches the non-inverting input, which is at 0 V because it is grounded.",
      },
      {
        title: "The inverting input is a virtual ground",
        detail:
          "When negative feedback is operating and the output is not saturated, it sits at approximately 0 V but is not connected to ground. No current flows into the op-amp input, so the current in R_in flows through R_f.",
      },
      {
        title: "The gain follows from Ohm's law",
        detail:
          "I = V_in/R_in flows through R_f, giving V_out = −I R_f = −(R_f/R_in)V_in. The minus sign appears because the output must move opposite to the input to hold the summing node at zero.",
      },
      {
        title: "The output can only go as far as the rails",
        detail:
          "If the ideal output would exceed the supply, the op-amp saturates and the actual output clips at a rail. The resistor ratio still defines the ideal closed-loop gain, but that gain no longer describes the clipped output.",
      },
      {
        title: "Bandwidth trades against gain",
        detail:
          "For a voltage-feedback op-amp, the approximate closed-loop bandwidth is GBW divided by the noise gain, not the signal gain. For this topology, noise gain = 1 + R_f/R_in, so increasing R_f/R_in reduces bandwidth when the op-amp's GBW is fixed.",
      },
    ],
    formulas: [
      {
        expression: "A_v = − R_f / R_in",
        caption: "Closed-loop gain of the inverting configuration.",
        variables: [
          { symbol: "A_v", meaning: "Voltage gain", unit: "V/V" },
          { symbol: "R_f", meaning: "Feedback resistance", unit: "Ω" },
          { symbol: "R_in", meaning: "Input resistance", unit: "Ω" },
        ],
        assumptions: "Ideal op-amp: infinite open-loop gain and infinite input impedance.",
      },
      {
        expression: "V_out = −(R_f / R_in) V_in",
        caption: "The output is inverted as well as amplified.",
        variables: [{ symbol: "V_out", meaning: "Output voltage", unit: "V" }],
      },
      {
        expression: "I_in = V_in / R_in = − V_out / R_f",
        caption:
          "In the linear, unsaturated condition, the same current flows through both resistors — the basis of the virtual-ground approximation.",
        variables: [{ symbol: "I_in", meaning: "Current through R_in", unit: "A" }],
        assumptions: "Negative feedback is operating and the ideal output is within the supply rails.",
      },
      {
        expression: "A_noise = 1 + R_f / R_in;  f_CL ≈ GBW / A_noise",
        caption:
          "Approximate closed-loop bandwidth for a voltage-feedback op-amp. GBW must come from the selected op-amp datasheet; it is not assumed by this model.",
        variables: [
          { symbol: "A_noise", meaning: "Noise gain", unit: "V/V" },
          { symbol: "GBW", meaning: "Gain-bandwidth product", unit: "Hz" },
          { symbol: "f_CL", meaning: "Closed-loop bandwidth", unit: "Hz" },
        ],
        assumptions:
          "This is a first-order approximation for a voltage-feedback op-amp in its linear, unsaturated region.",
      },
    ],
    assumptions: [
      "Ideal op-amp: infinite open-loop gain, infinite input impedance, zero output impedance.",
      "Dual supply, so the output can swing both positive and negative about ground.",
      "The output stays within the supply rails; outside them the model clips and says so.",
      "Input offset voltage, bias current, slew rate and noise are ignored.",
    ],
    applications: [
      "Inverting and scaling a sensor output.",
      "Summing several signals at a virtual ground (the inverting summer).",
      "Active filters, where the same topology becomes a low-pass or high-pass stage.",
    ],
    mistakes: [
      "Swapping the two inputs. Positive feedback makes the output slam to a rail instead of settling.",
      "Forgetting the minus sign and reporting the gain as positive.",
      "Using a single supply and expecting a negative output swing — the output cannot go below ground.",
      "Reading the virtual ground as a real ground and connecting something to it.",
      "Choosing very small resistor values for low noise and then loading the source excessively.",
    ],
    quiz: [
      {
        question: "R_in = 10 kΩ and R_f = 100 kΩ. What is the gain?",
        options: ["−10", "+10", "−0.1", "−11"],
        correctIndex: 0,
        explanation:
          "A_v = −R_f/R_in = −100 000 ÷ 10 000 = −10. The signal is amplified ten times and inverted.",
      },
      {
        question: "Why is the inverting input called a virtual ground?",
        options: [
          "It sits at almost 0 V but is not connected to ground",
          "It is connected to ground through a resistor",
          "It is always exactly 0 V regardless of the op-amp",
          "Because it is the ground pin of the op-amp",
        ],
        correctIndex: 0,
        explanation:
          "Feedback forces it to match the grounded non-inverting input, so its voltage is near zero — but it is a high-impedance node, not a connection to ground.",
      },
      {
        question: "The ideal output would be −15 V but the supplies are ±12 V. What happens?",
        options: [
          "The output clips at about −12 V",
          "The output reaches −15 V anyway",
          "The op-amp stops working",
          "The gain changes to compensate",
        ],
        correctIndex: 0,
        explanation:
          "The output cannot exceed the supply rails, so it saturates and clips. The gain is unchanged; the signal is simply too large for the supply.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "behaviour", "waveform", "principle"],
      inputOutput: {
        inputLabel: "Input voltage V_in",
        outputLabel: "Inverted output V_out",
        inputParts: ["source", "rin"],
        outputParts: ["opamp", "rf"],
        note: "The input resistor converts input voltage to current. Negative feedback through R_f makes the output proportional to the input with inverted polarity.",
      },
      currentNote:
        "The current in R_in and the current in R_f are the same current — no current enters the op-amp input. That single current is what makes the gain depend only on the resistor ratio.",
      behaviour: [
        {
          partId: "source",
          state: "Driving R_in",
          detail:
            "Sees an input impedance of about R_in, so it must be able to supply V_in/R_in.",
        },
        {
          partId: "rin",
          state: "Setting the input current",
          detail:
            "Converts the input voltage into a current into the summing node, and sets the input impedance.",
        },
        {
          partId: "rf",
          state: "Carrying the same current",
          detail:
            "Returns that current from the output, which is what forces V_out = −(R_f/R_in) V_in.",
        },
        {
          partId: "opamp",
          state: "Holding a virtual ground",
          detail:
            "When negative feedback is operating and the output is not saturated, drives its output until the inverting input is approximately the same voltage as the grounded non-inverting input.",
        },
      ],
      waveform: {
        kind: "amplifier",
        inputLabel: "Input",
        outputLabel: "Output",
        note:
          "The output is inverted as well as amplified, so the two traces move in opposite directions. Once the ideal output passes the rail the peaks flatten — that flat top is clipping, not a change of gain.",
      },
    },
    explore: {
      solver: "inverting",
      title: "Explore the gain",
      description:
        "Change the input, the two resistors and the supply rail, and read the gain and the output — including when it clips.",
      fields: [
        { key: "vin", label: "Input voltage", symbol: "V_in", unit: "V", min: -2, max: 2, step: 0.05, defaultValue: 0.5 },
        { key: "rin", label: "Input resistance", symbol: "R_in", unit: "kΩ", min: 1, max: 100, step: 1, defaultValue: 10 },
        { key: "rf", label: "Feedback resistance", symbol: "R_f", unit: "kΩ", min: 1, max: 500, step: 1, defaultValue: 100 },
        { key: "rail", label: "Supply rail", symbol: "±V_sat", unit: "V", min: 3, max: 18, step: 0.5, defaultValue: 12 },
      ],
      note: "Ideal op-amp with clipping at the rails. Negative inputs are allowed, which is why the input range starts below zero.",
    },
    contentNotes: [
      "Rails are modelled as a hard clip at ±V_sat, which is the standard idealisation. A real op-amp saturates a little below the rails, and the exact figure depends on the part and the load.",
    ],
  },

  {
    slug: "non-inverting-amplifier",
    title: "Op-Amp Non-Inverting Amplifier",
    category: "electronic",
    summary:
      "The input goes to the non-inverting terminal, so the gain is 1 + R_f/R_1 and the output stays in phase.",
    application:
      "Buffering and amplifying a high-impedance source, where the input must not be loaded.",
    keywords: ["op amp", "opamp", "non inverting", "buffer", "gain", "high impedance"],
    objectives: [
      "Calculate the closed-loop gain from the feedback divider.",
      "Explain why this configuration presents a very high input impedance.",
      "Explain why the gain can never fall below 1.",
    ],
    diagram: {
      caption:
        "V_in drives the non-inverting (+) input. R_f connects V_out to the inverting (−) input, and R₁ connects that feedback node to ground; U₁ is powered by +Vcc and −Vee.",
      note: "The output is taken from U₁'s output terminal. Negative feedback makes the inverting input follow V_in while the R_f–R₁ divider sets the gain.",
      showsCurrent: false,
    },
    topology: {
      nodes: [
        { id: "input", label: "Non-inverting input", kind: "source-positive" },
        { id: "inverting", label: "Inverting input", kind: "junction" },
        { id: "output", label: "Amplifier output", kind: "terminal" },
        { id: "ground", label: "Ground / common", kind: "ground" },
      ],
      edges: [
        { id: "source-edge", componentId: "source", from: "input", to: "ground", direction: "forward" },
        { id: "r1-edge", componentId: "r1", from: "inverting", to: "ground", direction: "forward" },
        { id: "rf-edge", componentId: "rf", from: "output", to: "inverting", direction: "forward" },
      ],
      terminals: [
        { id: "input-terminal", nodeId: "input", label: "Signal input" },
        { id: "output-terminal", nodeId: "output", label: "Amplified output" },
        { id: "common", nodeId: "ground", label: "Common ground" },
      ],
      currentPaths: [
        { id: "feedback-divider", label: "Output → R_f → junction → R₁ → ground", edgeIds: ["rf-edge", "r1-edge"] },
      ],
      voltageReferences: [
        { id: "vin", label: "V_in", positiveNode: "input", negativeNode: "ground" },
        { id: "vout", label: "V_out", positiveNode: "output", negativeNode: "ground" },
        { id: "feedback", label: "V−", positiveNode: "inverting", negativeNode: "ground" },
      ],
      validationNote: "The feedback divider is from output to the inverting input and ground; ideal feedback makes V− equal V_in.",
    },
    components: [
      {
        id: "source",
        symbol: "V_in",
        name: "Input signal",
        role: "Driven into the non-inverting input.",
        characteristic: "Sees the op-amp's very high input impedance, so the source is barely loaded.",
        here: "The output follows it in phase, scaled by the gain.",
      },
      {
        id: "rf",
        symbol: "R_f",
        name: "Feedback resistor",
        role: "Samples part of the output back to the inverting input.",
        characteristic: "Larger R_f means more gain.",
        here: "With R₁ it forms the divider that sets the gain.",
      },
      {
        id: "r1",
        symbol: "R₁",
        name: "Ground-leg resistor",
        role: "Completes the feedback divider to ground.",
        characteristic: "Smaller R₁ means more gain.",
        here: "The fraction fed back is R₁/(R₁+R_f), so the gain is its reciprocal.",
      },
      {
        id: "opamp",
        symbol: "U₁",
        name: "Operational amplifier",
        role: "Holds the inverting input equal to the non-inverting input.",
        characteristic: "Ideal here: infinite open-loop gain and input impedance.",
        here: "Because the input is not attenuated, the stage buffers as well as amplifies.",
      },
    ],
    working: [
      {
        title: "The input sets the reference",
        detail:
          "The non-inverting input is driven directly by V_in, and the op-amp forces the inverting input to the same voltage.",
      },
      {
        title: "The feedback divider scales the output",
        detail:
          "The inverting input is a tap on the R_f–R₁ divider, so it sits at V_out × R₁/(R₁+R_f).",
      },
      {
        title: "Solving gives the gain",
        detail:
          "Equating the two inputs: V_in = V_out R₁/(R₁+R_f), so V_out/V_in = 1 + R_f/R₁.",
      },
      {
        title: "Gain of one is a buffer",
        detail:
          "With R_f = 0 and R₁ removed the stage becomes a unity-gain follower: the same voltage, but with a low output impedance and almost no input loading.",
      },
      {
        title: "Same clipping limit",
        detail:
          "The output can still only swing between the supply rails, so a large input or a large gain clips.",
      },
    ],
    formulas: [
      {
        expression: "A_v = 1 + R_f / R₁",
        caption: "Closed-loop gain of the non-inverting configuration.",
        variables: [
          { symbol: "A_v", meaning: "Voltage gain", unit: "V/V" },
          { symbol: "R_f", meaning: "Feedback resistance", unit: "Ω" },
          { symbol: "R₁", meaning: "Ground-leg resistance", unit: "Ω" },
        ],
        assumptions: "Ideal op-amp. The gain is always at least 1.",
      },
      {
        expression: "V_out = (1 + R_f/R₁) V_in",
        caption: "The output is in phase with the input.",
        variables: [{ symbol: "V_out", meaning: "Output voltage", unit: "V" }],
      },
      {
        expression: "V⁻ = V_out × R₁ / (R₁ + R_f)",
        caption: "The feedback fraction, which the op-amp forces to equal V_in.",
        variables: [{ symbol: "V⁻", meaning: "Voltage at the inverting input", unit: "V" }],
      },
    ],
    assumptions: [
      "Ideal op-amp: infinite open-loop gain, infinite input impedance, zero output impedance.",
      "Dual supply, so the output can swing both ways about ground.",
      "The output stays within the rails; outside them the model clips.",
      "Common-mode input range, offset and slew rate are ignored.",
    ],
    applications: [
      "Buffering a high-impedance sensor before an ADC.",
      "Gain stages where the signal must not be inverted.",
      "The non-inverting input of instrumentation amplifier topologies.",
    ],
    mistakes: [
      "Using A_v = −R_f/R₁ (the inverting formula) and getting the sign wrong.",
      "Expecting attenuation. This configuration cannot give a gain below 1; attenuate before it or use the inverting topology.",
      "Leaving R₁ out entirely with R_f fitted, which gives a very high gain and usually clips.",
      "Assuming the input impedance is R₁. It is the op-amp's input impedance — very high — not the divider.",
      "Forgetting that the feedback divider draws current from the output, which limits how large the resistors can be.",
    ],
    quiz: [
      {
        question: "R_f = 100 kΩ and R₁ = 10 kΩ. What is the gain?",
        options: ["+11", "−10", "+10", "+1.1"],
        correctIndex: 0,
        explanation:
          "A_v = 1 + R_f/R₁ = 1 + 10 = 11. The output is in phase with the input.",
      },
      {
        question: "What is the lowest gain this configuration can provide?",
        options: ["1", "0", "−1", "Any value"],
        correctIndex: 0,
        explanation:
          "With R_f = 0 the gain is exactly 1 — a unity-gain buffer. It can never attenuate, because 1 + R_f/R₁ ≥ 1.",
      },
      {
        question: "Why is this configuration preferred for a high-impedance source?",
        options: [
          "The input goes to the op-amp terminal, so it draws almost no current",
          "Because R₁ is large",
          "Because the gain is higher",
          "Because it inverts the signal",
        ],
        correctIndex: 0,
        explanation:
          "The signal is applied directly to the non-inverting input, which has a very high impedance. In the inverting topology the source sees R_in and is loaded by it.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "behaviour", "waveform", "principle"],
      inputOutput: {
        inputLabel: "Input voltage V_in",
        outputLabel: "Non-inverted output V_out",
        inputParts: ["source", "opamp"],
        outputParts: ["opamp", "rf", "r1"],
        note: "The amplifier output follows the input polarity and is scaled by the feedback divider, until limited by the supply rails.",
      },
      currentNote:
        "The input draws almost no current because it goes straight to the op-amp terminal. The current that matters is in the R_f–R₁ divider, which sets the feedback fraction.",
      behaviour: [
        {
          partId: "source",
          state: "Driving a high impedance",
          detail:
            "Sees the op-amp input rather than a resistor, so it is barely loaded — the main reason this topology is used with sensors.",
        },
        {
          partId: "rf",
          state: "Feeding back from the output",
          detail:
            "With R₁ it forms the divider whose tap the op-amp forces to equal V_in.",
        },
        {
          partId: "r1",
          state: "Setting the feedback fraction",
          detail:
            "Together with R_f it fixes the gain at 1 + R_f/R₁, which can never fall below 1.",
        },
        {
          partId: "opamp",
          state: "Holding the inputs equal",
          detail:
            "Its output moves in the same direction as the input, so the stage does not invert.",
        },
      ],
      waveform: {
        kind: "amplifier",
        inputLabel: "Input",
        outputLabel: "Output",
        note:
          "Input and output move together, with the output larger by the resistor ratio. Clipping at the rail is shown rather than hidden, because a gain that needs more than the supply will do exactly this.",
      },
    },
    explore: {
      solver: "non-inverting",
      title: "Explore the gain",
      description:
        "Change the input, the feedback divider and the supply rail, and read the gain and the output.",
      fields: [
        { key: "vin", label: "Input voltage", symbol: "V_in", unit: "V", min: -2, max: 2, step: 0.05, defaultValue: 0.5 },
        { key: "rf", label: "Feedback resistance", symbol: "R_f", unit: "kΩ", min: 0, max: 500, step: 1, defaultValue: 100 },
        { key: "r1", label: "Ground-leg resistance", symbol: "R₁", unit: "kΩ", min: 1, max: 100, step: 1, defaultValue: 10 },
        { key: "rail", label: "Supply rail", symbol: "±V_sat", unit: "V", min: 3, max: 18, step: 0.5, defaultValue: 12 },
      ],
      note: "Ideal op-amp with clipping at the rails. Set R_f to 0 for the unity-gain buffer case.",
    },
    contentNotes: [
      "The unity-gain follower is described as the R_f = 0 case rather than drawn as a separate circuit, to keep one diagram per circuit.",
    ],
  },

  {
    slug: "low-pass-filter",
    title: "RC Low-Pass Filter",
    category: "electronic",
    summary:
      "A resistor in series and a capacitor across the output: low frequencies pass almost unchanged, high frequencies are attenuated at 20 dB per decade.",
    application:
      "Anti-aliasing in front of an ADC, smoothing a PWM or rectified output, and removing high-frequency noise from a sensor signal.",
    keywords: [
      "low pass",
      "lowpass",
      "filter",
      "rc filter",
      "cutoff",
      "cut-off",
      "corner frequency",
      "bandwidth",
      "anti-aliasing",
      "frequency response",
    ],
    objectives: [
      "Explain why the output falls as frequency rises, in terms of the capacitor's reactance.",
      "Calculate the cutoff frequency from R and C.",
      "State the gain and phase at the cutoff, and the slope above it.",
    ],
    diagram: {
      caption:
        "Input through the series resistor R, with capacitor C from the output node to ground. The output is taken across C.",
      note: "The capacitor is across the output, not in series with it. Swapping the two components turns this into a high-pass filter.",
      showsCurrent: false,
    },
    components: [
      {
        id: "source",
        symbol: "V_in",
        name: "Input signal",
        role: "The waveform being filtered.",
        characteristic:
          "Assumed to have zero output impedance; a real source resistance adds to R and lowers the cutoff.",
        here: "Contains the frequencies the filter is meant to separate.",
      },
      {
        id: "r",
        symbol: "R",
        name: "Series resistor",
        role: "Forms the upper arm of a frequency-dependent divider.",
        characteristic:
          "Fixed resistance. With C it sets the cutoff: f_c = 1/(2πRC).",
        here: "Limits the current that can charge the capacitor, which is what makes the response frequency-dependent.",
      },
      {
        id: "capacitor",
        symbol: "C",
        name: "Filter capacitor",
        role: "Shunts high frequencies to ground.",
        characteristic:
          "Reactance X_C = 1/(2πfC): large at low frequency, small at high frequency.",
        here: "At low frequency it is nearly open, so almost all of the input appears at the output. At high frequency it is nearly a short, so the output is almost zero.",
      },
    ],
    working: [
      {
        title: "The capacitor's reactance falls as frequency rises",
        detail:
          "X_C = 1/(2πfC). At 10 Hz a 10 nF capacitor has a reactance of about 1.6 MΩ; at 100 kHz the same capacitor is about 160 Ω.",
      },
      {
        title: "The two components form a divider",
        detail:
          "R and C divide the input in proportion to their impedances, but X_C depends on frequency, so the division does too. That frequency dependence is the whole filter.",
      },
      {
        title: "At low frequency almost everything reaches the output",
        detail:
          "X_C ≫ R, so nearly all the input voltage appears across the capacitor — and the output is taken across it. Gain approaches 1.",
      },
      {
        title: "At the cutoff the two are equal",
        detail:
          "The cutoff is defined where X_C = R, which gives f_c = 1/(2πRC). There the output is 1/√2 = 0.707 of the input: −3 dB, and shifted −45°.",
      },
      {
        title: "Above the cutoff the output falls 20 dB per decade",
        detail:
          "Each tenfold increase in frequency divides the output by ten. A single RC section can never do better than this −20 dB/decade slope.",
      },
    ],
    formulas: [
      {
        expression: "f_c = 1 / (2π R C)",
        caption: "Cutoff frequency, where the output has fallen to 1/√2 of the input.",
        variables: [
          { symbol: "f_c", meaning: "Cutoff frequency", unit: "Hz" },
          { symbol: "R", meaning: "Series resistance", unit: "Ω" },
          { symbol: "C", meaning: "Capacitance", unit: "F" },
        ],
        assumptions: "A first-order RC section driven from a source of zero impedance and loaded by nothing.",
      },
      {
        expression: "|H| = 1 / √(1 + (f/f_c)²)",
        caption: "Gain magnitude against frequency. At f = f_c it equals 1/√2.",
        variables: [
          { symbol: "|H|", meaning: "Gain magnitude", unit: "V/V" },
          { symbol: "f", meaning: "Frequency of interest", unit: "Hz" },
        ],
      },
      {
        expression: "φ = − arctan(f / f_c)",
        caption: "Phase of the output relative to the input. Negative means the output lags.",
        variables: [{ symbol: "φ", meaning: "Phase shift", unit: "°" }],
      },
      {
        expression: "X_C = 1 / (2π f C)",
        caption: "Capacitive reactance — the reason the divider is frequency-dependent.",
        variables: [
          { symbol: "X_C", meaning: "Capacitive reactance", unit: "Ω" },
        ],
      },
    ],
    assumptions: [
      "First-order RC section only; cascading two does not simply double the slope because the second loads the first.",
      "Sinusoidal steady state. The transient after switch-on takes about 5τ to die away.",
      "Ideal components: no ESR in the capacitor, no parasitic capacitance across the resistor.",
      "The output is unloaded. A load resistor across C raises the cutoff and reduces the attenuation.",
      "A source resistance adds to R, so the real cutoff is lower than the calculated one.",
    ],
    applications: [
      "Anti-aliasing filter before an ADC, to remove frequencies above half the sample rate.",
      "Smoothing the output of a rectifier or a PWM stage.",
      "Removing high-frequency noise from a sensor or a long signal lead.",
      "The low-frequency arm of a loudspeaker crossover.",
    ],
    mistakes: [
      "Swapping the components: the resistor must be in series and the capacitor across the output. The other arrangement is a high-pass filter.",
      "Expecting the output to reach zero above the cutoff. It falls at 20 dB per decade — at ten times the cutoff it is still 10 % of the input.",
      "Reading the cutoff as the point where the output disappears. It is defined at −3 dB, where the output is still 70.7 %.",
      "Ignoring the load. A resistor placed across the output changes both the cutoff and the passband gain.",
      "Using a very large capacitor for a low cutoff and then finding the circuit takes seconds to settle, because τ = RC grew with it.",
      "Assuming the filter is exact. Resistor tolerance and capacitor tolerance of 10–20 % move the cutoff directly.",
    ],
    quiz: [
      {
        question: "R = 10 kΩ and C = 10 nF. What is the cutoff frequency?",
        options: ["About 1.6 kHz", "About 16 kHz", "About 160 Hz", "About 6.3 kHz"],
        correctIndex: 0,
        explanation:
          "f_c = 1/(2πRC) = 1/(2π × 10⁴ × 10⁻⁸) = 1/(6.283 × 10⁻⁴) ≈ 1592 Hz, so about 1.6 kHz.",
      },
      {
        question: "What is the gain at the cutoff frequency?",
        options: ["1/√2 ≈ 0.707", "1", "0.5", "0"],
        correctIndex: 0,
        explanation:
          "At f_c, X_C equals R, so the divider gives 1/√2 = 0.707 — that is the −3 dB point by definition.",
      },
      {
        question:
          "Well above the cutoff, what happens to the output when the frequency is doubled?",
        options: [
          "It roughly halves, about −6 dB per octave",
          "It stays the same",
          "It doubles",
          "It falls to exactly zero",
        ],
        correctIndex: 0,
        explanation:
          "A first-order section falls at 20 dB per decade, which is the same as 6 dB per octave. Doubling the frequency halves the output; it never reaches zero.",
      },
    ],
    visuals: {
      modes: [
        "current",
        "voltage",
        "behaviour",
        "waveform",
        "response",
        "principle",
      ],
      currentNote:
        "At low frequency the capacitor is nearly open, so very little current flows and almost no voltage is dropped across R. As frequency rises the capacitor draws more current, the drop across R grows and the output falls.",
      behaviour: [
        {
          partId: "source",
          state: "Sweeping the input",
          detail:
            "The same amplitude at every frequency is what makes the output change purely a property of the filter.",
        },
        {
          partId: "r",
          state: "Dropping the rejected signal",
          detail:
            "As frequency rises, more current flows through R and a larger share of the input is lost across it.",
        },
        {
          partId: "capacitor",
          state: "Shunting high frequencies",
          detail:
            "Its reactance falls with frequency, so it increasingly behaves like a short to ground — but only for the frequencies above the cutoff.",
        },
      ],
      waveform: {
        kind: "filter",
        inputLabel: "Input",
        outputLabel: "Output",
        note: "A first-order filter does not distort a sine wave. The output is the same shape and frequency, smaller in amplitude and shifted in phase — that is exactly what the transfer function predicts.",
      },
      response: {
        kind: "low-pass",
        note: "Flat passband, then a −20 dB/decade roll-off. The marker sits at the cutoff, where the gain is −3 dB and the phase is −45°.",
      },
    },
    explore: {
      solver: "low-pass",
      title: "Explore the response",
      description:
        "Change R, C and the input frequency, and read the cutoff, the gain and the output amplitude at that frequency.",
      fields: [
        { key: "r", label: "Series resistance", symbol: "R", unit: "kΩ", min: 0.1, max: 100, step: 0.1, defaultValue: 10 },
        { key: "c", label: "Capacitance", symbol: "C", unit: "nF", min: 0.1, max: 1000, step: 0.1, defaultValue: 10 },
        { key: "f", label: "Input frequency", symbol: "f", unit: "Hz", min: 10, max: 100000, step: 10, defaultValue: 1592 },
        { key: "vin", label: "Input amplitude (peak)", symbol: "V_in", unit: "V", min: 0.1, max: 20, step: 0.1, defaultValue: 1 },
      ],
      note: "Ideal first-order RC section, sinusoidal steady state, no load on the output. The gain is the magnitude of the transfer function at the frequency you set, not an average over a band.",
    },
    contentNotes: [
      "The circuit is the passive RC section, matching the model. An active (op-amp) low-pass is a different topology and is not drawn here.",
      "The −3 dB convention is stated explicitly because students often expect the cutoff to be where the output stops.",
      "Loaded and cascaded behaviour is described in the assumptions rather than modelled, so the numbers stay exactly reproducible.",
    ],
  },

  {
    slug: "high-pass-filter",
    title: "RC High-Pass Filter",
    category: "electronic",
    summary:
      "A capacitor in series and a resistor to ground: high frequencies pass, low frequencies are attenuated, and DC is blocked entirely.",
    application:
      "AC coupling between amplifier stages, blocking a DC offset before a measurement, and the high-frequency arm of a crossover.",
    keywords: [
      "high pass",
      "highpass",
      "filter",
      "rc filter",
      "cutoff",
      "cut-off",
      "corner frequency",
      "ac coupling",
      "dc blocking",
      "frequency response",
    ],
    objectives: [
      "Explain why a series capacitor passes high frequencies and blocks DC.",
      "Calculate the cutoff frequency from R and C.",
      "State the gain and phase at the cutoff, and the slope below it.",
    ],
    diagram: {
      caption:
        "Input through the series capacitor C, with resistor R from the output node to ground. The output is taken across R.",
      note: "The capacitor is in series and the resistor is across the output — the mirror image of the low-pass filter.",
      showsCurrent: false,
    },
    components: [
      {
        id: "source",
        symbol: "V_in",
        name: "Input signal",
        role: "The waveform being filtered, including any DC offset.",
        characteristic:
          "Assumed to have zero output impedance; a real source resistance adds to R and raises the cutoff.",
        here: "Its DC component is what the capacitor will refuse to pass.",
      },
      {
        id: "capacitor",
        symbol: "C",
        name: "Coupling capacitor",
        role: "Blocks DC and attenuates low frequencies.",
        characteristic:
          "Reactance X_C = 1/(2πfC). Infinite at DC, small at high frequency.",
        here: "In series with the signal, so it must pass the current the output resistor needs. At DC it charges once and then passes nothing.",
      },
      {
        id: "r",
        symbol: "R",
        name: "Load resistor",
        role: "Converts the current through the capacitor into the output voltage.",
        characteristic:
          "Fixed resistance. With C it sets the cutoff: f_c = 1/(2πRC).",
        here: "The output is taken across it, so a larger R gives more output — and a lower cutoff.",
      },
    ],
    working: [
      {
        title: "The capacitor blocks steady current",
        detail:
          "At DC the capacitor charges to the applied voltage and then passes no current, so the output across R falls to zero. A constant offset is removed completely.",
      },
      {
        title: "A changing input does pass current",
        detail:
          "As the input moves, the capacitor charges and discharges, so current flows in R and a voltage appears across it. The faster the input moves, the larger that current.",
      },
      {
        title: "The reactance sets how much reaches the output",
        detail:
          "X_C = 1/(2πfC) falls as frequency rises, so the series impedance falls and more of the input appears across R. The divider is R/(R + X_C).",
      },
      {
        title: "At the cutoff the two are equal",
        detail:
          "X_C = R gives f_c = 1/(2πRC). There the output is 1/√2 of the input and leads it by 45°.",
      },
      {
        title: "Below the cutoff the output falls 20 dB per decade",
        detail:
          "Each tenfold drop in frequency divides the output by ten. The slope is the same magnitude as the low-pass filter's, mirrored about the cutoff.",
      },
    ],
    formulas: [
      {
        expression: "f_c = 1 / (2π R C)",
        caption: "Cutoff frequency, where the output has fallen to 1/√2 of the input.",
        variables: [
          { symbol: "f_c", meaning: "Cutoff frequency", unit: "Hz" },
          { symbol: "R", meaning: "Load resistance", unit: "Ω" },
          { symbol: "C", meaning: "Coupling capacitance", unit: "F" },
        ],
        assumptions: "A first-order RC section driven from a source of zero impedance and loaded by nothing.",
      },
      {
        expression: "|H| = (f/f_c) / √(1 + (f/f_c)²)",
        caption: "Gain magnitude against frequency. It approaches 1 well above the cutoff and 0 at DC.",
        variables: [
          { symbol: "|H|", meaning: "Gain magnitude", unit: "V/V" },
          { symbol: "f", meaning: "Frequency of interest", unit: "Hz" },
        ],
      },
      {
        expression: "φ = 90° − arctan(f / f_c)",
        caption: "Phase of the output relative to the input. Positive means the output leads.",
        variables: [{ symbol: "φ", meaning: "Phase shift", unit: "°" }],
      },
      {
        expression: "X_C = 1 / (2π f C)",
        caption: "Capacitive reactance — the reason low frequencies are rejected.",
        variables: [
          { symbol: "X_C", meaning: "Capacitive reactance", unit: "Ω" },
        ],
      },
    ],
    assumptions: [
      "First-order RC section only; the roll-off below the cutoff is 20 dB per decade.",
      "Sinusoidal steady state. The capacitor's initial charge gives a transient lasting about 5τ.",
      "Ideal components: no ESR or leakage in the capacitor.",
      "The output is unloaded beyond R itself.",
      "A source resistance adds to R, so the real cutoff is higher than the calculated one.",
    ],
    applications: [
      "AC coupling between amplifier stages, so a DC bias does not reach the next stage.",
      "Blocking a sensor's DC offset before a measurement or an ADC.",
      "The high-frequency arm of a loudspeaker crossover.",
      "Removing slow baseline drift from an ECG or other slowly varying signal.",
    ],
    mistakes: [
      "Putting the capacitor across the output instead of in series. That is the low-pass configuration and does the opposite job.",
      "Expecting the output to be zero below the cutoff. It falls at 20 dB per decade, so at a tenth of the cutoff it is still 10 % of the input.",
      "Forgetting the phase shift. The output leads by up to 90° near the cutoff, which matters inside a feedback loop.",
      "Assuming the capacitor blocks DC instantly. It does in steady state, but the settling transient lasts about 5τ.",
      "Choosing a cutoff too high for the signal, which removes the low frequencies of the waveform itself, not just the offset.",
      "Ignoring that the following stage's input resistance loads R and changes the cutoff.",
    ],
    quiz: [
      {
        question: "In an RC high-pass filter, which component is in series with the input?",
        options: ["The capacitor", "The resistor", "Both, in parallel", "Neither"],
        correctIndex: 0,
        explanation:
          "The capacitor is in series and the output is taken across the resistor to ground. Reversing the two gives a low-pass filter.",
      },
      {
        question: "R = 1 kΩ and C = 100 nF. What is the cutoff frequency?",
        options: ["About 1.6 kHz", "About 16 kHz", "About 160 Hz", "About 100 Hz"],
        correctIndex: 0,
        explanation:
          "f_c = 1/(2πRC) = 1/(2π × 10³ × 10⁻⁷) ≈ 1592 Hz, so about 1.6 kHz.",
      },
      {
        question: "At frequencies well below the cutoff, what does the output do?",
        options: [
          "It falls towards zero, because the capacitor blocks the slowly changing signal",
          "It passes unchanged",
          "It grows without limit",
          "It inverts the input",
        ],
        correctIndex: 0,
        explanation:
          "A slow input barely charges the capacitor, so almost no current flows through R and the output approaches zero. At DC it is exactly zero.",
      },
    ],
    visuals: {
      modes: [
        "current",
        "voltage",
        "behaviour",
        "waveform",
        "response",
        "principle",
      ],
      currentNote:
        "The current has to pass through the capacitor, and it only flows while the input is changing. A fast input drives a large current through R and produces a large output; a slow input drives almost none.",
      behaviour: [
        {
          partId: "source",
          state: "Driving through C",
          detail:
            "Only the changing part of the input produces current, which is why the DC level is rejected.",
        },
        {
          partId: "capacitor",
          state: "Blocking DC",
          detail:
            "Charges to the average input voltage and then passes no steady current. Its reactance falls as frequency rises, so it increasingly looks like a wire.",
        },
        {
          partId: "r",
          state: "Producing the output",
          detail:
            "The current through the capacitor flows in R, and the output is the voltage across it: V_out = I × R.",
        },
      ],
      waveform: {
        kind: "filter",
        inputLabel: "Input",
        outputLabel: "Output",
        note: "The output is the same sine, scaled and shifted. Near the cutoff the shift approaches 45°; well above it the output is almost identical to the input.",
      },
      response: {
        kind: "high-pass",
        note: "Flat above the cutoff, then a −20 dB/decade roll-off towards DC. The marker sits at the cutoff, where the gain is −3 dB and the phase is +45°.",
      },
    },
    explore: {
      solver: "high-pass",
      title: "Explore the response",
      description:
        "Change R, C and the input frequency, and read the cutoff, the gain and the output amplitude at that frequency.",
      fields: [
        { key: "r", label: "Load resistance", symbol: "R", unit: "kΩ", min: 0.1, max: 100, step: 0.1, defaultValue: 10 },
        { key: "c", label: "Coupling capacitance", symbol: "C", unit: "nF", min: 0.1, max: 1000, step: 0.1, defaultValue: 10 },
        { key: "f", label: "Input frequency", symbol: "f", unit: "Hz", min: 10, max: 100000, step: 10, defaultValue: 1592 },
        { key: "vin", label: "Input amplitude (peak)", symbol: "V_in", unit: "V", min: 0.1, max: 20, step: 0.1, defaultValue: 1 },
      ],
      note: "Ideal first-order RC section, sinusoidal steady state, no load on the output. Below the cutoff the gain keeps falling — it never reaches zero for a sine, only for DC.",
    },
    contentNotes: [
      "The circuit is the passive RC section, matching the model. An active (op-amp) high-pass is a different topology and is not drawn here.",
      "The DC-blocking behaviour is described in steady state; the settling transient is mentioned rather than plotted.",
      "Phase lead is stated because a high-pass section inside a feedback loop can destabilise it — a point the slope alone does not convey.",
    ],
  },

  {
    slug: "555-astable-multivibrator",
    title: "NE555 Astable Multivibrator",
    category: "electronic",
    summary:
      "An NE555 timer oscillates continuously: its timing capacitor charges through R_A + R_B and discharges through R_B, producing a square wave at pin 3.",
    application: "Clock generation, LED flashers, tone generators and timing pulses.",
    keywords: ["555", "ne555", "astable", "multivibrator", "timer", "square wave", "duty cycle"],
    objectives: [
      "Identify the NE555 pins and wire the astable timing network correctly.",
      "Relate the capacitor thresholds of 1/3 VCC and 2/3 VCC to the output state.",
      "Calculate frequency, high time, low time and duty cycle from R_A, R_B and C.",
    ],
    diagram: {
      caption:
        "NE555 astable: pins 2 and 6 share the timing capacitor node; R_A and R_B charge the capacitor, while the pin 7 discharge transistor discharges it through R_B.",
      showsCurrent: true,
      note: "Pin 4 RESET is tied to VCC, pin 5 CONTROL is bypassed to ground, pin 1 is ground, pin 8 is VCC, and pin 3 is the square-wave output.",
    },
    topology: {
      nodes: [
        { id: "vcc", label: "VCC", kind: "source-positive" },
        { id: "timing", label: "Timing node", kind: "junction" },
        { id: "ground", label: "Ground", kind: "ground" },
        { id: "output", label: "Pin 3 output", kind: "terminal" },
      ],
      edges: [
        { id: "ra-edge", componentId: "ra", from: "vcc", to: "timer-vcc", direction: "forward" },
        { id: "rb-charge-edge", componentId: "rb", from: "timer-vcc", to: "timing", direction: "forward" },
        { id: "rb-discharge-edge", componentId: "rb", from: "timing", to: "timer-discharge", direction: "reverse" },
        { id: "capacitor-edge", componentId: "timing-capacitor", from: "timing", to: "ground", direction: "forward" },
        { id: "output-edge", componentId: "output", from: "output", to: "ground", direction: "forward" },
      ],
      terminals: [
        { id: "supply", nodeId: "vcc", label: "Pin 8 VCC" },
        { id: "timing-node", nodeId: "timing", label: "Pins 2/6 and C" },
        { id: "square-wave", nodeId: "output", label: "Pin 3" },
        { id: "return", nodeId: "ground", label: "Pin 1 GND" },
      ],
      currentPaths: [
        { id: "charge", label: "VCC → R_A → R_B → C", edgeIds: ["ra-edge", "rb-charge-edge", "capacitor-edge"] },
        { id: "discharge", label: "C → R_B → pin 7 discharge transistor → GND", edgeIds: ["rb-discharge-edge", "capacitor-edge"] },
      ],
      voltageReferences: [
        { id: "capacitor-voltage", label: "V_C", positiveNode: "timing", negativeNode: "ground" },
      ],
      validationNote: "The timing node must connect to both trigger (pin 2) and threshold (pin 6); the discharge path uses pin 7 and R_B, not R_A.",
    },
    components: [
      { id: "supply", symbol: "VCC", name: "DC supply", role: "Powers the NE555 and sets the timing thresholds.", characteristic: "Use the timer's permitted supply range.", here: "Connects to pin 8 and pin 4 RESET." },
      { id: "timer", symbol: "U1", name: "NE555 timer", role: "Compares the capacitor voltage and switches the output and discharge transistor.", characteristic: "Pin 2 triggers below 1/3 VCC; pin 6 resets above 2/3 VCC.", here: "Pin 3 is the square-wave output and pin 7 controls the discharge path." },
      { id: "ra", symbol: "R_A", name: "Timing resistor R_A", role: "Limits charging current from VCC to pin 7.", characteristic: "Must be positive and within the timer's recommended range.", here: "Connects between VCC and pin 7." },
      { id: "rb", symbol: "R_B", name: "Timing resistor R_B", role: "Sets both the charging and discharging interval.", characteristic: "It is in series with R_A while charging and alone during discharge.", here: "Connects between pin 7 and the pins 2/6 timing node." },
      { id: "timing-capacitor", symbol: "C", name: "Timing capacitor", role: "Stores the timing charge between the 1/3 and 2/3 VCC thresholds.", characteristic: "Its tolerance and leakage affect frequency.", here: "Connects from the pins 2/6 node to ground." },
      { id: "output", symbol: "OUT", name: "Pin 3 output", role: "Provides the astable square wave.", characteristic: "The real high and low levels depend on load and supply.", here: "Probe pin 3 relative to ground." },
      { id: "bypass", symbol: "C_B", name: "Control-pin bypass capacitor", role: "Reduces noise on the 2/3 VCC control reference.", characteristic: "Optional but recommended for a stable bench waveform.", here: "Connects from pin 5 CONTROL to ground." },
    ],
    working: [
      { title: "Charge", detail: "With pin 3 high and pin 7 off, the timing capacitor charges from VCC through R_A and R_B toward VCC." },
      { title: "Threshold", detail: "When the capacitor reaches 2/3 VCC, pin 6 resets the latch, pin 3 goes low and pin 7 turns on." },
      { title: "Discharge", detail: "The capacitor discharges through R_B and the pin 7 transistor toward ground; R_A is not in the discharge path." },
      { title: "Trigger", detail: "When the capacitor falls to 1/3 VCC, pin 2 sets the latch, pin 3 goes high and the cycle repeats." },
    ],
    formulas: [
      { expression: "t_H = 0.693(R_A + R_B)C", caption: "Pin 3 high time while C charges.", variables: [{ symbol: "t_H", meaning: "High time", unit: "s" }, { symbol: "R_A, R_B", meaning: "Timing resistors", unit: "Ω" }, { symbol: "C", meaning: "Timing capacitance", unit: "F" }] },
      { expression: "t_L = 0.693 R_B C", caption: "Pin 3 low time while C discharges.", variables: [{ symbol: "t_L", meaning: "Low time", unit: "s" }] },
      { expression: "f = 1.44 / ((R_A + 2R_B)C)", caption: "Astable oscillation frequency.", variables: [{ symbol: "f", meaning: "Frequency", unit: "Hz" }] },
      { expression: "D = (R_A + R_B)/(R_A + 2R_B) × 100%", caption: "Ideal duty cycle; it is greater than 50% in this basic circuit.", variables: [{ symbol: "D", meaning: "Duty cycle", unit: "%" }] },
    ],
    assumptions: [
      "The NE555 thresholds are ideal 1/3 VCC and 2/3 VCC.",
      "The timing capacitor is ideal and the discharge transistor saturates immediately.",
      "Pin 3 is shown as 0 to VCC; a real 555 has output saturation voltage and load-dependent edges.",
    ],
    applications: ["Clock and pulse generation", "LED flashers", "Tone and square-wave generators"],
    mistakes: [
      "Connecting the timing capacitor to pin 7 instead of the shared pins 2 and 6 node.",
      "Leaving RESET pin 4 floating instead of tying it to VCC.",
      "Forgetting the control-pin bypass capacitor or grounding pin 5 directly.",
      "Expecting a 50% duty cycle from the basic astable circuit; a diode-modified network is needed for independent charge/discharge resistances.",
    ],
    quiz: [
      { question: "Which pin provides the astable output?", options: ["Pin 3", "Pin 5", "Pin 7", "Pin 8"], correctIndex: 0, explanation: "Pin 3 is the NE555 output pin." },
      { question: "Which resistor is bypassed during discharge?", options: ["R_A", "R_B", "Both", "Neither"], correctIndex: 0, explanation: "The pin 7 discharge transistor pulls the R_B/timing node toward ground, so discharge flows through R_B and not R_A." },
      { question: "Between which thresholds does the timing capacitor swing?", options: ["1/3 VCC and 2/3 VCC", "0 V and VCC", "1/2 VCC and VCC", "0 V and 1/3 VCC"], correctIndex: 0, explanation: "The trigger and threshold comparators switch the latch when the capacitor crosses 1/3 VCC and 2/3 VCC." },
    ],
    visuals: {
      modes: ["current", "voltage", "behaviour", "waveform", "principle", "input-output"],
      currentNote: "Charging flows through R_A and R_B; discharging flows through R_B and the pin 7 discharge transistor.",
      behaviour: [
        { partId: "supply", state: "Powering U1", detail: "Provides VCC and the 1/3 and 2/3 VCC reference thresholds." },
        { partId: "timer", state: "Switching", detail: "The comparators and latch alternate pin 3 and pin 7 as the capacitor crosses its thresholds." },
        { partId: "ra", state: "Charge path", detail: "Limits current from VCC into R_B and the timing capacitor." },
        { partId: "rb", state: "Charge and discharge path", detail: "Carries current in both timing phases; it sets the low time directly." },
        { partId: "timing-capacitor", state: "Exponential ramp", detail: "Charges to 2/3 VCC and discharges to 1/3 VCC." },
        { partId: "output", state: "Square wave", detail: "Pin 3 is high during charging and low during discharging." },
        { partId: "bypass", state: "Noise suppression", detail: "Filters the control-voltage pin without changing the ideal timing equations." },
      ],
      waveform: { kind: "555-astable", inputLabel: "VCC", outputLabel: "Pin 3 and capacitor", note: "The pin 3 output is square while the timing capacitor follows alternating exponential charge and discharge segments." },
      inputOutput: { inputLabel: "VCC and timing values", outputLabel: "Pin 3 square wave", inputParts: ["supply", "ra", "rb", "timing-capacitor"], outputParts: ["output"], note: "R_A, R_B and C set the timing; pin 3 provides the observable output." },
    },
    explore: {
      solver: "555-astable",
      title: "Explore the astable timing",
      description: "Change VCC, R_A, R_B and C to calculate the frequency, duty cycle and timing intervals.",
      fields: [
        { key: "supply", label: "Supply voltage", symbol: "VCC", unit: "V", min: 4.5, max: 15, step: 0.1, defaultValue: 5 },
        { key: "ra", label: "R_A", symbol: "R_A", unit: "kΩ", min: 0.1, max: 1000, step: 0.1, defaultValue: 1 },
        { key: "rb", label: "R_B", symbol: "R_B", unit: "kΩ", min: 0.1, max: 1000, step: 0.1, defaultValue: 10 },
        { key: "c", label: "Timing capacitor", symbol: "C", unit: "µF", min: 0.001, max: 100, step: 0.001, defaultValue: 0.01 },
      ],
      note: "Ideal NE555 astable equations. Check the selected timer datasheet, output load, resistor limits and capacitor tolerance before building.",
    },
    contentNotes: ["Pin numbering follows the standard 8-pin NE555 DIP package; confirm the exact manufacturer's datasheet for other package variants."],
  },

  {
    slug: "555-monostable-multivibrator",
    title: "NE555 Monostable Multivibrator",
    category: "electronic",
    summary: "An NE555 one-shot converts a trigger edge into one output pulse whose width is set by a resistor and capacitor.",
    application: "Pulse stretching, delay generation, switch debouncing and missing-pulse detection.",
    keywords: ["555", "ne555", "monostable", "one shot", "pulse width", "trigger"],
    objectives: ["Identify the NE555 monostable pin connections.", "Measure the output pulse width after a trigger.", "Compare the pulse width with tW = 1.1RC."],
    diagram: { caption: "NE555 monostable: a negative trigger starts one high pulse while the timing capacitor charges through R.", showsCurrent: true, note: "Pin 4 RESET is tied to VCC, pin 5 CONTROL is bypassed, pin 2 receives the trigger, and pin 3 is the output." },
    components: [
      { id: "supply", symbol: "VCC", name: "DC supply", role: "Powers the timer.", characteristic: "Use the timer's permitted supply range.", here: "Connects to pin 8 and RESET pin 4." },
      { id: "timer", symbol: "U1", name: "NE555 timer", role: "Detects the trigger and controls the output pulse.", characteristic: "Threshold is 2/3 VCC.", here: "Pin 2 is trigger, pin 3 is output and pin 7 discharges C." },
      { id: "trigger", symbol: "TRIG", name: "Trigger source", role: "Provides a negative-going pulse.", characteristic: "Must fall below 1/3 VCC to set the latch.", here: "Connects to pin 2 relative to ground." },
      { id: "timing-resistor", symbol: "R", name: "Timing resistor", role: "Controls the capacitor charging rate.", characteristic: "Pulse width increases with R.", here: "Connects from VCC to the timing node." },
      { id: "timing-capacitor", symbol: "C", name: "Timing capacitor", role: "Stores charge during the output pulse.", characteristic: "Pulse width increases with C.", here: "Connects from pins 6/7 timing node to ground." },
      { id: "output", symbol: "OUT", name: "Pin 3 output", role: "Provides one high output pulse per trigger.", characteristic: "Pulse width is approximately 1.1RC.", here: "Probe pin 3 relative to ground." },
      { id: "bypass", symbol: "C_B", name: "Control-pin bypass capacitor", role: "Reduces control-reference noise.", characteristic: "Recommended for stable triggering.", here: "Connects from pin 5 to ground." },
    ],
    working: [
      { title: "Trigger", detail: "A negative pulse below 1/3 VCC sets the latch and makes pin 3 high." },
      { title: "Charge", detail: "The timing capacitor charges through R toward VCC while the output pulse is high." },
      { title: "Threshold", detail: "When C reaches 2/3 VCC, pin 6 resets the latch and pin 7 discharges C." },
    ],
    formulas: [{ expression: "t_W = 1.1 R C", caption: "Ideal output pulse width.", variables: [{ symbol: "t_W", meaning: "Pulse width", unit: "s" }, { symbol: "R", meaning: "Timing resistance", unit: "Ω" }, { symbol: "C", meaning: "Timing capacitance", unit: "F" }] }, { expression: "V_T = 2VCC/3", caption: "Threshold that ends the pulse.", variables: [{ symbol: "V_T", meaning: "Threshold voltage", unit: "V" }] }, { expression: "V_TRIG < VCC/3", caption: "Trigger condition.", variables: [{ symbol: "V_TRIG", meaning: "Trigger voltage", unit: "V" }] }],
    assumptions: ["The trigger is a short negative pulse and the 555 thresholds are ideal.", "The capacitor starts discharged and output saturation time is ignored."],
    applications: ["Pulse stretching", "Switch debouncing", "Delay generation"],
    mistakes: ["Leaving RESET floating.", "Connecting the timing capacitor to the trigger pin instead of the threshold/discharge node.", "Triggering repeatedly before the previous pulse has ended."],
    quiz: [
      { question: "What starts the monostable pulse?", options: ["A negative pulse below 1/3 VCC", "A rise above VCC", "A pulse on pin 5", "Disconnecting ground"], correctIndex: 0, explanation: "The trigger comparator sets the latch when pin 2 falls below 1/3 VCC." },
      { question: "What ends the output pulse?", options: ["C reaches 2/3 VCC", "C reaches 1/3 VCC", "R reaches zero", "RESET rises above VCC"], correctIndex: 0, explanation: "The threshold comparator resets the latch at 2/3 VCC." },
      { question: "How does doubling C affect pulse width?", options: ["It doubles it", "It halves it", "It has no effect", "It makes the output digital"], correctIndex: 0, explanation: "tW = 1.1RC, so pulse width is proportional to C." },
    ],
    visuals: {
      modes: ["current", "voltage", "behaviour", "waveform", "principle", "input-output"],
      currentNote: "The timing capacitor charges through R during the output pulse and discharges through pin 7 after the threshold is reached.",
      behaviour: [
        { partId: "supply", state: "Powering U1", detail: "Provides VCC and the comparator thresholds." },
        { partId: "timer", state: "One-shot control", detail: "Sets pin 3 after trigger and resets it at 2/3 VCC." },
        { partId: "trigger", state: "Starting pulse", detail: "A negative edge below 1/3 VCC sets the latch." },
        { partId: "timing-resistor", state: "Setting charge rate", detail: "Controls how quickly C reaches the threshold." },
        { partId: "timing-capacitor", state: "Charging", detail: "Rises exponentially until 2/3 VCC." },
        { partId: "output", state: "One output pulse", detail: "Stays high for approximately 1.1RC." },
        { partId: "bypass", state: "Reducing noise", detail: "Stabilizes the control reference." },
      ],
      waveform: { kind: "555-monostable", inputLabel: "Trigger", outputLabel: "Pin 3 and capacitor", note: "Each negative trigger creates one deterministic output pulse while the timing capacitor charges." },
      inputOutput: { inputLabel: "Trigger", outputLabel: "Pin 3 pulse", inputParts: ["trigger"], outputParts: ["output"], note: "The one-shot converts the trigger edge into a pulse whose width is set by R and C." },
    },
    explore: { solver: "555-monostable", title: "Explore the one-shot pulse", description: "Change R and C to calculate the output pulse width.", fields: [{ key: "supply", label: "Supply voltage", symbol: "VCC", unit: "V", min: 4.5, max: 15, step: 0.1, defaultValue: 5 }, { key: "r", label: "Timing resistance", symbol: "R", unit: "kΩ", min: 0.1, max: 1000, step: 0.1, defaultValue: 10 }, { key: "c", label: "Timing capacitance", symbol: "C", unit: "µF", min: 0.001, max: 100, step: 0.001, defaultValue: 0.01 }], note: "Ideal NE555 monostable equation tW = 1.1RC. Confirm trigger timing and reset behavior against the exact device datasheet." },
    contentNotes: ["Pin numbering follows the standard 8-pin NE555 DIP package; confirm the exact manufacturer's datasheet for other package variants."],
  },

  {
    slug: "r2r-ladder-dac",
    title: "R–2R Ladder Digital-to-Analog Converter",
    category: "electronic",
    summary: "A binary-weighted R–2R resistor ladder and op-amp convert four digital input bits into an analog staircase voltage.",
    application: "Digital waveform generation, data conversion and programmable analog references.",
    keywords: ["r-2r", "r2r", "ladder", "dac", "digital to analog", "staircase", "resistor ladder"],
    objectives: [
      "Wire a four-bit R–2R ladder with equal R and 2R values.",
      "Relate each digital bit to its binary weight at the op-amp summing node.",
      "Measure the analog staircase output as the digital input code changes.",
    ],
    diagram: {
      caption: "A four-bit R–2R ladder feeds the inverting input of an op-amp; each digital switch connects its ladder tap to VREF or ground.",
      showsCurrent: true,
      note: "The op-amp is an inverting summer. Keep all ladder resistors matched and use a common ground for the digital sources and analog circuit.",
    },
    topology: {
      nodes: [
        { id: "vref", label: "VREF", kind: "source-positive" },
        { id: "ladder", label: "Ladder taps", kind: "junction" },
        { id: "summing", label: "Op-amp summing node", kind: "junction" },
        { id: "ground", label: "Ground", kind: "ground" },
        { id: "output", label: "VOUT", kind: "terminal" },
      ],
      edges: [
        { id: "bit3", componentId: "d3", from: "vref", to: "ladder", direction: "forward" },
        { id: "bit2", componentId: "d2", from: "vref", to: "ladder", direction: "forward" },
        { id: "bit1", componentId: "d1", from: "vref", to: "ladder", direction: "forward" },
        { id: "bit0", componentId: "d0", from: "vref", to: "ladder", direction: "forward" },
        { id: "ladder-to-sum", componentId: "ladder-network", from: "ladder", to: "summing", direction: "forward" },
        { id: "feedback", componentId: "feedback", from: "output", to: "summing", direction: "reverse" },
      ],
      terminals: [
        { id: "reference", nodeId: "vref", label: "VREF" },
        { id: "digital", nodeId: "ladder", label: "D3..D0" },
        { id: "analog", nodeId: "output", label: "VOUT" },
        { id: "return", nodeId: "ground", label: "Ground" },
      ],
      currentPaths: [
        { id: "bit-weighted", label: "Selected bit → R–2R ladder → op-amp summing node", edgeIds: ["ladder-to-sum"] },
      ],
      voltageReferences: [
        { id: "vout", label: "VOUT", positiveNode: "output", negativeNode: "ground" },
      ],
      validationNote: "Each input switch selects VREF or ground; the ladder presents binary-weighted currents to the virtual-ground summing node.",
    },
    components: [
      { id: "vref", symbol: "VREF", name: "Reference source", role: "Provides the full-scale DAC reference.", characteristic: "Must be stable relative to the ladder ground.", here: "Feeds the HIGH side of each digital input switch." },
      { id: "d3", symbol: "D3", name: "MSB switch", role: "Selects the most significant binary contribution.", characteristic: "Weight 1/2 of VREF at the ideal output.", here: "Switches its ladder tap between VREF and ground." },
      { id: "d2", symbol: "D2", name: "Bit-2 switch", role: "Selects the 1/4 contribution.", characteristic: "Weight 1/4 of VREF.", here: "Switches its ladder tap between VREF and ground." },
      { id: "d1", symbol: "D1", name: "Bit-1 switch", role: "Selects the 1/8 contribution.", characteristic: "Weight 1/8 of VREF.", here: "Switches its ladder tap between VREF and ground." },
      { id: "d0", symbol: "D0", name: "LSB switch", role: "Selects the 1/16 contribution.", characteristic: "Weight 1/16 of VREF.", here: "Switches its ladder tap between VREF and ground." },
      { id: "ladder-network", symbol: "R/2R", name: "Matched R–2R ladder", role: "Converts the switch states into binary-weighted current.", characteristic: "All R and 2R values must maintain their ratio.", here: "Terminates at the op-amp inverting summing node." },
      { id: "opamp", symbol: "U1", name: "Summing op-amp", role: "Maintains a virtual ground and converts ladder current to voltage.", characteristic: "Needs sufficient bandwidth, output swing and feedback stability.", here: "Its inverting input receives the ladder and feedback resistor; non-inverting input is grounded." },
      { id: "output", symbol: "VOUT", name: "Analog output", role: "Provides the staircase voltage for measurement.", characteristic: "Ideal output is −VREF × code / 16 when R_F = R.", here: "Measure relative to the common ground." },
      { id: "feedback", symbol: "R_F", name: "Feedback resistor", role: "Sets the current-to-voltage scale of the op-amp.", characteristic: "Use R_F = R for the stated ideal transfer function.", here: "Connects from output to the inverting summing node." },
    ],
    working: [
      { title: "Select the bit states", detail: "Each digital switch connects its tap to VREF for 1 or ground for 0." },
      { title: "Form binary-weighted current", detail: "The repeating R–2R network halves the contribution at every lower bit." },
      { title: "Sum at virtual ground", detail: "The op-amp holds the inverting node near ground and sums the selected currents through R_F." },
      { title: "Observe the staircase", detail: "Increasing the binary code increases the magnitude of the inverting analog output in LSB steps." },
    ],
    formulas: [
      { expression: "N = 8D₃ + 4D₂ + 2D₁ + D₀", caption: "Four-bit digital input code.", variables: [{ symbol: "N", meaning: "Digital code", unit: "count" }] },
      { expression: "V_OUT = −V_REF N / 16", caption: "Ideal inverting four-bit transfer with R_F = R.", variables: [{ symbol: "V_OUT", meaning: "Analog output", unit: "V" }] },
      { expression: "V_LSB = V_REF / 16", caption: "One least-significant-bit output step.", variables: [{ symbol: "V_LSB", meaning: "LSB step", unit: "V" }] },
    ],
    assumptions: ["The op-amp is ideal and holds its inverting node at virtual ground.", "R and 2R ratios are exact and R_F equals R.", "Digital switches have zero on-resistance and infinite off-resistance."],
    applications: ["Programmable analog references", "Audio and control signal generation"],
    mistakes: ["Swapping R and 2R values changes the binary weights.", "Leaving a ladder bit floating instead of selecting VREF or ground.", "Forgetting the op-amp feedback resistor or connecting the ladder to the non-inverting input."],
    quiz: [
      { question: "What is the weight of D3 in a four-bit R–2R DAC?", options: ["1/2", "1/4", "1/8", "1/16"], correctIndex: 0, explanation: "D3 is the MSB and contributes one half of VREF in the ideal transfer." },
      { question: "Why is the op-amp inverting input called a virtual ground?", options: ["Feedback holds it near 0 V without a direct ground connection", "It is physically connected to ground", "It is always at VREF", "It is disconnected"], correctIndex: 0, explanation: "Negative feedback and the grounded non-inverting input hold the summing node near 0 V." },
      { question: "What happens when the code increases by one?", options: ["The output moves by one LSB step", "The output becomes digital", "The reference doubles", "The ladder stops conducting"], correctIndex: 0, explanation: "An ideal DAC changes by VREF/16 per code step, subject to the sign convention." },
    ],
    visuals: {
      modes: ["current", "voltage", "resistance", "behaviour", "waveform", "principle", "input-output"],
      currentNote: "Only the selected digital branches contribute; the R–2R network halves the current contribution at each lower bit.",
      behaviour: [
        { partId: "vref", state: "Providing reference", detail: "Defines the full-scale analog range." },
        { partId: "d3", state: "Selecting MSB", detail: "Controls the largest binary-weighted current." },
        { partId: "d2", state: "Selecting bit 2", detail: "Controls the quarter-scale contribution." },
        { partId: "d1", state: "Selecting bit 1", detail: "Controls the eighth-scale contribution." },
        { partId: "d0", state: "Selecting LSB", detail: "Controls the smallest contribution." },
        { partId: "ladder-network", state: "Weighting current", detail: "Repeating R–2R sections halve each lower bit's current." },
        { partId: "opamp", state: "Summing", detail: "Converts the ladder current into an output voltage through R_F." },
        { partId: "output", state: "Staircase voltage", detail: "Moves by one LSB for each code increment." },
        { partId: "feedback", state: "Closing feedback", detail: "Sets the ideal current-to-voltage scale." },
      ],
      waveform: { kind: "r2r-dac", inputLabel: "Digital code", outputLabel: "Analog output", note: "A four-bit digital ramp produces a deterministic analog staircase at the op-amp output." },
      inputOutput: { inputLabel: "D3..D0", outputLabel: "VOUT", inputParts: ["d3", "d2", "d1", "d0", "vref"], outputParts: ["output"], note: "The input code controls the weighted ladder current and the op-amp produces the analog output." },
    },
    explore: {
      solver: "r2r-dac",
      title: "Explore the R–2R transfer",
      description: "Set VREF and the four digital bits to calculate the ideal analog output and code.",
      fields: [
        { key: "vref", label: "Reference voltage", symbol: "VREF", unit: "V", min: 1, max: 15, step: 0.1, defaultValue: 5 },
        { key: "d3", label: "D3 MSB", symbol: "D3", unit: "bit", min: 0, max: 1, step: 1, defaultValue: 1 },
        { key: "d2", label: "D2", symbol: "D2", unit: "bit", min: 0, max: 1, step: 1, defaultValue: 0 },
        { key: "d1", label: "D1", symbol: "D1", unit: "bit", min: 0, max: 1, step: 1, defaultValue: 1 },
        { key: "d0", label: "D0 LSB", symbol: "D0", unit: "bit", min: 0, max: 1, step: 1, defaultValue: 0 },
      ],
      note: "Ideal inverting DAC model with exact R:2R ratios and R_F = R. Real switch resistance, op-amp offset and resistor tolerance create errors.",
    },
    contentNotes: ["The diagram shows a four-bit ideal R–2R ladder. Confirm the op-amp supply rails, switch levels and resistor tolerance for the physical circuit."],
  },
];
