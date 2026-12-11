# Phase 0 report — LabReady AI

**Date:** 2026-12-11
**Scope:** environment, scaffold, Git, documentation, Adaption API reconnaissance.
**Not in scope:** application features (none were implemented).

---

## 1. Environment and installed tools

| Tool | Version / result |
| --- | --- |
| OS shell | Windows, `cmd.exe` |
| Node.js | **v24.15.0** |
| npm | **11.12.1** |
| Git | **2.56.1.windows.2** |
| Git identity | `fariya092 <fxri0209@gmail.com>` (already configured; left unchanged) |
| Git credential helper | `manager` (Git Credential Manager, system scope) |
| GitHub CLI (`gh`) | **not installed** |
| `GITHUB_TOKEN` env var | not set |
| Network → GitHub | OK (`git ls-remote https://github.com/git/git HEAD` returned a commit) |
| Network → Adaption | OK (TLS handshake, ~2.2 s round trip) |
| Workspace | `c:\Users\hp\OneDrive\Desktop\rackit hack` |

**Notable:** the workspace is on **OneDrive**. This measurably slows `npm install`
(see Risks).

---

## 2. Recommended stack

| Layer | Choice | Reason |
| --- | --- | --- |
| Framework | **Next.js 16.5.1 (App Router)** | One deployable unit, server-side route handlers keep the API key off the client, streaming support built in |
| UI | **React 19.3.1 + Tailwind CSS 4.3.3** | Responsive by default, no extra design dependency |
| Language | **TypeScript 5 (strict)** | Catches unit/shape errors at compile time |
| Validation | **Zod 4** | One schema language for API inputs *and* AI JSON output |
| AI | **Adaption Responses API** | Hosted models plus retrieval over the imported dataset |
| Tests | **Vitest 5** | Covers the deterministic calculator |
| Hosting | **Vercel** | Push-to-deploy, encrypted env vars, free tier |

**No database in the MVP.** Reports and history use `localStorage`; a database is only
justified if accounts or shareable links are required.

Rejected: Vite + separate Express (two deploys, CORS, no benefit); Streamlit/Gradio
(weak responsive UI, reads as a generic chatbot); LangChain/Prisma (needless
abstraction for a hackathon timeline).

---

## 3. Created project structure

```
rackit hack/
├─ app/                     # routes (scaffold placeholder only)
├─ public/                  # static assets (scaffold placeholders)
├─ scripts/
│  └─ probe-adaption.mjs    # read-only Adaption probe
├─ docs/
│  ├─ ARCHITECTURE.md
│  ├─ ADAPTION-INTEGRATION.md
│  └─ PHASE-0-REPORT.md
├─ .env.example             # committed template, empty values
├─ .env.local               # LOCAL ONLY, gitignored
├─ .gitattributes
├─ .gitignore
├─ README.md
├─ eslint.config.mjs
├─ next.config.ts
├─ package.json
└─ tsconfig.json
```

Feature folders (`components/`, `lib/ai`, `lib/calc`, `lib/data`, `tests/`) are
**deliberately not created yet** — they arrive with the code in Phases 1–3 rather than
as empty placeholders.

---

## 4. Files created or changed

**Created**

| File | Purpose |
| --- | --- |
| `package.json` | renamed to `labready-ai`, added `test` and `probe:adaption` scripts, added 6 runtime deps + Vitest |
| `README.md` | project overview, stack, setup, security policy |
| `.env.example` | committed template — all values empty |
| `.env.local` | local secrets file, **gitignored**, currently empty |
| `.gitattributes` | LF normalisation |
| `docs/ARCHITECTURE.md` | system design, provider interface, phases |
| `docs/ADAPTION-INTEGRATION.md` | verified API contract + minimum connection requirements |
| `docs/PHASE-0-REPORT.md` | this report |
| `scripts/probe-adaption.mjs` | read-only probe (GET only, key never printed) |

**Changed**

| File | Change |
| --- | --- |
| `.gitignore` | added `!.env.example` exception and `.oxcode-memory/` |
| `package.json` | as above |
| scaffold `app/`, `public/`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs` | moved from a temporary scaffold folder to the repo root |

**Dependency fix:** the Next.js template pinned `@types/node@^20`, which conflicts with
Vitest 5 (requires Node 22+). Bumped to `@types/node@^24` to match the Node 24 runtime.

---

## 5. Git and GitHub status

| Item | Status |
| --- | --- |
| Local repository | **initialised**, branch `main` |
| Commits | `2157069` — `chore: Phase 0 scaffold, docs and Adaption probe` (17 files) |
| Secrets in tree | none — no key exists locally yet |
| `.env.local` tracked? | **no**, correctly ignored |
| GitHub remote | **not configured** |
| GitHub repo | **not created** — `gh` CLI is absent and no token is configured |

The repository must be created **private** on github.com, then added as a remote.
Do not switch it to public until the secret scan in section 8 passes.

---

## 6. Adaption API probe results

### 6.1 Documentation reconnaissance (verified)

| Fact | Source |
| --- | --- |
| Base URL `https://api.prod.adaptionlabs.ai/api/v1` | [OpenCode integration](https://docs.adaptionlabs.ai/tools/opencode) |
| Bearer `pt_live_` key, org-bound | [Create API keys](https://docs.adaptionlabs.ai/introduction/create-api-keys) |
| Implements the OpenAI Responses API; also `/chat/completions`, `/models` | [OpenCode integration](https://docs.adaptionlabs.ai/tools/opencode) |
| Streaming SSE: `response.output_text.delta` → `response.completed` | [Generate a model response](https://docs.adaptionlabs.ai/inference-stacks/generate-a-model-response) |
| `tools: [{ type: "file_search", dataset_ids: [...] }]` grounds answers in a dataset; citations return as `file_citation` | [Key concepts](https://docs.adaptionlabs.ai/inference-stacks/key-concepts) |
| A dataset needs a **ready retrieval index** before it is searchable | [Key concepts](https://docs.adaptionlabs.ai/inference-stacks/key-concepts) |
| Dataset listing: `GET /datasets` (paginated, `search`, status filter) | [List datasets](https://docs.adaptionlabs.ai/api/python/resources/datasets/methods/list) |
| Retrieval index: `POST`/`GET /datasets/{id}/retrieval-index` | [API Reference](https://docs.adaptionlabs.ai/api) |

### 6.2 Endpoint existence probe (executed, unauthenticated, read-only)

No credits spent. `401` = path exists and needs auth; `404` = path does not exist.

| Request | Status |
| --- | --- |
| `GET /api/v1/models` | **401** |
| `GET /api/v1/datasets` | **401** |
| `POST /api/v1/responses` | **401** |
| `POST /api/v1/chat/completions` | **401** |
| `GET /api/v1/definitely-not-a-real-endpoint` (control) | **404** |

The control request proves the 401s are genuine authorisation responses, not a
catch-all. The 401 also returned `Vary: Origin` and
`Access-Control-Allow-Credentials: true`.

### 6.3 Authenticated discovery — **BLOCKED**

`npm run probe:adaption` was executed and correctly refused:

```
FAILED  ADAPTION_API_KEY is not set.
```

| Discovery item | Result |
| --- | --- |
| API connectivity | **confirmed** (unauthenticated 401s, not timeouts) |
| Available AI models | **not discovered** — needs key |
| Actual dataset ID | **not discovered** — needs key |
| Dataset processing status | **not verified** — needs key |
| Dataset indexing / retrieval availability | **not verified** — needs key |

**Nothing was invented to fill these gaps.** The dataset ID is not hardcoded anywhere
in the repository.

---

## 7. Missing credentials and permissions

1. **`ADAPTION_API_KEY`** — the only blocker. Create it at
   <https://adaptionlabs.ai/app/settings?tab=api_keys>, paste into `.env.local`, then run
   `npm run probe:adaption`.
2. **Inference scope on the key** — unknown until probed. A `403` on `GET /models` would
   mean the key lacks inference permission.
3. **GitHub access** — no `gh` CLI, no token. Either install `gh` or create the private
   repository manually on github.com and supply the URL.
4. **Retrieval index state** — unknown; if the index is not ready, `file_search` cannot
   be used and Phase 3 falls back to catalog grounding until it is indexed.

---

## 8. Risks and next steps

| Risk | Severity | Mitigation |
| --- | --- | --- |
| **OneDrive slows and locks installs.** `npm install` ran >10 min and stalled twice. | **High** | Move the project to `C:\dev\labready-ai` (outside OneDrive) before Phase 1. This is the single highest-value action available. |
| No API key → AI features unbuildable/unverifiable | **High** | Everything is built against an `AiProvider` interface with an offline `demoProvider`, so UI work proceeds; live verification happens the moment the key lands |
| Dataset retrieval index not ready | Medium | Probe it; if unindexed, index in the Adaption app (does not import a new dataset) or fall back to catalog grounding |
| Credit burn during judging | Medium | `max_output_tokens` caps, input length limits, per-IP rate limiting, short-lived response cache |
| Secret leak into Git | **High impact** | `.env*` ignored except `.env.example`; key server-side only; no `NEXT_PUBLIC_` key; grep for `pt_live_` before any visibility change |
| Scope: 7 features in hackathon time | Medium | Each feature ships a working v0 in Phase 3; only circuit-image input may be cut |
| No `gh` CLI | Low | Manual repo creation, or install `gh` |

### Recommended next steps, in order

1. **Provide `ADAPTION_API_KEY`** in `.env.local` → I run the probe and report the real
   model list, dataset ID, status, and index state.
2. **Decide on the OneDrive move** (strongly recommended before Phase 1).
3. **Create the private GitHub repo** and give me the URL.
4. On approval: **Phase 1** — design system, layout, dashboard, navigation.

---

## 8b. Verification evidence

| Check | Command | Result |
| --- | --- | --- |
| Dependencies install | `npm install --no-audit --no-fund` | **exit 0** — `added 28 packages, and changed 21 packages in 7m` |
| Type-check + production build | `npm run build` | **exit 0** — "Compiled successfully in 2.2s", "Finished TypeScript in 25.3s", routes `/` and `/_not-found` prerendered |
| Lint | `npm run lint` | **exit 0** — no findings |
| Probe guard (no key) | `node scripts/probe-adaption.mjs` | correctly refused: `FAILED ADAPTION_API_KEY is not set.` |
| Secret scan | regex over the tree for `sk-`, `ghp_`, `github_pat_`, `AKIA`, private-key headers | **no matches** |
| Ignore rules | `git status` | `.env.local`, `node_modules/`, `.next/`, `.oxcode-memory/` all absent |

The 7-minute install for 28 packages is the OneDrive penalty, not a package-size issue.

---

## 9. Compliance with Phase 0 restrictions

| Restriction | Status |
| --- | --- |
| No additional datasets imported | ✅ none |
| No dataset expansion or training | ✅ none |
| No credits spent | ✅ only unauthenticated GETs and 401/404 probes |
| No paid model calls | ✅ zero inference requests |
| No secrets exposed | ✅ no key exists; probe redacts by design |
| No secrets in GitHub | ✅ `.env.local` ignored; `.env.example` empty |
| No invented endpoints / IDs / results | ✅ gaps recorded as "not discovered" |
| No fake AI responses | ✅ no AI code written yet |
| Repository not made public | ✅ no remote configured at all |
