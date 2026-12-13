import type { VivaQuestion } from "./types";

/**
 * Basic Electrical Engineering — 22 questions.
 *
 * Every answer is written to be said out loud in a viva: the statement first,
 * then why it is true, then the limit of the model. Where a number appears it is
 * either a physical constant, a named datasheet figure, or an example that is
 * recomputed in the test suite so a typo cannot ship.
 */

const SUBJECT = "basic-electrical" as const;

export const BASIC_ELECTRICAL_QUESTIONS: readonly VivaQuestion[] = [
  {
    id: "ohms-law-statement",
    subject: SUBJECT,
    topic: "Ohm's Law",
    difficulty: "Easy",
    question: "State Ohm's law and give the three forms of its equation.",
    answer:
      "For a conductor held at constant temperature, the current through it is directly proportional to the potential difference across it, and the resistance is the constant of proportionality. Doubling the voltage doubles the current; doubling the resistance halves it. The law describes ohmic, linear elements only — a diode, a filament lamp or a thermistor does not obey it, because its resistance changes with voltage, temperature or light.",
    formula: "V = I R    I = V / R    R = V / I",
    example:
      "A 4.7 kΩ resistor with 9 V across it carries I = 9 / 4700 = 1.915 mA.",
    keywords: ["ohm", "V=IR", "linear", "ohmic", "proportional"],
  },
  {
    id: "resistance-vs-resistivity",
    subject: SUBJECT,
    topic: "Ohm's Law",
    difficulty: "Medium",
    question: "What is the difference between resistance and resistivity?",
    answer:
      "Resistance is a property of one particular piece of material and depends on its shape as well as its substance; it is measured in ohms. Resistivity is a property of the material alone, measured in ohm-metres, and says how strongly that material opposes current per unit length and cross-section. A long thin wire of copper has a much larger resistance than a short thick one even though both have the same resistivity. Resistivity itself rises with temperature in metals, because lattice vibrations scatter the electrons more often.",
    formula: "R = ρ L / A",
    example:
      "Copper has ρ ≈ 1.68 × 10⁻⁸ Ω·m, so 1 m of 1 mm² copper wire has R = 1.68 × 10⁻⁸ × 1 / (1 × 10⁻⁶) ≈ 0.017 Ω.",
    keywords: ["resistivity", "rho", "length", "area", "material"],
  },
  {
    id: "ohms-law-numeric",
    subject: SUBJECT,
    topic: "Ohm's Law",
    difficulty: "Easy",
    question:
      "A 1 kΩ resistor carries 12 mA. What is the voltage across it and what power does it dissipate?",
    answer:
      "The voltage follows directly from Ohm's law, and the power from any of the three power forms — they must agree. 12 mA through 1 kΩ gives 12 V. The dissipation is I²R = (12 mA)² × 1 kΩ = 144 mW, and V × I = 12 V × 12 mA gives the same 144 mW, which is the cross-check you should always do in a viva. A quarter-watt resistor would be marginal here, so a half-watt part is the sensible choice.",
    formula: "V = I R    P = V I = I² R = V² / R",
    example:
      "V = 0.012 × 1000 = 12 V;  P = 0.012² × 1000 = 0.144 W = 144 mW.",
    keywords: ["power", "dissipation", "watt", "numeric", "milliamp"],
  },
  {
    id: "filament-lamp-non-ohmic",
    subject: SUBJECT,
    topic: "Ohm's Law",
    difficulty: "Medium",
    question:
      "Why does a filament lamp not obey Ohm's law even though tungsten is a metal?",
    answer:
      "Ohm's law requires constant temperature, and a lamp filament is designed to violate that: it reaches roughly 2500 K in normal operation. The resistivity of tungsten rises steeply with temperature, so the resistance of the filament increases as the current increases. The V–I characteristic therefore curves over instead of staying a straight line, and the static resistance V/I at any point differs from the dynamic resistance ΔV/ΔI measured around that point. This is why the cold resistance of a lamp, measured with a multimeter, is several times lower than its resistance when lit.",
    formula: "R_static = V / I    R_dynamic = ΔV / ΔI",
    example:
      "A 60 W, 230 V lamp has a hot resistance of about 880 Ω, but a cold measurement is typically ten times lower.",
    keywords: ["filament", "lamp", "tungsten", "non-ohmic", "temperature"],
  },
  {
    id: "kcl-statement",
    subject: SUBJECT,
    topic: "Kirchhoff's Laws",
    difficulty: "Easy",
    question: "State Kirchhoff's current law and explain why it must hold.",
    answer:
      "At any node of a circuit, the total current entering equals the total current leaving — equivalently, the algebraic sum of the currents at a node is zero when entering currents are taken positive and leaving currents negative. It holds because charge is conserved and cannot pile up at a point in a steady-state circuit. If more charge arrived than left, the node would accumulate charge and its potential would keep changing, which contradicts the steady state.",
    formula: "Σ I_in = Σ I_out    or    Σ I = 0",
    example:
      "If 3.0 A enters a node and one branch carries 1.2 A away, the other branch must carry 1.8 A.",
    keywords: ["kcl", "current law", "node", "junction", "charge conservation"],
  },
  {
    id: "kvl-statement",
    subject: SUBJECT,
    topic: "Kirchhoff's Laws",
    difficulty: "Easy",
    question: "State Kirchhoff's voltage law and explain why it must hold.",
    answer:
      "Around any closed loop, the algebraic sum of the potential differences is zero — the rises equal the drops. It holds because the electric field is conservative: a charge that travels round a loop and returns to its starting point must have the same potential energy it began with, so the net work done on it by the field is zero. KVL is therefore energy conservation applied to a loop.",
    formula: "Σ V = 0    or    Σ V_rises = Σ V_drops",
    example:
      "In a loop with a 12 V supply, a 5 V drop and a 3 V drop, the remaining element must drop 4 V.",
    keywords: ["kvl", "voltage law", "loop", "mesh", "energy conservation"],
  },
  {
    id: "kirchhoff-independent-equations",
    subject: SUBJECT,
    topic: "Kirchhoff's Laws",
    difficulty: "Hard",
    question:
      "How many independent equations do Kirchhoff's laws give for a network with n nodes and b branches?",
    answer:
      "KCL supplies n − 1 independent equations, one for every node except one, because the equation at the last node is the sum of the others and adds no new information. KVL supplies b − (n − 1) independent loop equations, which is the number of independent meshes. Together they give b equations for the b branch currents, which is exactly determined. Writing KCL at every node, or KVL round every possible loop, produces a dependent set that cannot be solved by elimination.",
    formula: "KCL: n − 1    KVL: b − n + 1    total: b",
    example:
      "A two-loop network with 3 nodes and 5 branches needs 2 KCL and 3 KVL equations — 5 equations for 5 unknowns.",
    keywords: ["independent", "equations", "nodes", "branches", "meshes"],
  },
  {
    id: "kvl-source-internal-resistance",
    subject: SUBJECT,
    topic: "Kirchhoff's Laws",
    difficulty: "Medium",
    question:
      "A battery reads 9.0 V on open circuit but 8.4 V when it delivers 0.6 A. What is its internal resistance, and how does KVL explain the drop?",
    answer:
      "The open-circuit reading is the EMF; the loaded reading is the terminal voltage, which is lower by the drop across the internal resistance. KVL round the loop gives EMF = terminal voltage + I·r, so r = (9.0 − 8.4)/0.6 = 1 Ω. The drop is not a violation of KVL but a term in it: the internal resistance is simply another series element inside the source, and no real source is ideal.",
    formula: "E = V_terminal + I r    →    r = (E − V_terminal) / I",
    example: "r = (9.0 − 8.4) / 0.6 = 1.0 Ω.",
    keywords: ["internal resistance", "emf", "terminal voltage", "battery", "drop"],
  },
  {
    id: "thevenin-statement",
    subject: SUBJECT,
    topic: "Thevenin's Theorem",
    difficulty: "Easy",
    question: "State Thevenin's theorem.",
    answer:
      "Any linear two-terminal network of sources and resistances can be replaced, as far as anything connected to those terminals is concerned, by a single voltage source in series with a single resistance. The source value is the open-circuit voltage measured at the terminals, and the resistance is the resistance seen looking into the terminals with every independent source deactivated and dependent sources left in place. The replacement is exact for everything outside the terminals and says nothing about the internal behaviour of the network.",
    formula: "V_th = V_open-circuit    R_th = R_looking-in with sources deactivated",
    example:
      "A 10 V source with a 1 kΩ series resistance feeding a 2.2 kΩ shunt reduces to V_th = 6.875 V and R_th = 687.5 Ω at the output terminals.",
    keywords: ["thevenin", "equivalent", "open circuit", "two terminal", "linear"],
  },
  {
    id: "thevenin-measurement",
    subject: SUBJECT,
    topic: "Thevenin's Theorem",
    difficulty: "Medium",
    question:
      "How would you find the Thevenin equivalent of a black box experimentally, without opening it?",
    answer:
      "Measure the open-circuit voltage with a high-impedance voltmeter — that is V_th. Then connect a known load R_L and measure the terminal voltage again; the drop tells you the internal resistance, because the same R_th and R_L form a divider. This loaded method is safer than short-circuiting the terminals to find I_sc, which can damage a real source. The two routes agree, and checking them against each other is a good habit in the lab.",
    formula: "R_th = R_L (V_oc − V_L) / V_L",
    example:
      "V_oc = 6.0 V, and with R_L = 1 kΩ the terminal voltage falls to 4.0 V, so R_th = 1000 × (6.0 − 4.0)/4.0 = 500 Ω.",
    keywords: ["measure", "black box", "open circuit", "loaded", "experiment"],
  },
  {
    id: "thevenin-nonlinear-limit",
    subject: SUBJECT,
    topic: "Thevenin's Theorem",
    difficulty: "Hard",
    question: "Why can Thevenin's theorem not be applied to a diode circuit?",
    answer:
      "The theorem is built on superposition, and superposition requires linear elements. A diode's current is an exponential function of its voltage, so no single resistance describes it over a range of operating points, and the open-circuit voltage alone does not determine the behaviour once a load is connected. The usual engineering answer is to linearise about one operating point: the small-signal model, where the diode becomes a dynamic resistance r_d = nV_T/I_D in series with a fixed offset. That model is valid only for small swings around that point, and it is exactly what the h-parameters in a transistor datasheet are.",
    formula: "r_d = n V_T / I_D    (small-signal, valid near one Q-point)",
    example:
      "At I_D = 1 mA and n = 1, r_d ≈ 26 mV / 1 mA = 26 Ω — but only for small changes about that current.",
    keywords: ["nonlinear", "diode", "small signal", "linearisation", "superposition"],
  },
  {
    id: "norton-statement",
    subject: SUBJECT,
    topic: "Norton's Theorem",
    difficulty: "Easy",
    question: "State Norton's theorem and say what the two elements are.",
    answer:
      "Any linear two-terminal network can be replaced by a single current source in parallel with a single resistance. The current source equals the short-circuit current that would flow between the terminals, and the parallel resistance is the resistance seen looking into the terminals with all independent sources deactivated — the same value as the Thevenin resistance. Norton is the dual of Thevenin: a current source with a shunt rather than a voltage source with a series resistance.",
    formula: "I_N = I_short-circuit    R_N = R_th",
    example:
      "A network with V_th = 6 V and R_th = 2 kΩ becomes a 3 mA source in parallel with 2 kΩ.",
    keywords: ["norton", "equivalent", "short circuit", "current source", "dual"],
  },
  {
    id: "thevenin-norton-relation",
    subject: SUBJECT,
    topic: "Norton's Theorem",
    difficulty: "Medium",
    question:
      "How do you convert between a Thevenin and a Norton equivalent, and when is each more convenient?",
    answer:
      "They describe the same two-terminal behaviour, so a source transformation converts one into the other: divide the Thevenin voltage by the resistance to get the Norton current, and keep the resistance the same. Norton is convenient when the network looks like a current source feeding a shunt, because parallel elements then combine directly with current division. Thevenin is convenient when the network looks like a voltage source with a series resistance, because series elements then combine directly with voltage division. Both are valid only within the linear region.",
    formula: "I_N = V_th / R_th    R_N = R_th    V_th = I_N R_N",
    example: "V_th = 6 V with R_th = 2 kΩ gives I_N = 6 / 2000 = 3 mA.",
    keywords: ["source transformation", "convert", "duality", "thevenin", "norton"],
  },
  {
    id: "norton-numeric",
    subject: SUBJECT,
    topic: "Norton's Theorem",
    difficulty: "Easy",
    question:
      "A source has V_th = 6 V and R_th = 2 kΩ. What current flows in a 2 kΩ load, found through the Norton equivalent?",
    answer:
      "Convert first: the Norton current is 6 V / 2 kΩ = 3 mA, in parallel with 2 kΩ. Adding the 2 kΩ load in parallel puts the load directly across the Norton resistance, so the 3 mA divides equally between two equal 2 kΩ branches — 1.5 mA through the load. The Thevenin equivalent gives the same answer, 6 V / (2 kΩ + 2 kΩ) = 1.5 mA, which is the check that the transformation was done correctly.",
    formula: "I_N = V_th / R_th    I_load = I_N · R_N / (R_N + R_L)",
    example: "I_N = 3 mA;  I_load = 3 mA × 2000 / 4000 = 1.5 mA.",
    keywords: ["norton", "numeric", "load current", "parallel", "conversion"],
  },
  {
    id: "superposition-statement",
    subject: SUBJECT,
    topic: "Superposition Theorem",
    difficulty: "Medium",
    question:
      "State the superposition theorem and say exactly how each source is deactivated.",
    answer:
      "In a linear network containing more than one independent source, the voltage or current anywhere is the algebraic sum of the values produced by each source acting alone while the others are deactivated. Deactivating a voltage source means replacing it with a short circuit, because a zero-volt source has no potential difference across it. Deactivating a current source means replacing it with an open circuit, because a zero-ampere source passes no current. Dependent sources are never deactivated — they are part of the network's behaviour, not an independent input.",
    formula: "response_total = Σ response_from_each_source_alone",
    example:
      "With two sources, solve the network twice, once per source, then add the branch currents with their signs.",
    keywords: ["superposition", "deactivate", "short circuit", "open circuit", "linear"],
  },
  {
    id: "superposition-power",
    subject: SUBJECT,
    topic: "Superposition Theorem",
    difficulty: "Medium",
    question: "Why can superposition not be used to add powers?",
    answer:
      "Superposition works because voltages and currents are linear functions of the source values, so they add directly. Power is proportional to the square of a current or a voltage, and squaring is not linear: (I₁ + I₂)² is not I₁² + I₂², it carries a cross term 2I₁I₂. Adding the powers each source produces alone would therefore under-report or over-report the true dissipation. The correct procedure is to find the total current or voltage by superposition first, then compute power from that total.",
    formula: "P = I² R    so    P_total ≠ P₁ + P₂",
    example:
      "1 A and 1 A through 1 Ω give 4 W in total, not the 1 W + 1 W that adding separate powers would suggest.",
    keywords: ["power", "nonlinear", "cross term", "square", "superposition limit"],
  },
  {
    id: "superposition-numeric",
    subject: SUBJECT,
    topic: "Superposition Theorem",
    difficulty: "Hard",
    question:
      "A 6 V source in series with 2 Ω feeds a 4 Ω resistor, and a 3 A current source is connected in parallel with that 4 Ω resistor. Find the current in the 4 Ω resistor by superposition.",
    answer:
      "Take the sources one at a time. With the 3 A source open-circuited, the 6 V source sees 2 Ω + 4 Ω = 6 Ω, so 1 A flows through the 4 Ω resistor. With the 6 V source replaced by a short, the 3 A source feeds 2 Ω in parallel with 4 Ω, and current division sends 3 × 2/(2 + 4) = 1 A through the 4 Ω resistor. Both contributions flow the same way, so the total is 2 A. Note that the power is 2² × 4 = 16 W, not the 4 W + 4 W the separate cases would wrongly suggest.",
    formula: "I = I_(source 1 alone) + I_(source 2 alone)",
    example: "1 A + 1 A = 2 A through the 4 Ω resistor.",
    keywords: ["superposition", "worked", "current division", "two sources", "numeric"],
  },
  {
    id: "series-rules",
    subject: SUBJECT,
    topic: "Series and Parallel Circuits",
    difficulty: "Easy",
    question: "What stays the same in a series circuit, and how do voltages and resistances combine?",
    answer:
      "The current is the same through every element, because there is only one path and charge cannot accumulate anywhere along it. The voltages add, since each element contributes its own drop and KVL requires the drops to sum to the supply. The resistances add directly. A practical consequence is that removing or breaking one element interrupts the whole loop — which is why old series-wired fairy lights all went out together.",
    formula: "I = same throughout    V_total = Σ V    R_total = Σ R",
    example: "100 Ω + 220 Ω + 330 Ω in series is 650 Ω, and each carries the same current.",
    keywords: ["series", "current", "sum", "chain", "one path"],
  },
  {
    id: "parallel-rules",
    subject: SUBJECT,
    topic: "Series and Parallel Circuits",
    difficulty: "Easy",
    question: "What stays the same in a parallel circuit, and how do currents and resistances combine?",
    answer:
      "The voltage is the same across every branch, because they all connect between the same two nodes. The currents add, which is Kirchhoff's current law at either node. The conductances add, so the reciprocals of the resistances add. For exactly two resistors the product-over-sum form is quicker than the reciprocal form and worth remembering for a viva.",
    formula: "V = same across branches    1/R_total = Σ 1/R    R = R₁R₂/(R₁+R₂) for two",
    example: "100 Ω in parallel with 100 Ω is 50 Ω; 2.2 kΩ with 3.3 kΩ is 1.32 kΩ.",
    keywords: ["parallel", "voltage", "reciprocal", "product over sum", "branches"],
  },
  {
    id: "parallel-less-than-smallest",
    subject: SUBJECT,
    topic: "Series and Parallel Circuits",
    difficulty: "Medium",
    question:
      "Why is the equivalent resistance of a parallel network always smaller than its smallest branch?",
    answer:
      "Each branch added in parallel is an extra path for charge between the same two nodes. For the same applied voltage, the total current leaving the source must therefore be larger, and since R = V/I a larger current at the same voltage means a smaller equivalent resistance. Formally, adding a positive conductance to a sum can only increase the total conductance, and conductance is the reciprocal of resistance. The same argument explains why the equivalent resistance of a series network is always larger than its largest element.",
    formula: "G_total = Σ G    and    G = 1/R    so    R_parallel < min(R_i)",
    example:
      "100 Ω and 100 Ω in parallel give 50 Ω, which is below either branch; the same two in series give 200 Ω.",
    keywords: ["parallel", "smallest", "conductance", "why", "bound"],
  },
  {
    id: "rc-time-constant",
    subject: SUBJECT,
    topic: "RC and RL Circuits",
    difficulty: "Easy",
    question: "What is the time constant of an RC circuit and what does it mean physically?",
    answer:
      "The time constant τ = RC is the time in which a charging capacitor reaches 63.2 % of the supply voltage, or a discharging one falls to 36.8 % of its starting voltage. It is the product of the resistance that limits the current and the capacitance that stores the charge, so a larger resistor or a larger capacitor slows the transient. After about five time constants the transient is taken as finished, because 1 − e⁻⁵ is 99.3 % of the final value.",
    formula: "τ = R C    [seconds]",
    example: "R = 10 kΩ and C = 100 µF give τ = 10 000 × 100 × 10⁻⁶ = 1.0 s.",
    keywords: ["time constant", "RC", "tau", "capacitor", "63.2"],
  },
  {
    id: "rl-time-constant",
    subject: SUBJECT,
    topic: "RC and RL Circuits",
    difficulty: "Easy",
    question: "What is the time constant of an RL circuit and why is the form different from RC?",
    answer:
      "For a series RL circuit the current rises as i = (V/R)(1 − e^(−t/τ)) with τ = L/R. The difference in form is dimensional bookkeeping rather than physics: an inductor stores energy in its magnetic field and opposes change in current, and the resistance that dissipates that energy appears in the denominator. In both cases τ is the ratio of the storage element to the loss element, which is why RC multiplies and RL divides.",
    formula: "τ = L / R    [seconds]    i(t) = (V/R)(1 − e^(−t/τ))",
    example: "L = 100 mH and R = 10 Ω give τ = 0.1 / 10 = 10 ms.",
    keywords: ["time constant", "RL", "inductor", "tau", "rise"],
  },
  {
    id: "rc-63-percent",
    subject: SUBJECT,
    topic: "RC and RL Circuits",
    difficulty: "Medium",
    question:
      "Derive the 63.2 % figure for one time constant in an RC charging circuit.",
    answer:
      "The charging equation is v(t) = V(1 − e^(−t/RC)). Setting t = RC makes the exponent exactly −1, so the bracket is 1 − e⁻¹ = 1 − 0.3679 = 0.6321. The capacitor therefore has 63.2 % of the supply voltage after one time constant, 86.5 % after two, 95.0 % after three and 99.3 % after five. The same constant appears in discharge as the fraction remaining, which is why the two numbers 63.2 % and 36.8 % add to one hundred.",
    formula: "v(t) = V (1 − e^(−t/RC))    at t = RC:  v = 0.632 V",
    example: "A 10 V supply gives 6.32 V after one τ, 9.50 V after three τ.",
    keywords: ["63.2", "derivation", "exponential", "charging", "one time constant"],
  },
  {
    id: "inductor-opposes-current",
    subject: SUBJECT,
    topic: "RC and RL Circuits",
    difficulty: "Medium",
    question:
      "Why does an inductor oppose a change in current, and what energy does it store?",
    answer:
      "The voltage across an inductor is v = L di/dt, so any attempt to change the current induces a back EMF that opposes the change — this is Lenz's law applied to the inductor's own field. The consequence is that current through an inductor is continuous and cannot jump, while the voltage across it can. The energy is stored in the magnetic field as ½LI², just as a capacitor stores ½CV² in its electric field. That stored energy is why an inductor produces a large voltage spike when its current is interrupted suddenly, which is the reason for a flyback diode across a relay coil.",
    formula: "v_L = L di/dt    W_L = ½ L I²    W_C = ½ C V²",
    example:
      "Interrupting 0.5 A through a 100 mH coil stores ½ × 0.1 × 0.25 = 12.5 mJ, released as a spike.",
    keywords: ["inductor", "back emf", "lenz", "energy", "flyback"],
  },
];
