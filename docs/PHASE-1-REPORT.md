# Phase 1 report — LabReady AI

**Date:** 2026-12-11
**Scope:** design system, application shell, navigation, dashboard, deterministic
electrical calculator, and its test suite.
**Not in scope:** the AI provider layer, the experiment catalogue, the circuit
explainer, troubleshooting, viva questions, and the report generator. Those stay
planned and are labelled as such in the interface.

**Status: Phase 1 complete.** The dashboard and calculator run offline. No AI
provider is configured, no model was called, and no credits were spent.

---

## 1. What works now

| Surface | State | Where |
| --- | --- | --- |
| Dashboard | Working, static | `/` — `app/page.tsx` |
| Navigation | Working, responsive | `components/layout/` |
| Design system | Tokens + primitives | `app/globals.css`, `components/ui/` |
| Electrical Calculator | Working, 6 tools | `/calculator` — `components/calculator/` |
| Calculator engine | Working, unit-tested | `lib/calc/` |
| Test suite | **156 assertions passing** | `tests/calc/`, `tests/react/`, `npm test` |

The six calculators are Ohm's law & power, resistor networks (series/parallel),
voltage divider, RC time constant, capacitive reactance, and inductive
reactance. Each returns the answer, the formula, every substitution, and a note
when a result deserves one.

---

## 2. Design system

`app/globals.css` declares one set of semantic tokens twice — once for light, once
for dark — and maps them onto Tailwind v4 names with `@theme inline`, so a component
never contains a raw hex value and a theme switch repaints rather than rebuilds:

| Token group | Values |
| --- | --- |
| Surfaces | `--lr-app #f4f6f8` (page), `--lr-surface #ffffff` (panel), `--lr-surface-2 #edf2f6`, `--lr-surface-3 #e3eaf1` |
| Text | `--lr-ink #172033`, `--lr-ink-soft #657286`, `--lr-ink-muted #929dad` |
| Lines | `--lr-line #e2e8f0`, `--lr-line-strong #ccd8e4` |
| Rail | `--lr-rail #101b2d`, `--lr-rail-raised #17263b`, `--lr-rail-line #26394f`, `--lr-rail-ink #eef4fb` |
| Accents | blue `#2878f0` (action), bright `#56a5ff`, teal `#13a6a0` (engineering highlights), teal-soft `#e1f5f2` |
| Status | success `#169b70`, warning `#e5a33d`, error `#d9535d` |

- **Theme:** `[data-theme="dark"]` overrides every token with a deep-navy set. The
  toggle (`components/layout/theme-toggle.tsx`) writes `localStorage` and a pre-paint
  script in `app/layout.tsx` applies the stored value before first paint, so there is
  no flash. Both themes draw from the same token names — there is no second design.
- **Type:** Inter for UI, JetBrains Mono for every number, unit and formula, and
  Instrument Serif for the one editorial line in the dashboard hero
  (`next/font/google`, exposed as `--font-inter`, `--font-jetbrains-mono`,
  `--font-instrument-serif`).
- **Accessibility:** `:focus-visible` draws an accent ring everywhere, with a brighter
  variant on the navy rail. `prefers-reduced-motion` collapses every animation and
  transition (`app/globals.css`, the `@media` block at the end).
- **Known contrast gap:** `--lr-ink-muted` (#929dad) measures **2.74 : 1** on white,
  below AA, and is used for the 10–11 px uppercase labels. Documented in
  `docs/PHASE-1-AUDIT.md` §5.7 and not yet changed.
- **Primitives:** `Card` (+ header/body/footer), `Badge` (tone: neutral, accent,
  warn, success, rail), `Button` / `ButtonLink` (primary, secondary, ghost).

---

## 3. Navigation and layout

The shell adapts in three steps rather than two, so no breakpoint shows a cramped
version of a larger layout:

- **Desktop (≥ 1024 px):** a 268 px navy rail (`#101b2d`) pinned to the viewport,
  brand mark and subtitle, `WORKSPACE` and `LAB TOOLS` groups, an active row with a
  thin accent bar and tinted background, and a system-status panel at the foot
  ("Offline demo", "AI provider not configured") with a pulsing indicator.
- **Tablet (768–1023 px):** the same rail collapsed to 72 px, icons only, with the
  group labels hidden.
- **Mobile (< 768 px):** the rail is replaced by a floating pill top bar — translucent
  surface, thin border, soft shadow — carrying the breadcrumb, the run-mode chip and
  the theme toggle. Navigation opens as a slide-in drawer. Escape, the backdrop and
  choosing a destination all close it; `aria-expanded` / `aria-controls` describe the
  state. Known gaps: no focus trap, and the wrapper closes on any click inside it
  (`docs/PHASE-1-AUDIT.md` §5.4–5.5).
- **Honesty rule:** planned features render as disabled rows with a "Soon" chip and
  the reason attached (`item.awaiting` from `lib/nav.ts`) — they are never links.
  Only `/` and `/calculator` are navigable, because only those routes exist.


---

## 4. The calculator

`components/calculator/calculator-workbench.tsx` is generic over `CALCULATORS`.
It renders whatever `fields`, unit lists and `select` a spec declares, so a new
calculator is one entry in `lib/calc/registry.ts` plus a tested function — no UI
work.

- **Units:** the student types in whatever unit is convenient (4.7 kΩ); the
  workbench multiplies by `unit.scale` before calling `spec.solve`, so the engine
  only ever sees SI base units. A live line under each field shows the converted
  value ("= 4700 Ω").
- **Validation:** blank required fields and non-numeric text are reported before
  the engine runs; the engine itself refuses zero resistance, zero frequency,
  negative power and other non-physical input with an explanation instead of
  returning `Infinity` or `NaN`.
- **Headline result:** the engine names the quantity it derived
  (`CalcSuccess.primary`), and the results panel highlights that symbol rather than
  the first output. Ohm's law derives a different pair for each input combination,
  so 12 V across 4.7 kΩ leads with **2.553 mA** instead of repeating the 12 V the
  student just typed. The other five calculators leave `primary` unset and fall back
  to `outputs[0]`, which is already their answer.
- **Optional fields:** a blank field reaches the engine as `null`, never as `0`, and
  it is not marked required in the form. Resistor Networks therefore solves R₁ + R₃
  with R₂ left empty; the engine's "at least two resistors" rule is the real
  requirement, and R₁'s hint states it.
- **Output:** results, then the working as label → formula → substitution →
  result, then any notes. The result region is `aria-live="polite"`.
- **No AI:** nothing in this path calls a model. That is the point.

---

## 5. Test runner — what happened and why it changed

The suite was written against Vitest. **Vitest cannot collect a single test in
this environment**, and this was verified rather than assumed:

| Hypothesis | Evidence | Outcome |
| --- | --- | --- |
| Version bug | `vitest@5.1.2` and `vitest@4.1.12` both throw the byte-identical `TypeError: Cannot read properties of undefined (reading 'config')` on the first `describe` | rejected |
| Corrupt install | `node_modules/vitest` removed and reinstalled | rejected |
| Worker pool | `--pool=forks` and `--pool=threads` behave identically | rejected |
| Config shape | Same failure with a `.ts` config, a `.mts` config, and no config | rejected |
| Injected environment | `NODE_OPTIONS` unset; no `VITEST*`, `VITE_*` or `NODE_ENV` variables | rejected |
| `describe` specifically | A bare top-level `it()` fails too: `Error: Vitest failed to find the current suite`, with `globalThis.__vitest_worker__` present | rejected |

So the runner was replaced, not the tests. **Every assertion is unchanged.**
`tests/support/harness.ts` implements the Vitest-shaped API the suites use
(`describe`, `it`, `it.each`, `expect` with `toBe`, `toEqual`, `toBeCloseTo`,
`toBeGreaterThan`, `toBeLessThan`, `toHaveLength`, `toMatch`, `toContain`,
`toBeNull`, and `.not`) on top of `node:test` and `node:assert/strict`. Only
`import … from "vitest"` became `import … from "../support/harness"`.

`npm test` now runs `tsc -p tsconfig.test.json` (compiles `lib/calc` and the
suites to `.test-dist`, which is gitignored) and then
`node --test ".test-dist/tests/**/*.test.js"`. No extra dependency, no Vite, and
it works with the space in `C:\rackit hack`.

`vitest` is still listed in `devDependencies` but nothing imports it. It can be
removed with `npm uninstall vitest`, or kept for another machine where it does
run.

---

## 6. Verification evidence

| Check | Command | Result |
| --- | --- | --- |
| Calculator suite | `npm run test` | **exit 0** — `tests 156`, `suites 35`, `pass 156`, `fail 0` |
| Type-check + build | `npm run build` | **exit 0** — "Compiled successfully in 2.8s", "Finished TypeScript in 9.1s", routes `/`, `/_not-found`, `/calculator` |
| Lint | `npm run lint` | **exit 0** — 0 findings |
| Dev server | `npm run dev` | **ready in 1.9 s** at `http://localhost:3000` |
| Dashboard renders | `curl http://localhost:3000/` | **200**; contains "Made Smarter", "Explore Lab Tools", "Open Calculator", "AI Lab Assistant", "Viva Questions", "Lab Report", "Coming soon", "Offline demo" |
| Calculator renders | `curl http://localhost:3000/calculator` | **200**; contains all six calculator names, "Deterministic", "Calculate", "Units are converted to SI" |

The assertions cover: engineering-prefix formatting, input parsing, all six
Ohm's-law pairs, every invalid-input guard, series/parallel equivalence, divider
and RC and reactance maths, the registry contract (unique ids, positive unit
scales, blank input failing gracefully, the series/parallel toggle reaching the
engine), and — since Phase 1.2 — the React layer itself: which result the panel
highlights for each Ohm's-law input pair, that the supporting results stay visible,
and that the form's required markers agree with what validation refuses.

---

## 7. Files

**Created**

| File | Purpose |
| --- | --- |
| `lib/calc/types.ts` | `CalcValue`, `CalcStep`, `CalcOutcome` result shapes |
| `lib/calc/format.ts` | engineering prefixes, number formatting, input parsing |
| `lib/calc/units.ts` | unit options and their SI scale factors |
| `lib/calc/ohms-law.ts` | Ohm's law + power from any valid pair |
| `lib/calc/circuits.ts` | networks, divider, RC timing, X_C, X_L |
| `lib/calc/registry.ts` | declarative catalogue the UI renders |
| `lib/nav.ts` | navigation model, ready vs planned |
| `lib/utils.ts` | `cn()` class merge |
| `components/layout/app-shell.tsx` | rail + content shell |
| `components/layout/nav-rail.tsx` | desktop 268 px rail and tablet 72 px icon rail |
| `components/layout/top-bar.tsx` | floating pill top bar: breadcrumb, mode chip, theme toggle |
| `components/layout/mobile-drawer.tsx` | slide-in navigation drawer below 768 px |
| `components/layout/theme-toggle.tsx` | light/dark switch on `useSyncExternalStore` + `localStorage` |
| `components/layout/brand-mark.tsx` | LabReady AI logo mark |
| `components/layout/nav-icons.tsx` | icon map |
| `components/dashboard/hero.tsx` | dashboard hero and calls to action |
| `components/dashboard/tool-grid.tsx` | the seven tool cards |
| `components/dashboard/circuit-pattern.tsx` | masked circuit-trace SVG |
| `components/ui/card.tsx`, `badge.tsx`, `button.tsx` | design-system primitives |
| `components/calculator/calculator-workbench.tsx` | generic calculator UI |
| `components/calculator/calculator-results.tsx` | results, working, refusals |
| `app/calculator/page.tsx` | the `/calculator` route |
| `tests/support/harness.ts` | `node:test` harness for the Vitest-shaped suites |
| `lib/calc/inputs.ts` | form values → SI values, unit scaling, refusal messages |
| `tests/calc/*.test.ts` (6 files) | the calculator suites, including the form-to-SI seam |
| `tsconfig.test.json` | compiles engine + suites for `npm test` |

**Changed**

| File | Change |
| --- | --- |
| `app/globals.css` | design tokens replace the scaffold's two variables |
| `app/layout.tsx` | Inter + JetBrains Mono + Instrument Serif, pre-paint theme script, wrapped in `AppShell` |
| `app/page.tsx` | Phase 0 placeholder replaced by the real dashboard |
| `package.json` | `test` script now runs the Node runner |
| `eslint.config.mjs` | ignore `.test-dist/**` (generated) |
| `.gitignore` | ignore `.test-dist/` |

No pre-existing project file was deleted. `docs/`, `scripts/`, `.env.example`,
`next.config.ts` and `tsconfig.json` are untouched.

---

## 8. What remains incomplete

1. **AI provider layer (Phase 3).** There is no `lib/ai/` and no API route. No
   key is configured, so no model can be called. This is deliberate, not an
   oversight.
2. **Planned routes do not exist.** `/experiments`, `/circuit`, `/troubleshoot`,
   `/viva` and `/report` are not built. They are disabled in the navigation
   rather than linked, but typing one into the address bar gives the Next.js 404.
3. **Experiment catalogue (Phase 2).** The dataset is not wired to anything; no
   dataset was imported or expanded in this phase.
4. **No screenshots or visual regression.** Verification of the UI is by
   rendered-HTML assertions and a production build, not by pixel comparison.
5. **Dark theme is unreviewed, not missing.** `[data-theme="dark"]` overrides every
   token and the toggle is wired, but the dark palette has never been seen in a
   browser — there is none in this environment. Treat it as implemented-but-unchecked.
6. **`vitest` is installed but unused** (see §5).
7. **Contrast gap on `--lr-ink-muted`** at 2.74 : 1 (`docs/PHASE-1-AUDIT.md` §5.7).
8. **Mobile drawer focus trap** is missing, and the drawer closes on any click inside
   it (§5.4–5.5 of the audit).

---

## 9. How to run it locally

```bash
# from C:\rackit hack
npm install          # only if node_modules is missing
npm run dev          # http://localhost:3000
```

Then open:

- <http://localhost:3000> — dashboard
- <http://localhost:3000/calculator> — the calculator

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Compiles the engine, the rendered components and the suites, then runs all 156 assertions |
| `npm run build` | Production build (also type-checks the whole app) |
| `npm start` | Serves the production build on port 3000 |
| `npm run lint` | ESLint |
| `npm run probe:adaption` | Read-only Adaption connectivity probe (refuses without a key) |

No `.env.local` values are needed for any of the above. The probe is the only
script that wants `ADAPTION_API_KEY`, and it fails safely without it.

---

## 10. Compliance with the Phase 1 restrictions

| Restriction | Status |
| --- | --- |
| No paid API calls | ✅ zero inference requests; no AI code path exists |
| No Adaption credit usage | ✅ no key, no call, no probe run with credentials |
| No additional datasets | ✅ none imported, none expanded, nothing hardcoded |
| Project not moved | ✅ still `C:\rackit hack` |
| No secrets printed or committed | ✅ no key exists; nothing secret was read or written |
| No fake AI responses or "connected" status | ✅ the rail says "Offline demo" and "AI provider not configured" |
| No AI arithmetic | ✅ every number comes from tested TypeScript |
| No working code overwritten | ✅ placeholder replaced as intended; all other scaffold files preserved |

---

## 11. Phase 1.1 corrections

Three defects from `docs/PHASE-1-AUDIT.md` §5.1–5.3 were fixed after this report was
first written. Nothing else changed: no formula, unit, layout or component was
redesigned.

| # | Defect | Fix | Location |
| --- | --- | --- | --- |
| 1 | Ohm's law highlighted `outputs[0]`, so 12 V across 4.7 kΩ led with the 12 V that was typed instead of the computed 2.553 mA | The solver names the quantity it derived (`CalcSuccess.primary`); the results panel highlights that symbol and falls back to `outputs[0]` when it is absent | `lib/calc/types.ts`, `lib/calc/ohms-law.ts`, `components/calculator/calculator-results.tsx` |
| 2 | R₂ was `required`, so R₁ + R₃ was refused as "Enter Resistor 2" | R₂ is optional like R₃–R₅; R₁'s hint states the real rule ("at least two resistors"), which the engine already enforced. The series note no longer names resistors that were not entered | `lib/calc/registry.ts`, `lib/calc/circuits.ts` |
| 3 | This report and the README described an interface and security posture that no longer existed | Both rewritten against the shipped code; unsupported claims removed | `docs/PHASE-1-REPORT.md`, `README.md` |

Assertion count went from 96 to 113 (25 → 29 suites) with regression tests for all six
Ohm's-law input pairs, the R₁+R₂ / R₁+R₃ / R₁+R₂+R₃ networks, a blank middle resistor
through the form seam, and a guard that the other five calculators still leave
`primary` unset.
