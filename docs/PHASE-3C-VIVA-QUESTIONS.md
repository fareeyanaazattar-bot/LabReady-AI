# Phase 3C — Viva Questions

**Status:** complete. The module is built, tested and running offline.

Route: `/viva` — statically prerendered. No API route, no key, no model call, no
credit spend. Nothing is committed or deployed.

---

## 1. What was built

A question bank and a self-marked practice session, working from one catalogue.

| Feature | State | Where |
| --- | --- | --- |
| 83 questions across 4 subjects and 24 topics | Working | `lib/viva/` |
| Search over question, answer, formula, example, topic and keywords | Working | `filterQuestions` |
| Filter by subject, topic and difficulty | Working | `filterQuestions` |
| Answer reveal / hide | Working | `components/viva/question-card.tsx` |
| Previous / Next / Random navigation | Working | `components/viva/question-browser.tsx` |
| Bookmarks, kept in this browser | Working | `lib/viva/bookmarks.ts` |
| Saved-only filter | Working | `question-browser.tsx` |
| Practice session: scope → difficulty → count → one at a time → self-mark | Working | `components/viva/practice-*.tsx` |
| Session summary with real counts | Working | `summariseSession`, `practice-summary.tsx` |
| Empty states and search feedback | Working | both browsers |
| Light and dark themes | Working | existing token system, no new colours |

Not built, and not claimed: automatic marking, speech recognition, answer
history, accounts, and any AI generation. See §6.

---

## 2. Content structure

Content is data, never JSX. Adding a question is adding one object to one of
four subject modules — no route, component or test has to change.

```
lib/viva/
  types.ts               VivaQuestion, SessionRecord, SessionSummary, SubjectTopic
  basic-electrical.ts    24 questions, 7 topics
  electronic-devices.ts  23 questions, 6 topics
  analog-digital.ts      21 questions, 6 topics
  measurements.ts        15 questions, 5 topics
  index.ts               SUBJECTS, QUESTIONS, filtering, selection, session maths,
                         bookmark parsing
  bookmarks.ts           useSyncExternalStore store over localStorage
```

Each question carries: `id` (stable, also the bookmark key), `subject`, `topic`,
`difficulty` (Easy / Medium / Hard), `question`, `answer`, optional `formula`,
optional `example`, and `keywords`.

| Subject | Topics | Questions |
| --- | --- | --- |
| Basic Electrical Engineering | 7 | 24 |
| Electronic Devices and Circuits | 6 | 23 |
| Analog and Digital Electronics | 6 | 21 |
| Electrical Measurements | 5 | 15 |
| **Total** | **24** | **83** |

Difficulty spread is enforced per subject, so no subject is all easy.

**Content rules the suite enforces**

- A question's topic must be one its own subject declares — a question cannot
  drift into a filter that does not exist.
- Every declared topic has at least three questions.
- Ids are unique and kebab-case.
- No two questions share the same opening 40 characters, and no question is a
  substring of another. This is the anti-padding rule from the brief: the bank
  may not be inflated by rewording.
- Every answer is over 60 characters and every prompt is a complete sentence
  ending in `?` or `.` — a viva prompt is either a question ("What is a virtual
  short?") or an instruction ("State Ohm's law."), and both are legitimate.

**Accuracy.** Every number quoted in an answer is recomputed independently in
`tests/viva/bank.test.ts` and compared against the string a student reads — 33
such checks, covering Ohm's law and power, resistivity, internal resistance,
Thevenin and Norton equivalents, superposition (including why power is not
additive), RC and RL time constants, the 63.2 % point, diode static and dynamic
resistance, the Zener series resistor, rectifier ripple, β = α/(1−α), the Early
voltage, the emitter bypass capacitor, op-amp gains, slew rate, mod-10 flip-flop
count, multiplexer select lines, binary/hex conversion, the 8-bit two's
complement range, galvanometer shunts, voltmeter loading, Wheatstone bridge
balance, four-terminal measurement, and limiting error.

---

## 3. How search and filtering work

`filterQuestions({ query, subject, topic, difficulty })` is pure and synchronous.

- The query is lowercased and split on whitespace; **every** word must appear
  somewhere in the question, its answer, its topic, its subject label, its
  formula, its example or its keywords. So `zener temperature` narrows to the
  temperature-coefficient question rather than everything mentioning either word.
- Subject, topic and difficulty filters are ANDed with the query.
- An empty query with all filters at "all" returns the whole bank.

The UI calls this same function, so what the suite covers is what the page does.
Subject chips show live counts derived from the catalogue, never a hardcoded
number.

Searching the **answer** text is deliberate: a student who remembers a phrase
but not the topic still finds the question.

---

## 4. Practice mode

1. **Scope** — subject, topic and difficulty, with the pool size shown before
   starting.
2. **Count** — 5, 10, 15 or 20, clamped to the pool. A pool of 3 asks 3; it does
   not repeat questions to reach 20, and the line above the button says so.
3. **Session** — one question at a time, with a position (`Question 2 of 10`) and
   a progress bar. The answer stays hidden until revealed; the three mark buttons
   are disabled until then, which enforces the attempt-first order.
4. **Self-mark** — Correct / Partially correct / Need practice.
5. **Summary** — attempted count, each mark's count, the percentage of attempted
   questions marked correct, and the list of questions with the mark given.

Selection is Fisher–Yates with the randomness injected, so a test can pin it:
`selectQuestions(pool, count, seeded(7))` is deterministic. No question can
appear twice in a session.

The summary is arithmetic on the student's own marks — `summariseSession`. An
empty session reports "Session ended before any question" rather than a
misleading 0 %.

---

## 5. Tests performed and their results

| Check | Command | Result |
| --- | --- | --- |
| Full suite | `npm test` | **exit 0 — 468 tests, 77 suites, 468 pass, 0 fail** |
| Lint | `npm run lint` | **exit 0 — 0 findings** |
| Production build | `npm run build` | **exit 0 — compiled in 2.4 s, TypeScript 9.9 s, `/viva` static** |
| Route | `curl http://localhost:3000/viva` | **200**, 189 KB |
| Visible markup | one-off check (deleted) | all 83 questions rendered; **no answer in the rendered markup before reveal** |
| Sidebar | same check | `/viva` is a real link and the row no longer says "Soon" |

New suites: `tests/viva/bank.test.ts` (structure, anti-padding, search, filters,
selection, summary arithmetic, bookmark parsing, 33 numeric checks) and
`tests/react/viva-views.test.tsx` (question card in both disclosure states, the
browser's filters and navigation, practice setup, session and summary).

The suite grew from 156 assertions at the end of Phase 1.2 to **468** now; the
calculator, experiment and circuit suites are unchanged and still pass.

---

## 6. Known limitations

1. **The React layer is rendered, not driven.** No DOM implementation is
   installed, so `tests/react/viva-views.test.tsx` uses `renderToStaticMarkup`:
   it asserts the prop → JSX mapping, including both states of the answer
   disclosure, but nothing types in the search box or presses Next. The pure
   functions behind every control are covered directly.
2. **No browser was used.** Responsive behaviour and dark mode are implemented
   with the existing tokens and grid classes but have not been seen rendered.
3. **Bookmarks are browser-local.** `localStorage` under
   `labready.viva.bookmarks`. They do not follow a student to another device,
   they vanish if site data is cleared, and they are not an account feature. The
   UI says this next to the Save button and in the empty state.
4. **Answers are in the client payload.** The bank is passed to a client
   component so filtering, revealing and sessions work offline with no request.
   Hiding an answer is a study affordance, not access control: anyone reading the
   page source can find it. This is a revision tool, not a secure examination.
5. **No speech, no marking.** The brief forbids pretending otherwise, so the
   session states plainly that nothing is evaluated automatically.
6. **Nothing is stored from a session.** No history, no progress tracking, no
   "questions attempted" across visits. Deliberate: there is no account, so a
   stored streak would be a fiction.
7. **Content is curated, not syllabus-verified.** The questions follow standard
   undergraduate treatment of each topic, but they are not aligned to any
   university's official question bank and no such claim is made.
8. **No AI integration.** The module is structured so a later phase can add one
   (content is data, answers are addressed by id), but no provider is wired and
   none is required.
