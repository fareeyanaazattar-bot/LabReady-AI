import type { Metadata } from "next";
import { Info } from "lucide-react";

import { ExperimentBrowser } from "@/components/experiments/experiment-browser";
import { Badge } from "@/components/ui/badge";
import { EXPERIMENTS, EXPERIMENT_SUMMARIES } from "@/lib/experiments";

/**
 * The experiment catalogue.
 *
 * Statically prerendered: the catalogue is a module-level constant, so the
 * server sends the full list in the first response and the search runs on the
 * client without a round trip. Adding an experiment to `lib/experiments` adds a
 * card here automatically.
 */

export const metadata: Metadata = {
  title: "Experiment Guide — LabReady AI",
  description:
    "Laboratory experiments with objectives, apparatus, theory, procedure, formulas, observation tables and viva preparation.",
};

export default function ExperimentsPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-7">
        <header className="lr-page-header flex flex-col gap-3 rounded-2xl px-1 py-2 sm:px-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">Experiment guide</Badge>
            <Badge tone="neutral">{EXPERIMENTS.length} experiments · offline</Badge>
          </div>
          <h1 className="text-[1.9rem] font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
            Laboratory experiments
          </h1>
          <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
            Read the aim, check the apparatus, follow the procedure, work the formulas
            and fill in your own readings — then test yourself on the viva questions.
          </p>
          <p className="flex max-w-2xl items-start gap-2 text-xs leading-5 text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              These are curated teaching experiments, not a claim to match any particular
              college syllabus. Apparatus values are datasheet figures; confirm them against
              the parts issued to you.
            </span>
          </p>
        </header>

        <ExperimentBrowser experiments={EXPERIMENT_SUMMARIES} />
      </div>
    </div>
  );
}
