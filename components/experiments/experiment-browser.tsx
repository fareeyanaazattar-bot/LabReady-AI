"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { ArrowRight, FlaskConical, Pencil, Plus, Search, Trash2, X } from "lucide-react";

import { AddExperiment } from "@/components/experiments/add-experiment";
import { ExperimentProgressDashboard } from "@/components/experiments/experiment-interactions";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  CATEGORIES,
  categoryCounts,
  categoryLabel,
  filterExperiments,
  type CategoryFilter,
  type ExperimentSummary,
} from "@/lib/experiments";
import { recordSummary, type ExperimentRecord } from "@/lib/experiments/model";
import { useStudentExperiments } from "@/lib/experiments/store";
import { cn } from "@/lib/utils";

/**
 * The experiment catalogue: search, category filter and result cards.
 *
 * Filtering runs in `filterExperiments`, a pure function covered by the test
 * suite, so what is tested is what the UI actually does. The count line is
 * derived from the filtered array — never a hardcoded number.
 */

function ExperimentCard({
  experiment,
  index,
}: {
  experiment: ExperimentSummary;
  index: number;
}) {
  return (
    <li className="h-full animate-rise" style={{ animationDelay: `${index * 40}ms` }}>
      <Link
        href={`/experiments/${experiment.slug}`}
        className="lr-premium-card group flex h-full flex-col rounded-2xl border border-line bg-panel p-5 shadow-card transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-accent/40 hover:shadow-lift"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="teal">{categoryLabel(experiment.category)}</Badge>
          <Badge tone="neutral">{experiment.level}</Badge>
        </div>

        <h3 className="mt-3.5 text-[15px] font-semibold leading-snug tracking-tight text-ink">
          {experiment.title}
        </h3>
        <p className="mt-1.5 text-sm leading-6 text-ink-soft">{experiment.summary}</p>

        <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-medium text-accent-strong">
          Open guide
          <ArrowRight
            aria-hidden="true"
            className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </span>
      </Link>
    </li>
  );
}

/**
 * A student's own experiment.
 *
 * Stored in this browser's IndexedDB and resolved on the client at
 * `/experiments/[slug]`. It carries Open guide, Edit, and Delete actions along
 * with its provenance and review badges — notably that it is yours (and/or
 * imported) and unverified.
 */
export function StudentExperimentCard({
  record,
  index,
  confirming,
  onEdit,
  onAskDelete,
  onCancelDelete,
  onDelete,
}: {
  record: ExperimentRecord;
  index: number;
  confirming: boolean;
  onEdit: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => Promise<void>;
}) {
  return (
    <li className="h-full animate-rise" style={{ animationDelay: `${index * 40}ms` }}>
      <div className="lr-premium-card flex h-full flex-col rounded-2xl border border-accent/35 bg-panel p-5 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="teal">{categoryLabel(record.category)}</Badge>
          <Badge tone="accent">Yours</Badge>
          {record.origin === "imported" && <Badge tone="neutral">Imported</Badge>}
          {record.review === "verified" ? (
            <Badge tone="success">Verified</Badge>
          ) : (
            <Badge tone="warn">Unverified</Badge>
          )}
        </div>

        <h3 className="mt-3.5 text-[15px] font-semibold leading-snug tracking-tight text-ink">
          <Link
            href={`/experiments/${encodeURIComponent(record.slug)}`}
            className="transition-colors hover:text-accent-strong"
          >
            {record.title}
          </Link>
        </h3>
        <p className="mt-1.5 text-sm leading-6 text-ink-soft">{record.summary}</p>

        <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-ink-muted">
          <div>{record.objectives.length} objectives</div>
          <div>{record.procedure.length} steps</div>
          <div>{record.viva.length} viva</div>
        </dl>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
          {confirming ? (
            <>
              <span className="text-xs leading-5 text-ink-soft">Delete this experiment?</span>
              <Button variant="secondary" size="sm" onClick={onCancelDelete}>
                Keep
              </Button>
              <Button size="sm" onClick={onDelete}>
                <Trash2 aria-hidden="true" className="size-3.5" />
                Delete
              </Button>
            </>
          ) : (
            <>
              <ButtonLink
                href={`/experiments/${encodeURIComponent(record.slug)}`}
                size="sm"
              >
                Open guide
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </ButtonLink>
              <Button variant="secondary" size="sm" onClick={onEdit}>
                <Pencil aria-hidden="true" className="size-3.5" />
                Edit
              </Button>
              <Button variant="ghost" size="sm" onClick={onAskDelete}>
                <Trash2 aria-hidden="true" className="size-3.5" />
                Delete
              </Button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

export function ExperimentBrowser({
  experiments,
}: {
  experiments: readonly ExperimentSummary[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<ExperimentRecord | null>(null);
  const [notice, setNotice] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const inputId = useId();

  const student = useStudentExperiments();

  /**
   * The curated catalogue arrives in the server response; a student's own
   * experiments arrive from IndexedDB after hydration. Both go through the same
   * `filterExperiments`, so a saved experiment is searched by exactly the rules
   * the curated ones are — title, summary, category, level and keywords.
   */
  const summaries = useMemo(
    () => [...experiments, ...student.records.map(recordSummary)],
    [experiments, student.records],
  );

  const studentBySlug = useMemo(
    () => new Map(student.records.map((record) => [record.slug, record])),
    [student.records],
  );

  const counts = useMemo(() => categoryCounts(summaries), [summaries]);
  const results = useMemo(
    () => filterExperiments(query, category, summaries),
    [query, category, summaries],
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
              Search experiments
            </label>
            <div className="flex items-center gap-2.5 rounded-xl border border-field-line bg-panel px-3 transition-[border-color,box-shadow] duration-200 focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/20">
              <Search aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
              <input
                id={inputId}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Diode, resonance, time constant…"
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

          <div
            role="group"
            aria-label="Filter by subject"
            className="flex flex-wrap items-center gap-2"
          >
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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-xs leading-5 text-ink-muted">
            {results.length === summaries.length
              ? `${summaries.length} experiments, each with theory, procedure, formulas, observation tables and viva questions.`
              : `Showing ${results.length} of ${summaries.length} experiments.`}
          </p>

          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setAddOpen(true);
            }}
          >
            <Plus aria-hidden="true" className="size-3.5" />
            Add experiment
          </Button>
        </div>
      </div>

      {notice.length > 0 && (
        <p
          role="status"
          className="rounded-xl border border-success/30 bg-success-soft px-4 py-2.5 text-xs leading-5 text-success-ink"
        >
          {notice}
        </p>
      )}

      {student.error && (
        <p
          role="alert"
          className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-2.5 text-xs leading-5 text-warn-ink"
        >
          {student.error}
        </p>
      )}

      <ExperimentProgressDashboard
        experiments={experiments}
        studentRecords={student.records}
      />

      {results.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {results.map((experiment, index) => {
            const record = studentBySlug.get(experiment.slug);

            if (!record) {
              return (
                <ExperimentCard key={experiment.slug} experiment={experiment} index={index} />
              );
            }

            return (
              <StudentExperimentCard
                key={experiment.slug}
                record={record}
                index={index}
                confirming={confirmDelete === record.id}
                onEdit={() => {
                  setEditing(record);
                  setAddOpen(true);
                }}
                onAskDelete={() => setConfirmDelete(record.id)}
                onCancelDelete={() => setConfirmDelete(null)}
                onDelete={async () => {
                  const removed = await student.remove(record.id);
                  setConfirmDelete(null);
                  setNotice(
                    removed
                      ? `Deleted “${record.title}”.`
                      : `“${record.title}” was removed for this visit, but this browser refused the delete.`,
                  );
                }}
              />
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-panel/70 px-6 py-14 text-center">
          <span className="grid size-11 place-items-center rounded-xl border border-line bg-surface-2 text-ink-muted">
            <FlaskConical aria-hidden="true" className="size-5" />
          </span>
          <h3 className="text-[15px] font-semibold tracking-tight text-ink">
            No experiment matches that search
          </h3>
          <p className="max-w-sm text-sm leading-6 text-ink-soft">
            Try a shorter term such as “diode”, “theorem” or “resonance”, or clear the
            filters to see the whole catalogue.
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

      {addOpen && (
        <AddExperiment
          record={editing}
          onClose={() => {
            setAddOpen(false);
            setEditing(null);
          }}
          onSaved={(message) => {
            setNotice(message);
            setAddOpen(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
