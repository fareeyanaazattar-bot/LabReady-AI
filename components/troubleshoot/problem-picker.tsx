"use client";

import { useId, useMemo, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  CATEGORIES,
  categoryCounts,
  categoryLabel,
  filterProblems,
  filterProblemsByExperiment,
  relatedLinksForId,
  troubleshootExperiments,
  type CategoryFilter,
  type ProblemSummary,
} from "@/lib/troubleshoot";
import { cn } from "@/lib/utils";

/**
 * The fault picker: search, category chips and one card per fault.
 *
 * Search and filtering run in `lib/troubleshoot` — pure functions covered by the
 * suite — so what is tested is what the list actually does. The cards are real
 * buttons, so the whole list is reachable from the keyboard without any extra
 * tabindex management.
 *
 * An empty result is a first-class state: it says the search found nothing and
 * offers to clear it, rather than showing an empty box.
 */

const CHIP =
  "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-[background-color,border-color,color] duration-200";
const CHIP_ON = "border-accent-solid bg-accent-solid text-white";
const CHIP_OFF = "border-line bg-panel text-ink-soft hover:border-accent/40 hover:text-ink";

export function ProblemPicker({
  problems,
  onStart,
}: {
  problems: readonly ProblemSummary[];
  onStart: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [experimentQuery, setExperimentQuery] = useState("");

  const searchId = useId();

  const results = useMemo(() => {
    const byExperiment = filterProblemsByExperiment(experimentQuery, problems);
    return filterProblems(query, category, byExperiment);
  }, [query, category, experimentQuery, problems]);

  const experiments = useMemo(() => troubleshootExperiments(problems), [problems]);

  const counts = useMemo(() => categoryCounts(problems), [problems]);

  function clear() {
    setQuery("");
    setCategory("all");
    setExperimentQuery("");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={searchId} className="lr-label">
            Search faults
          </label>
          <div className="flex items-center gap-2.5 rounded-xl border border-field-line bg-panel px-3 transition-[border-color,box-shadow] duration-200 focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/20">
            <Search aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Zener, ripple, no trace, unstable…"
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="grid size-6 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X aria-hidden="true" className="size-3.5" />
                <span className="sr-only">Clear search</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${searchId}-experiment`} className="lr-label">
            Select experiment
          </label>
          <input
            id={`${searchId}-experiment`}
            type="search"
            list={`${searchId}-experiment-options`}
            value={experimentQuery}
            onChange={(event) => setExperimentQuery(event.target.value)}
            placeholder="Search experiments to see common faults…"
            autoComplete="off"
            className="w-full rounded-xl border border-field-line bg-panel px-3 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-accent focus:ring-[3px] focus:ring-accent/20"
          />
          <datalist id={`${searchId}-experiment-options`}>
            {experiments.map((experiment) => (
              <option key={experiment.id} value={experiment.title} />
            ))}
          </datalist>
          {experimentQuery && (
            <p className="text-xs leading-5 text-ink-muted">
              Showing faults linked to “{experimentQuery}”.
            </p>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter faults by category"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={category === "all"}
            onClick={() => setCategory("all")}
            className={cn(CHIP, category === "all" ? CHIP_ON : CHIP_OFF)}
          >
            All categories
            <span className="ml-1.5 font-mono text-[11px] opacity-75">{counts.all}</span>
          </button>

          {CATEGORIES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={category === entry.id}
              onClick={() => setCategory(entry.id)}
              className={cn(CHIP, category === entry.id ? CHIP_ON : CHIP_OFF)}
            >
              {entry.label}
              <span className="ml-1.5 font-mono text-[11px] opacity-75">
                {counts[entry.id]}
              </span>
            </button>
          ))}
        </div>

        <p aria-live="polite" className="text-xs leading-5 text-ink-muted">
          {results.length === problems.length && !experimentQuery
            ? `${problems.length} faults in the knowledge base.`
            : `Showing ${results.length} of ${problems.length} faults.`}
        </p>
      </div>

      {results.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-panel/70 px-6 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-xl border border-line bg-surface-2 text-ink-muted">
            <Search aria-hidden="true" className="size-5" />
          </span>
          <h3 className="text-[15px] font-semibold tracking-tight text-ink">
            No fault matches that search
          </h3>
          <p className="max-w-sm text-sm leading-6 text-ink-soft">
            Try a shorter term such as “zener”, “ripple” or “trigger”, or describe the problem
            in your own words and let the matcher suggest a fault.
          </p>
          <button
            type="button"
            onClick={clear}
            className="mt-1 rounded-full border border-line-strong bg-panel px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent-strong"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {results.map((problem) => {
            const links = relatedLinksForId(problem.id);

            return (
              <li key={problem.id}>
                <button
                  type="button"
                  onClick={() => onStart(problem.id)}
                  data-problem-id={problem.id}
                  className="group flex h-full w-full flex-col gap-2.5 rounded-2xl border border-line bg-panel p-4 text-left shadow-card transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lift sm:p-5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="neutral">{categoryLabel(problem.category)}</Badge>
                    {links.map((link) => (
                      <Badge key={`${link.kind}-${link.title}`} tone="teal">
                        {link.title}
                      </Badge>
                    ))}
                  </div>

                  <h3 className="text-[15px] font-semibold tracking-tight text-ink">
                    {problem.title}
                  </h3>

                  <p className="flex-1 text-[13px] leading-6 text-ink-soft">
                    {problem.symptom}
                  </p>

                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent-strong">
                    Start diagnosis
                    <ArrowRight
                      aria-hidden="true"
                      className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
