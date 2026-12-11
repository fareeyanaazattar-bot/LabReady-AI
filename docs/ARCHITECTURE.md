# Architecture

## 1. Shape of the system

LabReady AI is a single Next.js application. The browser never talks to Adaption
directly; every AI call passes through a server-side route handler that holds the key.

```
┌──────────────────────────────────────────────────────────────┐
│ Browser (React client components)                            │
│   dashboard · assistant · experiments · calculator ·         │
│   circuit · troubleshoot · viva · report                     │
└───────────────┬──────────────────────────────────────────────┘
                │ fetch / SSE
┌───────────────▼──────────────────────────────────────────────┐
│ Next.js route handlers  (server only)                        │
│                                                              │
│   lib/ai/provider.ts ──► adaptionProvider ──► Adaption API   │
│                     └──► demoProvider (offline catalog)      │
│   lib/ai/schemas.ts  ──► Zod validation + one repair retry   │
│   lib/validation/    ──► request validation + rate limiting  │
├──────────────────────────────────────────────────────────────┤
│ Deterministic core (no network, no AI)                       │
│   lib/calc/*        calculator engine, unit tested           │
│   lib/troubleshoot/ rules engine                             │
│   lib/data/*        curated experiment catalog (JSON)        │
└──────────────────────────────────────────────────────────────┘
```

## 2. Why the calculator is not AI

A language model asked for `V = IR` will usually be right and occasionally be
confidently wrong — and a student has no way to tell which. Every calculation in
LabReady AI is plain TypeScript with:

- Zod-validated numeric inputs and unit handling,
- explicit guards (division by zero, negative resistance, out-of-range values),
- a returned **formula, substitution, and result**, so the student sees the working,
- a Vitest suite covering each calculator.

The AI is used for explanation, not arithmetic.

## 3. The AI provider interface

`lib/ai/provider.ts` defines one interface so the live service can be swapped without
touching a single route:

```ts
export interface AiProvider {
  readonly kind: "live" | "demo";
  streamAnswer(req: AnswerRequest): AsyncIterable<string>;
  generateStructured<T>(req: StructuredRequest<T>): Promise<T>;
  health(): Promise<AiHealth>;
}
```

- `adaptionProvider` implements it against the Adaption Responses API.
- `demoProvider` returns curated catalog content and is always available.

Selection is by configuration, never by silent fallback at request time. The UI shows
which provider answered.

## 4. Request flow, end to end

1. Client component collects input and POSTs to `/api/ai/<feature>`.
2. Route handler validates the body with Zod, applies a per-IP rate limit, and rejects
   oversized input.
3. Handler builds the prompt from `lib/ai/prompts/*` plus catalog context.
4. Handler calls `provider.streamAnswer` or `provider.generateStructured`.
5. Streaming: Adaption SSE deltas are forwarded to the browser as a `ReadableStream`;
   the client aborts cleanly if the user navigates away.
6. Structured features: the JSON response is Zod-parsed; on failure, one repair retry;
   on second failure, a typed error to the UI.
7. The UI renders Markdown safely, with citation chips and an explicit provider badge.

## 5. Data and persistence

| Data | Where it lives | Why |
| --- | --- | --- |
| Experiment catalog (14 experiments) | `lib/data/experiments/*.json`, in the repo | Offline truth, no DB needed |
| Fault rules | `lib/troubleshoot/rules.ts` | Deterministic, instant |
| Calculator history | `localStorage` | Convenience only |
| Chat sessions | `sessionStorage` | No accounts in the MVP |
| Generated reports | `localStorage`, exported as Markdown / print-to-PDF | Students review and edit |

**No database in the MVP.** A database is introduced only if the product needs
accounts or shareable report links, and then behind `lib/store` so nothing else changes.

## 6. Design system

- Dark navy navigation rail against a light content surface: long AI answers read well
  in light mode, and reports print cleanly.
- Cyan-to-blue accent for interactive elements, amber for warnings and fault severity.
- Inter for UI, JetBrains Mono for numbers, units, and formulas.
- Cards, tables, and badges rather than a chat-only layout.
- Responsive: navigation collapses to a bottom sheet; dense tables collapse to cards
  below 640px.
- WCAG AA contrast; visible focus rings; `aria-live` on streaming output.

## 7. Implementation phases

| Phase | Scope |
| --- | --- |
| **0** | Environment, scaffold, Git, docs, Adaption probe |
| **1** | Design system, layout, dashboard, navigation |
| **2** | Experiment catalog, experiment pages, calculator engine + tests |
| **3** | AI provider layer, streaming assistant, viva, report, troubleshoot endpoints |
| **4** | Circuit explainer, troubleshooting rules engine |
| **5** | Report editor, Markdown export, print stylesheet |
| **6** | Responsive/a11y pass, Vercel deploy, README screenshots, demo rehearsal |

## 8. Non-negotiables

1. No secret ever reaches the client bundle or Git history.
2. No fabricated AI response, dataset ID, or "connected" status.
3. No AI-generated arithmetic where a formula can be computed.
4. Every AI output is labelled, and grounded output cites its source.
