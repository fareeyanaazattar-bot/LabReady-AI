"use client";

import { ArrowRight } from "lucide-react";

/**
 * The prompts the welcome state offers.
 *
 * Every one of them is a question this module can actually answer — they are
 * the same strings the pure-function suite feeds through `answerQuestion`, so a
 * prompt that stops working fails the build rather than sitting on the page
 * looking helpful.
 */

export function SuggestedPrompts({
  prompts,
  onPick,
}: {
  prompts: readonly string[];
  onPick: (question: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
        Try one of these
      </p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onPick(prompt)}
            className="group flex items-center justify-between gap-2 rounded-xl border border-line bg-panel px-3.5 py-2.5 text-left text-[13px] leading-6 text-ink-soft transition-[background-color,border-color,color,transform] duration-150 hover:-translate-y-px hover:border-accent/40 hover:text-accent-strong"
          >
            <span>{prompt}</span>
            <ArrowRight
              aria-hidden="true"
              className="size-3.5 shrink-0 text-ink-muted transition-colors group-hover:text-accent-strong"
            />
          </button>
        ))}
      </div>
    </div>
  );
}
