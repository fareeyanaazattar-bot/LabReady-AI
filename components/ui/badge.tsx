import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

/**
 * Small status chips.
 *
 * Tone carries meaning: `accent` for "this is built", `teal` for an engineering
 * property, `warn` for "needs an API key", `neutral` for "planned". Nothing is
 * coloured without a reason, so a coloured badge is always worth reading.
 */

export type BadgeTone = "neutral" | "accent" | "teal" | "warn" | "success" | "rail";

const TONES: Record<BadgeTone, string> = {
  neutral: "border-line bg-surface-2 text-ink-soft",
  accent: "border-accent/25 bg-accent-soft text-accent-strong",
  teal: "border-teal/25 bg-teal-soft text-teal-strong",
  warn: "border-warn/40 bg-warn-soft text-warn-ink",
  success: "border-success/25 bg-success-soft text-success-ink",
  rail: "border-rail-line bg-rail-raised text-rail-ink",
};

type BadgeProps = HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone };

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em]",
        TONES[tone],
        className,
      )}
      {...props}
    />
  );
}
