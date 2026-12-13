"use client";

import { useState } from "react";
import { ArrowLeft, FlaskConical, Globe2, PenLine, ShieldAlert } from "lucide-react";

import { ExperimentForm } from "@/components/experiments/experiment-form";
import { ResearchImport } from "@/components/experiments/research-import";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { saveRecord } from "@/lib/experiments/store";
import type { ExperimentRecord } from "@/lib/experiments/model";
import { recordActivity } from "@/lib/activity/store";

/**
 * "Add experiment": two honest options.
 *
 * **Manual** is implemented. **Through the internet** is not: Phase 4A ships
 * the workflow and the entry point, and the panel says plainly that nothing is
 * fetched. There is no fake result list, no pretend spinner, and no disabled
 * button that would look like it might work if pressed harder.
 * The dialog is mounted only while it is open, so its form state resets between
 * uses without an effect that would fight React's rules.
 */

type View = "choose" | "manual" | "research";

export function AddExperiment({
  record,
  onClose,
  onSaved,
}: {
  /** The record being edited, or null when adding a new one. */
  record: ExperimentRecord | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [view, setView] = useState<View>(record ? "manual" : "choose");

  async function save(next: ExperimentRecord) {
    const editing = record !== null;
    const result = await saveRecord(next);

    // The log records what happened, including the case where storage refused:
    // the entry is real either way, only its persistence differs.
    await recordActivity({
      type: editing ? "experiment-edited" : "experiment-created",
      title: next.title,
      experimentId: next.id,
      data: { origin: next.origin, stored: result.stored },
    });

    onSaved(result.message);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size={view === "manual" ? "wide" : "default"}
      title={
        view === "manual"
          ? record
            ? "Edit experiment"
            : "Add an experiment"
          : view === "research"
            ? "Research an experiment online"
            : "Add an experiment"
      }
      description={
        view === "manual"
          ? "Only the name, category, overview, aim, one objective and one procedure step are required. Every other section can be removed."
          : view === "research"
            ? "Research a draft from the public web, then review it before saving."
            : "Write it yourself, or research an experiment from the public web."
      }
    >
      {view === "choose" && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setView("manual")}
            className="group flex items-start gap-3.5 rounded-xl border border-line bg-panel p-4 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-card"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-teal/25 bg-teal-soft text-teal-strong">
              <PenLine aria-hidden="true" className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-ink">Write it manually</span>
                <Badge tone="success">Available</Badge>
              </span>
              <span className="mt-1 block text-[13px] leading-6 text-ink-soft">
                Fill in the aim, apparatus, theory, procedure, formulas, observation columns and
                viva questions. Saved in this browser.
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setView("research")}
            className="group flex items-start gap-3.5 rounded-xl border border-dashed border-line-strong bg-surface-2/60 p-4 text-left transition-[border-color] duration-200 hover:border-accent/40"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-panel text-ink-muted">
              <Globe2 aria-hidden="true" className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-ink">Add through the internet</span>
                <Badge tone="warn">Provider required</Badge>
              </span>
              <span className="mt-1 block text-[13px] leading-6 text-ink-soft">
                Enter a name and research it from the public web. It returns a draft you review and
                edit before anything is saved.
              </span>
            </span>
          </button>

          <p className="mt-1 flex items-start gap-2 text-xs leading-5 text-ink-muted">
            <ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              A student-written experiment is marked unverified everywhere it appears. It is not
              checked against any syllabus or manual.
            </span>
          </p>
        </div>
      )}

      {view === "research" && (
        <ResearchImport onBack={() => setView("choose")} onSave={save} />
      )}


      {view === "manual" && (
        <div className="flex flex-col gap-4">
          {!record && (
            <Button variant="ghost" size="sm" className="w-fit" onClick={() => setView("choose")}>
              <ArrowLeft aria-hidden="true" className="size-3.5" />
              Back to options
            </Button>
          )}

          <ExperimentForm
            record={record}
            onSave={save}
            onCancel={record ? onClose : () => setView("choose")}
          />
        </div>
      )}

      {view === "choose" && (
        <p className="mt-4 flex items-center gap-2 border-t border-line pt-3.5 text-xs leading-5 text-ink-muted">
          <FlaskConical aria-hidden="true" className="size-3.5 shrink-0" />
          Curated experiments stay as they are; anything you add sits alongside them and is marked as
          yours.
        </p>
      )}
    </Dialog>
  );
}
