import type { VivaQuestion } from "./types";

/**
 * Electrical Measurements — 15 questions.
 *
 * These answers carry numbers that a student will repeat in a viva, so every
 * tolerance, shunt value and bridge result here is recomputed in the suite.
 */

const SUBJECT = "measurements" as const;

export const MEASUREMENTS_QUESTIONS: readonly VivaQuestion[] = [
  {
    id: "accuracy-vs-precision",
    subject: SUBJECT,
    topic: "Measuring Instruments",
    difficulty: "Easy",
    question: "What is the difference between accuracy and precision?",
    answer:
      "Accuracy is how close a reading is to the true value; precision is how close repeated readings are to each other. They are independent: an instrument can be precise but inaccurate, giving the same wrong answer every time because of an uncorrected offset, or accurate but imprecise, scattering around the true value. A calibration check addresses accuracy, while repeatability and resolution address precision. In a lab report the two should be reported separately, because averaging removes random scatter but never removes a systematic offset.",
    formula: "error = measured − true    precision ≈ spread of repeated readings",
    example:
      "Readings of 4.98, 4.99, 4.98 V against a true 5.00 V are precise and nearly accurate; 5.31, 5.30, 5.31 V are precise but inaccurate.",
    keywords: ["accuracy", "precision", "repeatability", "offset", "scatter"],
  },
  {
    id: "voltmeter-sensitivity",
    subject: SUBJECT,
    topic: "Measuring Instruments",
    difficulty: "Medium",
    question: "What is voltmeter sensitivity, and how does it cause a loading error?",
    answer:
      "Sensitivity is quoted in ohms per volt: a 20 kΩ/V movement on a 10 V range presents 200 kΩ to the circuit. That resistance is not infinite, so connecting the meter draws current and changes the very voltage it is measuring — the loading effect. The reading is always low, and the error grows as the circuit's own resistance approaches the meter's. A digital meter with a fixed 10 MΩ input has the same problem in principle but far less in practice, which is why a DMM is preferred for high-impedance nodes.",
    formula: "R_meter = sensitivity × range    V_measured = V_true · R_meter/(R_meter + R_source)",
    example:
      "A 200 kΩ meter reading a 100 kΩ source shows 2/3 of the true voltage — a 33 % error.",
    keywords: ["sensitivity", "loading effect", "ohms per volt", "impedance", "error"],
  },
  {
    id: "galvanometer-to-ammeter",
    subject: SUBJECT,
    topic: "Measuring Instruments",
    difficulty: "Medium",
    question: "How is a galvanometer converted into an ammeter, and how is the shunt calculated?",
    answer:
      "A galvanometer has a small full-scale current and a coil resistance, so it cannot carry a large current directly. A low resistance, called a shunt, is connected in parallel with it: most of the current bypasses the coil, and only the full-scale current flows through the movement. The meter then reads the total current. The shunt value follows from requiring the same voltage across the shunt and the coil at full scale. The lower the shunt, the larger the range — and the lower the input resistance of the resulting ammeter, which is what you want in series with a circuit.",
    formula: "R_sh = I_g R_g / (I − I_g)",
    example:
      "A 1 mA, 100 Ω movement extended to 10 mA needs R_sh = 0.001 × 100 / 0.009 = 11.11 Ω.",
    keywords: ["galvanometer", "ammeter", "shunt", "range extension", "parallel"],
  },
  {
    id: "cro-sections",
    subject: SUBJECT,
    topic: "CRO",
    difficulty: "Easy",
    question: "What are the main sections of a cathode ray oscilloscope?",
    answer:
      "The cathode ray tube contains the electron gun, which emits and focuses the beam, and the deflection system that moves it; the phosphor screen converts electron impact into light. Around it are the vertical amplifier, which scales the input signal, the time base or horizontal sweep generator, the trigger circuit that synchronises the sweep to the signal, the power supply with its high-voltage section, and the input attenuators that set volts per division. Understanding that the vertical path sets amplitude and the horizontal path sets time is what makes the instrument easy to read.",
    formula: "amplitude = vertical divisions × volts/div    period = horizontal divisions × time/div",
    example: "A signal 4 divisions high on 2 V/div is 8 V peak-to-peak.",
    keywords: ["CRO", "cathode ray", "time base", "vertical amplifier", "trigger"],
  },
  {
    id: "cro-measurement",
    subject: SUBJECT,
    topic: "CRO",
    difficulty: "Medium",
    question: "How do you measure the amplitude and frequency of a waveform on a CRO?",
    answer:
      "Amplitude comes from the vertical axis: count the divisions occupied by the waveform and multiply by the volts-per-division setting, remembering that a peak-to-peak count gives a peak-to-peak value. Frequency comes from the horizontal axis: measure the period in divisions, multiply by the time-per-division setting, then take the reciprocal. Measuring several cycles and dividing reduces the error from reading a single period. The probe attenuation must be included — a ×10 probe makes every volts-per-division reading ten times larger.",
    formula: "V = divisions × volts/div    T = divisions × time/div    f = 1/T",
    example:
      "Two cycles in 8 divisions at 1 ms/div gives T = 4 ms and f = 250 Hz.",
    keywords: ["amplitude", "frequency", "period", "volts per division", "probe"],
  },
  {
    id: "cro-trigger-lissajous",
    subject: SUBJECT,
    topic: "CRO",
    difficulty: "Medium",
    question: "What does the trigger circuit do, and what is the Lissajous method?",
    answer:
      "The trigger circuit starts the sweep at a chosen point on the input waveform, so successive sweeps overlay and the display appears stationary; without a stable trigger the trace drifts across the screen. In the Lissajous method the internal time base is switched off and a known reference frequency is applied to the horizontal input while the unknown signal drives the vertical input. The resulting figure's ratio of horizontal to vertical tangencies gives the frequency ratio. It is a useful cross-check when the time-base calibration is in doubt, but it requires the two signals to be related and stable.",
    formula: "f_y / f_x = (number of horizontal tangencies) / (number of vertical tangencies)",
    example:
      "A 1:2 figure with two horizontal and one vertical tangency means the vertical signal is twice the horizontal.",
    keywords: ["trigger", "synchronisation", "lissajous", "frequency ratio", "XY mode"],
  },
  {
    id: "analog-vs-digital-meter",
    subject: SUBJECT,
    topic: "Multimeter",
    difficulty: "Easy",
    question: "What is the difference between an analog and a digital multimeter?",
    answer:
      "An analog meter uses a moving coil driven by the current under test; the reading is read off a scale, so it has a parallax error and a finite resolution set by the scale markings. A digital meter converts the input with an ADC and displays digits, giving better resolution, no parallax and a much higher input impedance. The analog movement is still useful for spotting a trend or a peak quickly, because the needle's motion is continuous, while the digital display is better for reading a precise value. Both need the same care over range selection and probe placement.",
    formula: "resolution = 1 count in the last displayed digit",
    example: "A 3½-digit meter on the 20 V range resolves 0.01 V; a 4½-digit meter resolves 0.001 V.",
    keywords: ["analog", "digital", "multimeter", "resolution", "parallax"],
  },
  {
    id: "dmm-input-impedance",
    subject: SUBJECT,
    topic: "Multimeter",
    difficulty: "Medium",
    question: "Why does a digital multimeter have such a high input impedance on voltage ranges?",
    answer:
      "A voltmeter is connected in parallel with the part of the circuit being measured, so any current it draws must come from that circuit and alters the voltage it is trying to read. A high input impedance — typically 10 MΩ — makes that current negligible for most circuits and keeps the loading error small. The trade-off is that a very high impedance node can pick up noise or float to a misleading voltage, and on some meters a high-impedance mode is provided specifically for sensitive measurements. On current ranges the meter deliberately has a low resistance instead, which is the opposite requirement.",
    formula: "I_meter = V / R_in    with R_in = 10 MΩ and V = 5 V, I = 0.5 µA",
    example:
      "Across a 1 MΩ source, a 10 MΩ meter reads about 91 % of the true voltage — a 9 % loading error.",
    keywords: ["input impedance", "10 megohm", "loading", "voltmeter", "DMM"],
  },
  {
    id: "dmm-diode-continuity",
    subject: SUBJECT,
    topic: "Multimeter",
    difficulty: "Easy",
    question: "What do the diode-test and continuity modes of a multimeter do?",
    answer:
      "Diode test applies a small current and displays the forward voltage drop, so a healthy silicon junction reads roughly 0.5 to 0.7 V one way and shows an open circuit the other way; a shorted diode reads near 0 V both ways. Continuity mode is a resistance measurement with a threshold and a beeper, used to check that a connection exists or that a track is unbroken. Neither test is conclusive on its own, because they are performed at a low current and cannot reveal a fault that only appears at operating voltage or temperature.",
    formula: "V_f ≈ 0.6 V forward, open reverse (silicon, at the meter's test current)",
    example:
      "A shorted rectifier diode reads 0.000 V in both directions in diode mode.",
    keywords: ["diode test", "continuity", "beeper", "junction", "fault finding"],
  },
  {
    id: "systematic-vs-random",
    subject: SUBJECT,
    topic: "Errors and Accuracy",
    difficulty: "Easy",
    question: "Distinguish systematic errors from random errors.",
    answer:
      "Systematic errors are consistent and repeatable: the reading is always offset or scaled the same way, so repeating the measurement does not reduce them. They come from calibration, instrument zero, loading effects, or a method that is wrong in principle, and they are found by comparing against a reference or by changing the method. Random errors vary unpredictably between readings, come from noise, friction or fluctuating conditions, and are reduced by averaging. A mean of many readings reduces random error but leaves systematic error untouched, which is why averaging alone is not a complete experimental defence.",
    formula: "mean reduces random error ∝ 1/√n    systematic error is unaffected by averaging",
    example:
      "A meter reading 0.2 V high every time has a systematic offset; scatter of ±0.05 V around it is random.",
    keywords: ["systematic", "random", "calibration", "averaging", "offset"],
  },
  {
    id: "percentage-error",
    subject: SUBJECT,
    topic: "Errors and Accuracy",
    difficulty: "Easy",
    question: "Define relative error and percentage error, and compute one.",
    answer:
      "Absolute error is the difference between the measured and the true value, and it carries the unit. Relative error divides that difference by the true value, giving a dimensionless fraction; multiplying by a hundred gives percentage error. Expressing error relatively lets you compare measurements of different sizes — a 0.1 V error is negligible on a 100 V reading and serious on a 1 V one. The sign matters: a negative percentage error means the instrument reads low.",
    formula: "relative error = (measured − true)/true    percentage error = relative error × 100",
    example:
      "A reading of 4.9 V against a true 5.0 V gives absolute error −0.1 V and percentage error −2 %.",
    keywords: ["relative error", "percentage error", "absolute", "true value", "sign"],
  },
  {
    id: "limiting-error",
    subject: SUBJECT,
    topic: "Errors and Accuracy",
    difficulty: "Hard",
    question: "How do tolerances combine when a result is computed from measured quantities?",
    answer:
      "For sums and differences the absolute errors add, whatever their signs, because the worst case is that each is wrong in the direction that hurts the result. For products and quotients the relative, or percentage, errors add. That rule is why a computed quantity is never more accurate than its least accurate input, and why a difference of two nearly equal large readings can have an enormous relative error even though both were measured well. Quoting a result to more significant figures than the inputs justify is therefore misleading.",
    formula: "sum: Δ(x+y) = Δx + Δy    product: Δ(xy)/(xy) = Δx/x + Δy/y",
    example:
      "R = V/I with V within ±2 % and I within ±3 % gives R within ±5 %; 100 ± 5 Ω plus 200 ± 10 Ω gives 300 ± 15 Ω.",
    keywords: ["limiting error", "tolerance", "propagation", "worst case", "significant figures"],
  },
  {
    id: "wheatstone-bridge",
    subject: SUBJECT,
    topic: "Measurement Techniques",
    difficulty: "Medium",
    question: "State the balance condition of a Wheatstone bridge and explain why it is accurate.",
    answer:
      "The bridge has four arms in a diamond with a galvanometer across the middle. Balance is reached when the galvanometer shows no deflection, which means the two junctions are at the same potential; that happens when the ratio of the two arms on one side equals the ratio on the other. The great advantage is that the result depends on a null indication rather than on the calibration of the meter, so it needs only a sensitive detector and accurate ratio resistors. Balance is independent of the supply voltage, which is why a bridge measurement is more accurate than a simple voltmeter-ammeter reading.",
    formula: "R₁/R₂ = R₃/R_x    →    R_x = R₂ R₃ / R₁",
    example:
      "R₁ = 100 Ω, R₂ = 200 Ω and R₃ = 150 Ω balance at R_x = 200 × 150 / 100 = 300 Ω.",
    keywords: ["wheatstone", "bridge", "null", "balance", "ratio arms"],
  },
  {
    id: "four-terminal-measurement",
    subject: SUBJECT,
    topic: "Measurement Techniques",
    difficulty: "Hard",
    question: "Why is a four-terminal measurement used for very low resistances?",
    answer:
      "In a two-terminal measurement the meter's leads and contacts are in series with the unknown, and their resistance adds directly to the reading. For a 10 mΩ shunt that lead resistance can be larger than the resistor itself, making the measurement meaningless. A four-terminal, or Kelvin, connection passes a known current through one pair of leads and senses the voltage with a separate pair connected as close as possible to the resistor body. Because the voltmeter draws almost no current, the drop in the current leads does not appear in the sensed voltage, and only the true element resistance is measured.",
    formula: "R = V_sense / I_force    lead resistance excluded from the sense path",
    example:
      "A 1 mΩ shunt with 0.05 Ω of lead resistance reads 51 mΩ in a two-wire test but 1 mΩ with four terminals.",
    keywords: ["four terminal", "kelvin", "low resistance", "lead resistance", "shunt"],
  },
  {
    id: "voltmeter-ammeter-method",
    subject: SUBJECT,
    topic: "Measurement Techniques",
    difficulty: "Medium",
    question:
      "In the voltmeter-ammeter method of measuring resistance, which meter goes where, and does the arrangement matter?",
    answer:
      "The ammeter is in series with the resistor so the same current flows through both, and the voltmeter is in parallel with the resistor. It matters whether the voltmeter is connected across the resistor alone or across the resistor plus the ammeter: in the first case the ammeter reads the resistor current plus the voltmeter current, and in the second the voltmeter reads the resistor drop plus the ammeter drop. The first arrangement suits low resistances, where the ammeter drop would dominate; the second suits high resistances, where the voltmeter current would dominate. Choosing the wrong one produces a systematic error that no amount of averaging removes.",
    formula: "R_measured = V/I, corrected for the meter resistance in the chosen arrangement",
    example:
      "For a 1 kΩ resistor and a 10 MΩ voltmeter, the voltmeter draws 0.1 % of the current — negligible.",
    keywords: ["voltmeter ammeter method", "arrangement", "series", "parallel", "correction"],
  },
];
