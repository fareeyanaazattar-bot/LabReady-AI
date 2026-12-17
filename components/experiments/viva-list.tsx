import { ChevronDown, MessageSquareQuote } from "lucide-react";

import type { VivaItem } from "@/lib/experiments";

/**
 * Viva preparation.
 *
 * Each answer sits behind a native `<details>` element, so revealing it needs no
 * JavaScript, works with the keyboard, is announced correctly by screen readers,
 * and prints open (see the print rules in `app/globals.css`). The question is
 * the summary; the answer is the content.
 */
export function VivaList({ items }: { items: readonly VivaItem[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {items.map((item, index) => (
        <li key={`${index}-${item.question}`}>
          <details className="group rounded-xl border border-line bg-panel transition-colors duration-200 hover:border-line-strong open:border-accent/35">
            <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3.5 text-sm text-ink [&::-webkit-details-marker]:hidden">
              <span className="mt-0.5 shrink-0 rounded-md border border-teal/25 bg-teal-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-teal-strong">
                Q{index + 1}
              </span>
              <span className="min-w-0 flex-1 font-medium leading-6">{item.question}</span>
              <ChevronDown
                aria-hidden="true"
                className="mt-1 size-4 shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-180"
              />
            </summary>
            <div className="border-t border-line px-4 py-3.5 pl-[3.4rem]">
              <p className="text-sm leading-6 text-ink-soft">
                {item.answer.trim().length > 0 ? item.answer : "No answer recorded for this question yet."}
              </p>
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}

/** A short, honest note that the answers are content, not a model. */
export function VivaFootnote() {
  return (
    <p className="flex items-start gap-2 text-xs leading-5 text-ink-muted">
      <MessageSquareQuote aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <span>
        Answers are written and reviewed content, not generated at runtime. No model is
        called anywhere in this module.
      </span>
    </p>
  );
}
