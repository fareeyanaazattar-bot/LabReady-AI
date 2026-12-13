"use client";

import { useState } from "react";
import { Plus, RotateCcw, Table2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  addColumn,
  addRow,
  clearObservations,
  removeColumn,
  removeRow,
  setCell,
  setObservationCaption,
  updateColumn,
} from "@/lib/report/draft";
import type { ReportDraft, ValidationIssue } from "@/lib/report/types";

/**
 * The observation table builder.
 *
 * Rows and columns are the student's to arrange, because different experiments
 * tabulate different things. The table starts empty and stays empty until the
 * student measures something: there is no sample row, no placeholder number and
 * no "fill with example" button, so a printed report can never contain a
 * reading the student did not take.
 *
 * A numeric column warns about a value that is not a number and never blocks
 * it — "2.5 to 3.0" is a legitimate thing to write in a record book.
 */

export function ObservationBuilder({
  draft,
  issues,
  onDraft,
}: {
  draft: ReportDraft;
  issues: readonly ValidationIssue[];
  onDraft: (next: ReportDraft) => void;
}) {
  const [newLabel, setNewLabel] = useState("");
  const [newUnit, setNewUnit] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const cellIssues = issues.filter((issue) => issue.field.startsWith("cell."));
  const issueFor = (rowId: string, columnId: string) =>
    cellIssues.find((issue) => issue.field === `cell.${rowId}.${columnId}`);

  function handleAddColumn() {
    if (newLabel.trim().length === 0) return;
    onDraft(addColumn(draft, newLabel, newUnit));
    setNewLabel("");
    setNewUnit("");
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="observation-caption" className="lr-label">
          Table caption
        </label>
        <input
          id="observation-caption"
          type="text"
          value={draft.observation.caption}
          onChange={(event) => onDraft(setObservationCaption(draft, event.target.value))}
          className="h-10 w-full rounded-xl border border-field-line bg-panel px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-[3px] focus:ring-accent/20"
        />
      </div>

      {/* Columns ------------------------------------------------------- */}
      <div className="flex flex-col gap-2">
        <p className="lr-label">Columns</p>

        <ul className="flex flex-col gap-1.5">
          {draft.observation.columns.map((column) => (
            <li key={column.id} className="flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={column.label}
                aria-label={`Column label: ${column.label}`}
                onChange={(event) =>
                  onDraft(updateColumn(draft, column.id, { label: event.target.value }))
                }
                className="h-9 min-w-0 flex-1 rounded-lg border border-field-line bg-panel px-2.5 text-[13px] text-ink outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-[3px] focus:ring-accent/20"
              />
              <input
                type="text"
                value={column.unit}
                aria-label={`Unit for ${column.label}`}
                placeholder="unit"
                onChange={(event) =>
                  onDraft(updateColumn(draft, column.id, { unit: event.target.value }))
                }
                className="h-9 w-20 rounded-lg border border-field-line bg-panel px-2.5 font-mono text-[12px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-accent focus:ring-[3px] focus:ring-accent/20"
              />
              <label className="inline-flex items-center gap-1.5 text-[11px] text-ink-soft">
                <input
                  type="checkbox"
                  checked={column.numeric}
                  onChange={(event) =>
                    onDraft(updateColumn(draft, column.id, { numeric: event.target.checked }))
                  }
                  className="size-3.5 accent-[var(--lr-blue-solid)]"
                />
                numeric
              </label>
              <button
                type="button"
                onClick={() => onDraft(removeColumn(draft, column.id))}
                disabled={draft.observation.columns.length <= 1}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-2 hover:text-danger-ink disabled:pointer-events-none disabled:opacity-40"
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                <span className="sr-only">Remove column {column.label}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            value={newLabel}
            placeholder="New column"
            aria-label="New column label"
            onChange={(event) => setNewLabel(event.target.value)}
            className="h-9 min-w-0 flex-1 rounded-lg border border-field-line bg-panel px-2.5 text-[13px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-accent focus:ring-[3px] focus:ring-accent/20"
          />
          <input
            type="text"
            value={newUnit}
            placeholder="unit"
            aria-label="New column unit"
            onChange={(event) => setNewUnit(event.target.value)}
            className="h-9 w-20 rounded-lg border border-field-line bg-panel px-2.5 font-mono text-[12px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-accent focus:ring-[3px] focus:ring-accent/20"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAddColumn}
            disabled={newLabel.trim().length === 0}
          >
            <Plus aria-hidden="true" className="size-3.5" />
            Column
          </Button>
        </div>
      </div>

      {/* Rows ---------------------------------------------------------- */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="lr-label flex items-center gap-1.5">
            <Table2 aria-hidden="true" className="size-3.5 text-teal-strong" />
            Readings
          </p>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onDraft(addRow(draft))}
            >
              <Plus aria-hidden="true" className="size-3.5" />
              Row
            </Button>

            {confirmClear ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onDraft(clearObservations(draft));
                    setConfirmClear(false);
                  }}
                >
                  Clear readings
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirmClear(true)}
              >
                <RotateCcw aria-hidden="true" className="size-3.5" />
                Clear
              </Button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[32rem] border-collapse text-sm">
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
                    className="px-2 py-2 text-left text-[11px] font-semibold leading-tight text-ink-soft"
                  >
                    {column.label || "—"}
                    {column.unit && (
                      <span className="ml-1 font-mono text-[10px] font-normal text-ink-muted">
                        ({column.unit})
                      </span>
                    )}
                  </th>
                ))}
                <th scope="col" className="w-9 px-1 py-2">
                  <span className="sr-only">Row actions</span>
                </th>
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
                  {draft.observation.columns.map((column) => {
                    const issue = issueFor(row.id, column.id);

                    return (
                      <td key={column.id} className="px-1.5 py-1">
                        <input
                          type="text"
                          inputMode={column.numeric ? "decimal" : "text"}
                          autoComplete="off"
                          aria-label={`Row ${index + 1}, ${column.label}${column.unit ? ` in ${column.unit}` : ""}`}
                          aria-invalid={issue ? true : undefined}
                          value={row.cells[column.id] ?? ""}
                          onChange={(event) =>
                            onDraft(setCell(draft, row.id, column.id, event.target.value))
                          }
                          placeholder="—"
                          className="w-full min-w-16 rounded-lg border border-transparent bg-transparent px-2 py-1.5 font-mono text-[13px] text-ink outline-none transition-[border-color,background-color] placeholder:text-ink-muted/60 hover:border-line focus:border-accent focus:bg-panel focus:ring-[3px] focus:ring-accent/20 aria-[invalid]:border-danger/60"
                        />
                      </td>
                    );
                  })}
                  <td className="px-1 py-1">
                    <button
                      type="button"
                      onClick={() => onDraft(removeRow(draft, row.id))}
                      disabled={draft.observation.rows.length <= 1}
                      className="grid size-7 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-surface-2 hover:text-danger-ink disabled:pointer-events-none disabled:opacity-40"
                    >
                      <Trash2 aria-hidden="true" className="size-3.5" />
                      <span className="sr-only">Remove row {index + 1}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {cellIssues.length > 0 && (
          <ul aria-live="polite" className="flex flex-col gap-1">
            {cellIssues.map((issue) => (
              <li key={issue.field} className="text-[11px] leading-5 text-danger-ink">
                {issue.message}
              </li>
            ))}
          </ul>
        )}

        <p className="text-[11px] leading-5 text-ink-muted">
          Only your readings are printed. Empty cells stay empty, and a value that does not
          look like a number is flagged but never blocked.
        </p>
      </div>
    </div>
  );
}
