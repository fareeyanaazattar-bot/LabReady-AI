# Phase 1 technical audit — LabReady AI

**Date:** 2026-12-11
**Auditor:** OxCode
**Scope:** the Phase 1 implementation as it exists on disk — dashboard, design system,
navigation, the six electrical calculators, and the test suite.
**Method:** read every source file, then verify behaviour rather than reading it. The
calculators were checked by loading the real engine (compiled by `npm test` into
`.test-dist/`) and recomputing each result independently from first principles:
**2,096 assertions, all passing.** No file was modified during this audit, no
dependency was installed, and no external API was called.

---

## 1. Verdict

| Question | Answer |
| --- | --- |
| Do the six calculators compute correctly? | **Yes.** Formulas, SI conversions, validation and extreme-value handling all verified independently. |
| Do the tests, lint and build pass? | **Yes.** 156/156 tests, 0 lint findings, clean production build (Phase 1.2). |
| Is the UI intact and honest? | **Yes.** §5.1–5.3 were fixed in Phase 1.1, §5.4/§5.5/§5.7 in Phase 1.2, and §5.6 plus the form-control border contrast in Phase 2. Only the §5.8 latent engine traps remain open. |
| Is it ready to push to GitHub? | **Not yet.** No git remote exists and every Phase 1 file is uncommitted (§6.1). |
| Is it ready to deploy to Vercel? | **Technically yes, after §6.1–6.4.** It builds, needs no environment variables, and reads no secrets. |

Nothing here blocks a demo. Everything in §5 is a polish or honesty item, not a
wrong answer.

---

## 2. Architecture and technology stack

| Layer | Choice | Where |
| --- | --- | --- |
| Framework | Next.js **16.5.1**, App Router, Turbopack | `package.json`, `next.config.ts` |
| Language | TypeScript **strict** | `tsconfig.json` |
| UI | React **19.3.1**, server components by default; three client islands | `components/` |
| Styling | Tailwind CSS **v4.3.3** with `@theme inline` semantic tokens | `app/globals.css` |
| Icons | `lucide-react` **1.90.0** | `components/layout/nav-icons.tsx` |
| Fonts | Inter, Instrument Serif, JetBrains Mono via `next/font/google` | `app/layout.tsx` |
| Tests | **Node's built-in runner** via a Vitest-shaped harness | `tests/support/harness.ts` |
| Build step for tests | `tsc -p tsconfig.test.json` → `.test-dist/` (gitignored) | `tsconfig.test.json` |
| Local Node | v24.15.0 / npm 11.12.1 | verified |

**Routes that exist:** `/` and `/calculator` only. Everything else in the navigation
is a disabled row, and the URL 404s — verified for all six planned paths.

**Client/server split.** Only three components are `"use client"`: the nav rail
(needs `usePathname`), the top bar + drawer (needs open state), and the theme toggle
(needs `localStorage`). The calculator workbench is also a client island. Everything
else renders on the server, which is why the dashboard ships as static HTML.

**The calculator engine is isolated.** `lib/calc/` has no imports outside itself, no
I/O, and no framework code. That is what makes it testable without a DOM, and it is
the reason the arithmetic can be trusted where a model could not be.

**Token architecture.** `:root` declares `--lr-*` runtime variables for light;
`[data-theme="dark"]` overrides them; `@theme inline` maps them onto Tailwind names
(`--color-ink` → `var(--lr-ink)`). A theme switch therefore repaints instead of
rebuilding, and no component contains a raw hex value. Verified in the compiled CSS:
`--lr-app`, `[data-theme=dark]`, `.lr-glass`, `.lr-label` and `.font-serif` are all
present and correctly resolved.

---

## 3. Verified working features

| Surface | State | Evidence |
| --- | --- | --- |
| Dashboard | Working, static | `/` returns 200, 84 KB HTML, all seven tool cards and three status cards present |
| Navigation (desktop rail) | Working | 268 px rail at ≥1024 px, active row with accent bar, "Soon" chips on planned tools |
| Navigation (tablet rail) | Working | 72 px icon rail at 768–1023 px |
| Navigation (mobile drawer) | Working, a11y gaps | drawer below 768 px; Escape/backdrop/destination all close it |
| Theme toggle | Working | storage key identical in the toggle and the pre-paint bootstrap script (verified programmatically) |
| Dark theme | Implemented | full token set in `app/globals.css:180-227`; compiled CSS contains the selector |
| Electrical Calculator | Working, 6 tools | `/calculator` returns 200; all six names, `Deterministic`, `Calculate`, `Clear` present |
| Calculator engine | Working, verified | 2,096 independent assertions (§4) |
| Test suite | Working | `npm test` → 156 tests, 35 suites, 156 pass, 0 fail (113 engine + 43 React) |
| Reduced motion | Implemented | `app/globals.css:272-285` collapses every animation and transition |

---

## 4. Calculator verification results

**Method.** The compiled engine was loaded directly and each result compared against a
recomputation written independently in the audit script — not against the project's own
expected values, so an engine bug could not hide behind a test that shared its
assumption. Identity checks were used where they are stronger than a fixed answer.

| # | Calculator | Formulas checked | Result |
| --- | --- | --- | --- |
| 1 | Ohm's Law & Power | `V=I·R`, `P=V·I=I²·R=V²/R` for all six input pairs | **Correct.** 117-case sweep: `V=I·R` and `P=V·I` hold on every result; supplied values returned unchanged |
| 2 | Resistor Networks | `R_eq=ΣRᵢ` (series), `1/R_eq=Σ1/Rᵢ` (parallel) | **Correct** on 6 networks (2–5 resistors); parallel always < smallest, series always > largest |
| 3 | Voltage Divider | `V_out=V_in·R₂/(R₁+R₂)`, `I=V_in/(R₁+R₂)`, `P=V·I` | **Correct.** KVL (`V_R1+V_out=V_in`) and power conservation (`P_R1+P_R2=P_total`) hold on all 4 cases |
| 4 | RC Time Constant | `τ=RC`, `f_c=1/(2πτ)`, `t₆₃=τ`, `t₉₉=5τ` | **Correct** on 4 cases |
| 5 | Capacitive Reactance | `X_C=1/(2πfC)`, `T=1/f` | **Correct** on 3 cases |
| 6 | Inductive Reactance | `X_L=2πfL`, `T=1/f` | **Correct** on 3 cases |

**Cross-calculator identity:** `X_C · X_L = L/C` at the same frequency — holds, which
means the two reactance solvers agree with each other and not just with their own tests.

**SI conversions.** All 24 unit options across 7 families were checked against an
independent table of true SI values: **0 failures.** Every field has exactly one
base unit (`scale === 1`), which is what `baseUnit()` depends on. Unit scaling was also
verified end-to-end through the form seam: `4.7` with `kΩ` reaches the engine as `4700`.

**UI path, all six driven exactly as the form does it** (string input → unit index →
`coerceFormValues` → `spec.solve`):

| Calculator | Input | Primary result | Other outputs |
| --- | --- | --- | --- |
| Ohm's Law | 12 V, 4.7 kΩ | `2.553 mA` | `V=12 V`, `R=4.7 kΩ`, `P=30.64 mW` |
| Resistor Networks | 100 + 220 + 330 Ω series | `650 Ω` | `n=3` |
| Voltage Divider | 9 V, 2.2 kΩ / 3.3 kΩ | `5.4 V` | `I=1.636 mA`, `P_total=14.73 mW`, `P_R1=5.891 mW`, `P_R2=8.836 mW` |
| RC Time Constant | 10 kΩ, 100 nF | `1 ms` | `f_c=159.2 Hz`, `t₉₉=5 ms` |
| Capacitive Reactance | 1 kHz, 1 µF | `159.2 Ω` | `T=1 ms` |
| Inductive Reactance | 1 kHz, 10 mH | `62.83 Ω` | `T=1 ms` |

Every value in that table is arithmetically correct.

**Invalid input.** 22 refusal cases probed — one value, three values, zero resistance,
negative power, zero current, zero frequency, zero capacitance, negative inductance,
one-resistor network, non-finite supply. Every one is refused **with a sentence that
explains why**, and none leaks `NaN` or `Infinity` into the message.

**Extreme values.** A 7×7 magnitude grid (`1e-300` → `1e300`) crossed with all six
calculators: no success ever carries a non-finite value or one that would render as
`—`. Inputs whose intermediate exceeds double precision are refused
(`lib/calc/circuits.ts:34-48`), which is the honest outcome.

**Consistency check that could have failed and did not:** no code path can return a
success with negative power. Negative voltage with positive resistance yields positive
power (`P=V²/R`), and the only route to a negative product (`V·I` with opposite signs)
implies negative resistance, which the final guard rejects.

---

## 5. Bugs and issues discovered

> **Phase 1.1 status.** §5.1, §5.2 and §5.3 have since been fixed, each with
> regression tests. §5.4–5.7 remain open. The findings below are left as written so
> the record of what was found stays intact — read them as history, not as current
> state.

### 5.1 Ohm's Law highlights an input instead of the answer — *fixed in Phase 1.1*

`lib/calc/ohms-law.ts:191-196` always returns outputs in the order `V, I, R, P`, and
`components/calculator/calculator-results.tsx:56` treats `outputs[0]` as the primary
result and renders it as the large highlighted number.

Enter 12 V and 4.7 kΩ and the biggest number on the screen reads **12 V** — a value the
student just typed — while the answer they wanted, **2.553 mA**, sits in a small
supporting card. For every other calculator the primary output is the computed one, so
this is an inconsistency as well as a hierarchy problem. The arithmetic is right; the
emphasis is wrong.

**Resolved in Phase 1.1.** `CalcSuccess.primary` now carries the symbol of the derived
quantity, and `calculator-results.tsx` highlights that symbol, falling back to
`outputs[0]` when it is absent. All six input pairs lead with a computed value — never
an input — and 12 V across 4.7 kΩ now leads with **2.553 mA**.

### 5.2 Resistor Networks cannot skip a middle resistor — *fixed in Phase 1.1*

`lib/calc/registry.ts:113-117` marks `r1` and `r2` as `required` while `r3`–`r5` are
optional, but `present()` in the same file collects whichever fields are filled. A
series chain of R₁ and R₃ is a perfectly ordinary lab question, and it is refused:

> R1 = 100, R2 = blank, R3 = 220 → *"Enter Resistor 2 before calculating."*

The engine would solve it correctly; only the form blocks it. Fixing it means treating
"at least two resistors" as the requirement instead of "fields 1 and 2".

**Resolved in Phase 1.1.** `r2` is optional like `r3`–`r5`, and `r1`'s hint now states
the real rule ("Enter at least two resistors"), which the engine already enforced.
R₁+R₃ solves: 100 + 470 → **570 Ω** series, **82.46 Ω** parallel. A single resistor is
still refused, with the engine's explanation. The series note no longer names
resistors the student did not enter.

### 5.3 Documentation no longer matches the code — *fixed in Phase 1.1*

- `docs/PHASE-1-REPORT.md` describes the **pre-redesign** interface: rail `#0a1526`,
  a cyan accent, `components/layout/mobile-nav.tsx` (deleted), "Light theme only"
  (§8.5 — dark mode now exists), and a 244 px rail (now 268 px). Its §2, §3, §7 and §8
  are materially wrong.
- `README.md` states as present things that do not exist yet: Zod validation,
  per-IP rate limiting, sanitised Markdown rendering, `localStorage` persistence
  (`README.md:51`, `README.md:96-97`). These are Phase 3 intentions, not Phase 1 facts.
  It also calls `tests/` "Vitest suites" (`README.md:112`).
- `README.md:87` and `docs/PHASE-1-REPORT.md:128` do agree on 96 assertions, which
  matches reality.

For a hackathon submission judged partly on honesty, this is the highest-value fix in
the list: the app itself never overstates what it does, but the README does.

**Resolved in Phase 1.1.** `docs/PHASE-1-REPORT.md` §2, §3, §7 and §8 now describe the
shipped interface — navy `#101b2d`, a 268 px rail with a 72 px tablet variant, the
floating pill top bar, the drawer, and the dark theme. `README.md` splits built from
planned features, removes the unsupported Zod / rate-limit / sanitised-Markdown claims,
and calls `tests/` what it is (node:test suites). Both cite 113 assertions.

### 5.4 Mobile drawer has no focus trap — *fixed in Phase 1.2*

`components/layout/mobile-drawer.tsx` set `role="dialog"` and `aria-modal="true"`, but
Tab moved out of the drawer into the page behind it, and the background was neither
`inert` nor `aria-hidden`. Escape and focus-restore were handled correctly; the trap was
the missing piece.

**Resolved.** The panel now traps Tab and Shift+Tab across its own focusable elements,
returns focus to the trigger on close, and reads `onClose` through a ref so that an
unrelated re-render cannot re-run the cleanup and pull focus back mid-session. The
background is still not `inert`; the trap makes that unnecessary for keyboard users, and
`aria-modal` already tells assistive technology to ignore the rest of the page. See §10.2.

### 5.5 The drawer closes on any click inside it — *fixed in Phase 1.2*

`components/layout/mobile-drawer.tsx` put `onClick={onClose}` on the wrapper around the
whole sidebar, so clicking a scrollbar, selecting text, or clicking the "Soon" label
dismissed the navigation.

**Resolved.** The wrapper now closes the drawer only when the click landed inside a link
(`event.target.closest("a")`), so a destination dismisses it and ordinary content does
not. The backdrop keeps its own handler.

### 5.6 Breadcrumb labels do not name destinations — *fixed in Phase 2*

`components/layout/top-bar.tsx:51-56` renders the group name (`Workspace` / `Lab tools`)
as a link to `/`. On the dashboard that link is a no-op; on the calculator page the word
"Workspace" is a surprising label for "go to the dashboard".

**Resolved in Phase 2.** The first crumb is now plain text — the group the current page
belongs to — and only the second crumb carries `aria-current="page"`. A crumb that leads
nowhere is no longer a link, so the bar never offers a control that does nothing.

### 5.7 Text contrast below WCAG AA — *fixed in Phase 1.2*

| Token | On | Was | Used for |
| --- | --- | --- | --- |
| `--lr-ink-muted #929dad` | white | **2.74 : 1** | `.lr-label` (10 px), input hints, placeholders, footer meta |
| `--lr-ink-soft #657286` | `#edf2f6` | **4.33 : 1** | body copy on the dashed empty state |

AA requires 4.5 : 1 for text this size. Both tokens were replaced and the filled button
was corrected as well; the full before/after table, measured with the WCAG relative
luminance formula, is in §10.1. Nothing about the palette's direction changed — the two
secondary greys were deepened just far enough to clear 4.5 : 1 on every surface they
actually land on, and white-on-blue buttons moved to a same-hue solid (`#2470e6`).

### 5.8 Latent traps — *not currently reachable*

- `formatEngineering` (`lib/calc/format.ts:39-55`) applies an SI prefix to whatever unit
  it is given, so `formatEngineering(0.4678, "%")` returns **`467.8 m%`**. No caller
  does this today — the divider note correctly uses `formatNumber`
  (`lib/calc/circuits.ts:213`) — but the function invites the bug that a previous audit
  had to fix. Worth a guard or a comment.
- `parseNumericInput` (`lib/calc/format.ts:70-76`) delegates to `Number()`, so `0x10`
  is accepted as **16**. Harmless, undocumented.

### 5.9 The console error in the dev log is stale — *verified not a current bug*

`.next/dev/logs/next-development.log` contains repeated
`Encountered two children with the same key, 'dashboard'`. It is **not** from the current
code:

- the entries are timestamped `00:00:04`–`00:00:09`, i.e. seconds after that dev server
  started, before the previous session fixed the sidebar ordering;
- `lib/nav.ts` now contains exactly one tool with `id: "dashboard"` (8 unique ids);
- a **fresh production server** rendering `/`, `/calculator` and `/calculator?x=1`
  logged **zero** warnings.

The log is append-only and outlived the fix. It can be deleted.

---

## 6. Security and deployment concerns

### 6.1 GitHub readiness — **not ready**

- **No git remote is configured** (`git remote -v` is empty).
- **Only two commits exist**, both Phase 0. Every Phase 1 file — the whole design
  system, dashboard, calculator and 96 tests — is uncommitted: 8 modified, 38 untracked.
  A `git push` today would publish a placeholder.
- `AGENTS.md` and `oxcode.hooks.json` are untracked local agent tooling and should not
  be committed. `.oxcode-memory/` is already ignored; `oxcode.hooks.json` should be too.
- No `LICENSE` file.

### 6.2 Secrets — **clean**

- No API route, no `lib/ai/`, no key read anywhere in the code.
- `.env.local` exists and is correctly ignored by `.env*` + `!.env.example`
  (`.gitignore:35-36`); it does not appear in `git status`.
- `.env.example` contains only empty values and comments.
- Nothing secret was read, printed or written during this audit.

### 6.3 Vercel readiness — **yes, after the items below**

| Check | Status |
| --- | --- |
| Production build | ✅ compiles, type-checks, both routes static |
| Environment variables required | ✅ **none** for Phase 1 |
| Runtime secrets read | ✅ none |
| `engines.node` | ⚠ absent — Next 16 needs Node ≥20.9. Pin it so a future default does not break the build |
| `next.config.ts:5-6` | ⚠ `cacheComponents` and `partialPrefetching` are newer flags; confirm the first deploy renders both routes |
| Google Fonts at build time | ⚠ `next/font/google` downloads Inter / Instrument Serif / JetBrains Mono during `next build`, so an offline build fails. Fine on Vercel |
| Serverless limits | ✅ no API routes, no function timeouts, no cold-start path |

### 6.4 Dependency hygiene

Four declared dependencies are imported nowhere: **`zod`**, **`react-markdown`**,
**`remark-gfm`** (intended for Phase 3) and **`vitest`** (`package.json:19-20,22,33`).
They are tree-shaken out of the client bundle, so this is install time and
supply-chain surface, not runtime weight. Removing `vitest` in particular would
remove a package that provably cannot run here.

---

## 7. Features still incomplete

| Feature | State | Honest in the UI? |
| --- | --- | --- |
| AI Lab Assistant | Not built — no provider layer | ✅ "Needs the AI provider layer" |
| Experiment Guide | Not built — no catalogue | ✅ "Needs the experiment catalogue" |
| Circuit Explainer | Not built | ✅ "Needs the AI provider layer" |
| Troubleshooting | Not built — no rules engine | ✅ "Needs the fault rules engine" |
| Viva Questions | Not built | ✅ "Needs the AI provider layer" |
| Lab Report | Not built | ✅ "Needs the AI provider layer" |
| Electrical Calculator | **Built and verified** | ✅ "Ready" |
| AI provider / key | Absent by design | ✅ "Offline demo", "Awaiting key", "Not configured" |

Planned tools are rendered as non-interactive rows and dashed cards, never as links,
and their planned routes 404 rather than showing an empty shell. No fake statistics,
user counts or performance metrics appear anywhere.

**Not covered by tests:** the React layer itself. `coerceFormValues` (the form→SI seam)
is tested, and all six calculators were driven through that seam during this audit, but
no test renders a component. A DOM test would close the last gap between "the engine is
right" and "the button wires the engine up".

---

## 8. Recommended next priority

**First: make the repository honest and publishable** (half a day).
Fix §5.3 so the README describes what exists, correct `docs/PHASE-1-REPORT.md`, ignore
`oxcode.hooks.json`, pin `engines.node`, remove the four unused dependencies, commit the
whole Phase 1 change set with a real message, and add a remote. This is cheap, it is
entirely within Phase 1, and it converts working code into a submittable project. Right
now the strongest part of the product — the verified engine — is invisible to a judge
who only sees the git history.

**Second: the three small correctness fixes** (§5.1 primary result, §5.2 resistor
skip, §5.4 focus trap, §5.7 contrast). All are under an hour each and none touches the
engine's arithmetic.

**Third: Phase 2 — the deterministic fault rules engine for Troubleshooting.** It is the
only remaining tool that can be built without an API key and without credits, it fits
the product's core argument (deterministic where it must be), and it makes the sidebar
more than one working item before any AI work begins.

Do **not** start the AI provider layer yet: the key is not configured and the user has
forbidden paid calls.

---

## 9. Reproducing this audit

| Check | Command | Expected |
| --- | --- | --- |
| Calculator suite | `npm test` | 156 tests, 156 pass, 0 fail |
| Lint | `npm run lint` | no output |
| Build + type-check | `npm run build` | "Compiled successfully", routes `/` and `/calculator` |
| Routes | `npm run dev`, then request `/` and `/calculator` | 200; `/experiments` etc. → 404 |

The independent recomputation used for §4 was a temporary script that loaded
`.test-dist/lib/calc/*.js` and recomputed every result from first principles; it was
deleted after the audit, as was a route checker and a production-server check.

---

## 10. Phase 1.2 — accessibility, React tests and artifacts

Phase 1.1 fixed the three correctness defects (§5.1–5.3). Phase 1.2 fixed the two
drawer defects (§5.4, §5.5), the contrast failures (§5.7), and closed the gap that
made the Ohm's Law and optional-R₂ fixes verifiable only at the engine level.

### 10.1 Contrast, measured

Every ratio below was computed with the WCAG 2.x relative-luminance formula
(`(L1 + 0.05) / (L2 + 0.05)`) against the actual token values, not estimated.
The light surfaces are `#ffffff` (panel), `#f4f6f8` (app), `#edf2f6` (`surface-2`)
and `#e3eaf1` (`surface-3`); the dark surfaces are `#101b2d`, `#0a1120`, `#16243a`
and `#1c2e47`.

**Light text — changed**

| Token | Was | Now | white | app | surface-2 | surface-3 |
| --- | --- | --- | --- | --- | --- | --- |
| `--lr-ink` | `#172033` | `#172033` | 16.27 | 15.02 | 14.43 | 13.41 |
| `--lr-ink-soft` | `#657286` | `#586475` | 4.88 → **6.01** | 4.50 → **5.55** | 4.33 → **5.33** | 4.02 → **4.95** |
| `--lr-ink-muted` | `#929dad` | `#5d6979` | 2.75 → **5.58** | 2.53 → **5.15** | 2.44 → **4.95** | 2.26 → **4.60** |

**Dark text — changed**

| Token | Was | Now | surface | app | surface-2 | surface-3 |
| --- | --- | --- | --- | --- | --- | --- |
| `--lr-ink` | `#eaf1fa` | `#eaf1fa` | 15.17 | 16.57 | 13.70 | 12.06 |
| `--lr-ink-soft` | `#9db0c8` | `#9db0c8` | 7.79 | 8.51 | 7.03 | 6.19 |
| `--lr-ink-muted` | `#73869d` | `#8497ae` | 4.62 → **5.77** | 5.05 → **6.30** | 4.17 → **5.21** | 3.67 → **4.58** |

Both secondary steps now clear 4.5 : 1 on every surface they can land on, in both
themes, while staying clearly lighter than `--lr-ink` — the hierarchy is intact.

**Filled buttons — changed**

| Pair | Was | Now |
| --- | --- | --- |
| white on light button | `#2878f0` **4.17** | `#2470e6` **4.63** |
| white on dark button | `#4b90f5` **3.18** | `#2470e6` **4.63** |
| button fill vs dark page | — | `#2470e6` on `#101b2d` **3.73** (still reads as raised) |

This is the only place two blues exist: `--lr-blue` stays the brand accent for text,
borders and focus rings, and `--lr-blue-solid` is the fill that carries white text. It
is a same-hue deepening, applied through `bg-accent-solid` in `components/ui/button.tsx`
and in the selected calculator tab of
`components/calculator/calculator-workbench.tsx`.

**Everything else measured, already passing**

| Pair | Ratio | Minimum |
| --- | --- | --- |
| `rail-ink #eef4fb` on rail `#101b2d` | 15.59 | 4.5 |
| `rail-ink-soft #94a7bd` on rail / rail-raised | 7.00 / 6.19 | 4.5 |
| `accent-strong #1a5ecb` on white / on `#e9f1fe` | 5.99 / 5.27 | 4.5 |
| `teal-strong #0c7b76` on `#e1f5f2` / white | 4.51 / 5.11 | 4.5 |
| `success-ink` on `success-soft` | 5.18 | 4.5 |
| `warn-ink` on `warn-soft` | 5.61 | 4.5 |
| `error-ink` on `error-soft` / white | 6.16 / 6.93 | 4.5 |
| teal dot on rail | 5.74 | 3 |
| warn dot on rail | 7.92 | 3 |
| focus ring `#2878f0` on white | 4.17 | 3 |
| focus ring `#56a5ff` on rail | 6.76 | 3 |
| focus ring `#9ccdff` on dark rail | 11.58 | 3 |

**Borders — measured, deliberately not changed**

| Pair | Ratio |
| --- | --- |
| `--lr-line #e2e8f0` vs white (light) | **1.23** |
| `--lr-line-strong #ccd8e4` vs white | **1.45** |
| `--lr-line #1e3048` vs `#101b2d` (dark) | **1.29** |

Card and table hairlines are decorative separators, which SC 1.4.11 does not cover.
Form controls are a different case: the input, the unit selector and the mode select
are identified by their border alone, so 1.23 : 1 is a genuine gap. Reaching 3 : 1
needs `#7d8ea2` in light (3.35 on white, 3.10 on the app surface) and `#55749b` in
dark (3.58 on `#101b2d`). **Not applied**, because a border that heavy is a visual
weight change across the calculator page and belongs with the redesign, not a
maintenance pass. It is the largest accessibility item still open — see §10.5.

### 10.2 Mobile drawer

`components/layout/mobile-drawer.tsx`, rewritten around three rules.

| Behaviour | Before | After |
| --- | --- | --- |
| Focus on open | close button | close button |
| Tab / Shift+Tab | **escaped to the page behind** | cycles inside the panel |
| Escape | closed | closed |
| Focus on close | returned to trigger | returned to trigger |
| Re-render while open | **could yank focus back to the trigger** | no effect |
| Click a destination | closed | closes |
| Click ordinary content | **closed** | does nothing |
| Click the backdrop | closed | closes |

The panel keeps `role="dialog"`, `aria-modal="true"` and `aria-label="Navigation"`, so
the trap and the modal semantics agree. `onClose` is read through a ref that is updated
in an effect, so the open/close effect depends on `open` alone — the parent passes a new
arrow function on every render, and the previous dependency array re-ran the cleanup on
any re-render.

Not done: the background is not marked `inert`. The trap covers keyboard users and
`aria-modal` covers screen readers, so this is a belt-and-braces improvement rather than
a defect.

### 10.3 React-layer test coverage

**What was possible.** No DOM implementation is installed: `jsdom`, `happy-dom`,
`linkedom`, `global-jsdom`, `@testing-library/react` and `react-test-renderer` are all
absent from `node_modules` (checked directly). `react-dom` **is** installed, so the
suites render the real components with `renderToStaticMarkup` — a genuine React render
through the same prop → JSX path Next uses when it server-renders the page. It is not a
browser and it is not a DOM; nothing here types into a field or clicks a button.

**What was added** — 43 assertions, 113 → 156:

| Suite | Covers |
| --- | --- |
| `tests/react/calculator-results.test.tsx` | all six Ohm's Law input pairs highlight the *derived* quantity (18 assertions); the other three quantities stay visible in the supporting cards; the headline is never `outputs[0]` when the answer is not the voltage; 12 V across 4.7 kΩ leads with **2.553 mA**; calculators with no named primary still fall back to the first output; the empty state, the refusal alert, and every working step render |
| `tests/react/calculator-workbench.test.tsx` | the Resistor Networks form marks R₁ required and leaves R₂ optional; R₁ + R₃ without R₂ coerces to `r2: null` and solves to **570 Ω**; a one-resistor network is still refused; a missing required field still names itself; for all six calculators the rendered required markers equal exactly what `coerceFormValues` refuses; one input and one unit selector per declared field |

**The tests bite.** Reverting the compiled component to the pre-fix behaviour
(`namedPrimary = undefined`, i.e. highlight `outputs[0]`) makes **10** assertions fail.
Re-marking R₂ as required in the compiled registry makes **3** fail. Both mutations were
reverted immediately and the build restored.

**Infrastructure needed to run them**

- `tsconfig.test.json` — added `jsx: "react-jsx"`, `baseUrl`/`paths` for `@/`, and
  `components/{calculator,ui}` + `components/layout/nav-icons.tsx` to `include`.
- `tests/support/resolve-alias.cjs` — TypeScript's `paths` only informs the type
  checker, so the emitted `require("@/…")` needed a 15-line resolver shim mapping `@/`
  to `.test-dist/`. Wired in through `--require` in the `test` script.
- `tests/support/harness.ts` — added `toBeDefined`, `toBeUndefined`,
  `toBeGreaterThanOrEqual` to the matcher set.
- `components/calculator/calculator-workbench.tsx` — gained an optional
  `initialCalculatorId` prop (defaults to the current behaviour) so a test can render a
  tab other than the default one.
- `components/calculator/calculator-results.tsx` — gained `data-primary-result` and
  `data-supporting-result` attributes, so the assertions target the result blocks rather
  than a CSS class.

**What is still not covered, and what it would take.** Typing, pressing Calculate,
switching tabs, the theme toggle, the drawer's focus trap and the contrast tokens are
all interactive or computed at runtime, so none of them is exercised by a server render.
Closing that gap needs three devDependencies, which were **not installed**:

```
npm i -D jsdom @testing-library/react @testing-library/user-event
```

`jsdom` supplies the DOM, `@testing-library/react` renders into it and exposes
`fireEvent`/queries, and `@testing-library/user-event` gives real keyboard and pointer
sequences for the drawer's focus trap. `@types/jsdom` is not required (jsdom ships its
own types). The suites would move to `node:test`'s `--experimental-strip-types` path or
stay on the current compiled setup with a `before`/`after` global install of jsdom.
This is the recommendation, not a completed step.

### 10.4 Artifacts and dependencies

| Artifact | What it is | Status | Recommendation |
| --- | --- | --- | --- |
| `AGENTS.md` | Written by `next dev`/`next build` from `node_modules/next/dist/server/lib/generate-agent-files.js`; it warns agents that this Next version differs from their training data. | **Generated.** Deleting it only means it reappears as an uncommitted change on the next `next dev`. | **Commit it**, or add it to `.gitignore` if you would rather not carry Next's text in the repo. Committing keeps the tree clean, which is what the file itself advises. |
| `oxcode.hooks.json` | OxCode's own workspace hook config: runs `npx tsc --noEmit` after each file edit, debounced 3 s. | **Configured, agent-only.** Nothing in Next, the build or the tests reads it. Deleting it silently removes the type-check feedback OxCode gives itself after edits; it has no effect on the shipped application. | **Keep it locally and add it to `.gitignore`** — it describes this workstation's tooling, not the product. |
| `vitest` (`^4.1.12`, devDependency) | The original test runner. It cannot collect a single test here ("Vitest failed to find the current suite", on 4.x and 5.x, every config shape, both pools, after a clean reinstall), so the suites run on `node:test` via `tests/support/harness.ts`. | **Unused.** No file imports it and no script invokes it. | **Remove it** — but that is a dependency change, so it needs your approval. Nothing else depends on it; the only cost of leaving it is a confusing entry in `package.json` and an extra install. |

### 10.5 Remaining technical risks

1. **No browser was used.** Every claim above about rendering, contrast and layout comes
   from server-rendered HTML, compiled CSS and computed ratios. The drawer's focus trap
   and click behaviour are verified by reading the code and by the build, not by pressing
   Tab in a real browser. That is the single biggest caveat in this document.
2. **Form-control border contrast — fixed in Phase 2.** `--lr-field-line` (`#7d8ea2`
   light, `#55749b` dark) now outlines inputs and the mode select at 3.10–3.91 : 1, while
   card hairlines stay at 1.23 : 1 as decorative separators. Measured in §11.2.3. **Interaction is untested** — see §10.3 for the three packages that would change that.
4. **`§5.6` is still open**: the breadcrumb's first crumb is the *group* name and links
   to `/`, so on the dashboard it is a no-op and on the calculator page "Workspace" is a
   surprising label for "dashboard".
5. **`§5.8` latent traps are still open**: `formatEngineering` will prefix a `%` if
   anyone passes one, and `parseNumericInput` accepts `0x10` as 16.
6. **One Next.js advisory remains in the dev console** — `Detected scroll-behavior:
   smooth on the <html> element`, asking for `data-scroll-behavior="smooth"` on `<html>`.
   It is pre-existing (`app/globals.css`, the `html` rule) and not an error; the fix is
   one attribute in `app/layout.tsx`, deliberately left for the redesign pass.
7. **Nothing is committed.** Phase 1, 1.1 and 1.2 together are ~40 files of working
   change with two Phase 0 commits beneath them and no git remote (§6.1). This remains
   the highest-value thing to do before any judging or deployment.

---

## 11. Phase 2 — premium interface redesign

Phase 2 changed presentation, navigation structure and routing. **No arithmetic was
touched**: `lib/calc/` is byte-identical to the audited version, and the 156 assertions
that cover it (engine and rendered components) still pass unchanged.

### 11.1 What changed

| Area | Change | File |
| --- | --- | --- |
| Navigation groups | The sidebar now matches the product's own module list: WORKSPACE holds Dashboard, LAB TOOLS holds all seven tools. The calculator moved into LAB TOOLS and the AI Lab Assistant gained a sidebar row (it was dashboard-only). "Troubleshooting" → **Troubleshooting Assistant**, "Lab Report" → **Lab Report Generator**. | `lib/nav.ts` |
| Breadcrumb | The group crumb is plain text instead of a link to `/`, so the bar never offers a control that does nothing (§5.6). | `components/layout/top-bar.tsx` |
| Hero | Supporting copy and CTA priority per the Phase 2 brief: **Open Calculator** is now the primary action, **Explore Lab Tools** the secondary. | `components/dashboard/hero.tsx` |
| Calculator shortcuts | New dashboard section listing all six calculators, generated from `CALCULATORS`, each deep-linking to its own route. | `components/dashboard/calculator-shortcuts.tsx`, `app/page.tsx` |
| Per-tool routes | `/calculator/<id>` for all six ids, statically enumerated with `generateStaticParams`; an unknown id is a 404. The shared screen lives in one component. | `app/calculator/[tool]/page.tsx`, `components/calculator/calculator-screen.tsx` |
| Two-panel workspace | Inputs on the left, result and working on the right at ≥1024 px, stacked below it. A "Result / SI units" header anchors the right panel. | `components/calculator/calculator-workbench.tsx` |
| Duplicate heading | The right panel now owns the "Result" heading, so the results component dropped its own "Results" label. | `components/calculator/calculator-results.tsx` |
| Form-control borders | New `--lr-field-line` token, used only by inputs and the mode select (§11.2). | `app/globals.css`, workbench |
| Scroll advisory | `data-scroll-behavior="smooth"` on `<html>`, which clears Next's `scroll-behavior` warning. | `app/layout.tsx` |

**One rejected approach, recorded so it is not retried:** reading the tool from a query
string (`?calc=rc-timing`) blocks prerendering under `cacheComponents: true` — the build
fails with *"Next.js encountered uncached or runtime data during prerendering"*. A
client-side hash read fixes that but trips `react-hooks/set-state-in-effect`. Static
per-tool routes avoid both and render the right tool in the first HTML byte.

### 11.2 Contrast, measured (Phase 2 additions)

| Pair | Ratio | Requirement |
| --- | --- | --- |
| Field border `#7d8ea2` on white | **3.35** | 3.0 (SC 1.4.11) |
| Field border `#7d8ea2` on app `#f4f6f8` | **3.10** | 3.0 |
| Field border `#55749b` on dark panel `#101b2d` | **3.58** | 3.0 |
| Field border `#55749b` on dark app `#0a1120` | **3.91** | 3.0 |
| Field border `#55749b` on dark `surface-2 #16243a` | **3.23** | 3.0 |
| Muted text `#5d6979` on white (unchanged from Phase 1.2) | **5.58** | 4.5 |
| Muted text `#8497ae` on `#101b2d` | **5.77** | 4.5 |

Card and table hairlines remain `#e2e8f0` at 1.23 : 1 — decorative separators, which
SC 1.4.11 does not cover, and lightening them would flatten the hierarchy.

### 11.3 Verification performed

| Check | Command | Result |
| --- | --- | --- |
| Tests | `npm test` | **156 pass, 0 fail** (35 suites) |
| Lint | `npm run lint` | **0 findings** |
| Build | `npm run build` | compiled; `/`, `/calculator` and all six `/calculator/<id>` static |
| Routes | `curl` against the dev server | `/` 200, `/calculator` 200, `/calculator/rc-timing` 200, `/calculator/not-a-calculator` **404** |
| Rendered markup | 39 assertions over the served HTML | **39/39** — nav groups and labels, seven cards, six shortcut hrefs, two-panel grid, "Result"/"SI units", empty state, `border-field-line`, one `aria-pressed="true"` |
| Deep link | `/calculator/rc-timing` | renders RC fields and **not** the Ohm's law form |
| Compiled CSS | `.next/static/chunks/*.css` | `--lr-field-line` in both themes, `.border-field-line`, `[data-theme=dark]`, `lr-glass`, `font-serif` all present |
| Dev console | `.next/dev/logs/next-development.log` | only successful compiles; the `scroll-behavior` warning stopped once the attribute landed |

### 11.4 Still open after Phase 2

1. **No browser was used.** Every layout claim comes from server-rendered HTML, compiled
   CSS and computed ratios. Breakpoints, the drawer, the theme toggle and hover states
   are implemented by construction and verified by reading code — not by looking at a
   page. This is the largest caveat in this document and it did not change in Phase 2.
2. **Interaction is still untested** (§10.3): no DOM implementation is installed, so
   typing, pressing Calculate, switching tabs and the focus trap remain uncovered.
3. **§5.8 latent engine traps** remain: `formatEngineering` will apply an SI prefix to a
   `%`, and `parseNumericInput` accepts `0x10` as 16. Neither is reachable today.
4. **Nothing is committed.** Two Phase 0 commits exist and there is still no git remote
   (§6.1). Every phase since is uncommitted working-tree change.

---

## 12. Phase 3A — Experiment Guide

Added after this audit was written. The findings above are unchanged: no
calculator formula, unit, validation rule or contrast token was touched. This
section records the new surface area and which of the standing risks now extend
to it.

### 12.1 What was added

| Item | Where |
| --- | --- |
| Content model and catalogue | `lib/experiments/` — `types.ts`, `electronics.ts`, `electrical.ts`, `index.ts` |
| Catalogue route | `app/experiments/page.tsx` |
| Detail route, statically enumerated | `app/experiments/[slug]/page.tsx` |
| Search, filter and cards | `components/experiments/experiment-browser.tsx` |
| Detail layout, section rail | `components/experiments/experiment-detail.tsx` |
| Editable observation tables | `components/experiments/observation-table.tsx` |
| Viva disclosures | `components/experiments/viva-list.tsx` |
| Print control | `components/experiments/print-button.tsx` |
| Print stylesheet | `app/globals.css` — `@media print` block |
| Navigation entry flipped to `ready` | `lib/nav.ts` |
| Tests | `tests/experiments/catalogue.test.ts`, `tests/react/experiment-views.test.tsx` |

Two shell components gained a `data-print="hide"` attribute so the sidebar and
the floating top bar disappear when printing. That is the only change outside
the new module.

### 12.2 Test and build counts after Phase 3A

| Check | Result |
| --- | --- |
| `npm run test` | **212 tests, 42 suites, 212 pass, 0 fail** (was 156) |
| `npm run lint` | **0 findings** |
| `npm run build` | clean; `/experiments` and all ten `/experiments/<slug>` routes statically prerendered |
| `/experiments`, `/experiments/zener-diode` | **200** |
| `/experiments/no-such-experiment` | **404** |
| `/` and `/calculator` | **200**, six calculators still offered |

### 12.3 Standing risks that now apply to the new module

1. **A11.4 item 1 (no browser) extends here.** The catalogue's responsive grid,
   the dark theme of the observation tables, the sticky section rail and the
   print layout have not been seen rendered. They are implemented with the same
   tokens and breakpoints as the rest of the app and verified through the build,
   but they are not visually confirmed.
2. **A11.4 item 2 (no DOM) extends here.** Typing into an observation cell,
   pressing Reset, collapsing a theory section and revealing a viva answer are
   covered by rendered-markup tests only. The controls are native `<details>` and
   `<button>` elements, which is why that gap is tolerable — but it is still a
   gap.
3. **A6.4 remains true.** Nothing is committed and there is still no git remote.
   The repository now contains a second working module that is uncommitted.

### 12.4 New risks introduced by this module

1. **Content accuracy is now a code property.** Ten experiments contain
   engineering prose. The worked-example arithmetic is recomputed by the test
   suite, but the theory, precautions and viva answers are reviewed by a human or
   not at all. Each experiment carries `contentNotes` naming exactly what a
   subject specialist should confirm.
2. **No circuit diagrams** (A3.4 of the phase brief permits this). The setup
   section is a wiring table of from → to with notes, plus an explicit
   instruction to sketch the circuit. A subtly wrong schematic would teach the
   wrong circuit, so none was drawn.
3. **Observations are in memory only.** They are not persisted and not uploaded,
   and the UI says so under every table. A student who navigates away loses their
   entries.
4. **The catalogue is not syllabus-mapped**, and the catalogue page states that
   explicitly rather than implying coverage.

---

## 12. Phase 3F — Lab Report Generator (record)

The audit above covers Phase 1. This section records what changed since, so the
document does not read as a description of an application that no longer exists.

### 12.1 What was added

A seventh working module at `/report`, built on the Experiment Guide's own content
and the tested calculator engine. Full detail in
[`PHASE-3F-LAB-REPORT-GENERATOR.md`](./PHASE-3F-LAB-REPORT-GENERATOR.md).

| Concern | Answer |
| --- | --- |
| Report text | Assembled from `lib/experiments` at the moment an experiment is chosen; no second copy exists |
| Reference vs student text | Every section carries `source`; reference sections print "from the experiment guide" and flip to "edited reference" when changed |
| Observations | Empty table, rows/columns/units editable, numeric warnings that never block, nothing pre-filled |
| Calculations | Free-text working, or the real engine via `lib/report/calc-bridge.ts`, inserted marked **computed** |
| Export | `window.print()` (Save as PDF) and copy-as-text. **No DOCX** — documented rather than faked |
| Persistence | `localStorage` drafts, reopen and delete, with the device limit stated in the UI |

### 12.2 The audit's open items, revisited

| § | Item | Status after 3F |
| --- | --- | --- |
| 5.4–5.7 | Drawer focus trap, click handling, muted contrast, breadcrumb | Fixed in 1.2 and Phase 2 |
| 5.8 | `formatEngineering` with `%`, `parseNumericInput` accepting `0x10` | **Still open.** Unreachable today: the report reuses the same engine, so it inherits the same latent traps |
| 10.3 | No DOM implementation installed | **Still open.** The report's interaction is covered by its pure model, not by typing in a browser |

### 12.3 New risk introduced by 3F

1. **`Date.now()` cannot appear in a prerendered client component.** `next build`
   fails on it. Draft ids are therefore minted on first save, not at creation, and
   `newId` is counter-based. Any future client component that reads the clock during
   render will hit the same wall.
2. **A saved draft is a snapshot.** Corrections to the Experiment Guide do not reach
   reports already written, which is correct for a document but means the two can
   disagree.
3. **One observation table per report**, so experiments with two measurement tables
   need columns rather than a second table.

### 12.4 Verification at the end of 3F

`npm test` 744/744 · `npm run lint` 0 findings · `npm run build` clean, `/report`
prerendered static · all seven routes return 200 · 21 assertions against the
server-rendered `/report` HTML.
