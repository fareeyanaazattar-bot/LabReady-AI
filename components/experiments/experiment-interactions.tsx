"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Calculator, CircleHelp, Zap } from "lucide-react";

import type {
  ApparatusItem,
  ExperimentQuizQuestion,
  FormulaBlock,
  VivaItem,
} from "@/lib/experiments";
import type { ExperimentComponent } from "@/lib/experiments/model";

type ProgressItem = { id: string; label: string };

const PROGRESS_KEY_PREFIX = "labready:experiment-progress:";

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
        const stored = JSON.parse(localStorage.getItem(`${PROGRESS_KEY_PREFIX}${slug}`) ?? "[]");
        if (Array.isArray(stored)) {
          setCompleted(stored.filter((value): value is string => typeof value === "string"));
        }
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

function calculateFormula(formula: FormulaBlock, values: Record<string, string>): string | null {
  const value = (symbol: string) => Number(values[symbol]);
  const expression = formula.expression.replaceAll("−", "-").replaceAll("×", "*");
  if (/^V\s*=\s*I\s*\*?\s*R/i.test(expression)) {
    const v = value("V"); const i = value("I"); const r = value("R");
    if (Number.isFinite(i) && Number.isFinite(r)) return `V = ${i * r} V`;
    if (Number.isFinite(v) && Number.isFinite(r) && r !== 0) return `I = ${v / r} A`;
    if (Number.isFinite(v) && Number.isFinite(i) && i !== 0) return `R = ${v / i} Ω`;
  }
  if (/τ\s*=\s*R\s*C/i.test(expression)) {
    const r = value("R"); const c = value("C");
    if (Number.isFinite(r) && Number.isFinite(c)) return `τ = ${r * c} s`;
  }
  if (/f.?0\s*=\s*1\s*\/\s*\(2π\s*√\(L\s*C\)/i.test(expression)) {
    const l = value("L"); const c = value("C");
    if (Number.isFinite(l) && Number.isFinite(c) && l > 0 && c > 0) return `f₀ = ${1 / (2 * Math.PI * Math.sqrt(l * c))} Hz`;
  }
  return null;
}

export function FormulaCalculator({ formulas }: { formulas: readonly FormulaBlock[] }) {
  const [selected, setSelected] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const formula = formulas[selected];
  const result = useMemo(() => formula ? calculateFormula(formula, values) : null, [formula, values]);

  if (!formula) return <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-ink-soft">No deterministic formula was supplied for interactive calculation.</p>;

  return (
    <div className="rounded-xl border border-accent/25 bg-accent-soft/30 p-4">
      <div className="flex items-center gap-2"><Calculator aria-hidden="true" className="size-4 text-accent-strong" /><h3 className="text-sm font-semibold text-ink">Try a calculation</h3></div>
      {formulas.length > 1 && <label className="mt-3 block text-xs text-ink-soft">Formula<select value={selected} onChange={(event) => { setSelected(Number(event.target.value)); setValues({}); }} className="mt-1 block w-full rounded-lg border border-field-line bg-panel px-3 py-2 text-sm text-ink"><option value={0}>1. {formula.expression}</option>{formulas.slice(1).map((item, index) => <option key={`${index}-${item.expression}`} value={index + 1}>{index + 2}. {item.expression}</option>)}</select></label>}
      <p className="mt-3 font-mono text-sm text-ink">{formula.expression}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {formula.variables.map((variable) => <label key={variable.symbol} className="text-xs text-ink-soft">{variable.symbol} ({variable.unit})<input type="number" inputMode="decimal" value={values[variable.symbol] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [variable.symbol]: event.target.value }))} className="mt-1 w-full rounded-lg border border-field-line bg-panel px-3 py-2 font-mono text-sm text-ink" placeholder="Enter value" /></label>)}
      </div>
      <p className="mt-3 rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink" aria-live="polite">{result ?? "Enter the required values. Only supported deterministic formula mappings produce a result."}</p>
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
