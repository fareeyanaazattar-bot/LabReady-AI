import type { Metadata } from "next";
import { Info } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { VivaWorkspace } from "@/components/viva/viva-workspace";
import { QUESTIONS, SUBJECTS } from "@/lib/viva";

/**
 * Viva preparation.
 *
 * Statically prerendered: the bank is a module-level constant, so the server
 * sends every question in the first response and search, filtering and the
 * practice session all run on the client with no round trip.
 */

export const metadata: Metadata = {
  title: "Viva Questions — LabReady AI",
  description:
    "Laboratory viva questions with answers, formulas and examples across electrical engineering, electronic devices, digital electronics and measurements.",
};

export default function VivaPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-7">
        <header className="lr-page-header flex flex-col gap-3 rounded-2xl px-1 py-2 sm:px-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">Viva preparation</Badge>
            <Badge tone="neutral">{QUESTIONS.length} questions · offline</Badge>
          </div>
          <h1 className="text-[1.9rem] font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
            Viva questions
          </h1>
          <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
            Search {QUESTIONS.length} questions across {SUBJECTS.length} subjects, read the
            answer with its formula and example, or run a self-marked practice session before
            your lab examination.
          </p>
          <p className="flex max-w-2xl items-start gap-2 text-xs leading-5 text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              These are written and reviewed teaching questions, not a university question
              bank. Answers are not generated at runtime: no model is called and no key is
              needed, so the module works entirely offline.
            </span>
          </p>
        </header>

        <VivaWorkspace questions={QUESTIONS} />
      </div>
    </div>
  );
}
