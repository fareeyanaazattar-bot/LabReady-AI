# Phase 7 — Visual analysis for the Troubleshooting Assistant

The Photo / video workspace in `/troubleshoot` used to end with a panel reading
**"Visual analysis is not connected"**. That was accurate: nothing was connected.
This phase connects it, and then removes the notice.

---

## 1. The exact cause

Nothing was broken. Three things were simply absent:

| Layer | State before | Evidence |
| --- | --- | --- |
| Request builder | `buildChatRequest` mapped every turn to `{ role, content: string }` | `lib/ai/adaption.ts` — a plain string per turn, so no image could be carried |
| Route | `/api/ai/chat` accepts text turns only | `app/api/ai/chat/route.ts` |
| Media handling | None | `app/api/` held four routes, none accepting binary or base64 |
| Capability flag | None | `lib/ai/config.ts` had `webSearch` and `fileSearch`, no vision |
| The panel itself | `setAnalysisUnavailable(true)` | A local boolean flip. The button transmitted nothing and the sentence under it was static copy |

So the notice was honest, and the defect was a missing backend rather than a
broken handler. Everything else in the workspace — the six-step guided setup,
camera capture, upload, evidence labels — worked and is untouched.

## 2. Provider

**Adaption Labs**, the provider the project was already configured for. No new
provider, no new dependency, no new credential.

The request shape is taken from the published reference rather than inferred:

> "Multimodal models, such as `qwen3.5-397b`, accept images alongside text. Send a
> message whose content contains `input_text` and `input_image` parts. The image
> can be a public URL or a base64 data URL."
> — Adaption, *Generate a model response* (`docs.adaptionlabs.ai/inference-stacks/generate-a-model-response`)

`npm run probe:adaption` (GET only, no inference) confirmed the key is live, the
model `qwen3.5-397b` is on it, and the retrieval index has succeeded. A single
real call then confirmed the key accepts `input_image` before any UI was built.

## 3. What was added

| File | Role |
| --- | --- |
| `lib/ai/vision.ts` | The request body, the seven-section parser, image validation, the setup text. Pure — no network, no DOM. |
| `lib/ai/media.ts` | Browser-side downscaling of a photograph before upload. |
| `app/api/ai/visual-analysis/route.ts` | The endpoint. Reads the key, validates, calls, parses. |
| `components/troubleshoot/visual-analysis-panel.tsx` | Consent, submit, loading, error + retry, and the rendered answer. |
| `lib/ai/config.ts` | New `vision` capability, so the UI states the truth from configuration. |
| `lib/ai/adaption.ts` | Optional `timeoutMs` on `callResponses`, used only by the image route. |
| `components/troubleshoot/camera-diagnosis.tsx` | Panel wired in, optional symptom field added, badge corrected. |

The chat route, the guided fault checks, `lib/troubleshoot`, the calculator and
every other page are unchanged.

## 4. Privacy

Media leaves the browser **only** after an explicit, per-submission consent tick.

- The consent text names the provider (Adaption Labs) and the host
  (`api.prod.adaptionlabs.ai`), and states that the files stay local until the box
  is ticked and the button pressed.
- Consent is **per submission**: it is cleared after every analysis, so a second
  analysis needs a second tick. A checkbox that stays ticked is one nobody reads.
- The badge on the workspace now reads **"Media stays local until you submit"**
  instead of the old "Media stays in this browser", which stopped being true.
- Photographs are redrawn at ≤ 1400 px and re-encoded as JPEG before upload, so a
  12 MB camera photo becomes a few hundred kilobytes. The original `File` is never
  modified and remains in the evidence list.
- `store: false` on every request, so nothing of the student's is retained
  provider-side.
- The key is read in the route handler from `process.env`. It is never sent to the
  browser and never appears in a response; the request body the browser sends
  carries no credential.

## 5. The seven sections

The model is instructed to answer under exactly these headings, and the parser
splits on them. A section the model omits renders as *"The model did not report
this section"* — it is never filled in on the model's behalf. An answer that used
no headings at all is shown as prose, labelled as such.

1. Observed symptoms
2. Identified components — every line marked `[visible]` or `[cannot confirm]`
3. Possible fault and reasoning
4. Step-by-step verification
5. Expected measurements — formulas and expected values, labelled as expected
6. Corrective action
7. Safety warnings

## 6. Data classification

Every analysis is **THEORETICAL**: it is a model's interpretation of a photograph.
It is not a measurement, and the panel says so three times — a
`THEORETICAL · AI INTERPRETATION` badge, a `NOT A MEASUREMENT` badge, and the
disclosure above the sections.

- **REFERENCE** data in this module comes from the external diagram search added
  in Phase 6, and is labelled with its source.
- **EXPERIMENTAL** data is anything the student types. It is passed to the model as
  "the student reports", never presented back as observed.

## 7. Video

Not implemented, and not implied. A recording is counted in the request
(`videoCount`) so the model is told a recording exists and will not claim to have
watched one; the prompt states that video was not analysed. The panel says the
same to the student.

## 8. Cost, measured

Every response reports the provider's own `usage`, and the panel displays the real
`cost` in credits — never an estimate.

| Call | Tokens | Credits |
| --- | --- | --- |
| Vision probe (1 image, short answer) | 1920 | 0.0044485 |
| Browser flow, 1 photo (first run, 2 harness assertions failed) | 1231 / 3924 | 0.0144 |
| Browser flow, 1 photo (final run) | 1999 / 4210 | 0.0158 |
| Route check, 2 photos | 1853 / 2556 | 0.00996515 |
| Route check, 2 photos (final run) | 1853 / 2634 | 0.01023815 |
| **Total for this phase** | | **≈ 0.0549 credits** |

No dataset was expanded, no model trained, no index rebuilt.

## 9. Verification

`node scripts/verify-visual-analysis.mjs` — 20 checks, real browser, one real call.
Drives the whole guided setup, attaches a 3200×2400 capture, refuses to submit
before consent, ticks it, submits, and reads the rendered answer.

`node scripts/verify-visual-route.mjs` — 8 checks against the live route: three
refusal paths (no image, non-image data URL, more than four) that cost nothing,
then one two-image call.

`npm test` covers the pure layer: request shape, section parsing, every image cap,
byte arithmetic and the resize rule.

## 10. Remaining limitations

- **Video is not analysed.** Stated in the UI and in the request.
- **The nav rail still says "Offline demo · AI provider not configured · No model
  is called and no credits are spent"** (`components/layout/nav-rail.tsx:107-141`).
  That is now false on this deployment. It is a global layout component on every
  page and was left alone because it is outside this task's scope; it should be
  driven from `/api/ai/status` instead of hardcoded.
- **No rate limiting or per-student quota.** One student can submit repeatedly; the
  only bound is the image caps and the provider's own limits.
- **The model can be wrong.** It can misread a marking or miss a component. The
  disclosure says so and directs the student to a multimeter and an instructor.
- **Photograph quality is the ceiling.** A blurry or badly lit photo produces a
  correspondingly weak analysis; nothing here can fix that.
- **The analysis is not saved.** Refreshing the page discards it, consistent with
  the rest of the workspace, which keeps everything in memory.
