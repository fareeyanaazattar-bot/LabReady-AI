"use client";

import { Badge } from "@/components/ui/badge";
import { PRINT_ORDER, countFilledCells, draftIsEmpty, isBlankLine } from "@/lib/report/draft";
import type { ReportDraft } from "@/lib/report/types";

/**
 * The report as it prints.
 *
 * This is the export: `window.print()` renders this same markup with the
 * stylesheet's print rules, and `reportToText` walks the same `PRINT_ORDER`
 * list for "Copy text". There is no second renderer, so the preview cannot
 * disagree with the paper.
 *
 * Empty cells print as an em dash and empty sections are skipped entirely —
 * the app never fills a gap with a plausible-looking number.
 */

function Details({ draft }: { draft: ReportDraft }) {
  const rows: { label: string; value: string }[] = [
    { label: "Student", value: draft.student.studentName },
    { label: "Registration", value: draft.student.registrationNumber },
    { label: "Branch", value: draft.student.branch },
    { label: "Semester", value: draft.student.semester },
    { label: "Subject", value: draft.student.subject },
    { label: "Date of experiment", value: draft.student.experimentDate },
    { label: "Experiment number", value: draft.student.experimentNumber },
  ].filter((row) => row.value.trim().length > 0);

  if (rows.length === 0) return null;

  return (
    <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className="flex gap-2">
          <dt className="shrink-0 text-ink-muted">{row.label}</dt>
          <dd className="min-w-0 break-words font-medium text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ObservationBlock({ draft }: { draft: ReportDraft }) {
  const filled = countFilledCells(draft);
  if (filled === 0) return null;

  return (
    <section className="border-t border-line pt-5">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        {draft.observation.caption}
      </h3>

      <div className="mt-3 overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[30rem] border-collapse text-[12px]">
          <thead>
            <tr className="bg-surface-2">
              <th
                scope="col"
                className="w-9 px-2 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted"
              >
                #
              </th>
              {draft.observation.columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  className="px-2 py-2 text-left text-[11px] font-semibold text-ink-soft"
                >
                  {column.label}
                  {column.unit && (
                    <span className="ml-1 font-mono text-[10px] font-normal text-ink-muted">
                      ({column.unit})
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {draft.observation.rows.map((row, index) => (
              <tr key={row.id} className="border-t border-line">
                <th
                  scope="row"
                  className="px-2 py-1.5 text-left font-mono text-[11px] font-normal text-ink-muted"
                >
                  {index + 1}
                </th>
                {draft.observation.columns.map((column) => (
                  <td key={column.id} className="px-2 py-1.5 font-mono text-[12px] text-ink">
                    {(row.cells[column.id] ?? "").trim() || "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-2 text-[11px] leading-5 text-ink-muted">
        {filled} {filled === 1 ? "cell" : "cells"} filled from your own measurements.
        Empty cells print as a dash; nothing is filled in for you.
      </p>
    </section>
  );
}

function CalculationBlock({ draft }: { draft: ReportDraft }) {
  const lines = draft.calculations.filter((line) => !isBlankLine(line));
  if (lines.length === 0) return null;

  return (
    <section className="border-t border-line pt-5">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        Calculations
      </h3>

      <ol className="mt-3 flex flex-col gap-3">
        {lines.map((line, index) => (
          <li key={line.id} className="rounded-xl border border-line bg-surface-2/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                {index + 1}
              </span>
              {line.label && (
                <span className="text-[12px] font-medium text-ink-soft">{line.label}</span>
              )}
              {line.source === "engine" && (
                <Badge tone="teal">
                  {line.origin ? `${line.origin} · computed` : "computed"}
                </Badge>
              )}
            </div>

            {line.expression.trim() && (
              <p className="mt-1.5 font-mono text-[13px] text-ink">{line.expression}</p>
            )}
            {line.substitution.trim() && (
              <p className="mt-0.5 font-mono text-[13px] text-ink-soft">
                {line.substitution}
              </p>
            )}
            {line.result.trim() && (
              <p className="mt-0.5 font-mono text-[13px] font-medium text-teal-strong">
                {line.result}
              </p>
            )}
          </li>
        ))}
      </ol>

      {lines.some((line) => line.source === "engine") && (
        <p className="mt-2 text-[11px] leading-5 text-ink-muted">
          Lines marked computed were produced by the LabReady calculator engine from
          values you typed. They are worked examples, not measurements.
        </p>
      )}
    </section>
  );
}

export function ReportPreview({ draft }: { draft: ReportDraft }) {
  if (draftIsEmpty(draft)) {
    return (
      <div className="rounded-2xl border border-dashed border-line-strong bg-panel/70 px-5 py-12 text-center">
        <h3 className="text-[15px] font-semibold tracking-tight text-ink">
          Nothing to preview yet
        </h3>
        <p className="mx-auto mt-1.5 max-w-xs text-sm leading-6 text-ink-soft">
          Pick an experiment or start a blank report, then fill in the sections. The
          preview builds itself as you type.
        </p>
      </div>
    );
  }

  return (
    <article
      data-print="report-sheet"
      aria-label="Report preview"
      className="rounded-2xl border border-line bg-panel p-5 shadow-card sm:p-6"
    >
      <header className="border-b border-line pb-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
          Laboratory report
        </p>
        <h2 className="mt-2 text-[1.35rem] font-semibold leading-snug tracking-[-0.02em] text-ink">
          {draft.title.trim() || "Untitled laboratory report"}
        </h2>
        <Details draft={draft} />
      </header>

      <div className="mt-5 flex flex-col gap-5">
        {PRINT_ORDER.map((block) => {
          if (block.kind === "observations") {
            return <ObservationBlock key="observations" draft={draft} />;
          }

          if (block.kind === "calculations") {
            return <CalculationBlock key="calculations" draft={draft} />;
          }

          const section = draft.sections.find((entry) => entry.id === block.id);
          if (!section || !section.enabled || section.body.trim().length === 0) {
            return null;
          }

          return (
            <section key={section.id} className="border-t border-line pt-5 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  {section.title}
                </h3>
                {section.source === "reference" && (
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted/80">
                    {section.edited ? "edited reference" : "from the experiment guide"}
                  </span>
                )}
              </div>
              <p className="mt-2 whitespace-pre-line text-[13px] leading-6 text-ink">
                {section.body.trim()}
              </p>
            </section>
          );
        })}
      </div>
    </article>
  );
}
