import type { TroubleshootingProblem } from "./types";

/**
 * Operational amplifiers.
 *
 * Four faults that cover almost every op-amp session: nothing at the output, an
 * output stuck on a rail, the wrong gain, and an output whose polarity is
 * backwards.
 *
 * The flows assume the ideal op-amp the Circuit Explainer names — infinite
 * open-loop gain, no input current, output limited by the supply rails — and
 * they say where that model stops: a single-supply stage cannot produce a
 * negative output, and no op-amp can exceed its rails.
 */

export const OP_AMP_PROBLEMS: readonly TroubleshootingProblem[] = [
  {
    id: "opamp-no-output",
    category: "op-amps",
    title: "Op-amp has no output",
    symptom:
      "The op-amp circuit is built and the input is connected, but the output sits at zero volts and does not respond to the input.",
    keywords: ["op-amp", "opamp", "no output", "zero output", "dead", "no response"],
    relatedCircuit: "inverting-amplifier",
    relatedExperiment: "opamp-amplifiers",
    causes: [
      {
        id: "no-power",
        label: "The op-amp's supply pins are not powered",
        likelihood: "likely",
        why: "Most op-amp packages have separate supply pins that are easy to leave unconnected, especially on a breadboard where the device straddles the centre channel. An unpowered op-amp is a passive component.",
      },
      {
        id: "no-input",
        label: "No signal is reaching the input",
        likelihood: "likely",
        why: "A signal generator that is off, a lead on the wrong terminal, or an input resistor with one leg out of the board leaves the amplifier with nothing to amplify.",
      },
      {
        id: "output-loaded",
        label: "The output is shorted or loaded to death",
        likelihood: "possible",
        why: "An output shorted to ground or to a rail drives the device into current limit, where the output collapses to near zero.",
      },
      {
        id: "zero-gain",
        label: "The feedback path makes the gain zero",
        likelihood: "possible",
        why: "An inverting stage with an open R_in has zero gain; with an open R_f it has no feedback and saturates instead. Either way the output does not follow the input.",
      },
      {
        id: "failed-device",
        label: "The op-amp is dead or inserted the wrong way round",
        likelihood: "possible",
        why: "Reversed supply pins destroy an op-amp immediately, and the package then looks perfectly normal while doing nothing.",
      },
    ],
    start: "supply-pins",
    steps: [
      {
        id: "supply-pins",
        question:
          "Are the op-amp's own supply pins powered — +V and −V for a dual supply, or V+ and ground for a single supply?",
        rationale:
          "The supply pins are not the same as the circuit's input and output rails, and they are the most commonly forgotten connection. Without them nothing else can be measured meaningfully.",
        safety:
          "Switch off before connecting or moving a supply lead. Reversing an op-amp's supply destroys it instantly.",
        options: [
          {
            id: "powered",
            label: "Yes, both supply pins measure their rated voltage",
            means:
              "The device is powered, so the fault is at the input, the feedback path or the output.",
            next: "input-present",
          },
          {
            id: "unpowered",
            label: "No, one or both supply pins are at zero",
            means:
              "The op-amp has no supply, so its output cannot do anything at all.",
            next: "k-power",
          },
          {
            id: "unsure",
            label: "Not sure which pins are the supply pins",
            means:
              "Identify them from the datasheet for the exact package before measuring anything else: they are not in the same place on a single and a dual device.",
            next: "identify-pins",
          },
        ],
      },
      {
        id: "identify-pins",
        question:
          "With the supply off, find pin 4 and pin 8 (or pin 7 for a dual) on the package and compare them with the datasheet. Are they connected to the supply rails?",
        rationale:
          "Pinouts differ between single, dual and quad packages. Checking the datasheet once removes the guesswork from every later measurement.",
        options: [
          {
            id: "correct",
            label: "Yes, the supply pins are correctly connected",
            means:
              "The supply wiring is right, so continue with the input check.",
            next: "input-present",
          },
          {
            id: "wrong",
            label: "No, they are not on the supply rails",
            means:
              "The device has never been powered. This is the fault.",
            next: "k-power",
          },
        ],
      },
      {
        id: "input-present",
        question:
          "Is the input signal actually present at the op-amp's input pin, measured with the CRO or meter?",
        rationale:
          "Measuring at the pin rather than at the generator separates a dead source from a dead amplifier. Everything upstream is ruled out by one reading taken in the right place.",
        options: [
          {
            id: "present",
            label: "Yes, the signal is there at the input pin",
            means:
              "The amplifier has a signal to work with, so the fault is in the feedback path or the output.",
            next: "output-state",
          },
          {
            id: "absent",
            label: "No, there is nothing at the input pin",
            means:
              "The signal is not reaching the amplifier. The fault is upstream, in the source or the wiring to the input.",
            next: "k-input",
          },
        ],
      },
      {
        id: "output-state",
        question:
          "What is the output doing — sitting at zero, pinned to a rail, or following the input?",
        rationale:
          "The three states have three different causes: zero means no current path or a dead device, a rail means lost feedback, and following the input means the gain is wrong.",
        options: [
          {
            id: "zero",
            label: "It sits at zero and does not move",
            means:
              "Either the device is dead or the output is being held down by a short.",
            next: "k-device",
          },
          {
            id: "rail",
            label: "It is pinned at one of the supply rails",
            means:
              "The feedback loop is open, so the device is running open-loop as a comparator.",
            next: "k-no-feedback",
          },
          {
            id: "follows",
            label: "It follows the input, but far too weakly",
            means:
              "The amplifier works but the gain is near zero — an open input resistor in an inverting stage.",
            next: "k-gain",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-power",
        headline: "The op-amp is not powered, so it cannot drive its output.",
        confirmedCauseId: "no-power",
        ruledOut: ["no-input", "zero-gain"],
        actions: [
          "Switch off before changing any connection.",
          "Wire the supply pins as the datasheet shows: +V to the positive rail, −V to the negative rail, or ground for a single-supply part.",
          "Add a 0.1 µF ceramic decoupling capacitor from each supply pin to ground, close to the device.",
          "Power up and confirm both supply pins measure their rated voltage before reconnecting the signal.",
        ],
        formulas: [
          {
            expression: "V_out is bounded by the supply rails: V− + V_CE(sat) ≤ V_out ≤ V+ − V_CE(sat)",
            note: "An unpowered device has both rails at zero, so the only possible output is zero.",
          },
        ],
      },
      {
        id: "k-input",
        headline:
          "The signal is not reaching the op-amp, so the fault is upstream of the amplifier.",
        confirmedCauseId: "no-input",
        ruledOut: ["no-power", "output-loaded"],
        actions: [
          "Switch off before changing any connection.",
          "Check the signal generator is on, set to the intended waveform and amplitude, and not in a standby or high-impedance mode.",
          "Trace the lead from the generator to the input pin, and confirm the input resistor's legs are both in the board.",
          "Re-measure at the op-amp's input pin, not at the generator's output.",
        ],
        formulas: [
          {
            expression: "V_out = A_v × V_in",
            note: "With V_in = 0 the output is 0 for any finite gain, which is exactly what a missing input looks like.",
          },
        ],
      },
      {
        id: "k-no-feedback",
        headline:
          "The feedback path is open, so the op-amp is running open-loop and slams to a rail.",
        confirmedCauseId: "zero-gain",
        ruledOut: ["no-power", "no-input", "failed-device"],
        actions: [
          "Switch off before changing any connection.",
          "Check the feedback resistor is present and that both legs are seated, and that it connects the output back to the inverting input.",
          "Confirm the feedback resistor's value: an open R_f gives infinite gain, and a missing R_f in a follower gives an open loop.",
          "Power up and check the output is now near the value A_v × V_in.",
        ],
        formulas: [
          {
            expression: "A_v(inverting) = −R_f/R_in;  A_v(non-inverting) = 1 + R_f/R₁",
            note: "Both forms depend on R_f. With R_f open the gain is undefined and the device saturates at a rail — the classic 'output stuck high' fault.",
          },
        ],
      },
      {
        id: "k-device",
        headline:
          "The output is held at zero with a signal present and the supply correct, so the device or its output path has failed.",
        confirmedCauseId: "failed-device",
        ruledOut: ["no-power", "no-input", "zero-gain"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check for a short from the output pin to ground or to a rail — a stray wire or a solder bridge.",
          "Remove the load and measure the output again: a load that pulls the output to zero is a load fault, not a device fault.",
          "Replace the op-amp if the output stays at zero with the supply correct and nothing connected to it.",
        ],
        formulas: [
          {
            expression: "I_out(max) is a device rating, typically 20 to 40 mA",
            note: "An output asked for more current than its rating folds back to near zero, which looks like a dead device until the load is removed.",
          },
        ],
      },
      {
        id: "k-gain",
        headline:
          "The amplifier is working but its gain is near zero, because the input path is open.",
        confirmedCauseId: "zero-gain",
        ruledOut: ["no-power", "no-input", "failed-device"],
        actions: [
          "Switch off before changing any connection.",
          "Measure R_in out of circuit and confirm it matches the value in the gain calculation.",
          "Check the input signal arrives at the far end of R_in, not just at the generator.",
          "Re-measure the gain after the fix and compare it with −R_f/R_in.",
        ],
        formulas: [
          {
            expression: "A_v = −R_f/R_in",
            note: "If R_in is open, the input current is zero and so is the output: gain tends to zero as R_in tends to infinity.",
          },
        ],
      },
    ],
    prevention: [
      "Wire and verify the supply pins before anything else, and add decoupling capacitors.",
      "Measure the input at the op-amp's own pin, not at the generator.",
      "Check every resistor's seating before powering up; a single lifted leg changes the gain completely.",
      "Never exceed the supply rating, and never reverse the supply pins.",
    ],
    safety: [
      "Switch off before changing any connection; reversing an op-amp's supply destroys it.",
      "Discharge supply decoupling capacitors before handling the board.",
      "Do not probe a mains-powered instrument's internal circuitry; only its designated test points.",
    ],
  },

  {
    id: "opamp-output-saturation",
    category: "op-amps",
    title: "Op-amp output saturated",
    symptom:
      "The output is pinned at one supply rail and does not respond to changes in the input, or it clips long before the expected amplitude.",
    keywords: ["saturation", "rail", "stuck high", "stuck low", "clipping", "op-amp output"],
    relatedCircuit: "non-inverting-amplifier",
    relatedExperiment: "opamp-amplifiers",
    causes: [
      {
        id: "no-feedback",
        label: "The feedback loop is open",
        likelihood: "likely",
        why: "An op-amp with no feedback has an open-loop gain of 100 000 or more, so any input difference of a few microvolts drives the output to a rail. It becomes a comparator by accident.",
      },
      {
        id: "input-too-large",
        label: "The amplified signal exceeds the supply rails",
        likelihood: "likely",
        why: "A gain of 20 on a 1 V input asks for 20 V from a 12 V supply. The output flattens at the rail and the rest of the waveform is lost.",
      },
      {
        id: "reference-wrong",
        label: "The reference or bias point is wrong",
        likelihood: "possible",
        why: "A single-supply stage whose reference is at ground cannot swing negative; it sits at the rail as soon as the input goes below the reference.",
      },
      {
        id: "supply-too-low",
        label: "The supply is too low for the required swing",
        likelihood: "possible",
        why: "A stage asked for ±4 V from a ±5 V supply has no margin: a real op-amp's output stops about 1 to 2 V short of each rail.",
      },
      {
        id: "load-too-heavy",
        label: "The load draws more current than the output can give",
        likelihood: "possible",
        why: "A heavy load clips the output well before the rails, so the flattened level sits below the supply voltage rather than at it.",
      },
    ],
    start: "pinned-check",
    steps: [
      {
        id: "pinned-check",
        question:
          "Is the output pinned at one rail all the time, regardless of the input?",
        rationale:
          "A permanently pinned output means the loop is open or the reference is wrong. An output that only flattens on peaks means the swing is too large — a different fault with a different fix.",
        safety:
          "Use a ×10 probe above about 30 V, and connect the probe with the circuit powered down where possible.",
        options: [
          {
            id: "pinned",
            label: "Yes, it sits at a rail and never moves",
            means:
              "The feedback loop is not closing, or the reference is holding the input away from balance.",
            next: "feedback-path",
          },
          {
            id: "peaks",
            label: "No, it only flattens on the signal peaks",
            means:
              "The loop is closed and the amplifier is simply being asked for more voltage than it has.",
            next: "k-clipping",
          },
          {
            id: "loaded",
            label: "No, but it flattens only once a load is connected",
            means:
              "The output stage is running out of current, not voltage, so the load is the limit.",
            next: "k-load",
          },
        ],
      },
      {
        id: "feedback-path",
        question:
          "Is there a DC path from the output back to the inverting input, with the resistor actually seated?",
        rationale:
          "Negative feedback is what keeps an op-amp in its linear region. This check is a continuity test, not an inference: either the path exists or the device is running open-loop.",
        safety:
          "Switch off and disconnect the supply before measuring continuity.",
        options: [
          {
            id: "present",
            label: "Yes, the feedback path is present and continuous",
            means:
              "The loop is closed, so the input side must be unbalanced.",
            next: "reference-check",
          },
          {
            id: "open",
            label: "No, it is open or the resistor is missing",
            means:
              "The op-amp is running open-loop, which drives the output to a rail for any tiny input difference.",
            next: "k-no-feedback",
          },
        ],
      },
      {
        id: "reference-check",
        question:
          "With the input signal removed and the input held at the reference, is the output near the middle of its swing?",
        rationale:
          "This checks the operating point rather than the signal. An output that stays at a rail with no signal has an input imbalance, not a gain problem.",
        options: [
          {
            id: "centred",
            label: "Yes, it settles near mid-swing",
            means:
              "The operating point is sound, so the saturation is caused by the signal being too large.",
            next: "k-clipping",
          },
          {
            id: "rail",
            label: "No, it stays at a rail even with no signal",
            means:
              "One input is being held away from the reference: a wrong bias, a floating input, or a missing ground.",
            next: "k-reference",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-no-feedback",
        headline:
          "The feedback path is open, so the op-amp is running open-loop and saturating.",
        confirmedCauseId: "no-feedback",
        ruledOut: ["input-too-large", "load-too-heavy"],
        actions: [
          "Switch off before changing any connection.",
          "Refit the feedback resistor so it connects the output to the inverting input, with both legs seated.",
          "Confirm the value with a meter out of circuit, then compute the expected gain.",
          "Power up and check the output sits at A_v × V_in rather than at a rail.",
        ],
        formulas: [
          {
            expression: "A_v(open loop) ≈ 10⁵ to 10⁶",
            note: "With that much gain, a 10 µV input difference is enough to drive the output to a rail. That is why a missing feedback resistor looks like a comparator.",
          },
        ],
      },
      {
        id: "k-clipping",
        headline:
          "The amplifier is clipping: the amplified signal is larger than the supply allows.",
        confirmedCauseId: "input-too-large",
        ruledOut: ["no-feedback", "reference-wrong"],
        actions: [
          "Reduce the input amplitude or the gain until the output fits inside the rails with at least 1 V of margin.",
          "Compute the required swing first: V_out(peak) = A_v × V_in(peak).",
          "Check the device's output swing against its rails — most reach within 1 to 2 V, and only rail-to-rail parts do better.",
          "If the application needs more swing, raise the supply rather than accepting the clipping.",
        ],
        formulas: [
          {
            expression: "V_out(peak) = A_v × V_in(peak) ≤ V_supply − V_headroom",
            note: "A gain of 20 on a 1 V peak input needs 20 V of swing. On ±12 V rails it clips at about ±11 V and the waveform's top is lost.",
          },
        ],
      },
      {
        id: "k-reference",
        headline:
          "The input side is unbalanced, so the output is held at a rail even with no signal.",
        confirmedCauseId: "reference-wrong",
        ruledOut: ["no-feedback", "input-too-large"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check the reference divider or bias network is connected and its resistors are the intended values.",
          "Confirm no input is floating: an unconnected op-amp input drifts to a rail and takes the output with it.",
          "For a single-supply stage, set the reference to mid-supply so the output can swing both ways.",
        ],
        formulas: [
          {
            expression: "V_ref = V_supply × R₂/(R₁ + R₂)",
            note: "A single 5 V supply needs a reference near 2.5 V for symmetric swing. Referenced at 0 V, the output can only go positive and clips on the first negative half-cycle.",
          },
        ],
      },
      {
        id: "k-load",
        headline:
          "The output is current-limited by a load heavier than the device can drive.",
        confirmedCauseId: "load-too-heavy",
        ruledOut: ["no-feedback", "input-too-large", "reference-wrong"],
        actions: [
          "Switch off and disconnect the load.",
          "Compare the peak output current with the device's rating: I_peak = V_peak / R_load.",
          "Add a buffer stage, or raise the load resistance, if the current is genuinely needed.",
          "Check the device's dissipation: an op-amp driving a heavy load gets hot.",
        ],
        formulas: [
          {
            expression: "I_peak = V_peak / R_load",
            note: "3 V peak into 50 Ω needs 60 mA. Most general-purpose op-amps are rated for 20 to 40 mA, so the peaks flatten below the rails.",
          },
        ],
      },
    ],
    prevention: [
      "Check the feedback resistor's seating before powering the circuit.",
      "Compute the required output swing and compare it with the supply before choosing the gain.",
      "Set the reference to mid-supply for any single-supply stage that must swing both ways.",
      "Never leave an op-amp input floating.",
    ],
    safety: [
      "Switch off before changing a connection or a resistor.",
      "Use a ×10 probe above about 30 V.",
      "A rail-to-rail output driving a heavy load gets hot; check the dissipation.",
    ],
  },

  {
    id: "opamp-wrong-gain",
    category: "op-amps",
    title: "Op-amp gain incorrect",
    symptom:
      "The amplifier works, but the measured gain is not the value the resistor calculation predicts — often about half of it, or far larger.",
    keywords: ["gain", "wrong gain", "amplification", "av", "resistor ratio", "inverting", "non-inverting"],
    relatedCircuit: "inverting-amplifier",
    relatedExperiment: "opamp-amplifiers",
    causes: [
      {
        id: "formula-confusion",
        label: "The inverting and non-inverting gain formulas were mixed up",
        likelihood: "likely",
        why: "An inverting stage has gain −R_f/R_in and a non-inverting one has 1 + R_f/R₁. Using the wrong one gives an answer that is off by exactly one, which is easy to miss and easy to recognise.",
      },
      {
        id: "resistor-values",
        label: "A resistor is not the value the calculation used",
        likelihood: "likely",
        why: "The gain is a ratio of two resistors, so one misread value moves it directly — and a 10 kΩ read as 100 kΩ gives a gain ten times too large.",
      },
      {
        id: "open-input-resistor",
        label: "The input resistor is open or missing",
        likelihood: "possible",
        why: "With R_in open, the inverting stage has no input path and its gain tends to infinity, so the output saturates rather than amplifying.",
      },
      {
        id: "loading",
        label: "The measurement is loading the output",
        likelihood: "possible",
        why: "A load or a meter drawing current from the output pulls its voltage down, so the measured gain is lower than the amplifier's own.",
      },
      {
        id: "device-limits",
        label: "The device is at its gain-bandwidth or slew limit",
        likelihood: "possible",
        why: "Above the closed-loop bandwidth the gain falls at 20 dB per decade. A stage that measures correctly at 1 kHz and wrongly at 100 kHz is not faulty — it is at its limit.",
      },
    ],
    start: "measured-gain",
    steps: [
      {
        id: "measured-gain",
        question:
          "Measure V_out/V_in and compare it with the two gain formulas. Which does it match?",
        rationale:
          "Computing both candidates and comparing is faster than deciding which topology you built: the measured number itself says which formula applies, or that neither does.",
        safety:
          "Measure with the CRO, probes on the output and the input pin, with the circuit powered. Use a ×10 probe above 30 V.",
        options: [
          {
            id: "inverting",
            label: "It matches −R_f/R_in in magnitude",
            means:
              "The amplifier is inverting with the expected ratio, so if the number is wrong the resistor values are.",
            next: "topology-check",
          },
          {
            id: "non-inverting",
            label: "It matches 1 + R_f/R₁",
            means:
              "The amplifier is non-inverting with the expected ratio, so if the number is wrong the resistor values are.",
            next: "topology-check",
          },
          {
            id: "bigger",
            label: "It is far larger than either",
            means:
              "The input path is open, so the stage has almost no feedback and the gain is uncontrolled.",
            next: "k-open-input",
          },
          {
            id: "smaller",
            label: "It is far smaller than either",
            means:
              "The output is being loaded down, or the signal frequency is above the device's bandwidth.",
            next: "k-loading",
          },
        ],
      },
      {
        id: "topology-check",
        question:
          "Is the signal connected through R_in to the inverting input, or directly to the non-inverting input?",
        rationale:
          "The two topologies need different formulas and differ by exactly one. Confirming which one is built turns 'my gain is wrong' into a specific arithmetic correction.",
        options: [
          {
            id: "inverting",
            label: "Through R_in to the inverting (−) input",
            means:
              "The gain is −R_f/R_in. If you used 1 + R_f/R₁, the prediction is too large by exactly one.",
            next: "k-formula",
          },
          {
            id: "non-inverting",
            label: "Directly to the non-inverting (+) input",
            means:
              "The gain is 1 + R_f/R₁. If you used −R_f/R_in, the prediction is too small by exactly one.",
            next: "k-values",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-formula",
        headline:
          "The measured gain is right for the topology built; the formula used for the prediction was the other one.",
        confirmedCauseId: "formula-confusion",
        ruledOut: ["resistor-values", "open-input-resistor"],
        actions: [
          "Write down which topology is built and use its own formula: −R_f/R_in for inverting, 1 + R_f/R₁ for non-inverting.",
          "Check the sign as well as the magnitude: an inverting stage's output is 180° out of phase.",
          "Recompute the expected gain and compare it with the measurement again.",
          "Record the topology and the formula in the report so the next reader does not repeat the confusion.",
        ],
        formulas: [
          {
            expression: "A_v(inverting) = −R_f/R_in;  A_v(non-inverting) = 1 + R_f/R₁",
            note: "With R_f = 10 kΩ and R₁ = 1 kΩ the inverting gain is −10 and the non-inverting gain is 11 — a difference of exactly one, not a factor.",
          },
        ],
      },
      {
        id: "k-values",
        headline:
          "The topology and formula are right, so at least one resistor is not the value used in the calculation.",
        confirmedCauseId: "resistor-values",
        ruledOut: ["formula-confusion", "open-input-resistor"],
        actions: [
          "Switch off and disconnect the supply.",
          "Measure both resistors out of circuit and recompute the gain from the measured values.",
          "Check the feedback resistor is the one between output and inverting input, not a resistor elsewhere in the network.",
          "Replace any resistor outside its tolerance band and re-measure the gain.",
        ],
        formulas: [
          {
            expression: "A_v = 1 + R_f/R₁",
            note: "R_f = 100 kΩ and R₁ = 10 kΩ give 11. If R_f is actually 10 kΩ the gain is 2 — a factor of five, not a rounding error.",
          },
        ],
      },
      {
        id: "k-open-input",
        headline:
          "The input resistor is open, so the stage has no controlled gain and saturates.",
        confirmedCauseId: "open-input-resistor",
        ruledOut: ["formula-confusion", "resistor-values"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check R_in's seating and measure it out of circuit.",
          "Confirm the signal reaches the far end of R_in, not just the generator.",
          "Power up and confirm the gain is now −R_f/R_in.",
        ],
        formulas: [
          {
            expression: "A_v = −R_f/R_in → ∞ as R_in → ∞",
            note: "With no input resistor the inverting node has no current path, so the feedback cannot set the gain and the output goes to a rail.",
          },
        ],
      },
      {
        id: "k-loading",
        headline:
          "The measured gain is low because the output is loaded or the frequency is above the device's bandwidth.",
        confirmedCauseId: "loading",
        ruledOut: ["formula-confusion", "resistor-values", "open-input-resistor"],
        actions: [
          "Switch off and disconnect the load, then measure the gain again with no load attached.",
          "Compare the signal frequency with the closed-loop bandwidth: GBW / |A_v|.",
          "Use a ×10 probe, or a meter with at least 10 MΩ input resistance, so the measurement does not load the output.",
          "If the load is needed, add a buffer stage rather than accepting the loss.",
        ],
        formulas: [
          {
            expression: "f_-3dB ≈ GBW / |A_v|",
            note: "A 1 MHz gain-bandwidth product at a gain of 10 gives about 100 kHz of bandwidth. Above that the gain falls at 20 dB per decade, so a measurement at 1 MHz will read far low.",
          },
        ],
      },
    ],
    prevention: [
      "Write the topology and its formula down before building, and check the sign as well as the magnitude.",
      "Measure every resistor before fitting it, and compute the gain from the measured values.",
      "Keep the signal frequency well below GBW/|A_v|.",
      "Use a high-impedance probe so the measurement does not change the gain it is measuring.",
    ],
    safety: [
      "Switch off before changing a resistor or a connection.",
      "Use a ×10 probe above about 30 V.",
      "Do not exceed the device's supply rating while raising the supply for more swing.",
    ],
  },

  {
    id: "opamp-output-polarity",
    category: "op-amps",
    title: "Unexpected output polarity",
    symptom:
      "The output is inverted when it should be in phase, or in phase when it should be inverted — or it refuses to go negative at all.",
    keywords: ["polarity", "inverted", "out of phase", "negative output", "single supply", "sign"],
    relatedCircuit: "non-inverting-amplifier",
    relatedExperiment: "opamp-amplifiers",
    causes: [
      {
        id: "inputs-swapped",
        label: "The inverting and non-inverting inputs are swapped",
        likelihood: "likely",
        why: "The two input pins are adjacent and not consistently placed across packages. Swapping them inverts the output, and with feedback it can also make the stage latch.",
      },
      {
        id: "single-supply",
        label: "The stage is running from a single supply",
        likelihood: "likely",
        why: "A single-supply op-amp cannot produce a negative output. Asked for one, it sits at ground and looks as though the polarity is wrong.",
      },
      {
        id: "reference-wrong",
        label: "The signal's reference is not the amplifier's reference",
        likelihood: "possible",
        why: "A generator floating relative to the amplifier's ground, or a missing ground between the two, makes the input appear inverted or offset.",
      },
      {
        id: "topology-confusion",
        label: "The built circuit is not the one intended",
        likelihood: "possible",
        why: "An inverting amplifier inverts by design. If the output is inverted, the circuit may simply be the inverting configuration rather than a fault.",
      },
    ],
    start: "supply-type",
    steps: [
      {
        id: "supply-type",
        question:
          "Is the op-amp powered from a single supply (V+ and ground) or a dual supply (+V and −V)?",
        rationale:
          "A single supply cannot produce a negative output at all, so a 'wrong polarity' complaint in a single-supply circuit is usually a missing reference rather than a wiring fault.",
        options: [
          {
            id: "single",
            label: "Single supply — V+ and ground",
            means:
              "The output cannot go below ground. Anything expecting a negative half-cycle will see it clipped away.",
            next: "negative-output",
          },
          {
            id: "dual",
            label: "Dual supply — +V and −V",
            means:
              "Both polarities are available, so the fault is in the input wiring or the topology.",
            next: "input-pins",
          },
        ],
      },
      {
        id: "negative-output",
        question:
          "Does the output sit at ground whenever the input would require a negative output?",
        rationale:
          "This confirms the single-supply limit rather than inferring it. If the output stops at exactly ground, the amplifier is behaving correctly for its supply.",
        options: [
          {
            id: "yes",
            label: "Yes, it stops at ground and will not go below",
            means:
              "The device is doing all a single supply allows. The circuit needs a mid-supply reference or a negative rail.",
            next: "k-single-supply",
          },
          {
            id: "no",
            label: "No, it goes negative normally",
            means:
              "The supply is not the limit, so the fault is in the input wiring or the topology.",
            next: "input-pins",
          },
        ],
      },
      {
        id: "input-pins",
        question:
          "Which input does the signal reach — the inverting (−) pin or the non-inverting (+) pin — and which one carries the feedback?",
        rationale:
          "Negative feedback must return to the inverting input. If the signal and the feedback are on the same pin, the stage is either inverting by design or latched, and no amount of measurement will make it behave as intended.",
        options: [
          {
            id: "feedback-inverting",
            label: "Signal to −, feedback to −, + to reference",
            means:
              "This is the inverting configuration. An inverted output is correct behaviour.",
            next: "k-topology",
          },
          {
            id: "signal-plus",
            label: "Signal to +, feedback to −",
            means:
              "This is the non-inverting configuration. An inverted output means the input pins are physically swapped.",
            next: "k-swapped",
          },
          {
            id: "both-inverting",
            label: "Signal and feedback both on −",
            means:
              "The feedback is not opposing the input, so the stage will latch to a rail rather than amplify.",
            next: "k-swapped",
          },
          {
            id: "separate-ground",
            label: "The input pins look right, but the generator has its own ground",
            means:
              "The source and the amplifier do not share a reference, so the amplifier sees a difference the source never produced.",
            next: "k-reference",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-single-supply",
        headline:
          "The stage is running from a single supply, so it cannot produce a negative output.",
        confirmedCauseId: "single-supply",
        ruledOut: ["inputs-swapped"],
        actions: [
          "Switch off and disconnect the supply.",
          "Either add a negative rail, or bias the non-inverting input to mid-supply through a divider so the output can swing both ways.",
          "Add a coupling capacitor at the output if a DC offset is unacceptable for the next stage.",
          "Re-measure the output and confirm both half-cycles are present.",
        ],
        formulas: [
          {
            expression: "V_out ranges from V− + V_headroom to V+ − V_headroom",
            note: "With V− = 0 V the output cannot go below about 0 V. A mid-supply reference of V+/2 lets a signal swing symmetrically about it.",
          },
        ],
      },
      {
        id: "k-swapped",
        headline:
          "The input pins are wired the wrong way round, so the feedback does not oppose the signal.",
        confirmedCauseId: "inputs-swapped",
        ruledOut: ["single-supply", "reference-wrong"],
        actions: [
          "Switch off and disconnect the supply.",
          "Identify the inverting and non-inverting pins from the datasheet for the exact package, not from memory.",
          "Reconnect the signal and the feedback so the feedback returns to the inverting input.",
          "Power up and confirm the output responds smoothly rather than latching to a rail.",
        ],
        formulas: [
          {
            expression: "Negative feedback requires the feedback to return to the − input",
            note: "Feedback to the + input is positive feedback: the output drives itself further from balance until it hits a rail. That is a latch, not an amplifier.",
          },
        ],
      },
      {
        id: "k-topology",
        headline:
          "The circuit is an inverting amplifier, so an inverted output is correct.",
        confirmedCauseId: "topology-confusion",
        ruledOut: ["inputs-swapped", "single-supply"],
        actions: [
          "Check the requirement: if the output must be in phase, rebuild the stage as a non-inverting amplifier.",
          "If inversion is acceptable, record it: the 180° phase shift is part of the design, not a fault.",
          "Confirm the gain magnitude is the intended −R_f/R_in.",
          "If a specific polarity matters downstream, add an inverting stage to correct it rather than reversing the input terminals.",
        ],
        formulas: [
          {
            expression: "V_out = −(R_f/R_in) V_in",
            note: "The minus sign is the inversion. It comes from the virtual ground at the inverting input, not from a fault.",
          },
        ],
      },
      {
        id: "k-reference",
        headline:
          "The signal source and the amplifier do not share a reference, so the input appears inverted or offset.",
        confirmedCauseId: "reference-wrong",
        ruledOut: ["inputs-swapped", "single-supply"],
        actions: [
          "Switch off and disconnect the supply.",
          "Connect the signal generator's ground to the amplifier's ground at one point only, to avoid a ground loop.",
          "Check that the reference divider, if used, returns to the same ground as the source.",
          "Re-measure the input and output together on a two-channel CRO to confirm they share a reference.",
        ],
        formulas: [
          {
            expression: "V_out = A_v (V_in − V_ref)",
            note: "If V_ref is not the source's reference, the amplifier sees a difference the source never produced — which shows up as an offset or an apparent inversion.",
          },
        ],
      },
    ],
    prevention: [
      "Check the input pin assignments against the datasheet before wiring.",
      "Decide up front whether the stage needs a dual supply or a mid-supply reference.",
      "Share one ground between the signal source and the amplifier.",
      "Note the phase of the output in the report: an inverting stage's 180° shift is part of its behaviour.",
    ],
    safety: [
      "Switch off before changing an input connection.",
      "Never connect a signal generator's output to a supply rail.",
      "Use a ×10 probe above about 30 V, and keep the CRO ground clip on the circuit ground only.",
    ],
  },
];
