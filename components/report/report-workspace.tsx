"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ClipboardCopy,
  FileText,
  Printer,
  Save,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import { CalculationEditor } from "@/components/report/calculation-editor";
import { ExperimentPicker } from "@/components/report/experiment-picker";
import { ObservationBuilder } from "@/components/report/observation-builder";
import { ReportPreview } from "@/components/report/report-preview";
import { SectionEditor } from "@/components/report/section-editor";
import { StudentDetailsForm } from "@/components/report/student-details-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { EXPERIMENT_SUMMARIES } from "@/lib/experiments";
import { findRecordBySlug } from "@/lib/experiments/access";
import { recordSummary } from "@/lib/experiments/model";
import { useStudentExperiments } from "@/lib/experiments/store";
import { recordActivity } from "@/lib/activity/store";
import {
  countFilledCells,
  createBlankDraft,
  createDraftFromExperiment,
  filledSections,
  newDraftId,
  reportToText,
  setSectionBody,
  setStudentDetail,
  setTitle,
  toggleSection,
  validateDraft,
} from "@/lib/report/draft";
import { useReportStorage } from "@/lib/report/storage";
import type { ReportDraft, StudentDetails } from "@/lib/report/types";

/**
 * The report workspace.
 *
 * One draft in state, one preview rendered from it, one print stylesheet that
 * prints the preview. Everything the editor does goes through the pure
 * functions in `lib/report/draft`, so the behaviour a student sees and the
 * behaviour the test suite checks are the same code.
 *
 * What this module does NOT do, and says so on the page: it does not write the
 * report for you, it does not measure anything, and it does not upload your
 * draft anywhere. Drafts live in this browser.
 */

/** A stable, locale-free stamp: `2026-12-12 09:41`. */
function formatStamp(ms: number): string {
  const date = new Date(ms);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/**
 * The placeholder id for a report that has never been saved.
 *
 * A draft is only given a real, timestamped id when it is saved. That keeps
 * `Date.now()` out of the render path, which Next.js requires: an unstable
 * value cannot be read while a client component is being prerendered.
 */
const UNSAVED_DRAFT_ID = "draft-unsaved";

export function ReportWorkspace() {
  const [draft, setDraft] = useState<ReportDraft>(() =>
    createBlankDraft({ id: UNSAVED_DRAFT_ID, now: 0 }),
  );
  const [pickerOpen, setPickerOpen] = useState(true);
  const [status, setStatus] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState<"idle" | "ok" | "failed">("idle");

  const storage = useReportStorage();
  const studentExperiments = useStudentExperiments();

  /**
   * Student experiments are part of the same catalogue: a report can be started
   * from an experiment the student wrote, not only from a curated one.
   */
  const experimentSummaries = useMemo(
    () => [...EXPERIMENT_SUMMARIES, ...studentExperiments.records.map(recordSummary)],
    [studentExperiments.records],
  );

  const issues = useMemo(() => validateDraft(draft), [draft]);
  const experiment = draft.experimentSlug
    ? findRecordBySlug(draft.experimentSlug, studentExperiments.records)
    : undefined;

  const filled = filledSections(draft).length;
  const readings = countFilledCells(draft);
  const calculationLines = draft.calculations.filter(
    (line) => line.expression.trim() || line.substitution.trim() || line.result.trim(),
  ).length;

  function chooseExperiment(slug: string | null) {
    const chosen = slug ? findRecordBySlug(slug, studentExperiments.records) : undefined;
    setDraft(chosen ? createDraftFromExperiment(chosen) : createBlankDraft());
    setPickerOpen(false);
    setConfirmReset(false);
    setStatus(
      chosen
        ? `Started a report from “${chosen.title}”. Reference text came from the Experiment Guide.`
        : "Started a blank report.",
    );
  }

  function save() {
    // The first save mints the real id: the placeholder is only good for the
    // report that has never been written to storage.
    const firstSave = draft.id === UNSAVED_DRAFT_ID;
    const stored = firstSave ? { ...draft, id: newDraftId() } : draft;

    setDraft(stored);
    storage.save(stored);

    // Only the first save is a new report; re-saving an open draft is an edit,
    // and logging it again would fill the activity list with noise.
    if (firstSave) {
      void recordActivity({
        type: "report-created",
        title: stored.title.trim() || "Untitled report",
        experimentId: experiment?.id,
        data: { experimentSlug: stored.experimentSlug ?? "" },
      });
    }

    setStatus(
      storage.writeFailed
        ? "This browser refused storage, so the draft is only kept for this visit."
        : `Saved “${stored.title.trim() || "Untitled report"}” in this browser.`,
    );
  }

  function openDraft(saved: ReportDraft) {
    setDraft(saved);
    setPickerOpen(false);
    setStatus(`Opened “${saved.title.trim() || "Untitled report"}”.`);
  }

  function removeDraft(id: string) {
    storage.remove(id);
    setStatus("Draft deleted from this browser.");
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(reportToText(draft));
      setCopied("ok");
      setStatus("Report copied as plain text.");
    } catch {
      setCopied("failed");
      setStatus("The browser refused clipboard access. Select the preview and copy it.");
    }
  }

  function reset() {
    setDraft(createBlankDraft({ id: UNSAVED_DRAFT_ID, now: 0 }));
    setConfirmReset(false);
    setPickerOpen(true);
    setCopied("idle");
    setStatus("Report cleared. Saved drafts are untouched.");
  }

  const summary = `${filled} ${filled === 1 ? "section" : "sections"} · ${readings} ${
    readings === 1 ? "reading" : "readings"
  } · ${calculationLines} ${calculationLines === 1 ? "calculation" : "calculations"}`;

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar ------------------------------------------------------- */}
      <div data-print="hide">
        <Card>
          <CardBody className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="report-title" className="lr-label">
              Report title
            </label>
            <input
              id="report-title"
              type="text"
              value={draft.title}
              placeholder="Experiment title"
              onChange={(event) => setDraft(setTitle(draft, event.target.value))}
              className="h-11 w-full rounded-xl border border-field-line bg-panel px-3 text-[15px] font-medium text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-accent focus:ring-[3px] focus:ring-accent/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={draft.experimentSlug ? "teal" : "neutral"}>
              {draft.experimentSlug ? "From the experiment guide" : "Blank report"}
            </Badge>
            <span className="font-mono text-[11px] text-ink-muted">{summary}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={save}>
              <Save aria-hidden="true" className="size-4" />
              Save draft
            </Button>

            <Button type="button" variant="secondary" onClick={() => window.print()}>
              <Printer aria-hidden="true" className="size-4" />
              Print / Save as PDF
            </Button>

            <Button type="button" variant="secondary" onClick={copyText}>
              <ClipboardCopy aria-hidden="true" className="size-4" />
              Copy text
            </Button>

            {confirmReset ? (
              <>
                <Button type="button" variant="secondary" onClick={reset}>
                  Clear this report
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </Button>
              </>
            ) : (
              <Button type="button" variant="ghost" onClick={() => setConfirmReset(true)}>
                <Trash2 aria-hidden="true" className="size-4" />
                Reset
              </Button>
            )}
          </div>

          <p aria-live="polite" className="min-h-5 text-xs leading-5 text-ink-soft">
            {status}
            {copied === "failed" && (
              <span className="ml-1 text-ink-muted">
                Nothing left this page.
              </span>
            )}
          </p>

          <div className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5">
            <p className="flex items-start gap-2 text-[11px] leading-5 text-ink-soft">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-warn" />
              <span>
                Drafts are stored in this browser on this device only. They are not
                synchronised, not uploaded and not an account — clearing site data deletes
                them. Save the PDF if you need a copy elsewhere.
              </span>
            </p>
          </div>

          {storage.drafts.length > 0 && (
            <details className="rounded-xl border border-line px-3.5 py-2.5">
              <summary className="cursor-pointer text-[12px] font-medium text-ink-soft">
                Saved drafts ({storage.drafts.length})
              </summary>
              <ul className="mt-2 flex flex-col gap-1.5">
                {storage.drafts.map((saved) => (
                  <li
                    key={saved.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-2.5 py-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-medium text-ink">
                        {saved.title.trim() || "Untitled report"}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted">
                        {formatStamp(saved.updatedAt)}
                      </span>
                    </span>

                    <span className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openDraft(saved)}
                      >
                        Open
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeDraft(saved.id)}
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                        Delete
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          </CardBody>
        </Card>
      </div>

      {/* Experiment picker -------------------------------------------- */}
      <div data-print="hide">
        <Card>
          <CardHeader>
          <div className="flex flex-col gap-1">
            <CardTitle>What is the report about?</CardTitle>
            <p className="text-xs leading-5 text-ink-soft">
              Pick an experiment to fill in the reference sections from the guide, or start
              blank. Choosing one starts a new report — save the current draft first.
            </p>
          </div>

          <button
            type="button"
            aria-expanded={pickerOpen}
            onClick={() => setPickerOpen((open) => !open)}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[12px] font-medium text-ink-soft transition-colors hover:border-accent/40 hover:text-accent-strong"
          >
            {pickerOpen ? "Hide" : "Choose"}
            <ChevronDown
              aria-hidden="true"
              className={`size-3.5 transition-transform duration-200 ${pickerOpen ? "rotate-180" : ""}`}
            />
          </button>
        </CardHeader>

        {pickerOpen && (
          <CardBody>
            <ExperimentPicker
              experiments={experimentSummaries}
              selectedSlug={draft.experimentSlug}
              onSelect={chooseExperiment}
            />
          </CardBody>
        )}
        </Card>
      </div>

      {/* Editor + preview --------------------------------------------- */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] xl:items-start">
        <div data-print="hide" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Student details</CardTitle>
              <Badge tone="neutral">all optional</Badge>
            </CardHeader>
            <CardBody>
              <StudentDetailsForm
                details={draft.student}
                issues={issues}
                onChange={(key: keyof StudentDetails, value) =>
                  setDraft(setStudentDetail(draft, key, value))
                }
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-1">
                <CardTitle>Report sections</CardTitle>
                <p className="text-xs leading-5 text-ink-soft">
                  Edit any text. Sections marked “from the guide” were filled from the
                  Experiment Guide and become “edited reference” once you change them.
                </p>
              </div>
            </CardHeader>
            <CardBody className="flex flex-col gap-2.5">
              {draft.sections.map((section) => (
                <SectionEditor
                  key={section.id}
                  section={section}
                  onBody={(id, body) => setDraft(setSectionBody(draft, id, body))}
                  onToggle={(id) => setDraft(toggleSection(draft, id))}
                />
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-1">
                <CardTitle>Observation table</CardTitle>
                <p className="text-xs leading-5 text-ink-soft">
                  {experiment
                    ? `Columns started from “${experiment.title}”. Change them freely.`
                    : "Starts with three generic columns. Add whatever your record book needs."}
                </p>
              </div>
              <Badge tone="neutral">your readings only</Badge>
            </CardHeader>
            <CardBody>
              <ObservationBuilder draft={draft} issues={issues} onDraft={setDraft} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-col gap-1">
                <CardTitle>Calculations</CardTitle>
                <p className="text-xs leading-5 text-ink-soft">
                  Write your own working, or run a calculator and let the engine add the
                  formula and substitution for you.
                </p>
              </div>
            </CardHeader>
            <CardBody>
              <CalculationEditor
                draft={draft}
                onDraft={setDraft}
                formulas={experiment?.formulas ?? []}
              />
            </CardBody>
          </Card>
        </div>

        <div className="xl:sticky xl:top-24">
          <div data-print="hide" className="mb-2.5 flex items-center justify-between gap-2">
            <p className="lr-label flex items-center gap-1.5">
              <FileText aria-hidden="true" className="size-3.5 text-teal-strong" />
              Preview
            </p>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
              prints as shown
            </span>
          </div>

          <ReportPreview draft={draft} />
        </div>
      </div>
    </div>
  );
}
