# Adaption integration contract

Everything in this document is either **(verified)** from Adaption's official docs and
our own unauthenticated probes, or **(unverified)** and explicitly marked as such.
Nothing here is invented.

Last checked: 2026-12-11.

---

## 1. Connection facts (verified)

| Item | Value | Source |
| --- | --- | --- |
| REST base URL | `https://api.prod.adaptionlabs.ai/api/v1` | [OpenCode integration](https://docs.adaptionlabs.ai/tools/opencode) |
| Auth header | `Authorization: Bearer pt_live_...` | [Create API keys](https://docs.adaptionlabs.ai/introduction/create-api-keys) |
| Key management | Settings → API keys, shown once, org-bound | same |
| Inference surface | OpenAI **Responses API** (also `/chat/completions`, `/models`) | [OpenCode integration](https://docs.adaptionlabs.ai/tools/opencode) |
| Streaming | SSE, `response.output_text.delta` → `response.completed` | [Generate a model response](https://docs.adaptionlabs.ai/inference-stacks/generate-a-model-response) |
| Dataset grounding | `tools: [{ type: "file_search", dataset_ids: [...] }]` | [Key concepts](https://docs.adaptionlabs.ai/inference-stacks/key-concepts) |
| Citations | returned as `file_citation` annotations on output text | same |
| Dataset list | `GET /datasets` (paginated, `search`, status filters) | [List datasets](https://docs.adaptionlabs.ai/api/python/resources/datasets/methods/list) |
| Retrieval index | dataset must be indexed; `POST /datasets/{id}/retrieval-index` to build, `GET` to check status | [API Reference](https://docs.adaptionlabs.ai/api) |

### Endpoint existence probe (unauthenticated, read-only)

We probed the base URL without a key. `401` means "this path exists and needs auth";
`404` means "no such path". This confirms the paths are real without spending credits.

| Request | Status | Meaning |
| --- | --- | --- |
| `GET /api/v1/models` | **401** | path exists, auth required |
| `GET /api/v1/datasets` | **401** | path exists, auth required |
| `POST /api/v1/responses` | **401** | path exists, auth required |
| `POST /api/v1/chat/completions` | **401** | path exists, auth required |
| `GET /api/v1/definitely-not-a-real-endpoint` | **404** | control: unknown paths 404, so the 401s are meaningful |

Response headers on the 401 also showed `Vary: Origin` and
`Access-Control-Allow-Credentials: true`, so CORS is handled server-side by Adaption.
That does not change our design: **we still call Adaption from the server only.**

---

## 2. Our dataset

| Field | Value | Status |
| --- | --- | --- |
| Dataset | `STEM-AI-mtl/Electrical-engineering` (imported from Hugging Face) | provided by team |
| Original rows | 1,131 | provided by team |
| Expansion | successful, 189 credits | provided by team |
| Account allocation | 1,250 credits | provided by team |
| **Adaption dataset ID** | **unknown** | must be read from `GET /datasets` |
| **Retrieval index ready?** | **unknown** | must be read from `GET /datasets/{id}/retrieval-index` |

The dataset ID is **not** hardcoded anywhere. The app discovers it at runtime and
caches the result. `ADAPTION_DATASET_ID` exists only as an optional override.

> Phase 0 could not complete this discovery because no API key was present in the
> environment. See `docs/PHASE-0-REPORT.md`.

---

## 3. Minimum requirements to connect

To move from "integration prepared" to "integration working", all six must hold:

1. **A valid API key** starting with `pt_live_`, present as `ADAPTION_API_KEY` in
   `.env.local` (local) and in Vercel environment variables (deployed). Never in Git.
2. **Inference permission** on the key — a `403` on `GET /models` means the key is
   scoped without inference access.
3. **At least one accessible model** — `GET /models` must return a non-empty list.
   Model availability varies per key, so we never assume a model exists.
4. **The dataset ID** — from `GET /datasets`, matching `STEM-AI-mtl/Electrical-engineering`.
5. **A ready retrieval index** on that dataset. Without it, `file_search` cannot be
   used and answers fall back to catalog grounding.
6. **Credits for inference.** The 1,250 allocation covers dataset work; model calls
   are billed per token. Our design caps tokens and caches repeats to stay cheap.

---

## 4. How the application calls it

```
Browser ──► /api/ai/*  (Next.js route handler, server only)
                          │
                          ├─ build grounded request
                          │    model, instructions, input,
                          │    tools:[{type:"file_search", dataset_ids:[ID]}],
                          │    max_output_tokens
                          │
                          └─► POST https://api.prod.adaptionlabs.ai/api/v1/responses
                                 Authorization: Bearer <server-side key>
                                 ──► stream text deltas back to the browser
```

Rules the implementation must follow:

- **Never** call Adaption from a client component. No `NEXT_PUBLIC_` key, ever.
- **Always** set `max_output_tokens` and an input length cap.
- **Validate** every AI JSON payload with Zod before it reaches the UI; retry once on
  a schema failure, then fall back rather than rendering garbage.
- **Never invent** a dataset ID, model ID, or success state. If the probe fails, the
  UI shows `degraded` or `demo`, not `live`.
- **Cache** identical prompts for a short window to control credit spend.

### Fallback ladder

| Level | Condition | What the student sees |
| --- | --- | --- |
| 1 | Key valid, dataset indexed | Live, grounded, with citation chips |
| 2 | Key valid, no index | Live, catalog-grounded, labelled as such |
| 3 | No key / no credits / provider error | Curated catalog content with an **Offline content** badge |

The badge is the honesty contract: the app never presents offline content as a model answer.

---

## 5. Explicitly out of scope

- No additional dataset imports.
- No further dataset expansion or training.
- No use of the Adaption MCP server (unnecessary for a server-rendered app).
- No OAuth flow — a server-side API key is the correct model for a single-tenant demo.
- No fabricated "connected" state during development.
