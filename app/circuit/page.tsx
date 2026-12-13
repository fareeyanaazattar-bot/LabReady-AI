import type { Metadata } from "next";
import { Info } from "lucide-react";

import { CircuitLibrary } from "@/components/circuits/circuit-library";
import { ExperimentCircuitSearch } from "@/components/circuits/experiment-circuit-search";
import { Badge } from "@/components/ui/badge";
import { CIRCUITS, CIRCUIT_SUMMARIES } from "@/lib/circuits";
import { EXPERIMENT_SUMMARIES } from "@/lib/experiments";

/**
 * The circuit library.
 *
 * Statically prerendered: the catalogue is a module-level constant, so the full
 * list ships in the first response and the search runs on the client without a
 * round trip. Adding a circuit to `lib/circuits` adds a card here automatically.
 */

export const metadata: Metadata = {
  title: "Circuit Explainer — LabReady AI",
  description:
    "Find an experiment's verified circuit, inspect labeled schematics, explore circuit parameters, and review equations and working principles.",
};

export default function CircuitsPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-7">
        <header className="lr-page-header flex flex-col gap-3 rounded-2xl px-1 py-2 sm:px-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">Circuit explainer</Badge>
            <Badge tone="neutral">{CIRCUITS.length} circuits · offline</Badge>
          </div>
          <h1 className="text-[1.9rem] font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
            Circuits, explained
          </h1>
          <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
            Find a circuit by experiment, inspect the verified schematic, switch between
            current, voltage, resistance, waveform, theorem and input/output views, then
            explore how the circuit responds to parameter changes.
          </p>
          <p className="flex max-w-2xl items-start gap-2 text-xs leading-5 text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Every circuit is analysed with the ideal model named on its page. These are
              textbook models, not a circuit simulator: no SPICE, no transient solver.
            </span>
          </p>
        </header>

        <ExperimentCircuitSearch experiments={EXPERIMENT_SUMMARIES} />
        <CircuitLibrary circuits={CIRCUIT_SUMMARIES} />
      </div>
    </div>
  );
}
