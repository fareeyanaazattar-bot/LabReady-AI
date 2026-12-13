"use client";

import { useId, useMemo, useState } from "react";
import { FilePlus2, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  CATEGORIES,
  categoryCounts,
  categoryLabel,
  filterExperiments,
  type CategoryFilter,
  type ExperimentSummary,
} from "@/lib/experiments";
import { cn } from "@/lib/utils";

/**
 * Choosing what to write the report about.
 *
 * The list is the Experiment Guide's own catalogue — search and category
 * filtering call the same `filterExperiments` the guide uses, so a student who
 * found an experiment there finds it here. Selecting one copies its text into
 * the draft; nothing is duplicated into a second description.
 */

export function ExperimentPicker({
  experiments,
  selectedSlug,
  onSelect,
}: {
  experiments: readonly ExperimentSummary[];
  selectedSlug: string | null;
  onSelect: (slug: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const inputId = useId();

  const counts = useMemo(() => categoryCounts(experiments), [experiments]);
  const results = useMemo(
    () => filterExperiments(query, category, experiments),
    [query, category, experiments],
  );

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="lr-label">
          Search experiments
        </label>
        <div className="flex items-center gap-2.5 rounded-xl border border-field-line bg-panel px-3 transition-[border-color,box-shadow] duration-200 focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/20">
          <Search aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Diode, theorem, resonance…"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted"
          />
        </div>
      </div>

      <div role="group" aria-label="Filter by subject" className="flex flex-wrap gap-2">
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

      <ul className="grid gap-2 sm:grid-cols-2">
        <li>
          <button
            type="button"
            aria-pressed={selectedSlug === null}
            onClick={() => onSelect(null)}
            className={cn(
              "flex h-full w-full items-start gap-2.5 rounded-xl border p-3 text-left transition-[border-color,background-color] duration-200",
              selectedSlug === null
                ? "border-teal/50 bg-teal-soft"
                : "border-line bg-panel hover:border-accent/40 hover:bg-surface-2",
            )}
          >
            <FilePlus2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal-strong" />
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-ink">
                Blank custom report
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-ink-soft">
                Start from an empty structure and write it yourself.
              </span>
            </span>
          </button>
        </li>

        {results.map((experiment) => {
          const selected = experiment.slug === selectedSlug;

          return (
            <li key={experiment.slug}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(experiment.slug)}
                className={cn(
                  "flex h-full w-full flex-col gap-1.5 rounded-xl border p-3 text-left transition-[border-color,background-color] duration-200",
                  selected
                    ? "border-teal/50 bg-teal-soft"
                    : "border-line bg-panel hover:border-accent/40 hover:bg-surface-2",
                )}
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={selected ? "teal" : "neutral"}>
                    {categoryLabel(experiment.category)}
                  </Badge>
                  <Badge tone="neutral">{experiment.level}</Badge>
                </span>
                <span className="text-[13px] font-medium leading-snug text-ink">
                  {experiment.title}
                </span>
                <span className="text-xs leading-5 text-ink-soft">{experiment.summary}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {results.length === 0 && (
        <p className="rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-ink-soft">
          No experiment matches that search. Clear the filters to see all{" "}
          {experiments.length}, or start a blank report.
        </p>
      )}
    </div>
  );
}
