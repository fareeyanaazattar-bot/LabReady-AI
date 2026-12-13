import type { TroubleshootingProblem } from "./types";

/**
 * Measurement instruments.
 *
 * The faults that make a good circuit look broken: a meter that reads zero, a
 * meter that reads the wrong number, a CRO with no trace, and a reading that
 * will not settle.
 *
 * These flows are deliberately about the instrument rather than the circuit. A
 * student who trusts a meter that is on the wrong range will spend the session
 * fixing a circuit that was never faulty, so the first check in each flow is
 * the instrument's own setup.
 */

export const INSTRUMENT_PROBLEMS: readonly TroubleshootingProblem[] = [
  {
    id: "multimeter-shows-zero",
    category: "instruments",
    title: "Multimeter shows zero",
    symptom:
      "The multimeter reads 0.00 on a circuit that should have a voltage or a current, and does not respond to changes.",
    keywords: ["multimeter", "dmm", "zero", "no reading", "0.00", "meter dead"],
    relatedExperiment: "kirchhoff-laws",
    causes: [
      {
        id: "wrong-function",
        label: "The meter is on the wrong function or an unsuitable range",
        likelihood: "likely",
        why: "A meter set to DC current while measuring a voltage reads zero, and one set to a range far above the value shows 0.00 because the digits are all beyond the decimal point.",
      },
      {
        id: "wrong-terminals",
        label: "The leads are in the wrong terminals",
        likelihood: "likely",
        why: "A lead left in the 10 A socket measures current only; used for a voltage it reads nothing. The sockets are unlabelled on some meters and the mistake is invisible.",
      },
      {
        id: "blown-fuse",
        label: "The meter's current fuse has blown",
        likelihood: "possible",
        why: "One accidental parallel ammeter connection blows the fuse, after which every current reading is zero on every range while the meter looks healthy.",
      },
      {
        id: "open-lead",
        label: "A test lead is open",
        likelihood: "possible",
        why: "Leads fail at the plug, where the copper is repeatedly bent. The meter reads zero because no signal reaches it, and the lead looks fine.",
      },
      {
        id: "no-voltage",
        label: "There is genuinely no voltage at that point",
        likelihood: "possible",
        why: "The meter may be right. A node that is switched off, isolated by an open circuit, or connected to nothing reads zero for a perfectly good reason.",
      },
    ],
    start: "function-check",
    steps: [
      {
        id: "function-check",
        question:
          "Is the meter set to the function and range you intend — DC volts for a voltage, DC current for a current, with a range above the expected value?",
        rationale:
          "The function decides what the meter measures, and the range decides whether the digits can show it. Checking both takes seconds and rules out the most common cause of a zero.",
        safety:
          "Never change the function or range while the probes are on a live circuit; switch off or disconnect first.",
        options: [
          {
            id: "correct",
            label: "Yes, function and range are correct",
            means:
              "The meter is set up to see the quantity, so the fault is in the connection or the circuit.",
            next: "terminals-check",
          },
          {
            id: "wrong",
            label: "No, it was on the wrong function or a range that is too high",
            means:
              "The meter was never measuring the quantity in question.",
            next: "k-function",
          },
          {
            id: "unsure",
            label: "Not sure what range to use",
            means:
              "Start on the highest range of the intended function and work down. A range that is too high reads 0.00 for a small value.",
            next: "k-function",
          },
        ],
      },
      {
        id: "terminals-check",
        question:
          "Are the leads in the terminals that match the measurement — the VΩmA socket for voltage, not the 10 A socket?",
        rationale:
          "The sockets are wired to different internal shunts. A lead in the current socket cannot measure a voltage, and the display simply stays at zero.",
        safety:
          "Switch off and disconnect the probes before moving them between sockets.",
        options: [
          {
            id: "correct",
            label: "Yes, the leads are in the right sockets",
            means:
              "The connection is right, so the meter or the circuit is the fault.",
            next: "known-source",
          },
          {
            id: "wrong",
            label: "No, a lead is in the current socket",
            means:
              "The meter is configured to measure current while being asked for a voltage.",
            next: "k-terminals",
          },
        ],
      },
      {
        id: "known-source",
        question:
          "Does the meter read correctly on a known source — a battery, or another supply you trust?",
        rationale:
          "This separates the instrument from the circuit definitively. A meter that reads a battery correctly is working, and the zero is telling you something true about the circuit.",
        options: [
          {
            id: "works",
            label: "Yes, it reads a known source correctly",
            means:
              "The meter is fine, so there really is no voltage where you are measuring.",
            next: "k-no-voltage",
          },
          {
            id: "dead",
            label: "No, it reads zero there too",
            means:
              "The meter, its leads or its fuse is at fault.",
            next: "k-meter-fault",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-function",
        headline:
          "The meter was set to the wrong function or a range that could not show the value.",
        confirmedCauseId: "wrong-function",
        ruledOut: ["blown-fuse", "no-voltage"],
        actions: [
          "Disconnect the probes from the circuit before changing anything.",
          "Select DC volts for a voltage and DC current for a current; never leave the meter in a current function between measurements.",
          "Start on the highest range of the chosen function, then step down until the reading is mid-scale.",
          "Re-measure and confirm the value is now in the expected range.",
        ],
        formulas: [
          {
            expression: "Displayed resolution = range / counts",
            note: "A 3½-digit meter on the 200 V range shows 0.1 V steps, so a 5 mV reading appears as 0.0 V. That is not a fault in the circuit.",
          },
        ],
      },
      {
        id: "k-terminals",
        headline:
          "The leads were in the wrong sockets for the measurement being made.",
        confirmedCauseId: "wrong-terminals",
        ruledOut: ["blown-fuse", "no-voltage"],
        actions: [
          "Switch off and disconnect the probes before moving them.",
          "Put the black lead in COM and the red in the VΩmA socket for any voltage or resistance measurement.",
          "Use the 10 A socket only for currents above about 200 mA, and only with the meter in series.",
          "Re-measure and confirm the reading appears.",
        ],
        formulas: [
          {
            expression: "V_measured = I_meter × R_shunt",
            note: "In the current sockets the meter measures the drop across an internal shunt, so an applied voltage either reads zero or blows the fuse.",
          },
        ],
      },
      {
        id: "k-meter-fault",
        headline:
          "The meter does not read a known source, so the instrument or its leads are at fault.",
        confirmedCauseId: "blown-fuse",
        ruledOut: ["wrong-function", "no-voltage"],
        actions: [
          "Switch off and disconnect the probes.",
          "Set the meter to resistance and touch the two probes together: a good lead set reads a fraction of an ohm.",
          "Check the meter's fuse — usually a 200 mA or 10 A cartridge — and replace it only with the specified rating.",
          "If the leads are open or the fuse is intact and it still reads nothing, use another meter rather than opening this one.",
        ],
        formulas: [
          {
            expression: "R_lead ≈ 0.1 to 0.5 Ω",
            note: "Touching the probes together is a complete test of the leads and the meter's own input path on the resistance range.",
          },
        ],
      },
      {
        id: "k-no-voltage",
        headline:
          "The meter is correct: there really is no voltage at the point being measured.",
        confirmedCauseId: "no-voltage",
        ruledOut: ["wrong-function", "blown-fuse", "wrong-terminals"],
        actions: [
          "Switch off and disconnect the supply.",
          "Check the supply is on and that the node is not isolated by an open circuit or an open switch.",
          "Measure at the supply terminals first, then work along the circuit towards the point in question.",
          "If the voltage appears at the supply but not at the node, the fault is in the path between them.",
        ],
        formulas: [
          {
            expression: "V = 0 across an ideal wire; V = V_supply across an open circuit",
            note: "A zero reading across a component is normal for a wire, and a full-supply reading across a component is the signature of an open circuit.",
          },
        ],
      },
    ],
    prevention: [
      "Check function, range and sockets before every measurement.",
      "Return the meter to DC volts when you have finished a current measurement.",
      "Test the leads against each other at the start of each session.",
      "Replace a fuse only with the rating printed on the meter.",
    ],
    safety: [
      "Switch off and disconnect the probes before changing function, range or socket.",
      "Never measure resistance or continuity on a live circuit.",
      "Do not open a meter's case; a faulty instrument goes to the instructor.",
      "Mains measurements require properly rated probes and supervision.",
    ],
  },

  {
    id: "incorrect-voltage-reading",
    category: "instruments",
    title: "Incorrect voltage reading",
    symptom:
      "The meter gives a stable reading, but it is not the voltage the circuit should have — often off by a fixed ratio or a small percentage.",
    keywords: ["voltage reading", "wrong value", "meter loading", "true rms", "accuracy", "offset"],
    relatedExperiment: "kirchhoff-laws",
    causes: [
      {
        id: "meter-loading",
        label: "The meter's input resistance is loading the circuit",
        likelihood: "likely",
        why: "Every voltmeter is a resistor. Across a high-resistance node it draws current and pulls the voltage down, and the effect grows with the circuit's own resistance.",
      },
      {
        id: "ac-function",
        label: "The meter is on AC while the circuit is DC",
        likelihood: "likely",
        why: "An AC range measures the varying part of the signal and blocks the DC component, so a steady voltage reads near zero or a small ripple value.",
      },
      {
        id: "rms-confusion",
        label: "The reading is RMS, peak or average and was read as another",
        likelihood: "possible",
        why: "A sine's RMS value is 0.707 of its peak and its average rectified value is 0.637. Mixing them gives errors of exactly 1.414 or 0.707.",
      },
      {
        id: "lead-resistance",
        label: "Lead and contact resistance is in series with the measurement",
        likelihood: "possible",
        why: "Cheap leads add a fraction of an ohm, which is nothing at 5 V and everything when measuring millivolts across a low-resistance shunt.",
      },
      {
        id: "accuracy-spec",
        label: "The reading is within the meter's own specification",
        likelihood: "possible",
        why: "A 3½-digit meter may be ±(0.5 % + 2 counts). On the 2 V range that is tens of millivolts, which can look like a real discrepancy.",
      },
    ],
    start: "function-check",
    steps: [
      {
        id: "function-check",
        question:
          "Is the meter on the DC volts function, with a range that suits the value being measured?",
        rationale:
          "An AC range on a DC circuit reads the ripple rather than the level, and an over-range range loses the digits that matter. Both produce a stable, plausible, wrong number.",
        safety:
          "Select the function with the probes off the circuit, then reapply them.",
        options: [
          {
            id: "dc",
            label: "Yes, DC volts on a suitable range",
            means:
              "The measurement is configured correctly, so the discrepancy is either the circuit or the instrument's loading.",
            next: "second-meter",
          },
          {
            id: "ac",
            label: "No, it is on an AC range",
            means:
              "The meter is measuring the wrong quantity entirely.",
            next: "k-ac",
          },
        ],
      },
      {
        id: "second-meter",
        question:
          "Does the reading change when you use a different meter, or the same meter on a different range?",
        rationale:
          "If the value depends on the instrument, the instrument is part of the circuit. A reading that moves with the meter is a loading error, not a circuit fault.",
        options: [
          {
            id: "changes",
            label: "Yes, it changes noticeably with a different meter",
            means:
              "The meter is loading the node, so the lower-resistance meter reads the lower — and less correct — value.",
            next: "k-loading",
          },
          {
            id: "stable",
            label: "No, both meters agree",
            means:
              "Loading is not the cause, so the difference is a scaling, a specification or a real circuit fault.",
            next: "ratio-check",
          },
        ],
      },
      {
        id: "ratio-check",
        question:
          "Is the discrepancy a fixed ratio — about 0.707, 1.414 or exactly a factor of two — rather than a small percentage?",
        rationale:
          "A fixed ratio is a units or convention error, which is corrected on paper. A small percentage is a specification or tolerance question. The size of the error tells you which.",
        options: [
          {
            id: "ratio",
            label: "Yes, it is off by a familiar factor",
            means:
              "RMS, peak or average is being mixed up, or a divider ratio is inverted.",
            next: "k-rms",
          },
          {
            id: "small",
            label: "No, it is a small percentage",
            means:
              "The reading is inside or near the meter's specification, or the circuit has a genuine tolerance.",
            next: "k-accuracy",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-loading",
        headline:
          "The voltmeter's input resistance is loading the node, so the reading is lower than the true voltage.",
        confirmedCauseId: "meter-loading",
        ruledOut: ["ac-function", "rms-confusion"],
        actions: [
          "Use a meter with at least 10 MΩ input resistance, or a ×10 CRO probe, for any node above a few kilohms.",
          "Where only a low-impedance meter is available, measure on the highest range that still gives a readable deflection.",
          "Calculate the correction: V_true = V_measured × (R_meter + R_source)/R_meter.",
          "Record which instrument was used, so the reading is not compared with one taken on a different meter.",
        ],
        formulas: [
          {
            expression: "V_measured = V_true × R_meter / (R_meter + R_source)",
            note: "A 1 MΩ meter on a node with 1 MΩ of source resistance reads half the true voltage. A 10 MΩ meter reads 91 %.",
          },
        ],
      },
      {
        id: "k-ac",
        headline:
          "The meter is measuring AC, so it is reporting the ripple rather than the DC level.",
        confirmedCauseId: "ac-function",
        ruledOut: ["meter-loading", "rms-confusion"],
        actions: [
          "Disconnect the probes, switch to DC volts, and reconnect.",
          "If both the DC level and the ripple matter, measure each separately: DC on the DC range, ripple on the AC range.",
          "Confirm the reading now matches the expected DC value.",
          "Record both numbers if the experiment asks for ripple.",
        ],
        formulas: [
          {
            expression: "V_DC + V_ripple(AC) are separate quantities",
            note: "A 5 V supply with 50 mV of ripple reads 5.00 V on DC and 0.05 V on AC. Neither reading alone describes the supply.",
          },
        ],
      },
      {
        id: "k-rms",
        headline:
          "The reading is correct for a different convention — RMS, peak or average — than the one being compared against.",
        confirmedCauseId: "rms-confusion",
        ruledOut: ["meter-loading", "ac-function"],
        actions: [
          "Identify what the meter reports: most display RMS for a sine, and 'true RMS' meters are marked as such.",
          "Convert explicitly: V_peak = √2 V_rms, V_avg(rectified) = 0.637 V_peak.",
          "Check whether the expectation was computed from the peak while the meter reads RMS, or the reverse.",
          "Record both the convention and the value in the report.",
        ],
        formulas: [
          {
            expression: "V_rms = V_peak/√2 ≈ 0.707 V_peak;  V_avg = 2V_peak/π ≈ 0.637 V_peak",
            note: "12 V RMS has a peak of 17.0 V. Comparing a meter's 12 V RMS reading with a calculated 17 V peak gives a 'discrepancy' of exactly √2.",
          },
        ],
      },
      {
        id: "k-accuracy",
        headline:
          "The discrepancy is within the instrument's specification or the circuit's tolerance.",
        confirmedCauseId: "accuracy-spec",
        ruledOut: ["meter-loading", "ac-function", "rms-confusion"],
        actions: [
          "Read the meter's accuracy specification for the range in use: it is usually ±(a % of reading + n counts).",
          "Compute the tolerance band and check whether the expected value falls inside it.",
          "Include the resistors' own tolerance: a 5 % resistor legitimately moves a divider's output by several percent.",
          "Report the measured value with its uncertainty rather than as an exact number.",
        ],
        formulas: [
          {
            expression: "Tolerance = ±(a % × reading + n × resolution)",
            note: "±(0.5 % + 2 counts) on a 4.98 V reading on the 20 V range (10 mV resolution) gives ±(0.025 + 0.02) = ±0.045 V.",
          },
        ],
      },
    ],
    prevention: [
      "Use a meter with at least 10 MΩ input resistance for anything above a few kilohms.",
      "Check the DC/AC function before every reading, not just the first.",
      "Write down the convention — RMS, peak or average — beside every AC measurement.",
      "Quote the meter's accuracy band with the reading.",
    ],
    safety: [
      "Change function and range with the probes off the circuit.",
      "Use properly rated probes for anything above about 30 V.",
      "Mains measurements must be made under instructor supervision with a suitably rated meter.",
    ],
  },

  {
    id: "cro-no-waveform",
    category: "instruments",
    title: "CRO waveform not visible",
    symptom:
      "The oscilloscope is connected to a circuit that is running, but the screen shows no trace, or a flat line with no waveform.",
    keywords: ["cro", "oscilloscope", "no waveform", "flat line", "no trace", "trigger", "timebase"],
    relatedExperiment: "rc-transient-response",
    causes: [
      {
        id: "no-trace",
        label: "There is no trace at all — brightness, focus or beam position",
        likelihood: "likely",
        why: "A trace positioned off-screen or at zero intensity looks exactly like a dead instrument. On an analogue CRO the beam can be moved off the screen by a vertical position control.",
      },
      {
        id: "trigger",
        label: "The trigger is not set to the channel in use",
        likelihood: "likely",
        why: "An untriggered scope sweeps freely and shows a blur or nothing stable. If the trigger source is a channel with no signal, the sweep never starts.",
      },
      {
        id: "scale",
        label: "The volts-per-division or time-per-division is unsuitable",
        likelihood: "likely",
        why: "A 50 mV signal on a 5 V/div setting is a flat line; a 1 MHz signal on a 1 s/div timebase is a solid block of light.",
      },
      {
        id: "wrong-channel",
        label: "The probe is on one channel and the scope is displaying another",
        likelihood: "possible",
        why: "A two-channel scope can display either channel or both. The probe may be on CH1 while only CH2 is enabled.",
      },
      {
        id: "no-signal",
        label: "There is no signal at the probe tip",
        likelihood: "possible",
        why: "The circuit may genuinely have no output: a probe on the wrong node, or a fault upstream, gives a flat line for a perfectly good reason.",
      },
    ],
    start: "trace-present",
    steps: [
      {
        id: "trace-present",
        question:
          "With no signal connected, is a trace visible anywhere on the screen?",
        rationale:
          "This separates the instrument's display from the circuit entirely. A scope with no trace cannot measure anything, and no amount of probing will change that.",
        safety:
          "Do not touch the probe tip while it is connected to a live circuit, and keep the ground clip on circuit ground only.",
        options: [
          {
            id: "no-trace",
            label: "No, there is no trace at all",
            means:
              "The display itself is the problem: intensity, focus or the beam position.",
            next: "k-display",
          },
          {
            id: "flat",
            label: "Yes, there is a flat line",
            means:
              "The display works, so the fault is the signal, the scale, the channel or the trigger.",
            next: "channel-check",
          },
        ],
      },
      {
        id: "channel-check",
        question:
          "Is the probe on the channel the scope is displaying, with the input coupling set to DC or AC as intended?",
        rationale:
          "A two-channel instrument can show a channel nothing is connected to. Checking the channel and the coupling rules out the most common setup error before any measurement is questioned.",
        options: [
          {
            id: "correct",
            label: "Yes, the right channel is displayed with sensible coupling",
            means:
              "The setup is right, so either the scale is unsuitable or there is no signal.",
            next: "scale-check",
          },
          {
            id: "wrong",
            label: "No, the probe and the displayed channel do not match",
            means:
              "The scope is showing a channel with nothing on it.",
            next: "k-setup",
          },
        ],
      },
      {
        id: "scale-check",
        question:
          "Does adjusting the volts-per-division and the time-per-division bring a waveform into view?",
        rationale:
          "A signal outside the current scale is invisible, not absent. Sweeping the vertical scale while watching the trace is the fastest way to find it.",
        options: [
          {
            id: "appears",
            label: "Yes, the waveform appears at a different scale",
            means:
              "The circuit was working all along; the instrument was simply set outside its range.",
            next: "k-scale",
          },
          {
            id: "nothing",
            label: "No, it stays flat at every scale",
            means:
              "There is no signal reaching the probe, or the trigger is preventing a stable display.",
            next: "signal-check",
          },
        ],
      },
      {
        id: "signal-check",
        question:
          "Is the trigger source set to the channel in use, with the level control inside the signal's range?",
        rationale:
          "A scope that never triggers does not sweep at the right time, so the waveform either blurs or disappears. The trigger is a measurement setting, not a decoration.",
        options: [
          {
            id: "triggered",
            label: "Yes, the trigger is on the right channel and free-running or auto",
            means:
              "The scope is sweeping, so the absence of a waveform means the signal is not reaching the probe.",
            next: "k-signal",
          },
          {
            id: "untriggered",
            label: "No, the trigger is on another source or the level is outside the signal",
            means:
              "The scope cannot synchronise, so the display is unstable or blank.",
            next: "k-trigger",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-display",
        headline:
          "The oscilloscope has no trace: the display is not producing a beam, not that the circuit is dead.",
        confirmedCauseId: "no-trace",
        ruledOut: ["trigger", "no-signal"],
        actions: [
          "Turn the intensity up slowly and check the trace is not positioned off the screen.",
          "Set the timebase to a mid range and press the beam-finder or auto-set button if the instrument has one.",
          "Confirm the instrument is powered and its power indicator is lit before suspecting the circuit.",
          "If a trace appears, reconnect the probe and continue with the scale and trigger checks.",
        ],
        formulas: [
          {
            expression: "Trace position = f(vertical position, volts/div)",
            note: "On an analogue CRO the vertical position control can move the beam completely off-screen, which looks exactly like a failure.",
          },
        ],
      },
      {
        id: "k-setup",
        headline:
          "The probe and the displayed channel do not match, so the scope is showing an unconnected input.",
        confirmedCauseId: "wrong-channel",
        ruledOut: ["trigger", "no-signal"],
        actions: [
          "Move the probe to the channel being displayed, or enable the channel the probe is on.",
          "Check the input coupling: DC for a level, AC to remove an offset.",
          "Confirm the probe's ground clip is on the circuit's ground, not on another node.",
          "Re-check the scale once the channel matches.",
        ],
        formulas: [
          {
            expression: "V_displayed = (volts/div) × (divisions of deflection)",
            note: "An unconnected channel sits at zero deflection, which reads as a flat line at the centre — the same picture as a zero-volt signal.",
          },
        ],
      },
      {
        id: "k-scale",
        headline:
          "The instrument was set outside the signal's range, so a working circuit looked flat.",
        confirmedCauseId: "scale",
        ruledOut: ["trigger", "no-signal"],
        actions: [
          "Set the volts-per-division so the expected signal occupies about three to six divisions.",
          "Set the time-per-division so two to three cycles fill the screen.",
          "Record the settings used: a waveform's amplitude is only meaningful with its scale.",
          "Re-measure and confirm the amplitude and period against the expected values.",
        ],
        formulas: [
          {
            expression: "V_peak-to-peak = (volts/div) × divisions;  T = (time/div) × divisions",
            note: "A 100 mV signal on a 2 V/div setting deflects by a twentieth of a division — invisible on a screen with eight divisions.",
          },
        ],
      },
      {
        id: "k-trigger",
        headline:
          "The trigger is not synchronised with the signal, so the sweep does not produce a stable display.",
        confirmedCauseId: "trigger",
        ruledOut: ["no-signal", "no-trace"],
        actions: [
          "Set the trigger source to the channel in use and the coupling to DC or AC as appropriate.",
          "Set the trigger mode to auto or free-run while you find the signal, then switch to normal for a stable display.",
          "Adjust the trigger level until the sweep is stable; it must lie inside the signal's amplitude range.",
          "Re-measure the waveform now that it is stationary.",
        ],
        formulas: [
          {
            expression: "Stable display requires the trigger level to cross the signal",
            note: "A trigger level set above the signal's peak never fires, so the sweep does not start and the screen stays blank.",
          },
        ],
      },
      {
        id: "k-signal",
        headline:
          "No signal is reaching the probe, so the flat line is telling the truth.",
        confirmedCauseId: "no-signal",
        ruledOut: ["no-trace", "trigger"],
        actions: [
          "Switch off and confirm the probe is on the intended node, not on a neighbouring row or a supply rail.",
          "Check the probe itself on the scope's own calibration output — a square wave of known amplitude.",
          "Move the probe back along the signal path towards the source until a waveform appears; the fault is between that point and the last.",
          "Re-measure at the original node once the path is repaired.",
        ],
        formulas: [
          {
            expression: "Test the probe on the calibration terminal first",
            note: "The calibration output is a known square wave, so it separates a failed probe from a failed circuit in one connection.",
          },
        ],
      },
    ],
    prevention: [
      "Press auto-set or set intensity, scale and trigger before connecting the probe.",
      "Check the probe on the calibration terminal at the start of each session.",
      "Label the probe's channel and confirm it matches the displayed channel.",
      "Record the volts-per-division and time-per-division with every waveform.",
    ],
    safety: [
      "The scope's ground clip is connected to earth: never clip it to a node that is not at earth potential, or you will short that node to earth.",
      "Use a properly rated ×100 probe for anything above the scope's input rating.",
      "Do not probe inside a mains-powered instrument; use its designated test points.",
      "Mains-powered instruments are serviced only under instructor supervision.",
    ],
  },

  {
    id: "unstable-measurements",
    category: "instruments",
    title: "Unstable measurements",
    symptom:
      "The reading will not settle — it drifts, jumps or flickers, and two consecutive readings disagree.",
    keywords: ["unstable", "drifting", "noisy", "fluctuating", "flickering", "unreliable reading"],
    relatedExperiment: "thevenin-theorem",
    causes: [
      {
        id: "poor-contact",
        label: "A poor contact in the probe or the breadboard",
        likelihood: "likely",
        why: "A probe tip resting on a component leg, or a component in a worn breadboard row, makes and breaks contact as the pressure changes — the reading follows the pressure.",
      },
      {
        id: "ground-reference",
        label: "The measurement has no solid ground reference",
        likelihood: "likely",
        why: "A floating meter or a scope with no earth reference picks up whatever potential is nearby, so the reading wanders with the surroundings.",
      },
      {
        id: "interference",
        label: "Electrical interference is being picked up",
        likelihood: "possible",
        why: "Unshielded leads near a mains cable or a switching supply pick up induced voltage. Long leads make it worse; a hand near the probe changes it.",
      },
      {
        id: "supply-instability",
        label: "The supply itself is unstable",
        likelihood: "possible",
        why: "A supply at its current limit, or one with a failing smoothing capacitor, moves its output continuously — and the meter is faithfully reporting it.",
      },
      {
        id: "thermal-drift",
        label: "A component is drifting with temperature",
        likelihood: "possible",
        why: "Resistors and semiconductors change value as they warm. A reading that settles after a minute and then stays put is thermal drift, not noise.",
      },
    ],
    start: "pressure-test",
    steps: [
      {
        id: "pressure-test",
        question:
          "Does the reading settle when you hold the probes still and press them firmly onto the terminals?",
        rationale:
          "If the number depends on the pressure, the fault is mechanical contact — the cheapest cause to find and the most common. Nothing else needs checking until that is ruled out.",
        safety:
          "Keep one hand behind your back while probing a live circuit, and do not press on a component that may be hot.",
        options: [
          {
            id: "settles",
            label: "Yes, it settles when the probes are held firmly",
            means:
              "The contact is the problem: the probe or the board is making an intermittent connection.",
            next: "k-contact",
          },
          {
            id: "stays",
            label: "No, it keeps moving however firmly I hold them",
            means:
              "The instability is electrical rather than mechanical.",
            next: "ground-check",
          },
        ],
      },
      {
        id: "ground-check",
        question:
          "Is the meter or scope solidly grounded — black lead on the circuit's common, scope ground clip on the same node?",
        rationale:
          "A floating measurement has no reference, so its value is set by stray coupling. One solid ground connection removes that whole class of instability.",
        options: [
          {
            id: "grounded",
            label: "Yes, the ground connection is solid and shared",
            means:
              "The reference is sound, so the instability is interference, the supply or a drifting component.",
            next: "supply-check",
          },
          {
            id: "floating",
            label: "No, the ground is missing, loose or on a different node",
            means:
              "The measurement is floating, which explains a wandering reading with no fault in the circuit.",
            next: "k-ground",
          },
        ],
      },
      {
        id: "supply-check",
        question:
          "Does the reading become stable when you replace the supply, or remove the load?",
        rationale:
          "This tests the source rather than the measurement. If the reading settles with a different supply, the meter was reporting a real instability in the first one.",
        options: [
          {
            id: "stable",
            label: "Yes, it settles with a different supply or no load",
            means:
              "The supply or the load is unstable; the measurement was correct all along.",
            next: "k-supply",
          },
          {
            id: "unstable",
            label: "No, it stays unstable either way",
            means:
              "The instability is being picked up by the measurement itself: interference, or a component drifting.",
            next: "k-interference",
          },
        ],
      },
    ],
    conclusions: [
      {
        id: "k-contact",
        headline:
          "An intermittent contact is making the reading move: the measurement, not the circuit, is at fault.",
        confirmedCauseId: "poor-contact",
        ruledOut: ["ground-reference", "interference"],
        actions: [
          "Switch off before reseating anything.",
          "Reseat the component and probe on the terminal or the component leg rather than on the breadboard surface.",
          "Move the circuit to a different part of the board if a row is worn; breadboard contacts fail with use.",
          "Re-measure and confirm the reading is now repeatable across three attempts.",
        ],
        formulas: [
          {
            expression: "V_measured = V_node − I_contact × R_contact",
            note: "A contact resistance that varies with pressure produces a reading that varies with the hand holding the probe.",
          },
        ],
      },
      {
        id: "k-ground",
        headline:
          "The measurement had no solid ground reference, so the reading was floating.",
        confirmedCauseId: "ground-reference",
        ruledOut: ["poor-contact", "interference"],
        actions: [
          "Connect the meter's black lead, or the scope's ground clip, to the circuit's common node.",
          "Use one ground point for the whole measurement; multiple grounds create loops that carry induced current.",
          "Keep the ground lead short — a long ground clip picks up more interference than the signal it is meant to reference.",
          "Re-measure and confirm the reading is stable.",
        ],
        formulas: [
          {
            expression: "V_measured = V_node − V_reference",
            note: "With no reference the meter measures against its own floating potential, which is set by stray capacitance to the surroundings.",
          },
        ],
      },
      {
        id: "k-supply",
        headline:
          "The supply is genuinely unstable, so the meter has been reporting a real problem.",
        confirmedCauseId: "supply-instability",
        ruledOut: ["poor-contact", "ground-reference"],
        actions: [
          "Switch off and disconnect the load.",
          "Check whether the supply is at its current limit: a limit that is tripping makes the output move continuously.",
          "Measure the supply with the load removed. If it is still unstable, the supply is faulty and should be reported rather than used.",
          "If it is stable unloaded but unstable under load, the load is drawing more than the supply can give.",
        ],
        formulas: [
          {
            expression: "V_out = V_set − I × r_internal while below the limit",
            note: "Above the limit the supply holds the current and lets the voltage fall, so the output tracks whatever the load does.",
          },
        ],
      },
      {
        id: "k-interference",
        headline:
          "The reading is picking up interference or a drifting component, not a fault in the connection.",
        confirmedCauseId: "interference",
        ruledOut: ["poor-contact", "ground-reference", "supply-instability"],
        actions: [
          "Shorten the leads and twist the signal and ground pair together to reduce the loop area.",
          "Move the leads away from mains cables, switching supplies and motors.",
          "If the reading settles after a minute and then holds, suspect thermal drift: measure the component while it is cold and again when warm.",
          "Average several readings, or use the meter's smoothing if it has one, and report the spread rather than a single number.",
        ],
        formulas: [
          {
            expression: "V_induced ∝ A dB/dt",
            note: "The induced voltage is proportional to the loop area between the signal and its return, which is why a twisted pair is quieter than two separate leads.",
          },
        ],
      },
    ],
    prevention: [
      "Probe terminals, not breadboard surfaces, and keep one solid ground for every measurement.",
      "Keep signal and ground leads short and close together.",
      "Take three readings and record the spread before believing any single value.",
      "Check the supply is not at its current limit before blaming the measurement.",
    ],
    safety: [
      "Keep one hand behind your back while probing a live circuit.",
      "Do not press on a component that may be hot; let it cool first.",
      "Switch off before reseating a component or moving a probe to a new node.",
      "Never clip a scope's earthed ground lead to a node that is not at earth potential.",
    ],
  },
];
