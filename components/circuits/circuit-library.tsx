"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { ArrowRight, Search, CircuitBoard, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  CATEGORIES,
  categoryCounts,
  categoryLabel,
  filterCircuits,
  type CategoryFilter,
  type CircuitSummary,
} from "@/lib/circuits";
import { cn } from "@/lib/utils";

/**
 * The circuit library: search, category filter and result cards.
 *
 * Filtering runs in `filterCircuits`, a pure function covered by the test
 * suite, so what is tested is what the UI does. The count line is derived from
 * the filtered array, never hardcoded.
 */

function CircuitCard({ circuit, index }: { circuit: CircuitSummary; index: number }) {
  return (
    <li className="h-full animate-rise" style={{ animationDelay: `${index * 40}ms` }}>
      <Link
        href={`/circuit/${circuit.slug}`}
        className="lr-premium-card group flex h-full flex-col rounded-2xl border border-line bg-panel p-5 shadow-card transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-accent/40 hover:shadow-lift"
      >
        <Badge tone="teal">{categoryLabel(circuit.category)}</Badge>

        <h3 className="mt-3.5 text-[15px] font-semibold leading-snug tracking-tight text-ink">
          {circuit.title}
        </h3>
        <p className="mt-1.5 text-sm leading-6 text-ink-soft">{circuit.summary}</p>

        <p className="mt-3 border-t border-line pt-3 text-xs leading-5 text-ink-muted">
          {circuit.application}
        </p>

        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-accent-strong">
          Open explainer
          <ArrowRight
            aria-hidden="true"
            className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </span>
      </Link>
    </li>
  );
}

export function CircuitLibrary({
  circuits,
}: {
  circuits: readonly CircuitSummary[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const inputId = useId();

  const counts = useMemo(() => categoryCounts(circuits), [circuits]);
  const results = useMemo(
    () => filterCircuits(query, category, circuits),
    [query, category, circuits],
  );

  const filtered = query.trim().length > 0 || category !== "all";

  function reset() {
    setQuery("");
    setCategory("all");
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="lr-search-shell flex flex-col gap-3.5 rounded-2xl border border-line bg-panel p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={inputId} className="lr-label">
              Search circuits
            </label>
            <div className="flex items-center gap-2.5 rounded-xl border border-field-line bg-panel px-3 transition-[border-color,box-shadow] duration-200 focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/20">
              <Search aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
              <input
                id={inputId}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Zener, op-amp, time constant…"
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

          <div role="group" aria-label="Filter by category" className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={category === "all"}
              onClick={() => setCategory("all")}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-[background-color,border-color,color] duration-200",
                category === "all"
                  ? "border-accent-solid bg-accent-solid text-white"
                  : "border-line bg-panel text-ink-soft hover:border-accent/40 hover:text-ink",
              )}
            >
              All
              <span className="ml-1.5 font-mono text-[11px] opacity-75">{counts.all}</span>
            </button>

            {CATEGORIES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={category === entry.id}
                onClick={() => setCategory(entry.id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-[background-color,border-color,color] duration-200",
                  category === entry.id
                    ? "border-accent-solid bg-accent-solid text-white"
                    : "border-line bg-panel text-ink-soft hover:border-accent/40 hover:text-ink",
                )}
              >
                {entry.label}
                <span className="ml-1.5 font-mono text-[11px] opacity-75">
                  {counts[entry.id]}
                </span>
              </button>
            ))}
          </div>
        </div>

        <p aria-live="polite" className="text-xs leading-5 text-ink-muted">
          {results.length === circuits.length
            ? `${circuits.length} circuits, each with a diagram, selectable components, working principle, equations and a knowledge check.`
            : `Showing ${results.length} of ${circuits.length} circuits.`}
        </p>
      </div>

      {results.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {results.map((circuit, index) => (
            <CircuitCard key={circuit.slug} circuit={circuit} index={index} />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-panel/70 px-6 py-14 text-center">
          <span className="grid size-11 place-items-center rounded-xl border border-line bg-surface-2 text-ink-muted">
            <CircuitBoard aria-hidden="true" className="size-5" />
          </span>
          <h3 className="text-[15px] font-semibold tracking-tight text-ink">
            No circuit matches that search
          </h3>
          <p className="max-w-sm text-sm leading-6 text-ink-soft">
            Try a shorter term such as “diode”, “divider” or “op-amp”, or clear the
            filters to see the whole library.
          </p>
          {filtered && (
            <button
              type="button"
              onClick={reset}
              className="mt-1 rounded-full border border-line-strong bg-panel px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent-strong"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
