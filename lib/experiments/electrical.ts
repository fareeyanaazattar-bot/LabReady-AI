import type { Experiment } from "./types";
import {
  KIRCHHOFF_CIRCUIT_ANALYSIS,
  NORTON_CIRCUIT_ANALYSIS,
  RC_TRANSIENT_CIRCUIT_ANALYSIS,
  THEVENIN_CIRCUIT_ANALYSIS,
} from "./circuit-analysis-data";

/**
 * Electrical engineering experiments.
 *
 * These are measurement experiments: the point is to prove a law with readings,
 * not to recite it. Every table ships empty and every worked number is labelled
 * illustrative.
 */

const KIRCHHOFF_LAWS: Experiment = {
  slug: "kirchhoff-laws",
  title: "Verification of Kirchhoff's Laws",
  category: "electrical",
  summary:
    "Build a two-loop network, measure every branch current and node voltage, and check both laws against the readings.",
  level: "Core",
  keywords: [
    "kirchhoff",
    "kcl",
    "kvl",
    "current law",
    "voltage law",
    "node",
    "loop",
    "mesh",
    "network analysis",
    "parallel",
  ],
  objectives: [
    "Verify Kirchhoff's current law by showing that the currents entering a node equal the currents leaving it.",
    "Verify Kirchhoff's voltage law by showing that the algebraic sum of voltages around each closed loop is zero.",
    "Compare measured branch currents with values predicted by Ohm's law and the series-parallel reduction of the network.",
    "Confirm that the total power supplied equals the total power dissipated.",
  ],
  apparatus: [
    { name: "Regulated DC power supply", specification: "0–15 V, continuously variable" },
    { name: "Resistors", specification: "1 kΩ, 2.2 kΩ and 3.3 kΩ, ¼ W each" },
    { name: "Digital multimeter × 2", specification: "One for voltage, one for current" },
    { name: "Breadboard and connecting wires" },
    { name: "Decade resistance box or additional resistors", specification: "Optional, to repeat at a second set of values" },
  ],
  theory: [
    {
      heading: "Kirchhoff's current law",
      paragraphs: [
        "At any node, the sum of currents entering equals the sum of currents leaving. Written with a sign convention, the algebraic sum of all currents at a node is zero.",
        "This is not a rule about resistors — it is conservation of charge. Charge cannot pile up at a node in a steady state, so whatever arrives must leave. In the network you will build, the junction where the two parallel resistors meet the series resistor is the node to check.",
      ],
    },
    {
      heading: "Kirchhoff's voltage law",
      paragraphs: [
        "Around any closed loop, the algebraic sum of the potential differences is zero. Equivalently, the sum of the voltage rises equals the sum of the voltage drops.",
        "This is conservation of energy: a charge that travels around a loop and returns to its starting point must have the same potential energy it began with. The sign convention matters more than the arithmetic — decide at the start which direction you are traversing, and keep it for the whole loop.",
      ],
    },
    {
      heading: "Why both laws together are enough",
      paragraphs: [
        "Ohm's law relates voltage and current in one element; the two Kirchhoff laws relate the elements to each other. Together they are sufficient to solve any linear DC network, however complicated, which is why mesh and nodal analysis are built on them.",
        "The network in this experiment is simple enough to solve by series-parallel reduction, so you have an independent prediction to compare against your measurements. That comparison is the actual point of the experiment.",
      ],
    },
    {
      heading: "Where the readings will disagree with theory",
      paragraphs: [
        "Resistor tolerance, meter burden voltage, and the resistance of the breadboard contacts all introduce small errors. Ammeters have their own resistance and inserting one changes the circuit slightly; this is the loading effect and it is why a good ammeter has a low resistance.",
        "Expect agreement to within a few percent. A disagreement of tens of percent is not measurement error — it means the circuit is not what you think it is.",
      ],
    },
  ],
  setup: {
    intro:
      "One source feeds a series resistor, which then splits into two parallel branches. The ammeter is inserted in each branch in turn, so the circuit is rebuilt slightly for each current measurement.",
    connections: [
      { from: "Supply +", to: "1 kΩ resistor (R₁)" },
      { from: "R₁ far end", to: "Node A — the junction point" },
      { from: "Node A", to: "2.2 kΩ resistor (R₂)" },
      { from: "2.2 kΩ resistor far end", to: "Supply − (common rail)" },
      { from: "Node A", to: "3.3 kΩ resistor (R₃)" },
      { from: "3.3 kΩ resistor far end", to: "Supply − (common rail)" },
      {
        from: "Ammeter",
        to: "In series with the branch being measured",
        note: "Break the branch and insert the meter. Never connect an ammeter across a component.",
      },
      {
        from: "Voltmeter",
        to: "Across each resistor in turn",
        note: "This gives the branch voltages for the KVL check.",
      },
    ],
    checks: [
      "Measure each resistor with a meter before building; record the actual values, since 5 % tolerance is enough to shift the currents.",
      "Start with the supply at zero and increase it slowly to the working value.",
      "Confirm the ammeter range before inserting it — a mA range is correct here, and the supply should be off while you rewire.",
    ],
  },
  circuitAnalysis: KIRCHHOFF_CIRCUIT_ANALYSIS,
  procedure: [
    "Measure and record the actual resistance of R₁, R₂ and R₃ with a multimeter.",
    "Wire the network with the supply off and have it checked.",
    "Set the supply to a convenient value, such as 10 V, and record it.",
    "Measure the voltage across R₁, across R₂ and across R₃, recording each in the observation table.",
    "Measure the total current from the supply by inserting the ammeter in series with R₁.",
    "Switch off, break the R₂ branch, insert the ammeter, switch on and record the current through R₂.",
    "Repeat for the R₃ branch, and then for the combined current returning to the supply.",
    "For each resistor compute I = V/R from its measured voltage and resistance, and compare with the measured current.",
    "Check KCL at node A: the current in from R₁ should equal the sum of the currents out through R₂ and R₃.",
    "Check KVL around the loop containing the supply, R₁ and R₂: the supply voltage should equal the sum of the drops.",
    "Compute the power supplied and the total power dissipated, and compare them.",
  ],
  formulas: [
    {
      expression: "Σ I = 0   at any node",
      caption: "Kirchhoff's current law",
      variables: [
        { symbol: "I", meaning: "Current in each branch meeting the node, with sign", unit: "A" },
      ],
      note: "Take currents entering as positive and leaving as negative, or the reverse — but be consistent for the whole node.",
    },
    {
      expression: "Σ V = 0   around any closed loop",
      caption: "Kirchhoff's voltage law",
      variables: [
        { symbol: "V", meaning: "Potential difference across each element in the loop, with sign", unit: "V" },
      ],
    },
    {
      expression: "V = I R",
      caption: "Ohm's law, applied element by element",
      variables: [
        { symbol: "V", meaning: "Voltage across the element", unit: "V" },
        { symbol: "I", meaning: "Current through it", unit: "A" },
        { symbol: "R", meaning: "Resistance", unit: "Ω" },
      ],
    },
    {
      expression: "R_parallel = R₂R₃ / (R₂ + R₃)",
      caption: "Series-parallel reduction, for an independent prediction",
      variables: [
        { symbol: "R_parallel", meaning: "Equivalent of the two parallel branches", unit: "Ω" },
        { symbol: "R₂", meaning: "First parallel resistor", unit: "Ω" },
        { symbol: "R₃", meaning: "Second parallel resistor", unit: "Ω" },
      ],
    },
    {
      expression: "P_supplied = P_R1 + P_R2 + P_R3",
      caption: "Power balance, a consequence of both laws",
      variables: [
        { symbol: "P", meaning: "Power, equal to V × I for each element", unit: "W" },
      ],
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: ["V_s = 10 V", "R₁ = 1 kΩ", "R₂ = 2.2 kΩ", "R₃ = 3.3 kΩ"],
    steps: [
      "Parallel pair: R₂∥R₃ = (2200 × 3300) / (2200 + 3300) = 7 260 000 / 5500 = 1320 Ω",
      "Total resistance: R_total = 1000 + 1320 = 2320 Ω",
      "Supply current: I_total = 10 / 2320 = 4.310 mA",
      "Voltage at node A: V_A = I_total × 1320 = 4.310 mA × 1320 Ω = 5.689 V",
      "Branch currents: I_R2 = 5.689 / 2200 = 2.586 mA; I_R3 = 5.689 / 3300 = 1.724 mA",
      "KCL check: 2.586 + 1.724 = 4.310 mA, which equals I_total",
      "KVL check: V_R1 + V_A = (4.310 mA × 1000 Ω) + 5.689 V = 4.310 + 5.689 = 9.999 V ≈ 10 V",
    ],
    answer:
      "The laws close to within rounding: KCL balances at 4.310 mA and KVL returns 10 V. Your own readings should balance the same way, within a few percent.",
  },
  observations: [
    {
      caption: "Element voltages and currents",
      columns: [
        { key: "element", label: "Element", placeholder: "R₁" },
        { key: "r", label: "Measured R", unit: "Ω", placeholder: "" },
        { key: "v", label: "Measured V", unit: "V", placeholder: "0.000" },
        { key: "i", label: "Measured I", unit: "mA", placeholder: "0.000" },
        { key: "icalc", label: "V/R", unit: "mA", placeholder: "0.000" },
      ],
      rows: 3,
      guidance: [
        "One row for each of R₁, R₂ and R₃.",
        "The last column is computed from your own measured V and R — it should agree with the measured current column.",
        "Record the actual measured resistance, not the marked value; that is what makes the comparison meaningful.",
      ],
    },
    {
      caption: "Law checks",
      columns: [
        { key: "check", label: "Check", placeholder: "KCL at node A" },
        { key: "lhs", label: "Left side", placeholder: "" },
        { key: "rhs", label: "Right side", placeholder: "" },
        { key: "diff", label: "Difference", placeholder: "" },
        { key: "pct", label: "Error", unit: "%", placeholder: "0.0" },
      ],
      rows: 3,
      guidance: [
        "Suggested rows: KCL at node A, KVL around loop 1, and the power balance.",
        "State the units on both sides of each check; mismatched units make the check invalid.",
      ],
    },
  ],
  result: [
    "The saved branch-current readings should sum to zero at node A within measurement error, as Kirchhoff's current law predicts.",
    "The saved voltage readings should sum to zero around each checked loop, as Kirchhoff's voltage law predicts.",
    "Currents calculated from the saved resistances and voltages can be compared with the measured currents; the difference indicates how closely the network follows the model.",
    "Calculate any residual error from the saved readings and state it as a percentage, including resistor tolerance and meter loading as possible causes.",
  ],
  precautions: [
    "Switch the supply off before inserting or moving the ammeter. An ammeter connected across a component is a short circuit and will blow its fuse.",
    "Check the meter's current range before energising; a mA range in a high-current circuit is damaged instantly.",
    "Keep the supply within the resistor power ratings. With 10 V across 1 kΩ, the dissipation is 0.1 W, which is safe for a ¼ W part.",
    "Do not exceed the working voltage while measuring resistance with a meter — the ohmmeter must only be used on a dead circuit.",
    "Measure the resistors before building so the comparison is against real values.",
  ],
  vivaQuiz: [
    {
      id: "kirchhoff-kcl",
      topic: "Kirchhoff's Current Law",
      difficulty: "Beginner",
      question: "What physical conservation principle underlies Kirchhoff's Current Law at a junction?",
      options: [
        { id: "a", text: "Conservation of electric charge." },
        { id: "b", text: "Conservation of magnetic flux." },
        { id: "c", text: "Conservation of resistance." },
      ],
      correctOptionId: "a",
      explanation: "In steady state charge does not accumulate at an ideal node, so total current entering equals total current leaving.",
    },
    {
      id: "kirchhoff-kvl",
      topic: "Kirchhoff's Voltage Law",
      difficulty: "Intermediate",
      question: "What is the algebraic sum of voltage rises and drops around a closed lumped-circuit loop?",
      options: [
        { id: "a", text: "Zero." },
        { id: "b", text: "Equal to the largest resistor value." },
        { id: "c", text: "Always equal to the supply voltage, regardless of sign convention." },
      ],
      correctOptionId: "a",
      explanation: "KVL expresses energy conservation: with a consistent polarity and traversal direction, rises and drops sum algebraically to zero around a closed loop.",
    },
    {
      id: "kirchhoff-meter-loading",
      topic: "Measurement effects",
      difficulty: "Advanced",
      question: "Why can a real voltmeter change the voltage it is measuring?",
      options: [
        { id: "a", text: "Its finite input resistance draws some current and loads the circuit." },
        { id: "b", text: "It adds an ideal short circuit across the supply." },
        { id: "c", text: "It removes all resistance from the measured branch." },
      ],
      correctOptionId: "a",
      explanation: "A real voltmeter has finite input resistance. When connected in parallel it draws a small current, which can alter a circuit with appreciable source resistance.",
    },
  ],
  viva: [
    {
      question: "On what physical principle does Kirchhoff's current law rest?",
      answer:
        "Conservation of charge. In a steady state, charge cannot accumulate at a node, so the total rate at which charge arrives must equal the total rate at which it leaves.",
    },
    {
      question: "On what principle does Kirchhoff's voltage law rest?",
      answer:
        "Conservation of energy. A charge moving around a closed loop returns to the same potential, so the net energy gained or lost over the complete loop must be zero.",
    },
    {
      question: "Why might the measured values differ from the calculated ones?",
      answer:
        "Resistor tolerance, the internal resistance of the ammeter (burden voltage), the finite resistance of the voltmeter, contact resistance in the breadboard, and the supply's own regulation. Each is small, but together they typically account for a few percent.",
    },
    {
      question: "What is the loading effect of a meter?",
      answer:
        "Connecting a meter changes the circuit it measures. A voltmeter of finite resistance draws current and reads slightly low; an ammeter of finite resistance adds series resistance and reads slightly low. Ideal voltmeters have infinite resistance and ideal ammeters zero resistance.",
    },
    {
      question: "Can Kirchhoff's laws be applied to circuits with capacitors and inductors?",
      answer:
        "Yes. Both laws are independent of the element type — they follow from charge and energy conservation. With reactive elements the currents and voltages become functions of time, but the laws themselves hold at every instant.",
    },
    {
      question: "How many independent equations does a network with n nodes and b branches require?",
      answer:
        "n − 1 independent current equations from KCL and b − n + 1 independent voltage equations from KVL, giving b equations in total for b unknown branch currents. Mesh and nodal analysis are two systematic ways of writing exactly those equations.",
    },
  ],
  contentNotes: [
    "The example uses the resistor values listed in the apparatus so a student can follow the method before taking readings; it is not a prediction of any particular bench.",
    "Whether the two parallel branches are wired as drawn depends on the lab's board layout; the connection list describes the topology, not the physical positions.",
    "If your supply has a current limit, set it above the expected total current or the readings will be limited rather than measured.",
  ],
};

const THEVENIN_THEOREM: Experiment = {
  slug: "thevenin-theorem",
  title: "Verification of Thevenin's Theorem",
  category: "electrical",
  summary:
    "Replace a two-terminal resistive network with a single voltage source and series resistance, then show the load behaves identically.",
  level: "Core",
  keywords: [
    "thevenin",
    "equivalent circuit",
    "open circuit voltage",
    "thevenin resistance",
    "load",
    "two terminal network",
    "linear network",
    "source replacement",
  ],
  objectives: [
    "Measure the open-circuit voltage and the equivalent resistance of a two-terminal resistive network.",
    "Predict the load current and load voltage using the Thevenin equivalent circuit.",
    "Confirm by measurement that the original network and its equivalent behave identically at the load.",
    "State the conditions under which Thevenin's theorem applies.",
  ],
  apparatus: [
    { name: "Regulated DC power supply", specification: "0–15 V" },
    { name: "Resistors", specification: "1 kΩ, 2.2 kΩ, 1 kΩ load, ¼ W each" },
    { name: "Digital multimeter × 2", specification: "For voltage and current" },
    { name: "Decade resistance box", specification: "Optional, for sweeping the load" },
    { name: "Breadboard and connecting wires" },
  ],
  theory: [
    {
      heading: "The idea",
      paragraphs: [
        "Any linear, bilateral network with two accessible terminals behaves, from the outside, exactly like a single voltage source in series with a single resistance. That is Thevenin's theorem. The source is the open-circuit voltage at the terminals; the resistance is what the network looks like from those terminals with every independent source set to zero.",
        "The practical consequence is enormous. However complicated the network inside, anything connected to its two terminals sees only V_th and R_th. A whole power supply, an amplifier stage or a sensor bridge can be reduced to two numbers.",
      ],
    },
    {
      heading: "Finding the two numbers",
      paragraphs: [
        "The open-circuit voltage V_th is measured directly with a high-impedance voltmeter across the terminals and no load connected.",
        "The equivalent resistance R_th can be found three ways. Measure the short-circuit current I_sc and compute R_th = V_oc/I_sc — accurate, but dangerous in many circuits. Or switch off the sources and measure the resistance between the terminals with an ohmmeter, remembering that a voltage source becomes a short circuit and a current source becomes an open circuit. Or use the half-voltage method: vary the load until the terminal voltage falls to half its open-circuit value, at which point R_L equals R_th. This last method is the safest for a student bench.",
      ],
    },
    {
      heading: "Why the sources are replaced the way they are",
      paragraphs: [
        "Setting an independent source to zero means an ideal voltage source becomes a short circuit, because its voltage is zero and it can pass any current. An ideal current source becomes an open circuit, because its current is zero and it can support any voltage.",
        "This is where most mistakes are made: removing a voltage source from the drawing instead of shorting it gives the wrong R_th every time.",
      ],
    },
    {
      heading: "The conditions",
      paragraphs: [
        "The theorem requires linearity: the network must contain only resistors, and sources that are independent and linear. It must also be bilateral — conduction must be the same in both directions.",
        "A diode or a transistor is not bilateral, so the theorem does not apply to networks containing them. It can still be used piecewise around an operating point, which is exactly what a small-signal model does.",
      ],
    },
  ],
  setup: {
    intro:
      "The network is a two-resistor divider fed from one supply, with the load connected across the lower resistor. The two terminals are the top of the load resistor and the common rail.",
    connections: [
      { from: "Supply +", to: "1 kΩ resistor (R₁)" },
      { from: "R₁ far end", to: "Terminal A" },
      { from: "Terminal A", to: "2.2 kΩ resistor (R₂)" },
      { from: "2.2 kΩ resistor far end", to: "Supply − (Terminal B)" },
      {
        from: "Load resistor",
        to: "Between Terminal A and Terminal B",
        note: "This is the only connection that changes between the open-circuit and loaded measurements.",
      },
      {
        from: "Voltmeter",
        to: "Across Terminal A and Terminal B",
        note: "Reads the terminal voltage, which is V_th when the load is removed.",
      },
      {
        from: "Ohmmeter (supply disconnected)",
        to: "Across Terminal A and Terminal B",
        note: "For the R_th measurement, with the supply replaced by a link.",
      },
    ],
    checks: [
      "Measure the resistors first; the predicted V_th and R_th depend on them directly.",
      "For the resistance measurement the supply must be disconnected and replaced by a wire — an ohmmeter must never see a live circuit.",
      "Confirm the voltmeter's input impedance is much higher than R_th, or it will load the very measurement it is making.",
    ],
  },
  circuitAnalysis: THEVENIN_CIRCUIT_ANALYSIS,
  procedure: [
    "Measure and record the actual resistance of R₁, R₂ and the load resistor.",
    "Build the network without the load resistor and set the supply to 10 V.",
    "Measure the open-circuit voltage across terminals A and B. This is V_th.",
    "Switch off, disconnect the supply, and replace it with a shorting link between the points where it was connected.",
    "Measure the resistance across terminals A and B with an ohmmeter. This is R_th.",
    "Restore the supply and connect the 1 kΩ load across the terminals.",
    "Measure the load voltage and the load current.",
    "Compute the predicted load current from I_L = V_th/(R_th + R_L) and compare with the measured value.",
    "If a decade box is available, repeat for three or four load values and plot terminal voltage against load current; the intercept is V_th and the slope is −R_th.",
    "Verify that the line is straight — that straightness is the experimental statement that the network is linear.",
  ],
  formulas: [
    {
      expression: "V_th = V_open-circuit",
      caption: "Thevenin voltage",
      variables: [
        { symbol: "V_th", meaning: "Open-circuit terminal voltage", unit: "V" },
      ],
      note: "Measured with no load. A voltmeter of too low an impedance will read low and give a wrong V_th.",
    },
    {
      expression: "R_th = V_oc / I_sc",
      caption: "Thevenin resistance from the open and short circuit measurements",
      variables: [
        { symbol: "R_th", meaning: "Thevenin resistance", unit: "Ω" },
        { symbol: "V_oc", meaning: "Open-circuit voltage", unit: "V" },
        { symbol: "I_sc", meaning: "Short-circuit current", unit: "A" },
      ],
      note: "Theoretically correct, but do not short a real supply or a battery — measure R_th by the dead-circuit or half-voltage method instead.",
    },
    {
      expression: "I_L = V_th / (R_th + R_L)",
      caption: "Load current from the equivalent circuit",
      variables: [
        { symbol: "I_L", meaning: "Load current", unit: "A" },
        { symbol: "V_th", meaning: "Thevenin voltage", unit: "V" },
        { symbol: "R_th", meaning: "Thevenin resistance", unit: "Ω" },
        { symbol: "R_L", meaning: "Load resistance", unit: "Ω" },
      ],
    },
    {
      expression: "V_L = V_th × R_L / (R_th + R_L)",
      caption: "Load voltage, the same circuit as a divider",
      variables: [
        { symbol: "V_L", meaning: "Voltage across the load", unit: "V" },
        { symbol: "R_L", meaning: "Load resistance", unit: "Ω" },
      ],
    },
    {
      expression: "R_th = R₁ ∥ R₂   (for this network)",
      caption: "Thevenin resistance by inspection, with the source shorted",
      variables: [
        { symbol: "R₁", meaning: "Series resistor from the supply", unit: "Ω" },
        { symbol: "R₂", meaning: "Resistor across the terminals", unit: "Ω" },
      ],
      note: "This particular result holds only for the divider in this experiment; the general method is to short the voltage source and reduce the network.",
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: ["V_s = 10 V", "R₁ = 1 kΩ", "R₂ = 2.2 kΩ", "R_L = 1 kΩ"],
    steps: [
      "Open-circuit voltage: V_th = V_s × R₂/(R₁ + R₂) = 10 × 2200/3200 = 6.875 V",
      "Thevenin resistance: R_th = R₁∥R₂ = (1000 × 2200)/3200 = 687.5 Ω",
      "Load current: I_L = 6.875/(687.5 + 1000) = 6.875/1687.5 = 4.074 mA",
      "Load voltage: V_L = 4.074 mA × 1000 Ω = 4.074 V",
      "Check by solving the original network: R₂∥R_L = 687.5 Ω, so V_L = 10 × 687.5/(1000 + 687.5) = 4.074 V",
    ],
    answer:
      "Both routes give 4.074 V. That agreement is the theorem: the load cannot tell which circuit it is connected to.",
  },
  observations: [
    {
      caption: "Thevenin parameters",
      columns: [
        { key: "quantity", label: "Quantity", placeholder: "V_th" },
        { key: "measured", label: "Measured", placeholder: "" },
        { key: "calculated", label: "Calculated", placeholder: "" },
        { key: "unit", label: "Unit", placeholder: "V" },
      ],
      rows: 3,
      guidance: [
        "Rows: V_th, R_th, and one more of your choosing such as I_sc or the half-voltage load.",
        "The calculated column comes from the measured resistor values, not the marked ones.",
      ],
    },
    {
      caption: "Load comparison — original network against the equivalent",
      columns: [
        { key: "rl", label: "Load R_L", unit: "Ω", placeholder: "1000" },
        { key: "vl_meas", label: "Measured V_L", unit: "V", placeholder: "0.000" },
        { key: "vl_calc", label: "Predicted V_L", unit: "V", placeholder: "0.000" },
        { key: "il_meas", label: "Measured I_L", unit: "mA", placeholder: "0.000" },
        { key: "err", label: "Error", unit: "%", placeholder: "0.0" },
      ],
      rows: 4,
      guidance: [
        "Repeat for several load values if a decade box is available.",
        "Plotting measured V_L against measured I_L should give a straight line with slope −R_th.",
        "A curved line means something in the network is not linear, or a connection is loose.",
      ],
    },
  ],
  result: [
    "The saved terminal readings should be consistent with replacing this linear two-terminal network by V_th in series with R_th.",
    "Compare the saved load voltage and current with the equivalent-circuit predictions; agreement within resistor tolerance supports the model.",
    "A V_L-versus-I_L plot made from the saved readings should be approximately straight, with slope −R_th.",
    "This comparison is valid because the network is linear and bilateral; adding a diode would require a different analysis.",
  ],
  precautions: [
    "Never measure resistance on a live circuit. Disconnect the supply and replace it with a link before using the ohmmeter.",
    "Do not short-circuit a real voltage source to find I_sc. Use the dead-circuit or half-voltage method instead — the calculation is the same and nothing is damaged.",
    "Check the voltmeter's input impedance; if it is comparable to R_th the open-circuit voltage will read low.",
    "Keep the resistor dissipation within rating: 10 V across 1 kΩ is 0.1 W, which is safe for ¼ W parts.",
    "Switch off before changing the load or rewiring.",
  ],
  vivaQuiz: [
    {
      id: "thevenin-vth",
      topic: "Thevenin equivalent",
      difficulty: "Beginner",
      question: "How is the Thevenin voltage V_th defined at a pair of output terminals?",
      options: [
        { id: "a", text: "The open-circuit voltage across those terminals." },
        { id: "b", text: "The short-circuit current through the terminals." },
        { id: "c", text: "The voltage across the load while the load is removed from the circuit." },
      ],
      correctOptionId: "a",
      explanation: "V_th is measured with the load removed, so the terminal voltage is the network's open-circuit voltage.",
    },
    {
      id: "thevenin-rth",
      topic: "Thevenin resistance",
      difficulty: "Intermediate",
      question: "When finding R_th by suppressing independent ideal sources, how are those sources replaced?",
      options: [
        { id: "a", text: "Ideal voltage sources become shorts; ideal current sources become opens." },
        { id: "b", text: "Ideal voltage sources become opens; ideal current sources become shorts." },
        { id: "c", text: "Both source types are replaced by their rated load." },
      ],
      correctOptionId: "a",
      explanation: "Setting an ideal voltage source to zero volts gives a short, while setting an ideal current source to zero amperes gives an open circuit.",
    },
    {
      id: "thevenin-max-power",
      topic: "Load matching",
      difficulty: "Advanced",
      question: "For a linear resistive Thevenin source, when is power delivered to a resistive load maximized?",
      options: [
        { id: "a", text: "When R_L equals R_th." },
        { id: "b", text: "When R_L is zero for every source." },
        { id: "c", text: "When R_L is infinitely larger than R_th." },
      ],
      correctOptionId: "a",
      explanation: "The maximum-power-transfer condition for a resistive Thevenin network is R_L = R_th. This is not a maximum-efficiency condition.",
    },
  ],
  viva: [
    {
      question: "What does Thevenin's theorem state?",
      answer:
        "Any linear, bilateral two-terminal network can be replaced by a single voltage source V_th in series with a single resistance R_th, where V_th is the open-circuit voltage at the terminals and R_th is the resistance seen looking into them with all independent sources set to zero.",
    },
    {
      question: "What are the limitations of Thevenin's theorem?",
      answer:
        "The network must be linear and bilateral. Networks containing diodes, transistors or other non-linear elements cannot be reduced this way, except around a fixed operating point using a linearised model.",
    },
    {
      question: "How is a voltage source and a current source treated when finding R_th?",
      answer:
        "An ideal voltage source is replaced by a short circuit, because its voltage is zero and it can carry any current. An ideal current source is replaced by an open circuit, because its current is zero and it can support any voltage.",
    },
    {
      question: "What is the relation between Thevenin and Norton equivalents?",
      answer:
        "They are the same network in two forms. V_th = I_N × R_N and R_th = R_N, with the same resistance seen from the terminals. Either can be converted into the other.",
    },
    {
      question: "Why does the V_L against I_L plot have a slope of −R_th?",
      answer:
        "Because the equivalent circuit is a source V_th behind a resistance R_th, so V_L = V_th − I_L R_th. That is a straight line of intercept V_th and slope −R_th, which is exactly why plotting it verifies the theorem.",
    },
    {
      question: "When is maximum power transferred to the load, and how does R_th relate to it?",
      answer:
        "Maximum power is transferred when R_L = R_th. At that point the load receives V_th²/(4R_th). This is a power-transfer condition, not an efficiency condition — at that point the efficiency is only 50 %.",
    },
  ],
  contentNotes: [
    "The half-voltage method is recommended over the short-circuit method because a student bench supply can be damaged by a direct short; both give the same R_th in theory.",
    "The R_th = R₁∥R₂ expression applies only to the specific divider used here. It is included because it lets the student predict the answer before measuring it, not as a general formula.",
    "Voltmeter input impedance is assumed to be much larger than R_th; with a typical 10 MΩ DMM and a 687 Ω R_th the loading error is under 0.01 %.",
  ],
};

const NORTON_THEOREM: Experiment = {
  slug: "norton-theorem",
  title: "Verification of Norton's Theorem",
  category: "electrical",
  summary:
    "Reduce a two-terminal network to a current source in parallel with a resistance and check the load current against the real circuit.",
  level: "Core",
  keywords: [
    "norton",
    "equivalent circuit",
    "short circuit current",
    "norton resistance",
    "source transformation",
    "current source",
    "dual of thevenin",
  ],
  objectives: [
    "Measure the short-circuit current and the equivalent resistance of a two-terminal network.",
    "Predict the load current from the Norton equivalent and confirm it by measurement.",
    "Convert the measured Thevenin equivalent into a Norton equivalent and show the two agree.",
    "Explain why the Norton and Thevenin equivalents are the same circuit in two forms.",
  ],
  apparatus: [
    { name: "Regulated DC power supply", specification: "0–15 V, with current limiting if available" },
    { name: "Resistors", specification: "1 kΩ, 2.2 kΩ and a 1 kΩ load, ¼ W each" },
    { name: "Digital multimeter × 2", specification: "For voltage and current" },
    { name: "Breadboard and connecting wires" },
  ],
  theory: [
    {
      heading: "The dual of Thevenin",
      paragraphs: [
        "Norton's theorem says the same network can also be represented by a current source I_N in parallel with a resistance R_N. Where Thevenin describes the network by what its terminals do when nothing is connected, Norton describes it by what they do when they are shorted.",
        "Because both describe one network, the two must be interchangeable: R_N = R_th and I_N = V_th/R_th. Converting between them is source transformation, and it is used constantly in circuit analysis to turn a voltage source and series resistor into a current source and parallel resistor, or the reverse.",
      ],
    },
    {
      heading: "Measuring the short-circuit current",
      paragraphs: [
        "I_N is the current that flows when the two terminals are joined directly. In this experiment the 1 kΩ series resistor is still in circuit, so the short-circuit current is limited to about 10 mA and a momentary short is safe.",
        "That safety is specific to this network. Shorting a battery, a bench supply with no series element, or a capacitor bank can destroy the source or the meter. The general-purpose method is to measure V_oc and R_th and compute I_N = V_oc/R_th — no short circuit required.",
      ],
    },
    {
      heading: "Why the parallel form is useful",
      paragraphs: [
        "Real current sources — photodiodes, transistor current mirrors, certain sensor outputs — are naturally described in parallel form. Working in Norton's form avoids converting them into a voltage source only to convert back later.",
        "It also makes it obvious why a current source with a parallel resistance behaves like a real source: as the load resistance rises, more of the current flows through R_N rather than through the load, so the terminal voltage rises toward I_N R_N, which is exactly V_th.",
      ],
    },
  ],
  setup: {
    intro:
      "The network is the same divider used for the Thevenin experiment, so the two experiments can be compared directly. The only new measurement is the short-circuit current.",
    connections: [
      { from: "Supply +", to: "1 kΩ resistor (R₁)" },
      { from: "R₁ far end", to: "Terminal A" },
      { from: "Terminal A", to: "2.2 kΩ resistor (R₂)" },
      { from: "2.2 kΩ resistor far end", to: "Supply − (Terminal B)" },
      {
        from: "Ammeter",
        to: "Between Terminal A and Terminal B",
        note: "This replaces the load and shorts the terminals. Use a mA range and connect it only after checking the circuit.",
      },
      {
        from: "Load resistor",
        to: "Between Terminal A and Terminal B",
        note: "Replaces the ammeter for the loaded measurement.",
      },
    ],
    checks: [
      "Confirm that R₁ is in circuit before shorting the terminals — it is what limits the short-circuit current.",
      "Set the ammeter to the correct mA range before connecting, and never place an ammeter across the supply directly.",
      "For the R_N measurement, disconnect the supply and replace it with a link, exactly as in the Thevenin experiment.",
    ],
  },
  circuitAnalysis: NORTON_CIRCUIT_ANALYSIS,
  procedure: [
    "Measure and record the actual resistance of R₁, R₂ and the load.",
    "Build the network without any load and set the supply to 10 V.",
    "Measure the open-circuit voltage V_oc across terminals A and B.",
    "Switch off, then connect the ammeter across terminals A and B to short them.",
    "Switch on briefly and record the short-circuit current I_N, then switch off immediately.",
    "Disconnect the supply, replace it with a shorting link, and measure R_N across the terminals.",
    "Compute I_N from V_oc/R_th as a cross-check against the measured short-circuit current.",
    "Restore the circuit and connect the 1 kΩ load; measure the load current and load voltage.",
    "Predict the load current from I_L = I_N × R_N/(R_N + R_L) and compare.",
    "Convert your measured Thevenin equivalent into a Norton equivalent and confirm that both predict the same load current.",
  ],
  formulas: [
    {
      expression: "I_N = I_short-circuit",
      caption: "Norton current",
      variables: [{ symbol: "I_N", meaning: "Short-circuit current at the terminals", unit: "A" }],
      note: "Only safe here because R₁ limits the current. Never short a source that has no series element.",
    },
    {
      expression: "R_N = R_th = V_oc / I_N",
      caption: "Norton resistance",
      variables: [
        { symbol: "R_N", meaning: "Norton resistance", unit: "Ω" },
        { symbol: "V_oc", meaning: "Open-circuit voltage", unit: "V" },
        { symbol: "I_N", meaning: "Short-circuit current", unit: "A" },
      ],
    },
    {
      expression: "I_L = I_N × R_N / (R_N + R_L)",
      caption: "Load current from the Norton equivalent — a current divider",
      variables: [
        { symbol: "I_L", meaning: "Load current", unit: "A" },
        { symbol: "I_N", meaning: "Norton current", unit: "A" },
        { symbol: "R_N", meaning: "Norton resistance", unit: "Ω" },
        { symbol: "R_L", meaning: "Load resistance", unit: "Ω" },
      ],
    },
    {
      expression: "V_th = I_N R_N   and   I_N = V_th / R_th",
      caption: "Source transformation between the two equivalents",
      variables: [
        { symbol: "V_th", meaning: "Thevenin voltage", unit: "V" },
        { symbol: "R_th", meaning: "Thevenin resistance", unit: "Ω" },
        { symbol: "I_N", meaning: "Norton current", unit: "A" },
        { symbol: "R_N", meaning: "Norton resistance", unit: "Ω" },
      ],
      note: "R_th and R_N are the same resistance; only the source representation changes.",
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: ["V_s = 10 V", "R₁ = 1 kΩ", "R₂ = 2.2 kΩ", "R_L = 1 kΩ"],
    steps: [
      "Short-circuit current: with the terminals shorted, R₂ is bypassed and I_N = V_s/R₁ = 10/1000 = 10 mA",
      "Norton resistance: R_N = R₁∥R₂ = 687.5 Ω",
      "Load current: I_L = I_N × R_N/(R_N + R_L) = 10 mA × 687.5/1687.5",
      "I_L = 4.074 mA",
      "Cross-check via Thevenin: V_th = 6.875 V, so I_L = 6.875/1687.5 = 4.074 mA",
    ],
    answer:
      "Both equivalents give 4.074 mA, and the original network gives the same. The three descriptions are interchangeable.",
  },
  observations: [
    {
      caption: "Norton parameters",
      columns: [
        { key: "quantity", label: "Quantity", placeholder: "I_N" },
        { key: "measured", label: "Measured", placeholder: "" },
        { key: "calculated", label: "Calculated", placeholder: "" },
        { key: "unit", label: "Unit", placeholder: "mA" },
      ],
      rows: 3,
      guidance: [
        "Rows: I_N, R_N, and V_oc for the cross-check.",
        "Calculated values come from your measured resistances, not the marked ones.",
      ],
    },
    {
      caption: "Load comparison — original network against the Norton equivalent",
      columns: [
        { key: "rl", label: "Load R_L", unit: "Ω", placeholder: "1000" },
        { key: "il_meas", label: "Measured I_L", unit: "mA", placeholder: "0.000" },
        { key: "il_norton", label: "Predicted from Norton", unit: "mA", placeholder: "0.000" },
        { key: "il_thevenin", label: "Predicted from Thevenin", unit: "mA", placeholder: "0.000" },
        { key: "err", label: "Error", unit: "%", placeholder: "0.0" },
      ],
      rows: 3,
      guidance: [
        "The two predicted columns should be identical — that is the equivalence, shown numerically.",
        "If they differ, the arithmetic is wrong somewhere, not the physics.",
      ],
    },
  ],
  result: [
    "The saved terminal readings should be consistent with representing this linear two-terminal network as I_N in parallel with R_N.",
    "Compare the saved load current with the Norton prediction; agreement within resistor tolerance supports the equivalent.",
    "The Norton and Thevenin calculations should predict the same load current when applied to the saved parameters.",
    "This comparison requires a linear, bilateral network, exactly as Thevenin's theorem does.",
  ],
  precautions: [
    "Do not short-circuit the terminals of a source that has no series resistance. Here R₁ limits the current; that is a property of this network, not a general licence.",
    "Connect the ammeter on a mA range and switch off before changing any connection.",
    "Never measure resistance on a live circuit — disconnect the supply and replace it with a link first.",
    "Keep resistor dissipation within rating.",
    "Note the polarity of the short-circuit current: reversing the supply reverses I_N, and the Norton source has a direction.",
  ],
  vivaQuiz: [
    {
      id: "norton-current",
      topic: "Norton equivalent",
      difficulty: "Beginner",
      question: "How is the Norton current I_N defined at the output terminals?",
      options: [
        { id: "a", text: "The short-circuit current between the terminals." },
        { id: "b", text: "The open-circuit voltage divided by the load resistance." },
        { id: "c", text: "The current through the original load with the source removed." },
      ],
      correctOptionId: "a",
      explanation: "I_N is the current delivered when the output terminals are shorted, using a safe, current-limited test arrangement.",
    },
    {
      id: "norton-conversion",
      topic: "Source transformation",
      difficulty: "Intermediate",
      question: "For equivalent linear two-terminal networks, how are Thevenin and Norton values related?",
      options: [
        { id: "a", text: "R_N = R_th and I_N = V_th/R_th." },
        { id: "b", text: "R_N = 1/R_th and I_N = V_th × R_th." },
        { id: "c", text: "R_N = R_th and I_N = V_th × R_th." },
      ],
      correctOptionId: "a",
      explanation: "Source transformation preserves the terminal behavior: the resistance is unchanged and the current source equals V_th divided by that resistance.",
    },
    {
      id: "norton-topology",
      topic: "Equivalent circuit",
      difficulty: "Advanced",
      question: "In a Norton equivalent, how is the equivalent resistance connected relative to the ideal current source?",
      options: [
        { id: "a", text: "In parallel with the current source." },
        { id: "b", text: "In series with the current source." },
        { id: "c", text: "In series with the load and disconnected from the source." },
      ],
      correctOptionId: "a",
      explanation: "A Norton model is an ideal current source in parallel with R_N, with the load connected across the same output terminals.",
    },
  ],
  viva: [
    {
      question: "What does Norton's theorem state?",
      answer:
        "Any linear, bilateral two-terminal network can be replaced by a current source I_N in parallel with a resistance R_N, where I_N is the short-circuit current at the terminals and R_N is the resistance seen looking into them with all independent sources set to zero.",
    },
    {
      question: "How is the Norton equivalent obtained from the Thevenin equivalent?",
      answer:
        "By source transformation: R_N = R_th, and I_N = V_th/R_th. The resistance is unchanged; only the source is re-expressed from series voltage to parallel current.",
    },
    {
      question: "Why is a current source shown in parallel with a resistance rather than in series?",
      answer:
        "Because a current source fixes the current through its branch regardless of what is in series with it, so a series element would change nothing. A parallel resistance is what diverts part of the current and gives the source its real, finite behaviour.",
    },
    {
      question: "What is the short-circuit current of a practical voltage source?",
      answer:
        "V/R_internal, where R_internal is its internal resistance. For an ideal source it would be infinite, which is why ideal voltage sources are never shorted and why the measurement is only safe when a series resistance is present.",
    },
    {
      question: "Which equivalent is more convenient, Thevenin or Norton?",
      answer:
        "Whichever matches the form of the rest of the circuit. A series network is easier in Thevenin form; a parallel network, or a source that is naturally a current source such as a photodiode, is easier in Norton form. Converting is one line either way.",
    },
  ],
  contentNotes: [
    "The measurement of I_N assumes the supply's current limit is above 10 mA; if it is set lower, the recorded short-circuit current is the supply's limit, not the network's.",
    "The same resistor values as the Thevenin experiment are used deliberately so the two records can be compared side by side.",
  ],
};

const RC_TRANSIENT: Experiment = {
  slug: "rc-transient-response",
  title: "RC Circuit Transient Response",
  category: "electrical",
  summary:
    "Charge and discharge a capacitor through a resistor, measure the time constant and check the exponential curves against theory.",
  level: "Core",
  keywords: [
    "rc",
    "transient",
    "time constant",
    "capacitor",
    "charging",
    "discharging",
    "exponential",
    "tau",
    "step response",
    "oscilloscope",
  ],
  objectives: [
    "Measure the charging and discharging curves of an RC circuit.",
    "Determine the time constant τ from the curve and compare it with the calculated R × C.",
    "Show that the capacitor reaches about 63.2 % of the supply voltage after one time constant.",
    "Confirm that the capacitor voltage cannot change instantaneously.",
  ],
  apparatus: [
    { name: "Regulated DC power supply", specification: "0–15 V" },
    { name: "Resistor", specification: "10 kΩ, ¼ W" },
    { name: "Capacitor", specification: "100 µF, 25 V electrolytic — observe polarity" },
    { name: "Digital storage oscilloscope", specification: "Two channels, with a square-wave source" },
    { name: "Signal generator", specification: "Square wave, 0.1 Hz – 1 kHz, for the oscilloscope method; choose a period of at least 10τ" },
    { name: "Digital multimeter and stopwatch", specification: "For the slower direct method" },
    { name: "Breadboard and connecting wires" },
  ],
  theory: [
    {
      heading: "What happens at the instant of switching",
      paragraphs: [
        "Before the switch closes, the capacitor is uncharged and its voltage is zero. At the instant it closes, the full supply voltage appears across the resistor, because the capacitor voltage cannot change instantly — charge cannot move in zero time through a resistance.",
        "So the initial current is V_s/R, the largest current in the whole transient. As the capacitor charges, its voltage rises and the voltage across the resistor falls, so the current falls with it. The process is self-limiting, which is why it is exponential rather than linear.",
      ],
    },
    {
      heading: "The time constant",
      paragraphs: [
        "The product τ = RC has units of seconds and sets the speed of the whole process. After one time constant the capacitor has reached 63.2 % of its final value; after two, 86.5 %; after three, 95.0 %; after five, 99.3 %.",
        "That 63.2 % is not arbitrary: it is 1 − e⁻¹. The same constant appears in every first-order system, which is why it is worth recognising rather than memorising per circuit.",
      ],
    },
    {
      heading: "Discharge",
      paragraphs: [
        "With the supply removed and the capacitor allowed to discharge through the same resistor, the voltage decays as e^(−t/τ). After one time constant 36.8 % remains; after five, less than 1 %.",
        "Charging and discharging are the same exponential approached from opposite ends. On an oscilloscope driven by a square wave, the two appear as a repeated rise and fall, which is the easiest way to see both in one capture.",
      ],
    },
    {
      heading: "Practical measurement",
      paragraphs: [
        "A square wave with a period of at least ten time constants gives the capacitor time to settle at both ends, so each edge looks like a clean step response. If the period is too short, the waveform never reaches the rail and the measured time constant is wrong.",
        "With a 10 kΩ resistor and a 100 µF capacitor, τ is about one second — too slow for a comfortable oscilloscope view, so use a square wave of a few hertz, or drop to 1 kΩ and 1 µF for a τ of 1 ms.",
      ],
    },
  ],
  setup: {
    intro:
      "For the slow method, the capacitor charges through the resistor from the supply and discharges through the same resistor when the supply is replaced by a link. For the oscilloscope method, a square-wave generator replaces the supply.",
    connections: [
      { from: "Supply + (or generator output)", to: "10 kΩ resistor" },
      { from: "10 kΩ resistor far end", to: "Capacitor positive terminal" },
      { from: "Capacitor negative terminal", to: "Supply − (common)" },
      {
        from: "Voltmeter",
        to: "Across the capacitor",
        note: "Positive lead to the capacitor's positive terminal.",
      },
      {
        from: "Oscilloscope channel 1",
        to: "Across the capacitor",
        note: "Ground clip to the capacitor's negative terminal.",
      },
      {
        from: "Oscilloscope channel 2",
        to: "Across the resistor",
        note: "Optional: the resistor voltage is proportional to the current, so it shows the current decaying.",
      },
      {
        from: "Discharge link",
        to: "Across the capacitor, for resetting between runs",
        note: "Remove it before starting a run, or the capacitor will never charge.",
      },
    ],
    checks: [
      "Observe the capacitor polarity. Reversed electrolytics can vent.",
      "Confirm the oscilloscope ground clip is on the common side, not on the resistor.",
      "For the slow method, have a stopwatch ready and start it at the same instant the supply is connected.",
    ],
  },
  circuitAnalysis: RC_TRANSIENT_CIRCUIT_ANALYSIS,
  procedure: [
    "Measure the actual resistance and capacitance, since electrolytics are often 20 % away from their marked value.",
    "Calculate the expected time constant τ = RC and write it down before measuring.",
    "Discharge the capacitor completely by connecting the discharge link briefly, then remove it.",
    "Connect the supply and start the stopwatch at the same moment.",
    "Record the capacitor voltage at 0.5 s intervals until it stops changing, or at intervals suited to your τ.",
    "Plot the charging curve with voltage on the y-axis and time on the x-axis.",
    "Read off the time at which the voltage reaches 63.2 % of its final value. That is your measured τ.",
    "Repeat with the oscilloscope and a square-wave input, using a period of at least ten time constants.",
    "For discharge, charge the capacitor fully, disconnect the supply, and connect the resistor directly across it; record the decay the same way.",
    "Compare the measured τ from both methods with the calculated RC.",
  ],
  formulas: [
    {
      expression: "τ = R C",
      caption: "Time constant of a first-order RC circuit",
      variables: [
        { symbol: "τ", meaning: "Time constant", unit: "s" },
        { symbol: "R", meaning: "Resistance", unit: "Ω" },
        { symbol: "C", meaning: "Capacitance", unit: "F" },
      ],
      note: "1 kΩ × 1 µF = 1 ms; 10 kΩ × 100 µF = 1 s. The product is what matters, not either value alone.",
    },
    {
      expression: "V_C(t) = V_s (1 − e^(−t/τ))",
      caption: "Charging from zero",
      variables: [
        { symbol: "V_C(t)", meaning: "Capacitor voltage at time t", unit: "V" },
        { symbol: "V_s", meaning: "Supply voltage", unit: "V" },
        { symbol: "t", meaning: "Time since the step", unit: "s" },
        { symbol: "τ", meaning: "Time constant", unit: "s" },
      ],
    },
    {
      expression: "V_C(t) = V_0 e^(−t/τ)",
      caption: "Discharging from an initial voltage V_0",
      variables: [
        { symbol: "V_0", meaning: "Voltage at the start of the discharge", unit: "V" },
      ],
    },
    {
      expression: "i(t) = (V_s / R) e^(−t/τ)",
      caption: "Current during charging",
      variables: [
        { symbol: "i(t)", meaning: "Current at time t", unit: "A" },
      ],
      note: "The initial current is V_s/R and it decays with the same time constant as the voltage.",
    },
    {
      expression: "t = τ ln( V_s / (V_s − V_target) )",
      caption: "Time to reach a chosen voltage while charging",
      variables: [
        { symbol: "V_target", meaning: "Target capacitor voltage", unit: "V" },
      ],
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: ["R = 10 kΩ", "C = 100 µF", "V_s = 10 V"],
    steps: [
      "τ = RC = 10 000 × 100 × 10⁻⁶ = 1.0 s",
      "At t = τ: V_C = 10 × (1 − e⁻¹) = 10 × 0.6321 = 6.32 V",
      "At t = 3τ = 3 s: V_C = 10 × (1 − e⁻³) = 10 × 0.9502 = 9.50 V",
      "Initial current: i(0) = V_s/R = 10/10 000 = 1 mA",
      "Time to reach 5 V: t = τ ln(10/(10 − 5)) = 1.0 × ln 2 = 0.693 s",
    ],
    answer:
      "τ = 1 s, 6.32 V at one time constant, 9.50 V at three, and 0.693 s to reach half the supply. Compare these with your own curve.",
  },
  observations: [
    {
      caption: "Charging curve",
      columns: [
        { key: "t", label: "Time", unit: "s", placeholder: "0.0" },
        { key: "vc", label: "Capacitor voltage", unit: "V", placeholder: "0.00" },
        { key: "ratio", label: "V_C / V_s", placeholder: "" },
      ],
      rows: 10,
      guidance: [
        "Take the first few readings close together — the curve changes fastest at the start.",
        "The ratio column should read 0.632 at t = τ, whatever the supply voltage.",
        "Record the final settled voltage as V_s; it is what the ratio is measured against.",
      ],
    },
    {
      caption: "Discharging curve",
      columns: [
        { key: "t", label: "Time", unit: "s", placeholder: "0.0" },
        { key: "vc", label: "Capacitor voltage", unit: "V", placeholder: "0.00" },
        { key: "lnratio", label: "ln(V_C / V_0)", placeholder: "" },
      ],
      rows: 8,
      guidance: [
        "A plot of ln(V_C/V_0) against t should be a straight line through the origin with slope −1/τ.",
        "That straight line is the strongest evidence that the decay is exponential rather than something that merely looks curved.",
      ],
    },
  ],
  result: [
    "The saved voltage-time readings should follow an exponential curve during both charging and discharging.",
    "Compare the time constant read from the saved curve with R × C, allowing for component tolerance — typically wide for an electrolytic capacitor.",
    "The saved charging curve can be checked for about 63.2 % of the final change after one time constant, 95 % after three and practical settling after five.",
    "The voltage should remain continuous at switching: from an initially discharged state it starts at zero and does not jump, while current is largest at that moment.",
  ],
  precautions: [
    "Observe capacitor polarity; a reversed electrolytic capacitor can fail violently.",
    "Discharge the capacitor before touching the circuit or changing connections — it holds charge after the supply is removed.",
    "Do not exceed the capacitor's voltage rating.",
    "Use the correct oscilloscope coupling and confirm the ground clip is on the common side.",
    "Electrolytic capacitors have wide tolerance; measure the capacitance or accept a large error in the comparison.",
  ],
  vivaQuiz: [
    {
      id: "rc-time-constant",
      topic: "Time constant",
      difficulty: "Beginner",
      question: "What is the time constant of an ideal first-order RC circuit?",
      options: [
        { id: "a", text: "τ = RC." },
        { id: "b", text: "τ = R/C." },
        { id: "c", text: "τ = 1/(RC)." },
      ],
      correctOptionId: "a",
      explanation: "For a resistor R and capacitor C in a first-order network, the time constant is their product, with units of seconds.",
    },
    {
      id: "rc-charge-at-tau",
      topic: "Capacitor charging",
      difficulty: "Intermediate",
      question: "After one time constant, an initially uncharged capacitor has reached approximately what fraction of its final charging voltage?",
      options: [
        { id: "a", text: "63.2%." },
        { id: "b", text: "36.8%." },
        { id: "c", text: "100% exactly." },
      ],
      correctOptionId: "a",
      explanation: "The charging fraction is 1 − e^(−t/τ); at t = τ this is about 0.632. The voltage approaches its final value asymptotically rather than reaching it exactly at one time constant.",
    },
    {
      id: "rc-resistance-change",
      topic: "Transient response",
      difficulty: "Advanced",
      question: "With C and supply voltage fixed, what happens if the charging resistance R is doubled?",
      options: [
        { id: "a", text: "The time constant doubles and the initial charging current halves." },
        { id: "b", text: "The time constant halves and the initial current doubles." },
        { id: "c", text: "Both time constant and initial current remain unchanged." },
      ],
      correctOptionId: "a",
      explanation: "Since τ = RC it doubles. At the instant of switching, the uncharged capacitor is approximately a short, so I(0) = V_s/R and the initial current halves.",
    },
  ],
  viva: [
    {
      question: "Why can the voltage across a capacitor not change instantaneously?",
      answer:
        "Because a change in voltage requires a change in stored charge, and charge can only move at a finite rate through a resistance — that rate is the current. An instantaneous voltage change would require infinite current, which no real circuit can supply.",
    },
    {
      question: "What is the significance of the time constant?",
      answer:
        "It is the time in which the response reaches 63.2 % of its final change, whether rising or falling. It sets the speed of the whole transient: after five time constants the circuit is within about 1 % of its final state and is treated as settled.",
    },
    {
      question: "What is the initial current when the switch is closed, and why?",
      answer:
        "V_s/R, because at that instant the capacitor is still at zero volts, so the entire supply voltage appears across the resistor. As the capacitor charges, the voltage across the resistor falls and the current decays exponentially.",
    },
    {
      question: "How does the time constant change if the resistance is doubled?",
      answer:
        "It doubles. τ = RC, so the circuit takes twice as long to reach the same fraction of its final value, and the initial current halves because it is V_s/R.",
    },
    {
      question: "Why should the square-wave period be at least ten time constants?",
      answer:
        "So the capacitor reaches its final value at each end of the cycle before the next edge. If the period is shorter, each step starts from a partially charged state and the measured time constant is too small.",
    },
    {
      question: "What happens to the energy stored in the capacitor during discharge?",
      answer:
        "It is dissipated as heat in the resistor. The stored energy is ½CV², and during discharge through a resistance all of it becomes heat; nothing is returned to the supply.",
    },
  ],
  contentNotes: [
    "The 63.2 %, 86.5 %, 95.0 % and 99.3 % figures are exact values of 1 − e^(−t/τ) at 1, 2, 3 and 5 time constants.",
    "Electrolytic capacitor tolerance is commonly −20 %/+80 %, so a measured τ can legitimately differ from the marked RC by a wide margin. Measuring C is more informative than trusting the label.",
    "This experiment is the physical counterpart of the RC timing calculator at /calculator/rc-timing; the calculator computes τ and the charge time from values, and this experiment measures the same quantities.",
  ],
};

const RLC_RESONANCE: Experiment = {
  slug: "rlc-resonance",
  title: "Series and Parallel Resonance",
  category: "electrical",
  summary:
    "Sweep a series RLC circuit through resonance, measure the resonant frequency and bandwidth, and compute the quality factor.",
  level: "Advanced",
  keywords: [
    "resonance",
    "rlc",
    "series resonance",
    "parallel resonance",
    "quality factor",
    "q factor",
    "bandwidth",
    "resonant frequency",
    "selectivity",
    "tuned circuit",
  ],
  objectives: [
    "Measure the frequency response of a series RLC circuit and locate its resonant frequency.",
    "Show that the impedance is minimum and the current maximum at resonance in a series circuit.",
    "Measure the bandwidth between the half-power points and compute the quality factor.",
    "Compare the series and parallel configurations at resonance and explain the difference.",
  ],
  apparatus: [
    { name: "Signal generator", specification: "Sine wave, 100 Hz – 50 kHz" },
    { name: "Inductor", specification: "10 mH, with its DC resistance noted from the datasheet" },
    { name: "Capacitor", specification: "100 nF, low-loss (polyester or polypropylene)" },
    { name: "Resistor", specification: "10 Ω and 100 Ω, ¼ W — these set the Q" },
    { name: "Digital storage oscilloscope", specification: "Two channels, for amplitude and phase" },
    { name: "Digital multimeter", specification: "AC volts, for the amplitude sweep" },
    { name: "Breadboard and connecting wires" },
  ],
  theory: [
    {
      heading: "What resonance is",
      paragraphs: [
        "In a series RLC circuit the inductive reactance rises with frequency and the capacitive reactance falls. At one frequency they are equal in magnitude and opposite in sign, so they cancel completely and the only impedance left is the resistance.",
        "That frequency is the resonant frequency, f₀ = 1/(2π√(LC)). It depends only on L and C — not on R, which sets how sharp the resonance is rather than where it occurs.",
      ],
    },
    {
      heading: "Series resonance",
      paragraphs: [
        "At resonance the impedance is at its minimum and equal to R, so the current is at its maximum, I = V_s/R. The voltages across the inductor and capacitor are equal in magnitude and opposite in phase, so they cancel — but each can individually be far larger than the supply voltage.",
        "That is voltage magnification, and it is why a resonant circuit deserves respect: with Q = 30 and a 1 V source, 30 V appears across the inductor. It is also the principle behind a tuned radio front end, where a small signal at the right frequency produces a large response.",
      ],
    },
    {
      heading: "Quality factor and bandwidth",
      paragraphs: [
        "The quality factor Q measures how selective the circuit is. For a series circuit Q = (1/R)√(L/C), which equals ω₀L/R at resonance. It is also the ratio of the resonant frequency to the bandwidth, and the ratio of the reactive voltage to the supply voltage.",
        "The bandwidth is the frequency range between the two half-power points, where the current falls to 1/√2 of its peak and the power to half. For a high-Q circuit, BW = f₀/Q, so raising R lowers Q and widens the response — a flatter, less selective curve.",
      ],
    },
    {
      heading: "Parallel resonance",
      paragraphs: [
        "In a parallel RLC circuit the roles invert: at resonance the impedance is at its maximum and the total current is at its minimum, because the circulating current between L and C is large while the current drawn from the source is small.",
        "For a practical parallel circuit the resonant frequency is close to 1/(2π√(LC)) when Q is high, and the impedance at resonance is high — approximately L/(CR) for a practical coil. This is the configuration used in oscillator tanks and tuned amplifiers, where a high impedance at one frequency is wanted.",
      ],
    },
  ],
  setup: {
    intro:
      "The generator drives the series RLC combination and the oscilloscope watches the resistor voltage, which is proportional to the current. Keep the generator amplitude constant for the whole sweep.",
    connections: [
      { from: "Generator output", to: "10 Ω resistor" },
      { from: "10 Ω resistor far end", to: "Inductor" },
      { from: "Inductor far end", to: "Capacitor" },
      { from: "Capacitor far end", to: "Generator ground" },
      {
        from: "Oscilloscope channel 1",
        to: "Across the 10 Ω resistor",
        note: "This voltage is proportional to the circuit current — it is the resonance curve.",
      },
      {
        from: "Oscilloscope channel 2",
        to: "Generator output",
        note: "Confirms the drive amplitude stays constant as the frequency changes.",
      },
      {
        from: "For the parallel configuration",
        to: "L and C in parallel, fed through the 10 Ω resistor",
        note: "The series resistor becomes a current-sensing element in the supply line.",
      },
    ],
    checks: [
      "Set the generator to a small amplitude, about 1 V peak, and keep it constant — the resonant voltage across L will be Q times larger.",
      "Check the oscilloscope probes are on ×10 and their grounds are at the same point.",
      "Note the inductor's DC resistance; at resonance it adds directly to R and lowers the measured Q.",
    ],
  },
  procedure: [
    "Measure the actual inductance, capacitance and resistor values if a meter is available; record them.",
    "Calculate the expected resonant frequency from f₀ = 1/(2π√(LC)) before starting.",
    "Connect the series circuit with the 10 Ω resistor and set the generator to about 1 V peak at 1 kHz.",
    "Record the voltage across the resistor, which represents the current, at each frequency step.",
    "Sweep upward in steps, taking finer steps as you approach the predicted f₀.",
    "Locate the frequency at which the resistor voltage peaks — this is the resonant frequency. Confirm that the phase difference between the drive and the current is zero there.",
    "Record the peak value and find the two frequencies at which the response has fallen to 0.707 of the peak; these are the half-power points.",
    "Compute the bandwidth as the difference between those two frequencies, and Q as f₀ divided by the bandwidth.",
    "Repeat the sweep with the 100 Ω resistor and compare the shape of the two curves.",
    "Rebuild as the parallel configuration and repeat: the response should now peak at minimum current and maximum impedance.",
  ],
  formulas: [
    {
      expression: "f₀ = 1 / (2π √(L C))",
      caption: "Resonant frequency",
      variables: [
        { symbol: "f₀", meaning: "Resonant frequency", unit: "Hz" },
        { symbol: "L", meaning: "Inductance", unit: "H" },
        { symbol: "C", meaning: "Capacitance", unit: "F" },
      ],
      note: "Independent of R. R changes the sharpness of the peak, not its position.",
    },
    {
      expression: "X_L = 2π f L   and   X_C = 1 / (2π f C)",
      caption: "Inductive and capacitive reactance",
      variables: [
        { symbol: "X_L", meaning: "Inductive reactance", unit: "Ω" },
        { symbol: "X_C", meaning: "Capacitive reactance", unit: "Ω" },
        { symbol: "f", meaning: "Frequency", unit: "Hz" },
      ],
      note: "At resonance X_L = X_C exactly, and both are equal to √(L/C).",
    },
    {
      expression: "Q = (1/R) √(L/C) = ω₀L / R = f₀ / BW",
      caption: "Quality factor of a series circuit",
      variables: [
        { symbol: "Q", meaning: "Quality factor", unit: "—" },
        { symbol: "R", meaning: "Total series resistance, including the coil's", unit: "Ω" },
        { symbol: "ω₀", meaning: "Angular resonant frequency, 2πf₀", unit: "rad/s" },
        { symbol: "BW", meaning: "Bandwidth", unit: "Hz" },
      ],
    },
    {
      expression: "BW = f₀ / Q = R / (2π L)",
      caption: "Bandwidth between the half-power points",
      variables: [
        { symbol: "BW", meaning: "Bandwidth, f₂ − f₁", unit: "Hz" },
      ],
      note: "Exact for high Q. For low Q the response is asymmetric and the half-power points must be measured rather than calculated.",
    },
    {
      expression: "V_L = V_C = Q × V_s   at resonance",
      caption: "Voltage magnification",
      variables: [
        { symbol: "V_L", meaning: "Voltage across the inductor at resonance", unit: "V" },
        { symbol: "V_C", meaning: "Voltage across the capacitor at resonance", unit: "V" },
        { symbol: "V_s", meaning: "Applied voltage", unit: "V" },
      ],
      note: "Each reactive voltage is Q times the supply while their sum is zero — this is not a paradox, they are in antiphase.",
    },
    {
      expression: "Z_parallel ≈ L / (C R)   at resonance",
      caption: "Dynamic impedance of a practical parallel circuit",
      variables: [
        { symbol: "Z_parallel", meaning: "Impedance at resonance", unit: "Ω" },
        { symbol: "R", meaning: "Coil resistance", unit: "Ω" },
      ],
      note: "A practical approximation for a high-Q coil; an ideal parallel LC has infinite impedance at resonance.",
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: ["L = 10 mH", "C = 100 nF", "R = 10 Ω", "V_s = 1 V peak"],
    steps: [
      "LC = 0.010 × 100 × 10⁻⁹ = 1.0 × 10⁻⁹",
      "√(LC) = 3.162 × 10⁻⁵",
      "f₀ = 1/(2π × 3.162 × 10⁻⁵) = 1/1.987 × 10⁻⁴ = 5033 Hz",
      "Q = (1/R)√(L/C) = (1/10) × √(0.010/1.0 × 10⁻⁷) = 0.1 × 316.2 = 31.6",
      "BW = f₀/Q = 5033/31.6 = 159 Hz",
      "Voltage across L at resonance: V_L = Q × V_s = 31.6 × 1 = 31.6 V",
    ],
    answer:
      "Resonance at about 5.03 kHz with a Q of 31.6 and a bandwidth of about 159 Hz. Note that 31.6 V appears across the inductor from a 1 V source — keep the drive amplitude small and do not touch the components while energised.",
  },
  observations: [
    {
      caption: "Series resonance sweep",
      columns: [
        { key: "f", label: "Frequency", unit: "Hz", placeholder: "1000" },
        { key: "vr", label: "Voltage across R", unit: "V", placeholder: "0.000" },
        { key: "i", label: "Current V_R/R", unit: "mA", placeholder: "0.00" },
        { key: "ratio", label: "I / I_peak", placeholder: "" },
      ],
      rows: 12,
      guidance: [
        "Take coarse steps far from resonance and fine steps near it — the peak is narrow and easy to step over.",
        "The ratio column reaches 1.000 at resonance and 0.707 at each half-power point.",
        "Keep the generator amplitude constant; note it in your record so the current column can be checked.",
      ],
    },
    {
      caption: "Resonance summary for each resistance",
      columns: [
        { key: "r", label: "Series R", unit: "Ω", placeholder: "10" },
        { key: "f0", label: "Measured f₀", unit: "Hz", placeholder: "" },
        { key: "f1", label: "Lower half-power", unit: "Hz", placeholder: "" },
        { key: "f2", label: "Upper half-power", unit: "Hz", placeholder: "" },
        { key: "bw", label: "Bandwidth", unit: "Hz", placeholder: "" },
        { key: "q", label: "Q = f₀/BW", placeholder: "" },
      ],
      rows: 2,
      guidance: [
        "One row for each series resistor, so the effect of R on Q is visible side by side.",
        "The measured Q will be lower than the calculated one because the coil's own resistance adds to R.",
      ],
    },
  ],
  result: [
    "The series readings should show a current maximum near resonance, where the reactances cancel and the impedance approaches the total series resistance.",
    "Compare the resonant frequency read from the saved sweep with 1/(2π√(LC)), allowing for component tolerance.",
    "The two saved resistance sweeps should show lower Q and wider bandwidth at the higher resistance, without an ideal shift in resonant frequency.",
    "In the parallel configuration, the saved measurements should show maximum impedance and minimum source current near resonance.",
  ],
  precautions: [
    "The voltage across the inductor or capacitor at resonance can be many times the source voltage. Keep the drive amplitude small and never touch the circuit while it is energised.",
    "Do not exceed the capacitor's voltage rating — with Q = 30, a 1 V drive produces 30 V across it.",
    "Use a low-loss capacitor; an electrolytic has enough series resistance to spoil the measurement entirely.",
    "Note the inductor's DC resistance and include it in R, or the calculated Q will not match the measured value.",
    "Switch the generator off before rewiring, and keep the oscilloscope grounds on the common point.",
  ],
  vivaQuiz: [
    {
      id: "rlc-resonance-condition",
      topic: "Resonance",
      difficulty: "Beginner",
      question: "What condition defines resonance in an ideal series RLC circuit?",
      options: [
        { id: "a", text: "The inductive and capacitive reactances are equal in magnitude." },
        { id: "b", text: "The resistance is equal to the inductance." },
        { id: "c", text: "The capacitor voltage is always zero." },
      ],
      correctOptionId: "a",
      explanation: "At resonance X_L = X_C, so the net reactance cancels and the ideal series impedance is purely resistive.",
    },
    {
      id: "rlc-series-current",
      topic: "Series resonance",
      difficulty: "Intermediate",
      question: "At series resonance with a fixed sinusoidal source, what happens to circuit impedance and source current?",
      options: [
        { id: "a", text: "Impedance is minimum and current is maximum." },
        { id: "b", text: "Impedance is maximum and current is minimum." },
        { id: "c", text: "Both impedance and current become zero." },
      ],
      correctOptionId: "a",
      explanation: "At series resonance the reactances cancel, leaving approximately R; this is the minimum impedance and therefore the maximum current for a fixed source voltage.",
    },
    {
      id: "rlc-resistance-bandwidth",
      topic: "Quality factor and bandwidth",
      difficulty: "Advanced",
      question: "For an ideal series RLC circuit, what is the effect of increasing series resistance while L and C remain fixed?",
      options: [
        { id: "a", text: "It lowers Q and widens bandwidth, while the ideal resonant frequency stays the same." },
        { id: "b", text: "It raises Q and narrows bandwidth, while the resonant frequency doubles." },
        { id: "c", text: "It has no effect on bandwidth or Q." },
      ],
      correctOptionId: "a",
      explanation: "For a series RLC circuit, higher R increases bandwidth and lowers Q. The ideal resonant frequency depends on L and C, not R.",
    },
  ],
  viva: [
    {
      question: "What is resonance in a series RLC circuit?",
      answer:
        "The condition in which the inductive and capacitive reactances are equal in magnitude, so they cancel and the impedance is purely resistive and at its minimum. The current is then in phase with the applied voltage and at its maximum.",
    },
    {
      question: "Why does the resonant frequency not depend on R?",
      answer:
        "Because resonance is defined by X_L = X_C, and that condition involves only L, C and frequency. R appears in neither reactance, so it cannot move the frequency — it only changes the height and width of the response.",
    },
    {
      question: "What is the quality factor, and what does a high Q mean physically?",
      answer:
        "Q is the ratio of stored energy to energy lost per cycle, and numerically f₀/BW for a series circuit. A high Q means a narrow, sharp response and large voltage magnification across the reactive elements — a highly selective circuit.",
    },
    {
      question: "How can the voltage across the inductor exceed the supply voltage?",
      answer:
        "At resonance the inductor and capacitor voltages are each Q times the supply but are 180° out of phase, so they cancel when added. Their individual magnitudes can be much larger than the supply because they exchange energy between each other rather than with the source.",
    },
    {
      question: "What happens to the bandwidth if the resistance is increased?",
      answer:
        "It increases. BW = R/(2πL), so raising R widens the bandwidth and lowers Q, giving a flatter, less selective response. The resonant frequency itself stays where it was.",
    },
    {
      question: "How does a parallel resonant circuit differ from a series one?",
      answer:
        "At resonance the parallel circuit presents maximum impedance and draws minimum current from the source, while a large current circulates between L and C. The series circuit presents minimum impedance and draws maximum current. Both have the same resonant frequency formula for high Q.",
    },
  ],
  contentNotes: [
    "The example assumes an ideal inductor with zero resistance. A real 10 mH coil typically has tens of ohms of winding resistance, which adds directly to R and lowers Q substantially — expect a measured Q well below the calculated value.",
    "The approximation BW = f₀/Q and the parallel dynamic impedance L/(CR) are high-Q approximations; at Q below about 10 the response is asymmetric and must be measured rather than calculated.",
    "The component values chosen give a resonant frequency near 5 kHz, comfortably inside the audio range of a bench generator. Substitute values will change f₀ as 1/√(LC).",
  ],
};

export const ELECTRICAL_EXPERIMENTS: readonly Experiment[] = [
  KIRCHHOFF_LAWS,
  THEVENIN_THEOREM,
  NORTON_THEOREM,
  RC_TRANSIENT,
  RLC_RESONANCE,
];
