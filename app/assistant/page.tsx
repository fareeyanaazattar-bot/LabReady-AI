import type { Metadata } from "next";

import { AssistantChat } from "@/components/assistant/assistant-chat";
import { SUGGESTIONS } from "@/lib/assistant";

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
    <div className="h-[calc(100dvh-5rem)] min-h-0 max-h-[calc(100dvh-5rem)] flex-1 overflow-hidden">
        <AssistantChat suggestions={SUGGESTIONS} />
    </div>
  );
}
