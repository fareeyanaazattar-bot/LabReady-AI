import type { TroubleshootingProblem } from "./types";

/**
 * RC and RL circuits.
 *
 * Four faults: a charging curve that never reaches the right value, a capacitor
 * that does not charge at all, a time constant that disagrees with RC or L/R,
 * and an inductor transient that stops following the exponential.
 *
 * The arithmetic in the formulas is the same arithmetic the calculator uses —
 * τ = RC, v_C = V(1 − e^(−t/τ)), τ = L/R — and the flows are explicit about the
 * two effects that most often make a correct circuit look wrong: the meter
 * loading the capacitor, and an electrolytic whose capacitance is 20 % off.
 */

export const RC_RL_PROBLEMS: readonly TroubleshootingProblem[] = [
  {
    id: "rc-incorrect-charging",
    category: "rc-rl",
    title: "Incorrect charging behaviour",
    symptom:
      "The capacitor charges, but the curve does not reach the expected final voltage, or its shape is not the exponential the theory predicts.",
    keywords: ["rc", "charging", "curve", "final voltage", "exponential", "capacitor voltage"],
    relatedCircuit: "rc-charging",
    relatedExperiment: "rc-transient-response",
    causes: [
      {
        id: "meter-loading",
        label: "The meter or CRO probe is discharging the capacitor",
        likelihood: "likely",
        why: "A voltmeter or probe across the capacitor is a resistance in parallel with it. A 1 MΩ probe beside a 10 kΩ resistor changes the curve visibly, and a 10 MΩ probe beside a 1 MΩ resistor changes it completely.",
      },
      {
        id: "capacitor-leakage",
        label: "The capacitor leaks",
        likelihood: "likely",
        why: "Electrolytics leak: their leakage resistance sits across the dielectric and pulls the final voltage below the supply. A capacitor that has been stored for years leaks more.",
      },
      {
        id: "extra-resistance",
        label: "There is resistance in the charging path the calculation ignored",
        likelihood: "possible",
        why: "The supply's internal resistance, the ammeter's burden and a breadboard contact all add to R, lowering the final current and changing the shape near the top of the curve.",
      },
      {
        id: "supply-sag",
        label: "The supply sags as the capacitor draws current",
        likelihood: "possible",
        why: "The charging current is largest at t = 0, which is exactly when a current-limited supply will drop its voltage — so the capacitor charges towards a lower target than expected.",
      },
      {
        id: "expectation-error",
        label: "The expected curve was computed with the wrong τ or final value",
        likelihood: "possible",
        why: "τ = RC is easy to miscompute with µF and kΩ, and the final value is the supply voltage only if nothing else is in the loop.",
      },
    ],
    start: "final-value",
    steps: [
      {
        id: "final-value",
        question:
          "Left for at least five time constants, does the capacitor reach the supply voltage?",
        rationale:
          "The final value and the rate are separate questions. Whether the curve arrives at the right place tells you whether to investigate the topology or the timing.",
        safety:
          "The capacitor will hold its charge after the supply is removed. Discharge it through a resistor before touching the board, and never short it with a tool.",
        options: [
          {
            id: "reaches",
            label: "Yes, it settles at the supply voltage",
            means:
              "The final value is right, so the fault is in the shape or the timing rather than the topology.",
            next: "shape-check",
          },
          {
            id: "short",
            label: "No, it stops well below the supply voltage",
            means:
              "Either something is draining the capacitor or the supply is not delivering what it reads open-circuit.",
            next: "leak-check",
          },
        ],
      },
      {
        id: "shape-check",
        question:
          "Does the measured curve follow v_C = V(1 − e^(−t/τ)) when you plot it against time?",
        rationale:
          "An exponential is a specific shape, not just 'it goes up'. Comparing the measured curve with the formula separates a genuine fault from a wrong expectation.",
        options: [
          {
            id: "follows",
            label: "Yes, it is a smooth exponential that matches the formula",
            means:
              "The circuit is behaving correctly. The expected numbers are what need checking.",
            next: "k-expectation",
          },
          {
            id: "steeper",
            label: "No, it rises faster or flattens sooner than the formula",
            means:
              "Something is in parallel with the capacitor, shortening the effective time constant.",
            next: "k-loading",
          },
          {
            id: "steps",
            label: "No, it moves in steps or jumps",
            means:
              "The measurement is being sampled too slowly, or the supply is switching rather than being continuous.",
            next: "k-loading",
          },
        ],
      },
      {
        id: "leak-check",
        question:
          "Charge the capacitor, remove the supply, and measure it again after 60 seconds. Does it still hold most of its voltage?",
        rationale:
          "This separates a leaky capacitor from a circuit that is draining it: with the supply removed, the only discharge paths left are the capacitor's own leakage and whatever is still connected across it.",
        safety:
          "Switch off and disconnect the supply before removing it, and discharge the capacitor through a resistor when the test is finished.",
        options: [
          {
            id: "holds",
            label: "Yes, it holds most of its charge",
            means:
              "The capacitor is sound, so the shortfall comes from the supply or from a resistance still in the loop.",
            next: "supply-check",
          },
          {
            id: "drains",
            label: "No, it discharges noticeably on its own",
            means:
              "The capacitor is leaking, or a path across it is still connected.",
            next: "k-leakage",
          },
        ],
      },
      {
        id: "supply-check",
        question:
          "Measure the supply voltage while the capacitor is charging, not open-circuit. Does it hold its rated value?",
        rationale:
          "The charging current is largest at the first instant, which is exactly when a limited supply sags. Measuring under load is the only way to see it.",
        options: [
          {
            id: "holds",
            label: "Yes, it holds its rated voltage under load",
            means:
              "The supply is not the limit, so the series resistance in the loop is higher than the calculation assumed.",
            next: "k-extra-r",
          },
          {
            id: "sags",
            label: "No, it drops while the capacitor is charging",
            means:
              "The supply cannot deliver the initial current, so the capacitor charges towards a lower voltage.",
            next: "k-supply-sag",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-loading",
        headline:
          "The measuring instrument is part of the circuit and is changing the curve it is measuring.",
        confirmedCauseId: "meter-loading",
        ruledOut: ["capacitor-leakage"],
        actions: [
          "Switch off and discharge the capacitor through a resistor.",
          "Measure with a ×10 probe or a meter with at least 10 MΩ input resistance, so the instrument draws negligible current.",
          "Increase C so that the instrument's resistance is much larger than the circuit's R — the ratio R_meter/R is what matters.",
          "Record which instrument was used; a loaded curve is a property of the measurement.",
        ],
        formulas: [
          {
            expression: "τ_measured ≈ C × (R ∥ R_meter)",
            note: "With R = 100 kΩ and a 1 MΩ meter, R ∥ R_meter = 91 kΩ, so the measured τ is 9 % short. With R = 1 MΩ it is half.",
          },
        ],
      },
      {
        id: "k-leakage",
        headline:
          "The capacitor is losing charge on its own, so the final voltage is below the supply.",
        confirmedCauseId: "capacitor-leakage",
        ruledOut: ["meter-loading", "supply-sag"],
        actions: [
          "Switch off and discharge the capacitor through a resistor.",
          "Check the capacitor's leakage by charging it and watching it with the meter disconnected between readings.",
          "Replace electrolytic capacitors that are old or have been stored unpowered for a long time; they need reforming.",
          "Use a plastic-film capacitor where a long hold time matters.",
        ],
        formulas: [
          {
            expression: "V_final = V_supply × R_leak/(R + R_leak)",
            note: "A leakage resistance of 1 MΩ in a loop with 100 kΩ limits the final voltage to about 91 % of the supply — a shortfall that looks like a fault in the supply.",
          },
        ],
      },
      {
        id: "k-supply-sag",
        headline:
          "The supply cannot deliver the initial charging current, so the capacitor charges towards a lower voltage.",
        confirmedCauseId: "supply-sag",
        ruledOut: ["meter-loading", "capacitor-leakage"],
        actions: [
          "Switch off and disconnect the supply, then discharge the capacitor.",
          "Raise the supply's current limit above the initial current V/R, or add a series resistor to limit the inrush.",
          "Measure the supply under load again and confirm it holds its voltage.",
          "If the supply cannot supply the surge, charge through a larger resistor and accept a longer time constant.",
        ],
        formulas: [
          {
            expression: "i(0) = V / R",
            note: "A 5 V supply charging a 100 µF capacitor through 10 Ω asks for 500 mA at the instant of switch-on. A supply limited to 100 mA will sag until the current falls.",
          },
        ],
      },
      {
        id: "k-extra-r",
        headline:
          "The loop has more resistance than the calculation assumed, so the capacitor charges more slowly and to a slightly lower value.",
        confirmedCauseId: "extra-resistance",
        ruledOut: ["meter-loading", "capacitor-leakage", "supply-sag"],
        actions: [
          "Switch off and discharge the capacitor through a resistor.",
          "Measure the series resistor out of circuit and add the supply's internal resistance, the ammeter's burden and any contact resistance.",
          "Recompute τ from the total resistance and compare it with the measurement again.",
          "If a precise time constant matters, use a plastic-film capacitor with a 1 % resistor and keep the loop short.",
        ],
        formulas: [
          {
            expression: "τ = (R + R_extra) C",
            note: "A 10 Ω ammeter in series with 100 Ω raises τ by 10 %. That is visible on a CRO and invisible on the schematic.",
          },
        ],
      },
      {
        id: "k-expectation",
        headline:
          "The charging curve is correct; the expected τ or final value was computed wrongly.",
        confirmedCauseId: "expectation-error",
        ruledOut: ["meter-loading", "capacitor-leakage", "extra-resistance", "supply-sag"],
        actions: [
          "Recompute τ = RC with every value in base units: 100 µF is 100 × 10⁻⁶ F, not 100 × 10⁻³.",
          "Check the final value is the supply voltage and not a divider's output.",
          "Remember that the capacitor reaches 63.2 % at 1τ, 86.5 % at 2τ, 95.0 % at 3τ and 99.3 % at 5τ.",
          "Record the corrected expectation beside the measured curve.",
        ],
        formulas: [
          {
            expression: "τ = RC,  v_C(τ) = 0.632 V,  v_C(5τ) = 0.993 V",
            note: "For R = 10 kΩ and C = 100 µF, τ = 1 s. A curve that reaches 63 % in 1 s is exactly right.",
          },
        ],
      },
    ],
    prevention: [
      "Use a high-impedance probe or meter across a capacitor, and note its resistance.",
      "Compute τ in base units, and check the result is a sensible time for the components in use.",
      "Discharge the capacitor before every change, through a resistor rather than a short.",
      "Use a plastic-film capacitor for timing work and an electrolytic only where its tolerance is acceptable.",
    ],
    safety: [
      "Switch off and disconnect the supply before changing a component, a probe position or a range.",
      "A charged capacitor holds energy after the supply is removed: discharge it through a resistor before touching the board.",
      "Never short a charged capacitor with a screwdriver or a wire; the surge can damage the capacitor and the tool.",
      "Electrolytic capacitors can vent if reverse-charged or over-volted; check polarity before powering up.",
    ],
  },

  {
    id: "capacitor-not-charging",
    category: "rc-rl",
    title: "Capacitor not charging",
    symptom:
      "The capacitor stays at zero volts however long the supply is connected, and no charging current is visible.",
    keywords: ["capacitor", "not charging", "zero volts", "no charge", "dead capacitor"],
    relatedCircuit: "rc-charging",
    relatedExperiment: "rc-transient-response",
    causes: [
      {
        id: "open-path",
        label: "The charging path is open",
        likelihood: "likely",
        why: "A resistor leg out of the board, a lead on insulation, or the capacitor not seated leaves the capacitor disconnected, so nothing can flow into it.",
      },
      {
        id: "shorted-capacitor",
        label: "The capacitor is shorted",
        likelihood: "likely",
        why: "A shorted capacitor holds zero volts by definition, and the loop current is then set only by the series resistor — which often looks normal.",
      },
      {
        id: "reversed-electrolytic",
        label: "An electrolytic capacitor is fitted the wrong way round",
        likelihood: "possible",
        why: "A reverse-biased electrolytic conducts heavily and can vent. It will not charge, and it is a safety problem as well as a fault.",
      },
      {
        id: "huge-resistance",
        label: "The series resistance is far too large",
        likelihood: "possible",
        why: "With a megohm in series the time constant is minutes, so over a lab session the capacitor appears not to charge at all.",
      },
      {
        id: "supply-not-reaching",
        label: "The supply is not reaching the branch",
        likelihood: "possible",
        why: "A switch that is not closing, or a rail that is not connected, leaves the branch unpowered while the supply itself reads correctly.",
      },
    ],
    start: "resistor-drop",
    steps: [
      {
        id: "resistor-drop",
        question:
          "At the instant the supply is connected, is there a voltage across the series resistor?",
        rationale:
          "At t = 0 the uncharged capacitor is a short, so the whole supply should appear across the resistor. That one reading proves whether current is flowing into the capacitor at all.",
        safety:
          "The capacitor will hold charge after the supply is removed. Discharge it through a resistor before touching the board.",
        options: [
          {
            id: "drop",
            label: "Yes, the supply voltage appears across it at switch-on",
            means:
              "Current is flowing into the branch, so the fault is at the capacitor itself.",
            next: "capacitor-check",
          },
          {
            id: "none",
            label: "No, there is no drop across it",
            means:
              "No current is flowing, so the path is open somewhere before the capacitor.",
            next: "k-open-path",
          },
        ],
      },
      {
        id: "capacitor-check",
        question:
          "With the supply off and the capacitor removed, does it measure as a short circuit?",
        rationale:
          "A good capacitor reads open after an initial charging deflection. A permanent near-zero reading is a shorted dielectric, which cannot hold any voltage.",
        safety:
          "Discharge the capacitor through a resistor before removing it, and never measure a capacitor that is still in a powered circuit.",
        options: [
          {
            id: "shorted",
            label: "Yes, it reads close to zero ohms",
            means:
              "The capacitor has failed short and can never charge.",
            next: "k-shorted",
          },
          {
            id: "open",
            label: "No, it reads open after an initial deflection",
            means:
              "The capacitor is sound, so the fault is in how it is connected or in the size of the series resistance.",
            next: "polarity-check",
          },
        ],
      },
      {
        id: "polarity-check",
        question:
          "Is it an electrolytic capacitor, and is its polarity correct — the stripe or the short lead to the more negative point?",
        rationale:
          "A reversed electrolytic conducts instead of charging, and it is also a hazard. Checking polarity is both a fault check and a safety check.",
        safety:
          "Switch off and discharge the capacitor before checking or changing its orientation.",
        options: [
          {
            id: "correct",
            label: "Yes, the polarity is correct (or it is a non-polarised part)",
            means:
              "The capacitor is sound and correctly connected, so the charging rate must be the problem.",
            next: "k-huge-r",
          },
          {
            id: "reversed",
            label: "No, it is fitted the wrong way round",
            means:
              "A reverse-biased electrolytic will not charge and may fail dangerously.",
            next: "k-reversed",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-open-path",
        headline:
          "No current reaches the capacitor: the charging path is open.",
        confirmedCauseId: "open-path",
        ruledOut: ["shorted-capacitor", "huge-resistance"],
        actions: [
          "Switch off and discharge the capacitor through a resistor.",
          "Check that the resistor and capacitor legs are both seated in the board, not resting on top of it.",
          "Measure continuity from the supply rail through the resistor to the capacitor, and from the capacitor back to the return.",
          "Confirm the switch in the branch actually closes by measuring across it in both positions.",
        ],
        formulas: [
          {
            expression: "i(0) = V / R,  v_R(0) = V",
            note: "An uncharged capacitor has no voltage, so the whole supply must appear across the series resistor at switch-on. A zero drop there means zero current.",
          },
        ],
      },
      {
        id: "k-shorted",
        headline:
          "The capacitor is shorted, so it can never hold a charge.",
        confirmedCauseId: "shorted-capacitor",
        ruledOut: ["open-path", "huge-resistance"],
        actions: [
          "Switch off and disconnect the supply.",
          "Replace the capacitor with a known-good one of the same value and a voltage rating above the supply.",
          "Check what destroyed it: over-voltage, reverse polarity, or a supply connected with the wrong orientation.",
          "Re-test the charging curve at low voltage before applying the full supply.",
        ],
        formulas: [
          {
            expression: "v_C = Q/C, and a short holds Q = 0 for any C",
            note: "A shorted capacitor is a resistor of nearly zero ohms: the loop current is then V/R at every instant, with no exponential at all.",
          },
        ],
      },
      {
        id: "k-reversed",
        headline:
          "The electrolytic capacitor is reverse-biased, which prevents charging and is a hazard.",
        confirmedCauseId: "reversed-electrolytic",
        ruledOut: ["open-path", "shorted-capacitor"],
        actions: [
          "Switch off immediately and disconnect the supply. Do not re-energise the board.",
          "Discharge the capacitor through a resistor and inspect it for bulging or leakage; discard it if there is any.",
          "Refit a new capacitor with the stripe — the negative terminal — towards the more negative point.",
          "Bring the supply up slowly and confirm the capacitor voltage rises smoothly.",
        ],
        formulas: [
          {
            expression: "Reverse bias above about 1 V damages an electrolytic",
            note: "A reverse-biased electrolytic behaves as a conductor, so it draws current without charging — and it can vent, which is why it must not simply be reversed and switched on again.",
          },
        ],
      },
      {
        id: "k-huge-r",
        headline:
          "The capacitor is charging, but so slowly that it looks stationary.",
        confirmedCauseId: "huge-resistance",
        ruledOut: ["open-path", "shorted-capacitor", "reversed-electrolytic"],
        actions: [
          "Switch off and discharge the capacitor.",
          "Compute τ = RC and compare it with the time you have been watching: if τ is minutes, nothing visible will happen in seconds.",
          "Reduce R or increase C so that τ is a few seconds, which is what a bench experiment can observe.",
          "Watch the capacitor voltage over at least 5τ before concluding anything.",
        ],
        formulas: [
          {
            expression: "τ = RC, 5τ ≈ full charge",
            note: "1 MΩ with 100 µF gives τ = 100 s, so full charge takes over eight minutes — far longer than most students wait before concluding it is not charging.",
          },
        ],
      },
    ],
    prevention: [
      "Check the charging path's continuity before applying power.",
      "Confirm electrolytic polarity against the stripe before switching on.",
      "Choose R and C so that τ is a few seconds, then wait at least 5τ.",
      "Test a new capacitor at low voltage before using it at full supply.",
    ],
    safety: [
      "Switch off and disconnect the supply before changing a component or a connection.",
      "A charged capacitor holds energy after the supply is removed: discharge it through a resistor before touching the board.",
      "A reversed or over-volted electrolytic can vent or burst; disconnect immediately and replace it.",
      "Never fit a capacitor whose voltage rating is below the supply.",
    ],
  },

  {
    id: "unexpected-time-constant",
    category: "rc-rl",
    title: "Unexpected time constant",
    symptom:
      "The measured time constant does not match τ = RC (or L/R) calculated from the marked component values.",
    keywords: ["time constant", "tau", "rc", "wrong tau", "capacitance tolerance", "fast", "slow"],
    relatedCircuit: "rc-charging",
    relatedExperiment: "rc-transient-response",
    causes: [
      {
        id: "component-tolerance",
        label: "The capacitor is not the value its marking suggests",
        likelihood: "likely",
        why: "Electrolytic capacitors are commonly −20 %/+80 %: a 100 µF part can legitimately be 60 µF, which moves τ by 40 % with no fault at all.",
      },
      {
        id: "parallel-path",
        label: "Something is in parallel with the capacitor",
        likelihood: "likely",
        why: "A meter, a CRO probe, a load or a bleeder resistor across the capacitor shortens the effective time constant, because it adds a discharge path that τ = RC does not include.",
      },
      {
        id: "extra-resistance",
        label: "There is resistance in the loop the calculation ignored",
        likelihood: "possible",
        why: "Supply internal resistance, meter burden and contact resistance all add to R. In a low-resistance loop they can dominate.",
      },
      {
        id: "unit-error",
        label: "The calculation used the wrong unit",
        likelihood: "possible",
        why: "A 100 µF capacitor is 100 × 10⁻⁶ F. Entering it as 100 × 10⁻³ gives a τ a thousand times too large — a factor that looks like a catastrophic fault.",
      },
      {
        id: "measurement-timing",
        label: "The 63.2 % point was read at the wrong instant",
        likelihood: "possible",
        why: "τ is the time to reach 63.2 % of the final value from the start of the transient. Reading from when the supply was switched rather than when the capacitor started rising adds a constant offset.",
      },
    ],
    start: "which-way",
    steps: [
      {
        id: "which-way",
        question:
          "Is the measured time constant shorter or longer than the calculated one?",
        rationale:
          "The direction of the error identifies the cause: a shorter τ means an extra parallel path or a smaller capacitance, a longer one means extra series resistance or a larger capacitance.",
        safety:
          "Discharge the capacitor through a resistor before changing anything in the circuit.",
        options: [
          {
            id: "shorter",
            label: "Shorter — it charges faster than calculated",
            means:
              "Either the capacitance is smaller than marked, or something is discharging it in parallel.",
            next: "parallel-check",
          },
          {
            id: "longer",
            label: "Longer — it charges more slowly than calculated",
            means:
              "Either the capacitance or the series resistance is larger than the calculation assumed.",
            next: "value-check",
          },
        ],
      },
      {
        id: "parallel-check",
        question:
          "Is anything connected across the capacitor — a meter, a probe, a load, or a bleeder resistor?",
        rationale:
          "Any resistance across C is part of the charging circuit. τ = RC assumes the capacitor is the only path, and a probe changes that assumption without changing a single component.",
        options: [
          {
            id: "connected",
            label: "Yes, a meter or probe is across it while measuring",
            means:
              "The instrument is shortening the time constant it is measuring.",
            next: "k-loading",
          },
          {
            id: "nothing",
            label: "No, nothing is across it but the circuit itself",
            means:
              "The capacitance must be smaller than assumed, or the resistor is not the marked value.",
            next: "k-values",
          },
        ],
      },
      {
        id: "value-check",
        question:
          "Measure the series resistor and the capacitance. Are they the marked values?",
        rationale:
          "This closes the loop on the two components that set τ. If both are correct, the remaining cause is resistance in the rest of the loop.",
        safety:
          "Switch off, disconnect the supply and discharge the capacitor before measuring.",
        options: [
          {
            id: "differs",
            label: "No, at least one is well outside its tolerance",
            means:
              "A component value explains the error directly.",
            next: "k-values",
          },
          {
            id: "matches",
            label: "Yes, both are within tolerance",
            means:
              "The components are right, so the extra time is coming from the rest of the loop.",
            next: "k-extra-r",
          },
          {
            id: "offset",
            label: "Both are right, but the curve looks shifted rather than slower",
            means:
              "The rate is correct and the timing was read from the wrong instant, which offsets every point on the curve by the same amount.",
            next: "k-timing",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-loading",
        headline:
          "The measuring instrument is shortening the time constant it is measuring.",
        confirmedCauseId: "parallel-path",
        ruledOut: ["component-tolerance", "unit-error"],
        actions: [
          "Discharge the capacitor through a resistor before changing the setup.",
          "Use a ×10 probe or a meter with at least 10 MΩ input resistance.",
          "Keep R well below the instrument's resistance: the effective resistance is R ∥ R_meter.",
          "Record the instrument's resistance beside the measurement so the correction can be applied.",
        ],
        formulas: [
          {
            expression: "τ_measured = C (R ∥ R_meter)",
            note: "R = 100 kΩ with a 1 MΩ probe gives 91 kΩ, so τ is 9 % short. R = 1 MΩ gives 500 kΩ and τ is half.",
          },
        ],
      },
      {
        id: "k-values",
        headline:
          "A component is not the value the calculation used, so τ is different from the prediction.",
        confirmedCauseId: "component-tolerance",
        ruledOut: ["parallel-path", "measurement-timing"],
        actions: [
          "Discharge the capacitor, then measure the resistor out of circuit.",
          "Measure the capacitance with a meter if available; otherwise assume the tolerance band, which for an electrolytic can be −20 %/+80 %.",
          "Recompute τ from the measured values and compare it with the measurement again.",
          "For timing work, use a plastic-film capacitor and a 1 % resistor rather than an electrolytic.",
        ],
        formulas: [
          {
            expression: "τ = RC with R in ohms and C in farads",
            note: "100 µF is 100 × 10⁻⁶ F. Entering 100 × 10⁻³ gives a τ a thousand times too large — the single most common unit error in this experiment.",
          },
        ],
      },
      {
        id: "k-extra-r",
        headline:
          "The loop contains more resistance than the calculation assumed, lengthening the time constant.",
        confirmedCauseId: "extra-resistance",
        ruledOut: ["parallel-path", "component-tolerance", "unit-error"],
        actions: [
          "Discharge the capacitor, then measure the total loop resistance rather than the single resistor.",
          "Include the supply's internal resistance and the ammeter's burden in the calculation.",
          "Recompute τ from the total resistance and compare it with the measurement.",
          "If the extra resistance cannot be removed, use it in the calculation rather than fighting it.",
        ],
        formulas: [
          {
            expression: "τ = (R + R_extra) C",
            note: "A 10 Ω ammeter in a 100 Ω loop lengthens τ by 10 %. In a 10 Ω loop it doubles it.",
          },
        ],
      },
      {
        id: "k-timing",
        headline:
          "The time constant is right and the measurement was timed from the wrong instant.",
        confirmedCauseId: "measurement-timing",
        ruledOut: ["parallel-path", "component-tolerance", "extra-resistance"],
        actions: [
          "Start the timer when the capacitor voltage begins to rise, not when the supply switch is thrown.",
          "Measure the time to reach 63.2 % of the final value, not 63.2 % of the supply.",
          "Repeat the measurement three times and take the mean; a single reading on a moving curve is unreliable.",
          "Plot the whole curve and fit the exponential rather than reading one point.",
        ],
        formulas: [
          {
            expression: "v_C(t) = V(1 − e^(−t/τ)) ⇒ t_63.2% = τ",
            note: "The 63.2 % figure is relative to the final value. If the capacitor only reaches 4.5 V of a 5 V supply, τ is the time to reach 2.84 V, not 3.16 V.",
          },
        ],
      },
    ],
    prevention: [
      "Measure R and C before computing τ, and use the measured values.",
      "Keep the measuring instrument's resistance at least ten times the circuit's R.",
      "Time from the start of the transient, and average several readings.",
      "Prefer plastic-film capacitors for timing work: their tolerance is far tighter than an electrolytic's.",
    ],
    safety: [
      "Discharge the capacitor through a resistor before changing a component or a probe position.",
      "Never short a charged capacitor with a tool.",
      "Check the capacitor's voltage rating against the supply before powering up.",
    ],
  },

  {
    id: "incorrect-transient-response",
    category: "rc-rl",
    title: "Incorrect transient response",
    symptom:
      "An inductor circuit's current does not rise as expected, or the transient stops following the exponential — it plateaus early or jumps.",
    keywords: ["rl", "inductor", "transient", "saturation", "current rise", "back emf", "flyback"],
    relatedCircuit: "rl-circuit",
    causes: [
      {
        id: "core-saturation",
        label: "The inductor's core is saturating",
        likelihood: "likely",
        why: "Once the core saturates, inductance collapses to the winding's own value, so the current stops rising exponentially and jumps almost vertically — the signature of this fault.",
      },
      {
        id: "supply-limited",
        label: "The supply is current-limiting the transient",
        likelihood: "likely",
        why: "An inductor draws a rising current, and a supply with a low current limit will cap it below V/R, so the curve plateaus early and flat.",
      },
      {
        id: "winding-resistance",
        label: "The inductor's winding resistance is not negligible",
        likelihood: "possible",
        why: "Real coils have tens or hundreds of ohms of copper resistance, so the final current is V/(R + R_L) and τ is L/(R + R_L), not the values the schematic implies.",
      },
      {
        id: "missing-flyback",
        label: "No path exists for the collapsing field",
        likelihood: "possible",
        why: "Without a freewheeling diode or a snubber, switching off an inductor produces a large voltage spike that can damage the switch and distort the observed waveform.",
      },
      {
        id: "wrong-inductance",
        label: "The inductance is not the marked value",
        likelihood: "possible",
        why: "Inductance depends on the core, the gap and the winding, and a part removed from a different circuit may be far from its marking — especially once the core has been disturbed.",
      },
    ],
    start: "steady-state",
    steps: [
      {
        id: "steady-state",
        question:
          "Left for at least five time constants, does the inductor current reach V/R, the value the series resistance predicts?",
        rationale:
          "The final current is set only by resistance, so it is the cleanest test of the DC path. If it never gets there, the cause is a limit or a resistance; if it gets there but too fast, the inductance is the issue.",
        safety:
          "An inductor stores energy in its magnetic field. Never interrupt its current without a freewheeling path, and switch off before changing connections.",
        options: [
          {
            id: "reaches",
            label: "Yes, it settles at V/R",
            means:
              "The DC path is correct, so the fault is in the rate rather than the final value.",
            next: "rate-check",
          },
          {
            id: "lower",
            label: "No, it plateaus below V/R",
            means:
              "Either the supply is limiting the current or the loop has more resistance than the calculation assumed.",
            next: "plateau-check",
          },
        ],
      },
      {
        id: "rate-check",
        question:
          "Is the rise time constant equal to L/R?",
        rationale:
          "With the final current correct, τ is the only remaining question. A τ that is too short means the inductance is lower than marked — often because the core has saturated.",
        options: [
          {
            id: "matches",
            label: "Yes, τ = L/R within measurement error",
            means:
              "The circuit is behaving correctly; the expectation is what needs checking.",
            next: "k-expectation",
          },
          {
            id: "shorter",
            label: "No, it rises much faster than L/R predicts",
            means:
              "The effective inductance is far below the marked value.",
            next: "k-saturation",
          },
          {
            id: "longer",
            label: "No, it rises more slowly than L/R predicts",
            means:
              "The loop has extra resistance, or the inductance is higher than marked.",
            next: "k-winding",
          },
        ],
      },
      {
        id: "plateau-check",
        question:
          "Does the current rise smoothly and then stop at a flat ceiling, or does it rise and then jump suddenly?",
        rationale:
          "A smooth ceiling is a supply limit; a sudden jump is the core saturating and the inductance collapsing. The two look similar on a slow timebase and completely different on a fast one.",
        options: [
          {
            id: "smooth",
            label: "It rises smoothly and then flattens",
            means:
              "The supply or the loop resistance is capping the current.",
            next: "k-limit",
          },
          {
            id: "jump",
            label: "It rises and then jumps upward sharply",
            means:
              "The core has saturated and the inductance has collapsed.",
            next: "k-saturation",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-saturation",
        headline:
          "The inductor's core is saturating, so its inductance collapses and the current stops following the exponential.",
        confirmedCauseId: "core-saturation",
        ruledOut: ["supply-limited", "wrong-inductance"],
        actions: [
          "Switch off, and confirm a freewheeling path exists before the current is interrupted.",
          "Reduce the current through the coil: saturation is a current limit, not a voltage one.",
          "Use an inductor with a higher saturation current rating, or add an air gap to the core.",
          "Re-plot the current: a correct curve is a smooth exponential to V/R with no discontinuity.",
        ],
        formulas: [
          {
            expression: "B = μ H, and L = N Φ / I",
            note: "Once B stops rising linearly with H the core is saturated. L falls towards the air-core value, so di/dt jumps and the curve breaks.",
          },
        ],
      },
      {
        id: "k-limit",
        headline:
          "The supply's current limit is capping the transient below V/R.",
        confirmedCauseId: "supply-limited",
        ruledOut: ["core-saturation"],
        actions: [
          "Switch off and confirm a freewheeling path is in place.",
          "Raise the supply's current limit above V/R, or reduce the series resistance so less current is needed.",
          "Measure the supply voltage during the transient: a limit that is tripping will show as a collapse.",
          "Re-measure the final current against V/R.",
        ],
        formulas: [
          {
            expression: "I_final = V / R",
            note: "A 12 V supply into 10 Ω wants 1.2 A. A supply limited to 500 mA will plateau at 500 mA and look like a much higher resistance.",
          },
        ],
      },
      {
        id: "k-winding",
        headline:
          "The loop resistance, including the coil's own winding, is higher than the calculation assumed.",
        confirmedCauseId: "winding-resistance",
        ruledOut: ["core-saturation", "supply-limited"],
        actions: [
          "Switch off, then measure the coil's DC resistance with an ohmmeter.",
          "Add that resistance to the series resistor and recompute both I_final and τ = L/(R + R_L).",
          "Confirm the measured curve now matches the corrected prediction.",
          "If a specific τ is required, choose the series resistor with the winding resistance already accounted for.",
        ],
        formulas: [
          {
            expression: "I_final = V / (R + R_L),  τ = L / (R + R_L)",
            note: "A 100 mH coil with 50 Ω of winding, in series with 10 Ω, has τ = 100 mH / 60 Ω ≈ 1.67 ms and I_final = V/60 — not the V/10 the schematic suggests.",
          },
        ],
      },
      {
        id: "k-expectation",
        headline:
          "The transient is correct; the expected τ or final current was computed wrongly.",
        confirmedCauseId: "wrong-inductance",
        ruledOut: ["core-saturation", "supply-limited", "winding-resistance"],
        actions: [
          "Recompute τ = L/R with L in henries and R including the winding resistance.",
          "Check the final current is V/R and not the supply's rating or a current limit.",
          "Remember the current reaches 63.2 % of its final value at 1τ and 99.3 % at 5τ.",
          "Record the corrected expectation beside the measurement.",
        ],
        formulas: [
          {
            expression: "τ = L/R,  i(τ) = 0.632 I_final",
            note: "100 mH with 100 Ω gives τ = 1 ms. A curve that reaches 63 % in 1 ms is exactly right, however 'fast' it looks.",
          },
        ],
      },
    ],
    prevention: [
      "Always fit a freewheeling diode across an inductive load before switching it.",
      "Include the coil's winding resistance in the calculation of both I_final and τ.",
      "Keep the current below the inductor's saturation rating.",
      "Set the supply's current limit above the expected final current.",
    ],
    safety: [
      "An inductor generates a large voltage spike when its current is interrupted: fit a freewheeling diode or snubber before switching it off.",
      "Never break an inductive circuit by hand while it is energised.",
      "Switch off and discharge the supply before changing a connection; an inductor's field collapses into whatever path is available.",
    ],
  },
];
