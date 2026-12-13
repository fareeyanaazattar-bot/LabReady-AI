# Phase 3D — Troubleshooting Assistant

A rule-based diagnostic assistant for common laboratory faults, built as the
fourth working module of LabReady AI.

It is **not** a chatbot and there is no model behind it. A student picks a fault
or describes one, the assistant ranks the plausible causes, asks one question at
a time, and reports a finding — marking a cause as *confirmed* only when the
answers establish it. Nothing is generated at runtime, no key is needed, and no
text leaves the page.

---

## 1. What is implemented

| Piece | Where |
| --- | --- |
| 24 diagnostic flows across 5 categories | `lib/troubleshoot/` |
| Branching engine (answer → next check or conclusion) | `lib/troubleshoot/index.ts` |
| Search, category filter, free-text matching | `lib/troubleshoot/index.ts` |
| Reading parser and comparison | `lib/troubleshoot/index.ts` |
| Form validation | `lib/troubleshoot/index.ts` |
| Landing page: safety, picker, description form | `app/troubleshoot/page.tsx`, `components/troubleshoot/` |
| Guided flow with progress, Back, Restart | `components/troubleshoot/diagnosis-flow.tsx` |
| Diagnostic summary: finding, causes, actions, formulas | `components/troubleshoot/diagnosis-result.tsx` |

**Size of the knowledge base**

| Measure | Count |
| --- | --- |
| Categories | 5 |
| Faults | 24 |
| Diagnostic checks | 78 |
| Answer options | 186 |
| Conclusions | 107 (all reachable — enforced by the suite) |
| Causes | 117 |
| Corrective actions | 428 |
| Formulas with notes | 114 |
| Conclusions that confirm a cause | 103 |
| Conclusions that deliberately confirm nothing | 4 |

The four conclusions with no confirmed cause are `circuit-not-working/k-expectation`,
`short-circuit/k-not-short`, `open-circuit/k-shorted` and
`diode-not-conducting/k-expectation`. In each case the answers establish that the
original diagnosis was wrong, not that some other cause is present — so the
module says that instead of naming a cause it has not shown.

---

## 2. Supported faults

### Basic electrical circuits (6)

| Fault | Checks | Conclusions | Linked to |
| --- | --- | --- | --- |
| Circuit not working | 4 | 5 | Series circuit · Kirchhoff's laws |
| No current flow | 3 | 6 | Series circuit · Kirchhoff's laws |
| Unexpected voltage reading | 3 | 4 | Voltage divider · Kirchhoff's laws |
| Incorrect resistor connections | 3 | 4 | Series-parallel circuit |
| Short circuit | 3 | 4 | Parallel circuit |
| Open circuit | 2 | 4 | Series circuit · Thevenin's theorem |

### Electronic devices (6)

| Fault | Checks | Conclusions | Linked to |
| --- | --- | --- | --- |
| LED not glowing | 5 | 5 | PN junction diode |
| Diode not conducting | 4 | 5 | PN junction diode |
| Zener diode not regulating | 4 | 5 | Zener regulator · Zener characteristics |
| Rectifier output incorrect | 3 | 5 | Bridge rectifier · Rectifiers |
| BJT not switching correctly | 3 | 5 | Common emitter |
| Amplifier output distorted | 3 | 4 | Common emitter · Op-amp amplifiers |

### Operational amplifiers (4)

| Fault | Checks | Conclusions |
| --- | --- | --- |
| No output | 4 | 5 |
| Output saturated | 3 | 4 |
| Incorrect gain | 2 | 4 |
| Unexpected output polarity | 3 | 4 |

### RC and RL circuits (4)

| Fault | Checks | Conclusions |
| --- | --- | --- |
| Incorrect charging behaviour | 4 | 5 |
| Capacitor not charging | 3 | 4 |
| Unexpected time constant | 3 | 4 |
| Incorrect transient response | 3 | 4 |

### Measurement instruments (4)

| Fault | Checks | Conclusions |
| --- | --- | --- |
| Multimeter shows zero | 3 | 4 |
| Incorrect voltage reading | 3 | 4 |
| CRO waveform not visible | 4 | 5 |
| Unstable measurements | 3 | 4 |

---

## 3. Engine architecture

### Data, not components

A fault is one object in a category module. Adding a 25th fault means adding one
object to `lib/troubleshoot/*.ts`; no route, component or test changes, because
the picker, the flow and the result panel are all derived from `PROBLEMS`.

```ts
type TroubleshootingProblem = {
  id, category, title, symptom, keywords,
  relatedCircuit?, relatedExperiment?,   // slugs into the other modules
  causes: FaultCause[],                  // ranked likely / possible, each with a `why`
  start: string,                         // the first check
  steps: DiagnosticStep[],               // question, rationale, options, optional safety
  conclusions: DiagnosticConclusion[],   // headline, confirmed cause?, ruled out?, actions, formulas
  prevention: string[],
  safety: string[],
};
```

A `DiagnosticStep`'s options each carry a `next` — a step id or a conclusion id —
plus a `means` explaining what that answer implies. That is the whole branching
mechanism: **no answer is hard-coded to a screen**, and a dangling `next` is a
compile-time-safe string that the suite resolves on every run.

### Pure functions

Everything that can be wrong is a pure function in `lib/troubleshoot/index.ts`,
covered by `tests/troubleshoot/engine.test.ts`:

| Function | Job |
| --- | --- |
| `filterProblems(query, category)` | substring search over title, symptom, category, keywords |
| `matchProblems(description)` | keyword scoring for the free-text path |
| `resolveAnswer(problem, stepId, optionId)` | one answer → next step or conclusion, or an error |
| `walkPath(problem, answers)` | replay a whole answer list; the basis of Back and Next |
| `currentStep(problem, answers)` | the check the student is looking at |
| `maxDepth(problem)` | longest path, for an honest progress bar |
| `reachableConclusions(problem)` | every conclusion a path can reach, for the suite |
| `parseReading(text)` | number + optional unit, or `OL`, or invalid |
| `compareReadings(observed, expected)` | signed percentage difference, in a sentence |
| `validateProblemForm(input)` | every form error at once |

`walkPath` returns an **error** rather than a fallback when an answer does not
belong to the current check, or when an option points at a node that does not
exist. A flow that silently continued after a missing branch would look like a
diagnosis while being invented, which is the one failure this module cannot
afford.

### Back, Next and Restart

The component holds no flow position of its own. The workspace owns the answer
list; every render replays it through `walkPath`. Back is therefore exact — it
removes one answer and the flow recomputes from the start — and there is no
second copy of the state to fall out of step.

### Progress

`maxDepth` returns the **longest** path through that fault's flow, so the
progress bar reads "Check 2 of up to 4" rather than claiming a fixed length the
branching does not have. A path that finishes early reaches its conclusion and
the bar is replaced by the finding.

---

## 4. Three-way honesty about causes

This is the part that separates the module from a rule base dressed up as an
oracle:

| State | Meaning | Where it comes from |
| --- | --- | --- |
| **Likely** | Ranked high before any check, from the physics and the mistakes students actually make | `cause.likelihood` |
| **Possible** | Plausible but less common | `cause.likelihood` |
| **Confirmed** | The student's own answers establish it | `conclusion.confirmedCauseId` |
| **Ruled out** | This path positively excluded it | `conclusion.ruledOut` |

Before any check, the panel says *"None is confirmed yet — that is what the
checks are for."* After a conclusion, the finding is either marked
`Cause confirmed` with the cause named, or `No single cause confirmed`, in which
case no cause is presented as the answer.

The suite enforces the invariants:

- a conclusion may only confirm a cause the problem lists;
- a conclusion may not both confirm and rule out the same cause;
- every declared conclusion must be reachable from the start;
- every option must resolve to an existing step or conclusion;
- every flow must have at least three distinct destinations and two reachable
  conclusions, so no flow can be a single line dressed up as a decision tree.

---

## 5. The two ways in

**Pick a fault.** Search and category chips narrow the 24 cards; each card is a
button that starts its flow directly.

**Describe the fault.** The form takes a category, a known circuit or experiment
(optional), a description, and observed/expected readings (optional).

- If a fault is named, its flow starts immediately.
- If not, the description is scored: each keyword hit is 1, a hit on the fault's
  own title is 2, and stop words are ignored so "my LED is not glowing" scores on
  "led" and "glowing".
- **`CONFIDENT_MATCH_SCORE = 3`.** Below that the module refuses: *"The rules
  cannot identify this fault"* when nothing matches, or *"No confident match"*
  with the closest faults offered as a starting point — never as a diagnosis.

**Readings.** Both fields are optional. A reading that is present must be
readable: `4.98 V`, `12`, `-0.7`, `1e-3 A` are accepted; `OL`, `overload` and
`---` are accepted as their own kind (an overload is not a number and is never
converted into one); `about five volts` and `1,5 V` are refused with a reason.
When both readings parse, the summary shows the signed percentage difference —
plain arithmetic on the student's two numbers, nothing predicted.

---

## 6. Safety model

Safety is a field in the data, not a footer in the prose:

- **Every fault carries at least two safety items**, and at least one of them is
  an isolation instruction (switch off / disconnect / unplug).
- **Checks that involve touching anything carry their own `safety` line**, shown
  in the flow beside the question.
- **The first action of nearly every conclusion is to isolate the supply**, before
  anything is measured or replaced.
- **Stored energy is named explicitly** in the four RC/RL faults: discharge
  through a resistor, never short a capacitor with a tool, a reversed electrolytic
  can vent.
- **Mains and high voltage** appear only as a reason to stop: the rectifier flows
  require the mains switched off and the plug out, and every fault whose text
  mentions mains also directs the student to instructor supervision.
- **The module refuses to certify safety.** The safety block ends: *"Following
  them does not make a circuit safe: you cannot establish safety from a
  description."*

No flow ever instructs a student to touch a live conductor, to probe inside a
mains instrument, or to bridge two nodes by hand.

---

## 7. Reuse of the other modules

- **Circuit and experiment titles** are resolved through `getCircuit` and
  `getExperiment`, so a rename in `lib/circuits` or `lib/experiments` flows
  through automatically. The suite asserts the cross-links resolve.
- **Number formatting** uses `formatNumber` from the calculator engine, so a
  percentage in a diagnostic reads exactly as it does in the calculator.
- **Formulas** restate the same relations the Circuit Explainer and the
  calculator already use (τ = RC, V_dc = 2V_p/π, I_B = (V_drive − V_BE)/R_B,
  f_max = SR/(2π V_p)) rather than inventing new ones.
- **Design language** is the shared shell: the same tokens, `Badge`, `Button`,
  `Card` primitives and focus rings. No new styling concepts were introduced.

---

## 8. Tests

`npm test` compiles `lib/` and the rendered components with `tsc`, then runs
`node --test`.

| Suite | Covers |
| --- | --- |
| `tests/troubleshoot/engine.test.ts` | catalogue shape, search, matching, flow integrity, path walking, readings, form validation |
| `tests/react/troubleshoot-views.test.tsx` | picker, form, flow (question / confirmed / unconfirmed), result, safety block |

**Results:** 540 tests, 540 passing, 0 failing (up from 468 before this phase —
53 engine assertions and 19 React assertions added).

Notable assertions that caught real problems during development:

- **Every conclusion must be reachable.** Three flows declared a conclusion that
  no option pointed at (`k-load` in the amplifier and op-amp saturation flows,
  `k-reference` in the op-amp polarity flow, `k-timing` in the time-constant
  flow). The suite failed on each, and each was fixed by adding the missing
  branch rather than by deleting the conclusion.
- **`maxDepth` is checked against an independent brute-force walk** of every
  path, not against itself.
- **The question/instruction rule** was initially too strict (it required a
  trailing `?` from instruction steps too); the code was right and the assertion
  was corrected.

Other checks:

| Check | Result |
| --- | --- |
| `npm run test` | exit 0 — 540 tests, 540 pass |
| `npm run lint` | exit 0 — 0 findings |
| `npm run build` | exit 0 — compiled, TypeScript clean, `/troubleshoot` statically prerendered |
| `GET /troubleshoot` | 200, all five category chips, 24 start actions, all form fields, safety block |
| `GET /` | 200, the Troubleshooting card is now a link and no longer says "coming soon" |

---

## 9. Known limitations

1. **No browser was used.** The flow, the branching, Back and Restart are covered
   by pure-function tests and by rendering the components; nothing was clicked in
   a real DOM. The responsive layout and the dark theme are reviewed statically,
   not seen.
2. **The rule base is not exhaustive.** 24 faults cover the requested list, but a
   symptom outside it returns "the rules cannot identify this fault" — which is
   the honest answer, not a gap to paper over.
3. **Matching is keyword scoring, not classification.** A description using
   different vocabulary ("it won't light up") may fall below the confidence
   threshold. The form says so and offers the closest faults.
4. **Flows are shallow by design.** Two to five checks, because a laboratory
   diagnosis has to be finishable at the bench. A fault with several independent
   causes may need the student to run the flow again after a fix.
5. **No numeric simulation.** The module reads the student's readings and compares
   them, but it does not model the circuit: that is what the Circuit Explainer's
   solvers and the calculator are for.
6. **No session history.** Nothing is stored, so a diagnosis is not saved between
   visits. There is no fake "saved cases" feature.
7. **The AI layer is not wired.** The data shapes are ready for a future
   retrieval-augmented layer to add causes to a flow, but no such layer exists and
   nothing in the UI claims one does.
8. **Not a substitute for supervision.** Every safety instruction is generic to a
   low-voltage bench; the module cannot see the student's circuit.
