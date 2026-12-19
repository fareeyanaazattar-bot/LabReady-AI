import type { Experiment } from "./types";
import {
  OPAMP_CIRCUIT_ANALYSIS,
  PN_DIODE_CIRCUIT_ANALYSIS,
  RECTIFIER_CIRCUIT_ANALYSIS,
  ZENER_CIRCUIT_ANALYSIS,
} from "./circuit-analysis-data";

/**
 * Electronics experiments.
 *
 * Written for an undergraduate bench with standard instruments. Where a device
 * rating appears it is a datasheet figure and is named as one; where a number
 * is an example it is labelled illustrative. No measured value is invented.
 */

const PN_JUNCTION: Experiment = {
  slug: "pn-junction-diode",
  title: "PN Junction Diode Characteristics",
  category: "electronics",
  summary:
    "Plot the forward and reverse V–I curves of a silicon diode and read its cut-in voltage from the graph.",
  level: "Core",
  keywords: [
    "diode",
    "pn junction",
    "forward bias",
    "reverse bias",
    "cut-in voltage",
    "knee voltage",
    "v-i characteristics",
    "1n4007",
    "shockley",
    "depletion region",
  ],
  objectives: [
    "Plot the forward-bias V–I characteristic of a PN junction diode and identify its knee (cut-in) voltage.",
    "Plot the reverse-bias characteristic and show that the reverse current stays almost constant over the safe reverse-voltage range available from the supply.",
    "Explain the shape of both curves in terms of the depletion region and the barrier potential.",
    "Determine the static forward resistance at a chosen operating point from the plotted graph.",
  ],
  apparatus: [
    {
      name: "PN junction diode",
      specification: "1N4007 silicon rectifier — I_F(AV) = 1 A, V_RRM = 1000 V",
    },
    { name: "Regulated DC power supply", specification: "0–15 V, continuously variable" },
    { name: "Digital voltmeter", specification: "200 mV and 20 V ranges" },
    { name: "Milliammeter", specification: "0–20 mA, for forward bias" },
    { name: "Microammeter", specification: "0–200 µA, for reverse bias" },
    { name: "Potentiometer", specification: "10 kΩ, wired as a variable divider" },
    { name: "Series resistor", specification: "1 kΩ, ¼ W — current limit, never omit it" },
    { name: "Breadboard and connecting wires" },
  ],
  theory: [
    {
      heading: "What the junction does at rest",
      paragraphs: [
        "Where p-type and n-type silicon meet, holes diffuse from p to n and electrons from n to p. What they leave behind is a thin layer of fixed, ionised dopant atoms with no free carriers: the depletion region. The charge held there produces an internal field pointing from n to p.",
        "That field opposes further diffusion, so an equilibrium is reached. The voltage across the depletion region at equilibrium is the barrier potential — roughly 0.7 V for silicon and 0.3 V for germanium at room temperature.",
      ],
    },
    {
      heading: "Forward bias",
      paragraphs: [
        "With the p-side positive and the n-side negative, the applied voltage opposes the barrier and narrows the depletion region. Once the applied voltage approaches the barrier potential, majority carriers cross in large numbers and the current climbs steeply.",
        "The voltage at which that climb becomes visible is the cut-in or knee voltage. Above the knee the current is set by the external circuit, not by the diode — which is exactly why the series resistor is not optional. Without it, the current is limited only by the diode's small dynamic resistance and the device is destroyed within milliseconds.",
      ],
    },
    {
      heading: "Reverse bias",
      paragraphs: [
        "Reversing the connections widens the depletion region and raises the barrier. Only minority carriers cross, so a small reverse saturation current flows: nanoamperes to microamperes for silicon, and much larger for germanium because it has far more minority carriers at room temperature.",
        "Over a wide range the reverse current is almost independent of the reverse voltage — the flat line you plot. At a large enough reverse voltage the field across the depletion region frees carriers by collision and the current rises sharply. That is reverse breakdown, and it is the effect the Zener experiment deliberately uses.",
      ],
    },
    {
      heading: "The equation behind the curve",
      paragraphs: [
        "One expression covers both branches: I = I_s (e^(V / nV_T) − 1). Here V_T is the thermal voltage kT/q, about 26 mV at room temperature, n is an ideality factor between 1 and 2, and I_s is the reverse saturation current.",
        "For V below about −0.1 V the exponential term vanishes and I ≈ −I_s, which is why the reverse characteristic you plot is flat. For V above the knee the −1 is negligible and the current grows exponentially, which is why the forward curve looks like a hockey stick on a linear axis.",
      ],
    },
  ],
  setup: {
    intro:
      "The voltmeter is always in parallel with the diode and the ammeter always in series with it. Only the diode direction and the ammeter range change between the two halves of the experiment.",
    connections: [
      {
        from: "Supply +",
        to: "Potentiometer end terminal",
        note: "The divider lets you set the voltage in small steps.",
      },
      { from: "Potentiometer wiper", to: "1 kΩ series resistor" },
      { from: "1 kΩ series resistor", to: "Diode anode (the end without the band)" },
      { from: "Diode cathode (banded end)", to: "Milliammeter +" },
      { from: "Milliammeter −", to: "Supply −" },
      {
        from: "Voltmeter +",
        to: "Diode anode",
        note: "Voltmeter − goes to the diode cathode: across the diode, not across the resistor.",
      },
      { from: "Voltmeter −", to: "Diode cathode (banded end)" },
    ],
    checks: [
      "Start with the potentiometer at minimum and the supply switched off.",
      "Confirm the diode polarity before switching on: a reversed 1N4007 will simply block, and you will read near-zero current and think the diode is faulty.",
      "For the reverse half, reverse the diode, swap the milliammeter for the microammeter, and keep the supply below the diode's reverse rating.",
    ],
  },
  circuitAnalysis: PN_DIODE_CIRCUIT_ANALYSIS,
  procedure: [
    "Wire the forward-bias circuit as listed above and have your instructor check it before switching on.",
    "Set the supply to its minimum output and switch on.",
    "Increase the potentiometer in small steps until the voltmeter reads about 0.1 V.",
    "Record the voltmeter and milliammeter readings in the forward-bias table.",
    "Continue in steps of 0.05 V below 0.6 V, then in steps of 0.02 V, and stop at 20 mA. Do not exceed the current rating of the diode.",
    "Note the voltage at which the current first begins to rise quickly — this is your measured knee voltage.",
    "Switch off, reverse the diode, replace the milliammeter with the microammeter, and rebuild the circuit for reverse bias.",
    "Increase the reverse voltage from 0 V in steps of 1 V up to the limit set by your instructor, recording the microammeter at each step.",
    "Switch off and plot both characteristics on the same axes with voltage on the x-axis and current on the y-axis.",
    "From the forward curve, read the voltage at 10 mA and compute the static forward resistance at that point.",
  ],
  formulas: [
    {
      expression: "I = I_s (e^(V / nV_T) − 1)",
      caption: "Shockley diode equation, covering forward and reverse bias",
      variables: [
        { symbol: "I", meaning: "Diode current", unit: "A" },
        { symbol: "I_s", meaning: "Reverse saturation current", unit: "A" },
        { symbol: "V", meaning: "Voltage across the diode", unit: "V" },
        { symbol: "n", meaning: "Ideality factor, between 1 and 2", unit: "—" },
        { symbol: "V_T", meaning: "Thermal voltage, kT/q", unit: "V" },
      ],
      note: "V_T ≈ 26 mV at 300 K. Using 26 mV in the exponent is accurate to a few percent over a normal room-temperature session.",
    },
    {
      expression: "V_T = kT / q",
      caption: "Thermal voltage",
      variables: [
        { symbol: "k", meaning: "Boltzmann constant, 1.381 × 10⁻²³", unit: "J/K" },
        { symbol: "T", meaning: "Absolute temperature", unit: "K" },
        { symbol: "q", meaning: "Electron charge, 1.602 × 10⁻¹⁹", unit: "C" },
      ],
    },
    {
      expression: "R_f = V_f / I_f",
      caption: "Static forward resistance at an operating point",
      variables: [
        { symbol: "R_f", meaning: "Static forward resistance", unit: "Ω" },
        { symbol: "V_f", meaning: "Forward voltage at that point", unit: "V" },
        { symbol: "I_f", meaning: "Forward current at that point", unit: "A" },
      ],
      note: "The diode is not a resistor: R_f falls as the current rises, so this value only means something at the point you quote it for.",
    },
    {
      expression: "r_f = ΔV_f / ΔI_f",
      caption: "Dynamic resistance between two adjacent readings",
      variables: [
        { symbol: "r_f", meaning: "Dynamic forward resistance", unit: "Ω" },
        { symbol: "ΔV_f", meaning: "Change in forward voltage", unit: "V" },
        { symbol: "ΔI_f", meaning: "Change in forward current", unit: "A" },
      ],
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: [
      "Two adjacent points on a plotted forward curve: 0.65 V at 10 mA and 0.70 V at 20 mA",
    ],
    steps: [
      "R_f at 10 mA = V_f / I_f = 0.65 / 0.010",
      "R_f = 65 Ω",
      "r_f between the points = ΔV_f / ΔI_f = (0.70 − 0.65) / (0.020 − 0.010)",
      "r_f = 0.05 / 0.010 = 5 Ω",
    ],
    answer:
      "Static resistance 65 Ω at 10 mA; dynamic resistance 5 Ω over that interval. The two differ by more than a factor of ten, which is the point of quoting the operating point.",
  },
  observations: [
    {
      caption: "Forward-bias characteristic",
      columns: [
        { key: "vf", label: "Forward voltage", unit: "V", placeholder: "0.00" },
        { key: "if", label: "Forward current", unit: "mA", placeholder: "0.00" },
        { key: "rf", label: "R_f = V_f / I_f", unit: "Ω", placeholder: "" },
      ],
      rows: 10,
      guidance: [
        "Take the readings in the order listed in the procedure: coarse steps below 0.6 V, finer steps above it.",
        "R_f is computed, not measured — divide the two columns after the session rather than during it.",
        "Your knee voltage is the point where the current starts to climb sharply, not a fixed 0.7 V.",
      ],
    },
    {
      caption: "Reverse-bias characteristic",
      columns: [
        { key: "vr", label: "Reverse voltage", unit: "V", placeholder: "0.0" },
        { key: "ir", label: "Reverse current", unit: "µA", placeholder: "0.00" },
      ],
      rows: 8,
      guidance: [
        "For silicon the reverse current is often at or below the resolution of a µA meter — a reading of zero is a valid and expected result.",
        "Stop well below the reverse voltage rating printed on the datasheet.",
      ],
    },
  ],
  result: [
    "The forward readings should show an exponential rise above a knee voltage of roughly 0.6–0.7 V for silicon, with current rising substantially for a small further voltage change.",
    "The reverse readings should show a very small, nearly constant current over the safe reverse-voltage range; this setup is not intended to reach breakdown.",
    "Together, the two measured curves can be compared with the Shockley equation: one exponential branch and one low-current reverse branch.",
    "Report the knee voltage and static resistance calculated from the readings you saved; do not substitute the typical values above.",
  ],
  precautions: [
    "Never connect the diode across the supply without the series resistor — forward current is limited only by the diode itself and it will fail immediately.",
    "Check polarity before switching on, and start every run at zero volts.",
    "Keep the forward current below the diode's rated average current; for the 1N4007 that is 1 A, but this experiment should stay under 20 mA.",
    "Do not exceed the reverse voltage rating, and never reverse-bias a diode near its breakdown region in this experiment.",
    "Select the correct meter range before connecting; a µA meter accidentally placed in a mA circuit is easily damaged.",
    "Switch the supply off before changing the circuit.",
  ],
  vivaQuiz: [
    {
      id: "pn-forward-bias",
      topic: "Biasing",
      difficulty: "Beginner",
      question: "For forward bias, how must the diode anode compare with its cathode?",
      options: [
        { id: "a", text: "The anode is at a higher potential than the cathode." },
        { id: "b", text: "The anode is at a lower potential than the cathode." },
        { id: "c", text: "Both terminals must be at the same potential." },
      ],
      correctOptionId: "a",
      explanation: "Forward bias makes the anode positive relative to the cathode, reducing the junction barrier and allowing substantial current.",
    },
    {
      id: "pn-series-resistor",
      topic: "Current limiting",
      difficulty: "Intermediate",
      question: "Why is a series resistor used when measuring a diode's forward characteristic?",
      options: [
        { id: "a", text: "To limit current after the diode begins conducting strongly." },
        { id: "b", text: "To make the diode's reverse breakdown voltage constant." },
        { id: "c", text: "To force the diode voltage to equal the supply voltage." },
      ],
      correctOptionId: "a",
      explanation: "Above the knee, a small increase in diode voltage can cause a large current increase. The series resistor limits that current and protects the junction.",
    },
    {
      id: "pn-dynamic-resistance",
      topic: "V-I characteristics",
      difficulty: "Advanced",
      question: "What does a diode's small-signal dynamic resistance describe at an operating point?",
      options: [
        { id: "a", text: "The local ratio ΔV/ΔI around that operating point." },
        { id: "b", text: "The ratio of reverse breakdown voltage to peak current." },
        { id: "c", text: "A fixed resistance that is identical at every current." },
      ],
      correctOptionId: "a",
      explanation: "Dynamic resistance is the local slope of the V-I curve, ΔV/ΔI. It differs from static resistance V/I and changes with the operating point.",
    },
  ],
  viva: [
    {
      question: "Why is a series resistor essential in the forward-bias circuit?",
      answer:
        "Above the knee voltage the diode's dynamic resistance is only a few ohms, so the current is limited almost entirely by the external resistance. Without a series resistor the current would be limited only by the supply's internal resistance and the diode's own small resistance, and it would destroy the junction.",
    },
    {
      question: "What is the cut-in voltage of a silicon diode, and why does germanium differ?",
      answer:
        "About 0.6–0.7 V for silicon and about 0.2–0.3 V for germanium. Germanium junctions have a smaller barrier potential and a much higher reverse saturation current, so the knee occurs at a lower forward voltage.",
    },
    {
      question: "Why is the reverse current almost independent of the applied reverse voltage?",
      answer:
        "It is carried by minority carriers thermally generated within a diffusion length of the junction. Their number is set by temperature and material, not by the applied field, so over the normal range the current barely changes — until the field becomes strong enough for impact ionisation at breakdown.",
    },
    {
      question: "Is a diode a linear device, and why?",
      answer:
        "No. Its V–I relationship is exponential, so it does not obey Ohm's law and its resistance depends on the operating point. Any single resistance value is valid only at the point it was calculated for.",
    },
    {
      question: "What happens to the forward voltage if the diode heats up?",
      answer:
        "It falls by roughly 2 mV per degree Celsius for silicon at constant current. That is why a diode makes a usable temperature sensor, and why a power diode needs thermal design.",
    },
    {
      question: "What is the difference between static and dynamic resistance?",
      answer:
        "Static resistance is the ratio V/I at one operating point. Dynamic resistance is the slope ΔV/ΔI around that point. For a forward-biased diode the dynamic resistance is far smaller than the static value.",
    },
  ],
  contentNotes: [
    "Device ratings quoted for the 1N4007 (1 A average forward current, 1000 V repetitive reverse voltage) are datasheet figures; confirm against the exact part issued in your lab.",
    "The 0.7 V silicon knee is a typical value, not a constant. A student's measured knee commonly falls anywhere between 0.55 V and 0.75 V depending on current and temperature.",
    "No reading is supplied anywhere in this experiment; every observation cell is for the student to fill.",
  ],
};

const ZENER_DIODE: Experiment = {
  slug: "zener-diode",
  title: "Zener Diode Characteristics and Voltage Regulation",
  category: "electronics",
  summary:
    "Measure the reverse breakdown characteristic of a Zener diode and use it to hold a load voltage steady as the input changes.",
  level: "Core",
  keywords: [
    "zener",
    "breakdown",
    "voltage regulator",
    "reverse bias",
    "regulation",
    "line regulation",
    "load regulation",
    "avalanche",
  ],
  objectives: [
    "Plot the reverse V–I characteristic of a Zener diode and identify its breakdown voltage.",
    "Show that the Zener voltage stays nearly constant while the Zener current varies over a wide range.",
    "Measure line regulation — the change in output when the input changes — and load regulation — the change when the load changes.",
    "Calculate the series resistor needed for a given input, load and Zener current.",
  ],
  apparatus: [
    { name: "Zener diode", specification: "6.2 V, ½ W (confirm the marked value on the part issued)" },
    { name: "Regulated DC power supply", specification: "0–20 V, continuously variable" },
    { name: "Series resistor", specification: "390 Ω, ¼ W" },
    { name: "Digital voltmeter", specification: "20 V range" },
    { name: "Milliammeter", specification: "0–50 mA" },
    { name: "Load resistors", specification: "1 kΩ and 470 Ω, ¼ W" },
    { name: "Breadboard and connecting wires" },
  ],
  theory: [
    {
      heading: "A junction designed to break down",
      paragraphs: [
        "A Zener diode is a PN junction doped heavily on both sides. Heavy doping makes the depletion region very thin, so even a modest reverse voltage produces a field strong enough to free carriers across it. The reverse characteristic therefore turns down sharply at a low, well-controlled voltage.",
        "Two mechanisms produce that sharp turn. Below about 5 V the field is strong enough to pull electrons directly out of their covalent bonds — Zener breakdown, named after the effect. Above about 6 V the carriers accelerate far enough between collisions to knock further electrons loose — avalanche breakdown. Both are non-destructive provided the current is limited and the power rating is respected.",
      ],
    },
    {
      heading: "Why the voltage holds",
      paragraphs: [
        "Once breakdown has begun, a large change in current produces only a small change in voltage. That near-vertical reverse characteristic is the whole point: the diode behaves like a voltage source of value V_Z with a small series resistance.",
        "In a regulator, the series resistor takes up whatever voltage the Zener does not. If the input rises, the extra voltage appears across the resistor, the Zener current rises, and the load voltage stays almost unchanged. If the load draws more current, the Zener simply conducts less, and again the load voltage holds.",
      ],
    },
    {
      heading: "The limits of the circuit",
      paragraphs: [
        "The regulator only works while the Zener is actually in breakdown: the Zener current must stay above the knee current and below the maximum allowed by the power rating. If the load draws more than the series resistor can supply, the Zener drops out of regulation and the output falls.",
        "Because the Zener current varies with the load, this is a shunt regulator and it is inefficient: the difference between input and output is dissipated in the series resistor and the diode. It is used for small, low-current reference rails, not for power conversion.",
      ],
    },
  ],
  setup: {
    intro:
      "The Zener is used in reverse bias, so its banded (cathode) end goes to the positive side of the circuit. This is the opposite of the forward-biased diode.",
    connections: [
      { from: "Supply +", to: "390 Ω series resistor" },
      { from: "390 Ω series resistor", to: "Zener cathode (banded end)" },
      { from: "Zener anode", to: "Supply −" },
      {
        from: "Voltmeter +",
        to: "Zener cathode",
        note: "Voltmeter − to the Zener anode: this reads the regulated output voltage.",
      },
      {
        from: "Milliammeter",
        to: "In series with the Zener",
        note: "Break the cathode connection and insert the meter, so it reads Zener current only.",
      },
      {
        from: "Load resistor",
        to: "Across the Zener",
        note: "Cathode side to cathode side. Add it for the load-regulation part.",
      },
    ],
    checks: [
      "Confirm which end of the part is the cathode — on a glass-bodied Zener the band marks it.",
      "Check the marked Zener voltage against the value you use in your calculations.",
      "Keep the supply at zero until the circuit has been checked.",
    ],
  },
  circuitAnalysis: ZENER_CIRCUIT_ANALYSIS,
  procedure: [
    "Wire the circuit without the load resistor and have it checked.",
    "Set the supply to 0 V and switch on.",
    "Raise the input in 0.5 V steps and record the Zener voltage and Zener current at each step.",
    "Note the input voltage at which the Zener voltage first stops rising — the onset of breakdown.",
    "Continue until the Zener current reaches about 20 mA, then stop; do not exceed the power rating.",
    "Plot the reverse characteristic: Zener current on the y-axis, Zener voltage on the x-axis.",
    "For line regulation, fix the load at 1 kΩ and vary the input over the range above breakdown, recording input and output voltage at each step.",
    "For load regulation, fix the input at a value well above breakdown and change the load between 1 kΩ and 470 Ω, recording output voltage and load current each time.",
    "Compute the percentage regulation for both cases and compare with the value predicted from your series resistor calculation.",
  ],
  formulas: [
    {
      expression: "R_S = (V_in − V_Z) / (I_Z + I_L)",
      caption: "Series resistor for a required Zener current",
      variables: [
        { symbol: "R_S", meaning: "Series resistor", unit: "Ω" },
        { symbol: "V_in", meaning: "Input voltage", unit: "V" },
        { symbol: "V_Z", meaning: "Zener (breakdown) voltage", unit: "V" },
        { symbol: "I_Z", meaning: "Zener current", unit: "A" },
        { symbol: "I_L", meaning: "Load current", unit: "A" },
      ],
      note: "Choose the nearest standard value above the calculated figure, then recheck the current.",
    },
    {
      expression: "I_S = I_Z + I_L",
      caption: "Kirchhoff's current law at the Zener node",
      variables: [
        { symbol: "I_S", meaning: "Current through the series resistor", unit: "A" },
        { symbol: "I_Z", meaning: "Current through the Zener", unit: "A" },
        { symbol: "I_L", meaning: "Current through the load", unit: "A" },
      ],
    },
    {
      expression: "P_Z = V_Z × I_Z",
      caption: "Power dissipated in the Zener",
      variables: [
        { symbol: "P_Z", meaning: "Zener power dissipation", unit: "W" },
        { symbol: "V_Z", meaning: "Zener voltage", unit: "V" },
        { symbol: "I_Z", meaning: "Zener current", unit: "A" },
      ],
      note: "This must stay below the rated dissipation of the part, which is ½ W for the diode listed above.",
    },
    {
      expression: "% regulation = (V_no-load − V_full-load) / V_full-load × 100",
      caption: "Percentage regulation; lower is better",
      variables: [
        { symbol: "V_no-load", meaning: "Output with no load", unit: "V" },
        { symbol: "V_full-load", meaning: "Output at rated load", unit: "V" },
      ],
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: ["V_in = 12 V", "V_Z = 6.2 V", "Required I_Z = 10 mA", "Load draws I_L = 5 mA"],
    steps: [
      "Total current through the series resistor: I_S = I_Z + I_L = 10 mA + 5 mA = 15 mA",
      "R_S = (V_in − V_Z) / I_S = (12 − 6.2) / 0.015",
      "R_S = 5.8 / 0.015 = 386.7 Ω",
      "Nearest standard value: 390 Ω",
      "Power in the resistor: P = I²R = (0.015)² × 390 = 0.088 W",
    ],
    answer:
      "390 Ω, ¼ W. Check the Zener dissipation too: P_Z = 6.2 × 0.010 = 62 mW, well inside the ½ W rating.",
  },
  observations: [
    {
      caption: "Reverse (breakdown) characteristic",
      columns: [
        { key: "vin", label: "Input voltage", unit: "V", placeholder: "0.0" },
        { key: "vz", label: "Zener voltage", unit: "V", placeholder: "0.00" },
        { key: "iz", label: "Zener current", unit: "mA", placeholder: "0.0" },
      ],
      rows: 10,
      guidance: [
        "Below breakdown the Zener voltage simply follows the input; it only stops rising once breakdown begins.",
        "The flat part of your plot is the region the regulator uses.",
      ],
    },
    {
      caption: "Line regulation — fixed load, varying input",
      columns: [
        { key: "vin", label: "Input voltage", unit: "V", placeholder: "0.0" },
        { key: "vout", label: "Output voltage", unit: "V", placeholder: "0.00" },
        { key: "iz", label: "Zener current", unit: "mA", placeholder: "0.0" },
      ],
      rows: 6,
      guidance: [
        "Vary only the input; the load resistor stays connected and unchanged throughout.",
        "A good regulator shows almost no change in the output column.",
      ],
    },
    {
      caption: "Load regulation — fixed input, varying load",
      columns: [
        { key: "rl", label: "Load resistance", unit: "Ω", placeholder: "" },
        { key: "vout", label: "Output voltage", unit: "V", placeholder: "0.00" },
        { key: "il", label: "Load current", unit: "mA", placeholder: "0.0" },
        { key: "iz", label: "Zener current", unit: "mA", placeholder: "0.0" },
      ],
      rows: 5,
      guidance: [
        "As the load current rises, the Zener current must fall to keep the total constant.",
        "If the Zener current reaches zero, the circuit has left regulation — record that point, it is the useful limit of the design.",
      ],
    },
  ],
  result: [
    "The reverse readings should show a sharp breakdown region: once breakdown begins, a large current change should produce only a small voltage change.",
    "Compare the saved Zener-voltage readings with the marked value and report the difference rather than treating the marking as a measurement.",
    "If the saved input and load sweeps remain nearly constant at the output, the circuit is behaving as a voltage reference over that tested range.",
    "Calculate percentage regulation from the readings you saved; no measured value is supplied here.",
  ],
  precautions: [
    "Always keep the series resistor in circuit; a Zener directly across a supply will be destroyed instantly.",
    "Do not exceed the power rating — check V_Z × I_Z before increasing the current.",
    "Observe the polarity of the Zener; in this experiment the banded end is positive.",
    "Keep the supply at zero while wiring and before changing the load resistor.",
    "A Zener diode gets warm in normal operation; switch off before touching it.",
  ],
  vivaQuiz: [
    {
      id: "zener-regulation-bias",
      topic: "Zener regulation",
      difficulty: "Beginner",
      question: "In a shunt Zener regulator, how is the Zener diode normally biased?",
      options: [
        { id: "a", text: "Reverse biased in its breakdown region." },
        { id: "b", text: "Forward biased below its knee." },
        { id: "c", text: "Unbiased and disconnected from the load." },
      ],
      correctOptionId: "a",
      explanation: "The Zener is reverse biased in breakdown, where its voltage changes relatively little as current varies within the rated operating range.",
    },
    {
      id: "zener-series-resistor",
      topic: "Current limiting",
      difficulty: "Intermediate",
      question: "What is the series resistor's main job in a Zener shunt regulator?",
      options: [
        { id: "a", text: "Limit the current shared by the Zener and load." },
        { id: "b", text: "Force all load current through the Zener junction." },
        { id: "c", text: "Increase the Zener's rated breakdown voltage." },
      ],
      correctOptionId: "a",
      explanation: "The resistor drops the excess input voltage and limits total current, keeping Zener current and dissipation within safe limits.",
    },
    {
      id: "zener-load-limit",
      topic: "Load regulation",
      difficulty: "Advanced",
      question: "As load current rises while the input and series resistor stay fixed, what happens to Zener current in regulation?",
      options: [
        { id: "a", text: "It falls by approximately the increase in load current." },
        { id: "b", text: "It rises by the same amount as load current." },
        { id: "c", text: "It remains fixed regardless of available series current." },
      ],
      correctOptionId: "a",
      explanation: "The series current is approximately fixed for a steady input and output voltage. More load current leaves less current for the Zener; regulation ends if Zener current falls below its required minimum.",
    },
  ],
  viva: [
    {
      question: "What is the difference between Zener breakdown and avalanche breakdown?",
      answer:
        "Zener breakdown is direct field ionisation: a strong field pulls electrons out of covalent bonds. It dominates below about 5 V, has a negative temperature coefficient, and is non-destructive if current is limited. Avalanche breakdown is impact ionisation: carriers accelerate until they knock further electrons free, producing a chain. It dominates above about 6 V, has a positive temperature coefficient, and is also non-destructive in a properly limited circuit.",
    },
    {
      question: "Why is the Zener diode used in reverse bias?",
      answer:
        "Because that is where its useful property lies. In forward bias it behaves like an ordinary diode with a 0.7 V drop; in reverse breakdown its voltage stays nearly constant while the current varies, which is what a voltage reference needs.",
    },
    {
      question: "What happens if the series resistor is too small?",
      answer:
        "The Zener current rises beyond the safe limit and the power dissipated (V_Z × I_Z) exceeds the rating, destroying the device. The series resistor is what sets the current, so it is chosen from the required current, not picked by eye.",
    },
    {
      question: "Why does the Zener stop regulating when the load draws too much current?",
      answer:
        "The series resistor can only supply (V_in − V_Z)/R_S. If the load demands more than that, no current is left for the Zener, it comes out of breakdown, and the output falls to whatever the divider of R_S and R_L gives.",
    },
    {
      question: "What is the difference between line regulation and load regulation?",
      answer:
        "Line regulation is the change in output caused by a change in input voltage, with the load fixed. Load regulation is the change in output caused by a change in load current, with the input fixed. Both are usually quoted as a percentage of the nominal output.",
    },
  ],
  contentNotes: [
    "The 6.2 V, ½ W values describe the common part used in teaching labs; confirm the marking on the diode you are issued, since 3.3 V, 5.1 V and 9.1 V parts are equally common.",
    "Breakdown voltage has a tolerance of a few percent even within one part number, so the measured knee will not equal the marked value exactly.",
    "The regulator described is a shunt regulator with limited current capability; it is not suitable for driving a heavy load.",
  ],
};

const RECTIFIERS: Experiment = {
  slug: "rectifiers",
  title: "Half-Wave and Full-Wave Rectifiers",
  category: "electronics",
  summary:
    "Compare half-wave, centre-tap and bridge rectifiers by measuring their DC output, ripple and the effect of a filter capacitor.",
  level: "Core",
  keywords: [
    "rectifier",
    "half wave",
    "full wave",
    "bridge",
    "centre tap",
    "ripple factor",
    "filter capacitor",
    "dc power supply",
    "efficiency",
    "piv",
  ],
  objectives: [
    "Measure the DC output voltage and ripple of a half-wave, a centre-tap full-wave and a bridge rectifier driven from the same AC source.",
    "Compute the ripple factor and efficiency of each configuration from your own readings and compare with the theoretical values.",
    "Show how a reservoir capacitor reduces ripple, and how ripple depends on load current and capacitance.",
    "Explain why the bridge rectifier is the usual choice despite using four diodes.",
  ],
  apparatus: [
    { name: "Step-down transformer", specification: "230 V / 12–0–12 V, centre-tapped secondary" },
    { name: "Rectifier diodes", specification: "1N4007 × 4 (I_F(AV) = 1 A, V_RRM = 1000 V)" },
    { name: "Reservoir capacitor", specification: "470 µF, 25 V electrolytic — observe polarity" },
    { name: "Load resistor", specification: "1 kΩ, 1 W" },
    { name: "Digital multimeter", specification: "AC volts and DC volts ranges" },
    { name: "Cathode ray or digital storage oscilloscope", specification: "To view the output waveform" },
    { name: "Breadboard and connecting wires" },
  ],
  theory: [
    {
      heading: "Why rectification is needed",
      paragraphs: [
        "Mains is alternating. Almost every circuit on the bench needs a steady DC rail, so the first job of any power supply is to convert AC to DC. A diode conducts in one direction only, which makes it the simplest possible rectifier: it passes one half of the cycle and blocks the other.",
        "The result is not DC in the useful sense — it is a series of unidirectional humps. The rest of the power supply, the filter and the regulator, exists to turn that into something flat.",
      ],
    },
    {
      heading: "Half-wave rectifier",
      paragraphs: [
        "One diode passes the positive half cycle and blocks the negative one. The output pulses at the supply frequency, 50 Hz, so the gap between pulses is a full 20 ms.",
        "It uses a single diode and is trivial to build, but it wastes half the available energy and produces a large ripple. Its maximum theoretical efficiency is 4/π² ≈ 40.5 %, and its ripple factor is about 1.21 — larger than the DC component itself.",
      ],
    },
    {
      heading: "Full-wave rectifiers",
      paragraphs: [
        "The centre-tap circuit uses two diodes and a transformer with a grounded centre tap. Each diode conducts on alternate half cycles, so both halves reach the load. The output pulses at twice the supply frequency, 100 Hz, and the ripple is far smaller.",
        "The bridge rectifier reaches the same result with four diodes and no centre tap. During each half cycle two diodes conduct in series, so there are two diode drops in the path rather than one — a small cost for not needing a special transformer, and for a peak inverse voltage of only V_m instead of 2V_m.",
        "For both full-wave circuits the ideal DC output is 2V_m/π, the ripple factor is about 0.483, and the maximum efficiency is 8/π² ≈ 81.1 %.",
      ],
    },
    {
      heading: "The reservoir capacitor",
      paragraphs: [
        "A capacitor across the load charges to the peak and then discharges through the load while the diodes are off. The output becomes a much flatter wave with a small sawtooth ripple on top.",
        "For a capacitor large enough that the discharge is nearly linear, the peak-to-peak ripple is V_r ≈ I_L / (f C), where f is the ripple frequency — the supply frequency for half-wave and twice the supply frequency for full-wave. That single expression explains the whole experiment: ripple falls when the capacitor grows, when the load current falls, and when the circuit is full-wave rather than half-wave.",
      ],
    },
  ],
  setup: {
    intro:
      "Build all three configurations from the same transformer so the comparison is fair. The oscilloscope goes across the load in every case, with its ground clip on the load's earthy end.",
    connections: [
      {
        from: "Transformer secondary (0 V tap)",
        to: "Load resistor, one end",
        note: "This becomes the common reference for every measurement.",
      },
      {
        from: "Transformer secondary (12 V end)",
        to: "Half-wave diode anode",
        note: "Half-wave configuration: a single diode in series with the load.",
      },
      { from: "Half-wave diode cathode", to: "Load resistor, other end" },
      {
        from: "Transformer 12 V end",
        to: "D1 anode; D2 anode to the other 12 V end",
        note: "Centre-tap configuration: two diodes, cathodes joined.",
      },
      { from: "D1 and D2 cathodes (joined)", to: "Load resistor, other end" },
      {
        from: "Transformer 12 V ends",
        to: "Bridge AC terminals",
        note: "Bridge configuration: the + and − terminals go to the load, and the centre tap is left unconnected.",
      },
      {
        from: "Reservoir capacitor",
        to: "Across the load resistor",
        note: "Positive terminal to the rectifier output. Reversed, an electrolytic can vent.",
      },
    ],
    checks: [
      "Mains wiring is not a student task — use a ready-made transformer module and have the instructor confirm the mains side.",
      "Check the capacitor polarity before energising, every time.",
      "Set the oscilloscope to DC coupling with the probe on ×10, and confirm the ground clip is on the load's common end before connecting anything else.",
    ],
  },
  circuitAnalysis: RECTIFIER_CIRCUIT_ANALYSIS,
  procedure: [
    "With the transformer unplugged, wire the half-wave configuration and have it checked.",
    "Connect the oscilloscope across the load resistor and set the timebase to show two or three cycles.",
    "Energise the transformer and record the peak voltage V_m from the waveform, then the DC and RMS output voltages from the multimeter.",
    "Sketch or photograph the output waveform, noting the conduction angle.",
    "Unplug, rebuild as the centre-tap full-wave circuit, and repeat the measurements.",
    "Unplug, rebuild as the bridge rectifier, and repeat the measurements.",
    "Add the 470 µF capacitor across the load of the bridge rectifier and record the new DC output, the peak-to-peak ripple and the waveform.",
    "Compute the ripple factor and efficiency for all three unfiltered configurations from your readings.",
    "Compare the measured ripple with the value predicted by I_L / (f C) for the filtered case.",
  ],
  formulas: [
    {
      expression: "V_dc = V_m / π",
      caption: "Ideal DC output, half-wave",
      variables: [
        { symbol: "V_dc", meaning: "Mean (DC) output voltage", unit: "V" },
        { symbol: "V_m", meaning: "Peak secondary voltage, after the diode drop", unit: "V" },
      ],
      note: "≈ 0.318 V_m. The diode drop of about 0.7 V is subtracted from V_m first.",
    },
    {
      expression: "V_dc = 2V_m / π",
      caption: "Ideal DC output, full-wave (centre-tap or bridge)",
      variables: [
        { symbol: "V_dc", meaning: "Mean (DC) output voltage", unit: "V" },
        { symbol: "V_m", meaning: "Peak voltage of one half secondary", unit: "V" },
      ],
      note: "≈ 0.637 V_m. A bridge has two diode drops in the path, so subtract about 1.4 V from the secondary peak.",
    },
    {
      expression: "r = √((V_rms / V_dc)² − 1)",
      caption: "Ripple factor from the AC and DC components",
      variables: [
        { symbol: "r", meaning: "Ripple factor", unit: "—" },
        { symbol: "V_rms", meaning: "RMS value of the output", unit: "V" },
        { symbol: "V_dc", meaning: "Mean value of the output", unit: "V" },
      ],
      note: "Ideal values: 1.21 for half-wave, 0.483 for full-wave. Lower is better.",
    },
    {
      expression: "η = (V_dc / V_rms)²",
      caption: "Rectification efficiency",
      variables: [
        { symbol: "η", meaning: "Efficiency", unit: "—" },
        { symbol: "V_dc", meaning: "Mean output voltage", unit: "V" },
        { symbol: "V_rms", meaning: "RMS output voltage", unit: "V" },
      ],
      note: "Ideal maxima: 4/π² ≈ 40.5 % half-wave, 8/π² ≈ 81.1 % full-wave. Textbooks often quote the rounded 40.6 % and 81.2 %.",
    },
    {
      expression: "V_r(p-p) ≈ I_L / (f C)",
      caption: "Peak-to-peak ripple with a reservoir capacitor",
      variables: [
        { symbol: "V_r(p-p)", meaning: "Peak-to-peak ripple voltage", unit: "V" },
        { symbol: "I_L", meaning: "Load current", unit: "A" },
        { symbol: "f", meaning: "Ripple frequency — 50 Hz half-wave, 100 Hz full-wave", unit: "Hz" },
        { symbol: "C", meaning: "Reservoir capacitance", unit: "F" },
      ],
      note: "Valid when C is large enough that the capacitor discharges almost linearly; it understates ripple at light load.",
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: ["Secondary peak V_m = 10 V into an ideal full-wave bridge", "Load current 50 mA", "C = 470 µF on a 50 Hz supply"],
    steps: [
      "V_dc = 2V_m / π = 2 × 10 / 3.1416",
      "V_dc = 6.37 V",
      "With the filter, ripple frequency f = 2 × 50 = 100 Hz",
      "V_r(p-p) = I_L / (f C) = 0.050 / (100 × 470 × 10⁻⁶)",
      "V_r(p-p) = 0.050 / 0.047 = 1.06 V",
    ],
    answer:
      "About 6.37 V DC with roughly 1.06 V of peak-to-peak ripple. A real bridge would lose a further ~1.4 V to its two conducting diodes.",
  },
  observations: [
    {
      caption: "Rectifier outputs without a filter",
      columns: [
        { key: "config", label: "Configuration", placeholder: "Half-wave" },
        { key: "vm", label: "Peak voltage V_m", unit: "V", placeholder: "0.0" },
        { key: "vdc", label: "DC output", unit: "V", placeholder: "0.00" },
        { key: "vrms", label: "RMS output", unit: "V", placeholder: "0.00" },
        { key: "r", label: "Ripple factor r", placeholder: "" },
      ],
      rows: 3,
      guidance: [
        "One row per configuration: half-wave, centre-tap, bridge.",
        "V_m comes from the oscilloscope; V_dc and V_rms come from the multimeter in DC and AC modes.",
        "Ripple factor is computed from your V_rms and V_dc — do not copy the textbook value.",
      ],
    },
    {
      caption: "Effect of the reservoir capacitor (bridge rectifier)",
      columns: [
        { key: "c", label: "Capacitance", unit: "µF", placeholder: "470" },
        { key: "vdc", label: "DC output", unit: "V", placeholder: "0.00" },
        { key: "ripple", label: "Ripple V_r(p-p)", unit: "V", placeholder: "0.000" },
      ],
      rows: 4,
      guidance: [
        "If your lab has several capacitors, repeat for each value — the ripple should fall roughly in proportion to capacitance.",
        "Measure ripple on the oscilloscope with AC coupling; a multimeter's AC range reads RMS, not peak-to-peak.",
      ],
    },
  ],
  result: [
    "The full-wave readings should show roughly twice the DC output of the half-wave circuit for the same secondary voltage, with ripple at twice the supply frequency.",
    "Compare measured ripple factors with the ideal references 1.21 for half-wave and 0.483 for full-wave; report the deviation after accounting for diode drops.",
    "The filtered bridge readings should show reduced ripple, which can be compared with I_L / (f C).",
    "Use the readings saved from each configuration when reporting the comparison; these guide values are not guaranteed measurements.",
  ],
  precautions: [
    "The mains side of the transformer is lethal. Never rewire it; use a pre-built module and have the instructor check the connection.",
    "Observe electrolytic capacitor polarity. A reversed capacitor can vent or explode.",
    "Do not exceed the capacitor's voltage rating; a 12 V secondary peaks at about 17 V, so a 25 V part is the minimum.",
    "Discharge the reservoir capacitor after switching off — it holds a charge and can give a shock.",
    "Keep the oscilloscope ground clip on the common reference only; connecting it to a live point can short the circuit through the instrument.",
    "Switch off and unplug before changing any connection.",
  ],
  vivaQuiz: [
    {
      id: "rectifier-ripple-frequency",
      topic: "Rectification",
      difficulty: "Beginner",
      question: "For a full-wave rectifier supplied by a sinusoid of frequency f, what is the fundamental ripple frequency before filtering?",
      options: [
        { id: "a", text: "2f, because both half-cycles produce output pulses." },
        { id: "b", text: "f/2, because alternate half-cycles are removed." },
        { id: "c", text: "f, for every full-wave configuration." },
      ],
      correctOptionId: "a",
      explanation: "A full-wave circuit produces one output pulse per half-cycle, so the ripple repetition rate is twice the input frequency.",
    },
    {
      id: "rectifier-bridge-path",
      topic: "Bridge rectifier",
      difficulty: "Intermediate",
      question: "How many bridge diodes normally conduct in series with the load during each half-cycle?",
      options: [
        { id: "a", text: "Two." },
        { id: "b", text: "One." },
        { id: "c", text: "All four." },
      ],
      correctOptionId: "a",
      explanation: "One diode pair conducts on one half-cycle and the other pair on the next. Each current path contains two forward-biased diodes.",
    },
    {
      id: "rectifier-ripple-capacitor",
      topic: "Filtering",
      difficulty: "Advanced",
      question: "In the approximate capacitor-filter relation ΔV ≈ I_L/(f_r C), what does f_r represent?",
      options: [
        { id: "a", text: "The ripple repetition frequency at the rectifier output." },
        { id: "b", text: "The capacitor's rated voltage." },
        { id: "c", text: "The load's power factor." },
      ],
      correctOptionId: "a",
      explanation: "The approximation uses the frequency at which the capacitor is replenished. For ideal full-wave rectification, f_r is about twice the AC input frequency; real ripple also depends on load and conduction intervals.",
    },
  ],
  viva: [
    {
      question: "Why is the ripple frequency of a full-wave rectifier twice the supply frequency?",
      answer:
        "Both half cycles are steered into the load, so the output produces one hump per half cycle rather than one per full cycle. At a 50 Hz supply that is 100 humps per second, so the fundamental ripple component is at 100 Hz.",
    },
    {
      question: "What is the peak inverse voltage of each configuration?",
      answer:
        "Half-wave: V_m, because the single diode sees the full peak in reverse while it is off. Centre-tap full-wave: 2V_m, because the non-conducting diode sees its own half secondary plus the conducting one. Bridge: V_m, because two diodes share the reverse voltage — which is a major practical advantage.",
    },
    {
      question: "Why does the bridge rectifier need four diodes instead of two?",
      answer:
        "It has no centre tap to provide a return path. On each half cycle one pair conducts and the other pair blocks, so the current path is completed through the bridge rather than through a transformer tap.",
    },
    {
      question: "How does a reservoir capacitor reduce ripple?",
      answer:
        "It stores charge at the peak of each pulse and releases it into the load while the diodes are reverse biased. The load therefore sees a slowly decaying voltage instead of a drop to zero, which raises the mean output and flattens the waveform.",
    },
    {
      question: "What is the disadvantage of a larger filter capacitor?",
      answer:
        "It draws a large surge current at switch-on while it charges, which stresses the diodes and the transformer, and it holds a dangerous charge after power-down. Physically it is also larger and more expensive.",
    },
    {
      question: "Why is the measured efficiency lower than the theoretical value?",
      answer:
        "The ideal analysis assumes ideal diodes and a purely resistive load. Real diodes drop 0.7 V each, the transformer has winding resistance and losses, and the ripple makes the RMS value larger than the ideal calculation assumes.",
    },
  ],
  contentNotes: [
    "The ideal constants 4/π² and 8/π² are exact; the frequently quoted 40.6 % and 81.2 % are rounded values, and the two differ only in the last digit.",
    "The ripple expression I_L/(f C) is an approximation that assumes a linear discharge; measured ripple will differ at light load, where the capacitor discharges exponentially rather than linearly.",
    "If your lab supplies a 12–0–12 V transformer, the peak of one half secondary is 12 × √2 ≈ 17 V, which must not exceed the capacitor's voltage rating.",
  ],
};

const BJT_COMMON_EMITTER: Experiment = {
  slug: "bjt-common-emitter",
  title: "BJT Common Emitter Characteristics",
  category: "electronics",
  summary:
    "Measure the input and output characteristics of an NPN transistor in common-emitter configuration and find its current gain.",
  level: "Core",
  keywords: [
    "bjt",
    "transistor",
    "common emitter",
    "input characteristics",
    "output characteristics",
    "current gain",
    "beta",
    "alpha",
    "active region",
    "saturation",
    "cut-off",
    "bc547",
  ],
  objectives: [
    "Plot the input characteristic (base current against base-emitter voltage) at a fixed collector-emitter voltage.",
    "Plot the output characteristic (collector current against collector-emitter voltage) for several fixed base currents.",
    "Determine the DC current gain β at a chosen operating point.",
    "Identify the cut-off, active and saturation regions on your output curves.",
  ],
  apparatus: [
    {
      name: "NPN transistor",
      specification: "BC547 — I_C(max) = 100 mA, V_CEO = 45 V, h_FE typically 110–800",
    },
    { name: "Regulated DC supply", specification: "0–30 V, or two independent 0–15 V outputs" },
    { name: "Base potentiometer", specification: "1 MΩ, to set the base current in small steps" },
    { name: "Collector resistor", specification: "1 kΩ, ¼ W — limits collector current" },
    { name: "Microammeter", specification: "0–100 µA, for base current" },
    { name: "Milliammeter", specification: "0–50 mA, for collector current" },
    { name: "Digital voltmeters × 2", specification: "For V_BE and V_CE" },
    { name: "Breadboard and connecting wires" },
  ],
  theory: [
    {
      heading: "Three terminals, two junctions",
      paragraphs: [
        "A bipolar junction transistor is two PN junctions sharing a thin middle region. In an NPN device the emitter is n-type, the base p-type and the collector n-type. The base is deliberately thin and lightly doped, which is what makes the transistor work: most carriers injected from the emitter cross the base without recombining.",
        "Because the base is thin, the base current needed to control a much larger collector current is small. That ratio is the whole point of the device.",
      ],
    },
    {
      heading: "Regions of operation",
      paragraphs: [
        "With both junctions reverse biased the device is cut off: only leakage flows. With the base-emitter junction forward biased and the base-collector junction reverse biased, the device is in the active region, where the collector current is set almost entirely by the base current.",
        "With both junctions forward biased the device saturates: the collector current stops following the base current and is limited by the external circuit instead. A switch uses cut-off and saturation; an amplifier uses the active region.",
      ],
    },
    {
      heading: "Why the common-emitter configuration",
      paragraphs: [
        "The emitter is the common terminal: the input is applied between base and emitter, and the output is taken between collector and emitter. This is the only one of the three configurations that gives both current gain and voltage gain, which is why it dominates amplifier design.",
        "Its input characteristic looks like a forward-biased diode, because that is exactly what the base-emitter junction is. Its output characteristic is a family of nearly flat curves: once V_CE is above a few tenths of a volt, I_C depends on I_B rather than on V_CE.",
      ],
    },
    {
      heading: "Gain, and the limits of the model",
      paragraphs: [
        "The DC current gain is β = I_C / I_B, and the emitter current is the sum of the other two, I_E = I_C + I_B. The two gain definitions are linked by β = α / (1 − α), where α = I_C / I_E is always slightly below 1.",
        "β is not a constant. It varies with collector current, with temperature, and between two transistors of the same part number — a BC547 may sit anywhere in the 110–800 range. That is why a design never depends on an exact β.",
        "The curves also slope slightly upward in the active region. Raising V_CE narrows the effective base width, which increases β a little: the Early effect. The extrapolated voltage at which the curves would meet the axis is the Early voltage.",
      ],
    },
  ],
  setup: {
    intro:
      "The base circuit sets the input and the collector circuit sets the output; the emitter is common to both. Note the pin order of the part you are issued — it is not the same for every transistor.",
    connections: [
      { from: "Emitter", to: "Common ground rail", note: "This makes the emitter the common terminal." },
      { from: "Base", to: "Microammeter +" },
      { from: "Microammeter −", to: "1 MΩ potentiometer wiper" },
      { from: "1 MΩ potentiometer top", to: "Supply +" },
      { from: "Collector", to: "Milliammeter +" },
      { from: "Milliammeter −", to: "1 kΩ collector resistor" },
      { from: "1 kΩ collector resistor", to: "Supply +" },
      {
        from: "Voltmeter 1",
        to: "Across base and emitter",
        note: "Reads V_BE directly.",
      },
      {
        from: "Voltmeter 2",
        to: "Across collector and emitter",
        note: "Reads V_CE, not the voltage across the collector resistor.",
      },
    ],
    checks: [
      "Confirm the pinout from the datasheet before wiring; swapping collector and emitter gives meaningless curves.",
      "Start with the base potentiometer at minimum so I_B begins near zero.",
      "Verify the supply polarity — an NPN device needs a positive collector and a positive base with respect to the emitter.",
    ],
  },
  procedure: [
    "Wire the circuit and have it checked with the supply off.",
    "For the input characteristic, set V_CE to a fixed value such as 1 V using the collector supply.",
    "Increase the base potentiometer from zero in small steps, recording V_BE and I_B at each step until I_B reaches about 60 µA.",
    "Repeat the input sweep at a second fixed V_CE, such as 10 V, and note how little the curve moves.",
    "For the output characteristic, set I_B to a fixed value such as 20 µA.",
    "Vary V_CE from 0 V upwards in steps, recording I_C, until V_CE reaches about 10 V.",
    "Repeat the output sweep for I_B = 40 µA and I_B = 60 µA, keeping the base current constant at each value as you change V_CE.",
    "Plot the input characteristic and the output characteristic family on separate graphs.",
    "From the output curves, compute β at V_CE = 5 V for each base current and compare the three values.",
  ],
  formulas: [
    {
      expression: "β = I_C / I_B",
      caption: "DC current gain in common-emitter configuration",
      variables: [
        { symbol: "β", meaning: "DC current gain (h_FE)", unit: "—" },
        { symbol: "I_C", meaning: "Collector current", unit: "A" },
        { symbol: "I_B", meaning: "Base current", unit: "A" },
      ],
      note: "Measured at a stated V_CE. β falls at very low and very high collector currents.",
    },
    {
      expression: "I_E = I_C + I_B",
      caption: "Kirchhoff's current law at the transistor",
      variables: [
        { symbol: "I_E", meaning: "Emitter current", unit: "A" },
        { symbol: "I_C", meaning: "Collector current", unit: "A" },
        { symbol: "I_B", meaning: "Base current", unit: "A" },
      ],
    },
    {
      expression: "β = α / (1 − α)   and   α = β / (1 + β)",
      caption: "Relation between the two gain definitions",
      variables: [
        { symbol: "α", meaning: "Common-base current gain, I_C / I_E", unit: "—" },
        { symbol: "β", meaning: "Common-emitter current gain, I_C / I_B", unit: "—" },
      ],
      note: "α is always slightly less than 1, so β can be large while α stays near unity.",
    },
    {
      expression: "r_in = ΔV_BE / ΔI_B   (V_CE constant)",
      caption: "Input resistance",
      variables: [
        { symbol: "r_in", meaning: "Dynamic input resistance", unit: "Ω" },
        { symbol: "ΔV_BE", meaning: "Change in base-emitter voltage", unit: "V" },
        { symbol: "ΔI_B", meaning: "Change in base current", unit: "A" },
      ],
    },
    {
      expression: "r_out = ΔV_CE / ΔI_C   (I_B constant)",
      caption: "Output resistance",
      variables: [
        { symbol: "r_out", meaning: "Dynamic output resistance", unit: "Ω" },
        { symbol: "ΔV_CE", meaning: "Change in collector-emitter voltage", unit: "V" },
        { symbol: "ΔI_C", meaning: "Change in collector current", unit: "A" },
      ],
      note: "The output resistance is high precisely because the curves are nearly flat.",
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: ["At V_CE = 5 V: I_B = 40 µA and I_C = 4 mA", "Between V_CE = 5 V and 10 V at fixed I_B: I_C changes by 0.2 mA"],
    steps: [
      "β = I_C / I_B = 4 × 10⁻³ / 40 × 10⁻⁶",
      "β = 100",
      "α = β / (1 + β) = 100 / 101 = 0.990",
      "r_out = ΔV_CE / ΔI_C = (10 − 5) / (0.2 × 10⁻³)",
      "r_out = 5 / 0.0002 = 25 kΩ",
    ],
    answer:
      "β = 100, α = 0.990 and an output resistance of about 25 kΩ. Note that a 0.2 mA change over 5 V is the Early effect, not measurement error.",
  },
  observations: [
    {
      caption: "Input characteristics — V_BE against I_B",
      columns: [
        { key: "vce", label: "V_CE held at", unit: "V", placeholder: "1" },
        { key: "vbe", label: "V_BE", unit: "V", placeholder: "0.000" },
        { key: "ib", label: "I_B", unit: "µA", placeholder: "0.0" },
      ],
      rows: 10,
      guidance: [
        "Run the sweep twice at two different V_CE values and compare the curves; they should be nearly identical in the active region.",
        "The curve is a forward-biased diode characteristic — V_BE barely changes once I_B starts to flow.",
      ],
    },
    {
      caption: "Output characteristics — I_C against V_CE",
      columns: [
        { key: "vce", label: "V_CE", unit: "V", placeholder: "0.0" },
        { key: "ic20", label: "I_C at I_B = 20 µA", unit: "mA", placeholder: "0.00" },
        { key: "ic40", label: "I_C at I_B = 40 µA", unit: "mA", placeholder: "0.00" },
        { key: "ic60", label: "I_C at I_B = 60 µA", unit: "mA", placeholder: "0.00" },
      ],
      rows: 9,
      guidance: [
        "Hold the base current at the value in the column heading while you sweep V_CE.",
        "The steep part near V_CE = 0 is the saturation region; the flat part is the active region.",
        "Compute β at a fixed V_CE row by dividing I_C by the base current for that column.",
      ],
    },
  ],
  result: [
    "The input readings should resemble the base-emitter forward characteristic: I_B rises exponentially with V_BE and is nearly independent of V_CE over the tested range.",
    "The output readings should show a steep saturation region and a nearly flat active region in which I_C is set mainly by I_B.",
    "A β calculated from the saved readings can be useful in the active region, but it varies between operating points on the same device.",
    "Report the β calculated from your saved readings, not the datasheet typical.",
  ],
  precautions: [
    "Never exceed the collector current or power rating; for the BC547 that is 100 mA, and this experiment should stay below 20 mA.",
    "Always keep the base resistor in circuit. A base-emitter junction connected directly across a supply will draw destructive current.",
    "Confirm the pinout before powering up; reversing collector and emitter can permanently damage the device.",
    "Increase the base current in small steps — the collector current follows β times faster than you expect.",
    "Switch off before changing any connection, and do not touch a transistor that is warm.",
  ],
  vivaQuiz: [
    {
      id: "bjt-beta",
      topic: "Common-emitter characteristics",
      difficulty: "Beginner",
      question: "How is the common-emitter current gain β defined in the active region?",
      options: [
        { id: "a", text: "I_C / I_B." },
        { id: "b", text: "I_B / I_C." },
        { id: "c", text: "I_E / I_C." },
      ],
      correctOptionId: "a",
      explanation: "For common-emitter operation, β is the collector current divided by the base current at the stated operating point.",
    },
    {
      id: "bjt-active-junctions",
      topic: "Operating regions",
      difficulty: "Intermediate",
      question: "Which junction bias condition characterizes a transistor in the forward-active region?",
      options: [
        { id: "a", text: "Base-emitter forward biased and base-collector reverse biased." },
        { id: "b", text: "Both base-emitter and base-collector junctions forward biased." },
        { id: "c", text: "Both junctions reverse biased." },
      ],
      correctOptionId: "a",
      explanation: "In the forward-active region, the forward-biased base-emitter junction injects carriers and the reverse-biased base-collector junction collects them.",
    },
    {
      id: "bjt-saturation",
      topic: "Operating regions",
      difficulty: "Advanced",
      question: "What limits collector current once a common-emitter transistor is driven into saturation?",
      options: [
        { id: "a", text: "The external collector circuit and supply, rather than βI_B alone." },
        { id: "b", text: "A fixed collector current equal to the base current." },
        { id: "c", text: "The reverse leakage current of the base-emitter junction." },
      ],
      correctOptionId: "a",
      explanation: "In saturation both transistor junctions are forward biased. The external load and supply limit I_C, so additional base drive does not produce the active-region βI_B relation.",
    },
  ],
  viva: [
    {
      question: "Why is the common-emitter configuration the most widely used?",
      answer:
        "It is the only configuration that provides both current gain and voltage gain, so a single stage can produce a large power gain. Its input resistance is moderate and its output resistance is high, which suits voltage amplification.",
    },
    {
      question: "What is the relation between α and β?",
      answer:
        "α = I_C/I_E and β = I_C/I_B. Since I_E = I_C + I_B, β = α/(1 − α) and α = β/(1 + β). Because α is slightly below 1, β is large — a typical α of 0.99 gives β = 99.",
    },
    {
      question: "Why is the base made thin and lightly doped?",
      answer:
        "So that carriers injected from the emitter cross it without recombining. Recombination is what produces base current; keeping it small means a small base current controls a large collector current, which is where the gain comes from.",
    },
    {
      question: "What is the difference between the active and saturation regions?",
      answer:
        "In the active region the base-collector junction is reverse biased and I_C is set by I_B. In saturation both junctions are forward biased, I_C is limited by the external collector circuit, and further increases in I_B do not raise I_C.",
    },
    {
      question: "Why does the collector current rise slightly as V_CE increases?",
      answer:
        "Because raising V_CE widens the collector depletion region and narrows the effective base, so fewer carriers recombine there and β rises a little. This is the Early effect, and the extrapolated voltage at which the curves meet is the Early voltage.",
    },
    {
      question: "Is β a constant for a given transistor?",
      answer:
        "No. It varies with collector current, with temperature, and between devices of the same part number — a BC547 may be anywhere from 110 to 800. Designs use negative feedback or emitter degeneration so the circuit does not depend on the exact value.",
    },
  ],
  contentNotes: [
    "The BC547 ratings (I_C = 100 mA, V_CEO = 45 V) and the h_FE range of 110–800 are datasheet figures; confirm them against the part you are issued, as 2N2222 and BC548 are also common in teaching labs.",
    "Pinout differs between transistors and packages. Always read it from the datasheet rather than from this list.",
    "The Early effect makes the output curves slightly non-flat; a student who reports a perfectly horizontal active region has probably smoothed the data.",
  ],
};

const OPAMP_AMPLIFIERS: Experiment = {
  slug: "opamp-amplifiers",
  title: "Op-Amp Inverting and Non-Inverting Amplifiers",
  category: "electronics",
  summary:
    "Build both closed-loop op-amp configurations, measure their gain and compare it with the resistor ratio that predicts it.",
  level: "Core",
  keywords: [
    "op amp",
    "operational amplifier",
    "inverting amplifier",
    "non-inverting amplifier",
    "gain",
    "virtual ground",
    "feedback",
    "741",
    "slew rate",
    "bandwidth",
  ],
  objectives: [
    "Measure the voltage gain of an inverting amplifier and compare it with −R_f/R₁.",
    "Measure the voltage gain of a non-inverting amplifier and compare it with 1 + R_f/R₁.",
    "Observe the 180° phase inversion in one configuration and its absence in the other.",
    "Find the frequency at which the measured gain falls, and relate it to the gain-bandwidth product.",
  ],
  apparatus: [
    {
      name: "Operational amplifier",
      specification: "µA741 — typical GBW 1 MHz, slew rate 0.5 V/µs, supplies up to ±18 V",
    },
    { name: "Dual DC power supply", specification: "±12 V, with a common ground" },
    { name: "Signal generator", specification: "Sine wave, 10 Hz – 100 kHz" },
    { name: "Digital storage oscilloscope", specification: "Two channels, for input and output" },
    { name: "Resistors", specification: "1 kΩ and 10 kΩ, 1 % — the gain is only as good as these" },
    { name: "Breadboard and connecting wires" },
  ],
  theory: [
    {
      heading: "What feedback does",
      paragraphs: [
        "An op-amp on its own has an enormous open-loop gain — around 10⁵ for a 741 — which is far too much and far too variable to use directly. Feedback takes a fraction of the output back to the inverting input, and the closed-loop gain then depends only on the resistors that set that fraction.",
        "This is the central idea: the amplifier's own gain is almost irrelevant. A precise result comes from imprecise parts, provided there is enough excess gain to spare.",
      ],
    },
    {
      heading: "The two rules that make analysis easy",
      paragraphs: [
        "With negative feedback and an ideal op-amp, the difference between the two inputs is driven to almost zero — the virtual short. And because the inputs draw negligible current, the current into each input is zero.",
        "Together these two rules give every result in this experiment. In the inverting circuit the non-inverting input is grounded, so the inverting input sits at almost exactly 0 V: a virtual ground. The current through R₁ is therefore V_in/R₁, and all of it must flow through R_f, because none can enter the op-amp.",
      ],
    },
    {
      heading: "Inverting configuration",
      paragraphs: [
        "The input drives R₁, which meets the inverting input. R_f connects the output back to the same node, and the non-inverting input is grounded.",
        "Since the inverting node is a virtual ground, the output must move in the opposite direction to the input to keep that node at zero. Hence the minus sign in A_v = −R_f/R₁, and the 180° phase shift you will see on the oscilloscope.",
      ],
    },
    {
      heading: "Non-inverting configuration",
      paragraphs: [
        "The input now goes to the non-inverting terminal, and a divider of R_f and R₁ from output to ground feeds the inverting terminal. The output must rise high enough that the divided fraction equals the input, giving A_v = 1 + R_f/R₁.",
        "The gain therefore can never fall below 1, and the output is in phase with the input. The input impedance is very high because the input goes straight into the op-amp terminal rather than through R₁.",
      ],
    },
    {
      heading: "Why the gain falls at high frequency",
      paragraphs: [
        "The open-loop gain is not constant: it rolls off at 20 dB per decade above a few hertz and reaches unity at the gain-bandwidth product, about 1 MHz for a 741. The approximate closed-loop bandwidth is GBW divided by noise gain; for an inverting amplifier, noise gain is 1 + R_f/R₁, while for a non-inverting amplifier it equals its closed-loop gain.",
        "A second limit appears at large signals: the output can only change so fast. With a slew rate of 0.5 V/µs, a 1 V peak sine wave is already distorted above about 80 kHz, whatever the small-signal bandwidth suggests.",
      ],
    },
  ],
  setup: {
    intro:
      "Both configurations need a dual supply with a solid common ground, and the signal generator's ground must be the same node. The resistor pairs are swapped between the two circuits, not rebuilt from scratch.",
    connections: [
      { from: "Supply +12 V", to: "Op-amp V+ pin (pin 7 on a 741)" },
      { from: "Supply −12 V", to: "Op-amp V− pin (pin 4 on a 741)" },
      { from: "Supply common", to: "Ground rail" },
      {
        from: "Signal generator output",
        to: "R₁ (1 kΩ), inverting circuit",
        note: "The free end of R₁ goes to the inverting input, pin 2.",
      },
      { from: "R₁ far end", to: "Inverting input (pin 2)" },
      { from: "R_f (10 kΩ)", to: "Between pin 2 and the output (pin 6)" },
      { from: "Non-inverting input (pin 3)", to: "Ground" },
      {
        from: "Signal generator output",
        to: "Non-inverting input (pin 3), non-inverting circuit",
        note: "Rebuild: the input moves to pin 3, and R₁ now goes from pin 2 to ground.",
      },
      { from: "R_f (10 kΩ)", to: "Between pin 2 and the output (pin 6)" },
      { from: "R₁ (1 kΩ)", to: "Between pin 2 and ground, non-inverting configuration" },
      {
        from: "Oscilloscope channel 1",
        to: "Input signal",
        note: "Channel 2 to the output, so gain and phase can be read at the same time.",
      },
    ],
    checks: [
      "Confirm both supply rails are present before connecting the signal generator — a 741 with one rail missing does nothing useful.",
      "Check the resistor values with a multimeter; the predicted gain is only as accurate as they are.",
      "Set the generator to a small amplitude, around 0.5 V peak, so the output stays well inside the ±12 V rails.",
    ],
  },
  circuitAnalysis: OPAMP_CIRCUIT_ANALYSIS,
  procedure: [
    "Wire the inverting configuration and have it checked with the supplies off.",
    "Set the generator to a 1 kHz sine wave and confirm about 0.5 V peak on channel 1.",
    "Observe the output on channel 2 and record both input and output peak voltages; calculate the measured gain from V_out/V_in.",
    "Note the phase relationship between input and output: in the inverting circuit they are 180° apart.",
    "Record the input and output for several amplitudes up to about 1 V peak, checking that the output does not clip against the rails.",
    "Rebuild as the non-inverting circuit and repeat the gain and phase measurements.",
    "Sweep the frequency upward in steps and record the gain at each step until it has fallen to 0.707 of its low-frequency value.",
    "For the non-inverting circuit, use its closed-loop gain for the gain-bandwidth estimate; for the inverting circuit, use noise gain (1 + R_f/R₁), not the magnitude of the signal gain.",
    "At a frequency well above the small-signal limit, increase the amplitude until the output visibly becomes a triangle wave, and note the frequency and amplitude at which that begins.",
  ],
  formulas: [
    {
      expression: "A_v = −R_f / R₁",
      caption: "Closed-loop gain, inverting amplifier",
      variables: [
        { symbol: "A_v", meaning: "Closed-loop voltage gain", unit: "—" },
        { symbol: "R_f", meaning: "Feedback resistor", unit: "Ω" },
        { symbol: "R₁", meaning: "Input resistor", unit: "Ω" },
      ],
      note: "The minus sign means a 180° phase inversion. Valid while the open-loop gain greatly exceeds the closed-loop gain.",
    },
    {
      expression: "A_v = 1 + R_f / R₁",
      caption: "Closed-loop gain, non-inverting amplifier",
      variables: [
        { symbol: "A_v", meaning: "Closed-loop voltage gain", unit: "—" },
        { symbol: "R_f", meaning: "Feedback resistor, output to inverting input", unit: "Ω" },
        { symbol: "R₁", meaning: "Resistor from inverting input to ground", unit: "Ω" },
      ],
      note: "Never below 1: with R_f = 0 the amplifier becomes a unity-gain buffer.",
    },
    {
      expression: "GBW ≈ A_noise × f_−3dB",
      caption: "Gain-bandwidth product",
      variables: [
        { symbol: "GBW", meaning: "Gain-bandwidth product", unit: "Hz" },
        { symbol: "A_noise", meaning: "Noise gain; 1 + R_f/R₁ for the inverting configuration", unit: "—" },
        { symbol: "f_−3dB", meaning: "Frequency at which gain falls to 0.707 of its low-frequency value", unit: "Hz" },
      ],
      note: "About 1 MHz for a µA741. Use noise gain for the inverting configuration; doubling noise gain halves the approximate bandwidth.",
    },
    {
      expression: "f_max = SR / (2π V_p)",
      caption: "Slew-rate limit for a sine wave of peak amplitude V_p",
      variables: [
        { symbol: "f_max", meaning: "Highest undistorted frequency", unit: "Hz" },
        { symbol: "SR", meaning: "Slew rate, 0.5 V/µs for a 741", unit: "V/s" },
        { symbol: "V_p", meaning: "Peak output voltage", unit: "V" },
      ],
    },
  ],
  example: {
    label: "Illustrative working — these are not lab readings",
    given: ["R_f = 10 kΩ", "R₁ = 1 kΩ", "µA741 with GBW = 1 MHz and SR = 0.5 V/µs", "Output amplitude 1 V peak"],
    steps: [
      "Inverting gain: A_v = −R_f/R₁ = −10 000/1 000 = −10",
      "Non-inverting gain: A_v = 1 + R_f/R₁ = 1 + 10 = 11",
      "Small-signal bandwidth, inverting: noise gain = 1 + R_f/R₁ = 11; f_−3dB ≈ GBW/A_noise = 1 MHz/11 = 90.9 kHz",
      "Slew-rate limit at 1 V peak: f_max = 0.5 × 10⁶ / (2π × 1) = 79.6 kHz",
    ],
    answer:
      "Gains of −10 and +11, with an inverting noise-gain bandwidth of about 90.9 kHz. In practice the slew rate limits a 1 V signal to about 80 kHz first, so the output distorts before the small-signal bandwidth is reached — a result worth observing directly.",
  },
  observations: [
    {
      caption: "Measured gain and phase",
      columns: [
        { key: "config", label: "Configuration", placeholder: "Inverting" },
        { key: "vin", label: "Input peak", unit: "V", placeholder: "0.00" },
        { key: "vout", label: "Output peak", unit: "V", placeholder: "0.00" },
        { key: "gain", label: "Measured gain", placeholder: "" },
        { key: "phase", label: "Phase", placeholder: "in phase" },
      ],
      rows: 2,
      guidance: [
        "One row for each configuration, at 1 kHz.",
        "Measured gain is output peak divided by input peak — take both from the same oscilloscope capture.",
        "The sign of the gain shows up as phase: inverting is 180° out of phase with the input.",
      ],
    },
    {
      caption: "Frequency response",
      columns: [
        { key: "f", label: "Frequency", unit: "Hz", placeholder: "1000" },
        { key: "vin", label: "Input peak", unit: "V", placeholder: "0.50" },
        { key: "vout", label: "Output peak", unit: "V", placeholder: "0.00" },
        { key: "gain", label: "Gain", placeholder: "" },
        { key: "note", label: "Waveform", placeholder: "sine / distorted" },
      ],
      rows: 8,
      guidance: [
        "Keep the input amplitude constant across the whole sweep, or the gain column will not mean anything.",
        "Note where the output stops being a clean sine wave — that is the slew-rate limit, not the bandwidth limit.",
        "The −3 dB point is where the gain falls to 0.707 of its value at 1 kHz.",
      ],
    },
  ],
  result: [
    "The saved measurements should show that both gains are set mainly by resistor ratios, demonstrating the practical value of negative feedback.",
    "The inverting readings should show a 180° phase inversion; the non-inverting readings should remain in phase, with gain not below 1 in the ideal model.",
    "The saved frequency sweep can be compared with the approximately constant gain-bandwidth-product model.",
    "At large amplitudes, the saved waveform and frequency readings may show slew limiting before the small-signal bandwidth limit; report it only if observed.",
  ],
  precautions: [
    "Use a dual supply with a common ground. A single supply will not work for this circuit without additional biasing.",
    "Do not exceed the supply rating of the op-amp — ±18 V for a 741. Reverse supply polarity destroys it.",
    "Keep the output within the supply rails; a clipped output means the gain or the input amplitude is wrong for the circuit.",
    "Do not connect a capacitor directly across the output to ground — capacitive loads make many op-amps unstable.",
    "Check resistor values with a meter before trusting the predicted gain, and switch off before rewiring.",
  ],
  vivaQuiz: [
    {
      id: "opamp-inverting-gain",
      topic: "Inverting amplifier",
      difficulty: "Beginner",
      question: "For an ideal inverting amplifier with negative feedback, what is the closed-loop voltage gain?",
      options: [
        { id: "a", text: "−R_f/R_in." },
        { id: "b", text: "1 + R_f/R_in." },
        { id: "c", text: "R_in/R_f with no sign change." },
      ],
      correctOptionId: "a",
      explanation: "The feedback resistor and input resistor set the inverting gain, and the negative sign indicates a 180° phase inversion.",
    },
    {
      id: "opamp-virtual-ground",
      topic: "Negative feedback",
      difficulty: "Intermediate",
      question: "When does the inverting input of an op-amp circuit behave approximately as a virtual ground?",
      options: [
        { id: "a", text: "With negative feedback and operation in the linear region, when the other input is grounded." },
        { id: "b", text: "Whenever the op-amp power is switched off." },
        { id: "c", text: "Only when the output is saturated at a supply rail." },
      ],
      correctOptionId: "a",
      explanation: "Negative feedback drives the input difference close to zero while the amplifier remains within its linear operating range. The node is near ground potential but is not physically connected to ground.",
    },
    {
      id: "opamp-noninverting-gain",
      topic: "Non-inverting amplifier",
      difficulty: "Advanced",
      question: "For a non-inverting amplifier with R_f from output to the inverting input and R_g from that input to ground, what is the ideal gain?",
      options: [
        { id: "a", text: "1 + R_f/R_g." },
        { id: "b", text: "−R_f/R_g." },
        { id: "c", text: "R_g/R_f." },
      ],
      correctOptionId: "a",
      explanation: "The ideal non-inverting closed-loop gain is 1 + R_f/R_g, so it is at least unity for non-negative resistor values.",
    },
  ],
  viva: [
    {
      question: "What is a virtual ground, and why does the inverting input behave like one?",
      answer:
        "It is a node held at almost 0 V without being connected to ground. When negative feedback is operating and the op-amp remains in its linear region rather than saturating, feedback forces the input difference close to zero; since the non-inverting input is grounded, the inverting input is driven near the same potential while drawing negligible current.",
    },
    {
      question: "Why can the non-inverting amplifier never have a gain below 1?",
      answer:
        "Its gain is 1 + R_f/R₁, and both resistors are non-negative, so the minimum is 1 when R_f = 0. In that case the output is fed straight back to the inverting input and the circuit is a unity-gain buffer.",
    },
    {
      question: "Why does the inverting amplifier invert the signal?",
      answer:
        "The inverting input is a virtual ground. If the input rises, the current through R₁ into that node increases; that current must come through R_f, so the output must fall to drive it. The output therefore moves opposite to the input.",
    },
    {
      question: "What is the gain-bandwidth product, and what does it mean practically?",
      answer:
        "It is the frequency at which the open-loop gain falls to 1 — about 1 MHz for a 741. Approximate closed-loop bandwidth is GBW divided by noise gain: for an inverting amplifier, noise gain is 1 + R_f/R₁; for a non-inverting amplifier it equals the closed-loop gain. Doubling noise gain therefore approximately halves the bandwidth.",
    },
    {
      question: "What is slew rate, and how is it different from bandwidth?",
      answer:
        "Slew rate is the maximum rate of change of the output voltage, 0.5 V/µs for a 741. Bandwidth is a small-signal limit; slew rate is a large-signal limit. A fast sine wave of large amplitude can be slew-limited even when it is well inside the small-signal bandwidth, and the output then becomes a triangle.",
    },
    {
      question: "Why is the gain measured with a resistor ratio rather than from the op-amp's open-loop gain?",
      answer:
        "The open-loop gain is enormous and varies widely between devices and with temperature. Negative feedback makes the closed-loop gain depend on the feedback network, which can be made precise, so the result is accurate despite the amplifier itself not being.",
    },
  ],
  contentNotes: [
    "The µA741 figures (GBW ≈ 1 MHz, slew rate ≈ 0.5 V/µs, maximum supply ±18 V) are datasheet typical values for the classic part; a TL071 or LM358 substituted on the bench has different limits, and the predicted bandwidth in the example would change.",
    "The pin numbers given are for the 8-pin DIP 741 package. Confirm from the datasheet for any other package or part.",
    "Gain error from resistor tolerance is not covered here; with 1 % resistors a predicted gain of 10 is accurate to a few percent at best.",
  ],
};

export const ELECTRONICS_EXPERIMENTS: readonly Experiment[] = [
  PN_JUNCTION,
  ZENER_DIODE,
  RECTIFIERS,
  BJT_COMMON_EMITTER,
  OPAMP_AMPLIFIERS,
];
