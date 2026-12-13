"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { ImagePlus, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CATEGORIES } from "@/lib/experiments";
import {
  MAX_MEDIA_BYTES,
  buildRecord,
  emptyDraft,
  parseLines,
  recordToDraft,
  validateDraft,
  type DraftIssue,
  type ExperimentDraft,
  type ExperimentRecord,
  type OptionalSection,
} from "@/lib/experiments/model";
import { cn } from "@/lib/utils";

/**
 * The manual experiment form.
 *
 * Every list section is a textarea with one item per line, because that is the
 * shape of the thing a student is copying from: a page of a lab manual. The
 * parsing lives in `lib/experiments/model.ts` as pure functions, so what the
 * form saves is what the test suite checks — the component only moves strings
 * around.
 *
 * Two rules the form keeps:
 *
 * - **Nothing is pre-filled.** A new record starts empty. The only content that
 *   arrives from elsewhere is the experiment a student chose to copy, and that
 *   is their own choice.
 * - **Optional sections are genuinely optional.** Only the experiment's
 *   identity is required: name, category, overview, aim, one objective and one
 *   procedure step. Everything else can be switched off and stays off.
 */
type FieldKey = keyof ExperimentDraft;

function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex flex-wrap items-baseline gap-1.5 text-[13px] font-medium text-ink">
        {label}
        {required ? (
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-accent-strong">
            Required
          </span>
        ) : (
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
            Optional
          </span>
        )}
      </label>
      {children}
      {hint && <p className="text-xs leading-5 text-ink-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs leading-5 text-error">
          {error}
        </p>
      )}
    </div>
  );
}

const INPUT_CLASS =
  "w-full rounded-xl border border-field-line bg-panel px-3 py-2 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-ink-muted focus:border-accent focus:ring-[3px] focus:ring-accent/20";

const AREA_CLASS = cn(INPUT_CLASS, "min-h-[5.5rem] resize-y font-mono text-[12.5px] leading-6");

function Section({
  id,
  index,
  title,
  description,
  children,
}: {
  id: string;
  index: number;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section id={`form-${id}`} className="scroll-mt-4 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <div className="flex items-baseline gap-2.5">
        <span className="font-mono text-[11px] tabular-nums text-ink-muted">
          {String(index).padStart(2, "0")}
        </span>
        <h3 className="text-sm font-semibold tracking-tight text-ink">{title}</h3>
      </div>
      {description && <p className="mt-1 pl-7 text-xs leading-5 text-ink-muted">{description}</p>}
      <div className="mt-3.5 flex flex-col gap-4 pl-0 sm:pl-7">{children}</div>
    </section>
  );
}

export function ExperimentForm({
  record,
  initialDraft,
  origin = "manual",
  onSave,
  onCancel,
}: {
  /** The record being edited, or null for a new experiment. */
  record: ExperimentRecord | null;
  /**
   * A draft to open the form with, instead of an empty one.
   *
   * Used by the internet import: research produces a draft, and the student
   * reviews and edits it in this same form before anything is saved. Reusing the
   * form rather than writing a second review screen means an imported experiment
   * gets the identical validation, optional-section behaviour and save path that
   * a hand-written one gets.
   */
  initialDraft?: ExperimentDraft;
  /**
   * How the record came to exist. `imported` is passed by the internet import so
   * the saved record says it came from research rather than from the student's
   * own writing.
   */
  origin?: "manual" | "imported";
  onSave: (record: ExperimentRecord) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<ExperimentDraft>(
    () => initialDraft ?? (record ? recordToDraft(record) : emptyDraft()),
  );
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mediaError, setMediaError] = useState("");

  const prefix = useId();
  const fieldId = (key: string) => `${prefix}-${key}`;

  const issues = useMemo(() => validateDraft(draft), [draft]);
  const issueFor = (key: FieldKey) =>
    submitted ? issues.find((issue: DraftIssue) => issue.field === key)?.message : undefined;

  function set<K extends FieldKey>(key: K, value: ExperimentDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function toggleSection(id: OptionalSection) {
    setDraft((current) => ({
      ...current,
      enabled: { ...current.enabled, [id]: !current.enabled[id] },
    }));
  }

  function attachImage(file: File | null) {
    setMediaError("");
    if (!file) return;

    if (file.size > MAX_MEDIA_BYTES) {
      setMediaError(
        `That image is ${Math.round(file.size / 1024)} KB. Keep it under ${MAX_MEDIA_BYTES / 1024} KB.`,
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const src = typeof reader.result === "string" ? reader.result : "";
      if (src.length === 0) {
        setMediaError("The browser could not read that file.");
        return;
      }
      setDraft((current) => ({ ...current, mediaName: file.name, mediaSrc: src }));
    };
    reader.onerror = () => setMediaError("The browser could not read that file.");
    reader.readAsDataURL(file);
  }

  async function submit() {
    setSubmitted(true);
    if (issues.length > 0) return;

    setSaving(true);
    try {
      await onSave(
        buildRecord(draft, {
          now: new Date().toISOString(),
          existing: record ?? undefined,
          origin,
        }),
      );
    } finally {
      setSaving(false);
    }
  }

  const review = {
    objectives: parseLines(draft.objectives).length,
    apparatus: parseLines(draft.apparatus).length,
    steps: parseLines(draft.procedure).length,
    formulas: parseLines(draft.formulas).length,
    columns: parseLines(draft.observationColumns).length,
    viva: parseLines(draft.viva).length,
  };

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Form sections" className="flex flex-wrap gap-1.5">
        {[
          ["identity", "Identity"],
          ["aim", "Aim"],
          ["apparatus", "Apparatus"],
          ["theory", "Theory"],
          ["setup", "Setup"],
          ["components", "Components"],
          ["procedure", "Procedure"],
          ["formulas", "Formulas"],
          ["calculations", "Calculations"],
          ["observations", "Observations"],
          ["result", "Result"],
          ["precautions", "Precautions"],
          ["viva", "Viva"],
          ["media", "Image"],
          ["sources", "Sources"],
        ].map(([id, label]) => (
          <a
            key={id}
            href={`#form-${id}`}
            className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:border-accent/40 hover:text-accent-strong"
          >
            {label}
          </a>
        ))}
      </nav>

      {submitted && issues.length > 0 && (
        <div role="alert" className="rounded-xl border border-error/40 bg-error/5 px-4 py-3">
          <p className="text-[13px] font-medium text-error">
            {issues.length} thing{issues.length === 1 ? "" : "s"} still need attention before this can be
            saved.
          </p>
          <ul className="mt-1.5 flex flex-col gap-1 text-xs leading-5 text-ink-soft">
            {issues.map((issue) => (
              <li key={`${issue.field}-${issue.message}`}>• {issue.message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-5">
        <Section id="identity" index={1} title="Experiment identity">
          <FieldShell
            id={fieldId("title")}
            label="Experiment name"
            required
            error={issueFor("title")}
            hint="As it appears in your lab manual, for example “PN junction diode characteristics”."
          >
            <input
              id={fieldId("title")}
              value={draft.title}
              onChange={(event) => set("title", event.target.value)}
              className={INPUT_CLASS}
              placeholder="PN junction diode characteristics"
              autoComplete="off"
            />
          </FieldShell>

          <div className="grid gap-4 sm:grid-cols-2">
            <FieldShell id={fieldId("category")} label="Category" required error={issueFor("category")}>
              <select
                id={fieldId("category")}
                value={draft.category}
                onChange={(event) =>
                  set("category", event.target.value === "electrical" ? "electrical" : "electronics")
                }
                className={INPUT_CLASS}
              >
                {CATEGORIES.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
            </FieldShell>

            <FieldShell
              id={fieldId("level")}
              label="Level"
              hint="Advanced marks an experiment with a longer setup or a subtler idea."
            >
              <select
                id={fieldId("level")}
                value={draft.level}
                onChange={(event) =>
                  set("level", event.target.value === "Advanced" ? "Advanced" : "Core")
                }
                className={INPUT_CLASS}
              >
                <option value="Core">Core</option>
                <option value="Advanced">Advanced</option>
              </select>
            </FieldShell>
          </div>

          <FieldShell
            id={fieldId("subject")}
            label="Subject or laboratory"
            hint="For example “Analog Electronics Laboratory”. Optional."
          >
            <input
              id={fieldId("subject")}
              value={draft.subject}
              onChange={(event) => set("subject", event.target.value)}
              className={INPUT_CLASS}
              autoComplete="off"
            />
          </FieldShell>

          <FieldShell
            id={fieldId("summary")}
            label="Overview"
            required
            error={issueFor("summary")}
            hint="One sentence for the catalogue card."
          >
            <textarea
              id={fieldId("summary")}
              value={draft.summary}
              onChange={(event) => set("summary", event.target.value)}
              className={cn(AREA_CLASS, "min-h-[4.5rem] font-sans text-sm")}
              rows={2}
            />
          </FieldShell>

          <FieldShell
            id={fieldId("keywords")}
            label="Keywords"
            hint="Comma separated, used by the catalogue search."
          >
            <input
              id={fieldId("keywords")}
              value={draft.keywords}
              onChange={(event) => set("keywords", event.target.value)}
              className={INPUT_CLASS}
              placeholder="diode, forward bias, knee voltage"
              autoComplete="off"
            />
          </FieldShell>
        </Section>

        <Section id="aim" index={2} title="Aim and objectives">
          <FieldShell
            id={fieldId("aim")}
            label="Aim"
            required
            error={issueFor("aim")}
            hint="What the experiment sets out to establish."
          >
            <textarea
              id={fieldId("aim")}
              value={draft.aim}
              onChange={(event) => set("aim", event.target.value)}
              className={cn(AREA_CLASS, "min-h-[4.5rem] font-sans text-sm")}
              rows={2}
            />
          </FieldShell>

          <FieldShell
            id={fieldId("objectives")}
            label="Objectives"
            required
            error={issueFor("objectives")}
            hint="One per line. These become the learning objectives on the guide page."
          >
            <textarea
              id={fieldId("objectives")}
              value={draft.objectives}
              onChange={(event) => set("objectives", event.target.value)}
              className={AREA_CLASS}
              rows={4}
            />
          </FieldShell>
        </Section>

        <Section id="apparatus" index={3} title="Required apparatus">
          <FieldShell
            id={fieldId("apparatus")}
            label="Apparatus"
            hint="One per line. Add a specification after a dash: “Zener diode — 1N4733A, 5.1 V”."
          >
            <textarea
              id={fieldId("apparatus")}
              value={draft.apparatus}
              onChange={(event) => set("apparatus", event.target.value)}
              className={AREA_CLASS}
              rows={5}
            />
          </FieldShell>
        </Section>

        <OptionalSectionBlock
          id="theory"
          index={4}
          title="Theory"
          enabled={draft.enabled.theory}
          onToggle={toggleSection}
          hint="Separate paragraphs with a blank line."
        >
          <FieldShell id={fieldId("theory")} label="Theory" hint="Separate paragraphs with a blank line.">
            <textarea
              id={fieldId("theory")}
              value={draft.theory}
              onChange={(event) => set("theory", event.target.value)}
              className={cn(AREA_CLASS, "min-h-[8rem] font-sans text-sm")}
              rows={7}
            />
          </FieldShell>
        </OptionalSectionBlock>

        <OptionalSectionBlock
          id="setup"
          index={5}
          title="Circuit and setup"
          enabled={draft.enabled.setup}
          onToggle={toggleSection}
          hint="A wiring list, not a drawing: a diagram that is subtly wrong is worse than none."
        >
          <FieldShell id={fieldId("setupIntro")} label="How the circuit is arranged">
            <textarea
              id={fieldId("setupIntro")}
              value={draft.setupIntro}
              onChange={(event) => set("setupIntro", event.target.value)}
              className={cn(AREA_CLASS, "min-h-[4.5rem] font-sans text-sm")}
              rows={3}
            />
          </FieldShell>

          <FieldShell
            id={fieldId("connections")}
            label="Connections"
            hint="One per line as “From -> To”, for example “Supply +12 V -> R1 terminal 1”."
          >
            <textarea
              id={fieldId("connections")}
              value={draft.connections}
              onChange={(event) => set("connections", event.target.value)}
              className={AREA_CLASS}
              rows={5}
            />
          </FieldShell>

          <FieldShell
            id={fieldId("checks")}
            label="Checks before switching on"
            hint="One per line."
          >
            <textarea
              id={fieldId("checks")}
              value={draft.checks}
              onChange={(event) => set("checks", event.target.value)}
              className={AREA_CLASS}
              rows={3}
            />
          </FieldShell>
        </OptionalSectionBlock>

        <OptionalSectionBlock
          id="components"
          index={6}
          title="Component details"
          enabled={draft.enabled.components}
          onToggle={toggleSection}
          hint="Name, role and terminals, so a student can identify each part."
        >
          <FieldShell
            id={fieldId("components")}
            label="Components"
            hint="One per line as “Name | role in this circuit | terminals”."
          >
            <textarea
              id={fieldId("components")}
              value={draft.components}
              onChange={(event) => set("components", event.target.value)}
              className={AREA_CLASS}
              rows={5}
            />
          </FieldShell>
        </OptionalSectionBlock>

        <Section id="procedure" index={7} title="Procedure">
          <FieldShell
            id={fieldId("procedure")}
            label="Steps"
            required
            error={issueFor("procedure")}
            hint="One per line. They are numbered automatically, so do not type the numbers."
          >
            <textarea
              id={fieldId("procedure")}
              value={draft.procedure}
              onChange={(event) => set("procedure", event.target.value)}
              className={AREA_CLASS}
              rows={7}
            />
          </FieldShell>
        </Section>

        <OptionalSectionBlock
          id="formulas"
          index={8}
          title="Formulas"
          enabled={draft.enabled.formulas}
          onToggle={toggleSection}
          hint="One per line as “Expression — what it computes”."
        >
          <FieldShell
            id={fieldId("formulas")}
            label="Formulas"
            hint="One per line as “Expression — what it computes”."
          >
            <textarea
              id={fieldId("formulas")}
              value={draft.formulas}
              onChange={(event) => set("formulas", event.target.value)}
              className={AREA_CLASS}
              rows={4}
            />
          </FieldShell>
        </OptionalSectionBlock>

        <OptionalSectionBlock
          id="calculations"
          index={9}
          title="Calculations"
          enabled={draft.enabled.calculations}
          onToggle={toggleSection}
          hint="Your working, as you would write it in the record book."
        >
          <FieldShell
            id={fieldId("calculations")}
            label="Calculation lines"
            hint="One per line as “Expression | substitution | result”."
          >
            <textarea
              id={fieldId("calculations")}
              value={draft.calculations}
              onChange={(event) => set("calculations", event.target.value)}
              className={AREA_CLASS}
              rows={4}
            />
          </FieldShell>
        </OptionalSectionBlock>

        <OptionalSectionBlock
          id="observations"
          index={10}
          title="Observation table"
          enabled={draft.enabled.observations}
          onToggle={toggleSection}
          hint="The columns you will measure. The table ships empty — nothing is filled in for you."
        >
          <FieldShell
            id={fieldId("observationColumns")}
            label="Columns"
            hint="One per line as “Label | unit”, for example “Forward voltage | V”."
          >
            <textarea
              id={fieldId("observationColumns")}
              value={draft.observationColumns}
              onChange={(event) => set("observationColumns", event.target.value)}
              className={AREA_CLASS}
              rows={4}
            />
          </FieldShell>

          <FieldShell
            id={fieldId("observationRows")}
            label="Blank rows"
            error={issueFor("observationRows")}
            hint="Between 1 and 50."
          >
            <input
              id={fieldId("observationRows")}
              value={draft.observationRows}
              onChange={(event) => set("observationRows", event.target.value)}
              inputMode="numeric"
              className={cn(INPUT_CLASS, "max-w-28")}
            />
          </FieldShell>
        </OptionalSectionBlock>

        <OptionalSectionBlock
          id="result"
          index={11}
          title="Result"
          enabled={draft.enabled.result}
          onToggle={toggleSection}
          hint="What the experiment should establish — not a claimed outcome."
        >
          <FieldShell id={fieldId("result")} label="Result" hint="One per line.">
            <textarea
              id={fieldId("result")}
              value={draft.result}
              onChange={(event) => set("result", event.target.value)}
              className={AREA_CLASS}
              rows={3}
            />
          </FieldShell>
        </OptionalSectionBlock>

        <OptionalSectionBlock
          id="precautions"
          index={12}
          title="Precautions"
          enabled={draft.enabled.precautions}
          onToggle={toggleSection}
          hint="One per line."
        >
          <FieldShell id={fieldId("precautions")} label="Precautions" hint="One per line.">
            <textarea
              id={fieldId("precautions")}
              value={draft.precautions}
              onChange={(event) => set("precautions", event.target.value)}
              className={AREA_CLASS}
              rows={4}
            />
          </FieldShell>
        </OptionalSectionBlock>

        <OptionalSectionBlock
          id="viva"
          index={13}
          title="Viva questions"
          enabled={draft.enabled.viva}
          onToggle={toggleSection}
          hint="One per line as “Question | Answer”."
        >
          <FieldShell
            id={fieldId("viva")}
            label="Questions and answers"
            hint="One per line as “Question | Answer”."
          >
            <textarea
              id={fieldId("viva")}
              value={draft.viva}
              onChange={(event) => set("viva", event.target.value)}
              className={AREA_CLASS}
              rows={5}
            />
          </FieldShell>
        </OptionalSectionBlock>

        <OptionalSectionBlock
          id="media"
          index={14}
          title="Diagram or reference image"
          enabled={draft.enabled.media}
          onToggle={toggleSection}
          hint={`One image, up to ${MAX_MEDIA_BYTES / 1024} KB, stored with the record in this browser.`}
        >
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-ink">Attached image</span>

            {draft.mediaSrc ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL from the student's own file cannot go through the image optimiser */}
                <img
                  src={draft.mediaSrc}
                  alt={draft.mediaName || "Attached diagram"}
                  className="max-h-28 rounded-lg border border-line bg-panel object-contain"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-ink-soft">{draft.mediaName || "Attached image"}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDraft((current) => ({ ...current, mediaName: "", mediaSrc: "" }))}
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                  Remove
                </Button>
              </div>
            ) : (
              <label
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-panel px-4 py-6 text-sm text-ink-soft transition-colors hover:border-accent/45 hover:text-accent-strong",
                )}
              >
                <ImagePlus aria-hidden="true" className="size-4" />
                Choose an image
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => {
                    attachImage(event.target.files?.[0] ?? null);
                    event.target.value = "";
                  }}
                />
              </label>
            )}

            {mediaError && (
              <p role="alert" className="text-xs leading-5 text-error">
                {mediaError}
              </p>
            )}
          </div>
        </OptionalSectionBlock>

        <OptionalSectionBlock
          id="sources"
          index={15}
          title="Sources"
          enabled={draft.enabled.sources}
          onToggle={toggleSection}
          hint="Only references you actually used — nothing is filled in for you."
        >
          <FieldShell
            id={fieldId("sources")}
            label="References"
            hint="One per line as “Title | URL”."
          >
            <textarea
              id={fieldId("sources")}
              value={draft.sources}
              onChange={(event) => set("sources", event.target.value)}
              className={AREA_CLASS}
              rows={3}
            />
          </FieldShell>
        </OptionalSectionBlock>
      </div>

      <div className="rounded-xl border border-line bg-surface-2 px-4 py-3.5">
        <h3 className="lr-label">Review before saving</h3>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-[11px] text-ink-soft">
          <li>{review.objectives} objectives</li>
          <li>{review.apparatus} apparatus items</li>
          <li>{review.steps} procedure steps</li>
          <li>{review.formulas} formulas</li>
          <li>{review.columns} observation columns</li>
          <li>{review.viva} viva questions</li>
          <li>{draft.mediaSrc ? "1 image attached" : "no image"}</li>
        </ul>
        <p className="mt-2 text-xs leading-5 text-ink-muted">
          Saved as an unverified student record. It is stored in this browser only and is not
          reviewed for accuracy.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={saving}>
          {saving ? "Saving…" : record ? "Save changes" : "Save experiment"}
        </Button>
      </div>
    </div>
  );
}

function OptionalSectionBlock({
  id,
  index,
  title,
  enabled,
  onToggle,
  hint,
  children,
}: {
  id: OptionalSection;
  index: number;
  title: string;
  enabled: boolean;
  onToggle: (id: OptionalSection) => void;
  hint: string;
  children: ReactNode;
}) {
  if (!enabled) {
    return (
      <section
        id={`form-${id}`}
        className="flex scroll-mt-4 flex-wrap items-center justify-between gap-3 border-t border-line pt-5"
      >
        <div className="flex items-baseline gap-2.5">
          <span className="font-mono text-[11px] tabular-nums text-ink-muted">
            {String(index).padStart(2, "0")}
          </span>
          <div>
            <h3 className="text-sm font-medium text-ink-muted">{title}</h3>
            <p className="mt-0.5 text-xs leading-5 text-ink-muted">Removed from this experiment.</p>
          </div>
        </div>

        <Button variant="secondary" size="sm" onClick={() => onToggle(id)}>
          <Plus aria-hidden="true" className="size-3.5" />
          Add section
        </Button>
      </section>
    );
  }

  return (
    <section
      id={`form-${id}`}
      className="scroll-mt-4 border-t border-line pt-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <span className="font-mono text-[11px] tabular-nums text-ink-muted">
            {String(index).padStart(2, "0")}
          </span>
          <div>
            <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold tracking-tight text-ink">
              {title}
              <Badge tone="neutral">Optional</Badge>
            </h3>
            <p className="mt-1 text-xs leading-5 text-ink-muted">{hint}</p>
          </div>
        </div>

        <Button variant="ghost" size="sm" onClick={() => onToggle(id)}>
          <Trash2 aria-hidden="true" className="size-3.5" />
          Remove section
        </Button>
      </div>

      <div className="mt-3.5 flex flex-col gap-4 sm:pl-7">{children}</div>
    </section>
  );
}
