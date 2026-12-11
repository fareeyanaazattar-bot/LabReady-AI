# LabReady AI

**Your Smart Companion for Engineering Laboratories.**

An AI-powered laboratory assistant for engineering students — built for the **Rack It Up 2026** hackathon.

LabReady AI helps ECE and EEE students prepare for, run, and write up lab experiments: it explains experiments, decodes circuit diagrams, does electrical calculations with visible steps, diagnoses common circuit faults, generates viva questions, and drafts editable lab reports.

> **Status: Phase 0 complete.** The project skeleton, documentation, Git repository, and Adaption API probe are in place. Application features are not implemented yet.

---

## Why this exists

A student walking into a power electronics lab has four problems at once: they do not know the aim, they do not recognise the circuit, their reading does not match the expected value, and they have a report due. Generic chatbots answer the last one badly because they do not know the lab manual, and they hallucinate formulas.

LabReady AI is built around three decisions that address that:

1. **Retrieval-grounded answers.** Explanations are grounded in a curated electrical-engineering dataset hosted on Adaption, with citations shown to the student.
2. **Deterministic calculations.** The calculator is plain, tested arithmetic — never a language model. A wrong formula from an LLM is worse than no answer.
3. **A real engineering interface.** A dashboard built for lab work, not a chat box with a sidebar.

---

## Features

| Feature | What it does | How it is computed |
| --- | --- | --- |
| **AI Lab Assistant** | Student-friendly answers to engineering questions | Adaption Responses API, streamed, dataset-grounded |
| **Experiment Guide** | Aim, components, theory, procedure, observations, result | Curated catalog + AI expansion |
| **Circuit Explainer** | Components, connections, and working principle | AI, with optional diagram image input |
| **Electrical Calculator** | V, I, R, P and related values with formulas and steps | **Deterministic TypeScript**, unit-tested |
| **Troubleshooting Assistant** | Ranked causes and fixes for common lab faults | Rules engine + AI for open-ended faults |
| **AI Viva Generator** | Viva questions with answers, difficulty, and marks | AI, schema-validated JSON |
| **Lab Report Generator** | Structured, editable report with export | AI draft + deterministic observation maths |

---

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | **Next.js 16 (App Router)** | One deploy, server-side API routes keep the key off the client, streaming built in |
| Language | **TypeScript (strict)** | Catch unit and shape errors at compile time |
| Styling | **Tailwind CSS v4** | Fast, consistent, responsive by default |
| Validation | **Zod** | Every API input and every AI JSON output is validated |
| AI | **Adaption Responses API** | Hosted models + retrieval over our imported dataset |
| Tests | **Vitest** | Deterministic calculator coverage |
| Hosting | **Vercel** | Push-to-deploy, environment variables, free tier |

No database in the MVP: reports and history live in `localStorage`. A database is added only if persistence or accounts are genuinely needed.

---

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Configure secrets
copy .env.example .env.local     # Windows
# then paste your Adaption API key into .env.local

# 3. Verify the AI connection (read-only, spends no credits)
npm run probe:adaption

# 4. Run the dev server
npm run dev
```

Open <http://localhost:3000>.

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm test` | Vitest suite |
| `npm run probe:adaption` | Read-only Adaption connectivity probe |

---

## Security

- The Adaption API key is **server-side only**. It is read from `ADAPTION_API_KEY` and is never sent to the browser or prefixed with `NEXT_PUBLIC_`.
- `.env.local` is gitignored; only `.env.example` (with empty values) is committed.
- AI output is rendered as sanitised Markdown — never injected as raw HTML.
- All API inputs are length-limited and Zod-validated; requests are rate-limited per IP.

If a key is ever exposed, rotate it immediately at
<https://adaptionlabs.ai/app/settings?tab=api_keys>.

---

## Repository layout

```
app/            Routes and API route handlers
components/     UI, layout, chat, calculator, report components
lib/            AI provider layer, calculator engine, data, validation
scripts/        Operational scripts (Adaption probe)
docs/           Architecture, integration notes, phase reports
tests/          Vitest suites
```

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full design and
[`docs/ADAPTION-INTEGRATION.md`](docs/ADAPTION-INTEGRATION.md) for the AI integration contract.

---

## Team

Built for Rack It Up 2026 by the LabReady AI team.

Architecture coordination: ChatGPT · Primary development: OxCode · Independent review: GitHub Copilot
