# Calculator Quality Audit

**Scope:** the six deterministic calculators shipped in Phase 1 — Ohm's Law &
Power, Resistor Networks, Voltage Divider, RC Time Constant, Capacitive
Reactance, Inductive Reactance.

**Constraint:** no interface redesign, no formula changes without evidence, no
external API calls. Everything below was verified against the code on disk and
re-run through `npm test`.

---

## 1. Method

The existing suite pinned one hand-worked example per case. An example proves a
formula for one input; it does not prove the law holds. So the audit ran two
independent passes:

1. **Cross-check against reference formulas.** A throwaway harness recomputed
   every calculator from first principles and compared, over a grid of
   magnitudes: 485 Ohm's-law pair combinations, 9 resistor networks, 8 divider
   cases, 7 RC cases, 30 reactance cases. It checked identities rather than
   numbers — `V = I·R`, `P = V·I`, KVL in the divider, `P_R1 + P_R2 = P_total`,
   `X_C · X_L = L/C`, `R_parallel < min(R) < max(R) < R_series`.
2. **Step-text consistency.** Every `CalcStep` was matched against the output it
   claims to compute, and its `result` string was required to quote that
   output's formatted value, so the working cannot drift from the answer.

Both passes were turned into permanent tests afterwards, and the harness was
deleted. The invariants now live in `tests/calc/` rather than in a scratch file.

---

## 2. Verdict per calculator

| Calculator | Formulas | SI conversion | Working steps | Invalid input | Extreme values |
| --- | --- | --- | --- | --- | --- |
| Ohm's Law & Power | correct | correct | correct | correct | correct (already guarded) |
| Resistor Networks | correct | correct | correct | correct | **fixed** |
| Voltage Divider | correct | correct | **one note fixed** | correct | **fixed** |
| RC Time Constant | correct | correct | correct | correct | **fixed** |
| Capacitive Reactance | correct | correct | correct | correct | **fixed** |
| Inductive Reactance | correct | correct | correct | correct | **fixed** |

All six formulas match their standard references:

- `V = I·R`, `P = V·I = I²R = V²/R`, solved from each of the six pairs.
- `R_eq = ΣR` in series; `1/R_eq = Σ(1/R)` in parallel (conductance form).
- `V_out = V_in · R₂/(R₁+R₂)`, `I = V_in/(R₁+R₂)`, `P = I²R` per resistor.
- `τ = RC`, `f_c = 1/(2πτ)`, 63.2 % at `τ`, ≈99.3 % at `5τ`.
- `X_C = 1/(2πfC)`, `X_L = 2πfL`, `T = 1/f`.

---

## 3. Defects found

### 3.1 A percentage rendered with an SI prefix — "467.8 m%"

`voltageDivider` built its explanatory note with `formatEngineering(ratio, "%")`.
Engineering prefixes are right for volts and ohms and nonsense for percentages,
so any divider whose lower leg is under 1 % of the total printed a milli-percent:

> R₂ taps off **467.8 m%** of the supply…

Reachable with ordinary parts: `R₁ = 10 kΩ`, `R₂ = 47 Ω` gives 0.4678 %.

**Fixed** — the ratio now uses `formatNumber(ratio, 4)` and prints
`0.4678 %`. Whole ratios print `50 %` with no trailing noise.

### 3.2 Extreme inputs reported success with an unrenderable value

Five of the six calculators validated their *inputs* but never their *outputs*.
Once an intermediate overflowed, the outcome was still `ok: true` and the value
formatted to an em dash, which the interface then presented as an answer:

| Input | Old result |
| --- | --- |
| 1.8e308 Ω in series with 1.8e308 Ω | `ok: true`, `R_eq = Infinity`, shown as `—` |
| 1e300 Ω × 1e300 F | `ok: true`, `τ = Infinity`, shown as `—` |
| 1e308 Hz with 1 F | `ok: true`, `X_C = 0 Ω` (the true value is ~1.6e-309) |
| 5e-324 Ω parallel with 5e-324 Ω | `ok: true`, `R_eq = 0 Ω` — not a valid resistance |
| divider with `R_total` overflowing | `ok: true`, `V_out = 0 V`, `I = 0 A` |


These are reachable from the UI: the field parser accepts exponent notation
(`1e300`), and the unit selector multiplies by up to 1e6 on top.

**Fixed** — `lib/calc/circuits.ts` gained two small helpers, `unrepresentable()`
and `guardFinite()`. Every result is now checked before it is returned:

- series and parallel `R_eq`, all six divider quantities, `τ`, `f_c`, `5τ`,
  `X_C`, `X_L` and `T` must be finite;
- `R_eq`, `X_C` and `X_L` must additionally be **positive**, because a zero in
  those positions means an intermediate overflowed, not that the answer is 0.

A refused result reads, for example: *"The series equivalent resistance is too
large or too small to represent, so the answer would not be meaningful. Use
values closer to normal lab ranges."* Ohm's Law already behaved this way.

### 3.3 A doubled equals sign in the rendered working

`calculator-results.tsx` prefixed each step result with `= ` while the engine
already returns a complete equation, so the page read:

> = R = 24 Ω

**Fixed** — the redundant prefix was removed. The step now reads `R = 24 Ω`,
under its formula and substitution. No layout or styling changed.

---

## 4. Tests added

`npm test` went from **77 assertions in 18 suites** to **96 assertions in 25
suites**. No existing assertion was weakened, skipped or deleted.

| File | Added |
| --- | --- |
| `tests/calc/units.test.ts` *(new)* | Every unit scale in all seven families compared against an independent SI table; every registry field's units must appear in that table, so a new unit cannot escape the audit; exactly one base unit per family (`baseUnit()` depends on it); no duplicate labels. |
| `tests/calc/ohms-law.test.ts` | 150-case grid asserting `V = I·R` and `P = V·I` for all six pairs and that the supplied pair returns unchanged; extreme-value sweep asserting no success carries a non-finite or `—` value. |
| `tests/calc/circuits.test.ts` | Divider KVL and power conservation over seven cases; `X_C · X_L = L/C` across six frequencies; series/parallel ordering over five networks; regression tests for both `m%` and the overflow refusals; negative and non-finite input guards for RC, X_C, X_L and the divider. |

---

## 5. Verification

| Check | Command | Result |
| --- | --- | --- |
| Calculator suite | `npm run test` | **exit 0** — `tests 96`, `suites 25`, `pass 96`, `fail 0` |
| Independent audit harness | `node scripts/_audit.mjs` (deleted after use) | **0 problems** — 485 Ohm's-law pair cases, 436 solved, all identities held |
| Type-check + build | `npm run build` | **exit 0** |
| Lint | `npm run lint` | **exit 0** — 0 findings |

---

## 6. Remaining issues

Known, deliberate, and not fixed by this audit:

1. **Extremes are refused, not computed.** When an intermediate exceeds about
   `1.8e308` or underflows to zero, the engine refuses rather than returning a
   denormal. That is the honest outcome in double precision, but it is a limit,
   not a solution.
2. **The React layer is still not tested.** `coerceFormValues` is covered, so the
   only untested path is React's own event wiring. There is no DOM test.
3. **Comma decimals are rejected.** `parseNumericInput("1,5")` returns `null`, so
   a student in a comma-decimal locale must type `1.5`.
4. **Resistor Networks caps at five resistors**, and only series or parallel — no
   mixed networks, no delta-star transform.
5. **Reactance is magnitude only.** No impedance, phase, or series RLC; `X_C`
   and `X_L` are first-order values for a single component.
6. **The divider assumes no load**, as its own note says. There is no loaded
   divider solver.
7. **The percentage note is rounded to four significant digits** (`0.4678 %`),
   so a ratio below `0.0001 %` would print as `0 %`.
