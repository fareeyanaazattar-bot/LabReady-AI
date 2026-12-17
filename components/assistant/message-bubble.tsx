import Link from "next/link";
import { ArrowUpRight, Check, Copy, RotateCcw, Sparkles, User } from "lucide-react";
import { useState } from "react";

import { AnswerBlocks } from "@/components/assistant/answer-blocks";
import type { AssistantMessage } from "@/lib/assistant";
import { answerToText } from "@/lib/assistant/remote";
import { cn } from "@/lib/utils";

/**
 * One turn in the conversation.
 *
 * The two roles are deliberately not mirror images: a question is a compact
 * bubble the student wrote, and an answer is a full-width panel because it
 * carries formulas, working and links. Dressing an answer as a chat bubble
 * would make a calculation harder to read for no gain.
 */

export function UserMessage({ text }: { text: string }) {
  return (
    <div className="flex justify-end gap-2.5" data-role="user">
      <div className="max-w-[min(38rem,88%)] rounded-2xl rounded-tr-md border border-accent/20 bg-accent-soft px-4 py-2.5">
        <p className="whitespace-pre-wrap text-[14px] leading-6 text-ink">{text}</p>
      </div>
      <span
        aria-hidden="true"
        className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-line bg-panel text-ink-muted"
      >
        <User className="size-3.5" />
      </span>
    </div>
  );
}

export function AssistantMessageView({
  message,
  onFollowUp,
  onRetry,
}: {
  message: AssistantMessage;
  onFollowUp?: (question: string) => void;
  onRetry?: () => void;
}) {
  const answer = message.answer;
  const [copied, setCopied] = useState(false);
  if (!answer) return null;
  const resolvedAnswer = answer;

  async function copyAnswer() {
    if (!navigator.clipboard) return;
    await navigator.clipboard.writeText(answerToText(resolvedAnswer));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <article
      data-role="assistant"
      data-intent={answer.intent}
      data-unresolved={answer.unresolved ? "true" : "false"}
      className={cn(
        "flex gap-2.5",
        answer.unresolved && "opacity-95",
      )}
    >
      <span
        aria-hidden="true"
        className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-teal/25 bg-teal-soft text-teal-strong"
      >
        <Sparkles className="size-3.5" />
      </span>

      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-panel px-4 py-4 shadow-card sm:px-5">
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
          {answer.headline}
        </p>

        <div className="mt-3">
          <AnswerBlocks blocks={answer.blocks} />
        </div>

        {answer.sources.length > 0 ? (
          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-3.5">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
              Go deeper
            </p>
            <ul className="flex flex-col gap-1.5">
              {answer.sources.map((source) => (
                <li key={`${source.module}-${source.href}`}>
                  <Link
                    href={source.href}
                    className="group flex items-start gap-2 rounded-lg px-1 py-0.5 text-[13px] leading-6 text-ink-soft transition-colors duration-150 hover:text-accent-strong"
                  >
                    <ArrowUpRight
                      aria-hidden="true"
                      className="mt-1 size-3.5 shrink-0 text-ink-muted transition-colors group-hover:text-accent-strong"
                    />
                    <span>
                      <span className="font-medium text-ink group-hover:text-accent-strong">
                        {source.label}
                      </span>
                      <span className="text-ink-muted"> — {source.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {answer.followUps.length > 0 && onFollowUp ? (
          <div className="mt-3.5 flex flex-col gap-2">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
              Ask next
            </p>
            <div className="flex flex-wrap gap-1.5">
              {answer.followUps.map((followUp) => (
                <button
                  key={followUp}
                  type="button"
                  onClick={() => onFollowUp(followUp)}
                  className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-left text-[12px] leading-5 text-ink-soft transition-[background-color,border-color,color] duration-150 hover:border-accent/40 hover:bg-panel hover:text-accent-strong"
                >
                  {followUp}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => void copyAnswer()}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[12px] text-ink-soft transition-colors hover:border-accent/40 hover:text-accent-strong"
          >
            {copied ? <Check aria-hidden="true" className="size-3.5" /> : <Copy aria-hidden="true" className="size-3.5" />}
            {copied ? "Copied" : "Copy answer"}
          </button>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[12px] text-ink-soft transition-colors hover:border-accent/40 hover:text-accent-strong"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Retry response
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
