# Phase 3B — Circuit Explainer

A second working teaching module: thirteen circuits, each with a drawn
schematic, selectable components, a step-by-step working principle, the
equations it obeys with their assumptions, a live parameter explorer, and a
knowledge check.

Everything runs offline. No model is called, no API key is read, no circuit is
simulated — the arithmetic is plain TypeScript covered by the test suite.

---

## 1. Circuits implemented

All fifteen target circuits are **fully implemented**. None is partial: each
has a diagram, three or more components, at least three working steps, at least
three equations, a working parameter solver and three quiz questions.

### Basic electrical (6)

| # | Circuit | Slug | Explorer |
| --- | --- | --- | --- |
| 1 | Simple DC Series Circuit | `series-circuit` | supply, R₁, R₂ |
| 2 | DC Parallel Circuit | `parallel-circuit` | supply, R₁, R₂ |
| 3 | Series-Parallel Resistor Circuit | `series-parallel-circuit` | supply, R₁, R₂, R₃ |
| 4 | Voltage Divider | `voltage-divider-circuit` | V_in, R₁, R₂ |
| 5 | RC Charging and Discharging | `rc-charging` | V_S, R, C, t |
| 6 | RL Circuit | `rl-circuit` | V_S, R, L, t |

### Electronic (9)

| # | Circuit | Slug | Explorer |
| --- | --- | --- | --- |
| 7 | PN Junction Diode Circuit | `pn-junction-diode` | V_S, R, V_F |
| 8 | Zener Diode Voltage Regulator | `zener-regulator` | V_S, R_S, V_Z, R_L |
| 9 | Half-Wave Rectifier | `half-wave-rectifier` | V_rms, f, V_F |
| 10 | Full-Wave Bridge Rectifier | `bridge-rectifier` | V_rms, f, V_F |
| 11 | BJT Common Emitter Circuit | `bjt-common-emitter` | V_CC, R_B, R_C, β |
| 12 | Op-Amp Inverting Amplifier | `inverting-amplifier` | V_in, R_in, R_f, rail |
| 13 | Op-Amp Non-Inverting Amplifier | `non-inverting-amplifier` | V_in, R_f, R₁, rail |

The experiment workspace exposes current, voltage, resistance, waveform,
theorem and input/output views. Rectifier arrows alternate with the conducting
half-cycle; the common-emitter drawing shows its base and collector branches
separately. Where no waveform or input/output annotation is verified, the panel
states that instead of inventing one.

---

## 2. Diagram implementation approach

Hand-built SVG, not images and not a schematic library.

- One shared 560 × 300 viewBox per diagram, so every schematic scales to the
  same optical size and stays crisp at any zoom. `h-auto w-full` means no
  horizontal overflow on a phone.
- Symbols are drawn from a small shared vocabulary in
  `components/circuits/circuit-diagram.tsx`: `W` (conductor), `Dot` (junction),
  `Resistor`, `Battery`, `AcSource`, `Ground`, `Meter`, `DiodeH`, `DiodeV`,
  `ZenerV`, `CapacitorV`, `InductorH`, `SwitchH`, `Npn`, `OpAmp`.
- Colour comes from `currentColor` plus the theme's ink tokens, so light and dark
  both work without a second set of drawings. The active symbol switches to the
  accent colour through the same mechanism.
- Every symbol is a `<g data-part="…" role="button" tabIndex={0}>` with an
  `aria-label` and `aria-pressed`, so it can be selected by pointer or keyboard.
  The component list beside the diagram is the primary accessible control; the
  drawing is an equivalent shortcut.
- Resistors are **IEC rectangles** (IS 10182 / IEC 60617), chosen once and used
  everywhere, rather than ANSI zigzags. Both are in use in Indian textbooks;
  mixing them would be worse than picking either.

### Conventions verified in the drawings

| Element | Convention used |
| --- | --- |
| Battery | Long plate is positive; the `+` is marked |
| Diode | Triangle points anode → cathode; the bar is the cathode |
| Zener | Reverse biased: cathode to the positive rail, bar with bent tips |
| NPN | Emitter arrow points **away** from the base |
| Op-amp | Minus sign marks the inverting input, at the top |
| Inverting amp | Feedback to the inverting input; non-inverting input grounded |
| Non-inverting amp | Input to the non-inverting input; R_f–R₁ divider from output to ground |
| Bridge | Diodes point up the rails; AC across the midpoints; load across the rails |

The bridge topology was checked by tracing both half cycles: with AC+ at the
left midpoint the path is D₁ → load → D₄, and with AC+ at the right midpoint it
is D₂ → load → D₃. The load current direction is the same in both cases, which
is the whole point of the circuit.

---

## 3. Component data structure

Content is data, never JSX (`lib/circuits/types.ts`). Adding a circuit is adding
an object to `basic.ts` or `electronic.ts`; no route, component or test changes.

```ts
type Circuit = {
  slug, title, category, summary, application, keywords, objectives,
  diagram: { caption, note?, showsCurrent },
  components: { id, symbol, name, role, characteristic, here }[],
  working: { title, detail }[],
  formulas: { expression, caption, variables[], assumptions? }[],
  assumptions: string[],
  applications: string[],
  mistakes: string[],
  quiz: { question, options[], correctIndex, explanation }[],
  explore?: { solver, title, description, fields[], note },
  contentNotes: string[],
};
```

Three deliberate constraints in that shape:

1. **`assumptions` is required**, not optional prose. Every model here is an
   ideal model, and stating it is part of the content.
2. **`explore.solver` is a `SolverId`** — a closed union. A circuit cannot point
   at a solver that does not exist, and a test asserts that every registered
   solver is used by exactly one circuit (no dead maths, no orphan control).
3. **`components[].id` matches the diagram's `data-part`**, and a test asserts
   every component has a symbol in its drawing. A component with no symbol would
   be a documentation hole.

`explore.fields` carry their own unit (`kΩ`, `µF`, `ms`, `mH`), and the solver
converts to SI on its first line. The conversion is never hidden in a component,
and the field's unit is what the student sees.

---

## 4. Formulas and assumptions

All thirteen solvers live in `lib/circuits/solve.ts` and are pure. Three reuse
the already-audited calculator engine rather than reimplementing it:

- **Voltage divider** delegates to `voltageDivider()` in `lib/calc/circuits.ts`.
- **Series** and **RC** are cross-checked against `equivalentResistance()` and
  `rcTiming()` in the tests.

| Circuit | Core relations | Idealisation stated on the page |
| --- | --- | --- |
| Series | R_eq = ΣR, I = V/R_eq, V_k = I·R_k, ΣV_k = V | ideal source, zero-resistance wires |
| Parallel | 1/R_eq = Σ1/R, I_k = V/R_k, ΣI_k = I_total | ideal source holding V as I changes |
| Series-parallel | R₂₃ = R₂R₃/(R₂+R₃), R_eq = R₁ + R₂₃ | one topology only |
| Divider | V_out = V·R₂/(R₁+R₂) | **unloaded output** |
| RC | τ = RC, v_C = V(1−e^(−t/τ)), i = (V/R)e^(−t/τ) | no ESR, no leakage |
| RL | τ = L/R, i = (V/R)(1−e^(−t/τ)) | no winding resistance, no saturation |
| Diode | I = (V_S − V_F)/R, P_D = V_F·I | constant 0.7 V drop, no breakdown |
| Zener | I_S = (V_S−V_Z)/R_S, I_Z = I_S − I_L | no dynamic resistance; knee current unknown |
| Half-wave | V_dc = (√2V_rms − V_F)/π, f_r = f, PIV = V_p | no smoothing capacitor |
| Bridge | V_dc = 2(√2V_rms − 2V_F)/π, f_r = 2f | two diode drops per path |
| BJT | I_B = (V_CC−0.7)/R_B, I_C = βI_B, V_CE = V_CC−I_CR_C | active region, constant β, no Early effect |
| Inverting | A_v = −R_f/R_in | infinite open-loop gain, virtual ground |
| Non-inverting | A_v = 1 + R_f/R₁ | infinite open-loop gain, gain ≥ 1 |

### Where a model stops applying, it says so

This is the part that matters for teaching. Each of these is a computed
condition, not a footnote:

- **Zener starved.** If I_Z would be negative, the solver returns the negative
  number and reports that the load is drawing more than R_S can supply, so the
  output is no longer at V_Z. It does not quietly clamp.
- **BJT saturated.** If the active-region solution gives V_CE below 0.2 V, the
  solver switches to the saturated model (I_C set by R_C, V_CE = 0.2 V) and says
  the transistor is saturated.
- **Op-amp clipped.** If the ideal output exceeds the rail, the solver returns
  the clipped value *and* the ideal value, so the student can see both.
- **Diode off.** If V_S ≤ V_F the current is 0 and the step says the diode is not
  forward biased.
- **Rectifier too small.** If the peak cannot overcome the diode drop(s), the
  solver refuses with an explanation instead of returning a negative DC output.
- **Non-inverting gain below 1** is impossible by construction; R_f = 0 is the
  unity-gain buffer and is a valid input (this was a real bug found by a test —
  the validator had rejected 0).

---

## 5. Interactive functionality

| Feature | Where | Behaviour |
| --- | --- | --- |
| Search | `/circuit` | Splits the query into words; every word must match title, summary, application, category or keywords |
| Category filter | `/circuit` | All / basic / electronic, with live counts from the data |
| Empty state | `/circuit` | Explains what to try and offers to clear the filters |
| Section navigation | Each circuit page | Sticky side rail on ≥ 1024 px, plain anchor list below |
| Component selection | Each circuit page | Click a symbol or a list row; the detail panel shows function, characteristic and role. Nothing is selected until you choose |
| Current flow | 8 of 13 circuits | Toggles a dashed animated overlay showing **conventional** current, with an explicit note that electrons flow the other way and that this is a direction indicator, not a simulation |
| Parameter exploration | All 13 | Range sliders → pure solver → primary result, supporting values, full working and the model's note. Reset button |
| Knowledge check | All 13 | Pick an option, see correct/incorrect plus an explanation; a live count of correct answers; answers are not saved |

Motion is confined to `transform`/`opacity` and one `stroke-dashoffset` keyframe,
and the existing `prefers-reduced-motion` rule stops all of it.

---

## 6. Tests performed

| Check | Command | Result |
| --- | --- | --- |
| Full suite | `npm test` | **exit 0** — tests **382**, suites **66**, pass **382**, fail **0** (was 156 before this phase; 226 added) |
| Lint | `npm run lint` | **exit 0** — 0 findings |
| Build | `npm run build` | **exit 0** — compiled 8.2 s, TypeScript 10.4 s; `/circuit` static, all 13 `/circuit/<slug>` pages prerendered |
| `/circuit` | `curl` | **200**; contains all 13 titles, both filter chips, the search field, "13 circuits" |
| `/circuit/zener-regulator` | `curl` | **200**; contains the SVG with `data-part` symbols, the formulas, the assumptions block, and the solver's own output (**6.14 mA**) rendered server-side |
| `/circuit/rc-charging` | `curl` | **200**; contains the working (`τ = R × C`) and the computed **1.967 V** |
| `/circuit/nope` | `curl` | **404** — no empty template |
| `/calculator`, `/experiments` | `curl` | **200** — existing modules untouched |

New suites:

- **`tests/circuits/solve.test.ts`** — every solver checked against a formula
  written out independently in the test, not against a stored snapshot: KVL and
  KCL identities, `τ = RC` and `τ = L/R`, `V_dc = V_p/π` and `2V_p/π`, the BJT
  active/saturation boundary, op-amp clipping, and every refusal path.
- **`tests/circuits/catalogue.test.ts`** — thirteen circuits, unique slugs, every
  section present, component ids unique and diagram-backed, quiz answers in
  range with distinct options, every solver reachable and no solver orphaned,
  search/filter/counts.
- **`tests/react/circuit-views.test.tsx`** — the real components rendered through
  `renderToStaticMarkup`: an SVG for all 13 slugs, a `data-part` for every
  component, the current overlay only where allowed, the library, the workbench,
  the explorer's computed values, the knowledge check before and after an answer,
  and every circuit page's sections, equations and assumptions.

The harness gained `toBeLessThanOrEqual` and a `toContain` that works on arrays
and Sets (it previously stringified everything, which made a Set membership
check silently useless).

### What the tests cannot show

`renderToStaticMarkup` is a real React render, but it is **not a browser and not
a DOM**. Nothing types, clicks or drags. Specifically unverified automatically:

- that dragging a slider updates the numbers live,
- that clicking a symbol selects it,
- that the knowledge check grades an answer,
- hover, focus-visible and transition behaviour,
- the rendered appearance at any breakpoint, and dark mode.

There is no DOM implementation installed (no jsdom, no happy-dom, no
@testing-library). Adding one would be a new dependency, which this phase's rules
forbade.

---

## 7. Known limitations

1. **Not a simulator.** No SPICE, no transient solver, no numeric integration.
   The RC and RL curves are closed-form exponential solutions, not solved step by
   step. The pages say so.
2. **One topology per circuit.** The series-parallel circuit is R₁ in series with
   R₂ ∥ R₃. A different ladder would need its own entry.
3. **Ideal components only.** No tolerance, no temperature dependence, no
   parasitic elements, no reverse recovery, no op-amp slew rate or bandwidth,
   no transistor capacitances.
4. **Smoothing capacitors are described, not computed.** For both rectifiers the
   capacitor-filter case is explained in words because the ripple formula needs
   load current and capacitor value — a different model, not a different drawing.
5. **BJT is fixed bias.** The characteristic-curve experiment (varying V_BB and
   V_CC to plot the output family) is a different arrangement and belongs to the
   Experiment Guide, where it already is.
6. **No persistence.** Quiz answers and slider positions live in component state
   and are gone on reload. Nothing is saved, so nothing is claimed.
7. **Zener knee and maximum current are not modelled** — they need a real part
   number, and inventing one would be a fabricated specification.
8. **Diagrams are static SVG, not editable.** There is no schematic capture; a
   student cannot draw their own circuit and have it analysed.
9. **Twelve of thirteen diagrams were never seen rendered** by a human in this
   environment. The geometry is arithmetic and the tests prove each symbol is
   present, but optical quality — label collisions, crowding at small widths —
   still needs an eye on a real screen.
10. **Not AI.** Nothing in this module is generated at runtime. The content is
    written and reviewed; the numbers are computed. The page states this rather
    than implying otherwise.

---

## 8. Local preview

```bash
npm run dev
```

- Library — <http://localhost:3000/circuit>
- A basic circuit — <http://localhost:3000/circuit/voltage-divider-circuit>
- A transient — <http://localhost:3000/circuit/rc-charging>
- An electronic circuit — <http://localhost:3000/circuit/bridge-rectifier>
- The boundary case — <http://localhost:3000/circuit/zener-regulator>, then drag
  R_L down to 100 Ω to watch the zener starve and the note change.

Checks:

```bash
npm test && npm run lint && npm run build
```
