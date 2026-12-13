"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { ArrowRight, Search } from "lucide-react";

import { CircuitDiagramSearch } from "@/components/circuits/circuit-diagram-search";
import { CircuitStateProvider } from "@/components/circuits/circuit-state";
import { CircuitWorkbench } from "@/components/circuits/circuit-workbench";
import { ExperimentCircuitAnalysisView } from "@/components/circuits/experiment-circuit-analysis";
import { Badge } from "@/components/ui/badge";
import {
  filterExperiments,
  getExperiment,
  type ExperimentSummary,
} from "@/lib/experiments";
import { recordSummary } from "@/lib/experiments/model";
import { circuitsForExperiment } from "@/lib/experiments/circuit-links";
import { useStudentExperiments } from "@/lib/experiments/store";
import { getCircuit } from "@/lib/circuits";
import { cn } from "@/lib/utils";

type SearchRecord = {
  id: string;
  summary: ExperimentSummary;
  curated: boolean;
};

export function ExperimentCircuitSearch({
  experiments,
}: {
  experiments: readonly ExperimentSummary[];
}) {
  const student = useStudentExperiments();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shownId, setShownId] = useState<string | null>(null);

  const records = useMemo<SearchRecord[]>(
    () => [
      ...experiments.map((summary) => ({
        id: `curated:${summary.slug}`,
        summary,
        curated: true,
      })),
      ...student.records.map((record) => ({
        id: record.id,
        summary: recordSummary(record),
        curated: false,
      })),
    ],
    [experiments, student.records],
  );

  const suggestions = useMemo(() => {
    if (!query.trim()) return [];
    const matches = new Set(
      filterExperiments(
        query,
        "all",
        records.map((record) => record.summary),
      ).map((record) => record.slug),
    );
    return records.filter((record) => matches.has(record.summary.slug)).slice(0, 6);
  }, [query, records]);

  const selected = records.find((record) => record.id === selectedId);
  const shown = records.find((record) => record.id === shownId);
  const shownExperiment =
    shown?.curated ? getExperiment(shown.summary.slug) : undefined;
  const analysis = shownExperiment?.circuitAnalysis;
  const circuitSlugs = analysis
    ? []
    : shown?.curated
      ? circuitsForExperiment(shown.summary.slug)
      : [];
  const circuits = circuitSlugs
    .map((slug) => getCircuit(slug))
    .filter((circuit) => circuit !== undefined);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected) setShownId(selected.id);
  }

  return (
    <section
      aria-labelledby="experiment-circuit-heading"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-panel p-4 shadow-card sm:p-5"
    >
      <div className="flex flex-col gap-1">
        <Badge tone="teal">Start with an experiment</Badge>
        <h2
          id="experiment-circuit-heading"
          className="mt-1 text-lg font-semibold tracking-tight text-ink"
        >
          Find its circuit
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-ink-soft">
          Search the experiment guide, choose a record, and open the circuit views
          available for that exact experiment.
        </p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="experiment-circuit-search" className="lr-label">
            Experiment name
          </label>
          <div className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-field-line bg-panel px-3 transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/20">
            <Search aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
            <input
              id="experiment-circuit-search"
              type="search"
              aria-describedby="experiment-circuit-search-help"
              autoComplete="off"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelectedId(null);
                setShownId(null);
              }}
              placeholder="Try “Zener diode” or “rectifier”…"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted"
            />
          </div>
          <p id="experiment-circuit-search-help" className="sr-only">
            Type an experiment name, then choose a suggestion.
          </p>
          {query.trim() && !selected && (
            <ul
              id="experiment-circuit-suggestions"
              aria-label="Experiment suggestions"
              className="absolute z-20 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-line-strong bg-panel p-1.5 shadow-lift"
            >
              {suggestions.length ? (
                suggestions.map((record) => (
                  <li key={record.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(record.id);
                        setQuery(record.summary.title);
                        setShownId(null);
                      }}
                      className="flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none"
                    >
                      <span className="text-sm font-medium text-ink">
                        {record.summary.title}
                      </span>
                      <span className="text-xs leading-5 text-ink-soft">
                        {record.summary.summary}
                      </span>
                    </button>
                  </li>
                ))
              ) : (
                <li className="px-3 py-2 text-sm text-ink-soft">
                  No experiment matches that search.
                </li>
              )}
            </ul>
          )}
        </div>

        <button
          type="submit"
          disabled={!selected}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors",
            selected
              ? "bg-accent-solid text-white hover:bg-accent-strong"
              : "cursor-not-allowed bg-surface-2 text-ink-muted",
          )}
        >
          Show Circuit
          <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </form>

      {shown && (
        <div aria-live="polite" className="flex flex-col gap-4 border-t border-line pt-4">
          <div className="flex flex-col gap-1">
            <p className="lr-label">Selected experiment</p>
            <h3 className="text-base font-semibold text-ink">{shown.summary.title}</h3>
          </div>

          {shownExperiment?.circuitCoverageNote && (
            <div className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3.5">
              <p className="text-sm font-medium text-warn-ink">Diagram coverage limitation</p>
              <p className="mt-1 text-xs leading-5 text-ink-soft">
                {shownExperiment.circuitCoverageNote}
              </p>
            </div>
          )}

          <CircuitDiagramSearch
            key={shown.id}
            defaultQuery={shown.summary.title}
            experimentTitle={shown.summary.title}
          />

          {analysis && shownExperiment ? (
            <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-surface-2 p-3 sm:p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{analysis.scenes.length} circuit stages</Badge>
                <Link
                  href={`/experiments/${shownExperiment.slug}`}
                  className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-accent-strong hover:underline"
                >
                  Full experiment guide
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              </div>
              <ExperimentCircuitAnalysisView
                title={shownExperiment.title}
                slug={shownExperiment.slug}
                analysis={analysis}
              />
            </article>
          ) : circuits.length > 0 ? (
            <div className="flex flex-col gap-5">
              {circuits.map((circuit) => (
                <article
                  key={circuit.slug}
                  className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-surface-2 p-3 sm:p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-semibold text-ink">{circuit.title}</h4>
                    <Badge tone="neutral">{circuit.components.length} components</Badge>
                    <Link
                      href={`/circuit/${circuit.slug}`}
                      className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-accent-strong hover:underline"
                    >
                      Full explainer
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  </div>
                  <p className="text-xs leading-5 text-ink-soft">{circuit.diagram.caption}</p>
                  <CircuitStateProvider circuit={circuit}>
                    <CircuitWorkbench circuit={circuit} />
                  </CircuitStateProvider>
                  <div className="rounded-lg border border-line bg-panel p-3">
                    <p className="lr-label">Working principle</p>
                    <ol className="mt-2 flex flex-col gap-2">
                      {circuit.working.map((step, index) => (
                        <li key={step.title} className="flex gap-2.5">
                          <span className="font-mono text-[10px] text-ink-muted">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <div>
                            <p className="text-xs font-medium text-ink">{step.title}</p>
                            <p className="text-xs leading-5 text-ink-soft">{step.detail}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-warn/50 bg-warn-soft px-4 py-3.5">
              <p className="text-sm font-medium text-warn-ink">
                No verified circuit diagram is linked to this experiment.
              </p>
              <p className="mt-1 text-xs leading-5 text-ink-soft">
                The guide keeps its own procedure and connection notes. This workspace
                will not substitute a different circuit or infer a schematic from an
                unverified student record.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
