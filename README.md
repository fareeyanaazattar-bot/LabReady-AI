# LabReady AI

**A practical engineering laboratory companion for experiments, circuits, calculations and viva preparation.**

LabReady AI brings the laboratory workflow into one responsive workspace for electronics and electrical engineering students. It combines curated experiment guides, interactive circuit views, deterministic calculators, viva practice, troubleshooting and a lab report workflow.

## Problem statement

During a laboratory session, students often need to switch between handwritten manuals, circuit diagrams, calculators, previous observations and viva notes. This makes it difficult to verify connections, understand working principles and identify whether a result is plausible.

## Our solution

LabReady AI provides a shared source of experiment and circuit information in a single application. It keeps calculations reproducible, marks idealized circuit values clearly and uses honest unavailable states for experiments without a verified diagram or topology.

## Target users

- ECE and EEE undergraduate students
- Laboratory instructors and teaching assistants
- Students preparing viva examinations
- Students writing and reviewing laboratory reports

## Main features

### Experiment Guide

- 10 curated experiment records
- Aim, apparatus, theory, procedure, formulas, observations, precautions and viva questions
- Verified experiment-specific circuit scenes where available
- Student-authored experiments stored locally
- Printable guide and observation workflow

### Circuit Explainer

- 15 circuit models across basic electrical and electronic circuits
- Experiment search and suggestions
- Scalable SVG schematics with selectable components
- Current, Voltage, Resistance, Waveform, Theorem and Input/Output analysis
- Structured Thevenin, Norton and Kirchhoff circuit stages
- Graph-backed topology validation for mapped generic circuits

### Electrical Calculator

Six deterministic tools:

1. Ohm's Law and Power
2. Resistor Networks
3. Voltage Divider
4. RC Time Constant
5. Capacitive Reactance
6. Inductive Reactance

Each result includes the formula, substitutions and assumptions. These tools do not perform laboratory measurements or consult a language model.

### AI Lab Assistant

- Local retrieval from LabReady AI's own experiment, circuit, viva and troubleshooting content
- Deterministic calculator answers
- Optional configured provider fallback
- Explicit provenance and citation validation
- Safe failure behavior when the provider or configuration is unavailable

When a provider fallback is configured, an unresolved question can take approximately 45 seconds before its provider timeout completes. This is not a typical local knowledge-base response time.

### Other lab tools

- Viva Questions: search, difficulty filters, bookmarks and practice sessions
- Troubleshooting: ranked fault causes and step-by-step diagnosis
- Lab Report Generator: experiment selection, observations, calculations, preview and print/PDF workflow

## Technology stack

| Area | Technology actually used |
| --- | --- |
| Framework | Next.js 16 with App Router |
| UI | React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Icons | Lucide React |
| Fonts | Inter, Instrument Serif and JetBrains Mono |
| Data storage | IndexedDB for experiments and saved conversations; localStorage for small preferences and drafts |
| Testing | Node test runner with TypeScript compilation |
| AI integration | Optional Adaption Responses API integration through server-side route handlers |
| Local development | npm and Next.js CLI |

No database server, account system or third-party browser SDK is required for the core offline features.

## Install and run locally

Requirements:

- Node.js 24 or a compatible current Node.js release
- npm

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Production build

```bash
npm run build
npm start
```

### Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create the optimized production build |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm test` | Compile and run the automated test suite |
| `npm run probe:adaption` | Check optional provider configuration |

## Optional AI setup

Live AI and internet research are optional. Copy the environment template and add values only in `.env.local`:

```bash
copy .env.example .env.local
```

The key is read only by server route handlers. Never commit `.env.local` or place a provider key in a `NEXT_PUBLIC_*` variable.

The core LabReady AI experience remains usable without provider credentials.

## Project architecture

```text
app/
  Dashboard and route handlers
  Assistant, Calculator, Circuit, Experiment, Report, Viva and Troubleshooting pages

components/
  Feature components and shared UI primitives

lib/
  Canonical experiment and circuit records
  Deterministic calculator engine
  Retrieval and assistant logic
  Troubleshooting, viva and report data
  Adaption provider integration
  IndexedDB and browser storage

tests/
  Unit and React-rendered test suites

docs/
  Architecture, audits and implementation reports
```

The curated Experiment and Circuit catalogues are maintained as TypeScript data rather than separate duplicate databases. Experiment-specific circuit scenes are attached to the canonical experiment records and are used by both the Guide and Circuit Explainer.

## Screenshots

Add judge-facing screenshots to this section before submission:

- `![Dashboard](docs/screenshots/dashboard.png)`
- `![Experiment Guide](docs/screenshots/experiment-guide.png)`
- `![Circuit Explainer](docs/screenshots/circuit-explainer.png)`
- `![Electrical Calculator](docs/screenshots/calculator.png)`
- `![AI Assistant](docs/screenshots/assistant.png)`
- `![Mobile workspace](docs/screenshots/mobile.png)`

Existing browser verification assets are also stored in [`docs/phase-5-screenshots/`](docs/phase-5-screenshots/).

## Known limitations

- **BJT Common Emitter Characteristics has no verified experiment-specific diagram.** The application shows an honest unavailable state instead of substituting an unrelated BJT schematic.
- **Series and Parallel Resonance has no verified circuit topology.** It remains an informational guide but does not claim a matching interactive circuit.
- Calculator values and circuit solver outputs are **idealized textbook or illustrative values**. They are not actual laboratory measurements.
- Where a circuit variant could not be verified, the app keeps the written experiment guide and clearly identifies the missing diagram or configuration limitation.
- AI provider fallback can take approximately 45 seconds to time out or return a response.
- Provider retrieval and live web research require valid server-side configuration and available provider access.
- Generic circuit models are educational idealizations, not SPICE simulations or laboratory measurements.

## Future scope

- Verified diagrams for BJT Common Emitter Characteristics and Series/Parallel Resonance
- Additional experiment-specific rectifier and RC configurations
- More complete circuit netlists and graph validation coverage
- Connection of additional institutions and syllabus variants
- Optional live provider cost and usage controls
- Optional account and shared laboratory report synchronization

## Repository verification

Before submission, run:

```bash
npm test
npm run lint
npm run build
```

No implementation change is required for the README. The application does not require a paid provider call for its local calculators, guides or circuit views.
