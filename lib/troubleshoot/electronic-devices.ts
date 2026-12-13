import type { TroubleshootingProblem } from "./types";

/**
 * Electronic devices.
 *
 * Diodes, LEDs, zener regulators, rectifiers and a switching transistor. The
 * flows here lean on the ideal models the Circuit Explainer already names — a
 * fixed forward drop, an ideal zener holding V_Z, a transistor with constant β
 * — and every conclusion says where that model stops describing the circuit.
 *
 * The numbers quoted in the formulas are the ones a student can check by hand:
 * a silicon junction is about 0.7 V, a red LED about 2 V, and the rectifier
 * factors 1/π and 2/π come from averaging a rectified sine.
 */

export const ELECTRONIC_DEVICES_PROBLEMS: readonly TroubleshootingProblem[] = [
  {
    id: "led-not-glowing",
    category: "electronic-devices",
    title: "LED not glowing",
    symptom:
      "The LED is connected and the supply is on, but it stays dark — or it lights only very faintly.",
    keywords: ["led", "not glowing", "dark", "no light", "faint", "polarity"],
    relatedCircuit: "pn-junction-diode",
    relatedExperiment: "pn-junction-diode",
    causes: [
      {
        id: "reversed-polarity",
        label: "The LED is fitted the wrong way round",
        likelihood: "likely",
        why: "A LED conducts only from anode to cathode. Reversed, it blocks, and the loop then has effectively no current — the most common bench error with a two-legged part.",
      },
      {
        id: "open-circuit",
        label: "An open circuit in the LED branch",
        likelihood: "likely",
        why: "A leg not seated in the breadboard, or a resistor lead on insulation, breaks the only path and leaves the LED dark while everything looks assembled.",
      },
      {
        id: "series-resistance",
        label: "The series resistor is missing, too large, or of the wrong value",
        likelihood: "possible",
        why: "Too large a resistor starves the LED to a glow too faint to see; no resistor at all usually destroys it instead.",
      },
      {
        id: "insufficient-supply",
        label: "The supply is below the LED's forward voltage",
        likelihood: "possible",
        why: "A red LED needs about 2 V and a blue or white one about 3 V. Below that no current flows at all, however healthy the rest of the circuit.",
      },
      {
        id: "damaged-led",
        label: "The LED has been damaged",
        likelihood: "possible",
        why: "A LED driven without a series resistor, or reverse-biased beyond about 5 V, fails open or loses most of its emission.",
      },
    ],
    start: "supply-above-vf",
    steps: [
      {
        id: "supply-above-vf",
        question:
          "Is the supply voltage above the LED's forward voltage — about 2 V for red, yellow or green, and about 3 V for blue or white?",
        rationale:
          "Below the forward voltage there is no conduction at all, so every other check would be measuring a circuit that cannot work. This is the cheapest fault to rule out.",
        safety:
          "Measure with the meter on a DC volts range above the supply, keeping the probes on the terminals only.",
        options: [
          {
            id: "yes",
            label: "Yes, the supply is comfortably above it",
            means:
              "The supply can drive the LED, so the fault is polarity, continuity or current.",
            next: "orientation",
          },
          {
            id: "no",
            label: "No, the supply is at or below the forward voltage",
            means:
              "The LED cannot conduct. Nothing else in the circuit can make it glow.",
            next: "k-supply",
          },
          {
            id: "unsure",
            label: "Not sure what the LED needs",
            means:
              "Identify the colour first: it sets the forward voltage, and therefore whether the supply is adequate.",
            next: "identify-led",
          },
        ],
      },
      {
        id: "identify-led",
        question:
          "What colour is the LED, and what supply voltage are you using?",
        rationale:
          "The colour fixes the forward voltage within a few tenths of a volt, which is enough to decide whether the supply can light it at all.",
        options: [
          {
            id: "adequate",
            label: "Red, yellow or green, on a supply of 3 V or more",
            means:
              "The supply is adequate for a 2 V junction, so continue with the orientation check.",
            next: "orientation",
          },
          {
            id: "blue",
            label: "Blue or white on a supply of 3 V or more",
            means:
              "Marginal but workable: a 3.0 V supply across a 3.0 V junction leaves almost no drop for the resistor, so the current is tiny. Treat it as insufficient unless the supply is 4 V or more.",
            next: "k-supply",
          },
          {
            id: "low",
            label: "Any colour on a supply below 3 V",
            means:
              "There is not enough voltage to forward-bias the junction usefully.",
            next: "k-supply",
          },
        ],
      },
      {
        id: "orientation",
        question:
          "Is the LED the right way round — the anode (longer leg, and the side without the flat spot on the flange) towards the more positive point?",
        rationale:
          "A LED is a diode: reversed, it blocks and the loop carries only leakage. Checking the orientation before measuring anything else avoids diagnosing a circuit that is simply pointing the wrong way.",
        safety:
          "Switch off before rotating the LED. Never reverse a component in a powered circuit.",
        options: [
          {
            id: "correct",
            label: "Yes, anode towards the positive side",
            means:
              "Orientation is not the fault. The next question is whether current is actually flowing.",
            next: "resistor-drop",
          },
          {
            id: "reversed",
            label: "No, it is reversed",
            means:
              "The LED has been reverse-biased, so no current could flow and it could not light.",
            next: "k-polarity",
          },
          {
            id: "unsure",
            label: "Not sure which leg is which",
            means:
              "Identify the anode before going further: the longer leg is the anode, and the flat spot on the flange marks the cathode.",
            next: "identify-legs",
          },
        ],
      },
      {
        id: "identify-legs",
        question:
          "Find the flat spot on the LED's flange — that side is the cathode. Is the cathode towards the more negative point of the circuit?",
        rationale:
          "This turns a visual ambiguity into a definite answer: the flat spot is moulded into the package and is the manufacturer's own marking of the cathode.",
        options: [
          {
            id: "yes",
            label: "Yes, the flat-spot side goes to the negative side",
            means:
              "The LED is correctly oriented. Continue with the current check.",
            next: "resistor-drop",
          },
          {
            id: "no",
            label: "No, the flat-spot side goes to the positive side",
            means:
              "The LED is reverse-biased by the wiring, whatever the legs look like.",
            next: "k-polarity",
          },
        ],
      },
      {
        id: "resistor-drop",
        question:
          "Measure the voltage across the series resistor. Is there a drop across it?",
        rationale:
          "The resistor's drop is the current, by Ohm's law. With a correct supply, correct polarity and a real current, a dark LED can only be a failed LED — so this single reading decides the remaining cases.",
        options: [
          {
            id: "drop",
            label: "Yes, a sensible drop — a few volts or less",
            means:
              "Current is flowing through the branch. If the LED is still dark, the LED itself has failed.",
            next: "k-damaged",
          },
          {
            id: "none",
            label: "No, there is no drop across the resistor",
            means:
              "No current is flowing, so the branch is open somewhere — a leg, a joint or the LED's own connection.",
            next: "k-open",
          },
          {
            id: "huge",
            label: "The drop is almost the whole supply",
            means:
              "The resistor is taking nearly all the voltage, which means it is far too large for the LED to light visibly.",
            next: "k-resistor",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-supply",
        headline:
          "The supply cannot forward-bias the LED, so no current can flow through it.",
        confirmedCauseId: "insufficient-supply",
        ruledOut: ["reversed-polarity", "damaged-led"],
        actions: [
          "Switch off and disconnect the supply.",
          "Raise the supply above the LED's forward voltage plus the drop you want across the resistor — at least 3 V for a red LED and 4.5 V for blue or white.",
          "Choose the series resistor for the current you want: R = (V_supply − V_F) / I.",
          "Power up and check the resistor's drop before trusting the LED's brightness.",
        ],
        formulas: [
          {
            expression: "R = (V_supply − V_F) / I_LED",
            note: "For a 5 V supply, a 2 V red LED and 10 mA: R = (5 − 2) / 0.01 = 300 Ω. The nearest preferred value is 330 Ω.",
          },
          {
            expression: "V_F ≈ 2 V (red, yellow, green), ≈ 3 V (blue, white)",
            note: "These are typical values at a few milliamps. The exact figure varies with colour, chemistry and current, which is why the resistor is chosen for a range rather than a point.",
          },
        ],
      },
      {
        id: "k-polarity",
        headline: "The LED is reverse-biased: it is fitted the wrong way round.",
        confirmedCauseId: "reversed-polarity",
        ruledOut: ["insufficient-supply", "series-resistance"],
        actions: [
          "Switch off and disconnect the supply.",
          "Rotate the LED so the anode — the longer leg — goes to the more positive side of the branch.",
          "Confirm the flat spot on the flange is on the cathode side after refitting.",
          "Power up and check the resistor's drop to confirm the current is in range.",
        ],
        formulas: [
          {
            expression: "I = 0 for V_AK < V_F;  I ≈ (V_supply − V_F)/R for V_AK > V_F",
            note: "The junction conducts in one direction only. Reversed, the only current is leakage, typically nanoamps — far too little to emit light.",
          },
        ],
      },
      {
        id: "k-open",
        headline:
          "No current is flowing: the LED branch is open somewhere.",
        confirmedCauseId: "open-circuit",
        ruledOut: ["insufficient-supply", "reversed-polarity"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check that both LED legs and both resistor legs are seated in the board, not resting on top of it.",
          "Measure continuity along the branch, from the supply rail through the resistor, the LED and back to the return.",
          "Confirm the LED is not itself open by measuring it with the meter's diode test in the forward direction.",
        ],
        formulas: [
          {
            expression: "I = (V_supply − V_F) / R = 0 ⇒ the branch is open",
            note: "With a positive supply and correct polarity, a zero current can only mean infinite branch resistance.",
          },
        ],
      },
      {
        id: "k-resistor",
        headline:
          "The series resistor is far too large, so the LED is starved of current.",
        confirmedCauseId: "series-resistance",
        ruledOut: ["insufficient-supply", "reversed-polarity", "damaged-led"],
        actions: [
          "Switch off and disconnect the supply.",
          "Compute the resistor for the intended current: R = (V_supply − V_F) / I.",
          "Refit the nearest preferred value, rounding up rather than down so the LED is not over-driven.",
          "Confirm the new resistor's drop gives a current within the LED's rating.",
        ],
        formulas: [
          {
            expression: "I_LED = (V_supply − V_F) / R",
            note: "A 10 kΩ resistor on a 5 V supply with a 2 V LED passes 0.3 mA, which most LEDs show as nothing at all in a lit room.",
          },
        ],
      },
      {
        id: "k-damaged",
        headline:
          "Current is flowing through the branch and the LED is still dark, so the LED has failed.",
        confirmedCauseId: "damaged-led",
        ruledOut: ["insufficient-supply", "reversed-polarity", "open-circuit"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check what destroyed it: a missing series resistor, a reverse voltage above about 5 V, or a supply far above the forward voltage.",
          "Replace the LED with a known-good one, with the series resistor already in place.",
          "Measure the new resistor's drop to confirm the current is within the LED's rating before leaving it on.",
        ],
        formulas: [
          {
            expression: "P_LED ≈ V_F × I_LED",
            note: "A LED with no series resistor across 5 V draws enough current to destroy itself in milliseconds. The resistor is not optional.",
          },
        ],
      },
    ],
    prevention: [
      "Always fit a series resistor, sized for the intended current, before applying power.",
      "Check the LED's flat spot against the drawing rather than relying on leg length after trimming.",
      "Keep the supply below the LED's reverse rating — about 5 V for common types — when experimenting.",
      "Measure the resistor's drop, not just the LED's glow: the drop tells you the current.",
    ],
    safety: [
      "Switch off before changing a component's orientation.",
      "Never connect a LED directly across a supply without a series resistor; it can burst.",
      "A LED is not a lamp: it emits in a narrow cone, so a lit LED can look dark from the wrong angle.",
    ],
  },

  {
    id: "diode-not-conducting",
    category: "electronic-devices",
    title: "Diode not conducting",
    symptom:
      "The diode should be forward-biased and passing current, but the loop current is zero or far lower than calculated.",
    keywords: ["diode", "not conducting", "forward bias", "0.7 V", "blocks", "no current"],
    relatedCircuit: "pn-junction-diode",
    relatedExperiment: "pn-junction-diode",
    causes: [
      {
        id: "reverse-biased",
        label: "The diode is reverse-biased",
        likelihood: "likely",
        why: "The band on the body marks the cathode. Fitted the other way round, the junction blocks and the loop current collapses to leakage.",
      },
      {
        id: "below-forward-voltage",
        label: "The applied voltage is below the forward drop",
        likelihood: "likely",
        why: "A silicon junction needs about 0.7 V before it conducts appreciably. A supply or divider that only reaches 0.5 V leaves the diode effectively off.",
      },
      {
        id: "open-diode",
        label: "The diode has failed open",
        likelihood: "possible",
        why: "An over-dissipated or mechanically damaged diode usually fails open, which reads as an infinite resistance in both directions.",
      },
      {
        id: "shorted-diode",
        label: "The diode has failed short",
        likelihood: "possible",
        why: "A shorted diode conducts in both directions, so the loop carries current but the expected 0.7 V drop is missing — which looks like 'no drop' rather than 'no current'.",
      },
      {
        id: "series-resistance",
        label: "The series resistance is too large",
        likelihood: "possible",
        why: "With a large resistor the diode is conducting but the current is microamps, which most meters on the milliamp range show as zero.",
      },
    ],
    start: "bias-direction",
    steps: [
      {
        id: "bias-direction",
        question:
          "Is the anode more positive than the cathode, and by more than the diode's forward drop?",
        rationale:
          "This is the definition of forward bias. It decides whether the diode should conduct at all, before any measurement of the diode itself is worth making.",
        safety:
          "Measure with the circuit powered, probes on the diode's own terminals only.",
        options: [
          {
            id: "forward",
            label: "Yes, the anode is positive by well over 0.7 V",
            means:
              "The diode should be conducting, so the fault is either the diode or the current it is being asked to pass.",
            next: "diode-drop",
          },
          {
            id: "reverse",
            label: "No, the cathode is the more positive terminal",
            means:
              "The diode is reverse-biased by the wiring and cannot conduct.",
            next: "k-reverse",
          },
          {
            id: "unsure",
            label: "Not sure which end is the cathode",
            means:
              "Find the band: the stripe on the body marks the cathode, the end the arrow of the symbol points towards.",
            next: "identify-cathode",
          },
        ],
      },
      {
        id: "identify-cathode",
        question:
          "Locate the band on the diode body — that end is the cathode. Is that end connected to the more negative side of the circuit?",
        rationale:
          "The band is the manufacturer's own marking, so this converts 'not sure' into a definite answer without removing the part.",
        options: [
          {
            id: "correct",
            label: "Yes, the banded end is towards the negative side",
            means:
              "The diode is oriented for forward conduction. Continue with the drop measurement.",
            next: "diode-drop",
          },
          {
            id: "wrong",
            label: "No, the banded end is towards the positive side",
            means:
              "The diode is reverse-biased, so it blocks.",
            next: "k-reverse",
          },
        ],
      },
      {
        id: "diode-drop",
        question:
          "What voltage do you measure across the diode itself?",
        rationale:
          "A conducting silicon junction holds about 0.7 V. The reading tells you which of the three remaining cases you are in: conducting, shorted, or open.",
        options: [
          {
            id: "drop",
            label: "About 0.6 to 0.8 V (silicon), or 0.2 to 0.4 V (germanium, Schottky)",
            means:
              "The diode is conducting normally. The current must therefore be limited by the rest of the circuit.",
            next: "current-check",
          },
          {
            id: "zero",
            label: "Close to zero volts",
            means:
              "No drop across a forward-biased diode means it is not blocking at all: it is shorted.",
            next: "k-shorted",
          },
          {
            id: "full",
            label: "Almost the whole supply voltage",
            means:
              "The diode is dropping everything, which means no current is flowing through it: it is open.",
            next: "k-open",
          },
        ],
      },
      {
        id: "current-check",
        question:
          "Compute I = (V_supply − 0.7 V) / R using the series resistance, and compare it with the measured current. Does it match?",
        rationale:
          "With a correct drop the diode is conducting; the only question left is whether the current is as large as the calculation says, which separates a real fault from a starved circuit.",
        options: [
          {
            id: "matches",
            label: "Yes, it matches, and the current is substantial",
            means:
              "The diode is working exactly as the model says. The expectation is what needs checking.",
            next: "k-expectation",
          },
          {
            id: "tiny",
            label: "It matches, but the current is only microamps",
            means:
              "The diode conducts, but the series resistance is so large that the current is invisible on the range in use.",
            next: "k-resistor",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-reverse",
        headline: "The diode is reverse-biased, so it blocks by design.",
        confirmedCauseId: "reverse-biased",
        ruledOut: ["open-diode", "shorted-diode"],
        actions: [
          "Switch off and disconnect the supply.",
          "Rotate the diode so the banded (cathode) end goes to the more negative side.",
          "Confirm the orientation against the schematic symbol, whose arrow points from anode to cathode.",
          "Power up and measure the drop again: it should settle at about 0.7 V.",
        ],
        formulas: [
          {
            expression: "I ≈ I_S (e^(V_AK / nV_T) − 1)",
            note: "The Shockley equation: current rises exponentially with forward voltage and is essentially −I_S, a few nanoamps, when reverse-biased. That is why a reversed diode looks like an open circuit.",
          },
        ],
      },
      {
        id: "k-open",
        headline:
          "The diode is forward-biased and dropping the whole supply, so it has failed open.",
        confirmedCauseId: "open-diode",
        ruledOut: ["reverse-biased", "shorted-diode"],
        actions: [
          "Switch off and disconnect the supply.",
          "Confirm with the meter's diode test out of circuit: an open diode reads OL in both directions.",
          "Check the current the diode was carrying and its rating; over-dissipation is the usual cause of an open failure.",
          "Replace it with a diode of adequate current and reverse-voltage rating, and add a series resistor if there was none.",
        ],
        formulas: [
          {
            expression: "P_D = V_F × I_F",
            note: "A 1N4148 is rated about 0.5 W at 200 mA. Exceeding it heats the junction until the bond wire fails, which is an open circuit.",
          },
        ],
      },
      {
        id: "k-shorted",
        headline:
          "There is no forward drop across a conducting diode, so it has failed short.",
        confirmedCauseId: "shorted-diode",
        ruledOut: ["reverse-biased", "open-diode"],
        actions: [
          "Switch off and disconnect the supply.",
          "Confirm out of circuit: a shorted diode reads near zero in both directions, where a good one reads about 0.6 V one way and OL the other.",
          "Find what destroyed it — usually excess current or a reverse voltage beyond its rating.",
          "Replace it and re-check the loop's current before powering the circuit again.",
        ],
        formulas: [
          {
            expression: "V_AK ≈ 0 for a shorted diode",
            note: "A shorted diode passes current in both directions and protects nothing, which is why a rectifier with one shorted diode can destroy a capacitor or a transformer.",
          },
        ],
      },
      {
        id: "k-resistor",
        headline:
          "The diode is conducting, but the series resistance limits the current to a negligible value.",
        confirmedCauseId: "series-resistance",
        ruledOut: ["reverse-biased", "open-diode", "shorted-diode"],
        actions: [
          "Switch off and disconnect the supply.",
          "Recompute the series resistance for the intended current: R = (V_supply − V_F) / I.",
          "Replace it with the computed value, then re-measure the current on a range that suits the result.",
          "Record the diode's drop again at the new current: it rises slightly with current, as the Shockley equation predicts.",
        ],
        formulas: [
          {
            expression: "I = (V_supply − V_F) / R",
            note: "A 100 kΩ resistor on a 5 V supply gives (5 − 0.7)/100 000 ≈ 43 µA — a conducting diode and a meter that reads zero milliamps.",
          },
        ],
      },
      {
        id: "k-expectation",
        headline:
          "The diode is behaving correctly; the expected current or drop was calculated wrongly.",
        ruledOut: ["reverse-biased", "open-diode", "shorted-diode", "series-resistance"],
        actions: [
          "Re-derive the current on paper with the forward drop included, not assumed to be zero.",
          "Check the meter's range and function: a diode's 0.7 V is invisible on a 200 V range.",
          "Confirm the diode type: a Schottky or germanium part drops 0.3 V, not 0.7 V.",
          "Record the corrected expectation beside the measurement.",
        ],
        formulas: [
          {
            expression: "I = (V_supply − V_F) / R",
            note: "Omitting V_F overstates the current by V_F/R — negligible with 10 kΩ, significant with 100 Ω.",
          },
        ],
      },
    ],
    prevention: [
      "Identify the cathode band before inserting a diode, and check it against the symbol.",
      "Include the forward drop in the current calculation rather than assuming an ideal diode.",
      "Check the diode's current and reverse-voltage ratings against the circuit before using it.",
      "Use the meter's diode-test function out of circuit when a part is suspected.",
    ],
    safety: [
      "Switch off before rotating or removing a diode.",
      "Discharge any capacitor in the branch before testing the diode out of circuit.",
      "A failed diode can be hot; let it cool before touching it.",
    ],
  },

  {
    id: "zener-not-regulating",
    category: "electronic-devices",
    title: "Zener diode not regulating",
    symptom:
      "The zener regulator's output is not holding at the zener voltage — it sags under load or never reaches V_Z at all.",
    keywords: ["zener", "regulator", "not regulating", "output sags", "starved", "breakdown"],
    relatedCircuit: "zener-regulator",
    relatedExperiment: "zener-diode",
    causes: [
      {
        id: "starved-load",
        label: "The load draws more current than the series resistor can supply",
        likelihood: "likely",
        why: "A shunt regulator only works while the zener keeps conducting. Once the load takes more than I_S, the zener turns off and the output falls to whatever the divider of R_S and R_L gives.",
      },
      {
        id: "supply-below-vz",
        label: "The supply is at or below the zener voltage",
        likelihood: "likely",
        why: "The diode only regulates in reverse breakdown. Below V_Z it is a blocking junction, so the output simply follows the supply through R_S.",
      },
      {
        id: "reversed-zener",
        label: "The zener is fitted the wrong way round",
        likelihood: "possible",
        why: "A zener regulates when reverse-biased. Fitted forward, it behaves as an ordinary 0.7 V diode and the output never reaches V_Z.",
      },
      {
        id: "series-resistor",
        label: "The series resistor is too large",
        likelihood: "possible",
        why: "R_S sets the available current. Too large a value starves the zener at light load, so the output sits below V_Z even with nothing connected.",
      },
      {
        id: "wrong-part",
        label: "The zener's voltage is not the value assumed",
        likelihood: "possible",
        why: "Zener types are marked with a suffix rather than a colour code, so a 6V2 and a 16 V part look identical and behave very differently.",
      },
    ],
    start: "supply-above-vz",
    steps: [
      {
        id: "supply-above-vz",
        question:
          "Is the supply voltage clearly above the zener's rated voltage?",
        rationale:
          "Regulation is impossible unless the supply exceeds V_Z by enough to leave a current through R_S. This rules out the whole class of 'it never regulated' faults in one reading.",
        safety:
          "Measure the supply with the meter on a DC volts range above it, probes on the terminals only.",
        options: [
          {
            id: "above",
            label: "Yes, the supply is well above V_Z",
            means:
              "Breakdown is possible, so the fault is in the current path or the load.",
            next: "unloaded-output",
          },
          {
            id: "below",
            label: "No, it is close to or below V_Z",
            means:
              "The diode never reaches breakdown, so it cannot regulate at all.",
            next: "k-supply",
          },
          {
            id: "unsure",
            label: "Not sure what V_Z is for this part",
            means:
              "Read the part number: the suffix gives the voltage, and the marking is not a colour code.",
            next: "identify-part",
          },
        ],
      },
      {
        id: "identify-part",
        question:
          "Read the part number on the zener. Does the suffix match the voltage you designed for — for example BZX55C6V2 for 6.2 V?",
        rationale:
          "Zeners are marked by type, not by band, so a wrong part looks identical on the board and explains a wrong output with no wiring fault at all.",
        options: [
          {
            id: "matches",
            label: "Yes, the part number matches the intended V_Z",
            means:
              "The part is right, so continue with the supply and load checks.",
            next: "unloaded-output",
          },
          {
            id: "differs",
            label: "No, the part number is a different voltage",
            means:
              "The circuit is regulating, just at a different voltage than intended.",
            next: "k-wrong-part",
          },
        ],
      },
      {
        id: "unloaded-output",
        question:
          "Disconnect the load and measure the output. Is it close to V_Z with nothing connected?",
        rationale:
          "This is the test that separates a starved regulator from a broken one: a healthy zener holds V_Z unloaded and sags only when the load asks for too much.",
        safety:
          "Switch off before disconnecting the load, and switch back on after.",
        options: [
          {
            id: "regulated",
            label: "Yes, it sits at V_Z when unloaded",
            means:
              "The zener is working. The output falls only under load, which is a current-budget problem.",
            next: "current-budget",
          },
          {
            id: "low",
            label: "No, it is well below V_Z even unloaded",
            means:
              "The diode is not reaching breakdown: either it is reversed, or R_S is too large to supply even the zener's own knee current.",
            next: "k-no-breakdown",
          },
        ],
      },
      {
        id: "current-budget",
        question:
          "Compute I_S = (V_S − V_Z)/R_S and I_L = V_Z/R_L. Is I_S greater than I_L?",
        rationale:
          "The zener can only shunt the difference. When the load demands more than R_S can deliver, the difference goes negative and the diode turns off — the numbers say so before any measurement does.",
        options: [
          {
            id: "short",
            label: "No, I_L is larger than I_S",
            means:
              "The load is asking for more than the resistor supplies, so the zener is starved and the output must fall.",
            next: "k-starved",
          },
          {
            id: "adequate",
            label: "Yes, I_S exceeds I_L",
            means:
              "The budget is adequate, so the sag is a second-order effect: dynamic resistance, heating, or a load that is not what the label says.",
            next: "k-dynamic",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-supply",
        headline:
          "The supply never reaches the zener's breakdown voltage, so the diode cannot regulate.",
        confirmedCauseId: "supply-below-vz",
        ruledOut: ["starved-load", "reversed-zener"],
        actions: [
          "Switch off and disconnect the supply.",
          "Raise the supply above V_Z plus the drop you want across R_S — typically 2 to 4 V of headroom.",
          "Recompute R_S for the new headroom: R_S = (V_S − V_Z)/(I_Z + I_L).",
          "Power up and confirm the output reaches V_Z before connecting the load.",
        ],
        formulas: [
          {
            expression: "R_S = (V_S − V_Z) / (I_Z + I_L)",
            note: "For 12 V in, 6.2 V out, 10 mA through the zener and 5 mA into the load: R_S = (12 − 6.2)/0.015 ≈ 387 Ω, so 390 Ω is the preferred value.",
          },
        ],
      },
      {
        id: "k-no-breakdown",
        headline:
          "The zener is not reaching breakdown even with no load, so the diode or its series resistor is the fault.",
        confirmedCauseId: "reversed-zener",
        ruledOut: ["starved-load", "supply-below-vz"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check the orientation: the banded end is the cathode and must go to the more positive side for reverse breakdown.",
          "Measure R_S out of circuit and confirm it is the value you designed with.",
          "If both are right, test the zener out of circuit — a failed zener reads shorted or open in both directions.",
        ],
        formulas: [
          {
            expression: "V_out = V_Z while I_Z > 0",
            note: "A forward-biased zener drops about 0.7 V instead, which is the signature of a reversed part.",
          },
        ],
      },
      {
        id: "k-starved",
        headline:
          "The load draws more current than the series resistor can supply, so the zener is starved and the output falls below V_Z.",
        confirmedCauseId: "starved-load",
        ruledOut: ["supply-below-vz", "reversed-zener", "wrong-part"],
        actions: [
          "Switch off and disconnect the supply.",
          "Reduce R_S so that I_S covers the zener's knee current plus the maximum load current: R_S = (V_S − V_Z)/(I_Z(min) + I_L(max)).",
          "Check the zener's power dissipation at the worst case: P_Z = V_Z × I_Z(max). A small zener is typically 0.4 to 1.3 W.",
          "If the required dissipation is too high, the topology is wrong for the load: use a series regulator or a transistor pass element instead.",
        ],
        formulas: [
          {
            expression: "I_Z = I_S − I_L = (V_S − V_Z)/R_S − V_Z/R_L",
            note: "I_Z must stay positive for regulation. Negative I_Z is not a physical state: it means the zener has turned off and the output is set by the R_S–R_L divider.",
          },
          {
            expression: "P_Z = V_Z × I_Z(max)",
            note: "At 6.2 V and 30 mA the zener dissipates 186 mW, which a 400 mW part can take — but only just, and only at that load.",
          },
        ],
      },
      {
        id: "k-dynamic",
        headline:
          "The current budget is adequate, so the remaining error is the zener's dynamic resistance and heating.",
        confirmedCauseId: "series-resistor",
        ruledOut: ["starved-load", "supply-below-vz", "reversed-zener"],
        actions: [
          "Switch off and disconnect the supply.",
          "Measure the output at no load and at full load; the difference is the regulation, and a small rise with current is normal.",
          "Check the zener is not overheating: a hot part drifts, and its voltage moves with temperature.",
          "If the regulation is not good enough for the application, the shunt topology is the limit — a series regulator or a reference IC is the correct answer.",
        ],
        formulas: [
          {
            expression: "ΔV_out ≈ r_Z × ΔI_Z",
            note: "A BZX55C6V2 has r_Z of a few tens of ohms near the knee, so a 20 mA swing moves the output by a few hundred millivolts. The ideal model in the Circuit Explainer ignores this and says so.",
          },
        ],
      },
      {
        id: "k-wrong-part",
        headline:
          "The circuit is regulating, but at the voltage of a different zener than intended.",
        confirmedCauseId: "wrong-part",
        ruledOut: ["starved-load", "supply-below-vz", "reversed-zener"],
        actions: [
          "Switch off and disconnect the supply.",
          "Read the part number and look up its V_Z; the suffix is the voltage, not a batch code.",
          "Replace with the intended type, and re-check R_S against the new V_Z.",
          "Record the part number in the lab record — the marking is not visible once the board is assembled.",
        ],
        formulas: [
          {
            expression: "I_S = (V_S − V_Z) / R_S",
            note: "A 16 V zener in place of a 6.2 V one on a 12 V supply never breaks down, so the output looks unregulated rather than wrong.",
          },
        ],
      },
    ],
    prevention: [
      "Size R_S for the maximum load current plus the zener's knee current, and check the zener's power at that worst case.",
      "Read the zener's part number rather than assuming it from the packet.",
      "Keep 2 to 4 V of headroom between the supply and V_Z.",
      "Measure the output unloaded first: a regulator that is wrong unloaded will not be fixed by a load.",
    ],
    safety: [
      "Switch off and disconnect the supply before changing a component or the load.",
      "A starved zener is not dangerous, but a zener passing its maximum current gets hot enough to burn: check its dissipation.",
      "Discharge any smoothing capacitor across the output before handling the board.",
    ],
  },

  {
    id: "rectifier-output-incorrect",
    category: "electronic-devices",
    title: "Rectifier output incorrect",
    symptom:
      "The DC output of the rectifier is not the value the design predicts, or its ripple is larger or at a different frequency than expected.",
    keywords: ["rectifier", "ripple", "dc output", "half wave", "bridge", "filter capacitor"],
    relatedCircuit: "bridge-rectifier",
    relatedExperiment: "rectifiers",
    causes: [
      {
        id: "diode-fault",
        label: "One diode is open or reversed",
        likelihood: "likely",
        why: "A bridge with one failed diode still produces an output, but at half the ripple frequency and roughly half the average — which looks like a design error rather than a fault.",
      },
      {
        id: "capacitor-too-small",
        label: "The smoothing capacitor is missing or too small",
        likelihood: "likely",
        why: "The reservoir capacitor holds the output up between peaks. Without it the average is 0.318 or 0.636 of the peak; with a small one it sags visibly.",
      },
      {
        id: "load-too-heavy",
        label: "The load draws more current than the capacitor can hold up",
        likelihood: "possible",
        why: "Ripple is proportional to load current: I/(fC) for a half-wave rectifier and I/(2fC) for a bridge. A heavier load means more ripple at the same capacitance.",
      },
      {
        id: "expectation-error",
        label: "The expected value used the wrong rectifier factor",
        likelihood: "possible",
        why: "Half-wave and bridge outputs differ by a factor of two, and RMS is not peak. Mixing them gives a confident wrong expectation.",
      },
      {
        id: "wiring-bypass",
        label: "The diodes are not in the current path",
        likelihood: "possible",
        why: "A mis-wired bridge or a joint that bypasses a diode lets the transformer voltage straight through, so the output has the full peak and no rectification at all.",
      },
    ],
    start: "peak-check",
    steps: [
      {
        id: "peak-check",
        question:
          "On the CRO, is the peak of the output about √2 × V_rms minus the expected diode drops?",
        rationale:
          "The peak is set by the transformer and the diodes, not by the load or the capacitor, so it isolates the rectifying elements from the smoothing.",
        safety:
          "A transformer secondary can deliver far more current than a bench supply. Make all connections with the mains switched off and the transformer unplugged.",
        options: [
          {
            id: "right",
            label: "Yes, the peak is about √2 V_rms minus the diode drop(s)",
            means:
              "The diodes are conducting correctly, so the fault is in the smoothing or the load.",
            next: "ripple-frequency",
          },
          {
            id: "low",
            label: "No, the peak is much lower than that",
            means:
              "A diode is not conducting on part of the cycle, so the rectification is incomplete.",
            next: "k-diode",
          },
          {
            id: "no-drop",
            label: "No, the peak equals √2 V_rms with no diode drop at all",
            means:
              "The output is not passing through the diodes: the rectifier is being bypassed by the wiring.",
            next: "k-bypass",
          },
        ],
      },
      {
        id: "ripple-frequency",
        question:
          "What is the ripple frequency — the same as the supply, or twice it?",
        rationale:
          "Ripple frequency counts how many times per cycle the output is refreshed: once for half-wave, twice for a bridge. It is the most reliable indicator of which diodes are actually working.",
        options: [
          {
            id: "same",
            label: "The same as the supply frequency",
            means:
              "Only one half-cycle is being rectified. In a bridge, that means one diode is not conducting.",
            next: "k-diode",
          },
          {
            id: "double",
            label: "Twice the supply frequency",
            means:
              "Both half-cycles are being rectified, so the rectifier is correct and the smoothing is what remains.",
            next: "average-check",
          },
          {
            id: "flat",
            label: "There is almost no ripple at all",
            means:
              "A large capacitor is holding the output near the peak, which is correct behaviour — and means the expected value was computed for an unfiltered rectifier.",
            next: "k-capacitor",
          },
        ],
      },
      {
        id: "average-check",
        question:
          "With no capacitor fitted, is the DC average close to 0.318 of the peak (half-wave) or 0.636 (bridge)?",
        rationale:
          "These factors come from averaging a rectified sine, so they are fixed by the topology. Comparing against them separates a wrong expectation from a load that is pulling the output down.",
        options: [
          {
            id: "matches",
            label: "Yes, it matches the factor for this topology",
            means:
              "The rectifier is behaving exactly as the theory says, so the expectation is what needs correcting.",
            next: "k-expectation",
          },
          {
            id: "lower",
            label: "No, it is lower than that factor predicts",
            means:
              "The output is being pulled down between peaks — either by a heavy load or by a capacitor that is too small for it.",
            next: "k-loading",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-diode",
        headline:
          "At least one diode is not conducting, so the rectifier is working on half the cycle.",
        confirmedCauseId: "diode-fault",
        ruledOut: ["capacitor-too-small", "expectation-error"],
        actions: [
          "Switch off the mains and unplug the transformer before touching the rectifier.",
          "Discharge the reservoir capacitor through a resistor and confirm it is at zero volts.",
          "Test each diode with the meter's diode test out of circuit: about 0.6 V one way and OL the other.",
          "Check the orientation of all four diodes in a bridge: two cathodes and two anodes face the output, not the input.",
        ],
        formulas: [
          {
            expression: "V_dc(half) = V_p/π ≈ 0.318 V_p;   V_dc(bridge) = 2V_p/π ≈ 0.636 V_p",
            note: "A bridge with one open diode behaves as a half-wave rectifier, so the average halves and the ripple frequency drops to the supply frequency.",
          },
          {
            expression: "f_ripple = f_supply (half-wave), 2 f_supply (bridge)",
            note: "Counting the ripple peaks on the CRO is quicker and more reliable than measuring the average to decide which topology is actually working.",
          },
        ],
      },
      {
        id: "k-bypass",
        headline:
          "The output is not passing through the diodes at all — the rectifier is being bypassed.",
        confirmedCauseId: "wiring-bypass",
        ruledOut: ["diode-fault", "capacitor-too-small"],
        actions: [
          "Switch off the mains and unplug the transformer, then discharge the capacitor.",
          "Trace the secondary connections against the bridge drawing: each end of the secondary goes to a diode junction, never to the output.",
          "Check for a lead or a solder bridge that joins the secondary directly to the output.",
          "Re-test with the transformer unplugged using the meter's diode test before applying mains again.",
        ],
        formulas: [
          {
            expression: "V_peak(rectified) = V_p − n V_F",
            note: "If the measured peak equals the secondary peak exactly, no diode is in the path — because every conducting diode must subtract its forward drop.",
          },
        ],
      },
      {
        id: "k-capacitor",
        headline:
          "The output is well smoothed, so the expected value was calculated for an unfiltered rectifier.",
        confirmedCauseId: "expectation-error",
        ruledOut: ["diode-fault", "wiring-bypass"],
        actions: [
          "Recompute the expectation for the circuit as built: with a reservoir capacitor, V_dc ≈ V_p − V_ripple/2.",
          "Measure the ripple amplitude on the CRO and check it against I/(fC) for the load in use.",
          "Confirm the capacitor's polarity and rating: a reversed electrolytic will fail, sometimes violently.",
          "Record both the unfiltered and filtered expectations in the report, with the load current for each.",
        ],
        formulas: [
          {
            expression: "V_ripple ≈ I_load / (f C)   (half-wave),   ≈ I_load / (2 f C)   (bridge)",
            note: "For 50 mA at 50 Hz with 470 µF in a bridge: 0.05/(2 × 50 × 470 µF) ≈ 1.06 V peak-to-peak.",
          },
        ],
      },
      {
        id: "k-loading",
        headline:
          "The output sags between peaks more than the topology predicts, so the smoothing is inadequate for the load.",
        confirmedCauseId: "load-too-heavy",
        ruledOut: ["diode-fault", "wiring-bypass"],
        actions: [
          "Switch off the mains and unplug the transformer, then discharge the capacitor.",
          "Increase the reservoir capacitance, keeping the voltage rating comfortably above the peak.",
          "Reduce the load current, or accept a larger ripple — the product of the two is fixed by f and C.",
          "Check the capacitor's ripple-current rating: a large ripple current heats an electrolytic and shortens its life.",
        ],
        formulas: [
          {
            expression: "C = I_load / (f × V_ripple)",
            note: "To hold 1 V of ripple at 50 mA on a 50 Hz half-wave rectifier needs C = 0.05/(50 × 1) = 1000 µF.",
          },
        ],
      },
      {
        id: "k-expectation",
        headline:
          "The rectifier is correct and the expected value was calculated with the wrong factor.",
        confirmedCauseId: "expectation-error",
        ruledOut: ["diode-fault", "wiring-bypass", "load-too-heavy"],
        actions: [
          "Write down which topology is built, then use its own factor: 1/π for half-wave, 2/π for a bridge.",
          "Keep RMS and peak separate: the secondary is rated in RMS, and the peak is √2 times it.",
          "Subtract the diode drops explicitly — one for half-wave, two for a bridge.",
          "Record the corrected expectation beside the measurement.",
        ],
        formulas: [
          {
            expression: "V_p = √2 V_rms;   V_dc(bridge) = 2(V_p − 2V_F)/π",
            note: "For a 12 V RMS secondary and 0.7 V diodes: V_p = 17.0 V, V_dc = 2(17.0 − 1.4)/π ≈ 9.9 V, not the 10.8 V that ignoring the drops would give.",
          },
        ],
      },
    ],
    prevention: [
      "Draw the bridge out on paper and trace each secondary lead to a diode junction before wiring it.",
      "Test every diode before fitting it; a mixed batch is common.",
      "Choose the reservoir capacitor from C = I/(f V_ripple) rather than by what is in the drawer.",
      "Measure the peak and the ripple frequency before the average: they identify the topology without ambiguity.",
    ],
    safety: [
      "A mains transformer primary is lethal. All connections are made with the mains switched off and the plug out.",
      "The reservoir capacitor holds a charge after the supply is removed: discharge it through a resistor before touching the board.",
      "Observe the capacitor's polarity; a reversed electrolytic can vent or explode.",
      "Mains-powered work must be done under instructor supervision.",
    ],
    contentNotes: [
      "The flows assume a low-voltage secondary feeding a bridge, with the mains side isolated. Any measurement on the primary side is out of scope for this module.",
    ],
  },

  {
    id: "bjt-not-switching",
    category: "electronic-devices",
    title: "BJT not switching correctly",
    symptom:
      "The transistor is meant to act as a switch, but the load stays partly on, never turns on, or the collector voltage never reaches the rail.",
    keywords: ["bjt", "transistor", "switch", "saturation", "base current", "vce", "not switching"],
    relatedCircuit: "bjt-common-emitter",
    relatedExperiment: "bjt-common-emitter",
    causes: [
      {
        id: "no-base-drive",
        label: "No base current reaches the base",
        likelihood: "likely",
        why: "A bipolar transistor is current-controlled. With no base current there is no collector current at all, however correct the collector circuit is.",
      },
      {
        id: "base-resistor-too-large",
        label: "The base resistor is too large to saturate the transistor",
        likelihood: "likely",
        why: "I_C is limited to β I_B. A base resistor sized for 1 mA of base current in a circuit needing 100 mA cannot saturate the device, so it stays in the active region and dissipates.",
      },
      {
        id: "pinout",
        label: "The transistor's terminals are identified wrongly",
        likelihood: "possible",
        why: "Collector, base and emitter are not interchangeable. Swapping base and collector gives a device that conducts weakly and never saturates, while looking correctly wired.",
      },
      {
        id: "collector-load",
        label: "The collector load or supply is wrong for the device",
        likelihood: "possible",
        why: "If R_C is too large or V_CC too low, the load itself limits the current below what the transistor could pass, so the collector never reaches the rail.",
      },
      {
        id: "failed-transistor",
        label: "The transistor has failed",
        likelihood: "possible",
        why: "An over-dissipated device fails short (load permanently on) or open (never on), and both are confirmed with the meter out of circuit.",
      },
    ],
    start: "vbe-check",
    steps: [
      {
        id: "vbe-check",
        question:
          "With the input driven high, what is the base-emitter voltage?",
        rationale:
          "V_BE tells you whether the base-emitter junction is conducting at all. It is the first thing to establish, because every later conclusion depends on base current existing.",
        safety:
          "Measure with the circuit powered, probes on the transistor's own terminals. Switch off before changing anything.",
        options: [
          {
            id: "normal",
            label: "About 0.6 to 0.8 V",
            means:
              "The junction is forward-biased and base current is flowing. The fault is downstream, in the collector circuit.",
            next: "vce-check",
          },
          {
            id: "zero",
            label: "About zero volts",
            means:
              "The base-emitter junction is not conducting: no base current is reaching the base.",
            next: "k-no-drive",
          },
          {
            id: "high",
            label: "Well above 0.8 V",
            means:
              "Far too much base current is being forced into the junction — the base resistor is too small or missing.",
            next: "k-overdrive",
          },
        ],
      },
      {
        id: "vce-check",
        question:
          "What is V_CE with the input high?",
        rationale:
          "Saturation is defined by V_CE, not by the load's behaviour. About 0.2 V means the device is fully on; a value near V_CC means it is not conducting at all; anything in between is the active region, where a switch should not be.",
        options: [
          {
            id: "saturated",
            label: "About 0.2 V, close to ground",
            means:
              "The transistor is saturated and doing its job. If the load is still not working, the load or its supply is the fault.",
            next: "k-load",
          },
          {
            id: "rail",
            label: "Close to V_CC — the collector never comes down",
            means:
              "The transistor is not conducting despite base drive, which points at the device or its pinout.",
            next: "k-transistor",
          },
          {
            id: "middle",
            label: "Somewhere in between, a few volts",
            means:
              "The transistor is in the active region, not saturated. The base current is not enough for the collector current being asked for.",
            next: "current-ratio",
          },
        ],
      },
      {
        id: "current-ratio",
        question:
          "Compute β × I_B from the base resistor and compare it with the measured I_C. Does I_C equal β I_B?",
        rationale:
          "If the collector current is exactly β I_B, the device is behaving and simply being asked for too little. If it is far below that, the device or its connections are at fault.",
        options: [
          {
            id: "equals",
            label: "Yes, I_C ≈ β I_B and it is too small to saturate",
            means:
              "The transistor is healthy but under-driven: the base resistor is too large for the load.",
            next: "k-under-driven",
          },
          {
            id: "less",
            label: "No, I_C is far below β I_B",
            means:
              "The device is not delivering the current its base drive should produce.",
            next: "k-transistor",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-no-drive",
        headline:
          "No base current is reaching the transistor, so it cannot turn on.",
        confirmedCauseId: "no-base-drive",
        ruledOut: ["base-resistor-too-large", "failed-transistor"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check the base resistor is present, the right value, and that both legs are in the board.",
          "Confirm the driving source actually reaches the resistor — measure at the resistor's input with the input high.",
          "Check the emitter is connected to the reference the driver expects, usually ground.",
        ],
        formulas: [
          {
            expression: "I_B = (V_drive − V_BE) / R_B",
            note: "For a 5 V drive and 0.7 V V_BE, a 4.7 kΩ base resistor gives I_B ≈ 0.9 mA.",
          },
          {
            expression: "I_C = β I_B",
            note: "With β ≈ 100 that base current supports about 90 mA of collector current. Less base current supports proportionally less.",
          },
        ],
      },
      {
        id: "k-overdrive",
        headline:
          "The base is being over-driven: far more current is entering it than the junction should take.",
        confirmedCauseId: "base-resistor-too-large",
        ruledOut: ["no-base-drive"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check the base resistor's value: a missing resistor or one a decade too small is the usual cause.",
          "Resize it for the intended collector current: I_B ≈ I_C / 10 for hard saturation, so R_B = (V_drive − 0.7)/I_B.",
          "Re-measure V_BE after the change; it should sit near 0.7 V, not above 0.8 V.",
        ],
        formulas: [
          {
            expression: "R_B = (V_drive − V_BE) / I_B,  I_B ≈ I_C(sat) / 10",
            note: "The factor of ten is the design margin: β varies between devices and falls with temperature, so a switch is driven well past the minimum.",
          },
        ],
      },
      {
        id: "k-under-driven",
        headline:
          "The transistor is healthy but under-driven, so it sits in the active region instead of saturating.",
        confirmedCauseId: "base-resistor-too-large",
        ruledOut: ["no-base-drive", "failed-transistor"],
        actions: [
          "Switch off and disconnect the supply.",
          "Compute the collector current the load needs: I_C(sat) ≈ (V_CC − 0.2)/R_C.",
          "Choose R_B for at least I_C/10: R_B = (V_drive − 0.7)/(I_C/10).",
          "Check the transistor's power dissipation once it saturates: P ≈ V_CE(sat) × I_C, which is far lower than in the active region.",
        ],
        formulas: [
          {
            expression: "I_C(sat) = (V_CC − V_CE(sat)) / R_C",
            note: "For 5 V, 0.2 V and 220 Ω: I_C(sat) ≈ 21.8 mA, so the base needs about 2.2 mA and R_B ≈ (5 − 0.7)/0.0022 ≈ 2 kΩ.",
          },
          {
            expression: "P = V_CE × I_C",
            note: "Halfway between rail and ground the device dissipates the most: this is why an under-driven switch runs hot while a saturated one runs cool.",
          },
        ],
      },
      {
        id: "k-transistor",
        headline:
          "The transistor is not delivering the current its base drive should produce, so the device or its pinout is wrong.",
        confirmedCauseId: "pinout",
        ruledOut: ["no-base-drive", "base-resistor-too-large"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check the pinout against the datasheet for the exact package: for a TO-92 2N2222 the order is usually E-B-C, but it is not universal.",
          "Test the junctions out of circuit with the meter's diode test: B-E and B-C should each read about 0.6 V one way and OL the other.",
          "Replace the device if a junction is shorted or open in both directions.",
        ],
        formulas: [
          {
            expression: "V_BE ≈ 0.7 V, V_BC ≈ 0.6 V (forward),  both OL reversed",
            note: "These two readings confirm both junctions are intact. A shorted or open junction shows up immediately, which is why the diode test is worth doing before replacing anything.",
          },
        ],
      },
      {
        id: "k-load",
        headline:
          "The transistor is switching correctly, so the fault is in the load or its supply.",
        confirmedCauseId: "collector-load",
        ruledOut: ["no-base-drive", "base-resistor-too-large", "pinout"],
        actions: [
          "Switch off and disconnect the supply.",
          "Measure the load's resistance and confirm it is what the design assumes.",
          "Check the load's own supply or connection — a relay coil with a broken return looks exactly like a transistor that is not switching.",
          "Confirm the supply can deliver the load current without its voltage collapsing.",
        ],
        formulas: [
          {
            expression: "V_load = V_CC − V_CE(sat) ≈ V_CC − 0.2 V",
            note: "A saturated switch leaves almost the whole supply across the load. If the load sees nothing, the path from the collector to the supply is the part to check.",
          },
        ],
      },
    ],
    prevention: [
      "Size the base resistor from I_B ≈ I_C/10, not from whatever value is nearest.",
      "Check the pinout against the datasheet for the exact package before inserting the device.",
      "Always fit a base resistor: a directly driven base destroys the junction.",
      "Include a flyback diode across any inductive load, or the switch-off spike will destroy the transistor.",
    ],
    safety: [
      "Switch off and disconnect the supply before changing a component or the load.",
      "An inductive load without a flyback diode can generate a spike of hundreds of volts: fit one before powering the circuit.",
      "A transistor dissipating in the active region gets hot; check its rating before leaving the circuit running.",
    ],
  },

  {
    id: "amplifier-output-distorted",
    category: "electronic-devices",
    title: "Amplifier output distorted",
    symptom:
      "The amplifier produces an output, but its waveform is flattened, clipped or visibly different in shape from the input.",
    keywords: ["distortion", "clipping", "amplifier", "waveform", "saturation", "distorted output"],
    relatedCircuit: "bjt-common-emitter",
    relatedExperiment: "opamp-amplifiers",
    causes: [
      {
        id: "clipping",
        label: "The signal is too large for the supply rails",
        likelihood: "likely",
        why: "An amplifier cannot output more than its supply allows. Once the amplified signal would exceed a rail, the output flattens against it — the most common and most visible distortion.",
      },
      {
        id: "bias-point",
        label: "The quiescent operating point is wrong",
        likelihood: "likely",
        why: "A stage biased too close to a rail runs out of swing in one direction long before the other, so it clips asymmetrically even at small amplitudes.",
      },
      {
        id: "slew-rate",
        label: "The amplifier cannot follow the signal fast enough",
        likelihood: "possible",
        why: "Slew rate limits how fast the output can move. Exceeding it turns a sine into a triangle and is invisible at low frequency.",
      },
      {
        id: "load-too-heavy",
        label: "The load is too heavy for the output stage",
        likelihood: "possible",
        why: "A low-resistance load demands more current than the output can supply, which clips the output well before the rails.",
      },
      {
        id: "supply-decoupling",
        label: "The supply is sagging on the signal peaks",
        likelihood: "possible",
        why: "Without adequate decoupling the supply itself moves with the signal, and the output shows a distorted version of what the amplifier produced.",
      },
    ],
    start: "flat-tops",
    steps: [
      {
        id: "flat-tops",
        question:
          "On the CRO, do the tops or bottoms of the output waveform flatten into straight horizontal lines?",
        rationale:
          "Flat tops are the signature of a limit being reached, which is a different fault from a shape change. This one observation decides which half of the flow to follow.",
        safety:
          "Connect the CRO probe with the circuit powered down where possible, and use a ×10 probe for anything above about 30 V.",
        options: [
          {
            id: "yes",
            label: "Yes, there are clear flat tops or bottoms",
            means:
              "Something is limiting the swing: the rails, the bias point, or the load.",
            next: "rail-check",
          },
          {
            id: "no",
            label: "No, the shape is wrong without any flattening",
            means:
              "The amplifier is not reaching a limit, so the distortion is a frequency or linearity effect.",
            next: "amplitude-check",
          },
        ],
      },
      {
        id: "rail-check",
        question:
          "Does the flattened level sit at or very near the supply rail?",
        rationale:
          "Clipping at the rail means the signal asked for more voltage than the supply has. Flattening well below the rail means the stage ran out of current or bias instead — a different fix.",
        options: [
          {
            id: "rail",
            label: "Yes, it flattens right at the rail",
            means:
              "The amplifier has run out of supply voltage. The gain or the input amplitude is too large for the supply.",
            next: "k-clipping",
          },
          {
            id: "below",
            label: "No, it flattens well below the rail",
            means:
              "The output stage is running out of current or bias before it reaches the rail.",
            next: "k-bias",
          },
        ],
      },
      {
        id: "amplitude-check",
        question:
          "Does the distortion reduce when you lower the input amplitude, or does the shape stay wrong at any level?",
        rationale:
          "A fault that scales with amplitude is a limit being approached; a fault that stays at every amplitude is the operating point or the device itself.",
        options: [
          {
            id: "improves",
            label: "It improves as the input gets smaller",
            means:
              "A limit is being approached even without visible flat tops: gain, slew rate or output current.",
            next: "k-slew",
          },
          {
            id: "same",
            label: "The shape stays wrong at every amplitude",
            means:
              "The operating point is wrong, so the device is not in its linear region at all.",
            next: "k-bias",
          },
          {
            id: "load",
            label: "It only distorts once a load is connected",
            means:
              "The output stage is running out of current rather than voltage, so the load is the limit.",
            next: "k-load",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-clipping",
        headline:
          "The amplifier is clipping against its supply rails: the signal is larger than the supply allows.",
        confirmedCauseId: "clipping",
        ruledOut: ["bias-point", "slew-rate"],
        actions: [
          "Reduce the input amplitude, or lower the gain, until the output fits inside the rails with margin.",
          "Recompute the maximum output swing: a single-supply stage biased at V_CC/2 can swing about ±(V_CC/2 − V_CE(sat)).",
          "Check the gain is what you intended: A_v = −R_f/R_in for an inverting stage and 1 + R_f/R₁ for a non-inverting one.",
          "If the application genuinely needs more swing, raise the supply rather than accepting the clipping.",
        ],
        formulas: [
          {
            expression: "V_out(max) ≈ ±(V_supply/2 − V_CE(sat))",
            note: "A 5 V single-supply stage biased at 2.5 V can produce roughly 2.3 V peak before it clips — about 1.6 V RMS, whatever the gain claims.",
          },
          {
            expression: "A_v(inverting) = −R_f/R_in;  A_v(non-inverting) = 1 + R_f/R₁",
            note: "An input of 0.5 V through a gain of 20 asks for 10 V from a 5 V supply, so clipping is arithmetic, not a mystery.",
          },
        ],
      },
      {
        id: "k-bias",
        headline:
          "The quiescent operating point is wrong, so the stage has almost no room to swing.",
        confirmedCauseId: "bias-point",
        ruledOut: ["clipping", "slew-rate"],
        actions: [
          "Switch off and disconnect the supply.",
          "Measure the DC output with no signal applied: it should sit near the middle of the available swing, typically V_CC/2 for a single-supply stage.",
          "Check the bias network's resistor values and the coupling capacitors: a leaky coupling capacitor shifts the bias as well as passing signal.",
          "Re-measure the DC output before reconnecting the signal source.",
        ],
        formulas: [
          {
            expression: "V_out(DC) ≈ V_CC/2 for maximum symmetric swing",
            note: "Biased at 4 V on a 5 V supply, the stage can fall 4 V but rise only 1 V — so it clips asymmetrically on the first loud half-cycle.",
          },
        ],
      },
      {
        id: "k-slew",
        headline:
          "The amplifier cannot move its output fast enough for the signal, so the waveform is slew-limited.",
        confirmedCauseId: "slew-rate",
        ruledOut: ["clipping", "bias-point"],
        actions: [
          "Measure the maximum slope of the output on the CRO and compare it with the amplifier's rated slew rate.",
          "Reduce the frequency or the amplitude until the output is a clean sine again; the shape will restore immediately.",
          "Compute the full-power bandwidth f_max = SR/(2π V_p) and keep the signal below it.",
          "If the application needs more, the device is the limit — choose an op-amp with a higher slew rate.",
        ],
        formulas: [
          {
            expression: "f_max = SR / (2π V_p)",
            note: "For a 0.5 V/µs op-amp asked for 1 V peak: f_max = 0.5×10⁶/(2π × 1) ≈ 79.6 kHz. Above that, a sine becomes a triangle.",
          },
        ],
      },
      {
        id: "k-load",
        headline:
          "The output stage is current-limited by a load heavier than it is rated for.",
        confirmedCauseId: "load-too-heavy",
        ruledOut: ["clipping", "bias-point"],
        actions: [
          "Switch off and disconnect the load.",
          "Check the load resistance against the amplifier's rated output current at the required swing.",
          "Add a buffer stage or raise the supply if the load is genuinely that heavy.",
          "Measure the supply voltage on the signal peaks: a sagging supply confirms the current demand is too high.",
        ],
        formulas: [
          {
            expression: "I_peak = V_peak / R_load",
            note: "2 V peak into 100 Ω needs 20 mA; a small op-amp rated for 20 mA is already at its limit, so the peaks flatten before the rails.",
          },
        ],
      },
    ],
    prevention: [
      "Compute the maximum output swing before choosing the gain, and keep the signal inside it.",
      "Check the quiescent output voltage before connecting a signal source.",
      "Keep the signal frequency below f_max = SR/(2π V_p) for the device in use.",
      "Decouple the supply close to the amplifier, and check the supply does not move on the signal peaks.",
    ],
    safety: [
      "Switch off before changing the gain resistors or the load.",
      "Use a ×10 probe above about 30 V; a ×1 probe loads the circuit and can mislead you.",
      "An amplifier driving a heavy load gets hot: check its dissipation before leaving it running.",
    ],
  },
];
