# Phase 4B — AI and internet integration

**Status: partially implemented, and blocked by a missing credential.**

The provider layer, the request and response contracts, the citation rules, the
research-to-draft mapping, the review-before-save path and the conversation
history are all built and covered by the test suite. **No live AI answer and no
live internet research can run today**, because `ADAPTION_API_KEY` is not set.
This document says exactly where the line falls.

---

## 1. What this phase set out to do

Connect a genuine conversational assistant and genuine internet research, or —
if credentials were unavailable — build the safe abstraction and stop before
anything chargeable.

The second outcome is what happened. `ADAPTION_API_KEY` is empty in `.env.local`
and unset in the shell, so every call path is inert by construction rather than
by a promise.

---

## 2. Provider and cost audit

Research was done against the published Adaption documentation before any code
was written, because the project had been carrying an *assumed* API shape since
Phase 0.

### 2.1 What is confirmed

| Fact | Evidence |
| --- | --- |
| Base URL is `https://api.prod.adaptionlabs.ai/api/v1` | API reference and the OpenCode provider config both give this string |
| `GET /models` lists models the key can use | "List supported models" reference: returns `{object:"list", data:[{id, created, object, owned_by, display_name, shutdown_date}]}` |
| `GET /datasets` and `GET /datasets/{id}` exist | API reference index |
| `GET /datasets/{id}/retrieval-index` reports index status; `POST` starts indexing | API reference index |
| The Responses API is the inference surface | Quickstart: `responses.create({model, input, instructions})`, `output_text` |
| `web_search` is a first-party hosted tool | "Hosted tools, such as `file_search`, `web_search`, and `code_execution`, run on Adaption"; `tools=[{"type": "web_search"}]` |
| `file_search` takes dataset ids | `tools=[{"type": "file_search", "dataset_ids": ["DATASET_ID"]}]` |
| `store` defaults to **false** on Adaption, unlike OpenAI | "Adaption defaults to false… retention requires explicitly setting store to true", kept 30 days |
| Responses carry `usage.cost` | Response schema: `usage: {input_tokens, output_tokens, total_tokens, cost}` |
| `previous_response_id` continues a stored conversation | Quickstart "Continue a conversation with `store=True` and `previous_response_id`" |
| Pricing is **credits per 1 million tokens** | Models page: "Prices are in credits per 1 million tokens" |

This also confirms the existing `scripts/probe-adaption.mjs` was written against
real endpoints, not invented ones. It remains a **GET-only** probe: it cannot
spend a credit.

### 2.2 What is *not* confirmed

- **No free tier could be verified.** The Adaption pricing page returned nothing
  fetchable and no public statement of a free allowance was found. The only
  evidence is that usage is metered in credits. **Assume any call costs money.**
- **No key has ever been used.** Nothing in this document is a claim that a call
  succeeded. No model list, no dataset id and no index status has been observed.
- **The exact `dataset_ids` accepted by this key** are unknown, because
  `GET /datasets` has never been run with a real key.

### 2.3 Alternatives considered

| Option | Assessment |
| --- | --- |
| **Adaption Responses API** | The right choice: one credential covers inference, retrieval over the imported dataset *and* web search. No second vendor, no second bill, no second privacy surface. |
| A separate search API | Unnecessary. Adaption's `web_search` is a hosted tool, so research needs no extra service or key. |
| A free-tier third-party model | Would require a second credential the user has not provided, and would not have access to the imported dataset. Adding a second vendor to avoid one key is a worse trade. |
| Running a model locally | Explicitly out of scope: the project must run on an 8 GB laptop with no GPU. |

**Recommendation: stay with Adaption.** One key unlocks every remaining AI
feature. Nothing else needs to be bought or configured.

---

## 3. Architecture

Everything that can be tested without a network is separated from the one
function that touches it.

```
lib/ai/
  config.ts     server-only env resolution → public AiConfig (never carries the key)
  sources.ts    citation validation: http/https only, dedupe, no invented titles
  adaption.ts   request build (pure) · response parse (pure) · error mapping (pure)
                callResponses()  ← the only function that can spend a credit
  research.ts   research payload → ExperimentDraft (pure, never writes)

app/api/ai/
  status/route.ts    GET  · free · reports whether a provider exists, and why not
  chat/route.ts      POST · guarded · 503 when unconfigured
  research/route.ts  POST · guarded · 503 when unconfigured

components/experiments/
  research-import.tsx   the workflow, its loading/error/blocked states, the review
```

### 3.1 The key never leaves the server

`lib/ai/config.ts` is the only module that reads `process.env`, and the object it
returns has **no field capable of holding a key** — only `configured: boolean`.
A route cannot leak what it never receives. `tests/ai/config.test.ts` asserts
this by serialising the resolved config and checking the key is absent.

`lib/ai/adaption.ts` takes the key as an argument at the call site, which is
inside the route handler. No component imports either module.

### 3.2 One call site, one gate

`callResponses()` refuses before building a request when `config.configured` is
false. That is the first thing it does, so an unconfigured deployment cannot
reach the network even by mistake. `LABREADY_FORCE_DEMO=true` blocks calls even
when a key is present.

### 3.3 Arithmetic stays deterministic

The system instructions forbid presenting a computed value as measured data, and
the assistant's calculation path still calls `spec.solve` from `lib/calc/registry`
— the same function the calculator page calls. A model may explain a formula; it
is never the source of a number the app presents as an answer.

---

## 4. Required environment variables

Set in `.env.local` (gitignored). **No values are shown here and none should ever
be committed.**

| Variable | Required | Effect |
| --- | --- | --- |
| `ADAPTION_API_KEY` | **Yes** | The only gate. Absent → every call returns 503. |
| `ADAPTION_MODEL` | No | Defaults to `qwen3.5-397b`. Must be a model the key can access. |
| `ADAPTION_DATASET_ID` | No | Pins the dataset for `file_search`. |
| `ADAPTION_DATASET_NAME` | No | Used to discover the dataset by name when no id is pinned. |
| `LABREADY_FORCE_DEMO` | No | `true` blocks all calls even with a key. |

### To enable the blocked features

1. Create a key at <https://adaptionlabs.ai/app/settings?tab=api_keys>. It is
   shown once.
2. Put it in `.env.local` as `ADAPTION_API_KEY=…`. Do not commit it, do not paste
   it into chat.
3. Run `npm run probe:adaption` first. It is GET-only, spends nothing, and
   confirms the key works and which models and datasets it can see.
4. Restart the dev server. `GET /api/ai/status` should then report
   `"configured": true`.
5. Only then is the first chargeable call one you chose to make.

---

## 5. Internet search

**Implemented as a request, not as a capability you can use today.**

`buildChatRequest` adds `{"type": "web_search"}` when web search is requested,
and the research route always requests it. Citations are taken from the
response's `annotations`, which is where a hosted search tool records the pages
it actually used.

### 5.1 What is deliberately *not* done

- **A URL in the model's prose is not a source.** Only annotations from the search
  tool count. A link written into a sentence has not been checked by anything and
  is exactly the kind of thing that gets invented. `tests/ai/sources.test.ts`
  pins this: a response whose only URL is in the prose yields zero sources.
- **No title is invented.** When a citation has no title, the host is shown,
  because the host is a fact about the URL.
- **Unsafe schemes are refused by omission.** Only `http:` and `https:` are
  allowed, so `javascript:`, `data:`, `file:` and any scheme nobody has thought of
  are all rejected.
- **Local hosts are refused.** A model citing `localhost` is not citing a public
  reference.

### 5.2 What the UI says when research cannot run

`NO_LIVE_RESEARCH_NOTE` — *"This answer was not researched on the internet. It
comes from LabReady AI's own content only."* — is returned with every 503 and
shown in the assistant header. There is no state in which the app implies a
search happened that did not.

---

## 6. Adaption integration status

| Capability | Code | Runnable today |
| --- | --- | --- |
| Config resolution | `lib/ai/config.ts` | **Yes** — `GET /api/ai/status` returns the real state |
| Status reporting | `app/api/ai/status/route.ts` | **Yes** — verified: `configured:false` with the reason |
| Chat request build | `lib/ai/adaption.ts` | **Yes** — tested, no network |
| Chat call | `lib/ai/adaption.ts` | **No** — needs a key |
| Research call | `app/api/ai/research/route.ts` | **No** — needs a key |
| Retrieval over the imported dataset | `file_search` tool | **No** — needs a key *and* a confirmed index |
| Web search | `web_search` tool | **No** — needs a key |
| Adaption key present | — | **No** — `ADAPTION_API_KEY` is empty |

Observed, not assumed — `GET /api/ai/status` today:

```json
{"configured":false,
 "reason":"ADAPTION_API_KEY is not set. Add it to .env.local (it is gitignored) and restart the dev server. Calls cannot be made without it.",
 "model":"qwen3.5-397b","baseUrl":"https://api.prod.adaptionlabs.ai/api/v1",
 "datasetId":null,"datasetName":"Electrical-engineering","forcedDemo":false,
 "webSearch":false,
 "fileSearch":{"configured":false,"available":false,"operational":false,
               "reason":"ADAPTION_API_KEY is not set, so no retrieval request can be made."}}
```

Note that `datasetName` is set while `fileSearch.configured` is `false`. That is
deliberate and is the correction described in §6.1.

`POST /api/ai/chat` and `POST /api/ai/research` both return **503** with that
reason. That was verified by request, not by reading the code.

### 6.1 `fileSearch` reports three states, not one boolean

**The defect.** `resolveAiConfig` computed

```ts
fileSearch: configured && (datasetId.length > 0 || datasetName.length > 0)
```

so a configured dataset *name* made the field `true`. But `app/api/ai/chat/route.ts`
builds the tool list from `config.datasetId` alone:

```ts
datasetIds: config.datasetId ? [config.datasetId] : []
```

Nothing in the app turns a name into an id. With `ADAPTION_DATASET_NAME` set and
`ADAPTION_DATASET_ID` empty — exactly this project's state — the status endpoint
advertised retrieval while the request carried no `file_search` tool at all. A
status field that reports a capability the code never exercises is worse than no
field, because it is believed.

**The fix.** `fileSearch` is now an object, and the three questions are kept
apart because they have different answers:

| Field | Meaning | Today |
| --- | --- | --- |
| `configured` | A dataset **id** is pinned. A name does not count. | `false` |
| `available` | The provider is configured **and** an id is pinned, so a call could be built. | `false` |
| `operational` | A real retrieval is known to have worked. | `false`, always |

`operational` is hard-coded `false`, and that is the honest value rather than a
placeholder: nothing in this app records a successful retrieval, and the status
route makes no provider call, so it has no evidence to report. It flips only
when something actually observes a retrieval succeed — which is future work, and
is listed as such in §12.

`reason` names the next step instead of restating the symptom. The four branches
are: demo switch on, key missing, no dataset id (with the name-specific hint),
and id pinned but index status unknown.

The regression is pinned by five tests in `tests/ai/config.test.ts`, including
one that asserts a name alone leaves `configured` **false**. That assertion
cannot pass under the old expression.

### 6.2 The chat interface is connected to the route

**The defect.** `POST /api/ai/chat` existed, was tested and answered 503, and
**no component ever called it**. `components/assistant/assistant-chat.tsx`
computed every reply synchronously with `answerQuestion(...)`, and
`lib/assistant/provider.ts` — `resolveProvider()` — always returned the local
provider. Adding a key would have changed nothing on screen: the route would
have gone live while the interface kept answering from the catalogues. The
"Live model" badge could not have appeared, because nothing asked.

**The fix.** `lib/assistant/remote.ts` is the missing client half, and the chat
now asks the server whether a provider is configured before deciding anything.

The order of answer sources is deliberate:

1. **The local engine goes first, always.** A calculation still comes from
   `lib/calc`, and a topic the catalogues cover is still answered from them.
2. **Only a question the knowledge base cannot answer** — `unresolved: true` —
   reaches the configured model. This is the rule `provider.ts` already stated
   for a future remote provider ("keep the calculator branch deterministic"),
   applied rather than merely written down.
3. **No provider configured** → the local refusal is the answer, which is exactly
   the behaviour that shipped in Phase 3E. Nothing is faked to look live.

Supporting behaviour, all driven by real state:

- **Status probe** — `readAiStatus()` runs once on mount. A failed or missing
  probe returns `null`, which means "knowledge base only". A broken status check
  can therefore never turn into a promise of live answers.
- **Conversation context** — the whole visible transcript is sent each turn. The
  project asks the provider to retain nothing (`store: false`), so there is no
  `previous_response_id` to continue and using one would be wrong.
- **Loading state** — the "Asking the configured model" row appears only while
  the `fetch` is in flight. No timer produces it.
- **Errors** — every failure becomes a `notice` block in the transcript, in the
  position the answer would have occupied. `429`, timeout and network errors are
  marked retryable; a malformed or empty answer is refused rather than displayed
  as a blank turn.
- **History preserved** — `persist()` is unchanged and still runs after every
  turn, live or local. A reopened conversation reproduces what was shown rather
  than re-asking the model, so reopening costs nothing.
- **No HTML injection** — model text is split into `paragraph` / `list` blocks by
  `textToBlocks()`. There is no Markdown renderer and no
  `dangerouslySetInnerHTML`.
- **Citations** — only annotations the search tool returned survive, validated
  again in the browser (`normaliseLiveSources`) so a `javascript:` URL cannot
  become a link even if the server regressed.

One honest limitation of the order above: a question the catalogues cover is
never escalated, so the model cannot improve an answer that the knowledge base
already gives. That is the intended trade — grounded beats fluent.

### 6.3 The research route is connected, and was already

`components/experiments/research-import.tsx:103` posts to `/api/ai/research` and
handles every outcome: `503` becomes a distinct **No research provider
configured** panel, other failures become an alert, and a success becomes a
review screen with sources, the list of sections that could not be found, the
model's own uncertainty flags, a duplicate-title warning, and the shared
`ExperimentForm` opened with `origin="imported"`. The route has no storage
access, so the form's save is the only write path — the "nothing is published
unreviewed" rule is structural, not a convention.

**Two gaps worth recording, neither fixed here:**

1. The **"Web search" badge** on that panel is shown before any request is made,
   so it reads as a capability even when no provider exists. The badge only
   changes to **Provider required** *after* a 503 comes back. A pre-flight
   status check would fix it; it was left alone because it is outside the two
   fixes this pass was scoped to.
2. The panel ignores the `usage.cost` the route returns, so a research call's
   cost is not shown to the student anywhere in the UI. The chat route reports
   the same field and the assistant does not display it either.

---

## 7. Conversation storage

Already built in Phase 4A and **extended here**, not replaced.

| Feature | State |
| --- | --- |
| Unique conversation ids and message ids | Working |
| Messages persisted after every turn | Working |
| Reopen a saved conversation | Working |
| Continue chatting with its context | Working |
| **Start a new conversation** | **Added** — a `New` action in the header |
| **Rename a conversation** | **Added** — inline, Enter to save, Escape to cancel |
| **Timestamps** | **Added** — `formatWhen`, pinned to `en-GB` and UTC so two laptops render the same string |
| **Preview** | **Added** — the latest question, so the line does not repeat the title |
| Delete one conversation | Working |
| Storage failure handled | Working — in-memory for the visit, with a visible message |

**Where it is stored: this browser, on this device, in IndexedDB.** There is no
account, no server and no synchronisation. Clearing site data deletes it. The UI
says so rather than implying a cloud.

Renaming deliberately does **not** touch `updatedAt`: a label change is not
activity, and bumping it would reorder the list under the student's cursor.

---

## 8. Experiment research workflow

### 8.1 The flow

1. **Add experiment** → **Add through the internet**.
2. Enter a name. Pressing Enter submits.
3. One request to `POST /api/ai/research`.
4. **Today that request returns 503.** The panel shows the reason, states that
   nothing was searched and nothing was invented, and says the path is built.
   There is no spinner, because no request is running.
5. When a key exists, the route asks the model — with `web_search` — for one JSON
   object, and maps it to a draft.
6. The draft opens in the **existing** experiment form, with:
   - the citations that were used,
   - the sections research could not fill, named,
   - the sections the model itself flagged as uncertain,
   - the circuit as a written description, not an image,
   - a duplicate-title warning if one already exists.
7. The student edits. Saving goes through the form's own validation and the
   existing `saveRecord`.

### 8.2 Why the draft is not a record

The research route has **no access to storage at all**. It returns a draft. Even
a perfect model response cannot publish itself, because the handler has no write
path. The student's save is the only one, which makes "no automatic publishing"
structural rather than a promise.

### 8.3 Nothing is invented

| Rule | How it is enforced |
| --- | --- |
| No measured readings | The prompt forbids them; the mapper produces **columns only**; the draft's row count is a blank table. `tests/ai/research.test.ts` asserts no cell values exist. |
| No fabricated diagram | The prompt asks for words; `diagramNote` carries a description; `mediaSrc` stays empty and the media section is disabled. |
| Missing sections are marked | `present` / `missing` are computed per section and shown in the review screen. |
| Uncertainty is preserved | The model's own `uncertain` list is carried through verbatim, not filtered. |
| Sources are validated | Only annotations from the search tool survive; each URL goes through `validateSourceUrl`. |
| Duplicates are flagged | `findDuplicate` compares normalised titles against curated *and* saved records. |
| Imported is labelled imported | `buildRecord` gained an `origin` option; the import path passes `"imported"`, so the record does not claim a student wrote it. |

---

## 9. Source handling

Two different things are called "sources" and are not confused:

- **Project sources** — internal links such as `/circuit/zener-regulator`. Always
  valid, enumerated by `generateStaticParams`. Not touched by this phase.
- **Web sources** — untrusted strings from outside. Every one passes
  `validateSourceUrl`, is deduplicated by origin+path, capped at 8, and rendered
  with `rel="noreferrer noopener"`.

---

## 10. Test results

`npm test` — **989 tests, 176 suites, 989 pass, 0 fail** (was 811 before this
phase; **178 new assertions**, of which **30** came from the integration-readiness
pass in §6.1–6.3).

| File | Covers |
| --- | --- |
| `tests/ai/config.test.ts` | The whole configuration matrix; demo switch; dataset id vs name; **`fileSearch` as three separate states**; **the key is never in the resolved object** |
| `tests/ai/sources.test.ts` | http/https only; `javascript:`/`data:`/`file:`/`vbscript:` refused; localhost refused; dedupe; cap; host-as-title |
| `tests/ai/adaption.test.ts` | Request shape (`store:false`, tool shapes, bounded tool calls); response parsing incl. `usage.cost` and annotations; error mapping 401/403/429/5xx; **`callResponses` refuses without touching the network**; stubbed-provider success, 401, 429, empty text, unparseable JSON, network failure |
| `tests/ai/research.test.ts` | Every field of the mapping; missing and uncertain sections; **no observation values**; imported+unverified; no media; duplicate prevention against curated and saved records; sanitising |
| `tests/assistant/remote.test.ts` | **New** — `textToBlocks` (paragraphs, bullets, numbered runs, mixed text stays a paragraph); `normaliseLiveSources` (`javascript:` and localhost refused, dedupe, host-as-title); `liveAnswer` / `failedAnswer` / `answerToText`; `askLiveAssistant` and `readAiStatus` against a stubbed `fetch` — success, 503 reason passthrough, 429 retryable, empty text refused, network failure, status failure returning `null` |
| `tests/assistant/conversation-history.test.ts` | Ids, re-save identity, titles, previews, `formatWhen` determinism, sorting, storage round-trip, malformed records |

Three assertions failed on the first run and **two were real defects**, not test
mistakes:

1. `buildRecord` hardcoded `origin: "manual"`, so an imported experiment would
   have been labelled as student-written. Fixed by adding an `origin` option,
   defaulted to `"manual"` so nothing else changed.
2. `pickCategory` preferred the *longest* category word, so "electrical and
   electronics" resolved to `electronics`. Fixed to prefer the category named
   **first** in the text.
3. The third was a test bug: research calls the section `overview`, the form calls
   it `summary`. The test now bridges the two vocabularies explicitly.

### 10.1 Other checks

| Check | Result |
| --- | --- |
| `npm run lint` | **exit 0, 0 findings** |
| `npm run build` | **compiled 3.1 s, TypeScript 11.6 s**; `/api/ai/{status,chat,research}` built as dynamic |
| `npx tsc --noEmit` | clean |
| Routes | `/`, `/assistant`, `/experiments`, `/calculator` all **200** |
| `/experiments` renders | "Add experiment", "Add through the internet", "Provider required" |
| `/assistant` renders | "Knowledge base", "Saved", "No model is called" |

### 10.2 Browser verification

**Not performed.** No browser automation is installed and none was added. What
was verified is HTTP-level: the status route returns the real configuration, both
call routes return 503 with a reason, and the pages render their new controls.
The rename input, the import panel's transitions and the review screen have
**not** been clicked.

---

## 11. Known limitations

1. **No live AI.** No model is connected. Every answer still comes from
   `lib/assistant` retrieval over this project's own content.
2. **No internet research.** The route exists and is guarded; it cannot run.
3. **No free tier confirmed.** Treat every call as chargeable.
4. **The dataset index is unverified.** `file_search` is wired but nobody has
   confirmed the dataset is indexed, or that the key can reach it.
5. **`usage.cost` is reported, not enforced.** There is no spend cap. The route
   caps turns, characters and tool calls, which bounds a single request but not a
   day of them.
6. **The chat UI has no live path yet.** The assistant is synchronous; adding an
   async provider means adding a loading state, which was deliberately not built
   as a fake before there is anything to load.
7. **No streaming.** `stream` is left off; a response arrives whole.
8. **Research quality is unmeasured.** No research call has ever returned, so the
   prompt has not been evaluated against a real model.
9. **Saved experiments still have no detail route**, so the assistant cannot read
   a student's own experiments yet — the gap noted at the end of Phase 4A.

---

## 12. What remains before this is a live feature

In order:

1. Add `ADAPTION_API_KEY` to `.env.local`, then restart the dev server.
2. `npm run probe:adaption` — GET only, spends nothing. Confirms the key, the
   model and the dataset.
3. Pin `ADAPTION_DATASET_ID` from that output, and confirm the dataset's
   `retrieval-index` status is `succeeded` before relying on `file_search`.
   Until the id is pinned, `fileSearch.available` stays `false` and no
   `file_search` tool is sent — which is what the status endpoint now reports.
4. Make one chat call by hand and record `usage.cost`. Decide whether that is
   acceptable per student question before exposing it in the UI.
5. Add a spend cap, or accept that the per-request caps are the only guard.
6. **Wire the chat's live path end to end in a browser.** The client half exists
   and is tested against a stubbed `fetch` (§6.2), but no real request has been
   made, so the escalation path — local engine refuses → model answers → sources
   render — has never been observed with a provider at the other end.
7. Make `fileSearch.operational` mean something: record a successful retrieval
   (or poll the index status) so the field can be `true` on evidence rather than
   hard-coded `false`.
8. Decide the two open UI gaps in §6.3: the research panel's pre-flight badge,
   and showing `usage.cost` to the student.

### 12.1 What this pass did not change

- No key was added, read into source, printed, or committed.
- No request was made to `api.prod.adaptionlabs.ai`. The only requests made were
  to the local dev server on `localhost:3000`.
- No credit was spent and no money was charged.
- No dependency was installed, added or removed.
- `lib/calc`, `lib/circuits`, `lib/viva`, `lib/troubleshoot` and `lib/experiments`
  were not modified.
- Nothing was committed, pushed or deployed.
