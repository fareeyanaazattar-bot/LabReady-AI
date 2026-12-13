# Phase 5 — Interactive Circuit Explainer

The Circuit Explainer becomes interactive: every circuit now has selectable
visualisation modes overlaid on its schematic, live values pinned to the drawing,
input/output waveforms, a frequency response for the two filters, and a working
principle you can step through. Two circuits were missing from the original
catalogue and are now added — the **RC low-pass filter** and the **RC high-pass
filter** — taking the library from thirteen to **fifteen**.

Everything runs offline. No model is called, no API key is read, no Adaption
credit is spent. Every number on the page comes from a pure TypeScript function
covered by the test suite.

---

## 1. Circuits

Fifteen circuits, all with a diagram, components, working principle, equations,
applications, common mistakes, a knowledge check and a parameter model.

### Basic electrical (6)

| # | Circuit | Slug | Visualisation modes |
| --- | --- | --- | --- |
| 1 | Simple DC Series Circuit | `series-circuit` | current, voltage, resistance, behaviour, principle |
| 2 | DC Parallel Circuit | `parallel-circuit` | current, voltage, resistance, behaviour, principle |
| 3 | Series-Parallel Resistor Circuit | `series-parallel-circuit` | current, voltage, resistance, behaviour, principle |
| 4 | Voltage Divider | `voltage-divider-circuit` | current, voltage, resistance, behaviour, principle |
| 5 | RC Charging and Discharging | `rc-charging` | current, voltage, resistance, behaviour, waveform, principle |
| 6 | RL Circuit | `rl-circuit` | current, voltage, resistance, behaviour, waveform, principle |

### Electronic (9)

| # | Circuit | Slug | Visualisation modes |
| --- | --- | --- | --- |
| 7 | PN Junction Diode Circuit | `pn-junction-diode` | current, voltage, behaviour, principle |
| 8 | Zener Diode Voltage Regulator | `zener-regulator` | current, voltage, behaviour, principle |
| 9 | Half-Wave Rectifier | `half-wave-rectifier` | voltage, behaviour, waveform, principle |
| 10 | Full-Wave Bridge Rectifier | `bridge-rectifier` | voltage, behaviour, waveform, principle |
| 11 | BJT Common Emitter Circuit | `bjt-common-emitter` | current, voltage, behaviour, principle |
| 12 | Op-Amp Inverting Amplifier | `inverting-amplifier` | current, voltage, behaviour, waveform, principle |
| 13 | Op-Amp Non-Inverting Amplifier | `non-inverting-amplifier` | current, voltage, behaviour, waveform, principle |
| 14 | RC Low-Pass Filter | `low-pass-filter` | current, voltage, behaviour, waveform, response, principle |
| 15 | RC High-Pass Filter | `high-pass-filter` | current, voltage, behaviour, waveform, response, principle |

Modes are declared per circuit in `visuals.modes`, and the test suite checks that
a declared mode always has content behind it. A circuit that cannot honestly show
a mode does not offer it:

- **No current mode** on the half-wave and bridge rectifiers — the conducting
  path reverses every half cycle, so a single arrow would be a false statement.
- **No waveform mode** on the BJT — the model has a DC operating point but no
  specified input amplitude, so any sine drawn for it would be invented.
- **Frequency response only** on the two first-order RC filters, the only
  circuits in the catalogue with a transfer function to plot.

---

## 2. Visualisation modes

Seven modes, defined once in `lib/circuits/visuals.ts`:

| Mode | Colour | What it shows |
| --- | --- | --- |
| Current | blue (accent) | Animated dashes along the conducting path, an arrowhead for direction, and the current in each branch |
| Voltage | teal | The potential difference across each component and the value at each node |
| Resistance | amber | Where the opposition to current sits, and what changing it does |
| Component behaviour | teal | What each part is doing — conducting, blocking, regulating, saturated |
| Waveforms | teal / blue | Input and output against time, one panel per unit |
| Frequency response | accent / amber | Gain in dB against a log frequency axis, with the −3 dB point marked |
| Working principle | — | The steps of the circuit's operation, in order |

Colour is not decoration: blue is conventional current, teal is potential
difference, amber is resistance. The same token classes are used in the drawing,
the probes and the plots, so a quantity keeps its colour everywhere.

### Accuracy decisions baked into the implementation

- **Voltage never flows.** Probes show a difference across a component, and the
  voltage panel says so in words.
- **Conventional current is labelled as such**, with a line stating that electrons
  drift the other way and that the arrows show direction, not charge motion.
- **Branches are never drawn as equal.** The parallel circuit's current mode
  labels the total and both branch currents separately, and states that the
  branches do not share it equally.
- **Polarity is explicit in the structured theorem/Kirchhoff scenes**: each
  voltage reference names positive and negative nodes and the SVG marks both.
  Legacy catalogue probes show potential-difference values but do not yet mark
  both measurement terminals; they never animate voltage as a flow.
- **A missing value renders an em dash**, never a zero, so the drawing cannot
  claim a measurement it does not have.

---

## 3. Parameter controls and live values

`CircuitStateProvider` (`components/circuits/circuit-state.tsx`) holds one set of
parameter values for the whole page. Before Phase 5 the sliders and the diagram
each kept their own state, so dragging a control updated the readouts but not the
drawing. Now the diagram, the probes, the readouts and the plots read the same
numbers, so moving a slider moves the values on the schematic.

Every displayed number is produced by `lib/circuits/solve.ts`:

| Circuit | Solver | Inputs |
| --- | --- | --- |
| Series / parallel / series-parallel | `series`, `parallel`, `series-parallel` | supply, resistances |
| Voltage divider | `divider` (delegates to the audited calculator engine) | V_in, R₁, R₂ |
| RC / RL | `rc-charge`, `rl` | supply, R, C or L, t |
| Diode / zener | `diode-forward`, `zener` | supply, R, V_F or V_Z, R_L |
| Rectifiers | `half-wave`, `bridge` | V_rms, f, V_F |
| BJT | `bjt-ce` | V_CC, R_B, R_C, β |
| Op-amps | `inverting`, `non-inverting` | V_in, resistors, rail |
| **Filters** | **`low-pass`, `high-pass`** | **R, C, f, V_in** |

The two new filter solvers compute τ = RC, f_c = 1/(2πRC), the gain magnitude,
the phase, the output amplitude, the series current and the gain in dB. They show
their working, and they refuse a zero frequency or zero capacitance rather than
dividing by zero.

---

## 4. Waveforms and frequency response

Both are closed-form expressions sampled at a fixed 160 points — no animation
loop, no canvas, no chart library.

`lib/circuits/waveform.ts`:

- `rcChargeWave` — v_C = V_S(1 − e^(−t/τ)), i = (V_S/R)e^(−t/τ)
- `rlRiseWave` — i_L = (V_S/R)(1 − e^(−t/τ)), v_L = V_S e^(−t/τ)
- `rectifierWave` — half-wave and full-wave, with a fixed forward drop and two
  drops on the bridge
- `amplifierWave` — linear gain with clipping drawn at the supply rail
- `filterWave` — the same sine, scaled by |H| and shifted in phase

`lib/circuits/response.ts`:

- `filterMagnitude`, `filterPhase`, `firstOrderResponse`, `toDecibels`

The tests check the physics rather than the numbers the code happened to print:
1/√2 at the cutoff for both kinds, −45° and +45° phase, −20 dB per decade beyond
the corner, the zero-drop V_p/π and 2V_p/π rectifier averages, and the fact that
a first-order filter scales a sine without distorting it (its crest factor stays
√2).

Traces with different units are drawn in separate panels, because plotting volts
and amps on one axis would invent a relationship between them.

---

## 5. Experiment integration

`lib/experiments/circuit-links.ts` maps an experiment to a generic circuit only
when the topology matches. Thevenin, Norton and Kirchhoff analyses are stored on
their canonical experiment records as structured nodes, component edges,
current paths and signed voltage references; they are not mapped to a similar
but incomplete generic schematic.

| Experiment | Circuits |
| --- | --- |
| `pn-junction-diode` | `pn-junction-diode` |
| `zener-diode` | `zener-regulator` |
| `rectifiers` | `bridge-rectifier`, `half-wave-rectifier` |
| `bjt-common-emitter` | **no link** — its variable-supply characteristics setup does not match the fixed-bias model |
| `opamp-amplifiers` | `inverting-amplifier`, `non-inverting-amplifier` |
| `kirchhoff-laws` | `series-parallel-circuit` plus structured KCL/KVL scenes |
| `thevenin-theorem` | structured original/open/Rth/equivalent scenes |
| `norton-theorem` | structured open/short/Rn/Norton-equivalent scenes |
| `rc-transient-response` | `rc-charging` |
| `rlc-resonance` | **no link** — second-order circuit, no resonance model |

The mapped rectifier,
forward-diode, RC-charging and op-amp diagrams do not cover every documented
configuration; each guide and search result now states its exact coverage
limitation. Generic solver values are labeled as ideal calculations, not lab
observations. A circuit with no matching experiment says so explicitly.

---

## 6. Learning experience

Every circuit keeps and extends the Phase 3B content: what it does, how it works
step by step, a component-by-component breakdown with each part's function,
characteristic and role here, the equations with their variables and assumptions,
practical applications, common mistakes, and a three-question knowledge check
that explains the answer whichever option is chosen.

The two new filters add five working steps, four equations, five assumptions, four
applications, six common mistakes and three questions each.

---

## 7. What this is, and what it is not

The page states its own limits, and so does this document:

- **It is a circuit model**, not a SPICE simulation, not physical assembly and
  not a measurement. Every result is an ideal-model calculation.
- Each circuit lists its assumptions — ideal diodes with a fixed forward drop, an
  op-amp with infinite open-loop gain, a BJT with constant β, no Early effect, no
  capacitor ESR, no source impedance.
- **Interactive versus explanatory is labelled per circuit**: a badge reads
  "Interactive model" when a solver drives the controls. All fifteen have one
  today; the conditional is real, and the test asserts the label follows it.
- When a model stops applying, the solver says so rather than extrapolating — a
  starved zener, a saturated transistor and a clipped op-amp each produce a note.
- No result is described as measured, and no waveform is described as recorded.

---

## 8. Testing

`npm test` — **1107 tests, 0 failures** at the Phase 2 accuracy pass. New
coverage includes:

| File | What it checks |
| --- | --- |
| `tests/circuits/catalogue.test.ts` | 15 circuits, 6 basic / 9 electronic, every solver reachable |
| `tests/circuits/solve.test.ts` | filter cutoff, gain, phase, dB, current, refusals, working |
| `tests/circuits/visuals.test.ts` | mode integrity, behaviour part ids, honest mode availability |
| `tests/circuits/waveform.test.ts` | transient endpoints, rectifier averages, clipping, −3 dB, phase, RMS scaling |
| `tests/experiments/circuit-links.test.ts` | both ends of every link exist; the unlinked experiment stays unlinked |
| `tests/experiments/circuit-analysis.test.ts` | node/element references, contiguous current paths, voltage polarity nodes, and Thevenin/Norton/KCL/KVL stages |
| `tests/react/circuit-views.test.tsx` | every circuit renders every section, mode buttons, overlays with live values, em dash for a missing value, highlight, experiment links |

`npm run lint` — exit 0, no findings.
`npm run build` — exit 0, compiled and type-checked.

### What the tests cannot prove

`renderToStaticMarkup` runs the real React render but is **not a browser**. It
proves the components render and that the numbers reach the markup. It cannot
prove that a slider drags, that a mode button toggles, or that hover highlighting
feels right — those were checked by loading the built pages and are otherwise
still a manual check. No automated responsive or cross-browser test exists.

---

## 9. Files

New:

- `lib/circuits/visuals.ts` — the mode catalogue and quantity colours
- `lib/circuits/waveform.ts` — the waveform expressions
- `lib/circuits/response.ts` — the first-order transfer function
- `lib/circuits/waveform-for.ts` — slider values → waveform, or null
- `lib/experiments/circuit-links.ts` — the experiment ↔ circuit table
- `components/circuits/circuit-state.tsx` — the shared parameter state
- `components/circuits/plots.tsx` — waveform and response plots

Changed:

- `lib/circuits/types.ts` — `VisualModeId`, `VisualSpec`, `WaveformSpec`, `ResponseSpec`
- `lib/circuits/solve.ts` — `low-pass`, `high-pass`, `outputValue`
- `lib/circuits/basic.ts`, `lib/circuits/electronic.ts` — visuals on every circuit, two new circuits
- `components/circuits/circuit-diagram.tsx` — overlays, probes, arrowheads, two new schematics
- `components/circuits/circuit-workbench.tsx` — mode selector and mode panel
- `components/circuits/explore-panel.tsx` — reads the shared state
- `components/circuits/circuit-explainer.tsx` — provider, interactive badge, related experiments
- `components/experiments/experiment-detail.tsx` — link to the matching circuit
- `app/globals.css` — the flow overlay takes its colour from the mode

---

## 10. Known gaps

- `renderToStaticMarkup` is not a browser, so drag, toggle and hover behaviour is
  verified by hand, not by test.
- The frequency response is magnitude only on the plot; phase is reported as a
  number in the readouts, not drawn as a second curve.
- The BJT has no waveform because the model has no specified input amplitude.
  Adding one would need an AC input control and a small-signal model.
- No circuit models component tolerance or temperature.
