import type { TroubleshootingProblem } from "./types";

/**
 * Basic electrical circuits.
 *
 * The six faults a first-year lab actually meets: nothing happens, no current
 * flows, a drop does not match Ohm's law, resistors are wired the wrong way,
 * the supply is shorted, and the loop is broken.
 *
 * Two conventions run through every flow here:
 *
 * - The first action of every conclusion is "switch off and isolate", because
 *   the student is about to touch the circuit.
 * - A cause is only marked confirmed when the answers establish it. "Nothing
 *   works" alone confirms nothing, and the flow says so rather than picking a
 *   likely cause and presenting it as the answer.
 */

export const BASIC_ELECTRICAL_PROBLEMS: readonly TroubleshootingProblem[] = [
  {
    id: "circuit-not-working",
    category: "basic-electrical",
    title: "Circuit not working",
    symptom:
      "The circuit is connected and switched on, but nothing happens — no lamp, no reading, no response.",
    keywords: ["not working", "nothing happens", "dead circuit", "no response", "not functioning"],
    relatedCircuit: "series-circuit",
    relatedExperiment: "kirchhoff-laws",
    causes: [
      {
        id: "supply-off",
        label: "The supply is off, unplugged or not delivering voltage",
        likelihood: "likely",
        why: "It is the most common cause and the cheapest to check: a switch, a lead, a current limit or a flat battery all present as a completely dead circuit.",
      },
      {
        id: "open-loop",
        label: "An open circuit somewhere in the loop",
        likelihood: "likely",
        why: "One loose lead, a component not seated in the breadboard, or a broken resistor lead breaks the only path, so no current can flow anywhere in the loop.",
      },
      {
        id: "short-circuit",
        label: "A short circuit is pulling the supply down",
        likelihood: "possible",
        why: "If two nodes are bridged, the supply current limit or fuse acts and the rest of the circuit sees almost no voltage.",
      },
      {
        id: "wrong-value",
        label: "A resistor of the wrong value is fitted",
        likelihood: "possible",
        why: "A 1 kΩ in place of 100 Ω, or a resistor read in the wrong colour-code direction, changes the current by a factor of ten without breaking anything.",
      },
      {
        id: "wrong-expectation",
        label: "The circuit is working and the expectation is wrong",
        likelihood: "possible",
        why: "An ammeter on the wrong range, or a calculation made with kΩ treated as Ω, produces a 'dead' circuit that is in fact behaving correctly.",
      },
    ],
    start: "supply-present",
    steps: [
      {
        id: "supply-present",
        question:
          "With the circuit connected as it will run, does the supply show its rated voltage at its own output terminals?",
        rationale:
          "This separates the supply from the circuit. If the voltage is not there with the load connected, nothing downstream can be at fault, and checking the load first would waste the session.",
        safety:
          "Measure across the supply output with the meter on a DC volts range above the expected value. Do not probe inside the instrument or touch the terminals with your fingers.",
        options: [
          {
            id: "yes",
            label: "Yes, the rated voltage is present",
            means:
              "The supply is live, so the fault is inside the circuit: an open loop, a short, or a value that makes the current too small to see.",
            next: "continuity",
          },
          {
            id: "no",
            label: "No, it reads zero or far below the rating",
            means:
              "The supply is not delivering. Either it is switched off, limited, fused, or it is being pulled down by a short in the load.",
            next: "k-no-supply",
          },
          {
            id: "unsure",
            label: "Not sure — I have not measured it",
            means:
              "Measure it before anything else. A circuit diagnosis that assumes the supply is good is a guess.",
            next: "measure-supply",
          },
        ],
      },
      {
        id: "measure-supply",
        question:
          "Set the meter to DC volts, measure across the supply output, and read the value with the circuit connected.",
        rationale:
          "Measuring with the load connected is the point: a supply can read correctly with nothing attached and collapse the moment it has to deliver current.",
        options: [
          {
            id: "rated",
            label: "It reads the rated voltage",
            means: "The supply is fine under load. The fault is in the circuit itself.",
            next: "continuity",
          },
          {
            id: "collapsed",
            label: "It reads zero, or collapses when connected",
            means:
              "The supply is either off or being dragged down. Both are faults in the supply path, and both must be cleared before the circuit is powered again.",
            next: "k-no-supply",
          },
        ],
      },
      {
        id: "continuity",
        question:
          "With the supply switched off and disconnected, does an ohmmeter show a continuous path from the positive terminal, through every element, back to the negative terminal?",
        rationale:
          "Continuity with the power off finds a broken loop without risking the meter or the components. It is the only way to prove an open circuit rather than infer one.",
        safety:
          "Switch off and disconnect the supply before using the ohmmeter. A resistance measurement on a live circuit gives a meaningless reading and can damage the meter.",
        options: [
          {
            id: "continuous",
            label: "Yes, there is continuity end to end",
            means:
              "There is no open circuit. The fault is either a value that makes the current too small or a calculation error.",
            next: "current-check",
          },
          {
            id: "open",
            label: "No, the reading is open circuit somewhere",
            means:
              "The loop is broken. That break is the fault, and it is now a matter of finding which joint or component it is.",
            next: "k-open",
          },
        ],
      },
      {
        id: "current-check",
        question:
          "With the supply on and the ammeter in series, how does the measured current compare with the value you calculated from Ohm's law?",
        rationale:
          "This is the check that distinguishes a real fault from a wrong expectation: the measured current either agrees with the calculation or it does not, and the direction of the disagreement says which.",
        safety:
          "The ammeter goes in series, never across a component. Never connect an ammeter in parallel: its near-zero resistance becomes a short circuit.",
        options: [
          {
            id: "matches",
            label: "It matches the calculation closely",
            means:
              "The circuit is doing exactly what Ohm's law says it should. The problem is in the expectation, the meter range or the units.",
            next: "k-expectation",
          },
          {
            id: "higher",
            label: "It is much higher than calculated",
            means:
              "The resistance in the loop is lower than you think — a wrong value, or a parallel path that should not be there.",
            next: "k-lower-resistance",
          },
          {
            id: "lower",
            label: "It is much lower than calculated, but not zero",
            means:
              "The loop resistance is higher than you think: a wrong value, a poor joint adding resistance, or a meter on the wrong range.",
            next: "k-higher-resistance",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-no-supply",
        headline:
          "The supply is not delivering voltage, so the fault is upstream of the circuit.",
        confirmedCauseId: "supply-off",
        ruledOut: ["open-loop"],
        actions: [
          "Switch the supply off and disconnect the load before changing anything.",
          "Check the supply switch, the mains lead and the output enable button; confirm the voltage and current-limit settings.",
          "If the supply has a current limit, turn the limit down, reconnect and bring it up slowly — a limit that trips immediately points to a short in the load.",
          "Measure the supply again with the load disconnected. If it is still dead, the supply itself is faulty: take it to the instructor rather than opening it.",
        ],
        formulas: [
          {
            expression: "V_terminal = V_EMF − I × r_internal",
            note: "Why a real supply sags under load: r_internal is in series with everything. A supply reading 12 V open-circuit and 2 V loaded is a supply problem, not a circuit problem.",
          },
        ],
      },
      {
        id: "k-open",
        headline:
          "The loop is broken: an open circuit is preventing any current from flowing.",
        confirmedCauseId: "open-loop",
        ruledOut: ["supply-off"],
        actions: [
          "Switch off and disconnect the supply.",
          "Keep one ohmmeter probe on a terminal and walk the other probe along the loop, node by node; the reading goes open at the break.",
          "Reseat the components in the breadboard and re-strip any lead that is clamped on insulation rather than copper.",
          "Restore the supply and confirm the current returns before continuing the experiment.",
        ],
        formulas: [
          {
            expression: "I = V / R_eq,  R_open → ∞ ⇒ I → 0",
            note: "An open circuit has effectively infinite resistance, so the current is zero everywhere in the loop, not just at the break.",
          },
          {
            expression: "V_across_break = V_supply",
            note: "With no current, there is no drop in the good resistors, so the entire supply voltage appears across the break. This is how an open circuit is found with a voltmeter.",
          },
        ],
      },
      {
        id: "k-lower-resistance",
        headline:
          "The loop is drawing far more current than it should, so its resistance is lower than intended.",
        confirmedCauseId: "wrong-value",
        ruledOut: ["open-loop"],
        actions: [
          "Switch off and disconnect the supply before touching the board.",
          "Measure each resistor out of circuit and compare with its marked value; a resistor read from the wrong end gives the wrong decade.",
          "Look for an unintended bridge across a component — a solder blob, a stray wire, or a meter left in parallel.",
          "Reconnect and confirm the current matches the recalculated value.",
        ],
        formulas: [
          {
            expression: "I = V / R_eq",
            note: "Halving the resistance doubles the current. A tenfold error in one resistor's value is usually a colour-code read in the wrong direction.",
          },
        ],
      },
      {
        id: "k-higher-resistance",
        headline:
          "The loop is drawing less current than expected, so its resistance is higher than the calculation assumes.",
        confirmedCauseId: "wrong-value",
        actions: [
          "Switch off and disconnect the supply.",
          "Measure the loop resistance end to end and compare it with the sum of the resistor values.",
          "Check the ammeter's range: a meter on a lower range than the current needs will read low or go off-scale.",
          "Check the supply's current limit and confirm the circuit is not being starved.",
        ],
        formulas: [
          {
            expression: "R_eq(series) = R₁ + R₂ + …",
            note: "One wrong value, or a contact resistance in series with the loop, raises R_eq and lowers the current everywhere.",
          },
        ],
      },
      {
        id: "k-expectation",
        headline:
          "The circuit is working correctly: the measured current agrees with Ohm's law, so the expectation or the measurement setup is what is wrong.",
        ruledOut: ["open-loop", "short-circuit", "wrong-value"],
        actions: [
          "Re-derive the expected current on paper, keeping the units: kΩ must become Ω before dividing.",
          "Confirm the meter is on the range and function you intended, and that it is in series with the loop.",
          "Check that the reading is not being scaled: some supplies display milliamps while the meter reads amps.",
          "Record the measured value as correct and continue the experiment.",
        ],
        formulas: [
          {
            expression: "I (mA) = V (V) / R (kΩ)",
            note: "A useful shortcut that also acts as a unit check: volts over kilohms gives milliamps directly.",
          },
        ],
      },
    ],
    prevention: [
      "Build the loop one element at a time and check continuity before applying power.",
      "Set the supply voltage and current limit before connecting the load, and bring the voltage up slowly.",
      "Read resistor colour codes from the band nearest the tolerance band, and confirm with a meter.",
      "Write the calculated current and its units in the record before measuring, so a disagreement is visible immediately.",
    ],
    safety: [
      "Switch off and disconnect the supply before changing any connection.",
      "Never work on a circuit you have not traced: identify the supply rails before touching anything.",
      "Any circuit at mains potential or above about 30 V requires the instructor present; do not probe it yourself.",
    ],
    contentNotes: [
      "The flows assume a low-voltage DC bench supply. A mains-fed or high-voltage circuit needs different checks and must be supervised.",
    ],
  },

  {
    id: "no-current-flow",
    category: "basic-electrical",
    title: "No current flow",
    symptom:
      "The supply is on and the voltage is there, but the ammeter reads zero — the loop appears to carry no current at all.",
    keywords: ["no current", "ammeter zero", "zero reading", "no flow", "current is zero"],
    relatedCircuit: "series-circuit",
    relatedExperiment: "kirchhoff-laws",
    causes: [
      {
        id: "open-loop",
        label: "The loop is open somewhere",
        likelihood: "likely",
        why: "An open path means the current is zero everywhere, while the supply voltage still appears across the break — exactly the pattern being described.",
      },
      {
        id: "meter-miswired",
        label: "The ammeter is not in series with the current",
        likelihood: "likely",
        why: "An ammeter placed across a component measures the current through the meter itself, which is not the loop current, and it usually reads near zero or blows its fuse.",
      },
      {
        id: "meter-fuse",
        label: "The ammeter's internal fuse has blown",
        likelihood: "possible",
        why: "One accidental parallel connection blows the current fuse; afterwards the meter reads zero on every current range while looking perfectly healthy.",
      },
      {
        id: "supply-limited",
        label: "The supply's current limit is set to zero or has tripped",
        likelihood: "possible",
        why: "A bench supply with the limit wound down holds its voltage but delivers almost nothing, which reads as a dead loop.",
      },
      {
        id: "high-resistance",
        label: "A resistance far higher than intended",
        likelihood: "possible",
        why: "A megohm in place of a kilohm gives a current too small for the range in use, so the display shows zero rather than a wrong number.",
      },
    ],
    start: "meter-in-series",
    steps: [
      {
        id: "meter-in-series",
        question:
          "Is the ammeter connected in series with the loop, so that the current it measures must pass through the meter?",
        rationale:
          "This is the most common reason a live circuit reads zero current. Checking the meter's position first avoids chasing a wiring fault that does not exist.",
        safety:
          "Switch off before moving the meter. Never connect an ammeter across a component: its near-zero resistance becomes a short circuit.",
        options: [
          {
            id: "series",
            label: "Yes, it is in series with the loop",
            means:
              "The meter is in the right place, so the zero is either a genuine zero current or a meter fault.",
            next: "voltage-present",
          },
          {
            id: "parallel",
            label: "No, it is across a component",
            means:
              "The reading is the current through the meter, not the loop. The circuit may be fine and the measurement meaningless.",
            next: "k-meter-parallel",
          },
          {
            id: "blown",
            label: "It is in series but the display shows OL or a fuse warning",
            means:
              "The meter is telling you its current input is open. The loop is fine; the instrument is not.",
            next: "k-meter-fuse",
          },
        ],
      },
      {
        id: "voltage-present",
        question:
          "Does the voltmeter show the full supply voltage across the two ends of the loop?",
        rationale:
          "Voltage present with no current is the signature of an open circuit. Voltage absent with no current points at the supply instead, so this one reading splits the two cases.",
        options: [
          {
            id: "full",
            label: "Yes, the full supply voltage is across the loop",
            means:
              "The supply is trying to drive current and the loop is refusing it: the path is broken or its resistance is enormous.",
            next: "resistance-check",
          },
          {
            id: "none",
            label: "No, there is little or no voltage across the loop",
            means:
              "The supply is not reaching the loop, or its limit has tripped. The fault is in the supply path, not the loop.",
            next: "k-supply-limited",
          },
        ],
      },
      {
        id: "resistance-check",
        question:
          "With the supply off and disconnected, does the loop resistance measure roughly what the resistor values predict?",
        rationale:
          "With voltage present and resistance correct, Ohm's law guarantees a current. If the meter still reads zero, the meter is the fault — this is what makes the check decisive.",
        safety:
          "Switch off and disconnect the supply before measuring resistance. An ohmmeter on a live circuit reads nonsense and can be damaged.",
        options: [
          {
            id: "matches",
            label: "Yes, it matches the predicted value",
            means:
              "Voltage and resistance both say current must be flowing, so a zero reading can only be the instrument.",
            next: "k-meter-fault",
          },
          {
            id: "higher",
            label: "No, it is much higher than predicted",
            means:
              "Something in the loop has far more resistance than the schematic says, so the current really is negligible.",
            next: "k-high-resistance",
          },
          {
            id: "open",
            label: "It reads open circuit",
            means: "The path is broken. This is a confirmed open circuit.",
            next: "k-open",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-meter-parallel",
        headline:
          "The ammeter was connected across a component, so the reading was never the loop current.",
        confirmedCauseId: "meter-miswired",
        ruledOut: ["open-loop"],
        actions: [
          "Switch off and disconnect the supply.",
          "Break the loop at one point and connect the ammeter into the break, so the loop current must pass through it.",
          "Check the meter's current fuse before powering up — a parallel connection often blows it.",
          "Re-power and confirm the reading is now in the range you calculated.",
        ],
        formulas: [
          {
            expression: "I_loop = V_supply / R_eq",
            note: "The ammeter must carry this current. Placed across a component it carries V_component / R_meter instead, which is a different quantity.",
          },
        ],
      },
      {
        id: "k-meter-fuse",
        headline: "The ammeter's current input is open: its internal fuse has blown.",
        confirmedCauseId: "meter-fuse",
        actions: [
          "Switch off and disconnect the supply.",
          "Replace the meter's current fuse with the specified rating — never a higher one, and never a wire.",
          "Find what blew it: a parallel ammeter connection or a current above the range is the usual cause.",
          "Re-check the circuit with the voltmeter before measuring current again.",
        ],
        formulas: [
          {
            expression: "I_max = V / R_meter",
            note: "A meter with a near-zero shunt placed across 12 V tries to pass hundreds of amps, which is why the fuse exists and why it is the part that fails.",
          },
        ],
      },
      {
        id: "k-supply-limited",
        headline:
          "The supply is not delivering to the loop: its output or current limit is holding the circuit down.",
        confirmedCauseId: "supply-limited",
        actions: [
          "Switch off and disconnect the load.",
          "Check the voltage and current-limit settings on the supply, and whether the limit indicator is lit.",
          "Measure the supply with the load disconnected to confirm it can deliver its rated voltage.",
          "Reconnect and bring the voltage up slowly; if the limit trips again, treat it as a short and diagnose that instead.",
        ],
        formulas: [
          {
            expression: "V_out = V_set while I_demand < I_limit",
            note: "Once the demand exceeds the limit the supply switches to constant current and the voltage collapses, which looks like a dead circuit.",
          },
        ],
      },
      {
        id: "k-meter-fault",
        headline:
          "The circuit is carrying current: the zero comes from the meter or its range, not from the loop.",
        confirmedCauseId: "meter-miswired",
        ruledOut: ["open-loop", "high-resistance", "supply-limited"],
        actions: [
          "Switch off before changing the meter's range or terminals.",
          "Confirm the meter is on DC current, not AC, and on a range that brackets the calculated value.",
          "Check the fuse on the range in use, and that the leads are in the current terminals rather than the voltage terminals.",
          "Cross-check with a second meter or by measuring the voltage across a known resistor and computing I = V/R.",
        ],
        formulas: [
          {
            expression: "I = V_R / R",
            note: "Measuring the drop across a known resistor and dividing is a meter-independent way to confirm the current is really flowing.",
          },
        ],
      },
      {
        id: "k-high-resistance",
        headline:
          "The loop resistance is far higher than the schematic predicts, so the current is genuinely negligible.",
        confirmedCauseId: "high-resistance",
        ruledOut: ["open-loop", "meter-miswired"],
        actions: [
          "Switch off and disconnect the supply.",
          "Measure each resistor individually and compare with its marking; look for a value in the wrong decade.",
          "Check for a resistor that is in the path but not on the diagram — a pull-down, a bleeder, a meter's own resistance.",
          "Recompute the expected current with the measured resistance and confirm it matches what you now see.",
        ],
        formulas: [
          {
            expression: "I = V / R_eq",
            note: "A 1 MΩ loop on a 12 V supply draws 12 µA, which most bench meters on the milliamp range will display as zero.",
          },
        ],
      },
      {
        id: "k-open",
        headline: "The loop is open, so no current can flow anywhere in it.",
        confirmedCauseId: "open-loop",
        ruledOut: ["meter-miswired", "meter-fuse", "supply-limited"],
        actions: [
          "Switch off and disconnect the supply.",
          "Use continuity to walk the loop node by node until the reading goes open.",
          "Reseat components and re-strip any lead clamped on insulation.",
          "Confirm continuity is restored before re-powering.",
        ],
        formulas: [
          {
            expression: "V_across_break = V_supply,  I = 0",
            note: "No current means no drop in the good resistors, so the whole supply voltage appears across the break — the measurement that proves an open circuit.",
          },
        ],
      },
    ],
    prevention: [
      "Always place the ammeter in series, and switch off before moving it.",
      "Set the supply's current limit before connecting the load.",
      "Check the meter's fuse and range before trusting a zero reading.",
      "Compare the measured resistance with the calculated value before applying power.",
    ],
    safety: [
      "Switch off and disconnect the supply before changing any connection, range or meter position.",
      "Never connect an ammeter across a component or the supply rails.",
      "An ammeter fuse must be replaced with the specified rating only.",
    ],
  },

  {
    id: "unexpected-voltage-reading",
    category: "basic-electrical",
    title: "Unexpected voltage reading",
    symptom:
      "The voltage measured across a component does not match the value calculated from Ohm's law and the resistor values.",
    keywords: ["voltage wrong", "wrong reading", "voltage drop", "does not match", "kvl fails"],
    relatedCircuit: "voltage-divider-circuit",
    relatedExperiment: "kirchhoff-laws",
    causes: [
      {
        id: "meter-loading",
        label: "The voltmeter is loading the circuit",
        likelihood: "likely",
        why: "A voltmeter has a finite resistance. Across a high-resistance node it draws real current and pulls the voltage down — the classic analogue-meter error.",
      },
      {
        id: "wrong-value",
        label: "A resistor is not the value assumed",
        likelihood: "likely",
        why: "The drop is set by the ratio of resistances, so one misread value moves every voltage in the network while the current still looks plausible.",
      },
      {
        id: "unaccounted-resistance",
        label: "Resistance the calculation ignored",
        likelihood: "possible",
        why: "Breadboard contacts, lead resistance, the ammeter's burden and a supply's internal resistance all sit in the loop and drop voltage that the diagram does not show.",
      },
      {
        id: "loaded-output",
        label: "Something is drawing current from the node",
        likelihood: "possible",
        why: "A divider or a tap that is measured while driving a load is not the unloaded divider the formula describes.",
      },
      {
        id: "calculation-error",
        label: "The expected value was calculated with the wrong units",
        likelihood: "possible",
        why: "kΩ divided as if it were Ω, or a ratio inverted, gives a confident wrong answer that no measurement can match.",
      },
    ],
    start: "kvl-sum",
    steps: [
      {
        id: "kvl-sum",
        question:
          "Do the measured voltage drops around the loop add up to the supply voltage?",
        rationale:
          "Kirchhoff's voltage law cannot fail in a real circuit. If the drops do not sum to the supply, the difference is a drop you have not measured yet — a joint, a lead or a meter.",
        safety:
          "Measure with the circuit powered, using the meter on a DC volts range above the supply. Keep one hand behind your back and do not touch two points at once.",
        options: [
          {
            id: "sums",
            label: "Yes, they add up to the supply voltage",
            means:
              "The circuit obeys KVL, so the total is right and only the distribution is in question. That points at a value, a ratio or the meter.",
            next: "meter-effect",
          },
          {
            id: "short",
            label: "No, they add up to less than the supply voltage",
            means:
              "There is a drop somewhere you have not measured — usually contact or lead resistance, sometimes the supply's own internal resistance.",
            next: "k-unaccounted",
          },
        ],
      },
      {
        id: "meter-effect",
        question:
          "Does the reading change when you measure the same node with a different voltmeter, or the same meter on a higher range?",
        rationale:
          "If the value depends on which instrument is attached, the instrument is part of the circuit. A reading that moves is a loading error, not a circuit fault.",
        safety:
          "Switch the meter off or change range with the leads disconnected from the node where possible.",
        options: [
          {
            id: "changes",
            label: "Yes, the reading changes noticeably",
            means:
              "The meter is loading the node. The circuit is probably correct and the measurement is not.",
            next: "k-meter-loading",
          },
          {
            id: "stable",
            label: "No, the reading is stable",
            means:
              "The meter is not the problem, so the resistance values themselves must be checked.",
            next: "value-check",
          },
        ],
      },
      {
        id: "value-check",
        question:
          "With the supply off, does each resistor measure the value used in your calculation?",
        rationale:
          "This is the last remaining variable. If the values are right, the meter is not loading the node and KVL holds, then the calculation itself is wrong.",
        safety:
          "Switch off and disconnect the supply before measuring resistance.",
        options: [
          {
            id: "matches",
            label: "Yes, every resistor matches",
            means:
              "Values, meter and topology are all correct, so the expected value was derived incorrectly.",
            next: "k-calculation",
          },
          {
            id: "differs",
            label: "No, at least one differs from the assumed value",
            means: "A wrong resistance explains the wrong drop directly.",
            next: "k-wrong-value",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-meter-loading",
        headline:
          "The voltmeter is loading the node, so the reading is lower than the circuit's true voltage.",
        confirmedCauseId: "meter-loading",
        ruledOut: ["wrong-value"],
        actions: [
          "Switch off, then measure again with a meter whose input resistance is at least 10 MΩ — a digital meter rather than a moving-coil one.",
          "If only an analogue meter is available, use the highest voltage range that still gives a readable deflection.",
          "Where the circuit cannot tolerate loading, measure with the meter in parallel across a lower-resistance point and scale the result.",
          "Record which instrument was used; a loaded reading is a property of the measurement, not of the circuit.",
        ],
        formulas: [
          {
            expression: "V_measured = V_true × R_meter / (R_meter + R_source)",
            note: "R_source is the resistance seen looking back into the node. A 20 kΩ/V analogue meter on a 100 kΩ node reads about a sixth of the true voltage.",
          },
        ],
      },
      {
        id: "k-unaccounted",
        headline:
          "Part of the supply voltage is dropping somewhere the diagram does not show.",
        confirmedCauseId: "unaccounted-resistance",
        ruledOut: ["calculation-error"],
        actions: [
          "Switch off and disconnect the supply.",
          "Measure the voltage across each lead and each joint in turn with the circuit powered — the missing drop will appear across the worst connection.",
          "Reseat the breadboard connections and check the supply's internal resistance by measuring its terminal voltage under load.",
          "Include the ammeter's burden voltage in the expected total when it is in the loop.",
        ],
        formulas: [
          {
            expression: "V_supply = ΣV_drops + I × (R_leads + R_contacts)",
            note: "Contact resistance of a few ohms is negligible in a 1 kΩ loop and dominant in a 10 Ω one.",
          },
        ],
      },
      {
        id: "k-wrong-value",
        headline: "A resistor in the network is not the value the calculation used.",
        confirmedCauseId: "wrong-value",
        ruledOut: ["meter-loading", "calculation-error"],
        actions: [
          "Switch off and disconnect the supply.",
          "Measure every resistor out of circuit and write the measured values down.",
          "Recompute the expected drops from the measured values, not the marked ones.",
          "Replace any resistor that is outside its tolerance band.",
        ],
        formulas: [
          {
            expression: "V₂ = V_supply × R₂ / (R₁ + R₂)",
            note: "The drop follows the ratio, so a resistor that is 10 % high moves the output by about 5 % in a two-resistor divider.",
          },
        ],
      },
      {
        id: "k-calculation",
        headline:
          "The circuit is correct and the expected value was calculated wrongly.",
        confirmedCauseId: "calculation-error",
        ruledOut: ["meter-loading", "wrong-value", "unaccounted-resistance"],
        actions: [
          "Re-derive the expected voltage on paper, converting every value to base units first: kΩ to Ω, mA to A.",
          "Check the ratio is the right way up — the drop across R₂ uses R₂ in the numerator.",
          "Confirm which node the formula describes: a divider's output is across the lower leg, not the upper one.",
          "Record the corrected expectation beside the measurement.",
        ],
        formulas: [
          {
            expression: "V₂ = V_supply × R₂ / (R₁ + R₂)",
            note: "The resistor the output is taken across belongs on top. Swapping R₁ and R₂ gives the complement of the intended voltage.",
          },
        ],
      },
    ],
    prevention: [
      "Use a digital voltmeter with at least 10 MΩ input resistance for anything above a few kilohms.",
      "Measure every resistor before building, and calculate from the measured values.",
      "Check KVL on the measured drops before blaming any single component.",
      "Write units next to every number in the calculation, including the converted ones.",
    ],
    safety: [
      "Probing a powered circuit requires one hand only; never bridge two nodes with your fingers.",
      "Switch off before changing a connection, a range or a component.",
      "Mains and high-voltage measurements must be made with the instructor present, using properly rated probes.",
    ],
  },

  {
    id: "incorrect-resistor-connections",
    category: "basic-electrical",
    title: "Incorrect resistor connections",
    symptom:
      "The measured equivalent resistance does not match the series or parallel value worked out on paper.",
    keywords: ["resistor", "series", "parallel", "equivalent resistance", "wiring", "breadboard"],
    relatedCircuit: "series-parallel-circuit",
    causes: [
      {
        id: "parallel-as-series",
        label: "Resistors intended to be in parallel are wired in series",
        likelihood: "likely",
        why: "On a breadboard the two topologies differ only in which rows the ends land in, so a one-row slip silently turns a parallel pair into a series chain.",
      },
      {
        id: "series-as-parallel",
        label: "Resistors intended to be in series are wired in parallel",
        likelihood: "likely",
        why: "Feeding both resistors from the same two rows gives a parallel pair even though they look sequential on the board.",
      },
      {
        id: "bridged-nodes",
        label: "Two nodes that should be separate are bridged",
        likelihood: "possible",
        why: "A breadboard's internal row connections and a stray wire leg create a node the diagram does not have, and the equivalent resistance follows the board rather than the drawing.",
      },
      {
        id: "value-misread",
        label: "A resistor is not the value its colour code was read as",
        likelihood: "possible",
        why: "Reading the bands from the wrong end turns 120 Ω into 10 kΩ, which changes the equivalent resistance without any wiring error at all.",
      },
      {
        id: "topology-correct",
        label: "The wiring is right and the expected value is wrong",
        likelihood: "possible",
        why: "The reciprocal rule is easy to invert, and a parallel answer that looks 'too small' is usually the correct one.",
      },
    ],
    start: "equivalent-side",
    steps: [
      {
        id: "equivalent-side",
        question:
          "With the supply off, measure the resistance across the network's two ends. Is it above the largest resistor or below the smallest?",
        rationale:
          "This one measurement identifies the topology without trusting the drawing: a series chain must exceed its largest element, and a parallel group must be below its smallest. It is a property of the physics, not of the layout.",
        safety:
          "Switch off and disconnect the supply before measuring resistance, and make sure no capacitor in the network is still charged.",
        options: [
          {
            id: "above",
            label: "Above the largest single resistor",
            means:
              "The elements are adding, so the network is behaving as a series chain.",
            next: "intended-parallel",
          },
          {
            id: "below",
            label: "Below the smallest single resistor",
            means:
              "The elements are providing alternative paths, so the network is behaving as a parallel group.",
            next: "intended-series",
          },
          {
            id: "between",
            label: "Between the smallest and the largest",
            means:
              "Neither pure topology: there is a mix, or a node is bridged so part of the network is bypassed.",
            next: "k-mixed",
          },
        ],
      },
      {
        id: "intended-parallel",
        question:
          "Was this pair meant to be in parallel, sharing both nodes?",
        rationale:
          "If the board is behaving as a series chain but the calculation assumed parallel, the wiring is the fault and the arithmetic is right.",
        options: [
          {
            id: "yes",
            label: "Yes, they should share both nodes",
            means:
              "The pair is wired in series by mistake. Both ends of both resistors must land on the same two rows.",
            next: "k-parallel-wiring",
          },
          {
            id: "no",
            label: "No, a series chain is what I intended",
            means:
              "Then the network is behaving correctly and the expected value is the part to re-check.",
            next: "k-topology-ok",
          },
        ],
      },
      {
        id: "intended-series",
        question:
          "Was this chain meant to be in series, one after another?",
        rationale:
          "The mirror of the previous check: a parallel measurement against a series expectation is a wiring fault, while a parallel expectation is simply correct.",
        options: [
          {
            id: "yes",
            label: "Yes, they should be in series",
            means:
              "The resistors are sharing both nodes by mistake. Break one connection and re-form the chain.",
            next: "k-series-wiring",
          },
          {
            id: "no",
            label: "No, a parallel group is what I intended",
            means:
              "The network is correct and the expected value is the part to re-check.",
            next: "k-topology-ok",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-parallel-wiring",
        headline:
          "The resistors are wired in series but were meant to be in parallel.",
        confirmedCauseId: "parallel-as-series",
        ruledOut: ["series-as-parallel", "value-misread"],
        actions: [
          "Switch off and disconnect the supply.",
          "Re-form the pair so both ends of both resistors land on the same two rows, with a junction at each end.",
          "Measure across the pair again: the value must fall below the smaller resistor.",
          "Recompute the expected current with the corrected equivalent resistance.",
        ],
        formulas: [
          {
            expression: "R_parallel = R₁R₂ / (R₁ + R₂)",
            note: "For 100 Ω ∥ 220 Ω this gives 68.75 Ω, which is below both resistors — the sign that a parallel reduction is correct.",
          },
        ],
      },
      {
        id: "k-series-wiring",
        headline: "The resistors are in parallel but were meant to be in series.",
        confirmedCauseId: "series-as-parallel",
        ruledOut: ["parallel-as-series", "value-misread"],
        actions: [
          "Switch off and disconnect the supply.",
          "Break the shared node at one end so each resistor connects only to its neighbour, not to the supply rail.",
          "Measure end to end again: the value must exceed the largest resistor.",
          "Recompute the expected current with the corrected series resistance.",
        ],
        formulas: [
          {
            expression: "R_series = R₁ + R₂",
            note: "100 Ω + 220 Ω = 320 Ω. A series total can never be smaller than its largest element.",
          },
        ],
      },
      {
        id: "k-mixed",
        headline:
          "The network is a mix of series and parallel, or a node is bridged so part of it is bypassed.",
        confirmedCauseId: "bridged-nodes",
        actions: [
          "Switch off and disconnect the supply.",
          "Draw the network as it is actually built, node by node, and compare it with the diagram.",
          "Remove one resistor at a time and re-measure: a reading that does not change means that resistor is shorted out by a bridge.",
          "Reduce the network in the correct order — the innermost parallel pair first, then the series elements.",
        ],
        formulas: [
          {
            expression: "R_eq = R₁ + R₂R₃/(R₂ + R₃)",
            note: "Reduce the parallel pair first, then add the series element. Reducing in the other order describes a different circuit.",
          },
        ],
      },
      {
        id: "k-topology-ok",
        headline:
          "The wiring matches the intended topology, so the expected value is what needs correcting.",
        confirmedCauseId: "topology-correct",
        ruledOut: ["parallel-as-series", "series-as-parallel", "bridged-nodes"],
        actions: [
          "Recompute the equivalent resistance on paper, using the measured resistor values rather than the marked ones.",
          "Check the parallel rule is the reciprocal form; adding parallel values arithmetically is the usual mistake.",
          "Confirm which resistors are actually in the path being measured — a branch left connected is in parallel with the whole network.",
          "Record the corrected expected value beside the measurement.",
        ],
        formulas: [
          {
            expression: "1/R_parallel = 1/R₁ + 1/R₂",
            note: "Conductances add. Adding resistances directly is the single most common parallel-network error.",
          },
        ],
      },
    ],
    prevention: [
      "Draw the network node by node and label the breadboard rows before inserting anything.",
      "Measure the equivalent resistance before applying power, every time.",
      "Use one row per node and keep the rails for the supply only.",
      "Confirm each resistor's value with a meter rather than the colour code alone.",
    ],
    safety: [
      "Switch off and disconnect the supply before changing the wiring.",
      "Discharge any capacitor in the network before measuring resistance.",
      "Do not exceed a resistor's power rating: a wrong value can overheat without any visible sign.",
    ],
  },

  {
    id: "short-circuit",
    category: "basic-electrical",
    title: "Short circuit",
    symptom:
      "The supply current limit trips or a fuse blows as soon as the circuit is powered, or a component becomes hot with no useful output.",
    keywords: ["short circuit", "short", "fuse blows", "current limit", "burning", "overheating"],
    relatedCircuit: "parallel-circuit",
    causes: [
      {
        id: "bridged-rails",
        label: "A bridge across the supply rails",
        likelihood: "likely",
        why: "A stray wire, a solder blob or a breadboard row that spans the rails gives the supply a near-zero-resistance path, so it delivers its limit into that path alone.",
      },
      {
        id: "reversed-polarity",
        label: "A component fitted the wrong way round",
        likelihood: "possible",
        why: "A reversed electrolytic capacitor or diode conducts heavily in the reverse direction, which looks like a short to the supply.",
      },
      {
        id: "failed-component",
        label: "A component has failed short",
        likelihood: "possible",
        why: "A semiconductor that has been over-dissipated typically fails as a short between two of its terminals, permanently loading the supply.",
      },
      {
        id: "meter-in-parallel",
        label: "A meter left connected in parallel",
        likelihood: "possible",
        why: "An ammeter's near-zero shunt across a node is a deliberate short: it will blow its own fuse or the supply's limit.",
      },
    ],
    start: "damage-check",
    steps: [
      {
        id: "damage-check",
        question:
          "Switch the supply off now. Is there any visible damage — blackening, melted insulation, a bulging capacitor, or a smell of burning?",
        rationale:
          "Damage changes the task from diagnosis to making the bench safe. Nothing else should be checked until the circuit has been isolated and the damaged part identified.",
        safety:
          "Switch off and unplug the supply before looking. Do not touch a component that may be hot, and do not re-energise a circuit that has visibly failed.",
        options: [
          {
            id: "damaged",
            label: "Yes, something is visibly damaged or smells burnt",
            means:
              "The circuit has already failed. It must not be powered again, and the damaged part has to be replaced before any further measurement.",
            next: "k-damaged",
          },
          {
            id: "clean",
            label: "No, nothing looks or smells damaged",
            means:
              "The fault is still present but has not destroyed anything yet. The next check is to find the low-resistance path.",
            next: "rail-resistance",
          },
        ],
      },
      {
        id: "rail-resistance",
        question:
          "With the supply off and disconnected, what resistance do you measure directly across the supply rails?",
        rationale:
          "This is the definition of a short: a resistance so low that the supply's limit is reached long before the circuit can work. Measuring it unpowered is safe and decisive.",
        safety:
          "Supply off and disconnected, and any capacitor discharged, before measuring resistance.",
        options: [
          {
            id: "low",
            label: "A few ohms or less",
            means:
              "The rails are effectively shorted. The task is now to find which section is doing it.",
            next: "isolate-section",
          },
          {
            id: "normal",
            label: "Hundreds of ohms or more",
            means:
              "The rails are not shorted. If the supply still trips, the cause is the supply's limit setting, an inrush current or a fault inside the supply.",
            next: "k-not-short",
          },
          {
            id: "open",
            label: "It reads open circuit",
            means:
              "No path at all across the rails. The supply cannot be tripping on load, so the fault is the supply or the meter.",
            next: "k-not-short",
          },
        ],
      },
      {
        id: "isolate-section",
        question:
          "With the supply off, disconnect one section at a time and re-measure across the rails. Does the resistance rise when a particular section is removed?",
        rationale:
          "Isolating sections is how a short is localised without guessing: the section whose removal restores the resistance contains the bridge.",
        safety:
          "Supply off and disconnected for every change, and discharge the capacitors in the section you remove before handling it.",
        options: [
          {
            id: "rises",
            label: "Yes, it rises when one particular section is removed",
            means:
              "The short is inside that section. Everything else on the board is innocent.",
            next: "k-localised",
          },
          {
            id: "stays",
            label: "No, it stays near zero even with everything removed",
            means:
              "The bridge is in the wiring or the breadboard itself, not in any component.",
            next: "k-wiring-bridge",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-damaged",
        headline:
          "The circuit has been damaged by the fault and must be made safe before anything else.",
        confirmedCauseId: "failed-component",
        actions: [
          "Leave the supply off and unplugged. Do not re-energise the circuit.",
          "Discharge any capacitor in the affected section through a resistor, not by shorting it with a tool.",
          "Remove the damaged component and record its part number; a failed semiconductor is evidence of what happened.",
          "Show the damage to the instructor before replacing anything, and check the supply's rating before rebuilding.",
        ],
        formulas: [
          {
            expression: "P = I² R",
            note: "A component rated 0.25 W passing 1 A through 10 Ω dissipates 10 W — 40 times its rating — which is why the failure is visible.",
          },
        ],
      },
      {
        id: "k-localised",
        headline:
          "A short circuit inside one section of the circuit is pulling the supply down.",
        confirmedCauseId: "bridged-rails",
        ruledOut: ["meter-in-parallel"],
        actions: [
          "Keep the supply off while the section is out of circuit.",
          "Inspect that section for a bridge: a wire leg touching an adjacent row, a solder bridge, or two component leads meeting.",
          "Check every polarised component in the section for correct orientation before powering it again.",
          "Bring the supply up with the current limit low, and watch the limit indicator as the voltage rises.",
        ],
        formulas: [
          {
            expression: "I_short = V / R_short",
            note: "With 0.5 Ω across a 5 V supply the demand is 10 A. The supply reaches its limit instantly and the voltage collapses, which is what protects the board.",
          },
        ],
      },
      {
        id: "k-wiring-bridge",
        headline:
          "The short is in the wiring or the breadboard, not in any component.",
        confirmedCauseId: "bridged-rails",
        ruledOut: ["failed-component", "reversed-polarity"],
        actions: [
          "Leave the supply off and unplugged.",
          "Remove all components and measure across the rails again; a breadboard with a damaged internal contact can hold a permanent short and must be replaced.",
          "Rebuild the circuit on a different part of the board, checking the rail resistance before inserting each component.",
          "Power up with the current limit set low and raise it only after the circuit behaves.",
        ],
        formulas: [
          {
            expression: "R_rails = Σ(1/R_paths)",
            note: "Every parallel path lowers the rail resistance further, which is why one bridge is enough to make the whole board read as a short.",
          },
        ],
      },
      {
        id: "k-not-short",
        headline:
          "There is no short across the rails, so the supply is tripping for another reason.",
        ruledOut: ["bridged-rails", "failed-component"],
        actions: [
          "Switch off and disconnect the load.",
          "Check the supply's current limit and confirm it is above the calculated steady-state current plus a sensible margin.",
          "Look for a large capacitor charging at switch-on: inrush current can trip a limit that is correct for steady state.",
          "If the supply trips with nothing connected, the supply is faulty — take it to the instructor.",
        ],
        formulas: [
          {
            expression: "I_inrush ≈ V / R_ESR",
            note: "At the instant of switch-on an uncharged capacitor is nearly a short, so the surge can be many times the steady-state current.",
          },
        ],
      },
    ],
    prevention: [
      "Set the supply's current limit to just above the calculated current before powering anything.",
      "Check the rail resistance with an ohmmeter before connecting the supply.",
      "Keep the supply rails at opposite edges of the board and never cross them with a lead.",
      "Check the orientation of every polarised component twice before switching on.",
    ],
    safety: [
      "Switch off and unplug the supply immediately when a short is suspected; do not re-energise a circuit that has visibly failed.",
      "A shorted component can be hot enough to burn: let it cool before touching it.",
      "Discharge capacitors through a resistor before handling the board; an electrolytic can hold a damaging charge after the supply is removed.",
      "Never replace a fuse with a higher rating or with wire.",
    ],
    contentNotes: [
      "The flows assume a bench supply with an adjustable current limit. A battery-fed circuit has no limit and a short becomes a fire risk, so the isolation steps matter more, not less.",
    ],
  },

  {
    id: "open-circuit",
    category: "basic-electrical",
    title: "Open circuit",
    symptom:
      "No current flows, yet the full supply voltage appears across a single component or across one pair of points.",
    keywords: ["open circuit", "broken", "no continuity", "full voltage across", "disconnected"],
    relatedCircuit: "series-circuit",
    relatedExperiment: "thevenin-theorem",
    causes: [
      {
        id: "broken-joint",
        label: "A joint or lead is not making contact",
        likelihood: "likely",
        why: "A lead clamped on insulation, a component leg not pushed home, or a cracked solder joint leaves the loop electrically open while looking assembled.",
      },
      {
        id: "failed-component",
        label: "The component itself is open",
        likelihood: "likely",
        why: "A lamp filament, a fuse, a resistor that has been over-dissipated, or a blown semiconductor all fail open, and each is confirmed by measuring it out of circuit.",
      },
      {
        id: "switch-open",
        label: "A switch or contact is not closing",
        likelihood: "possible",
        why: "A switch can latch mechanically while its contacts stay open, so the circuit behaves exactly as if it were still switched off.",
      },
      {
        id: "broken-conductor",
        label: "A conductor is broken inside its insulation",
        likelihood: "possible",
        why: "Repeated flexing breaks the copper while the outer sleeve looks intact, so continuity fails only when the lead is in a particular position.",
      },
    ],
    start: "element-resistance",
    steps: [
      {
        id: "element-resistance",
        question:
          "With the supply off, does the resistance measured across the suspect component match what its marking says it should be?",
        rationale:
          "This separates an open component from an open connection. The component's own resistance is measured in place first, because that is the cheaper check.",
        safety:
          "Switch off and disconnect the supply, and discharge any capacitor before measuring resistance.",
        options: [
          {
            id: "open",
            label: "It reads open or far above the marked value",
            means:
              "The component or its immediate connection is open. The next step separates those two.",
            next: "out-of-circuit",
          },
          {
            id: "matches",
            label: "It reads close to the marked value",
            means:
              "The component is intact, so the break is elsewhere in the loop — a lead, a joint, or a switch.",
            next: "k-elsewhere",
          },
          {
            id: "zero",
            label: "It reads close to zero",
            means:
              "The component is shorted rather than open, which is a different fault from the one being investigated.",
            next: "k-shorted",
          },
        ],
      },
      {
        id: "out-of-circuit",
        question:
          "Remove the component and measure it on its own. Does it read its marked value out of circuit?",
        rationale:
          "A component that measures open in place but correct when removed proves the connection was the fault, not the part. It is the only way to tell them apart without replacing parts at random.",
        safety:
          "Supply off and disconnected. Discharge capacitors before removing anything from the board.",
        options: [
          {
            id: "correct",
            label: "Out of circuit it reads its marked value",
            means:
              "The component is good. The open was the joint or the breadboard contact holding it.",
            next: "k-joint",
          },
          {
            id: "still-open",
            label: "It still reads open out of circuit",
            means:
              "The component has failed open. It must be replaced before the experiment continues.",
            next: "k-component",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-joint",
        headline:
          "The component is good and the connection to it was open.",
        confirmedCauseId: "broken-joint",
        ruledOut: ["failed-component"],
        actions: [
          "Switch off and disconnect the supply.",
          "Reseat the component and re-strip any lead that is clamped on insulation rather than copper.",
          "Check continuity from the component leg to the next node, not just across the component.",
          "Power up and confirm the current returns before continuing the experiment.",
        ],
        formulas: [
          {
            expression: "R_contact → ∞ ⇒ I = 0,  V_contact = V_supply",
            note: "An open joint carries no current, so it drops the whole supply voltage — which is why the full supply appears across the break.",
          },
        ],
      },
      {
        id: "k-component",
        headline: "The component has failed open and must be replaced.",
        confirmedCauseId: "failed-component",
        ruledOut: ["broken-joint", "switch-open"],
        actions: [
          "Switch off and disconnect the supply.",
          "Record the part and its rating, and check whether the circuit exceeded its voltage, current or power rating.",
          "Replace with an identical or correctly rated part, not a higher-rated substitute chosen to 'make it work'.",
          "Power up with the current limit low and verify the operating point before continuing.",
        ],
        formulas: [
          {
            expression: "I = V / R_eq,  R_component → ∞ ⇒ I → 0",
            note: "A failed-open element removes the only path, so the current is zero everywhere in a series loop.",
          },
        ],
      },
      {
        id: "k-elsewhere",
        headline:
          "The suspect component is intact, so the break is elsewhere in the loop.",
        confirmedCauseId: "broken-conductor",
        ruledOut: ["failed-component"],
        actions: [
          "Switch off and disconnect the supply.",
          "Use continuity from the positive terminal, node by node, until the reading goes open.",
          "Flex each lead gently while measuring continuity: a conductor broken inside its insulation fails only in one position.",
          "Check any switch in the path by measuring across its terminals in both positions.",
        ],
        formulas: [
          {
            expression: "I = V / R_eq = 0 ⇒ R_eq = ∞",
            note: "In a series loop, a single infinite element makes the whole loop infinite. That is why the break can be anywhere and the current is zero everywhere.",
          },
        ],
      },
      {
        id: "k-shorted",
        headline:
          "The component is shorted rather than open, which is a different fault.",
        ruledOut: ["broken-joint", "failed-component"],
        actions: [
          "Switch off and disconnect the supply.",
          "Confirm the reading is a true zero and not a meter on the wrong range or a probe touching both legs at once.",
          "Replace the shorted component and check what caused it — usually excess current or reversed supply.",
          "Re-check the circuit's current before powering it again.",
        ],
        formulas: [
          {
            expression: "R = 0 ⇒ V_across = 0",
            note: "A shorted element drops no voltage and passes whatever current the rest of the loop allows, which can then damage its neighbours.",
          },
        ],
      },
    ],
    prevention: [
      "Check continuity of the whole loop before applying power.",
      "Keep leads unstressed and inspect them for kinks near the plugs.",
      "Confirm each switch actually closes by measuring across it, not by the click it makes.",
      "Replace components with the specified rating rather than the nearest available one.",
    ],
    safety: [
      "Switch off and disconnect the supply before measuring continuity or removing a component.",
      "Discharge capacitors before handling the board.",
      "Do not use a continuity test on a live circuit: the meter expects an unpowered conductor.",
    ],
  },
];
