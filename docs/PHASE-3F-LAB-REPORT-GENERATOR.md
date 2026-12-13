# Phase 3F — Lab Report Generator

**Status: complete.** A working report editor at `/report`, built from the
Experiment Guide's own content and the tested calculator engine. No language
model is involved, no key is read, and nothing leaves the browser.

---

## 1. What is implemented

| Feature | State | Where |
| --- | --- | --- |
| Experiment selection (search + category) | Working | `components/report/experiment-picker.tsx` |
| Blank custom report | Working | `lib/report/draft.ts` — `createBlankDraft` |
| Reference sections filled from the guide | Working | `lib/report/draft.ts` — `sectionsFromExperiment` |
| Editable sections, optional ones removable | Working | `components/report/section-editor.tsx` |
| Student details, all optional | Working | `components/report/student-details-form.tsx` |
| Observation table builder (rows, columns, units) | Working | `components/report/observation-builder.tsx` |
| Calculation editor, own working | Working | `components/report/calculation-editor.tsx` |
| Engine calculation (six calculators) | Working | `lib/report/calc-bridge.ts` |
| Live preview | Working | `components/report/report-preview.tsx` |
| Print / Save as PDF | Working | `window.print()` + print rules in `app/globals.css` |
| Copy as plain text | Working | `reportToText` + `navigator.clipboard` |
| Drafts saved in the browser | Working | `lib/report/storage.ts` |
| Reset with confirmation | Working | `components/report/report-workspace.tsx` |
| DOCX export | **Not implemented** | see §7 |

---

## 2. Report structure

Thirteen elements, in the order a laboratory record uses:

1. Experiment title (editable)
2. Student details — name, USN/registration, branch, semester, subject, date,
   experiment number. **Every field is optional**; nothing blocks an export.
3. Aim
4. Required apparatus
5. Theory
6. Circuit diagram and setup
7. Procedure
8. Observation table
9. Calculations
10. Result
11. Precautions
12. Conclusion

The order lives in one constant, `PRINT_ORDER` in `lib/report/draft.ts`. The
preview and the plain-text export both walk it, so the two cannot drift.

Sections 3–7 and 10–11 are *reference* sections when an experiment was chosen:
they carry `source: "reference"` and print a note saying they came from the
Experiment Guide. Editing one flips it to *edited reference* rather than
pretending the student wrote it. The conclusion is always the student's own.

**Why the structure is not identical for every experiment.** The section list is
fixed, but each section's content is not: the diode experiment's theory, wiring
list and observation columns are the diode's, and the resonance experiment's are
its own. The observation table's columns come from the experiment's own
`observations[0]`, so a rectifier report starts with input/output voltage columns
and a BJT report starts with V_BE, I_B, I_C. Nothing is forced into a shared
shape.

---

## 3. Experiment data reuse

There is no second copy of any experiment text. `createDraftFromExperiment`
translates the catalogue's structured experiment into editable prose once, at
the moment the student picks it:

| Report section | Source in `lib/experiments` |
| --- | --- |
| Aim | `objectives` |
| Required apparatus | `apparatus` (name + specification) |
| Theory | `theory[].paragraphs` |
| Circuit diagram and setup | `setup.intro`, `setup.connections`, `setup.checks` |
| Procedure | `procedure`, numbered |
| Result | `result` |
| Precautions | `precautions` |
| Observation columns | `observations[0].columns`, `observations[0].rows` |

A correction to an experiment in the guide therefore reaches every new report
written from it. Reports already saved keep the text they were given — a draft
is a document, not a live view.

---

## 4. Observation table behaviour

- **Rows:** add and remove. The last row cannot be removed, because a table with
  no rows has nowhere to write.
- **Columns:** add (label + unit), rename, change unit, mark numeric or not, and
  remove. The last column cannot be removed.
- **Values** are kept per cell, keyed by column id, so renaming a column or
  adding a row never disturbs a reading already typed.
- **Numeric validation** flags a value that is not a number in a numeric column
  and never blocks it: `2.5 to 3.0` is a legitimate record-book entry. Empty
  cells are silent — not measuring a point is not an error.
- **Nothing is pre-filled.** The table ships empty, there is no sample row, and
  there is no "fill with example" control. A printed report cannot contain a
  reading the student did not take.
- **Clear** blanks every reading but keeps the table's shape.

---

## 5. Calculations

Two kinds of line, kept visibly distinct:

**Your working.** Three free-text fields per line — formula, substitution,
result — because a lab record is written by hand and not every calculation is
one of the six tools.

**Engine working.** Choose a calculator, type values with their units, press
*Run and add*. `lib/report/calc-bridge.ts` calls `coerceFormValues` and
`spec.solve` — the same functions the Electrical Calculator page calls — and
inserts the engine's own `steps` as calculation lines marked
`source: "engine"` with the calculator's name. They print with a **computed**
badge and a line saying they are worked examples, not measurements.

The experiment's reference formulas are available above the editor, collapsed,
labelled *reference only*.

---

## 6. Export

| Format | How | Notes |
| --- | --- | --- |
| **Print / PDF** | `window.print()` | The only reliable PDF path in this stack. The browser's dialog offers *Save as PDF* everywhere. |
| **Plain text** | `navigator.clipboard.writeText(reportToText(draft))` | Walks `PRINT_ORDER`; empty cells print as `—`. Reports honestly if the clipboard is refused. |
| **DOCX** | **Not implemented** | See §7. |

The print stylesheet in `app/globals.css` does the work: the toolbar and the
editor column carry `data-print="hide"` and disappear; the preview carries
`data-print="report-sheet"` and is released from the two-column grid to the full
page width. Observation-table headings repeat on every page
(`thead { display: table-header-group }`) and rows never split across a page
break (`tbody tr { break-inside: avoid }`).

Because the preview *is* the export — one component, one data object — there is
no way for the printed report to differ from what was on screen.

---

## 7. Persistence and its limits

Drafts are saved to `localStorage` under `labready:reports:v1`, through the same
`useSyncExternalStore` store pattern as the theme toggle and the viva bookmarks.

- **Saved:** the whole draft — title, details, sections, observation table,
  calculations.
- **Reopened:** from *Saved drafts* in the toolbar; newest first.
- **Deleted:** per draft, from the same list.
- **Survives a refresh:** yes, that is the point of the store.

The limits, stated in the interface rather than only here:

1. Drafts live in **this browser on this device**. They are not synchronised,
   not uploaded, and not an account.
2. Clearing site data deletes them.
3. Private browsing may refuse storage. The draft still works for the visit and
   the save message says it could not be stored.
4. A saved draft is a snapshot. Later corrections to the Experiment Guide do not
   rewrite it.

**Why the id is minted late.** Next.js refuses to prerender a client component
that reads `Date.now()`, so the unsaved draft carries a placeholder id and the
real, timestamped id is minted on the first save. That is also why `newId` is
counter-based rather than time-based.

**What is not collected.** No email, no phone number, no account. The student
details are exactly the seven fields a lab record prints, and every one of them
can be left blank.

---

## 8. Tests

`npm test` — **744 assertions, 132 suites, 744 pass, 0 fail** (was 650 before
this phase; 94 added).

New suites:

- `tests/report/draft.test.ts` — 58 assertions over the model: draft creation
  from every experiment in the catalogue, section editing and removal, student
  validation, row/column operations, numeric validation, the engine bridge,
  serialisation round-trips (including `µ`, `Ω`, `×10⁻³` and a 120-row table),
  corrupt-storage recovery, and the printed text.
- `tests/react/report-views.test.tsx` — 36 assertions over the rendered
  components: the preview, section editor, student form, observation builder,
  calculation editor, experiment picker and the workspace shell.

Three defects the suite found during development, all fixed:

1. **Semester validation reported the wrong problem.** `four` tripped the
   two-character length limit and printed "Keep this under 2 characters" instead
   of "Semester is a number". Semester now has its own check.
2. **The engine summary was compared against the wrong step.** The RC timing
   headline is `τ`, not the last line of working (`t₉₉`). The assertion was
   wrong, not the engine.
3. **`Date.now()` in the render path** broke `next build` for `/report`. Fixed
   by the late id described in §7 — caught by the build, not by the tests.

What the tests do **not** cover: typing, clicking, printing and reopening a
draft in a real browser. No DOM implementation is installed in this project (see
`docs/PHASE-1-AUDIT.md` §10.3), so interaction is covered by the pure functions
the components call, and the rest needs a human with a browser.

---

## 9. Known limitations

1. **No DOCX.** A faithful `.docx` writer is a real dependency or a hand-built
   OOXML package; neither was justified here. Print-to-PDF produces a better
   document than a half-built one.
2. **No diagram image.** The setup section carries the wiring list, not a
   schematic. The Experiment Guide has no diagram either (by design — a wrong
   schematic is worse than none), and the Circuit Explainer's SVG is not mapped
   to experiment slugs, so nothing is embedded rather than something guessed.
3. **One observation table per report.** Experiments with several measurement
   tables (forward and reverse diode sweeps, rectifier configurations) produce
   one table in the report; the student can add columns to cover the second set
   but cannot add a second table.
4. **The engine calculation does not record its inputs.** The report keeps the
   formula, substitution and result lines; it does not keep the form values that
   produced them, so reopening a draft cannot re-run the calculation.
5. **No live preview pagination.** Page breaks are the browser's business; the
   preview shows one continuous sheet.
6. **Interaction untested in a DOM** — see §8.
7. **Drafts are per browser**, with no export/import of the draft itself (the
   PDF and the copied text are the portable forms).
8. **`/report` is prerendered static**, so the first paint shows a blank report
   and saved drafts appear once the client store reads `localStorage`. That is
   the same one-frame behaviour as the viva bookmarks.
