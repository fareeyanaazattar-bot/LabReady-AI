# Phase 3E — AI Lab Assistant

**Status: complete.** A working question-answering module at `/assistant` that
retrieves from this project's own content and computes with its own calculator
engine.

**No language model is connected, and none is claimed.** No key is read, no
request leaves the machine, and no Adaption credit is spent. The interface says
so in the conversation header, in every answer, and on the page itself.

---

## 1. What was actually built

| Capability | State | Where the content comes from |
| --- | --- | --- |
| Concept explanation | Working | Viva answers, circuit summaries and formulas, experiment objectives |
| Experiment support | Working | `lib/experiments` — objectives, apparatus, procedure, precautions |
| Circuit help | Working | `lib/circuits` — components, working steps, formula, assumptions |
| Calculation support | Working | `lib/calc` — the same `spec.solve` the calculator page calls |
| Viva preparation | Working | `lib/viva` — question, answer, formula, difficulty, topic |
| Troubleshooting support | Working | `lib/troubleshoot` — ranked causes, first check, safety line |
| Honest refusal | Working | When nothing clears the retrieval threshold |
| Follow-ups | Working | "Another one" pages the same viva search; "explain more" expands |
| Conversation history | Working | In-memory for the session; nothing is persisted |
| Clear conversation | Working | Resets the transcript |
| Suggested prompts | Working | Seven questions, each covered by the suite |

### What it deliberately does **not** do

- It does not generate prose. Every sentence a student reads exists in
  `lib/experiments`, `lib/circuits`, `lib/viva` or `lib/troubleshoot`, or is one
  of this module's own fixed connective sentences.
- It does not compute anything itself. Arithmetic is `lib/calc`.
- It does not fake a delay, a typing indicator or a spinner. `answerQuestion` is
  synchronous, so the answer exists by the time the function returns and there
  is no loading state to show. Adding one would be a fabricated wait.
- It does not persist a conversation, remember a student, or learn from use.

---

## 2. Architecture

```
lib/assistant/
  types.ts       Answer shapes: blocks, sources, topic, message
  text.ts        Normalisation, tokenising, stop words
  quantities.ts  Number + unit → SI quantity; target detection
  intent.ts      What is being asked for, and in which order that is decided
  calculate.ts   Which calculator, fed with which SI values
  retrieve.ts    Scoring over the four catalogues
  answer.ts      Composition: catalogue records → answer blocks
  provider.ts    The seam a live model will be connected through
  index.ts       Public surface
```

The split is the point of the phase. Intent identification, retrieval, answer
construction and provider selection are four separate files with no React in
any of them, so each is covered by a pure-function suite.

```
components/assistant/
  assistant-chat.tsx    Conversation state, scroll, clear
  message-bubble.tsx    One turn: user bubble or answer panel
  answer-blocks.tsx     One renderer per block kind
  composer.tsx          Textarea, Enter/Shift+Enter, empty-input refusal
  suggested-prompts.tsx The welcome state's prompts
app/assistant/page.tsx  Static route
```

### Why the provider is resolved inside the client component

`AssistantProvider` carries an `answer` function. A function cannot cross the
server → client boundary, and passing one made `next build` fail to prerender
`/assistant`. The chat therefore calls `resolveProvider()` itself and the page
passes only serialisable props. The seam survives; the boundary is respected.

---

## 3. How retrieval works

Every catalogue is projected to `{ title, keywords, body }` and scored against
the student's meaningful words:

| Hit | Weight |
| --- | --- |
| The word is in the record's title or topic | 4 |
| The word is in its keywords | 3 |
| The word is anywhere in its body | 1 |

A record needs **4** to be presented as an answer (`CONFIDENT_SCORE`). One body
hit is a coincidence; one title hit is the subject. Below the threshold the
assistant says the knowledge base does not cover the question — it never
substitutes the highest-scoring record for a real match.

Scoring is deliberately crude and explainable. A student who gets a poor answer
can see why: the words they used are not in the text they wanted.

No prose is copied into `lib/assistant`. Rename a circuit in `lib/circuits` and
the assistant follows it the same day.

---

## 4. How intent is decided

The order in `detectIntent` is the design:

1. **Two measured quantities → calculation**, whatever else the sentence says.
   "Explain the current when voltage is 12 V and resistance is 1 kΩ" wants a
   number.
2. **Fault phrasing → troubleshooting**, before concept. "Why is my LED not
   glowing" is not a request for the physics of a PN junction. The markers are
   specific symptoms, so "what is not a linear device" stays a concept question.
3. **Module nouns, most specific first**: viva → experiment → circuit.
4. **Anything else with content words → concept**, and retrieval decides whether
   it can be answered.
5. **No content words at all → unsupported.**

A calculation needs two quantities, and either two different kinds, two
resistors, or an explicit verb ("calculate", "find", "solve"). Without that
third clause, "calculate with 10 V and 5 V" fell through to a concept answer
that wrongly claimed the topic was not covered; with it, the student is told
what was read and what is missing.

### Units

`quantities.ts` reads a number followed by a unit. The lookup is **case
sensitive first**, because `MΩ` and `mΩ` differ by a factor of a billion and
lowercasing everything would silently turn 2.2 MΩ into 2.2 mΩ. Spelled-out
names (`volts`, `kiloohm`, `microfarads`) and the shorthand an engineer writes on
a parts list (`10 k`, `2.2 M`, `100 R`) are accepted.

A bare number is **not** assumed. "100 and 220 ohms" yields one quantity, and the
answer says so — guessing that the 100 was also an ohm would be inventing an
input, and an invented input is an invented answer.

---

## 5. How calculations work

`calculate.ts` builds one candidate plan per calculator from the quantities
present, ranks them by how many quantities each consumes, and runs the winner
through `spec.solve(values, options)` — the same call the calculator page makes.

Consequences that are checked by the suite rather than asserted here:

- Two questions with different inputs produce different answers.
- Each answer equals a direct call to `CALCULATORS` with the same SI values.
- An engine refusal (`"Resistance must be greater than 0 Ω"`) is shown verbatim.
- A prefixed unit is scaled before the engine sees it (1 kΩ arrives as 1000).

The headline value is the engine's own `primary`, unless the student named a
different quantity that the engine also produced — asking for the power when
voltage and current were given leads with the power.

---

## 6. Safety

- Any calculation involving a capacitor carries a stored-energy warning: discharge
  through a resistor and confirm 0 V before touching the circuit.
- Any question containing a voltage above 50 V carries a hazard warning.
- Troubleshooting answers carry the flow's own safety line and state that no
  cause is confirmed until the student's answers establish it.
- The page footer states that the assistant is not a substitute for laboratory
  supervision and that a circuit cannot be judged safe from a description.
- No answer gives an instruction to touch a live conductor. The connection
  guidance that does exist is the written procedure in the Experiment Guide,
  which already opens with isolation.

---

## 7. Limitations

1. **It is retrieval, not understanding.** A question phrased with vocabulary the
   catalogues do not use will miss. The threshold then produces a refusal rather
   than a wrong answer, which is the intended failure mode but still a failure.
2. **Fault detection keys on phrasing.** A description with no symptom marker
   ("my zener sits at 3 V but should be 5 V") is classified as a concept question
   and will not find the diagnostic flow. The Troubleshooting Assistant's own
   describe-it-yourself matcher is the better entry point for that, and the
   assistant links there.
3. **The six calculators, not a calculator.** A question needing a formula that
   is not in `lib/calc` (impedance, resonance, gain in dB) is not calculated.
4. **No persistence.** Reloading the page starts a new conversation.
5. **The catalogues ship to the browser.** The assistant imports all four, so
   `/assistant` carries the experiment, circuit, viva and troubleshooting data.
   That is what makes it work offline with no request per question; a remote
   provider would move this server-side.
6. **No DOM.** Nothing was typed or clicked in a real browser. The components are
   rendered with `react-dom/server` and the state machine is covered by reading
   the code and by the pure suites.
7. **Follow-ups are narrow.** "Another one" pages a viva search and "explain more"
   expands the previous topic; other continuations are treated as new questions.

---

## 8. Future AI integration

`provider.ts` defines the interface a real provider must satisfy. What it would
need:

1. Run **server-side**, in a route handler, so the key never reaches the browser.
   `lib/assistant` reads no environment variable today.
2. Return the same `AssistantAnswer` shape with the same block kinds. The UI is
   written against the shape, not the implementation.
3. Keep the calculator branch deterministic. A model may explain; the number must
   still come from `lib/calc`.
4. Report `live: true` with a matching `provenance` line, so the interface stops
   saying "Knowledge base" and starts saying "Live model".

There is no toggle, no stub route and no unused key variable. A switch that
changes nothing would be exactly the fake integration this phase was told not to
build.

---

## 9. Tests

| Suite | Assertions | Covers |
| --- | --- | --- |
| `tests/assistant/intent.test.ts` | 20 | The seven brief questions, ordering rules, follow-up detection |
| `tests/assistant/quantities.test.ts` | 15 | Every SI prefix, `MΩ` vs `mΩ`, spelled-out units, refusals |
| `tests/assistant/calculate.test.ts` | 17 | Engine reuse, plan selection, refusals, primary choice |
| `tests/assistant/answer.test.ts` | 37 | All six capabilities end to end, provenance, refusals, safety |
| `tests/react/assistant-views.test.tsx` | 21 | Chat shell, composer, message rendering, block rendering |

Total for the phase: **110 assertions** (540 → 650). Whole project: **650
assertions, 650 passing, 0 failing** across 116 suites.

Run:

```bash
npm test        # 650 assertions
npm run lint    # 0 findings
npm run build   # /assistant prerendered as static content
```

The suite caught three real defects during development, each fixed in the source
rather than in the assertion:

1. `MΩ`/`mΩ` would have collided under a lowercase-only unit lookup.
2. "Another one" with no previous answer reached retrieval, where the word "one"
   matched an unrelated viva topic. It now asks which part to expand.
3. "Calculate with 10 V and 5 V" was classified as a concept question and
   answered "not covered", instead of saying which quantities were read and what
   was missing.

---

## 10. Content accuracy

Every answer is a projection of content that was already reviewed in Phases 3A–3D:

- 10 experiments, 13 circuits, 83 viva questions, 24 troubleshooting flows.
- 6 calculators whose arithmetic has its own suite and its own audit
  (`docs/CALCULATOR-AUDIT.md`).

The assistant adds no engineering claims of its own. Where it adds a sentence, it
is about provenance or safety, not about electronics.
