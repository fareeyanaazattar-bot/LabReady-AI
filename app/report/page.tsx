import type { Metadata } from "next";
import { Info } from "lucide-react";

import { ReportWorkspace } from "@/components/report/report-workspace";
import { Badge } from "@/components/ui/badge";
import { EXPERIMENTS } from "@/lib/experiments";

/**
 * The lab report generator.
 *
 * A server-rendered shell around a client workspace. The shell is static; the
 * draft, the editor and the preview live in the browser, and nothing here talks
 * to a server — the page is prerendered with the experiment catalogue baked in.
 */

export const metadata: Metadata = {
  title: "Lab Report Generator — LabReady AI",
  description:
    "Build a laboratory report from an experiment in the guide, enter your own readings and calculations, preview it and print or save it as a PDF.",
};

export default function ReportPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-7">
        <header data-print="hide" className="lr-page-header flex flex-col gap-3 rounded-2xl px-1 py-2 sm:px-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">Lab report</Badge>
            <Badge tone="neutral">{EXPERIMENTS.length} experiments · offline</Badge>
          </div>
          <h1 className="text-[1.9rem] font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
            Lab report generator
          </h1>
          <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
            Choose an experiment, fill in the sections, type your own readings and
            calculations, then print it or save it as a PDF.
          </p>
          <p className="flex max-w-2xl items-start gap-2 text-xs leading-5 text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              The report is assembled from the Experiment Guide plus what you type. No text
              is generated for you, no reading is filled in, and your draft stays in this
              browser.
            </span>
          </p>
        </header>

        <ReportWorkspace />
      </div>
    </div>
  );
}
