import type { Metadata } from "next";
import { Info } from "lucide-react";

import { TroubleshootWorkspace } from "@/components/troubleshoot/troubleshoot-workspace";
import { Badge } from "@/components/ui/badge";
import { CATEGORIES, PROBLEMS, PROBLEM_SUMMARIES } from "@/lib/troubleshoot";

/**
 * The troubleshooting workspace.
 *
 * Statically prerendered: the knowledge base is a module-level constant, so the
 * whole rule set ships in the first response and search, matching and the
 * guided flow all run on the client with no round trip and no model call.
 */

export const metadata: Metadata = {
  title: "Troubleshooting Assistant — LabReady AI",
  description:
    "Diagnose common laboratory faults in electrical circuits, electronic devices, op-amps, transients and instruments with a guided, rule-based checklist.",
};

export default function TroubleshootPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-7">
        <header className="lr-page-header flex flex-col gap-3 rounded-2xl px-1 py-2 sm:px-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">Troubleshooting</Badge>
            <Badge tone="neutral">
              {PROBLEMS.length} faults · {CATEGORIES.length} categories · offline
            </Badge>
          </div>
          <h1 className="text-[1.9rem] font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
            Why is it not working?
          </h1>
          <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
            Pick the fault you can see, or describe it in your own words. The assistant ranks
            the causes, asks one question at a time, and only calls a cause confirmed when your
            own observations establish it.
          </p>
          <p className="flex max-w-2xl items-start gap-2 text-xs leading-5 text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              These are written diagnostic rules, not an AI model: no answer is generated at
              runtime, no key is needed and nothing you type leaves this page. The checks assume
              a low-voltage student bench — anything at mains potential is the
              instructor&apos;s call.
            </span>
          </p>
        </header>

        <TroubleshootWorkspace problems={PROBLEM_SUMMARIES} />
      </div>
    </div>
  );
}
