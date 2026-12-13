import { Bookmark, ChevronDown, Lightbulb, Sigma } from "lucide-react";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { subjectLabel } from "@/lib/viva";
import type { VivaDifficulty, VivaQuestion } from "@/lib/viva";
import { cn } from "@/lib/utils";

/**
 * One question, with its answer behind a disclosure.
 *
 * The reveal is controlled from outside (`revealed` + `onToggle`) rather than
 * held here, so the browser can keep exactly one answer open, the practice
 * session can reset it between questions, and a test can render either state
 * without a DOM.
 *
 * The answer block carries `aria-live="polite"` only in the practice session
 * sense: here it is a plain disclosure, and `aria-expanded` on the button plus
 * `aria-controls` on the panel is the pattern screen readers expect.
 */

const DIFFICULTY_TONE: Record<VivaDifficulty, BadgeTone> = {
  Easy: "success",
  Medium: "warn",
  Hard: "accent",
};

export type QuestionCardProps = {
  question: VivaQuestion;
  revealed: boolean;
  onToggle?: () => void;
  bookmarked?: boolean;
  onBookmark?: () => void;
  /** The practice session numbers its questions; the browser does not. */
  index?: number;
  total?: number;
};

export function QuestionCard({
  question,
  revealed,
  onToggle,
  bookmarked = false,
  onBookmark,
  index,
  total,
}: QuestionCardProps) {
  const answerId = `viva-answer-${question.id}`;

  return (
    <article
      data-question-id={question.id}
      data-revealed={revealed ? "true" : "false"}
      className="rounded-2xl border border-line bg-panel shadow-card"
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          {index !== undefined && total !== undefined && (
            <span className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-soft">
              {index + 1} / {total}
            </span>
          )}
          <Badge tone="teal">{question.topic}</Badge>
          <Badge tone={DIFFICULTY_TONE[question.difficulty]}>{question.difficulty}</Badge>
          <Badge tone="neutral">{subjectLabel(question.subject)}</Badge>
        </div>

        <h3 className="text-[15px] font-semibold leading-7 tracking-tight text-ink sm:text-base">
          {question.question}
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={revealed}
            aria-controls={answerId}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] font-medium transition-[background-color,border-color,color] duration-200",
              revealed
                ? "border-accent/40 bg-accent-soft text-accent-strong"
                : "border-line-strong bg-panel text-ink hover:border-accent/45 hover:bg-surface-2 hover:text-accent-strong",
            )}
          >
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "size-3.5 transition-transform duration-200",
                revealed && "rotate-180",
              )}
            />
            {revealed ? "Hide answer" : "Show answer"}
          </button>

          <button
            type="button"
            onClick={onBookmark}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? "Remove bookmark" : "Bookmark this question"}
            title={bookmarked ? "Remove bookmark" : "Bookmark this question"}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] font-medium transition-[background-color,border-color,color] duration-200",
              bookmarked
                ? "border-teal/40 bg-teal-soft text-teal-strong"
                : "border-line bg-panel text-ink-soft hover:border-teal/40 hover:text-teal-strong",
            )}
          >
            <Bookmark
              aria-hidden="true"
              className={cn("size-3.5", bookmarked && "fill-current")}
            />
            {bookmarked ? "Saved" : "Save"}
          </button>
        </div>

        {revealed && (
          <div id={answerId} className="flex flex-col gap-3.5 border-t border-line pt-4">
            <div className="flex flex-col gap-1.5">
              <span className="lr-label">Answer</span>
              <p className="text-sm leading-7 text-ink-soft">{question.answer}</p>
            </div>

            {question.formula && (
              <div className="rounded-xl border border-line bg-surface-2 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Sigma aria-hidden="true" className="size-3.5 shrink-0 text-teal-strong" />
                  <span className="lr-label">Formula</span>
                </div>
                <p className="mt-1.5 overflow-x-auto font-mono text-[13px] leading-6 text-ink">
                  {question.formula}
                </p>
              </div>
            )}

            {question.example && (
              <div className="rounded-xl border border-teal/25 bg-teal-soft px-4 py-3">
                <div className="flex items-center gap-2">
                  <Lightbulb aria-hidden="true" className="size-3.5 shrink-0 text-teal-strong" />
                  <span className="lr-label text-teal-strong">Example</span>
                </div>
                <p className="mt-1.5 text-[13px] leading-6 text-ink-soft">{question.example}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
