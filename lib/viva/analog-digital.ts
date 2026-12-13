import type { VivaQuestion } from "./types";

/**
 * Analog and Digital Electronics — 21 questions.
 *
 * Digital answers are written so the arithmetic can be re-derived: every
 * conversion and every count in this file is recomputed in the test suite, so a
 * wrong bit pattern cannot ship quietly.
 */

const SUBJECT = "analog-digital" as const;

export const ANALOG_DIGITAL_QUESTIONS: readonly VivaQuestion[] = [
  {
    id: "logic-gate-truth-tables",
    subject: SUBJECT,
    topic: "Logic Gates",
    difficulty: "Easy",
    question: "Write the truth tables of the basic logic gates.",
    answer:
      "AND gives a 1 only when both inputs are 1. OR gives a 1 when at least one input is 1. NOT inverts its single input. NAND is the inverse of AND, so it gives a 0 only when both inputs are 1. NOR is the inverse of OR, giving a 1 only when both inputs are 0. XOR gives a 1 when the inputs differ and 0 when they are the same, and XNOR is its inverse. Remembering NAND and NOR as the inverses of the two basic gates is faster than memorising five separate tables.",
    formula: "AND: Y = A·B    OR: Y = A+B    NOT: Y = Ā    NAND: Y = ¬(A·B)    NOR: Y = ¬(A+B)",
    example:
      "A = 1, B = 0 gives AND = 0, OR = 1, NAND = 1, NOR = 0, XOR = 1, XNOR = 0.",
    keywords: ["truth table", "AND", "OR", "NAND", "NOR", "XOR"],
  },
  {
    id: "nand-universal",
    subject: SUBJECT,
    topic: "Logic Gates",
    difficulty: "Easy",
    question: "Why is NAND called a universal gate?",
    answer:
      "A universal gate is one from which every other logic function can be built, and NAND is universal because it can produce NOT, AND, OR and therefore any Boolean expression. Tying both NAND inputs together gives an inverter. An inverter followed by a NAND gives AND. A NAND followed by an inverter gives OR, which is De Morgan's theorem in hardware. Because NAND is also cheap and fast to fabricate in CMOS, real integrated circuits are often designed entirely from NAND structures. NOR is universal for the same reason.",
    formula: "NOT = NAND(A,A)    AND = NAND(NAND(A,B), NAND(A,B))    OR = NAND(NAND(A,A), NAND(B,B))",
    example:
      "Three NAND gates make an OR gate: two as inverters and one as the combining stage.",
    keywords: ["universal gate", "nand", "nor", "cmos", "realisation"],
  },
  {
    id: "logic-propagation-delay-fanout",
    subject: SUBJECT,
    topic: "Logic Gates",
    difficulty: "Medium",
    question:
      "What do propagation delay and fan-out mean, and why do they limit a logic design?",
    answer:
      "Propagation delay is the time between an input changing and the output responding, usually quoted for a low-to-high and a high-to-low transition and averaged. Fan-out is the number of gate inputs that one output can drive while still meeting its guaranteed logic levels. Both matter because a combinational circuit is only valid once its slowest path has settled: the critical path delay sets the maximum clock frequency, and exceeding the fan-out raises the delay and can push the output voltage out of its guaranteed range. Fan-out is limited by the output current available and by the capacitance of the driven inputs.",
    formula: "t_pd = (t_PHL + t_PLH)/2    f_max ≈ 1/(t_pd(critical path) + t_setup)",
    example:
      "A path of four gates at 10 ns each delays the output by 40 ns, capping the clock near 25 MHz before setup time is counted.",
    keywords: ["propagation delay", "fan-out", "critical path", "clock", "settling"],
  },
  {
    id: "logic-noise-margin",
    subject: SUBJECT,
    topic: "Logic Gates",
    difficulty: "Medium",
    question: "What is noise margin and how is it calculated?",
    answer:
      "Noise margin is how much unwanted voltage a logic signal can pick up before a receiving gate misreads it. It is the difference between the worst-case output level a driver guarantees and the threshold the receiver requires. The high-level margin is V_OH(min) − V_IH(min) and the low-level margin is V_IL(max) − V_OL(max); a design should keep both comfortably positive. Families with larger margins are more tolerant of long wires and of noise from motors and relays, which is why logic-level choices matter on a laboratory bench as well as on a schematic.",
    formula: "NM_H = V_OH(min) − V_IH(min)    NM_L = V_IL(max) − V_OL(max)",
    example:
      "With V_OH = 4.4 V, V_IH = 2.0 V, V_IL = 0.8 V and V_OL = 0.4 V, both margins are 2.4 V and 0.4 V.",
    keywords: ["noise margin", "VOH", "VIH", "logic levels", "immunity"],
  },
  {
    id: "de-morgan",
    subject: SUBJECT,
    topic: "Boolean Algebra",
    difficulty: "Medium",
    question: "State De Morgan's theorems and give an example of each.",
    answer:
      "The first theorem says that the complement of a product equals the sum of the complements. The second says the complement of a sum equals the product of the complements. In words: break the bar and change the operator. They are the bridge between AND-based and OR-based implementations, and they explain why NAND and NOR are universal. They also apply to more than two variables, applying to the whole expression under the bar.",
    formula: "¬(A·B) = Ā + B̄    ¬(A+B) = Ā · B̄",
    example:
      "¬(A·B·C) = Ā + B̄ + C̄, and ¬(A + B + C) = Ā·B̄·C̄.",
    keywords: ["de morgan", "complement", "theorem", "nand", "nor"],
  },
  {
    id: "boolean-simplify",
    subject: SUBJECT,
    topic: "Boolean Algebra",
    difficulty: "Easy",
    question: "Simplify Y = A·B + A·B̄.",
    answer:
      "Factor out A to get A·(B + B̄). Since a variable ORed with its own complement is always 1, this reduces to A·1, which is A. The result says the output depends only on A and is unaffected by B, which is exactly what a Karnaugh map would show by pairing the two adjacent cells. Simplification matters in hardware because each removed term is a removed gate, which means less area, less delay and less power.",
    formula: "A·B + A·B̄ = A(B + B̄) = A",
    example: "Y = A regardless of B — one wire instead of three gates.",
    keywords: ["simplify", "factor", "absorption", "karnaugh", "gates"],
  },
  {
    id: "boolean-sop-pos",
    subject: SUBJECT,
    topic: "Boolean Algebra",
    difficulty: "Hard",
    question: "What are canonical SOP and POS forms, and how do minterms relate to them?",
    answer:
      "A minterm is a product term containing every variable of the function exactly once, either true or complemented, and it is true for exactly one input combination. A canonical sum-of-products is the OR of every minterm for which the function is 1. A maxterm is the dual — a sum term true for every combination except one — and a canonical product-of-sums is the AND of the maxterms for which the function is 0. The two forms describe the same function, and the minterm indices of the SOP are exactly the complements of the maxterm indices of the POS.",
    formula: "Y = Σ m(1, 3, 5)    ↔    Y = Π M(0, 2, 4, 6, 7) for a three-variable function",
    example:
      "For a two-input XOR, Y = Σ m(1, 2) = Ā·B + A·B̄, which is already canonical SOP.",
    keywords: ["minterm", "maxterm", "canonical", "SOP", "POS"],
  },
  {
    id: "boolean-karnaugh",
    subject: SUBJECT,
    topic: "Boolean Algebra",
    difficulty: "Medium",
    question: "How does a Karnaugh map help simplify a Boolean expression?",
    answer:
      "A Karnaugh map lays the truth table out in a grid ordered in Gray code, so cells that differ in exactly one variable are physically adjacent, including across the edges and corners. Grouping adjacent 1s in powers of two — 1, 2, 4, 8 — corresponds to applying the rule that a variable which changes across a group cancels out. Larger groups give simpler terms, so the aim is the fewest, largest groups that cover every 1, with overlap allowed. It is a visual form of algebraic simplification that is fast and hard to get wrong up to about four variables; beyond that, tabulation methods or software are used.",
    formula: "group of 2^n cells removes n variables from the term",
    example:
      "Four adjacent 1s in a four-variable map reduce to a single two-variable term.",
    keywords: ["karnaugh", "k-map", "grouping", "gray code", "simplification"],
  },
  {
    id: "latch-vs-flipflop",
    subject: SUBJECT,
    topic: "Flip-Flops",
    difficulty: "Medium",
    question: "What is the difference between a latch and a flip-flop?",
    answer:
      "A latch is level-sensitive: while its enable input is active the output follows the input, so it is transparent. A flip-flop is edge-sensitive: it samples the input only on a clock edge and holds the value at all other times. That difference matters in synchronous design, because a level-sensitive element can pass a changing value straight through to its output within the same clock period, which makes timing analysis difficult and can create unintended races. Practical synchronous circuits are therefore built from edge-triggered flip-flops, often made from two latches in a master-slave arrangement.",
    formula: "latch: transparent while enable = 1    flip-flop: updates on the clock edge only",
    example:
      "A 74HC373 is an octal latch; a 74HC374 is the equivalent edge-triggered flip-flop.",
    keywords: ["latch", "flip-flop", "edge triggered", "level sensitive", "master slave"],
  },
  {
    id: "jk-race-around",
    subject: SUBJECT,
    topic: "Flip-Flops",
    difficulty: "Hard",
    question: "What is the race-around problem in a JK flip-flop, and how is it solved?",
    answer:
      "With J and K both held at 1, the flip-flop is asked to toggle on every clock pulse. In a level-triggered implementation, if the clock pulse is longer than the propagation delay, the output toggles, feeds back to the input, and toggles again before the pulse ends — so the final state depends on how long the pulse lasts rather than on the clock edge. The usual cures are to shorten the clock pulse below the propagation delay, which is fragile, or to use edge-triggered or master-slave construction so the output can only change once per edge. Modern JK flip-flops are edge-triggered and do not exhibit the problem.",
    formula: "J = K = 1  →  Q(next) = Q̄  (toggle, once per active edge)",
    example:
      "A 100 ns wide pulse on a device with 20 ns delay could toggle five times, leaving an unpredictable state.",
    keywords: ["race around", "jk", "toggle", "master slave", "edge triggered"],
  },
  {
    id: "setup-hold-time",
    subject: SUBJECT,
    topic: "Flip-Flops",
    difficulty: "Hard",
    question: "What are setup and hold times, and what happens if they are violated?",
    answer:
      "Setup time is how long the data input must be stable before the active clock edge, and hold time is how long it must stay stable after it. They exist because the internal latch needs time to capture the value. Violating either can drive the flip-flop into a metastable state, where the output hovers between logic levels for an unpredictable time before settling, possibly differently on different outputs. Metastability cannot be eliminated, only made improbable, so signals arriving from outside a synchronous domain are passed through two or more synchroniser flip-flops in series before being used.",
    formula: "t_su + t_hold define the data valid window around the clock edge",
    example:
      "A 2-flop synchroniser reduces the probability of metastability propagating to a negligible level.",
    keywords: ["setup time", "hold time", "metastability", "synchroniser", "timing"],
  },
  {
    id: "counter-modulus",
    subject: SUBJECT,
    topic: "Counters",
    difficulty: "Easy",
    question: "What does the modulus of a counter mean, and how many flip-flops does a mod-10 counter need?",
    answer:
      "The modulus is the number of distinct states the counter passes through before repeating, so a mod-10 counter counts ten states and then returns to its start. Because n flip-flops give 2ⁿ states, the number needed is the smallest n with 2ⁿ at least the modulus. Ten states need four flip-flops, since three give only eight; the six unused states must either be skipped by feedback logic or forced to a known state on reset. A mod-10 counter is also called a decade counter and is what drives the units digit of a digital display.",
    formula: "states = 2ⁿ    n = ⌈log₂(M)⌉    mod-10 → n = ⌈log₂10⌉ = 4",
    example: "A mod-16 counter needs four flip-flops; a mod-10 counter also uses four but skips six states.",
    keywords: ["modulus", "mod-10", "decade", "flip-flop count", "states"],
  },
  {
    id: "sync-vs-async-counter",
    subject: SUBJECT,
    topic: "Counters",
    difficulty: "Medium",
    question: "Compare synchronous and asynchronous counters.",
    answer:
      "In an asynchronous, or ripple, counter only the first flip-flop is clocked by the external clock; each subsequent stage is clocked by the output of the previous one. That is simple and cheap, but the stages settle one after another, so the total delay accumulates with the number of bits and the counter can momentarily display wrong intermediate states when decoded. In a synchronous counter every flip-flop is clocked at the same instant and the next state is computed combinationally, so all outputs change together and the maximum frequency does not degrade with length. The cost is more logic and a more complex clock distribution.",
    formula: "ripple settling ≈ n × t_pd    synchronous: one t_pd per clock period",
    example:
      "An eight-stage ripple counter at 10 ns per stage needs 80 ns to settle, so it cannot be decoded above about 12 MHz.",
    keywords: ["synchronous", "asynchronous", "ripple", "clock", "settling"],
  },
  {
    id: "ring-vs-johnson",
    subject: SUBJECT,
    topic: "Counters",
    difficulty: "Hard",
    question: "What is the difference between a ring counter and a Johnson counter?",
    answer:
      "A ring counter feeds the output of the last flip-flop back to the input of the first, with a single 1 circulating through the stages, so an n-stage ring counter has n states. A Johnson, or twisted-ring, counter feeds back the complement of the last output, so a pattern of 1s followed by 0s shifts through and an n-stage counter has 2n states. Johnson therefore gives twice the states for the same number of flip-flops, at the cost of a decoding step that has to recognise patterns rather than a single bit. Both need initialisation, because a ring counter that starts all zeros stays all zeros.",
    formula: "ring: n states    Johnson: 2n states    (n flip-flops)",
    example:
      "Four flip-flops give 4 ring states but 8 Johnson states, which is enough for a decade counter with two states spare.",
    keywords: ["ring counter", "johnson", "twisted ring", "states", "feedback"],
  },
  {
    id: "multiplexer-basics",
    subject: SUBJECT,
    topic: "Multiplexers",
    difficulty: "Easy",
    question: "What is a multiplexer, and how many select lines does an 8:1 multiplexer need?",
    answer:
      "A multiplexer is a combinational circuit that routes one of several data inputs to a single output, chosen by the binary value on its select lines. The number of select lines is the base-2 logarithm of the number of inputs, because s select lines address 2^s inputs. An 8:1 multiplexer therefore needs three select lines, giving the eight combinations 000 to 111. In effect a multiplexer is a look-up table: the select lines are the address and the data inputs are the stored values.",
    formula: "inputs = 2^s    s = log₂(inputs)    8:1 → s = 3",
    example: "A 4:1 multiplexer has two select lines; a 16:1 multiplexer has four.",
    keywords: ["multiplexer", "mux", "select lines", "data selector", "8:1"],
  },
  {
    id: "mux-vs-demux",
    subject: SUBJECT,
    topic: "Multiplexers",
    difficulty: "Easy",
    question: "What is the difference between a multiplexer and a demultiplexer, and where are they used?",
    answer:
      "A multiplexer takes many inputs and selects one onto a single output; a demultiplexer takes one input and routes it to one of many outputs. They are exact opposites, and together they let many signals share one wire or one channel. Multiplexers are used for data selection, for parallel-to-serial conversion and for implementing arbitrary logic functions; demultiplexers are used for serial-to-parallel conversion and for addressing one device on a shared bus. In a laboratory instrument, a multiplexer is what lets one ADC read many sensors in turn.",
    formula: "mux: 2ⁿ → 1    demux: 1 → 2ⁿ    (n select lines either way)",
    example:
      "An eight-channel data logger uses an 8:1 multiplexer in front of a single ADC.",
    keywords: ["demultiplexer", "demux", "comparison", "serial", "bus"],
  },
  {
    id: "mux-implement-function",
    subject: SUBJECT,
    topic: "Multiplexers",
    difficulty: "Hard",
    question: "How can a multiplexer implement a Boolean function?",
    answer:
      "Connect the function's input variables to the select lines; the multiplexer then steps through every combination and presents the corresponding data input at the output. Each data input is therefore tied to the constant the function takes for that combination — 0 or 1 — and the multiplexer becomes a look-up table. A 2ⁿ:1 multiplexer can implement any n-variable function this way. A smaller 2^(n−1):1 multiplexer can still do it if one variable is applied to the data inputs instead of the select lines, tying each input to that variable or its complement, or to a constant.",
    formula: "2ⁿ:1 mux implements any n-variable function    or 2^(n−1):1 mux with one variable on the data lines",
    example:
      "XOR of two variables on a 2:1 multiplexer: select = A, data inputs = B and B̄.",
    keywords: ["mux as logic", "look-up table", "implementation", "select", "boolean"],
  },
  {
    id: "binary-to-decimal",
    subject: SUBJECT,
    topic: "Number Systems",
    difficulty: "Easy",
    question: "Convert the binary number 1101.101 to decimal.",
    answer:
      "Split at the binary point. The integer part 1101 is 8 + 4 + 1 = 13. The fractional part 101 means 1×2⁻¹ + 0×2⁻² + 1×2⁻³ = 0.5 + 0 + 0.125 = 0.625. Adding the two gives 13.625. The method is positional weighting: each place to the right of the point halves the weight, exactly as each place to the left doubles it.",
    formula: "value = Σ bᵢ 2ⁱ, with negative i to the right of the point",
    example: "1101.101₂ = 13.625₁₀",
    keywords: ["binary", "decimal", "conversion", "fraction", "positional"],
  },
  {
    id: "decimal-to-binary-hex",
    subject: SUBJECT,
    topic: "Number Systems",
    difficulty: "Easy",
    question: "Convert decimal 45 to binary and to hexadecimal.",
    answer:
      "Divide repeatedly by two and read the remainders upwards: 45 gives remainders 1, 0, 1, 1, 0, 1, so the binary form is 101101, which is 32 + 8 + 4 + 1. For hexadecimal, group the binary digits in fours from the right — 0010 and 1101 — which are 2 and D, giving 2D. Grouping in fours is why hexadecimal is used as a shorthand for binary: one hex digit always represents exactly four bits.",
    formula: "45₁₀ = 101101₂ = 2D₁₆",
    example: "101101₂ grouped as 0010 1101 is 2D in hex.",
    keywords: ["decimal", "binary", "hexadecimal", "conversion", "grouping"],
  },
  {
    id: "twos-complement",
    subject: SUBJECT,
    topic: "Number Systems",
    difficulty: "Medium",
    question: "What is two's complement and why is it used for signed numbers?",
    answer:
      "Two's complement represents a negative number by inverting every bit of its magnitude and adding one. Its great advantage is that subtraction becomes addition: the same adder hardware works for both, with the sign handled by the representation rather than by extra circuitry. It also has exactly one representation of zero, unlike sign-magnitude and ones' complement which both have two, so comparisons and arithmetic need no special cases. The leading bit still indicates the sign — 1 means negative — but it also carries weight, which is why the negative range extends one further than the positive range.",
    formula: "−n = ¬n + 1    e.g. 0000 0101 (5) → 1111 1011 (−5)",
    example: "5 − 3 is computed as 0000 0101 + 1111 1101 = 0000 0010, with the carry discarded.",
    keywords: ["two's complement", "signed", "subtraction", "adder", "sign bit"],
  },
  {
    id: "signed-range",
    subject: SUBJECT,
    topic: "Number Systems",
    difficulty: "Medium",
    question: "What is the range of an 8-bit two's complement number, and how do you detect overflow?",
    answer:
      "With one bit reserved as the sign, the remaining seven bits give a positive range of 0 to +127 and a negative range of −128 to −1, so the full range is −128 to +127. The asymmetry is inherent: zero occupies the pattern with all bits zero, leaving one more negative code than positive. Overflow occurs when the true result falls outside that range, and in two's complement addition it is detected when the carry into the sign bit differs from the carry out of it — equivalently, when two numbers of the same sign produce a result of the opposite sign.",
    formula: "range = −2^(n−1) … +2^(n−1) − 1    for n = 8: −128 … +127",
    example: "127 + 1 wraps to −128, and the sign of the result is opposite to both operands, flagging overflow.",
    keywords: ["range", "overflow", "8-bit", "signed", "two's complement"],
  },
];
