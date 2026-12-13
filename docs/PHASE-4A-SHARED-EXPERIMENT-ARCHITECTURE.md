# Phase 4A — Shared Experiment Library and Data Architecture

**Status: complete.** One canonical experiment record, one browser database,
student-authored experiments, an activity log, saved assistant conversations,
and a prepared-but-honest entry point for online research.

Everything below was run. Where something is a plan rather than a fact, it says
so.

---

## 1. Why this phase existed

Before Phase 4A the app had ten curated experiments in `lib/experiments/` and no
way to add an eleventh. That was fine while the catalogue was ours, and wrong the
moment a student has an experiment we did not write: the guide could not hold it,
the report generator could not start a report from it, and every module would
have needed its own copy if it were to see it at all.

The phase fixes the shape of the data, not the number of experiments:

- **one record type** (`ExperimentRecord`) that every module reads,
- **one storage layer** that a real backend can replace without touching a
  component,
- **one access module** (`lib/experiments/access.ts`) so no module keeps a
  second copy.

---

## 2. The canonical record

`lib/experiments/model.ts`.

```ts
ExperimentRecord = ExperimentContent & {
  id: string;              // "curated:<slug>" or "student:<stamp>-<seq>"
  subject?: string;
  aim?: string;
  components?: ExperimentComponent[];   // name, symbol, role, terminals
  media?: ExperimentMedia[];            // one data: URL, ≤ 300 KB
  calculations?: ExperimentCalculation[];
  quiz?: ExperimentQuizItem[];          // reserved
  troubleshooting?: ExperimentTroubleshooting;  // reserved
  sources: ExperimentSource[];
  createdAt: string;       // ISO 8601
  updatedAt: string;       // ISO 8601
  origin: "curated" | "manual" | "imported";
  review: "verified" | "unverified";
  basedOn?: string;
};
```

`ExperimentContent` is the existing `Experiment` with `example` optional. That is
the one change to the old model, and it is a widening: a curated experiment
still always has a worked example, and a student's record may have none.
Inventing one to satisfy a type would have been fabrication.

| Field group | Required? | Notes |
| --- | --- | --- |
| `id`, `slug`, `title`, `category`, `summary`, `level`, `keywords` | yes | the identity of the experiment |
| `aim`, `objectives` | yes | what it sets out to establish |
| `apparatus`, `procedure` | procedure yes, apparatus optional | |
| `theory`, `setup`, `components`, `formulas`, `calculations`, `observations`, `result`, `precautions`, `viva`, `media`, `sources` | optional | each can be switched off in the form |
| `quiz`, `troubleshooting` | optional, reserved | present so records stay forward-compatible; no form field and no reader yet |
| `createdAt`, `updatedAt`, `origin`, `review` | yes | bookkeeping, set by `buildRecord` |

### Curated records

`CURATED_RECORDS` is `EXPERIMENTS.map(toRecord)` — built once at module load,
`origin: "curated"`, `review: "verified"`, id `curated:<slug>`.

Curated records all carry one revision stamp (`CURATED_REVISED_AT`) because the
catalogue is reviewed as a body and has no per-experiment history. A date per
record would have been invented.

The canonical `Experiment` can also carry `circuitAnalysis` and
`circuitCoverageNote`. The analysis is structured as scene-specific nodes,
two-terminal elements, connected current-path steps, and positive/negative
voltage references. Thevenin, Norton and Kirchhoff records use this data in both
the guide and the Circuit Explainer; neither module maintains a second
experiment catalogue. A coverage note identifies documented variants for which
no verified schematic exists, rather than silently reusing a nearby circuit.

---

## 3. Storage architecture

`lib/storage/idb.ts` — a ~180-line promise wrapper over IndexedDB, no dependency.

**One database, one upgrade path.**

```ts
export const LABREADY_DB = {
  database: "labready-ai",
  version: 1,
  stores: ["experiments", "activity", "conversations"],
};
```

All three stores are created together on first open. This is deliberate: IndexedDB
fires `onupgradeneeded` once per database version, so three modules opening the
same database independently would each create only their own store and the later
ones would find nothing.

The interface every module sees is four methods:

```ts
type Collection<T> = {
  all(): Promise<T[]>;
  put(record: T): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
};
```

Two implementations satisfy it: `idbCollection` (the browser) and
`memoryCollection` (the fallback, and what the test suite exercises). A backend
later means a third implementation, not a rewrite.

### Why IndexedDB rather than `localStorage`

- A record is nested data, and one attached diagram can exceed the whole ~5 MB
  `localStorage` quota for an origin. Base64 inflates by 4/3, so a 300 KB image
  is about 400 KB of string — several of those would fill it.
- `localStorage` is synchronous and blocks the main thread on every read.
- The app reads the list once and keeps it in memory; that is what an async API
  is shaped for.

The existing `localStorage` users (theme, viva bookmarks, report drafts) were left
alone. They are small, single-purpose strings and moving them would have been
churn.

### Failure behaviour

If `indexedDB` is missing or refuses to open, the store falls back to
`memoryCollection`. The feature keeps working for the session, the save message
says the record was **not** stored, and the guide shows the storage error. A save
button that silently does nothing is the one outcome this design rules out.
---

## 4. Manual experiment creation

`components/experiments/add-experiment.tsx` → `experiment-form.tsx`.

**Add experiment** sits beside the catalogue count on `/experiments` and opens a
dialog with two options. The dialog is mounted only while open, so its form state
resets between uses without an effect fighting React's rules.

### Option A — Write it manually (implemented)

Sixteen sections, matching the brief:

| # | Section | Required |
| --- | --- | --- |
| 1 | Experiment name | **yes** |
| 2 | Category, level, subject | category **yes** |
| 3 | Overview | **yes** |
| 4 | Aim | **yes** |
| 5 | Objectives | **yes** (≥ 1) |
| 6 | Apparatus | no |
| 7 | Theory | no |
| 8 | Circuit / setup (intro, connections, pre-power checks) | no |
| 9 | Component details and terminals | no |
| 10 | Procedure | **yes** (≥ 1) |
| 11 | Formulas | no |
| 12 | Observation table (columns + blank rows) | no |
| 13 | Calculations | no |
| 14 | Result | no |
| 15 | Precautions | no |
| 16 | Viva questions | no |

Every list section is a textarea with one item per line, because that is the shape
of what a student is copying from. The parsers are pure functions in
`model.ts`, so what the form saves is exactly what the suite checks.

Formats, stated in each field's hint:

| Field | Format |
| --- | --- |
| Apparatus | `Name — specification` |
| Connections | `From -> To` |
| Components | `Name \| role \| terminals` |
| Formulas | `Expression — what it computes` |
| Calculations | `Expression \| substitution \| result` |
| Observation columns | `Label \| unit` |
| Viva | `Question \| Answer` |
| Sources | `Title \| URL` |

A line that does not match its format is **kept**, not dropped — the student sees
their typo in the saved record instead of losing the line silently.

### Optional sections really are optional

Each of the eleven optional sections has a **Remove section** control. A removed
section renders as a compact "Add section" row. On save, a disabled section
produces empty content rather than being carried over, so switching it off and
saving genuinely removes it — and a test asserts that switching one section off
does not disturb the others.

### Validation

`validateDraft` returns `{ field, message }` pairs keyed to the draft, so the form
can place each message under the field it belongs to and list them all at the top
after a save attempt. Nothing is marked in red before the first save attempt.

Messages are sentences a student can act on: *"Give the experiment a name of at
least 3 characters."*, *"Add at least one procedure step."*, *"The observation
table needs between 1 and 50 rows."*, *"That image is about 420 KB. Keep it under
300 KB."*

### The image

One optional image, ≤ 300 KB, read with `FileReader` and stored as a data URL
inside the record. It goes to IndexedDB, never `localStorage`. The form shows a
thumbnail, the file name, and a Remove button.

### Review and save

A review block above the buttons lists what is about to be saved: objectives,
apparatus items, procedure steps, formulas, observation columns, viva questions,
whether an image is attached. Saving writes to IndexedDB and shows a confirmation
naming the record; if storage refused, the confirmation says so instead.

### Edit and delete

A saved record appears in the catalogue as a card marked **Yours** and
**Unverified**, with Edit and Delete. Edit reopens the same form, pre-filled.
Delete is a two-step inline confirmation — **Delete this experiment? Keep / Delete**
— not a browser `confirm()`.

---

## 5. Cross-module integration

`lib/experiments/access.ts` is the only place a module should look for an
experiment.

| Function | Purpose |
| --- | --- |
| `curatedRecords()` | the curated catalogue, safe on the server |
| `allRecords(student)` | curated then student, curated first |
| `allSummaries(student)` | the projection the cards and search use |
| `searchRecords(query, category, student)` | search across both, via the existing pure `filterExperiments` |
| `findRecordBySlug(slug, student)` | one record by slug |
| `findRecordById(id, student)` | one record by id |
| `savedRecords(student)` | student records, newest edit first |

Student records are passed in by the caller — normally from
`useStudentExperiments()` — because they only exist after hydration. Every
function defaults to curated-only, which is what makes them usable during
prerendering and in the Node suite.

### What is wired today

| Module | State | What it reads |
| --- | --- | --- |
| **Experiment Guide** | **wired** | curated + student; search, filter, create, edit, delete |
| **Lab Report Generator** | **wired** | curated + student in the picker; `createDraftFromExperiment` accepts a record |
| AI Lab Assistant | curated only | `retrieveExperiments` in `lib/assistant` reads `EXPERIMENTS` |
| Viva Questions | not wired | own bank; `record.viva` is the join when it is added |
| Circuit Explainer | not wired | own catalogue; `record.components` / `record.media` are the join |
| Troubleshooting | not wired | own rule base; `record.troubleshooting` is the reserved join |

The last four are honest about it. Each has its own reviewed catalogue and there
is no experiment↔circuit or experiment↔fault mapping in the data, so wiring them
would mean inventing one. The fields those joins will read already exist on the
record.

One deliberate omission: the assistant is **not** given student records in this
phase. Its experiment answers link to `/experiments/<slug>`, and a browser-local
record has no such route — the link would be a dead end. Giving saved records a
client-side detail view is Phase 4B work, and a dead link would be worse than the
current honest scope.

---

## 6. Activity history

`lib/activity/model.ts` (pure) and `lib/activity/store.ts` (IndexedDB).

```ts
type ActivityEntry = {
  id: string;             // "act-<stamp>-<seq>"
  type: ActivityType;     // eight types, see below
  title: string;
  experimentId?: string;
  at: string;             // ISO 8601
  data?: Record<string, string | number | boolean>;
};
```

The eight types cover the brief: `assistant-conversation`,
`experiment-created`, `experiment-edited`, `circuit-explored`, `calculation`,
`troubleshoot-session`, `viva-attempt`, `report-created`.

API: `recordActivity(input)` (a plain async function, so any module can call it
from an event handler without subscribing), plus `useActivityHistory()` →
`{ entries, ready, error, remove, clear }`.

The log is capped at **200 entries**, pruned in memory and in storage. An entry
is written only when the action actually happened — if nothing calls
`recordActivity`, the log stays empty, which is the truth.

### What is recorded today

| Type | Written by |
| --- | --- |
| `experiment-created` / `experiment-edited` | saving an experiment in the guide |
| `assistant-conversation` | the first turn of a saved conversation |
| `report-created` | the first save of a report draft |

`circuit-explored`, `calculation`, `troubleshoot-session` and `viva-attempt` are
defined and stored correctly but **no module emits them yet**. They are not
simulated: the type exists so the call site can be added without a migration.
There is no history UI in this phase; the brief asked for the foundation.

---

## 7. Assistant conversation history

`lib/assistant/conversation.ts` (pure) and `conversation-store.ts` (IndexedDB).

```ts
type StoredConversation = {
  id: string;             // "conv-<stamp>-<seq>"
  title: string;          // the student's first question, ≤ 64 chars
  createdAt: string;
  updatedAt: string;
  turns: StoredTurn[];    // { id, role, text, answer?, at }
};
```

What is stored is **exactly what was shown**: the student's text and the composed
`AssistantAnswer` object. Reopening a conversation reproduces it rather than
re-running retrieval against a catalogue that may since have changed. The title is
the first question, not a summary — there is no model to summarise with, and the
student's own words are more recognisable anyway.

In the chat header, **Saved** toggles a list of conversations with Open and
Delete. A conversation is written after each turn, so a reload no longer loses the
session — which is what the module previously said it could not do. The cap is 40
conversations.

Still true, and still stated in the UI: **no language model is connected.** Saving
a conversation does not make the answers generated; they are the same
retrieval-and-arithmetic answers as before.

---

## 8. Internet import — what exists and what does not

**Not implemented. Nothing is fetched, and no imported experiment exists.**

What Phase 4A ships is the entry point and the workflow, both visibly honest:

- The "Add through the internet" card is marked **Not available** and opens a
  panel headed **Not implemented**.
- The panel states that there is no research service connected, that nothing on
  the screen is a search result, and that the button is disabled rather than
  pretending to work.
- It lists the five planned steps: enter a name → research reliable sources →
  identify diagrams and references → review and correct → approve and save.
- The name field and the **Research experiment** button are `disabled`. There is
  no fake spinner, no placeholder result list, and no simulated latency.

The data model is already ready for it: `origin: "imported"`, `sources`,
`review: "unverified"`, and `basedOn`. An imported record would arrive through
the same `buildRecord` → `saveRecord` path as a manual one.

### What Phase 4B needs before that claim can be made

1. A server route (`/api/experiments/research`) — the key must never reach the
   browser.
2. A real provider and a written contract for what counts as a reliable source.
3. Attribution: every imported claim carries its source or is not imported.
4. A review step in the UI that forces the student to confirm before saving.
5. A test that proves an import produces a record with sources, not prose alone.

---

## 9. Future backend integration

The storage seam is `Collection<T>`. Swapping IndexedDB for a server means:

1. A third implementation of `Collection` backed by `fetch`.
2. Moving `useStudentExperiments`'s cache to a server-fetching hook, or keeping
   the cache and letting the collection do the I/O.
3. An identity — records currently belong to a browser, not a person. Without
   accounts, "your experiments on another device" is not claimable, and the app
   does not claim it.

Nothing in the model, the access functions or the components would change.

---

## 10. Test results

`npm test` — **811 tests, 146 suites, 811 pass, 0 fail** (was 744 before this
phase; **67 new assertions**).

New suites:

| Suite | Covers |
| --- | --- |
| `tests/experiments/model.test.ts` | curated promotion, draft parsing, required-field validation, optional-section removal, observation table construction, image size limits, build/edit round-trips, storage read-back repair, shared search across both sources |
| `tests/experiments/store.test.ts` | the save contract when there is no IndexedDB: reported as not stored, never the word "saved", says it will not survive a refresh, names the record, survives a double save (added in the verification pass, §12) |
| `tests/activity/history.test.ts` | entry construction, cap and pruning, unknown-type rejection, scalar-only payloads, memory collection contract, `indexedDbAvailable()` false under Node |
| `tests/assistant/conversation.test.ts` | turn conversion keeping answers, title truncation, id and `createdAt` preservation on re-save, JSON round-trip, empty-conversation rejection, sorting and the 40-conversation cap |

One test failed first and was corrected: the oversize-image case used a string of
`MAX_MEDIA_BYTES` characters, which is only 0.75× that in bytes because of base64.
The code was right; the test data was wrong.

`npm run lint` — **exit 0, 0 findings.**
`npm run build` — **compiled in 3.3 s, TypeScript in 17.0 s**, all routes static.
`npx tsc --noEmit` — clean.

Runtime checks against the dev server: `/experiments` 200 and renders the
**Add experiment** button, `/assistant` 200 and renders **Saved**, `/report` 200
and renders the picker.

### Not verified by the Node suite

The Node suite cannot observe a browser. Everything that needs one — IndexedDB
writes, persistence across a refresh, the modal's focus trap, the file picker and
the delete confirmation — was verified separately in a real browser; see §12 for
what passed and the one defect it found.

Still reviewed statically and not seen rendered: dark mode and the responsive
layout of the form. No DOM test harness exists (see `docs/PHASE-1-AUDIT.md`
§10.3), so the React components are covered in the suite only by rendering them
to static markup.

---

## 11. Known limitations

1. **Browser-local only.** Records live in one browser on one device. No account,
   no sync, no server. Clearing site data deletes them.
2. **No storage means no persistence** — verified, not assumed. When IndexedDB is
   absent the record is kept for the visit and the message says so (§12.3).
3. **No detail route for a saved record.** A student experiment appears as a card
   with Edit and Delete, not at its own URL. That is why the assistant does not
   read student records yet.
4. **No history UI.** The activity log is written and readable; nothing renders it.
5. **Four activity types have no emitter.** They exist and are stored correctly,
   but no module calls them yet.
6. **`quiz` and `troubleshooting` on the record are reserved.** Present so records
   stay compatible; no form field, no reader.
7. **One image per record**, 300 KB, no cropping or rotation.
8. **The form is long.** Sixteen sections in one scroll with a chip navigator;
   a stepper would be friendlier and is a Phase 4B polish item.
9. **No import.** As above.

---

## 12. Browser verification (Phase 4A.1)

Phase 4A shipped with "no browser was used" written under every claim. That gap
has now been closed: the module was driven in the installed Google Chrome over
the Chrome DevTools Protocol, using Node 24's built-in `WebSocket`.

**No dependency was installed.** Chrome was already on the machine and the
protocol client is about a hundred lines of message framing. Playwright,
Puppeteer, jsdom, happy-dom and `@testing-library/react` are all absent and were
not added. The driver and the three check scripts were temporary and have been
deleted; their results are below.

What "real browser" means here, so the strength of each PASS is clear:

- Clicks are `Input.dispatchMouseEvent` at the element's centre, after waiting
  for smooth scrolling to settle — not `element.click()`.
- Tabs are `Input.dispatchKeyEvent`, so the browser's own focus handling runs.
- A refresh is `Page.reload`, a genuine new document.
- Values are typed through the native `HTMLInputElement` setter and dispatched as
  `input`/`change`, so React's own handlers run.
- IndexedDB is read from the page's own origin after each step.

### 12.1 Verdicts

Every line below was observed in Chrome. **54 checks, 54 pass** after the fix in
§12.3.

| # | Requirement | Result |
| --- | --- | --- |
| 1 | Create an experiment manually | **PASS** — required fields typed, category selected, "Saved “Browser Verify Alpha” in this browser." shown, card rendered immediately |
| 2 | Save the experiment | **PASS** — record read back from IndexedDB with `origin: "manual"`, `review: "unverified"`, 2 objectives and 3 procedure steps parsed from the textareas |
| 3 | Refresh the browser | **PASS** — `Page.reload`, full document reload |
| 4 | Confirm it still exists | **PASS** — card present after reload with its **Yours** and **Unverified** badges; image still in storage |
| 5 | Edit the experiment | **PASS** — Edit opens the form pre-filled from storage (name, overview, objectives, and the attached image), saving writes the change |
| 6 | Refresh and verify the edited content | **PASS** — edited overview persisted, card shows the new text, `createdAt` kept and `updatedAt` advanced |
| 7 | Delete the experiment | **PASS** — Delete asks first, confirming removes it |
| 8 | Verify it is removed | **PASS** — gone from IndexedDB, gone from the page, and still gone after another refresh |
| 9 | File selection and upload | **PASS** — a real `File` through a `DataTransfer`, `change` dispatched; preview appears, file name shown, stored as `data:image/png;base64,…`, survives edit and reload |
| 10 | Dialog open, close, keyboard, focus | **PASS** — 14 checks: `role="dialog"` + `aria-modal`, labelled and described, focus moves to the panel, **Tab never escapes across 14 presses**, Shift+Tab wraps, Escape closes, focus returns to the trigger, backdrop click closes |
| 11 | Delete confirmation | **PASS** — confirmation appears inside the card, **Keep** cancels and the record survives in IndexedDB, confirming deletes |
| 12 | IndexedDB database creation | **PASS** — `labready-ai` exists at version 1 |
| 13 | Object store creation | **PASS** — `activity`, `conversations`, `experiments` all present |
| 14 | Writes and reads | **PASS** — written through the UI, read back from the page |
| 15 | Record updates | **PASS** — edit rewrites in place, same id, `createdAt` preserved |
| 16 | Record deletion | **PASS** — removed from the store |
| 17 | Error handling | **PASS after fix** — see §12.3 |
| 18 | Behaviour after refresh | **PASS** — covered by rows 4, 6 and 8 |
| 19 | Existing records not overwritten | **PASS** — two records saved in sequence keep distinct ids (`student:…-0` each, distinct stamps) and distinct content; editing one leaves the other byte-identical |
| 20 | Console cleanliness | **PASS** — `Runtime.exceptionThrown`, `Runtime.consoleAPICalled` and `Log.entryAdded` were captured across create, save, edit, delete and two reloads: **zero errors, zero uncaught exceptions** |

### 12.2 What was NOT verified

- **Dark theme.** The module uses only existing tokens and no new colours, but
  no check switched the theme while creating an experiment.
- **Responsive breakpoints.** The verification ran at one window size
  (1280 × 802). Tablet and mobile layouts were not exercised.
- **Private-browsing IndexedDB refusal.** The fallback was tested by removing
  `indexedDB` before the page loaded, which is the same code path as a refusal
  (`indexedDbAvailable()` false). A genuine private window was not opened.
- **Storage quota exhaustion.** Not simulated.
- **The assistant's conversation history and the activity log UI.** No UI exists
  for either yet, so there was nothing to click.

### 12.3 The defect the browser found

With `indexedDB` removed before load, the app fell back to memory — correct —
but told the student **"Saved “No Storage Record” in this browser."** The record
was then gone after a refresh. A false promise about persistence, which is the
one outcome §3 says the design rules out.

Cause: `memoryCollection.put` resolves successfully, so the `try` in
`saveRecord` never threw, and `stored: true` was returned for a write that was
never durable. The `stored: false` branch only ran when `put` *rejected*.

Fix, in `lib/experiments/store.ts`: durability is now decided from
`indexedDbAvailable()` before the write, not inferred from whether `put`
rejected. With no storage the message reads *"…is kept for this visit, but this
browser has no local storage, so it will not be here after a refresh."*, and the
guide's storage warning is set at the same time.

Regression test: `tests/experiments/store.test.ts` — the Node suite has no
`indexedDB`, which is exactly the failing condition, so it pins the contract
permanently (7 assertions: not stored, never says "saved", mentions the refresh,
names the record, tolerates a double save).

Re-verified in Chrome afterwards: the same pass now reports
*"“No Storage Record” is kept for this visit, but this browser has no local
storage, so it will not be here after a refresh."*, the record still appears for
the session, and it is honestly gone after a reload.

### 12.4 Final checks after the fix

| Check | Command | Result |
| --- | --- | --- |
| Test suite | `npm test` | **811 tests, 146 suites, 811 pass, 0 fail** |
| Type-check | `npx tsc --noEmit` | **clean** |
| Lint | `npm run lint` | **exit 0, 0 findings** |
| Build | `npm run build` | **compiled, TypeScript clean**, `/experiments` and its ten routes still static |
| Browser | Chrome over CDP | **54 / 54 checks pass** |
