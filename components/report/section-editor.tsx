"use client";

import { useId } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { ReportSection, TextSectionId } from "@/lib/report/types";

/**
 * One prose section of the report.
 *
 * Reference sections say where the text came from and flip to "edited" the
 * moment the student changes a character — the report never presents catalogue
 * prose as the student's own writing. Optional sections can be removed from the
 * report without losing the text, so removing one is reversible.
 */

export function SectionEditor({
  section,
  onBody,
  onToggle,
}: {
  section: ReportSection;
  onBody: (id: TextSectionId, body: string) => void;
  onToggle: (id: TextSectionId) => void;
}) {
  const id = useId();
  const empty = section.body.trim().length === 0;

  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="text-[13px] font-semibold tracking-tight text-ink">
            {section.title}
          </label>

          {section.source === "reference" ? (
            <Badge tone="teal">
              {section.edited ? "edited reference" : "from the guide"}
            </Badge>
          ) : (
            <Badge tone="neutral">your text</Badge>
          )}

          {empty && (
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
              empty
            </span>
          )}
        </div>

        {section.optional && (
          <button
            type="button"
            onClick={() => onToggle(section.id)}
            aria-pressed={!section.enabled}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:border-accent/40 hover:text-accent-strong"
          >
            {section.enabled ? (
              <>
                <EyeOff aria-hidden="true" className="size-3" />
                Remove from report
              </>
            ) : (
              <>
                <Eye aria-hidden="true" className="size-3" />
                Add back to report
              </>
            )}
          </button>
        )}
      </div>

      {section.enabled ? (
        <textarea
          id={id}
          value={section.body}
          onChange={(event) => onBody(section.id, event.target.value)}
          rows={Math.min(14, Math.max(3, section.body.split("\n").length + 1))}
          className="mt-2.5 w-full resize-y rounded-lg border border-field-line bg-panel px-3 py-2 text-[13px] leading-6 text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-accent focus:ring-[3px] focus:ring-accent/20"
          placeholder="Write this section, or leave it out."
        />
      ) : (
        <p className="mt-2 text-xs leading-5 text-ink-muted">
          Hidden from the report and from the printout. Your text is kept.
        </p>
      )}
    </div>
  );
}
