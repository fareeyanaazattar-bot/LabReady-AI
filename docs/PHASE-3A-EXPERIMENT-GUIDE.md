# Phase 3A — Experiment Guide

The second working module in LabReady AI, after the electrical calculator.

Ten laboratory experiments, each with objectives, apparatus, theory, a wiring
list, a linked schematic when the circuit catalogue contains an exact match, a
numbered procedure, formulas with defined variables, a worked example
explicitly labelled illustrative, empty observation tables for the student's own
readings, precautions, and viva questions with hidden answers.

Nothing here calls a model. There is no API route, no key, and no network
request: the module is static content plus local React state, and it works
identically offline.

---

## 1. What was built

| Capability | State | Where |
| --- | --- | --- |
| Experiment catalogue, search and subject filter | Working | `/experiments`, `components/experiments/experiment-browser.tsx` |
| Ten experiment detail pages | Working, statically prerendered | `/experiments/[slug]` |
| Section navigation within an experiment | Working (anchor rail + heading links) | `components/experiments/experiment-detail.tsx` |
| Aim and prominent circuit section | Working; uses the shared circuit catalogue and shows an explicit missing state | `experiment-detail.tsx`, `lib/experiments/circuit-links.ts` |
| Collapsible theory sections | Working (native `<details>`, open by default) | `experiment-detail.tsx` |
| Collapsible viva answers | Working (native `<details>`, closed by default) | `components/experiments/viva-list.tsx` |
| Editable observation tables with reset | Working (in-memory state) | `components/experiments/observation-table.tsx` |
| Print / save as PDF | Working (`window.print()` + print stylesheet) | `components/experiments/print-button.tsx`, `app/globals.css` |
| Sidebar and dashboard entry | Working — the module is now a link, not a "Soon" row | `lib/nav.ts` |
| Deep links | Working — unknown slug returns 404 | `app/experiments/[slug]/page.tsx` |

Every route is statically prerendered: `generateStaticParams` enumerates the ten
slugs at build time, so each experiment is a static page and an unknown slug is a
genuine 404 rather than an empty template.

---

## 2. Experiments included

**Electronics**

1. PN Junction Diode Characteristics — `pn-junction-diode`
2. Zener Diode Characteristics and Voltage Regulation — `zener-diode`
3. Half-Wave and Full-Wave Rectifiers — `rectifiers`
4. BJT Common Emitter Characteristics — `bjt-common-emitter`
5. Op-Amp Inverting and Non-Inverting Amplifiers — `opamp-amplifiers`

**Electrical engineering**

6. Verification of Kirchhoff's Laws — `kirchhoff-laws`
7. Verification of Thevenin's Theorem — `thevenin-theorem`
8. Verification of Norton's Theorem — `norton-theorem`
9. RC Circuit Transient Response — `rc-transient-response`
10. Series and Parallel Resonance — `rlc-resonance`

This is a curated teaching set. It is **not** a claim to match any particular
college syllabus, and the catalogue page says so.

---

## 3. How the content is structured

Content is data, not JSX. Adding an eleventh experiment means adding one object
to `lib/experiments/electronics.ts` or `lib/experiments/electrical.ts` — no
route, component or test needs to change.

```
lib/experiments/
├── types.ts        the content model (Experiment, ObservationTable, VivaItem, …)
├── electronics.ts  five electronics experiments
├── electrical.ts   five electrical experiments
└── index.ts        the catalogue: EXPERIMENTS, EXPERIMENT_SUMMARIES,
                    getExperiment, filterExperiments, categoryCounts, CATEGORIES
```

The `Experiment` type enforces the shape the detail page renders: `objectives`,
`apparatus`, `theory`, `setup` (connections + pre-power checks), `procedure`,
`formulas` (with a unit for every variable), `example`, `observations` (an array
— the diode needs a forward and a reverse table), `result`, `precautions`,
`viva`, and `contentNotes`.

`contentNotes` is where content honesty lives: each experiment states what a
subject reviewer should confirm — datasheet figures that vary by part, typical
values that are not constants, approximations that break down at low Q. Those
notes are rendered at the bottom of each page rather than kept in a private
comment.

---

## 4. Search and filtering

`filterExperiments(query, category)` in `lib/experiments/index.ts` is a pure
function, so the behaviour that is tested is exactly the behaviour the UI runs.

- The query is lowercased and split on whitespace. **Every** term must appear
  somewhere in the experiment's title, summary, category, level or keywords —
  so `diode reverse` narrows to the diode experiments instead of returning
  everything containing "diode".
- An empty query returns the whole category, which is what the empty state shows.
- The category chips filter on `experiments.category`, and carry real counts
  from `categoryCounts()`.
- A query that matches nothing shows an empty state with a "Clear filters"
  button — not a blank page and not a fake result.

The catalogue is prerendered with the full list in the first response, so search
runs on the client with no request and no loading state.

---

## 5. Observation tables

Each table ships **empty**. Every cell is a text input labelled
`Row 3, Forward voltage in V`, so a screen reader announces the column and the
unit for every cell. The "Reset" button is disabled until something is typed,
and the header shows a live count of filled cells.

Values live in component state only:

- **They are not persisted.** Navigating away or reloading clears them.
- **They are not uploaded.** There is no API route and no backend.
- Nothing is computed into the table. The `R_f = V_f / I_f` column is for the
  student to work out; the app does not fill it in.

That is a deliberate limit, not an oversight. The app has no account and no
storage, so persisting readings would be a promise it could not keep across
devices or sessions. The limitation is stated in the UI itself, under every
table.

---

## 6. Viva preparation

Questions and answers are written and reviewed content. Answers sit behind
native `<details>` elements, which means:

- revealing an answer needs no JavaScript,
- the keyboard and screen reader behaviour is the browser's own,
- and the print stylesheet forces every answer open, so a printed guide is
  complete rather than full of closed disclosures.

A footnote under the list states that answers are content, not generated at
runtime.

---

## 7. Printing

`window.print()` plus a `@media print` block in `app/globals.css`:

- `[data-print="hide"]` removes the sidebar, the floating top bar, the section
  rail and the content-review notes.
- Closed `<details>` are forced open so viva answers print.
- Shadows are removed and table rows, list items and sections avoid page breaks.

The browser's own "Save as PDF" destination is the export path. No export
library was added.

---

## 8. Testing

| Check | Command | Result |
| --- | --- | --- |
| Test suite | `npm run test` | **exit 0** — 212 tests, 42 suites, **212 pass, 0 fail** (56 new for this module) |
| Lint | `npm run lint` | **exit 0** — 0 findings |
| Production build | `npm run build` | **exit 0** — compiled in 3.3 s, TypeScript in 10.9 s, all ten experiment routes statically prerendered |
| Live routes | `curl` | `/experiments` 200, `/experiments/zener-diode` 200, `/experiments/no-such-experiment` **404**, `/` 200, `/calculator` 200 |
| Rendered-HTML audit | throwaway script, 53 checks | **53 passed, 0 failed** — every slug linked, all eleven section anchors present, observation inputs empty, print control present, sidebar link live, all six calculators still offered |

### What the new tests cover

`tests/experiments/catalogue.test.ts` (content + search):

- structure: ten experiments, five per category, unique kebab-case slugs, every
  section present with a minimum size, no duplicate viva questions, unique
  observation column keys, a unit on every formula variable;
- search: empty query, title match, keyword match that is not in the title,
  case-insensitivity, multi-word AND behaviour, no-match, category filter,
  combined filter, extra whitespace;
- **worked-example arithmetic**: the numbers printed in each example are
  recomputed independently and compared with the text the student reads. For
  Thevenin, the load voltage is computed twice — from the equivalent circuit and
  from the original network by series-parallel reduction — and the two must
  agree to nine decimal places. For RLC, bandwidth is checked via both `f₀/Q`
  and `R/(2πL)`.

`tests/react/experiment-views.test.tsx` (rendered components):

- the catalogue renders all ten titles, ten detail links, the labelled search
  field, the subject filter, exactly one pressed chip, and no empty state;
- the observation table renders one input per cell with an accessible name, all
  empty, with Reset disabled;
- the viva list renders one `<details>` per question with answers present in the
  markup;
- the detail page renders all eleven section anchors, apparatus with
  specifications, every formula with its variables, and states that no result is
  claimed.

---

## 9. Known limitations

1. **No DOM is installed, so interaction is untested.** Typing into a cell,
   pressing Reset, collapsing a theory section and revealing a viva answer are
   verified by reading the code and by the fact that the controls are native
   `<details>` and `<button>` elements — not by clicking. Adding `jsdom`,
   `@testing-library/react` and `@testing-library/user-event` would close this;
   no dependency was added in this phase.
2. **No browser was used for visual verification.** Responsive behaviour, dark
   theme and the print layout were reviewed statically and by build, not seen
   rendered. Those need a human eye at desktop, tablet and phone widths.
3. **Two experiments have no verified matching schematic.** The common-emitter
   characteristics procedure varies both supplies, while the available circuit
   is fixed-bias; the resonance circuit has no matching model. Both pages show a
   missing-diagram state and retain their written connections rather than
   substituting an unrelated drawing.
4. **Observations are not persisted** (§5).
5. **The catalogue is not syllabus-mapped.** Ten experiments cover the common
   core; a college with a different list will not find an exact match.
6. **Content review is pending for a subject specialist.** Each page carries its
   own `contentNotes` naming exactly what to confirm — device ratings, typical
   values, and approximations.
7. **Search is client-side over ten items.** Fine at this size; if the catalogue
   grows to hundreds, this moves to the server.
8. **No dark-mode-specific tuning of the observation table** beyond the shared
   tokens — the inputs inherit `--lr-field-line`, which clears 3:1 in both
   themes, but the table has not been visually checked in dark mode.

---

## 10. Local preview

```bash
npm run dev
```

- Catalogue — <http://localhost:3000/experiments>
- Example detail — <http://localhost:3000/experiments/zener-diode>
- Deep link to the RC experiment — <http://localhost:3000/experiments/rc-transient-response>
- Unknown slug, which must 404 — <http://localhost:3000/experiments/nope>

Try: type `resonance` in the search box; click the "Electrical engineering" chip;
open a viva answer; type into an observation cell and press Reset; press
**Print guide** and choose "Save as PDF".

No environment variable is needed for any of this.
