"use client";

import { useEffect, useRef, useState } from "react";
import { Check, History, Pencil, Plus, RotateCcw, Sparkles, Trash2, X } from "lucide-react";

import { Composer } from "@/components/assistant/composer";
import {
  AssistantMessageView,
  UserMessage,
} from "@/components/assistant/message-bubble";
import { SuggestedPrompts } from "@/components/assistant/suggested-prompts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  WELCOME,
  answerQuestion,
  resolveProvider,
  type AssistantMessage,
  type AssistantProvider,
} from "@/lib/assistant";
import {
  conversationPreview,
  createConversation,
  formatWhen,
  newConversationId,
  toTurns,
  type StoredConversation,
} from "@/lib/assistant/conversation";
import { useConversations } from "@/lib/assistant/conversation-store";
import {
  LIVE_PROVENANCE,
  LIVE_WELCOME_BODY,
  answerToText,
  askLiveAssistant,
  failedAnswer,
  liveAnswer,
  readAiStatus,
  type LiveStatus,
} from "@/lib/assistant/remote";
import { recordActivity } from "@/lib/activity/store";

/**
 * The conversation.
 *
 * Two answer sources, in a fixed order. The local engine goes first and answers
 * most questions: a calculation always comes from `lib/calc`, and a topic the
 * catalogues cover is answered from them. Only a question the knowledge base
 * has nothing defensible to say about reaches the configured model — so the
 * deterministic paths are never replaced by a guess, and a model is never asked
 * to do arithmetic this project can do exactly.
 *
 * Whether a provider is configured is asked of the server, not assumed. Until
 * that answer arrives — or if it never does — the module behaves exactly as it
 * did before the connection existed: local answers only.
 *
 * There is one loading state, and it is driven by a real request. No timer
 * produces it, so it cannot appear when nothing is running.
 */

export function AssistantChat({
  suggestions,
  provider = resolveProvider(),
}: {
  suggestions: readonly string[];
  /**
   * Resolved here rather than passed down from the page.
   *
   * A provider carries a function, and a function cannot cross the server →
   * client boundary — Next refuses to prerender the route when one is passed as
   * a prop. Defaulting inside the client module keeps that boundary clean, and
   * a test can still render the chat with a different provider.
   */
  provider?: AssistantProvider;
}) {
  const [messages, setMessages] = useState<readonly AssistantMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  /** `null` until the server has answered; `null` means "do not assume live". */
  const [liveStatus, setLiveStatus] = useState<LiveStatus | null>(null);
  /** True only while a real request to `/api/ai/chat` is in flight. */
  const [pending, setPending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const conversations = useConversations();
  const liveEnabled = liveStatus?.configured === true;

  useEffect(() => {
    let cancelled = false;

    void readAiStatus().then((status) => {
      if (!cancelled) setLiveStatus(status);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages.length]);

  /**
   * Store the conversation after each turn.
   *
   * This is the one thing the assistant previously said it could not do. It is
   * still not a model: what is saved is exactly what was shown, and a reopened
   * conversation reproduces it rather than re-running retrieval.
   */
  function persist(next: readonly AssistantMessage[], at: string) {
    const id = conversationId ?? newConversationId(at);
    if (!conversationId) setConversationId(id);

    const existing = conversations.get(id);
    const turns = toTurns(next, at);
    const conversation = createConversation(turns, { id, at, existing });

    void conversations.save(conversation);

    // Only the first turn starts a conversation; later turns are edits to it.
    if (!existing) {
      void recordActivity({
        type: "assistant-conversation",
        title: conversation.title,
        data: { turns: turns.length },
      });
    }
  }

  async function send(text: string) {
    if (pending) return;

    const at = new Date().toISOString();
    const previous = [...messages]
      .reverse()
      .find((message) => message.answer)?.answer;

    const local = answerQuestion(text, { previous });
    const base = messages.length;
    const question: AssistantMessage = { id: `u-${base}`, role: "user", text, at };

    // A grounded answer, or no provider to ask: nothing to wait for, so nothing
    // is shown as waiting.
    if (!liveEnabled || local.unresolved !== true) {
      const next: AssistantMessage[] = [
        ...messages,
        question,
        { id: `a-${base}`, role: "assistant", text: "", answer: local, at },
      ];

      setMessages(next);
      persist(next, at);
      return;
    }

    // The knowledge base has nothing defensible. Ask the model, and say so only
    // for as long as the request actually runs.
    const asked: AssistantMessage[] = [...messages, question];
    setMessages(asked);
    setPending(true);

    // Context is the visible transcript. `store: false` means the provider keeps
    // no thread, so `previous_response_id` is not available and would be wrong.
    const turns = asked
      .map((message) => ({
        role: message.role,
        content:
          message.role === "user"
            ? message.text
            : message.answer
              ? answerToText(message.answer)
              : "",
      }))
      .filter((turn) => turn.content.trim().length > 0);

    const result = await askLiveAssistant(turns);
    setPending(false);

    const answer = result.ok ? liveAnswer(result) : failedAnswer(result.message);
    const next: AssistantMessage[] = [
      ...asked,
      {
        id: `a-${base}`,
        role: "assistant",
        text: "",
        answer,
        at: new Date().toISOString(),
      },
    ];

    setMessages(next);
    persist(next, at);
  }

  function openSaved(conversation: StoredConversation) {
    setConversationId(conversation.id);
    setMessages(
      conversation.turns.map((turn) => ({
        id: turn.id,
        role: turn.role,
        text: turn.text,
        answer: turn.answer,
        at: turn.at,
      })),
    );
    setHistoryOpen(false);
  }

  /**
   * Start a fresh conversation.
   *
   * Nothing is lost by doing this: the transcript is saved after every turn, so
   * the conversation being left is already in the saved list.
   */
  function startNew() {
    setMessages([]);
    setConversationId(null);
    setRenaming(null);
    setRenameText("");
    setHistoryOpen(false);
  }

  function beginRename(conversation: StoredConversation) {
    setRenaming(conversation.id);
    setRenameText(conversation.title);
  }

  async function commitRename(id: string) {
    await conversations.rename(id, renameText);
    setRenaming(null);
    setRenameText("");
  }

  function clear() {
    setMessages([]);
    setConversationId(null);
  }

  const empty = messages.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Conversation"
        className="lr-premium-card overflow-hidden rounded-2xl border border-line bg-surface-2/40 shadow-card"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-1">
            <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">
              AI Lab Assistant
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={liveEnabled || provider.live ? "success" : "teal"}>
                {liveEnabled ? "Knowledge base + model" : provider.live ? "Live model" : "Knowledge base"}
              </Badge>
              <span className="text-[12px] leading-5 text-ink-muted">
                {liveEnabled ? LIVE_PROVENANCE : provider.provenance}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={startNew}
              aria-label="Start a new conversation"
            >
              <Plus aria-hidden="true" className="size-3.5" />
              New
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setHistoryOpen((open) => !open)}
              aria-expanded={historyOpen}
              aria-controls="saved-conversations"
            >
              <History aria-hidden="true" className="size-3.5" />
              Saved
              {conversations.conversations.length > 0 && (
                <span className="font-mono text-[10px] text-ink-muted">
                  {conversations.conversations.length}
                </span>
              )}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={clear}
              disabled={empty}
              aria-label="Clear conversation"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              Clear
            </Button>
          </div>
        </header>

        {historyOpen && (
          <div
            id="saved-conversations"
            className="border-b border-line bg-surface-2/60 px-4 py-3 sm:px-5"
          >
            {conversations.conversations.length === 0 ? (
              <p className="text-xs leading-5 text-ink-muted">
                No saved conversations yet. Each question you ask is stored in this browser as you
                go, so a reload does not lose it.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {conversations.conversations.map((conversation) => {
                  const preview = conversationPreview(conversation);

                  return (
                  <li
                    key={conversation.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2"
                  >
                    {renaming === conversation.id ? (
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                        <label htmlFor={`rename-${conversation.id}`} className="sr-only">
                          New title for this conversation
                        </label>
                        <input
                          id={`rename-${conversation.id}`}
                          value={renameText}
                          onChange={(event) => setRenameText(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              void commitRename(conversation.id);
                            }
                            if (event.key === "Escape") {
                              event.preventDefault();
                              setRenaming(null);
                            }
                          }}
                          maxLength={90}
                          autoFocus
                          className="min-w-0 flex-1 rounded-md border border-field-line bg-surface-2 px-2 py-1 text-[13px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/45"
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void commitRename(conversation.id)}
                          aria-label="Save the new title"
                        >
                          <Check aria-hidden="true" className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setRenaming(null)}
                          aria-label="Cancel renaming"
                        >
                          <X aria-hidden="true" className="size-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openSaved(conversation)}
                          className="min-w-0 flex-1 text-left text-[13px] leading-5 text-ink transition-colors hover:text-accent-strong"
                        >
                          <span className="line-clamp-1">{conversation.title}</span>
                          {preview.length > 0 && (
                            <span className="mt-0.5 line-clamp-1 block text-[11px] leading-4 text-ink-soft">
                              {preview}
                            </span>
                          )}
                          <span className="mt-0.5 block font-mono text-[10px] text-ink-muted">
                            {conversation.turns.length} turns ·{" "}
                            {formatWhen(conversation.updatedAt)}
                          </span>
                        </button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => beginRename(conversation)}
                          aria-label={`Rename conversation “${conversation.title}”`}
                        >
                          <Pencil aria-hidden="true" className="size-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void conversations.remove(conversation.id)}
                          aria-label={`Delete conversation “${conversation.title}”`}
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                        </Button>
                      </>
                    )}
                  </li>
                  );
                })}
              </ul>
            )}

            {conversations.error && (
              <p role="alert" className="mt-2 text-xs leading-5 text-warn-ink">
                {conversations.error}
              </p>
            )}
          </div>
        )}

        <div className="flex max-h-[min(64vh,40rem)] flex-col gap-5 overflow-y-auto px-4 py-5 sm:px-5">
          <div className="flex gap-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-line bg-panel font-mono text-[11px] font-semibold text-teal-strong"
            >
              LR
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium leading-6 text-ink">
                {WELCOME.headline}
              </p>
              <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-soft">
                {liveEnabled ? LIVE_WELCOME_BODY : WELCOME.body}
              </p>
            </div>
          </div>

          <div aria-live="polite" className="flex flex-col gap-5">
            {messages.map((message) =>
              message.role === "user" ? (
                <UserMessage key={message.id} text={message.text} />
              ) : (
                <AssistantMessageView
                  key={message.id}
                  message={message}
                  onFollowUp={(question) => void send(question)}
                />
              ),
            )}

            {pending ? (
              <div className="flex gap-2.5" data-role="pending">
                <span
                  aria-hidden="true"
                  className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-teal/25 bg-teal-soft text-teal-strong"
                >
                  <Sparkles className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-panel px-4 py-4 shadow-card sm:px-5">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
                    Asking the configured model
                  </p>
                  <p className="mt-2 text-[13px] leading-6 text-ink-soft">
                    Waiting for the provider to answer…
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          {empty ? (
            <SuggestedPrompts
              prompts={suggestions}
              onPick={(question) => void send(question)}
            />
          ) : null}

          <div ref={endRef} />
        </div>
      </section>

      {/* Sticky so the box stays reachable while a long answer scrolls, instead
          of sitting below the fold where it has to be hunted for. */}
      <div className="sticky bottom-0 z-10 mt-1 flex flex-col gap-2 bg-app/95 pb-2 pt-3 backdrop-blur-sm">
        <Composer onSend={(question) => void send(question)} busy={pending} />

        <p className="px-1 text-[11px] leading-5 text-ink-muted">
          LabReady AI is a study companion, not a substitute for laboratory supervision. Nothing
          here is a live measurement, and a circuit cannot be judged safe from a description —
          switch off and isolate before changing any connection.
        </p>
      </div>

    </div>
  );
}
