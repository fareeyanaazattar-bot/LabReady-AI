import type { VivaQuestion } from "./types";

/**
 * Electronic Devices and Circuits — 23 questions.
 *
 * Several answers deliberately state the operating point or bias condition the
 * claim depends on. A viva answer that says "the gain is −10" without naming the
 * ideal op-amp assumption is the kind of half-answer this module is trying to
 * avoid, so the assumption is part of the content.
 */

const SUBJECT = "electronic-devices" as const;

export const ELECTRONIC_DEVICES_QUESTIONS: readonly VivaQuestion[] = [
  {
    id: "pn-junction-formation",
    subject: SUBJECT,
    topic: "PN Junction Diode",
    difficulty: "Easy",
    question: "What forms at a PN junction, and what is the barrier potential?",
    answer:
      "When p-type and n-type silicon are joined, holes diffuse from the p side and electrons from the n side and recombine near the boundary. What is left behind is a thin region with no mobile carriers — the depletion region — containing fixed, ionised acceptor and donor atoms. Those uncovered charges create an electric field that opposes further diffusion, and equilibrium is reached when diffusion and drift currents balance. The resulting potential step is the barrier potential: about 0.7 V for silicon and 0.3 V for germanium.",
    formula: "V_barrier ≈ 0.7 V (Si),  0.3 V (Ge)",
    example:
      "This is why a silicon diode needs roughly 0.7 V across it before appreciable forward current flows.",
    keywords: ["pn junction", "depletion", "barrier", "diffusion", "0.7"],
  },
  {
    id: "diode-bias",
    subject: SUBJECT,
    topic: "PN Junction Diode",
    difficulty: "Easy",
    question: "Explain forward bias and reverse bias of a diode.",
    answer:
      "In forward bias the p side is made positive with respect to the n side. The applied field opposes the built-in field, the depletion region narrows, and once the applied voltage exceeds the barrier potential, majority carriers cross and the current rises exponentially. In reverse bias the p side is negative: the depletion region widens, majority carriers are blocked, and only a very small reverse saturation current flows, carried by minority carriers. Beyond the reverse breakdown voltage the current rises steeply and an ordinary diode may be destroyed.",
    formula: "I = I_s (e^(V/(nV_T)) − 1)    with V_T ≈ 26 mV at 300 K",
    example:
      "At room temperature a silicon diode conducts milliamps at about 0.7 V and shows microamps or less in reverse bias.",
    keywords: ["forward bias", "reverse bias", "depletion", "shockley", "breakdown"],
  },
  {
    id: "diode-static-dynamic-resistance",
    subject: SUBJECT,
    topic: "PN Junction Diode",
    difficulty: "Medium",
    question:
      "What is the difference between the static and dynamic resistance of a diode?",
    answer:
      "Static resistance is simply the ratio of the total voltage to the total current at an operating point, V/I. Dynamic, or incremental, resistance is the slope resistance around that point, ΔV/ΔI, and it is the value that matters when the diode is used with a small signal superimposed on a DC bias. Because the characteristic is exponential, dynamic resistance falls as the bias current rises: r_d ≈ nV_T/I_D. The static resistance is always larger than the dynamic resistance in forward bias, and neither is a constant, which is exactly why the diode is called a non-linear device.",
    formula: "R_static = V/I    r_d = ΔV/ΔI ≈ n V_T / I_D",
    example:
      "At 10 mA static resistance is 0.65/0.01 = 65 Ω, while ΔV/ΔI between 10 mA and 20 mA is 5 Ω.",
    keywords: ["static resistance", "dynamic resistance", "slope", "incremental", "non-linear"],
  },
  {
    id: "diode-reverse-saturation",
    subject: SUBJECT,
    topic: "PN Junction Diode",
    difficulty: "Medium",
    question:
      "Why is the reverse saturation current of a diode almost independent of the applied reverse voltage?",
    answer:
      "In reverse bias the current is carried by minority carriers — thermally generated electron-hole pairs within about one diffusion length of the junction. The number of those carriers is set by temperature and by the material, not by the applied field, so increasing the reverse voltage sweeps them out faster but does not create more of them, and the current stays nearly flat. It is strongly temperature dependent, roughly doubling for every 10 °C in silicon. The flat behaviour ends at breakdown, where the field becomes strong enough to generate carriers by tunnelling or impact ionisation.",
    formula: "I_s doubles roughly every 10 °C in silicon",
    example:
      "A small-signal silicon diode may show 1 nA at 25 °C and several nanoamps at 45 °C.",
    keywords: ["reverse saturation", "minority carrier", "temperature", "leakage", "flat"],
  },
  {
    id: "zener-vs-ordinary-diode",
    subject: SUBJECT,
    topic: "Zener Diode",
    difficulty: "Easy",
    question: "How does a Zener diode differ from an ordinary rectifier diode?",
    answer:
      "A Zener diode is doped much more heavily than a rectifier diode, so its depletion region is very thin. That makes the reverse breakdown happen at a low, sharply defined and repeatable voltage instead of at a destructive value, and the thin junction lets the diode survive continuous operation in breakdown provided the current is limited. It is used reverse-biased as a shunt voltage reference; an ordinary rectifier diode is used forward-biased and is not designed to operate in breakdown at all.",
    formula: "V_out ≈ V_Z  (while the diode stays in breakdown)",
    example:
      "A 6.2 V Zener holds its terminals near 6.2 V across a wide range of load currents.",
    keywords: ["zener", "breakdown", "doping", "reference", "reverse"],
  },
  {
    id: "zener-vs-avalanche",
    subject: SUBJECT,
    topic: "Zener Diode",
    difficulty: "Medium",
    question: "Distinguish Zener breakdown from avalanche breakdown.",
    answer:
      "Zener breakdown is a quantum tunnelling effect: in a heavily doped junction the depletion region is so thin that a modest reverse voltage produces a field strong enough for electrons to tunnel straight across the barrier. It dominates below about 5.6 V and has a negative temperature coefficient, so the breakdown voltage falls slightly as temperature rises. Avalanche breakdown is impact ionisation: carriers accelerated across a wider depletion region knock further carriers free, producing a cascade. It dominates above about 5.6 V and has a positive temperature coefficient. A device near 5.6 V has both effects and a temperature coefficient close to zero, which is why 5.6 V and 6.2 V Zeners are popular as references.",
    formula: "V_Z < 5.6 V: tunnelling, negative TC    V_Z > 5.6 V: avalanche, positive TC",
    example:
      "A 3.3 V Zener relies on tunnelling; a 15 V Zener relies on avalanche multiplication.",
    keywords: ["zener breakdown", "avalanche", "tunnelling", "temperature coefficient", "5.6"],
  },
  {
    id: "zener-series-resistor",
    subject: SUBJECT,
    topic: "Zener Diode",
    difficulty: "Medium",
    question:
      "What is the function of the series resistor in a Zener voltage regulator?",
    answer:
      "It takes up the difference between the unregulated input and the Zener voltage and it sets the current. Without it, the Zener would be connected straight across the supply and would draw whatever current the source could deliver until it failed. Its value is chosen from the worst case where the input is highest and the load draws least, because that is when the Zener carries the most current; the worst case at the other end — lowest input, heaviest load — must still leave enough Zener current for regulation to hold.",
    formula: "R_S = (V_in − V_Z) / (I_Z + I_L)",
    example:
      "12 V input, 6.2 V Zener, 10 mA Zener current and 5 mA load gives R_S = 5.8/0.015 = 386.7 Ω.",
    keywords: ["series resistor", "regulator", "current limiting", "zener", "design"],
  },
  {
    id: "zener-starved-load",
    subject: SUBJECT,
    topic: "Zener Diode",
    difficulty: "Medium",
    question:
      "What happens to a Zener regulator if the load draws more current than the design allows?",
    answer:
      "The Zener needs a minimum current — typically a few milliamps — to stay in breakdown and hold its voltage. If the load current rises so far that the series resistor cannot supply both, the Zener current falls below that minimum, the diode comes out of breakdown, and the output collapses towards the value set by the resistor and the load alone. The output then sags and carries the ripple of the input. A regulator design must therefore be checked at minimum input and maximum load, and a starved Zener should be reported as out of regulation rather than treated as a working reference.",
    formula: "I_Z = (V_in − V_Z)/R_S − I_L    requires  I_Z ≥ I_Z(min)",
    example:
      "With R_S = 386.7 Ω and 12 V input, a load drawing 16 mA leaves less than zero for the Zener, so regulation is lost.",
    keywords: ["starved", "minimum current", "regulation lost", "load", "sag"],
  },
  {
    id: "rectifier-half-vs-full",
    subject: SUBJECT,
    topic: "Rectifiers",
    difficulty: "Easy",
    question:
      "What is the difference between the output of a half-wave and a full-wave rectifier?",
    answer:
      "A half-wave rectifier conducts on one half of the input cycle only, so the output pulses at the supply frequency and has a large gap between pulses. A full-wave rectifier conducts on both halves, so the output pulses at twice the supply frequency and the gaps are much shorter, which makes the output far easier to smooth. Both produce a pulsating DC rather than a steady one; a filter is needed to reduce the ripple.",
    formula: "f_ripple = f_supply (half-wave)    f_ripple = 2 f_supply (full-wave)",
    example:
      "On a 50 Hz supply a half-wave output ripples at 50 Hz, a full-wave output at 100 Hz.",
    keywords: ["half wave", "full wave", "ripple frequency", "pulsating", "dc"],
  },
  {
    id: "rectifier-figures-of-merit",
    subject: SUBJECT,
    topic: "Rectifiers",
    difficulty: "Medium",
    question:
      "Define ripple factor, peak inverse voltage and rectification efficiency, and quote the ideal values.",
    answer:
      "Ripple factor is the ratio of the RMS value of the AC component to the DC component of the output — the smaller the better. Peak inverse voltage is the largest reverse voltage a diode must withstand when it is not conducting, and it sets the diode rating you must choose. Rectification efficiency is the ratio of DC power delivered to AC power input. For ideal diodes the half-wave figures are a ripple factor of 1.21 and a maximum efficiency of 40.6 %, and the full-wave figures are 0.482 and 81.2 %.",
    formula: "r = V_r(rms)/V_dc    η = P_dc/P_ac",
    example:
      "Half-wave: r = 1.21, η_max = 40.6 %, PIV = V_m.  Bridge: r = 0.482, η_max = 81.2 %, PIV = V_m.",
    keywords: ["ripple factor", "PIV", "efficiency", "1.21", "0.482"],
  },
  {
    id: "rectifier-filter-capacitor",
    subject: SUBJECT,
    topic: "Rectifiers",
    difficulty: "Easy",
    question: "What does the filter capacitor do in a rectifier circuit?",
    answer:
      "It charges to the peak of the rectified waveform and then discharges slowly through the load while the rectifier output falls. That keeps the output near the peak instead of collapsing to zero, so the average DC level rises and the ripple shrinks. A larger capacitance or a lighter load gives a smaller ripple, because the discharge time constant R_L C is longer relative to the period. The penalty is that the capacitor draws a large surge current at switch-on and the diodes must be rated for it.",
    formula: "V_ripple ≈ I_L / (f_ripple C)    and    V_dc ≈ V_m − V_ripple/2",
    example:
      "A 470 µF capacitor feeding 50 mA at 100 Hz ripple gives about 1.06 V of ripple.",
    keywords: ["filter", "capacitor", "smoothing", "ripple", "surge"],
  },
  {
    id: "bridge-vs-centre-tap",
    subject: SUBJECT,
    topic: "Rectifiers",
    difficulty: "Medium",
    question: "Why is a bridge rectifier usually preferred over a centre-tap rectifier?",
    answer:
      "A bridge needs no centre-tapped transformer, so an ordinary secondary winding can be used and the transformer is smaller and cheaper. It also halves the peak inverse voltage each diode must withstand: the bridge sees V_m, while a centre-tap circuit sees 2V_m. The price is two forward diode drops in the conduction path instead of one, so the bridge loses about 1.4 V for silicon rather than 0.7 V — which matters at low output voltages but is usually acceptable at higher ones.",
    formula: "PIV: bridge = V_m,  centre-tap = 2V_m    V_dc ≈ 2V_m/π − 2V_drop (bridge)",
    example:
      "At 12 V AC RMS the bridge conducts through two diodes, so its DC output sits about 0.7 V below the centre-tap circuit's.",
    keywords: ["bridge", "centre tap", "PIV", "transformer", "comparison"],
  },
  {
    id: "bjt-ce-characteristics",
    subject: SUBJECT,
    topic: "BJT Characteristics",
    difficulty: "Medium",
    question:
      "Describe the input and output characteristics of a transistor in common-emitter configuration.",
    answer:
      "The input characteristic plots base current against base-emitter voltage at a fixed collector-emitter voltage. It looks like a forward-biased diode curve, with the knee near 0.7 V, and the curves for different V_CE are close together because V_CE has little effect on the base-emitter junction. The output characteristic plots collector current against collector-emitter voltage for a set of fixed base currents. It has three regions: a steep saturation region at low V_CE, a nearly flat active region where I_C depends on I_B rather than on V_CE, and a cut-off region where I_B is too small for any appreciable I_C.",
    formula: "I_C = β I_B  in the active region",
    example:
      "In the active region, raising V_CE from 5 V to 10 V at fixed I_B changes I_C only slightly.",
    keywords: ["input characteristic", "output characteristic", "saturation", "active", "cut-off"],
  },
  {
    id: "bjt-alpha-beta",
    subject: SUBJECT,
    topic: "BJT Characteristics",
    difficulty: "Medium",
    question: "Define α and β for a BJT and give the relation between them.",
    answer:
      "Alpha is the common-base current gain, I_C/I_E, and is always slightly less than one because a small fraction of the emitter current is lost to recombination in the base. Beta is the common-emitter current gain, I_C/I_B, and is typically tens to hundreds. They are linked by β = α/(1 − α) and α = β/(1 + β). A transistor with α = 0.99 has β = 99, which shows how a change of one per cent in alpha becomes a factor of a hundred in beta — the reason beta varies so widely between devices of the same type.",
    formula: "α = I_C/I_E    β = I_C/I_B    β = α/(1 − α)    α = β/(1 + β)",
    example: "α = 0.99 gives β = 0.99/0.01 = 99;  α = 0.98 gives β = 49.",
    keywords: ["alpha", "beta", "gain", "common base", "common emitter"],
  },
  {
    id: "bjt-why-ce",
    subject: SUBJECT,
    topic: "BJT Characteristics",
    difficulty: "Medium",
    question: "Why is the common-emitter configuration used most often?",
    answer:
      "It is the only configuration that gives both current gain and voltage gain, so it delivers the largest power gain of the three. Its input resistance is moderate — much higher than common-base but lower than common-collector — and its output resistance is moderate too, which suits typical amplifier stages. The trade-offs are that it inverts the signal, has a relatively low input impedance compared with a FET, and its high-frequency response is limited by the Miller effect on the collector-base capacitance.",
    formula: "A_v ≈ −g_m R_C    (inverting)    A_i ≈ β",
    example:
      "A single common-emitter stage with 10 mA/V transconductance and a 2.2 kΩ collector resistor gives |A_v| ≈ 22.",
    keywords: ["common emitter", "power gain", "inverting", "why", "configuration"],
  },
  {
    id: "bjt-early-effect",
    subject: SUBJECT,
    topic: "BJT Characteristics",
    difficulty: "Hard",
    question: "What is the Early effect and how does it appear in the output characteristic?",
    answer:
      "Increasing the collector-emitter voltage widens the collector-base depletion region, which narrows the effective base width. A narrower base means less recombination in the base and therefore a slightly larger collector current at the same base current. The result is that the output characteristic is not perfectly flat in the active region: it slopes upward with V_CE. Extrapolating those slopes backwards meets the voltage axis at a single point, the Early voltage V_A, and the slope gives the small-signal output resistance r_o = ΔV_CE/ΔI_C, which is finite rather than infinite.",
    formula: "r_o = ΔV_CE / ΔI_C ≈ V_A / I_C",
    example:
      "A 5 V change in V_CE producing a 0.2 mA change in I_C means r_o = 25 kΩ.",
    keywords: ["early effect", "base width modulation", "output resistance", "V_A", "slope"],
  },
  {
    id: "ce-emitter-bypass",
    subject: SUBJECT,
    topic: "Common Emitter Amplifier",
    difficulty: "Medium",
    question: "What is the purpose of the emitter bypass capacitor?",
    answer:
      "The emitter resistor stabilises the DC operating point against temperature and device variation by providing negative feedback, but that same feedback would also reduce the AC gain. The bypass capacitor puts a low reactance in parallel with the emitter resistor at signal frequencies, so the AC signal sees almost no emitter degeneration while the DC bias still sees the full resistor. The reactance must be small compared with the emitter resistance at the lowest frequency of interest — a rule of thumb is a tenth of it.",
    formula: "X_C = 1/(2π f C) ≪ R_E    A_v ≈ −R_C / r_e with the bypass in place",
    example:
      "For R_E = 1 kΩ at 50 Hz, X_C ≤ 100 Ω requires C ≥ 32 µF, so 47 µF is a sensible choice.",
    keywords: ["bypass capacitor", "emitter", "gain", "degeneration", "bias"],
  },
  {
    id: "ce-q-point",
    subject: SUBJECT,
    topic: "Common Emitter Amplifier",
    difficulty: "Medium",
    question: "Why is the quiescent point normally set near the middle of the DC load line?",
    answer:
      "The output can swing up towards cut-off and down towards saturation, and the available swing in each direction is set by where the quiescent point sits. Placing it near the middle gives the largest symmetric swing before either extreme is reached, so the largest undistorted output for a given supply. Setting it too high clips on the saturation side first; too low clips on the cut-off side first. In a real design the point is biased slightly off centre to account for the asymmetry of the characteristic, and a stable bias network is used so that it stays there as the transistor heats.",
    formula: "V_CEQ ≈ V_CC / 2    I_CQ ≈ V_CC / (2 R_C)   (for a simple resistive load)",
    example:
      "With V_CC = 12 V and R_C = 2.2 kΩ, the midpoint is about 6 V and 2.7 mA.",
    keywords: ["quiescent point", "Q point", "load line", "swing", "midpoint"],
  },
  {
    id: "ce-clipping",
    subject: SUBJECT,
    topic: "Common Emitter Amplifier",
    difficulty: "Medium",
    question: "What causes clipping at the output of a common-emitter amplifier?",
    answer:
      "Clipping happens when the instantaneous output tries to go beyond what the circuit can produce, so the waveform is flattened instead of following the input. On the positive side the transistor runs into cut-off, where no collector current flows and the output sits at the supply rail; on the negative side it runs into saturation, where the output sits within a few tenths of a volt of the emitter. Overdriving the input, an off-centre quiescent point, too small a supply rail or too much gain all produce the same visible result. Seeing which half of the sine wave is flattened tells you which limit is being hit, and therefore whether to move the bias or reduce the gain.",
    formula: "V_out swings between V_CE(sat) ≈ 0.2 V and V_CC",
    example:
      "A stage biased at 9 V in a 12 V rail clips the positive peak 3 V before the negative one.",
    keywords: ["clipping", "cut-off", "saturation", "distortion", "overdrive"],
  },
  {
    id: "opamp-ideal",
    subject: SUBJECT,
    topic: "Operational Amplifiers",
    difficulty: "Easy",
    question: "List the ideal properties of an operational amplifier.",
    answer:
      "An ideal op-amp has infinite open-loop voltage gain, infinite input impedance so it draws no input current, zero output impedance so it can drive any load, infinite bandwidth with no phase shift, zero offset voltage and zero drift, and infinite common-mode rejection. Real devices approximate these: gains of 10⁵ to 10⁷, input impedances of megohms to teraohms, and output impedances of tens of ohms. The circuit behaviour you calculate with the ideal model is accurate only while the real device has enough gain and bandwidth left at the frequency of interest.",
    formula: "A_ol → ∞,  Z_in → ∞,  Z_out → 0,  CMRR → ∞",
    example:
      "An op-amp with A_ol = 10⁵ gives a closed-loop gain within 0.001 % of the ideal value at low frequency.",
    keywords: ["ideal op-amp", "infinite gain", "input impedance", "CMRR", "assumptions"],
  },
  {
    id: "opamp-virtual-short",
    subject: SUBJECT,
    topic: "Operational Amplifiers",
    difficulty: "Medium",
    question: "What is a virtual short, and when is it valid?",
    answer:
      "With negative feedback and a finite but very large open-loop gain, the amplifier drives its output so that the difference between the two inputs is almost zero: V₊ − V₋ ≈ 0. The inputs are not physically connected — no current flows between them — but they sit at almost the same potential, which is the virtual short. It is valid only while negative feedback is present and the output has not saturated. Remove the feedback, or drive the output into the rails, and the virtual short disappears immediately; that is exactly why an op-amp used as a comparator has no virtual short.",
    formula: "V₊ ≈ V₋    valid with negative feedback and A_ol → ∞",
    example:
      "In an inverting amplifier the inverting input sits at virtual ground, held near 0 V while the output swings.",
    keywords: ["virtual short", "virtual ground", "negative feedback", "comparator", "validity"],
  },
  {
    id: "opamp-gain-forms",
    subject: SUBJECT,
    topic: "Operational Amplifiers",
    difficulty: "Medium",
    question: "Give the closed-loop gain of the inverting and non-inverting amplifier circuits.",
    answer:
      "For the inverting configuration the input drives the input resistor and the feedback resistor returns to the inverting input, whose non-inverting terminal is grounded; the gain is −R_f/R_in, and the minus sign means the output is inverted. For the non-inverting configuration the input drives the non-inverting terminal and the feedback network sets the gain as 1 + R_f/R_in, so the minimum gain is one and the output is in phase. The input impedance is R_in in the inverting case and very high in the non-inverting case, which is often the deciding factor in choosing between them.",
    formula: "inverting: A_v = −R_f/R_in    non-inverting: A_v = 1 + R_f/R_in",
    example:
      "R_f = 10 kΩ and R_in = 1 kΩ give −10 inverting and +11 non-inverting.",
    keywords: ["inverting", "non-inverting", "gain", "feedback", "input impedance"],
  },
  {
    id: "opamp-slew-rate",
    subject: SUBJECT,
    topic: "Operational Amplifiers",
    difficulty: "Hard",
    question: "What is slew rate, and how does it limit a circuit?",
    answer:
      "Slew rate is the maximum rate at which the output voltage can change, quoted in volts per microsecond, and it is set by the current available to charge the internal compensation capacitor. A sinusoidal output of amplitude V_p at frequency f demands a maximum slope of 2π f V_p, so if that exceeds the slew rate the output becomes a triangle-like wave and the amplifier is slew-limited. Rearranging gives the full-power bandwidth, the highest frequency at which the full output amplitude is still available. Slew rate is a large-signal limit and is distinct from the small-signal gain-bandwidth product.",
    formula: "SR ≥ 2π f V_p    →    f_max = SR / (2π V_p)",
    example:
      "SR = 0.5 V/µs with V_p = 1 V allows f_max = 0.5×10⁶/(2π) ≈ 79.6 kHz.",
    keywords: ["slew rate", "full power bandwidth", "large signal", "V/us", "limit"],
  },
];
