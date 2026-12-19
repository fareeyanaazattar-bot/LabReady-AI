"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Calculator, CircleHelp, Zap } from "lucide-react";

import type {
  ApparatusItem,
  ExperimentQuizQuestion,
  FormulaBlock,
  VivaItem,
} from "@/lib/experiments";
import type { ExperimentComponent } from "@/lib/experiments/model";
import type { ExperimentRecord } from "@/lib/experiments/model";
import type { ExperimentSummary } from "@/lib/experiments";
import { Button } from "@/components/ui/button";
import { EXPERIMENT_PROGRESS_ITEMS } from "@/lib/experiments/progress";

type ProgressItem = { id: string; label: string };

export const PROGRESS_KEY_PREFIX = "labready:experiment-progress:";

export { EXPERIMENT_PROGRESS_ITEMS } from "@/lib/experiments/progress";

function readProgress(slug: string): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(`${PROGRESS_KEY_PREFIX}${slug}`) ?? "[]");
    return Array.isArray(stored)
      ? stored.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

export function ExperimentProgress({
  slug,
  items,
}: {
  slug: string;
  items: readonly ProgressItem[];
}) {
  const [completed, setCompleted] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setCompleted(readProgress(slug));
      } catch {
        // Progress is optional; an unavailable local store must not block the guide.
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [slug]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(`${PROGRESS_KEY_PREFIX}${slug}`, JSON.stringify(completed));
    } catch {
      // Keep the in-page progress usable when private browsing blocks writes.
    }
  }, [completed, hydrated, slug]);

  const completedCount = items.filter((item) => completed.includes(item.id)).length;

  function toggle(id: string) {
    setCompleted((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <section aria-labelledby="experiment-progress-heading" className="rounded-xl border border-line bg-panel px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p id="experiment-progress-heading" className="lr-label">Learning progress</p>
          <p className="mt-1 text-xs text-ink-soft">Mark sections as you study. Progress is saved in this browser.</p>
        </div>
        <span className="font-mono text-xs text-ink-muted">{completedCount}/{items.length}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
        <div className="h-full rounded-full bg-accent-solid transition-[width]" style={{ width: `${items.length ? (completedCount / items.length) * 100 : 0}%` }} />
      </div>
      <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <label key={item.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-ink-soft hover:bg-surface-2">
            <input
              type="checkbox"
              checked={completed.includes(item.id)}
              onChange={() => toggle(item.id)}
              className="size-3.5 accent-[var(--lr-blue)]"
            />
            <span className={completed.includes(item.id) ? "text-ink-muted line-through" : undefined}>{item.label}</span>
          </label>
        ))}
      </div>
    </section>
  );
}

export type ProgressExperiment = {
  slug: string;
  title: string;
};

export type ProgressSummary = {
  total: number;
  completed: number;
  ongoing: number;
  completedSections: number;
  percentage: number;
};

export function summarizeProgress(
  entries: readonly ProgressExperiment[],
  progress: Readonly<Record<string, readonly string[]>>,
): ProgressSummary {
  const sectionCount = EXPERIMENT_PROGRESS_ITEMS.length;
  const sectionIds = new Set<string>(EXPERIMENT_PROGRESS_ITEMS.map((item) => item.id));
  const counts = entries.map((entry) => (progress[entry.slug] ?? []).filter((id) => sectionIds.has(id)).length);
  const completedSections = counts.reduce((total, count) => total + count, 0);
  return {
    total: entries.length,
    completed: counts.filter((count) => count === sectionCount).length,
    ongoing: counts.filter((count) => count > 0 && count < sectionCount).length,
    completedSections,
    percentage: entries.length > 0 ? Math.round((completedSections / (entries.length * sectionCount)) * 100) : 0,
  };
}

export function ExperimentProgressDashboard({
  experiments,
  studentRecords,
}: {
  experiments: readonly ExperimentSummary[];
  studentRecords: readonly ExperimentRecord[];
}) {
  const [progress, setProgress] = useState<Record<string, string[]>>({});
  const [open, setOpen] = useState(false);
  const entries = useMemo<ProgressExperiment[]>(
    () => [
      ...experiments.map(({ slug, title }) => ({ slug, title })),
      ...studentRecords.map(({ slug, title }) => ({ slug, title })),
    ],
    [experiments, studentRecords],
  );

  useEffect(() => {
    const refresh = () => {
      const next: Record<string, string[]> = {};
      for (const entry of entries) next[entry.slug] = readProgress(entry.slug);
      setProgress(next);
    };
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [entries]);

  const summary = summarizeProgress(entries, progress);
  const sectionCount = EXPERIMENT_PROGRESS_ITEMS.length;

  return (
    <section aria-labelledby="overall-progress-heading" className="rounded-2xl border border-line bg-panel p-4 shadow-card sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="lr-label">Learning overview</p>
          <h2 id="overall-progress-heading" className="mt-1 text-lg font-semibold tracking-tight text-ink">My Progress</h2>
          <p className="mt-1 text-sm leading-6 text-ink-soft">Progress is saved independently for each experiment in this browser.</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-expanded={open}
          aria-controls="overall-progress-details"
          onClick={() => setOpen((current) => !current)}
        >
          {open ? "Hide My Progress" : "My Progress"}
        </Button>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-ink-muted">
        <span>{summary.completed} of {summary.total} experiments completed</span>
        <span className="font-mono">{summary.percentage}% complete</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
        <div className="h-full rounded-full bg-accent-solid transition-[width]" style={{ width: `${summary.percentage}%` }} />
      </div>
      <p className="mt-2 text-xs text-ink-muted">{summary.ongoing} ongoing</p>
      {open && (
        <div id="overall-progress-details" className="mt-4">
          <dl className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-surface-2 px-2 py-2"><dt className="text-ink-muted">Total</dt><dd className="mt-1 font-mono font-medium text-ink">{summary.total}</dd></div>
            <div className="rounded-lg bg-surface-2 px-2 py-2"><dt className="text-ink-muted">Completed</dt><dd className="mt-1 font-mono font-medium text-ink">{summary.completed}</dd></div>
            <div className="rounded-lg bg-surface-2 px-2 py-2"><dt className="text-ink-muted">Ongoing</dt><dd className="mt-1 font-mono font-medium text-ink">{summary.ongoing}</dd></div>
          </dl>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {entries.map((entry) => {
              const count = (progress[entry.slug] ?? []).filter((id) => EXPERIMENT_PROGRESS_ITEMS.some((item) => item.id === id)).length;
              const percentage = Math.round((count / sectionCount) * 100);
              const status = count === sectionCount ? "Completed" : count > 0 ? "Ongoing" : "Not started";
              return (
                <li key={entry.slug} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-2 px-3 py-2">
                  <Link href={`/experiments/${encodeURIComponent(entry.slug)}`} className="min-w-0 truncate text-xs font-medium text-ink hover:text-accent-strong">{entry.title}</Link>
                  <span className="shrink-0 text-right text-[11px] text-ink-muted"><span className="font-mono">{percentage}%</span> · {status}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export function ExperimentProgressToggle({
  slug,
  items,
}: {
  slug: string;
  items: readonly ProgressItem[];
}) {
  const [open, setOpen] = useState(false);
  const panelId = `experiment-progress-${slug}`;

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? "Hide My Progress" : "My Progress"}
      </Button>
      {open && (
        <div id={panelId} className="basis-full">
          <ExperimentProgress slug={slug} items={items} />
        </div>
      )}
    </>
  );
}

type ExplorerItem = (ExperimentComponent & { specification?: string }) | (ApparatusItem & { role?: string; terminals?: string });

export function ComponentExplorer({ items }: { items: readonly ExplorerItem[] }) {
  return (
    <div className="flex flex-col gap-2">
      {items.length > 0 ? items.map((item, index) => (
        <details key={`${index}-${item.name}`} className="group rounded-xl border border-line bg-panel">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2"><Zap aria-hidden="true" className="size-3.5 text-teal-strong" />{item.name}</span>
            <ChevronDown aria-hidden="true" className="size-4 text-ink-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="border-t border-line px-4 py-3 text-xs leading-5 text-ink-soft">
            <p><strong className="text-ink">Purpose:</strong> {"role" in item && item.role ? item.role : "Used as listed in the apparatus for this experiment."}</p>
            {item.specification && <p className="mt-1"><strong className="text-ink">Known rating/specification:</strong> {item.specification}</p>}
            {"terminals" in item && item.terminals && <p className="mt-1"><strong className="text-ink">Terminals:</strong> {item.terminals}</p>}
            <p className="mt-2 rounded-lg border border-warn/30 bg-warn-soft px-3 py-2 text-warn-ink">If it is connected incorrectly, readings may be invalid and the component may be stressed. Switch off power and check the datasheet, polarity, terminals and ratings before changing connections.</p>
          </div>
        </details>
      )) : <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-ink-soft">No component details were supplied for this experiment.</p>}
    </div>
  );
}

type FormulaCalculation = { result: string; substitution: string } | { error: string } | null;

function formatNumber(value: number): string {
  return Number(value.toPrecision(6)).toString();
}

function calculatedSymbol(formula: FormulaBlock): string | null {
  return formula.expression.match(/^\s*([^=≈]+?)\s*(?:=|≈)/)?.[1]?.trim() ?? null;
}

function formulaKey(formula: FormulaBlock): string {
  return formula.expression.replaceAll("−", "-").replaceAll("×", "*").replaceAll(" ", "");
}

export function calculationInputSymbols(formula: FormulaBlock): readonly string[] {
  const expression = formulaKey(formula);
  if (/^I=I_s\(e\^\(V\/nV_T\)-1\)/i.test(expression)) return ["I_s", "V", "n", "V_T"];
  if (/^V_T=kT\/q/i.test(expression)) return ["k", "T", "q"];
  if (/^R_f=V_f\/I_f/i.test(expression)) return ["V_f", "I_f"];
  if (/^r_f=ΔV_f\/ΔI_f/i.test(expression)) return ["ΔV_f", "ΔI_f"];
  if (/^R_S=\(V_in-V_Z\)\/\(I_Z\+I_L\)/i.test(expression)) return ["V_in", "V_Z", "I_Z", "I_L"];
  if (/^I_S=I_Z\+I_L/i.test(expression)) return ["I_Z", "I_L"];
  if (/^P_Z=V_Z\*I_Z/i.test(expression)) return ["V_Z", "I_Z"];
  if (/^%regulation=/i.test(expression)) return ["V_no-load", "V_full-load"];
  if (/^V_dc=V_m\/π/i.test(expression)) return ["V_m"];
  if (/^V_dc=2V_m\/π/i.test(expression)) return ["V_m"];
  if (/^r=√\(\(V_rms\/V_dc\)²-1\)/i.test(expression)) return ["V_rms", "V_dc"];
  if (/^η=\(V_dc\/V_rms\)²/i.test(expression)) return ["V_dc", "V_rms"];
  if (/^V_r\(p-p\)≈I_L\/\(fC\)/i.test(expression)) return ["I_L", "f", "C"];
  if (/^β=I_C\/I_B/i.test(expression)) return ["I_C", "I_B"];
  if (/^I_E=I_C\+I_B/i.test(expression)) return ["I_C", "I_B"];
  if (/^β=α\/\(1-α\)/i.test(expression)) return ["α"];
  if (/^r_in=ΔV_BE\/ΔI_B/i.test(expression)) return ["ΔV_BE", "ΔI_B"];
  if (/^r_out=ΔV_CE\/ΔI_C/i.test(expression)) return ["ΔV_CE", "ΔI_C"];
  if (/^A_v=-R_f\/R(?:₁|_1|_in)/i.test(expression)) return ["R_f", expression.includes("R_in") ? "R_in" : expression.includes("R₁") ? "R₁" : "R_1"];
  if (/^A_v=1\+R_f\/R(?:₁|_1|_in)/i.test(expression)) return ["R_f", expression.includes("R_in") ? "R_in" : expression.includes("R₁") ? "R₁" : "R_1"];
  if (/^GBW≈A_noise\*f_-3dB/i.test(expression)) return ["A_noise", "f_−3dB"];
  if (/^f_max=SR\/\(2πV_p\)/i.test(expression)) return ["SR", "V_p"];
  if (/^V=IR/i.test(expression)) return ["V", "I", "R"];
  if (/^R_parallel=R₂R₃\/\(R₂\+R₃\)/i.test(expression)) return ["R₂", "R₃"];
  if (/^R_th=V_oc\/I_sc/i.test(expression)) return ["V_oc", "I_sc"];
  if (/^I_L=V_th\/\(R_th\+R_L\)/i.test(expression)) return ["V_th", "R_th", "R_L"];
  if (/^V_L=V_th\*R_L\/\(R_th\+R_L\)/i.test(expression)) return ["V_th", "R_L", "R_th"];
  if (/^R_th=R₁∥R₂/i.test(expression)) return ["R₁", "R₂"];
  if (/^R_N=R_th=V_oc\/I_N/i.test(expression)) return ["V_oc", "I_N"];
  if (/^I_L=I_N\*R_N\/\(R_N\+R_L\)/i.test(expression)) return ["I_N", "R_N", "R_L"];
  if (/^V_th=I_NR_N/i.test(expression)) return ["I_N", "R_N"];
  if (/^τ=RC/i.test(expression)) return ["R", "C"];
  if (/^V_C\(t\)=V_s\(1-e\^\(-t\/τ\)\)/i.test(expression)) return ["V_s", "t", "τ"];
  if (/^V_C\(t\)=V_0e\^\(-t\/τ\)/i.test(expression)) return ["V_0", "t", "τ"];
  if (/^i\(t\)=\(V_s\/R\)e\^\(-t\/τ\)/i.test(expression)) return ["V_s", "R", "t", "τ"];
  if (/^t=τln\(V_s\/\(V_s-V_target\)\)/i.test(expression)) return ["τ", "V_s", "V_target"];
  if (/^f₀=1\/\(2π√\(LC\)\)/i.test(expression)) return ["L", "C"];
  if (/^X_L=2πfL/i.test(expression)) return ["f", "L"];
  if (/^Q=\(1\/R\)√\(L\/C\)/i.test(expression)) return ["R", "L", "C"];
  if (/^BW=f₀\/Q=R\/\(2πL\)/i.test(expression)) return ["R", "L"];
  if (/^V_L=V_C=Q\*V_s/i.test(expression)) return ["Q", "V_s"];
  if (/^Z_parallel≈L\/\(CR\)/i.test(expression)) return ["L", "C", "R"];
  return [];
}

export function calculateFormula(formula: FormulaBlock, values: Record<string, string>): FormulaCalculation {
  const value = (symbol: string) => Number(values[symbol]);
  const expression = formula.expression.replaceAll("−", "-").replaceAll("×", "*");
  const has = (...symbols: string[]) => symbols.every((symbol) => Number.isFinite(value(symbol)));
  const missing = (...symbols: string[]) => symbols.filter((symbol) => !Number.isFinite(value(symbol)));
  const required = (...symbols: string[]) => {
    const missingValues = missing(...symbols);
    return missingValues.length > 0 ? { error: `Enter ${missingValues.join(" and ")} to calculate this result.` } : null;
  };

  if (/^A_v\s*=\s*-\s*R_f\s*\/\s*R(?:_in|_1|₁)/i.test(expression)) {
    const resistor = expression.includes("R_in") ? "R_in" : expression.includes("R₁") ? "R₁" : "R_1";
    const missingValues = missing("R_f", resistor);
    if (missingValues.length > 0) return { error: `Enter ${missingValues.join(" and ")} to calculate A_v.` };
    if (value("R_f") <= 0 || value(resistor) <= 0) return { error: "Resistance values must be greater than zero." };
    return { result: `A_v = ${formatNumber(-value("R_f") / value(resistor))}`, substitution: `A_v = −${formatNumber(value("R_f"))} Ω ÷ ${formatNumber(value(resistor))} Ω` };
  }

  if (/^A_v\s*=\s*1\s*\+\s*R_f\s*\/\s*R(?:_in|_1|₁)/i.test(expression)) {
    const resistor = expression.includes("R_in") ? "R_in" : expression.includes("R₁") ? "R₁" : "R_1";
    const missingValues = missing("R_f", resistor);
    if (missingValues.length > 0) return { error: `Enter ${missingValues.join(" and ")} to calculate A_v.` };
    if (value("R_f") < 0 || value(resistor) <= 0) return { error: "R_f must not be negative and R₁ must be greater than zero." };
    return { result: `A_v = ${formatNumber(1 + value("R_f") / value(resistor))}`, substitution: `A_v = 1 + ${formatNumber(value("R_f"))} Ω ÷ ${formatNumber(value(resistor))} Ω` };
  }

  if (/^I\s*=\s*I_s\s*\(e\^\(V\s*\/\s*nV_T\)/i.test(expression)) {
    const error = required("I_s", "V", "n", "V_T");
    if (error) return error;
    if (value("I_s") <= 0 || value("n") <= 0 || value("V_T") <= 0) return { error: "I_s, n and V_T must be greater than zero." };
    const current = value("I_s") * (Math.exp(value("V") / (value("n") * value("V_T"))) - 1);
    return { result: `I = ${formatNumber(current)} A`, substitution: `I = ${formatNumber(value("I_s"))} A × (e^(${formatNumber(value("V"))} V ÷ (${formatNumber(value("n"))} × ${formatNumber(value("V_T"))} V)) − 1)` };
  }
  if (/^V_T\s*=\s*kT\s*\/\s*q/i.test(expression)) {
    const error = required("k", "T", "q");
    if (error) return error;
    if (value("T") <= 0 || value("q") <= 0) return { error: "T and q must be greater than zero." };
    return { result: `V_T = ${formatNumber(value("k") * value("T") / value("q"))} V`, substitution: `V_T = ${formatNumber(value("k"))} J/K × ${formatNumber(value("T"))} K ÷ ${formatNumber(value("q"))} C` };
  }
  if (/^R_f\s*=\s*V_f\s*\/\s*I_f/i.test(expression)) {
    const error = required("V_f", "I_f");
    if (error) return error;
    if (value("I_f") === 0) return { error: "I_f must not be zero." };
    return { result: `R_f = ${formatNumber(value("V_f") / value("I_f"))} Ω`, substitution: `R_f = ${formatNumber(value("V_f"))} V ÷ ${formatNumber(value("I_f"))} A` };
  }
  if (/^r_f\s*=\s*ΔV_f\s*\/\s*ΔI_f/i.test(expression)) {
    const error = required("ΔV_f", "ΔI_f");
    if (error) return error;
    if (value("ΔI_f") === 0) return { error: "ΔI_f must not be zero." };
    return { result: `r_f = ${formatNumber(value("ΔV_f") / value("ΔI_f"))} Ω`, substitution: `r_f = ${formatNumber(value("ΔV_f"))} V ÷ ${formatNumber(value("ΔI_f"))} A` };
  }
  if (/^R_S\s*=/.test(expression)) return calculateBinary(formula, values, "R_S", ["V_in", "V_Z", "I_Z", "I_L"], (v) => (v.V_in - v.V_Z) / (v.I_Z + v.I_L), "Ω", "(V_in − V_Z) ÷ (I_Z + I_L)");
  if (/^I_S\s*=/.test(expression)) return calculateBinary(formula, values, "I_S", ["I_Z", "I_L"], (v) => v.I_Z + v.I_L, "A", "I_Z + I_L");
  if (/^P_Z\s*=/.test(expression)) return calculateBinary(formula, values, "P_Z", ["V_Z", "I_Z"], (v) => v.V_Z * v.I_Z, "W", "V_Z × I_Z");
  if (/^% regulation\s*=/.test(expression)) return calculateBinary(formula, values, "% regulation", ["V_no-load", "V_full-load"], (v) => ((v["V_no-load"] - v["V_full-load"]) / v["V_full-load"]) * 100, "%", "(V_no-load − V_full-load) ÷ V_full-load × 100");
  if (/^V_dc\s*=\s*V_m\s*\/\s*π/i.test(expression)) return calculateBinary(formula, values, "V_dc", ["V_m"], (v) => v.V_m / Math.PI, "V", "V_m ÷ π");
  if (/^V_dc\s*=\s*2V_m/i.test(expression)) return calculateBinary(formula, values, "V_dc", ["V_m"], (v) => 2 * v.V_m / Math.PI, "V", "2V_m ÷ π");
  if (/^r\s*=\s*√/i.test(expression)) return calculateBinary(formula, values, "r", ["V_rms", "V_dc"], (v) => Math.sqrt((v.V_rms / v.V_dc) ** 2 - 1), "—", "√((V_rms ÷ V_dc)² − 1)");
  if (/^η\s*=/.test(expression)) return calculateBinary(formula, values, "η", ["V_dc", "V_rms"], (v) => (v.V_dc / v.V_rms) ** 2, "—", "(V_dc ÷ V_rms)²");
  if (/^V_r\(p-p\)≈/i.test(expression)) return calculateBinary(formula, values, "V_r(p-p)", ["I_L", "f", "C"], (v) => v.I_L / (v.f * v.C), "V", "I_L ÷ (fC)");
  if (/^β\s*=\s*I_C/i.test(expression)) return calculateBinary(formula, values, "β", ["I_C", "I_B"], (v) => v.I_C / v.I_B, "—", "I_C ÷ I_B");
  if (/^I_E\s*=/.test(expression)) return calculateBinary(formula, values, "I_E", ["I_C", "I_B"], (v) => v.I_C + v.I_B, "A", "I_C + I_B");
  if (/^β\s*=\s*α/i.test(expression)) return calculateBinary(formula, values, "β", ["α"], (v) => v.α / (1 - v.α), "—", "α ÷ (1 − α)");
  if (/^r_in\s*=/.test(expression)) return calculateBinary(formula, values, "r_in", ["ΔV_BE", "ΔI_B"], (v) => v.ΔV_BE / v.ΔI_B, "Ω", "ΔV_BE ÷ ΔI_B");
  if (/^r_out\s*=/.test(expression)) return calculateBinary(formula, values, "r_out", ["ΔV_CE", "ΔI_C"], (v) => v.ΔV_CE / v.ΔI_C, "Ω", "ΔV_CE ÷ ΔI_C");
  if (/^GBW\s*≈/.test(expression)) return calculateBinary(formula, values, "GBW", ["A_noise", "f_−3dB"], (v) => v.A_noise * v["f_−3dB"], "Hz", "A_noise × f_−3dB");
  if (/^f_max\s*=/.test(expression)) return calculateBinary(formula, values, "f_max", ["SR", "V_p"], (v) => v.SR / (2 * Math.PI * v.V_p), "Hz", "SR ÷ (2πV_p)");
  if (/^R_parallel\s*=/.test(expression)) return calculateBinary(formula, values, "R_parallel", ["R₂", "R₃"], (v) => (v["R₂"] * v["R₃"]) / (v["R₂"] + v["R₃"]), "Ω", "R₂R₃ ÷ (R₂ + R₃)");
  if (/^R_th\s*=\s*V_oc/i.test(expression)) return calculateBinary(formula, values, "R_th", ["V_oc", "I_sc"], (v) => v.V_oc / v.I_sc, "Ω", "V_oc ÷ I_sc");
  if (/^I_L\s*=\s*V_th/i.test(expression)) return calculateBinary(formula, values, "I_L", ["V_th", "R_th", "R_L"], (v) => v.V_th / (v.R_th + v.R_L), "A", "V_th ÷ (R_th + R_L)");
  if (/^V_L\s*=\s*V_th/i.test(expression)) return calculateBinary(formula, values, "V_L", ["V_th", "R_L", "R_th"], (v) => v.V_th * v.R_L / (v.R_th + v.R_L), "V", "V_th × R_L ÷ (R_th + R_L)");
  if (/^R_th\s*=\s*R₁/i.test(expression)) return calculateBinary(formula, values, "R_th", ["R₁", "R₂"], (v) => (v["R₁"] * v["R₂"]) / (v["R₁"] + v["R₂"]), "Ω", "R₁R₂ ÷ (R₁ + R₂)");
  if (/^R_N\s*=/.test(expression)) return calculateBinary(formula, values, "R_N", ["V_oc", "I_N"], (v) => v.V_oc / v.I_N, "Ω", "V_oc ÷ I_N");
  if (/^I_L\s*=\s*I_N/i.test(expression)) return calculateBinary(formula, values, "I_L", ["I_N", "R_N", "R_L"], (v) => v.I_N * v.R_N / (v.R_N + v.R_L), "A", "I_N × R_N ÷ (R_N + R_L)");
  if (/^V_th\s*=\s*I_N/i.test(expression)) return calculateBinary(formula, values, "V_th", ["I_N", "R_N"], (v) => v.I_N * v.R_N, "V", "I_N × R_N");

  if (/^V\s*=\s*I\s*\*?\s*R/i.test(expression)) {
    const v = value("V"); const i = value("I"); const r = value("R");
    if (has("I", "R") && r > 0) return { result: `V = ${formatNumber(i * r)} V`, substitution: `V = ${formatNumber(i)} A × ${formatNumber(r)} Ω` };
    if (has("V", "R") && r > 0) return { result: `I = ${formatNumber(v / r)} A`, substitution: `I = ${formatNumber(v)} V ÷ ${formatNumber(r)} Ω` };
    if (has("V", "I") && i !== 0) return { result: `R = ${formatNumber(v / i)} Ω`, substitution: `R = ${formatNumber(v)} V ÷ ${formatNumber(i)} A` };
    if (has("R") && r <= 0) return { error: "Resistance must be greater than zero." };
  }
  if (/τ\s*=\s*R\s*C/i.test(expression)) {
    const r = value("R"); const c = value("C");
    if (has("R", "C") && r > 0 && c > 0) return { result: `τ = ${formatNumber(r * c)} s`, substitution: `τ = ${formatNumber(r)} Ω × ${formatNumber(c)} F` };
    if (has("R", "C")) return { error: "R and C must both be greater than zero." };
  }
  if (/^V_C\(t\)\s*=\s*V_s/i.test(expression)) return calculateBinary(formula, values, "V_C(t)", ["V_s", "t", "τ"], (v) => v.V_s * (1 - Math.exp(-v.t / v.τ)), "V", "V_s(1 − e^(−t/τ))");
  if (/^V_C\(t\)\s*=\s*V_0/i.test(expression)) return calculateBinary(formula, values, "V_C(t)", ["V_0", "t", "τ"], (v) => v.V_0 * Math.exp(-v.t / v.τ), "V", "V_0e^(−t/τ)");
  if (/^i\(t\)\s*=/.test(expression)) return calculateBinary(formula, values, "i(t)", ["V_s", "R", "t", "τ"], (v) => (v.V_s / v.R) * Math.exp(-v.t / v.τ), "A", "(V_s ÷ R)e^(−t/τ)");
  if (/^t\s*=\s*τ/i.test(expression)) return calculateBinary(formula, values, "t", ["τ", "V_s", "V_target"], (v) => v.τ * Math.log(v.V_s / (v.V_s - v.V_target)), "s", "τ ln(V_s ÷ (V_s − V_target))");
  if (/^f(?:₀|0)\s*=\s*1\s*\/\s*\(2π\s*√\(L\s*C\)/i.test(expression)) {
    const l = value("L"); const c = value("C");
    if (has("L", "C") && l > 0 && c > 0) return { result: `f₀ = ${formatNumber(1 / (2 * Math.PI * Math.sqrt(l * c)))} Hz`, substitution: `f₀ = 1 ÷ (2π√(${formatNumber(l)} H × ${formatNumber(c)} F))` };
    if (has("L", "C")) return { error: "L and C must both be greater than zero." };
  }
  if (/^X_L\s*=/.test(expression)) return calculateBinary(formula, values, "X_L", ["f", "L"], (v) => 2 * Math.PI * v.f * v.L, "Ω", "2πfL");
  if (/^Q\s*=/.test(expression)) return calculateBinary(formula, values, "Q", ["R", "L", "C"], (v) => (1 / v.R) * Math.sqrt(v.L / v.C), "—", "(1/R)√(L/C)");
  if (/^BW\s*=/.test(expression)) return calculateBinary(formula, values, "BW", ["R", "L"], (v) => v.R / (2 * Math.PI * v.L), "Hz", "R ÷ (2πL)");
  if (/^V_L\s*=\s*V_C/i.test(expression)) return calculateBinary(formula, values, "V_L", ["Q", "V_s"], (v) => v.Q * v.V_s, "V", "Q × V_s");
  if (/^Z_parallel≈/.test(expression)) return calculateBinary(formula, values, "Z_parallel", ["L", "C", "R"], (v) => v.L / (v.C * v.R), "Ω", "L ÷ (CR)");
  return null;
}

function calculateBinary(
  formula: FormulaBlock,
  values: Record<string, string>,
  output: string,
  symbols: readonly string[],
  operation: (values: Record<string, number>) => number,
  unit: string,
  substitution: string,
): FormulaCalculation {
  const numbers = Object.fromEntries(symbols.map((symbol) => [symbol, Number(values[symbol])]));
  const missing = symbols.filter((symbol) => !Number.isFinite(numbers[symbol]));
  if (missing.length > 0) return { error: `Enter ${missing.join(" and ")} to calculate ${output}.` };
  const result = operation(numbers);
  if (!Number.isFinite(result)) return { error: "Check the inputs; this calculation is not defined for those values." };
  const invalid = symbols.some((symbol) => ["R", "R₁", "R₂", "R₃", "R_f", "R_th", "R_N", "R_L", "C", "L", "f", "τ", "V_s", "V_target", "I_B", "I_f", "I_sc", "I_N", "ΔI_B", "ΔI_C", "ΔI_f"].includes(symbol) && numbers[symbol] <= 0);
  if (invalid) return { error: "Resistance, capacitance, inductance, time and current-denominator inputs must be greater than zero." };
  return { result: `${output} = ${formatNumber(result)}${unit === "—" ? "" : ` ${unit}`}`, substitution };
}

export function FormulaCalculator({ formulas }: { formulas: readonly FormulaBlock[] }) {
  const [selected, setSelected] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const formula = formulas[selected];
  const result = useMemo(() => formula ? calculateFormula(formula, values) : null, [formula, values]);
  const outputSymbol = formula ? calculatedSymbol(formula) : null;
  const outputVariable = formula?.variables.find((variable) => variable.symbol === outputSymbol);
  const supportedInputs = formula ? calculationInputSymbols(formula) : [];
  const inputVariables = formula?.variables.filter((variable) => supportedInputs.includes(variable.symbol)) ?? [];

  if (!formula) return <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-ink-soft">No deterministic formula was supplied for interactive calculation.</p>;

  return (
    <div className="rounded-xl border border-accent/25 bg-accent-soft/30 p-4">
      <div className="flex items-center gap-2"><Calculator aria-hidden="true" className="size-4 text-accent-strong" /><h3 className="text-sm font-semibold text-ink">Try a calculation</h3></div>
      {formulas.length > 1 && <label className="mt-3 block text-xs text-ink-soft">Formula<select value={selected} onChange={(event) => { setSelected(Number(event.target.value)); setValues({}); }} className="mt-1 block w-full rounded-lg border border-field-line bg-panel px-3 py-2 text-sm text-ink"><option value={0}>1. {formula.expression}</option>{formulas.slice(1).map((item, index) => <option key={`${index}-${item.expression}`} value={index + 1}>{index + 2}. {item.expression}</option>)}</select></label>}
      <p className="mt-3 font-mono text-sm text-ink">{formula.expression}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {inputVariables.map((variable) => <label key={variable.symbol} className="text-xs text-ink-soft">{variable.symbol} ({variable.unit})<input type="number" inputMode="decimal" value={values[variable.symbol] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [variable.symbol]: event.target.value }))} className="mt-1 w-full rounded-lg border border-field-line bg-panel px-3 py-2 font-mono text-sm text-ink" placeholder="Enter value" /></label>)}
      </div>
      {outputVariable && <p className="mt-3 text-xs text-ink-muted">Calculated output: <span className="font-mono text-ink">{outputVariable.symbol}</span>{outputVariable.unit !== "—" ? ` (${outputVariable.unit})` : ""}</p>}
      <div className="mt-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink" aria-live="polite">
        {result && "error" in result ? <p className="text-warn-ink">{result.error}</p> : result ? <><p className="font-mono font-medium">{result.result}</p><p className="mt-1 text-xs text-ink-soft">{result.substitution}</p></> : supportedInputs.length > 0 ? <p>Enter the required values to calculate the result.</p> : <p>This formula is shown for reference; live calculation is not supported for this equation yet.</p>}
      </div>
      <p className="mt-2 text-[11px] leading-5 text-ink-muted">Values are theoretical calculations, not measurements. Use SI units where the formula requires them.</p>
    </div>
  );
}

export function LearningCheck({
  questions,
  viva,
}: {
  questions: readonly ExperimentQuizQuestion[];
  viva: readonly VivaItem[];
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const conceptQuestions = questions.slice(0, 5);
  const vivaQuestions = viva.slice(0, 3);
  return (
    <div className="flex flex-col gap-3">
      {conceptQuestions.length > 0 ? conceptQuestions.map((question, index) => {
        const selected = answers[question.id];
        return <details key={question.id} className="rounded-xl border border-line bg-panel"><summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">Concept {index + 1}: {question.question}</summary><div className="border-t border-line px-4 py-3"><div className="grid gap-2">{question.options.map((option) => <button key={option.id} type="button" onClick={() => setAnswers((current) => ({ ...current, [question.id]: option.id }))} className={`rounded-lg border px-3 py-2 text-left text-xs ${selected === option.id ? option.id === question.correctOptionId ? "border-teal bg-teal-soft text-ink" : "border-warn bg-warn-soft text-ink" : "border-line text-ink-soft hover:bg-surface-2"}`}>{option.text}</button>)}</div>{selected && <p className="mt-2 text-xs leading-5 text-ink-soft">{selected === question.correctOptionId ? "Correct. " : "Review this. "}{question.explanation}</p>}</div></details>;
      }) : <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-ink-soft">No five-question concept check was supplied for this experiment.</p>}
      <div className="rounded-xl border border-line bg-panel px-4 py-3"><p className="flex items-center gap-2 text-sm font-semibold text-ink"><CircleHelp aria-hidden="true" className="size-4 text-teal-strong" />Three viva prompts</p>{vivaQuestions.length > 0 ? <ul className="mt-2 flex flex-col gap-2 text-sm text-ink-soft">{vivaQuestions.map((item, index) => <li key={`${index}-${item.question}`}><details><summary className="cursor-pointer">Viva {index + 1}: {item.question}</summary><p className="mt-1 pl-4 text-xs leading-5">{item.answer}</p></details></li>)}</ul> : <p className="mt-2 text-xs text-ink-muted">No viva prompts were supplied.</p>}</div>
      <label className="flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-3 text-sm text-ink"><input type="checkbox" className="size-4 accent-[var(--lr-blue)]" /><span>I can explain the aim, connections, procedure and expected observation in my own words.</span></label>
    </div>
  );
}
