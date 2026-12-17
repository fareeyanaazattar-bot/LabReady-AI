"use client";

import { useEffect, useState } from "react";
import { Minus, Plus, RotateCcw, Save, Table2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ObservationTable as ObservationTableModel } from "@/lib/experiments";

/**
 * An editable observation table.
 *
 * The table ships empty: nothing here is a measurement, and the component will
 * never invent one. Values are saved only to this browser's local storage; they
 * are not uploaded or synchronised across devices.
 */

function cellKey(row: number, column: string): string {
  return `${row}:${column}`;
}

export function ObservationTable({
  table,
  index,
  storageKey,
}: {
  table: ObservationTableModel;
  /** Distinguishes the tables on one page for labels and DOM ids. */
  index: number;
  /** Stable experiment-specific key for local persistence. */
  storageKey?: string;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [rowCount, setRowCount] = useState(table.rows);
  const [hydrated, setHydrated] = useState(false);

  const persistenceKey = storageKey ? `labready:observations:${storageKey}` : null;

  useEffect(() => {
    if (!persistenceKey) {
      const timer = window.setTimeout(() => setHydrated(true), 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(persistenceKey) ?? "null") as {
          values?: Record<string, string>;
          rowCount?: number;
        } | null;
        if (saved?.values && typeof saved.values === "object") setValues(saved.values);
        if (typeof saved?.rowCount === "number" && saved.rowCount >= 1 && saved.rowCount <= 50) {
          setRowCount(Math.floor(saved.rowCount));
        }
      } catch {
        // The table remains usable when local storage is unavailable.
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [persistenceKey]);

  useEffect(() => {
    if (!hydrated || !persistenceKey) return;
    try {
      localStorage.setItem(persistenceKey, JSON.stringify({ values, rowCount }));
    } catch {
      // Saving is best effort; readings remain in the current page.
    }
  }, [hydrated, persistenceKey, rowCount, values]);

  const filled = Object.values(values).filter((value) => value.trim().length > 0).length;

  function setCell(row: number, column: string, value: string) {
    setValues((current) => ({ ...current, [cellKey(row, column)]: value }));
  }

  function reset() {
    setValues({});
  }

  function changeRows(delta: number) {
    setRowCount((current) => Math.min(50, Math.max(1, current + delta)));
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
          <Button type="button" variant="secondary" size="sm" onClick={reset} disabled={filled === 0}>
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Reset
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => changeRows(1)} disabled={rowCount >= 50}>
            <Plus aria-hidden="true" className="size-3.5" />
            Add row
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => changeRows(-1)} disabled={rowCount <= 1}>
            <Minus aria-hidden="true" className="size-3.5" />
            Remove row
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
            {Array.from({ length: rowCount }, (_, row) => (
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

      <p className="flex items-center gap-1.5 text-[11px] leading-5 text-ink-muted">
        <Save aria-hidden="true" className="size-3" />
        Your entries and row count are saved locally in this browser. Nothing is uploaded
        and no reading is filled in for you.
      </p>
    </div>
  );
}
