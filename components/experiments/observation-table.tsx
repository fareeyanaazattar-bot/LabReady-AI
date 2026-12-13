"use client";

import { useState } from "react";
import { RotateCcw, Table2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ObservationTable as ObservationTableModel } from "@/lib/experiments";

/**
 * An editable observation table.
 *
 * The table ships empty: nothing here is a measurement, and the component will
 * never invent one. Values live in component state only — they are not sent
 * anywhere, not written to storage, and are cleared when the page is reloaded.
 * That is a deliberate limit rather than an oversight: the app has no backend
 * and no account, so persisting a student's readings would be a promise it
 * could not keep across devices.
 */

function cellKey(row: number, column: string): string {
  return `${row}:${column}`;
}

export function ObservationTable({
  table,
  index,
}: {
  table: ObservationTableModel;
  /** Distinguishes the tables on one page for labels and DOM ids. */
  index: number;
}) {
  const [values, setValues] = useState<Record<string, string>>({});

  const filled = Object.values(values).filter((value) => value.trim().length > 0).length;

  function setCell(row: number, column: string, value: string) {
    setValues((current) => ({ ...current, [cellKey(row, column)]: value }));
  }

  function reset() {
    setValues({});
  }

  const captionId = `observation-${index}-caption`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id={captionId}
          className="flex items-center gap-2 text-[13px] font-semibold tracking-tight text-ink"
        >
          <Table2 aria-hidden="true" className="size-4 text-teal-strong" />
          {table.caption}
        </h3>

        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[11px] text-ink-muted">
            {filled === 0 ? "empty" : `${filled} filled`}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={reset}
            disabled={filled === 0}
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Reset
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table
          aria-labelledby={captionId}
          className="w-full min-w-[34rem] border-collapse text-sm"
        >
          <thead>
            <tr className="bg-surface-2">
              <th
                scope="col"
                className="w-10 px-2.5 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted"
              >
                #
              </th>
              {table.columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className="px-2.5 py-2.5 text-left text-[11px] font-semibold leading-tight text-ink-soft"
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
            {Array.from({ length: table.rows }, (_, row) => (
              <tr key={row} className="border-t border-line">
                <th
                  scope="row"
                  className="px-2.5 py-1.5 text-left font-mono text-[11px] font-normal text-ink-muted"
                >
                  {row + 1}
                </th>
                {table.columns.map((column) => (
                  <td key={column.key} className="px-1.5 py-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      aria-label={`Row ${row + 1}, ${column.label}${column.unit ? ` in ${column.unit}` : ""}`}
                      placeholder={column.placeholder ?? "—"}
                      value={values[cellKey(row, column.key)] ?? ""}
                      onChange={(event) => setCell(row, column.key, event.target.value)}
                      className="w-full min-w-16 rounded-lg border border-transparent bg-transparent px-2 py-1.5 font-mono text-[13px] text-ink outline-none transition-[border-color,background-color] placeholder:text-ink-muted/70 hover:border-line focus:border-accent focus:bg-panel focus:ring-[3px] focus:ring-accent/20"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {table.guidance.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-xs leading-5 text-ink-soft">
          {table.guidance.map((line) => (
            <li key={line} className="flex gap-2">
              <span
                aria-hidden="true"
                className="mt-1.5 size-1 shrink-0 rounded-full bg-teal"
              />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="text-[11px] leading-5 text-ink-muted">
        Your entries stay in this tab and are cleared on reload. Nothing is uploaded
        and no reading is filled in for you.
      </p>
    </div>
  );
}
