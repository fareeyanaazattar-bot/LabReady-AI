import type { Circuit } from "./types";

/**
 * Basic electrical circuits.
 *
 * These are the circuits a first-year lab actually builds: a loop, a parallel
 * pair, a divider, an RC charge curve and an RL transient. Each one is drawn
 * with IEC-style symbol conventions (resistors as rectangles, which is the
 * IS/IEC form), and each `assumptions` list names the idealisations the numbers
 * depend on.
 */

export const BASIC_CIRCUITS: readonly Circuit[] = [
  {
    slug: "series-circuit",
    title: "Simple DC Series Circuit",
    category: "basic",
    summary:
      "One loop, one current, and a supply voltage shared between the resistors in proportion to their values.",
    application:
      "LED strings, fuse-and-load chains, and any circuit where the same current must pass through every element.",
    keywords: ["series", "loop", "kvl", "voltage drop", "dc", "current"],
    objectives: [
      "Trace a single closed loop and identify that the current is the same at every point in it.",
      "Apply Kirchhoff's voltage law to show that the drops add up to the supply.",
      "Predict how changing one resistor redistributes the voltage across the rest.",
    ],
    diagram: {
      caption:
        "A 12 V source driving R₁ and R₂ in a single loop, with the ammeter in series and the voltmeter across R₂.",
      showsCurrent: true,
      note: "Conventional current leaves the positive terminal, so it flows clockwise in this drawing.",
    },
    components: [
      {
        id: "source",
        symbol: "V_S",
        name: "DC voltage source",
        role: "Establishes the potential difference that drives the loop.",
        characteristic:
          "An ideal source holds its terminal voltage whatever current is drawn; a real supply has an internal resistance and a current limit.",
        here: "Sets the total voltage that R₁ and R₂ divide between them.",
      },
      {
        id: "r1",
        symbol: "R₁",
        name: "Resistor 1",
        role: "Converts electrical energy into heat, dropping a voltage I × R₁.",
        characteristic: "Fixed resistance with a power rating that must not be exceeded.",
        here: "Takes the larger share of the supply when it is the larger resistance.",
      },
      {
        id: "r2",
        symbol: "R₂",
        name: "Resistor 2",
        role: "The second load in the same current path.",
        characteristic: "Fixed resistance with its own tolerance, typically ±1 % or ±5 %.",
        here: "The voltmeter across it reads V₂ = I × R₂, the quantity usually plotted in the record.",
      },
      {
        id: "ammeter",
        symbol: "A",
        name: "Ammeter",
        role: "Measures current, so it must be in series with the current it measures.",
        characteristic: "Low internal resistance, ideally zero, so it does not disturb the loop.",
        here: "Reads the one current that every element in this loop shares.",
      },
      {
        id: "voltmeter",
        symbol: "V",
        name: "Voltmeter",
        role: "Measures potential difference across a component, so it is connected in parallel with it.",
        characteristic: "High internal resistance, ideally infinite, so it draws negligible current.",
        here: "Reads the drop across R₂ without changing the loop current.",
      },
    ],
    working: [
      {
        title: "The loop closes",
        detail:
          "Closing the switch completes the path from the positive terminal through R₁, R₂ and the ammeter back to the negative terminal.",
      },
      {
        title: "One current everywhere",
        detail:
          "There is no alternative path, so charge cannot accumulate anywhere: the current is identical in the source, both resistors and the meter.",
      },
      {
        title: "The supply is shared",
        detail:
          "Each resistor drops I × R, and the two drops together equal the supply voltage. The larger resistor drops the larger share.",
      },
      {
        title: "Total resistance sets the current",
        detail:
          "Adding a resistor in series raises the total resistance and lowers the current, which is why a loose connection dims a whole string of lamps.",
      },
    ],
    formulas: [
      {
        expression: "R_eq = R₁ + R₂",
        caption: "Resistances in series add, because the same current passes through each one.",
        variables: [
          { symbol: "R_eq", meaning: "Total loop resistance", unit: "Ω" },
          { symbol: "R₁, R₂", meaning: "Individual resistances", unit: "Ω" },
        ],
        assumptions: "The resistors are ideal and their values do not drift with temperature.",
      },
      {
        expression: "I = V_S / R_eq",
        caption: "Ohm's law applied to the whole loop.",
        variables: [
          { symbol: "I", meaning: "Loop current, the same at every point", unit: "A" },
          { symbol: "V_S", meaning: "Supply voltage", unit: "V" },
        ],
      },
      {
        expression: "V₁ = I R₁,   V₂ = I R₂",
        caption: "Each drop is proportional to that resistor's share of the total resistance.",
        variables: [
          { symbol: "V₁, V₂", meaning: "Voltage across each resistor", unit: "V" },
        ],
      },
      {
        expression: "V_S = V₁ + V₂",
        caption: "Kirchhoff's voltage law: the sum of the drops round a closed loop equals the supply.",
        variables: [{ symbol: "V_S", meaning: "Supply voltage", unit: "V" }],
      },
      {
        expression: "P = V_S I = I² R_eq",
        caption: "Total power delivered, which is also the sum of the power in each resistor.",
        variables: [{ symbol: "P", meaning: "Total power", unit: "W" }],
      },
    ],
    assumptions: [
      "The source is ideal: zero internal resistance and no current limit.",
      "Connecting wires and the ammeter have zero resistance.",
      "Resistance is constant, so the current does not depend on how long the circuit has been on.",
    ],
    applications: [
      "LED strings with a single current-limiting resistor chain.",
      "Fuses in series with a load, where the same current must pass through the fuse.",
      "Multi-range meters, which switch resistors into series to change the range.",
    ],
    mistakes: [
      "Connecting the ammeter in parallel with a resistor. Its low resistance then becomes a short circuit and usually blows the meter's fuse.",
      "Assuming the current is 'used up' as it passes through each resistor. The current is the same before and after every element; it is the voltage that is divided.",
      "Ignoring the ammeter's own resistance when the loop resistances are small.",
      "Reporting a voltmeter reading across two resistors as if it were one of the individual drops.",
    ],
    quiz: [
      {
        question:
          "A 12 V supply drives R₁ = 100 Ω and R₂ = 220 Ω in series. What is the loop current?",
        options: ["37.5 mA", "54.5 mA", "120 mA", "12 mA"],
        correctIndex: 0,
        explanation:
          "R_eq = 100 + 220 = 320 Ω, so I = 12 ÷ 320 = 37.5 mA. The same current flows through both resistors.",
      },
      {
        question: "In a series loop, which quantity is the same at every point?",
        options: [
          "The current",
          "The voltage",
          "The power dissipated",
          "The resistance",
        ],
        correctIndex: 0,
        explanation:
          "There is only one path, so the same charge passes each point per second. Voltages and powers differ per component; the current does not.",
      },
      {
        question: "R₂ is removed so the loop is broken. What does the ammeter read?",
        options: ["Zero", "The same current", "Double the current", "The supply voltage"],
        correctIndex: 0,
        explanation:
          "An open circuit has infinite resistance, so no current flows. The source voltage still appears across the break, which is why an open series circuit can be found by looking for the full supply voltage across one gap.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "resistance", "behaviour", "principle"],
      inputOutput: {
        inputLabel: "Source",
        outputLabel: "Resistive loop",
        inputParts: ["source"],
        outputParts: ["r1", "r2"],
        note: "The source drives one series path. The current is shared by both resistors, while the supply voltage is divided between them.",
      },
      currentNote:
        "There is one path, so the same current flows at every point in the loop — through R₁, through R₂ and through the ammeter. The ammeter reads that one value wherever it is placed in the loop.",
      behaviour: [
        {
          partId: "source",
          state: "Driving the loop",
          detail:
            "Holds a fixed potential difference across its terminals, which is what pushes charge around the loop.",
        },
        {
          partId: "r1",
          state: "Dropping I × R₁",
          detail:
            "The potential falls by I × R₁ from one end to the other. That loss is heating, not current being used up.",
        },
        {
          partId: "r2",
          state: "Dropping I × R₂",
          detail:
            "The second drop in the same current path. The larger resistor always takes the larger share of the supply.",
        },
        {
          partId: "ammeter",
          state: "Carrying the loop current",
          detail:
            "In series, so it must pass the whole current. A real ammeter adds a small resistance and therefore a small error.",
        },
        {
          partId: "voltmeter",
          state: "Reading a difference",
          detail:
            "Connected across R₂, so it reads the potential difference between those two points. Nothing flows through it in the ideal case.",
        },
      ],
    },
    explore: {
      solver: "series",
      title: "Change the supply and the resistors",
      description:
        "The loop current and both voltage drops are recomputed from Ohm's law and KVL as you move each control.",
      fields: [
        { key: "supply", label: "Supply voltage", symbol: "V_S", unit: "V", min: 1, max: 24, step: 1, defaultValue: 12 },
        { key: "r1", label: "Resistor 1", symbol: "R₁", unit: "Ω", min: 10, max: 1000, step: 10, defaultValue: 100 },
        { key: "r2", label: "Resistor 2", symbol: "R₂", unit: "Ω", min: 10, max: 1000, step: 10, defaultValue: 220 },
      ],
      note: "Ideal source, ideal meters. Watch V₁ + V₂ stay equal to the supply as you move either resistor.",
    },
    contentNotes: [
      "Symbol convention: resistors are drawn as IEC rectangles (IS 10182 / IEC 60617) rather than ANSI zigzags. Both are in use in Indian textbooks; this module picks one and keeps it everywhere.",
      "A real experiment would also record the ammeter's burden voltage; the model here omits it deliberately and says so.",
    ],
  },

  {
    slug: "parallel-circuit",
    title: "DC Parallel Circuit",
    category: "basic",
    summary:
      "Branches share one supply voltage and split the current, so the equivalent resistance is lower than any single branch.",
    application:
      "Household wiring, where every appliance sees the full supply voltage and can be switched independently.",
    keywords: ["parallel", "branches", "kcl", "equivalent resistance", "shunt"],
    objectives: [
      "Explain why every parallel branch has the same voltage across it.",
      "Compute the equivalent resistance of two parallel branches.",
      "Apply Kirchhoff's current law to show that the branch currents sum to the supply current.",
    ],
    diagram: {
      caption:
        "R₁ and R₂ connected across the same 12 V supply. Each branch carries its own current; the supply carries the sum.",
      showsCurrent: true,
      note: "The two junction dots are the same electrical node — every point on the top wire is at one potential.",
    },
    components: [
      {
        id: "source",
        symbol: "V_S",
        name: "DC voltage source",
        role: "Holds one terminal pair at a fixed potential difference.",
        characteristic: "Supplies whatever current the branches demand, up to its rating.",
        here: "Both branches are connected directly across it, so both see the full supply voltage.",
      },
      {
        id: "r1",
        symbol: "R₁",
        name: "Branch resistor 1",
        role: "One current path between the two nodes.",
        characteristic: "Its current is set only by the supply voltage and its own resistance.",
        here: "Draws I₁ = V_S / R₁, independent of what R₂ is doing.",
      },
      {
        id: "r2",
        symbol: "R₂",
        name: "Branch resistor 2",
        role: "A second, independent current path.",
        characteristic: "Its current is likewise set by V_S and its own value.",
        here: "Draws I₂ = V_S / R₂. Changing R₁ does not change I₂.",
      },
      {
        id: "ammeter",
        symbol: "A",
        name: "Ammeter",
        role: "Measures the total supply current when placed in the common lead.",
        characteristic: "Must be in series with the current it measures.",
        here: "Reads I₁ + I₂, the sum of the branch currents.",
      },
    ],
    working: [
      {
        title: "One voltage, two paths",
        detail:
          "Both branches are connected to the same two nodes, so the potential difference across each is the supply voltage.",
      },
      {
        title: "Each branch obeys its own Ohm's law",
        detail:
          "I₁ = V_S / R₁ and I₂ = V_S / R₂. Neither branch 'knows' about the other: changing R₂ leaves I₁ untouched.",
      },
      {
        title: "The currents recombine",
        detail:
          "The supply provides the sum of the branch currents, because charge is conserved at each junction.",
      },
      {
        title: "Adding a branch lowers the resistance",
        detail:
          "Every extra path makes it easier for current to flow, so R_eq falls below the smallest branch resistance. This is the opposite of the series rule.",
      },
    ],
    formulas: [
      {
        expression: "1 / R_eq = 1/R₁ + 1/R₂",
        caption: "Conductances add in parallel, because each branch is an independent path.",
        variables: [
          { symbol: "R_eq", meaning: "Equivalent resistance", unit: "Ω" },
          { symbol: "R₁, R₂", meaning: "Branch resistances", unit: "Ω" },
        ],
      },
      {
        expression: "R_eq = R₁ R₂ / (R₁ + R₂)",
        caption: "The two-branch form of the same rule, convenient when there are only two resistors.",
        variables: [{ symbol: "R_eq", meaning: "Equivalent resistance", unit: "Ω" }],
      },
      {
        expression: "I₁ = V_S / R₁,   I₂ = V_S / R₂",
        caption: "Each branch current depends only on the supply and that branch's resistance.",
        variables: [{ symbol: "V_S", meaning: "Supply voltage, common to both branches", unit: "V" }],
      },
      {
        expression: "I_total = I₁ + I₂",
        caption: "Kirchhoff's current law at either junction.",
        variables: [{ symbol: "I_total", meaning: "Current supplied by the source", unit: "A" }],
      },
    ],
    assumptions: [
      "The source is ideal and holds its voltage as the total current changes.",
      "The connecting wires are ideal, so both branches see exactly the source voltage.",
      "Each resistor is independent: no heating effect couples one branch to the other.",
    ],
    applications: [
      "Domestic and laboratory ring mains, so each socket gets the full supply voltage.",
      "Current shunts in ammeters, placed in parallel with the movement to extend its range.",
      "Load sharing between power supplies or battery cells.",
    ],
    mistakes: [
      "Adding parallel resistances arithmetically (100 Ω ∥ 100 Ω is 50 Ω, not 200 Ω).",
      "Expecting the equivalent resistance to be larger than the branches. It is always smaller than the smallest branch.",
      "Measuring branch current with the meter placed across the branch instead of in series with it.",
      "Forgetting that removing one parallel branch increases the total resistance and therefore lowers the supply current.",
    ],
    quiz: [
      {
        question: "Two 100 Ω resistors are connected in parallel. What is the equivalent resistance?",
        options: ["50 Ω", "100 Ω", "200 Ω", "25 Ω"],
        correctIndex: 0,
        explanation:
          "1/R_eq = 1/100 + 1/100 = 2/100, so R_eq = 50 Ω. Two equal resistors in parallel always give half the value.",
      },
      {
        question: "In a parallel circuit, which quantity is common to all branches?",
        options: [
          "The voltage",
          "The current",
          "The power",
          "The resistance",
        ],
        correctIndex: 0,
        explanation:
          "Both branches are connected to the same two nodes, so the potential difference across them is identical. The currents differ according to each branch's resistance.",
      },
      {
        question: "A third branch is added in parallel. What happens to the total supply current?",
        options: [
          "It increases",
          "It decreases",
          "It stays the same",
          "It becomes zero",
        ],
        correctIndex: 0,
        explanation:
          "The new path carries additional current at the same voltage, so the supply must deliver more. That is equivalent to saying R_eq has fallen.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "resistance", "behaviour", "principle"],
      inputOutput: {
        inputLabel: "Source",
        outputLabel: "Parallel branches",
        inputParts: ["source"],
        outputParts: ["r1", "r2"],
        note: "The source voltage appears across both branches. Each branch draws its own current, and the source supplies their sum.",
      },
      currentNote:
        "The current splits at the top node and recombines at the bottom one. More of it takes the smaller resistance, so the branches do not share it equally — and the ammeter in the supply line reads the sum, not a branch current.",
      behaviour: [
        {
          partId: "source",
          state: "Driving both branches",
          detail:
            "Supplies the total current, which is the sum of the two branch currents.",
        },
        {
          partId: "r1",
          state: "Carrying I₁",
          detail:
            "Sees the full supply voltage across itself, because both branches are connected to the same two nodes.",
        },
        {
          partId: "r2",
          state: "Carrying I₂",
          detail:
            "Also sees the full supply voltage. Its current depends only on its own resistance, not on R₁.",
        },
        {
          partId: "ammeter",
          state: "Reading the total",
          detail:
            "Placed in the supply line, so it reads I₁ + I₂. Moving it into one branch would read only that branch.",
        },
      ],
    },
    explore: {
      solver: "parallel",
      title: "Explore the branches",
      description:
        "The equivalent resistance, total current and both branch currents are recomputed from the parallel rule and KCL.",
      fields: [
        { key: "supply", label: "Supply voltage", symbol: "V_S", unit: "V", min: 1, max: 24, step: 1, defaultValue: 12 },
        { key: "r1", label: "Branch resistor 1", symbol: "R₁", unit: "Ω", min: 10, max: 1000, step: 10, defaultValue: 100 },
        { key: "r2", label: "Branch resistor 2", symbol: "R₂", unit: "Ω", min: 10, max: 1000, step: 10, defaultValue: 220 },
      ],
      note: "Ideal source. Note that R_eq stays below the smaller of the two resistances however you set them.",
    },
    contentNotes: [
      "The circuit is drawn with junction dots at both nodes; a drawing without them would be ambiguous about whether the wires merely cross.",
    ],
  },

  {
    slug: "series-parallel-circuit",
    title: "Series-Parallel Resistor Circuit",
    category: "basic",
    summary:
      "A series resistor feeding a parallel pair: reduce the pair first, then treat it as one resistor in series.",
    application:
      "Voltage droppers, bias networks and any circuit that has to give one branch a lower voltage than another.",
    keywords: ["series parallel", "network", "reduction", "divider", "branch current"],
    objectives: [
      "Reduce a mixed network to a single equivalent resistance in the right order.",
      "Find the total current, then work backwards to the branch currents.",
      "Check the answer against KVL and KCL rather than trusting the arithmetic.",
    ],
    diagram: {
      caption:
        "R₁ in series with the parallel pair R₂ ∥ R₃. The whole supply current passes through R₁, then splits between R₂ and R₃.",
      showsCurrent: true,
    },
    topology: {
      nodes: [
        { id: "source-positive", label: "Supply +", kind: "source-positive" },
        { id: "node-a", label: "Branch junction A", kind: "junction" },
        { id: "source-negative", label: "Supply −", kind: "source-negative" },
      ],
      edges: [
        { id: "source-edge", componentId: "source", from: "source-positive", to: "source-negative", direction: "reverse" },
        { id: "r1-edge", componentId: "r1", from: "source-positive", to: "node-a", direction: "forward" },
        { id: "r2-edge", componentId: "r2", from: "node-a", to: "source-negative", direction: "forward" },
        { id: "r3-edge", componentId: "r3", from: "node-a", to: "source-negative", direction: "forward" },
      ],
      terminals: [
        { id: "input", nodeId: "source-positive", label: "Supply positive" },
        { id: "common", nodeId: "source-negative", label: "Supply negative / common" },
      ],
      currentPaths: [
        { id: "r1-r2", label: "Supply → R₁ → R₂ → return", edgeIds: ["r1-edge", "r2-edge"] },
        { id: "r1-r3", label: "Supply → R₁ → R₃ → return", edgeIds: ["r1-edge", "r3-edge"] },
      ],
      voltageReferences: [
        { id: "vs", label: "V_S", positiveNode: "source-positive", negativeNode: "source-negative" },
        { id: "va", label: "V_A", positiveNode: "node-a", negativeNode: "source-negative" },
      ],
      validationNote: "Series resistor R₁ feeds one junction; R₂ and R₃ are separate parallel branches to the common rail.",
    },
    components: [
      {
        id: "source",
        symbol: "V_S",
        name: "DC voltage source",
        role: "Supplies the whole network.",
        characteristic: "Ideal, with no internal resistance.",
        here: "Delivers the total current, which is also the current through R₁.",
      },
      {
        id: "r1",
        symbol: "R₁",
        name: "Series resistor",
        role: "Carries the entire network current and drops a voltage before the split.",
        characteristic: "Its current is the sum of the branch currents.",
        here: "Sets how much voltage is left for the parallel pair, so it acts as a dropper.",
      },
      {
        id: "r2",
        symbol: "R₂",
        name: "Parallel branch 1",
        role: "One of two paths sharing the voltage left after R₁.",
        characteristic: "Takes a share of the pair's current in inverse proportion to its resistance.",
        here: "The smaller of R₂ and R₃ takes the larger branch current.",
      },
      {
        id: "r3",
        symbol: "R₃",
        name: "Parallel branch 2",
        role: "The second path across the pair.",
        characteristic: "Same voltage as R₂, different current.",
        here: "Completes the parallel pair; removing it would change the whole network's resistance.",
      },
    ],
    working: [
      {
        title: "Find the innermost parallel pair",
        detail:
          "R₂ and R₃ are across the same two nodes, so they reduce to R₂₃ = R₂R₃ / (R₂ + R₃).",
      },
      {
        title: "Add the series element",
        detail:
          "That single equivalent resistor is in series with R₁, so R_eq = R₁ + R₂₃ and the supply current is I = V_S / R_eq.",
      },
      {
        title: "Work back to the pair's voltage",
        detail:
          "The current through R₁ is the total current, so the voltage left across the pair is V₂₃ = I × R₂₃, and across R₁ it is V₁ = I × R₁.",
      },
      {
        title: "Split the current",
        detail:
          "I₂ = V₂₃ / R₂ and I₃ = V₂₃ / R₃. They must add back to I — that is the KCL check on the whole calculation.",
      },
    ],
    formulas: [
      {
        expression: "R₂₃ = R₂ R₃ / (R₂ + R₃)",
        caption: "Reduce the parallel pair first.",
        variables: [{ symbol: "R₂₃", meaning: "Equivalent of the parallel pair", unit: "Ω" }],
      },
      {
        expression: "R_eq = R₁ + R₂₃",
        caption: "Then the pair is simply in series with R₁.",
        variables: [{ symbol: "R_eq", meaning: "Whole-network equivalent", unit: "Ω" }],
      },
      {
        expression: "I = V_S / R_eq",
        caption: "Total current, which is also the current through R₁.",
        variables: [{ symbol: "I", meaning: "Total current", unit: "A" }],
      },
      {
        expression: "V₂₃ = I R₂₃,   I₂ = V₂₃/R₂,   I₃ = V₂₃/R₃",
        caption: "Work backwards from the total current to the branch currents.",
        variables: [{ symbol: "V₂₃", meaning: "Voltage across the pair", unit: "V" }],
      },
    ],
    assumptions: [
      "The parallel pair shares one node at each end, with no resistance in the joining wires.",
      "Resistors are ideal and constant.",
    ],
    applications: [
      "Ladder networks used to derive several fractions of one supply.",
      "Transistor bias networks, where a divider is loaded by the base.",
      "Attenuator pads in measurement equipment.",
    ],
    mistakes: [
      "Adding R₁ + R₂ + R₃ directly. The pair must be reduced before it is added to the series element.",
      "Assuming the current splits equally. It splits in inverse proportion to resistance, so the smaller resistor carries more.",
      "Forgetting that the voltage across the pair is not the supply voltage once R₁ is present.",
      "Reducing in the wrong order: R₁ ∥ R₂ first would describe a different circuit entirely.",
    ],
    quiz: [
      {
        question:
          "R₁ = 100 Ω in series with a pair R₂ = R₃ = 200 Ω. What is the equivalent resistance?",
        options: ["200 Ω", "400 Ω", "300 Ω", "133 Ω"],
        correctIndex: 0,
        explanation:
          "R₂₃ = (200 × 200) ÷ 400 = 100 Ω, then R_eq = 100 + 100 = 200 Ω.",
      },
      {
        question: "Which current is the largest in this circuit?",
        options: [
          "The total current through R₁",
          "The current through R₂",
          "The current through R₃",
          "They are all equal",
        ],
        correctIndex: 0,
        explanation:
          "The whole current passes through R₁ and then splits, so the current in R₁ is the sum of the two branch currents and therefore the largest.",
      },
      {
        question: "How do you check the branch currents are right?",
        options: [
          "They add up to the total current",
          "They are always equal",
          "They add up to the supply voltage",
          "They multiply to the total current",
        ],
        correctIndex: 0,
        explanation:
          "Kirchhoff's current law at the junction: whatever enters must leave. I₂ + I₃ must equal the total current through R₁.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "resistance", "behaviour", "principle"],
      inputOutput: {
        inputLabel: "Input voltage V_in",
        outputLabel: "Divider tap V_out",
        inputParts: ["source", "r1"],
        outputParts: ["r2"],
        note: "The two resistors divide the input; the output is measured from their junction to the return rail.",
      },
      currentNote:
        "R₁ carries the whole current, which then splits between R₂ and R₃. The two branch currents are only equal when R₂ and R₃ are equal, and together they add back to the current in R₁.",
      behaviour: [
        {
          partId: "source",
          state: "Driving the network",
          detail: "Supplies one current, which the network then divides.",
        },
        {
          partId: "r1",
          state: "Carrying the total",
          detail:
            "In series with everything else, so every branch current passes through it. It sets the current the pair can draw.",
        },
        {
          partId: "r2",
          state: "Sharing the current",
          detail:
            "Takes the larger share of the pair current when it is the smaller of the two resistances.",
        },
        {
          partId: "r3",
          state: "Sharing the current",
          detail:
            "The other branch. Its voltage is identical to R₂'s because they share both nodes.",
        },
      ],
    },
    explore: {
      solver: "series-parallel",
      title: "Explore the mixed network",
      description:
        "Reduce the pair, add the series element, then split the current — the same four steps the working shows.",
      fields: [
        { key: "supply", label: "Supply voltage", symbol: "V_S", unit: "V", min: 1, max: 24, step: 1, defaultValue: 12 },
        { key: "r1", label: "Series resistor", symbol: "R₁", unit: "Ω", min: 10, max: 1000, step: 10, defaultValue: 100 },
        { key: "r2", label: "Parallel branch 1", symbol: "R₂", unit: "Ω", min: 10, max: 5000, step: 10, defaultValue: 1000 },
        { key: "r3", label: "Parallel branch 2", symbol: "R₃", unit: "Ω", min: 10, max: 5000, step: 10, defaultValue: 1500 },
      ],
      note: "Ideal source and ideal nodes. Check that I₂ + I₃ equals the total current for every setting.",
    },
    contentNotes: [
      "Only one topology is modelled here: one series element feeding a two-branch parallel pair. Wider ladders would need their own reduction order.",
    ],
  },

  {
    slug: "voltage-divider-circuit",
    title: "Voltage Divider",
    category: "basic",
    summary:
      "Two resistors across one supply tap off a fixed fraction of it — exactly as long as nothing draws current from the tap.",
    application:
      "Reference voltages, sensor scaling, and setting the operating point of a transistor base.",
    keywords: ["divider", "potentiometer", "tap", "vout", "ratio"],
    objectives: [
      "Derive V_out = V_in × R₂/(R₁+R₂) from Ohm's law.",
      "Predict how the output moves when either resistor changes.",
      "Explain why the output falls when a load is connected.",
    ],
    diagram: {
      caption:
        "V_in across the R₁–R₂ chain; V_out is measured across the lower resistor R₂, with no load attached.",
      showsCurrent: true,
      note: "The divider is drawn unloaded. Every number in this module assumes that.",
    },
    components: [
      {
        id: "source",
        symbol: "V_in",
        name: "Input supply",
        role: "The voltage being divided.",
        characteristic: "Ideal, so it does not sag as the divider draws current.",
        here: "Sets the full range available at the tap.",
      },
      {
        id: "r1",
        symbol: "R₁",
        name: "Upper resistor",
        role: "Drops the part of the supply that does not reach the output.",
        characteristic: "Larger R₁ means a larger drop and a lower V_out.",
        here: "Sets the top of the divider ratio together with R₂.",
      },
      {
        id: "r2",
        symbol: "R₂",
        name: "Lower resistor",
        role: "The resistor the output is taken across.",
        characteristic: "Larger R₂ means more of the supply appears at V_out.",
        here: "Directly determines V_out, which is why the formula has R₂ on top.",
      },
    ],
    working: [
      {
        title: "One current through both",
        detail:
          "With nothing connected to the tap, the same current flows through R₁ and R₂: I = V_in / (R₁ + R₂).",
      },
      {
        title: "The output is one drop",
        detail:
          "V_out is simply the voltage across R₂, so V_out = I × R₂ = V_in × R₂/(R₁ + R₂).",
      },
      {
        title: "The ratio is what matters",
        detail:
          "Only the ratio R₂/(R₁+R₂) sets the output. Doubling both resistors keeps the voltage and halves the current drawn from the supply.",
      },
      {
        title: "A load changes everything",
        detail:
          "Connecting a load puts it in parallel with R₂, lowering the effective lower resistance and therefore lowering V_out. That is the divider's central practical limitation.",
      },
    ],
    formulas: [
      {
        expression: "V_out = V_in × R₂ / (R₁ + R₂)",
        caption: "The divider equation, valid for an unloaded output.",
        variables: [
          { symbol: "V_out", meaning: "Voltage at the tap", unit: "V" },
          { symbol: "V_in", meaning: "Supply voltage across the chain", unit: "V" },
          { symbol: "R₁, R₂", meaning: "Upper and lower resistances", unit: "Ω" },
        ],
        assumptions: "No current leaves the tap.",
      },
      {
        expression: "I = V_in / (R₁ + R₂)",
        caption: "The divider current, which also sets how stiff the output is.",
        variables: [{ symbol: "I", meaning: "Current through the chain", unit: "A" }],
      },
      {
        expression: "P_total = V_in × I",
        caption: "Power dissipated in the divider itself — a real cost of a low-resistance divider.",
        variables: [{ symbol: "P_total", meaning: "Total power in both resistors", unit: "W" }],
      },
    ],
    assumptions: [
      "The output is unloaded. With a load R_L, the lower leg becomes R₂ ∥ R_L and the output drops.",
      "The source is ideal and does not sag as the divider current changes.",
      "Resistor tolerances are ignored; in practice the output inherits both tolerances.",
    ],
    applications: [
      "Setting a reference voltage for a comparator or ADC input.",
      "Scaling a sensor's output down into a measurement range.",
      "Biasing the base of a transistor, where the divider is deliberately made stiff.",
    ],
    mistakes: [
      "Using the loaded equation as if it were unloaded: measuring V_out with a cheap analogue voltmeter whose own resistance loads the tap.",
      "Swapping R₁ and R₂ in the formula, which gives the complement of the intended output.",
      "Choosing very large resistors for low current and then wondering why the output collapses under load.",
      "Forgetting that the divider burns current continuously, even with nothing connected to the output.",
    ],
    quiz: [
      {
        question:
          "V_in = 9 V with R₁ = 2.2 kΩ and R₂ = 3.3 kΩ. What is the unloaded V_out?",
        options: ["5.4 V", "3.6 V", "9 V", "1.8 V"],
        correctIndex: 0,
        explanation:
          "V_out = 9 × 3300 ÷ (2200 + 3300) = 9 × 0.6 = 5.4 V. The larger resistor takes the larger share.",
      },
      {
        question: "A load resistor is connected across the output. What happens to V_out?",
        options: [
          "It falls",
          "It rises",
          "It stays exactly the same",
          "It becomes zero immediately",
        ],
        correctIndex: 0,
        explanation:
          "The load sits in parallel with R₂, so the effective lower resistance falls and the tap voltage falls with it. This is why dividers are made stiff when they must drive something.",
      },
      {
        question: "Which change raises V_out?",
        options: [
          "Increasing R₂",
          "Increasing R₁",
          "Decreasing V_in",
          "Decreasing R₂",
        ],
        correctIndex: 0,
        explanation:
          "V_out = V_in × R₂/(R₁+R₂). Raising R₂ raises the fraction tapped off; raising R₁ or lowering R₂ lowers it.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "resistance", "behaviour", "principle"],
      currentNote:
        "One current flows through both resistors — the output tap is not a branch, so nothing is diverted there in the ideal case. The same current is what makes the two drops add up to the input.",
      behaviour: [
        {
          partId: "source",
          state: "Applying V_in",
          detail: "Sets the total potential difference across the chain.",
        },
        {
          partId: "r1",
          state: "Dropping the upper share",
          detail:
            "Drops V_in − V_out. Making it larger reduces the output for the same input.",
        },
        {
          partId: "r2",
          state: "Setting V_out",
          detail:
            "Drops exactly the output voltage, because the tap is taken across it. V_out = V_in × R₂/(R₁ + R₂).",
        },
      ],
    },
    explore: {
      solver: "divider",
      title: "Explore the divider",
      description:
        "Runs on the same verified engine as the Electrical Calculator's Voltage Divider tool, including its working steps.",
      fields: [
        { key: "supply", label: "Input voltage", symbol: "V_in", unit: "V", min: 1, max: 24, step: 1, defaultValue: 9 },
        { key: "r1", label: "Upper resistor", symbol: "R₁", unit: "kΩ", min: 0.1, max: 100, step: 0.1, defaultValue: 2.2 },
        { key: "r2", label: "Lower resistor", symbol: "R₂", unit: "kΩ", min: 0.1, max: 100, step: 0.1, defaultValue: 3.3 },
      ],
      note: "Unloaded output. The ratio, the divider current and the power in each resistor are all shown.",
    },
    contentNotes: [
      "The loaded-divider case is described in words but not computed: it needs a load resistance as a fourth input, which the calculator module already models separately if required.",
    ],
  },

  {
    slug: "rc-charging",
    title: "RC Charging and Discharging",
    category: "basic",
    summary:
      "A capacitor charges along an exponential curve with time constant τ = RC, reaching 63.2 % of the supply after one τ.",
    application:
      "Timing circuits, filters, debounce networks and every 'delay' in analogue electronics.",
    keywords: ["rc", "capacitor", "time constant", "tau", "exponential", "transient", "charge"],
    objectives: [
      "Show that τ = RC has the dimensions of time.",
      "Describe the shape of the charging and discharging curves.",
      "State what fraction of the supply is reached after 1τ and 5τ, and why.",
    ],
    diagram: {
      caption:
        "Switch S closes the loop so the capacitor charges through R. The discharge half of the experiment uses the same loop with the supply replaced by a link.",
      showsCurrent: true,
      note: "Charging is measured with the supply in circuit. The discharge half of the experiment repeats the same loop with the supply replaced by a link, so C discharges through R alone.",
    },
    topology: {
      nodes: [
        { id: "source-positive", label: "Supply / generator +", kind: "source-positive" },
        { id: "node-r-in", label: "Switch-resistor node", kind: "junction" },
        { id: "node-r-c", label: "Resistor-capacitor output node", kind: "junction" },
        { id: "source-negative", label: "Common", kind: "source-negative" },
      ],
      edges: [
        { id: "source-edge", componentId: "source", from: "source-positive", to: "source-negative", direction: "reverse" },
        { id: "switch-edge", componentId: "switch", from: "source-positive", to: "node-r-in", direction: "forward" },
        { id: "r-edge", componentId: "r1", from: "node-r-in", to: "node-r-c", direction: "forward" },
        { id: "c-edge", componentId: "capacitor", from: "node-r-c", to: "source-negative", direction: "forward" },
      ],
      terminals: [
        { id: "input", nodeId: "source-positive", label: "Source positive" },
        { id: "output", nodeId: "node-r-c", label: "Capacitor positive / output" },
        { id: "common", nodeId: "source-negative", label: "Capacitor negative / common" },
      ],
      currentPaths: [
        { id: "charging-loop", label: "Source → switch → R → C → common", edgeIds: ["switch-edge", "r-edge", "c-edge"] },
      ],
      voltageReferences: [
        { id: "vs", label: "V_S", positiveNode: "source-positive", negativeNode: "source-negative" },
        { id: "vc", label: "V_C", positiveNode: "node-r-c", negativeNode: "source-negative" },
      ],
      validationNote: "The discharge configuration removes the source and allows C to discharge through R in the same node pair.",
    },
    components: [
      {
        id: "source",
        symbol: "V_S",
        name: "DC supply",
        role: "Provides the voltage the capacitor charges towards.",
        characteristic: "Ideal, with no internal resistance.",
        here: "Sets the final capacitor voltage, not the rate.",
      },
      {
        id: "r1",
        symbol: "R",
        name: "Series resistor",
        role: "Limits the charging current.",
        characteristic: "Larger R means a longer time constant and a slower charge.",
        here: "With C, it sets τ = RC, the only parameter that fixes the rate.",
      },
      {
        id: "capacitor",
        symbol: "C",
        name: "Capacitor",
        role: "Stores charge; the voltage across it cannot change instantaneously.",
        characteristic: "C = Q/V, so a larger C stores more charge at the same voltage and takes longer to fill.",
        here: "The quantity measured in the experiment is v_C(t).",
      },
      {
        id: "switch",
        symbol: "S",
        name: "Two-way switch",
        role: "Selects charging or discharging without disturbing the RC branch.",
        characteristic: "Break-before-make, so the capacitor is never shorted through the supply.",
        here: "Lets one circuit show both the charge and the discharge curve.",
      },
    ],
    working: [
      {
        title: "At the instant of closing",
        detail:
          "The capacitor is uncharged, so v_C = 0 and the whole supply appears across R. The initial current is V_S/R, its maximum value.",
      },
      {
        title: "The current falls as the capacitor fills",
        detail:
          "As v_C rises, the voltage across R falls, so the current falls with it: i = (V_S − v_C)/R. The process is self-slowing.",
      },
      {
        title: "One time constant",
        detail:
          "After t = τ = RC the capacitor has reached 1 − e⁻¹ = 63.2 % of the supply, and the current has fallen to 36.8 % of its initial value.",
      },
      {
        title: "The practical end",
        detail:
          "After 5τ the capacitor is within 0.7 % of the supply and the current is negligible. Mathematically it never quite arrives, which is why 'fully charged' is a convention.",
      },
      {
        title: "Discharging",
        detail:
          "With the supply removed, the capacitor drives current back through R and decays as v_C = V₀e^(−t/τ), reaching 36.8 % after one τ.",
      },
    ],
    formulas: [
      {
        expression: "τ = R C",
        caption: "The time constant: the time to reach 63.2 % of the final value.",
        variables: [
          { symbol: "τ", meaning: "Time constant", unit: "s" },
          { symbol: "R", meaning: "Series resistance", unit: "Ω" },
          { symbol: "C", meaning: "Capacitance", unit: "F" },
        ],
        assumptions: "One resistor and one capacitor; no other path in parallel with C.",
      },
      {
        expression: "v_C(t) = V_S (1 − e^(−t/τ))",
        caption: "Charging curve from an uncharged capacitor.",
        variables: [
          { symbol: "v_C(t)", meaning: "Capacitor voltage at time t", unit: "V" },
          { symbol: "V_S", meaning: "Supply voltage", unit: "V" },
        ],
      },
      {
        expression: "i(t) = (V_S / R) e^(−t/τ)",
        caption: "Charging current, largest at t = 0 and decaying to zero.",
        variables: [{ symbol: "i(t)", meaning: "Current at time t", unit: "A" }],
      },
      {
        expression: "v_C(t) = V₀ e^(−t/τ)",
        caption: "Discharge curve from an initial voltage V₀.",
        variables: [{ symbol: "V₀", meaning: "Voltage at the start of discharge", unit: "V" }],
      },
    ],
    assumptions: [
      "The capacitor is ideal: no leakage, no equivalent series resistance, no dielectric absorption.",
      "The source is ideal and switches instantaneously.",
      "R is constant and does not heat appreciably during the transient.",
      "τ = RC follows from Ω × F = s; the unit check is worth doing once by hand.",
    ],
    applications: [
      "555 and comparator-based timing circuits, where τ sets the delay.",
      "Debounce networks that filter mechanical switch bounce.",
      "Low-pass and high-pass filters, where τ sets the corner frequency.",
      "Camera flashes, which charge a capacitor slowly and release it quickly.",
    ],
    mistakes: [
      "Expecting a straight-line charge. The curve is exponential and its slope keeps changing.",
      "Using τ as 'the charging time'. Charging is effectively complete at about 5τ, five times longer.",
      "Reporting 63.2 % as 50 %. Half the supply is reached at 0.693τ, not at τ.",
      "Measuring v_C with a meter whose own resistance loads the capacitor, which speeds up the discharge.",
      "Forgetting that the capacitor's voltage cannot jump: any measurement showing an instantaneous step across C is a measurement artefact.",
    ],
    quiz: [
      {
        question: "R = 10 kΩ and C = 100 µF. What is the time constant?",
        options: ["1 s", "0.1 s", "10 s", "1 ms"],
        correctIndex: 0,
        explanation:
          "τ = 10 000 Ω × 100 × 10⁻⁶ F = 1 s. The units multiply to seconds: Ω × F = s.",
      },
      {
        question: "What fraction of the supply has the capacitor reached after one time constant?",
        options: ["63.2 %", "50 %", "99.3 %", "36.8 %"],
        correctIndex: 0,
        explanation:
          "1 − e⁻¹ = 0.632. The 36.8 % figure is what is left to go, or equivalently the current remaining.",
      },
      {
        question: "At the instant the switch closes, what is the current?",
        options: [
          "Its maximum value, V_S/R",
          "Zero",
          "V_S × R",
          "Half the final value",
        ],
        correctIndex: 0,
        explanation:
          "The uncharged capacitor has no voltage across it, so the entire supply appears across R and the current is V_S/R. It then decays exponentially.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "resistance", "behaviour", "waveform", "principle"],
      inputOutput: {
        inputLabel: "DC step V_S",
        outputLabel: "Capacitor voltage v_C",
        inputParts: ["source", "r1"],
        outputParts: ["capacitor"],
        note: "The resistor limits the charging current. The capacitor voltage rises toward the supply with the RC time constant.",
      },
      currentNote:
        "Current flows only while the capacitor is charging. It is largest at the instant the switch closes, when the capacitor is still at 0 V, and falls towards zero as the capacitor voltage approaches the supply.",
      behaviour: [
        {
          partId: "source",
          state: "Charging the capacitor",
          detail:
            "Supplies the charge. Its voltage is fixed; what changes is how much of it appears across the capacitor.",
        },
        {
          partId: "r1",
          state: "Limiting the current",
          detail:
            "Sets the charging current and, with C, the time constant τ = RC. It drops less as the current falls.",
        },
        {
          partId: "switch",
          state: "Closed at t = 0",
          detail:
            "Starts the transient. Before it closes the capacitor holds whatever charge it already had.",
        },
        {
          partId: "capacitor",
          state: "Accumulating charge",
          detail:
            "Its voltage rises as v_C = V_S(1 − e^(−t/τ)) and the current through it falls on the same time constant.",
        },
      ],
      waveform: {
        kind: "rc-charge",
        inputLabel: "Supply (DC step)",
        outputLabel: "Capacitor voltage v_C",
        note:
          "The current is plotted beside the voltage because the two are the whole story: the voltage rises towards the supply and the current decays towards zero, both on τ = RC.",
      },
    },
    explore: {
      solver: "rc-charge",
      title: "Explore the charging curve",
      description:
        "Set R, C and the time since the switch closed, and read the capacitor voltage and current at that instant.",
      fields: [
        { key: "supply", label: "Supply voltage", symbol: "V_S", unit: "V", min: 1, max: 24, step: 1, defaultValue: 5 },
        { key: "r", label: "Series resistance", symbol: "R", unit: "kΩ", min: 0.1, max: 100, step: 0.1, defaultValue: 10 },
        { key: "c", label: "Capacitance", symbol: "C", unit: "µF", min: 0.1, max: 1000, step: 0.1, defaultValue: 100 },
        { key: "t", label: "Time since closing", symbol: "t", unit: "ms", min: 0, max: 5000, step: 10, defaultValue: 500 },
      ],
      note: "Ideal capacitor and ideal source. Try t = τ, then t = 5τ, and compare with the 63.2 % and 99.3 % figures.",
    },
    contentNotes: [
      "Only the charging curve is computed. The discharge curve is given as a formula and described, not explored, to keep the control set small.",
    ],
  },

  {
    slug: "rl-circuit",
    title: "RL Circuit",
    category: "basic",
    summary:
      "An inductor opposes any change in current, so the current rises exponentially with time constant τ = L/R.",
    application:
      "Relay and solenoid drivers, motor windings, and any coil that must be switched on and off.",
    keywords: ["rl", "inductor", "time constant", "back emf", "transient", "l/r"],
    objectives: [
      "Explain why the current in an inductor cannot change instantaneously.",
      "Show that τ = L/R has the dimensions of time.",
      "Describe where the supply voltage appears at t = 0 and at t → ∞.",
    ],
    diagram: {
      caption:
        "A DC supply driving R and L in series. The inductor's back emf opposes the rise in current.",
      showsCurrent: true,
      note: "The faded diode across L is the freewheeling diode of a practical relay driver; it is not part of the transient model below.",
    },
    components: [
      {
        id: "source",
        symbol: "V_S",
        name: "DC supply",
        role: "Drives the current that the inductor resists changing.",
        characteristic: "Ideal, with no internal resistance.",
        here: "Sets the final current, V_S/R.",
      },
      {
        id: "r1",
        symbol: "R",
        name: "Series resistor",
        role: "Limits the steady-state current and damps the transient.",
        characteristic: "Its voltage is proportional to the current at every instant.",
        here: "With L it sets τ = L/R; raising R shortens the transient and lowers the final current.",
      },
      {
        id: "inductor",
        symbol: "L",
        name: "Inductor",
        role: "Stores energy in a magnetic field and opposes changes in current.",
        characteristic: "v_L = L di/dt: a voltage appears only while the current is changing.",
        here: "At t = 0 it holds the current at zero; at steady state it is a plain wire.",
      },
      {
        id: "freewheel",
        symbol: "D",
        name: "Freewheeling diode (in real drivers)",
        role: "Gives the collapsing magnetic field a path when the supply is removed.",
        characteristic: "Prevents a large inductive spike from destroying the switching device.",
        here: "Not part of the transient analysis, but present in every practical relay driver.",
      },
    ],
    working: [
      {
        title: "Switch on: current stays at zero",
        detail:
          "The inductor's back emf appears instantly and opposes the supply, so the full supply voltage is across L and the current is still zero.",
      },
      {
        title: "Current rises exponentially",
        detail:
          "As di/dt falls, the back emf falls and more voltage appears across R, so the current approaches its final value ever more slowly.",
      },
      {
        title: "Steady state",
        detail:
          "After about 5τ the current is essentially V_S/R and v_L is zero: the inductor behaves as an ideal wire with no voltage across it.",
      },
      {
        title: "Switch off: the field collapses",
        detail:
          "The current cannot stop instantly, so the inductor generates whatever voltage is needed to keep it flowing. Without a freewheeling path this spike is large enough to destroy a transistor or pit relay contacts.",
      },
    ],
    formulas: [
      {
        expression: "τ = L / R",
        caption: "The RL time constant — inductance over resistance.",
        variables: [
          { symbol: "τ", meaning: "Time constant", unit: "s" },
          { symbol: "L", meaning: "Inductance", unit: "H" },
          { symbol: "R", meaning: "Series resistance", unit: "Ω" },
        ],
        assumptions: "A series R–L loop with no capacitance and no magnetic saturation.",
      },
      {
        expression: "i(t) = (V_S/R)(1 − e^(−t/τ))",
        caption: "Rise of current after the supply is connected, starting from zero.",
        variables: [
          { symbol: "i(t)", meaning: "Current at time t", unit: "A" },
          { symbol: "V_S/R", meaning: "Final steady-state current", unit: "A" },
        ],
      },
      {
        expression: "v_L = L di/dt",
        caption: "The inductor's own equation: voltage only while the current changes.",
        variables: [{ symbol: "v_L", meaning: "Voltage across the inductor", unit: "V" }],
      },
      {
        expression: "W = ½ L I²",
        caption: "Energy stored in the magnetic field at steady state — the energy that must go somewhere at switch-off.",
        variables: [{ symbol: "W", meaning: "Stored energy", unit: "J" }],
      },
    ],
    assumptions: [
      "The inductor is ideal: no winding resistance, no inter-winding capacitance, no core loss.",
      "The core does not saturate, so L stays constant over the whole current range.",
      "The supply switches on instantaneously and holds its voltage.",
      "The freewheeling diode is treated as a practical addition, not part of the transient model.",
    ],
    applications: [
      "Relay and solenoid drivers, where the freewheeling diode is mandatory.",
      "Motor windings, whose inductance sets how fast the current can build.",
      "RL filters and choke-input power supplies.",
      "Ignition coils, which exploit the switch-off spike deliberately.",
    ],
    mistakes: [
      "Omitting the freewheeling diode. The inductive spike routinely destroys the driving transistor.",
      "Expecting the current to jump to V_S/R when the switch closes; it cannot.",
      "Measuring v_L with a meter while the field collapses: the spike can exceed the meter's range and damage it.",
      "Confusing τ = L/R with τ = RC. For an inductor the resistance is in the denominator, so more resistance means a faster transient.",
    ],
    quiz: [
      {
        question: "L = 100 mH and R = 100 Ω. What is the time constant?",
        options: ["1 ms", "10 ms", "1 s", "10 s"],
        correctIndex: 0,
        explanation: "τ = L/R = 0.1 H ÷ 100 Ω = 1 × 10⁻³ s = 1 ms.",
      },
      {
        question: "At the instant the supply is connected, what is the current?",
        options: ["Zero", "V_S/R", "V_S × R", "Infinite"],
        correctIndex: 0,
        explanation:
          "The inductor opposes any change in current, so it starts at zero and rises exponentially towards V_S/R.",
      },
      {
        question: "At t = 0, where does the supply voltage appear?",
        options: [
          "Almost entirely across the inductor",
          "Almost entirely across the resistor",
          "Split equally",
          "Nowhere — it is zero",
        ],
        correctIndex: 0,
        explanation:
          "With no current yet, there is no drop across R, so the whole supply is across L. As the current rises, the voltage transfers to R.",
      },
    ],
    visuals: {
      modes: ["current", "voltage", "resistance", "behaviour", "waveform", "principle"],
      currentNote:
        "The current rises from zero after switch-on. The inductor opposes the change, so at t = 0 the whole supply appears across L and the current is still zero.",
      behaviour: [
        {
          partId: "source",
          state: "Applying the step",
          detail: "Provides the fixed voltage the transient settles towards.",
        },
        {
          partId: "r1",
          state: "Setting the final current",
          detail:
            "Once the transient is over the inductor is a plain wire, so the steady current is V_S/R.",
        },
        {
          partId: "inductor",
          state: "Opposing the change",
          detail:
            "Develops a back EMF that starts at the supply voltage and decays as the current settles.",
        },
        {
          partId: "freewheel",
          state: "Reverse-biased while on",
          detail:
            "Does nothing while the supply is connected. It conducts only when the switch opens and the inductor current has to keep flowing somewhere.",
        },
      ],
      waveform: {
        kind: "rl-rise",
        inputLabel: "Supply (DC step)",
        outputLabel: "Inductor current i_L",
        note:
          "Current and inductor voltage are plotted together because they move in opposite directions: the current climbs to V_S/R while the voltage across L decays to zero.",
      },
    },
    explore: {
      solver: "rl",
      title: "Explore the current rise",
      description:
        "Set R, L and the time since switch-on, and read the current and the two voltages at that instant.",
      fields: [
        { key: "supply", label: "Supply voltage", symbol: "V_S", unit: "V", min: 1, max: 24, step: 1, defaultValue: 12 },
        { key: "r", label: "Series resistance", symbol: "R", unit: "Ω", min: 1, max: 1000, step: 1, defaultValue: 100 },
        { key: "l", label: "Inductance", symbol: "L", unit: "mH", min: 1, max: 1000, step: 1, defaultValue: 100 },
        { key: "t", label: "Time since switch-on", symbol: "t", unit: "ms", min: 0, max: 100, step: 0.1, defaultValue: 1 },
      ],
      note: "Ideal inductor with no winding resistance and no core saturation. Set t = 0 to see the whole supply across L.",
    },
    contentNotes: [
      "The switch-off spike is described but not computed: a real value depends on stray capacitance and the switching device, which this model does not have.",
    ],
  },
];
