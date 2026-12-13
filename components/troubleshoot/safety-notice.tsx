import { ShieldAlert } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The safety block.
 *
 * Rendered on the landing page and again beside every conclusion, because the
 * student reading a diagnosis is about to touch the circuit. It is a list of
 * specific instructions, not a disclaimer: every flow's first action is to
 * isolate the supply, and this is where that instruction is stated once for the
 * whole module.
 *
 * The module cannot know whether a particular bench is safe. This block says so
 * explicitly rather than implying that following it makes a circuit safe.
 */

export type SafetyNoticeProps = {
  /** The problem's own hazards — stored energy, mains, heat, polarity. */
  items: readonly string[];
  /** A heading override; the result panel labels it differently. */
  title?: string;
  /** Tighter spacing for use inside a card. */
  compact?: boolean;
  className?: string;
};

export function SafetyNotice({
  items,
  title = "Before you touch the circuit",
  compact = false,
  className,
}: SafetyNoticeProps) {
  return (
    <section
      aria-labelledby="safety-heading"
      className={cn(
        "rounded-2xl border border-warn/40 bg-warn-soft",
        compact ? "px-4 py-3.5" : "px-5 py-4 sm:px-6",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-warn-ink"
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h2
            id="safety-heading"
            className="text-[13px] font-semibold tracking-tight text-warn-ink"
          >
            {title}
          </h2>

          <ul className="flex flex-col gap-1.5">
            {items.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-[12.5px] leading-6 text-ink-soft"
              >
                <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-warn" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <p className="text-[11.5px] leading-5 text-ink-muted">
            These checks assume a low-voltage student bench. Following them does not make a
            circuit safe: you cannot establish safety from a description. Anything at mains
            potential, or anything you are unsure about, is the instructor&apos;s call — not
            this module&apos;s.
          </p>
        </div>
      </div>
    </section>
  );
}
