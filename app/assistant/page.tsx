import type { Metadata } from "next";

import { AssistantChat } from "@/components/assistant/assistant-chat";
import { Badge } from "@/components/ui/badge";
import { ACTIVE_PROVIDER, SUGGESTIONS } from "@/lib/assistant";
import { CALCULATORS } from "@/lib/calc/registry";
import { CIRCUITS } from "@/lib/circuits";
import { EXPERIMENTS } from "@/lib/experiments";
import { PROBLEMS } from "@/lib/troubleshoot";
import { QUESTIONS } from "@/lib/viva";

/**
 * The AI Lab Assistant.
 *
 * Statically prerendered and entirely offline: the catalogues are module-level
 * constants, so the answer engine ships with the page and a question is
 * answered on the client with no request at all. That is the honest shape of
 * this module today — retrieval and arithmetic, not generation.
 */

export const metadata: Metadata = {
  title: "AI Lab Assistant — LabReady AI",
  description:
    "Ask about an engineering concept, an experiment, a circuit, a lab fault or a calculation. Answers come from LabReady AI's own knowledge base and its tested calculator engine.",
};

export default function AssistantPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-7">
        <header className="lr-page-header flex flex-col gap-3 rounded-2xl px-1 py-2 sm:px-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">Lab assistant</Badge>
            <Badge tone="neutral">
              {CALCULATORS.length} calculators · {EXPERIMENTS.length} experiments ·{" "}
              {CIRCUITS.length} circuits
            </Badge>
            <Badge tone="neutral">
              {QUESTIONS.length} viva · {PROBLEMS.length} faults
            </Badge>
          </div>

          <h1 className="text-[1.9rem] font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
            AI Lab Assistant
          </h1>

          <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
            Ask a question in your own words. The assistant works out what you are asking for,
            finds it in this project&apos;s own content, and shows you where it came from —
            including the working when the answer is a calculation.
          </p>

          <p className="max-w-2xl text-[13px] leading-6 text-ink-muted">
            {ACTIVE_PROVIDER.provenance}
          </p>
        </header>

        <AssistantChat suggestions={SUGGESTIONS} />
      </div>
    </div>
  );
}
