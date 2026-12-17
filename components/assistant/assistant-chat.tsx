"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import { Composer } from "@/components/assistant/composer";
import {
  AssistantMessageView,
  UserMessage,
} from "@/components/assistant/message-bubble";
import { SuggestedPrompts } from "@/components/assistant/suggested-prompts";
import { BrandMark } from "@/components/layout/brand-mark";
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
import { cn } from "@/lib/utils";

type HistoryGroup = "Today" | "Yesterday" | "Previous 7 days" | "Older";

export function conversationHistoryGroup(iso: string, now = new Date()): HistoryGroup {
  const date = new Date(iso);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.floor((start - day) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days <= 7) return "Previous 7 days";
  return "Older";
}

const HISTORY_GROUPS: readonly HistoryGroup[] = ["Today", "Yesterday", "Previous 7 days", "Older"];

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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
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
  async function persist(next: readonly AssistantMessage[], at: string) {
    const id = conversationId ?? newConversationId(at);
    if (!conversationId) setConversationId(id);

    const existing = conversations.get(id);
    const turns = toTurns(next, at);
    const conversation = createConversation(turns, { id, at, existing });

    const stored = await conversations.save(conversation);
    setStorageNotice(
      stored
        ? null
        : "This conversation is available for this visit, but the browser refused to save it.",
    );

    // Only the first turn starts a conversation; later turns are edits to it.
    if (!existing) {
      void recordActivity({
        type: "assistant-conversation",
        title: conversation.title,
        data: { turns: turns.length },
      });
    }
  }

  function retryMessage(messageId: string) {
    if (pending) return;
    const index = messages.findIndex((message) => message.id === messageId);
    const question = index < 0
      ? undefined
      : [...messages.slice(0, index)].reverse().find((message) => message.role === "user")?.text;
    if (question) void send(question);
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
      await persist(next, at);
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
    await persist(next, at);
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

  const empty = messages.length === 0;
  const filteredConversations = conversations.conversations.filter((conversation) => {
    const query = historyQuery.trim().toLowerCase();
    if (!query) return true;
    return `${conversation.title} ${conversationPreview(conversation)}`.toLowerCase().includes(query);
  });

  return (
    <div className="relative flex min-h-0 h-full flex-1 overflow-hidden bg-app">
      {historyOpen && (
        <button
          type="button"
          aria-label="Close conversation history"
          className="absolute inset-0 z-30 bg-black/25 md:hidden"
          onClick={() => setHistoryOpen(false)}
        />
      )}

      <aside
        aria-label="Conversation history"
        className={cn(
          "absolute inset-y-0 left-0 z-40 flex w-[280px] -translate-x-full flex-col border-r border-line bg-panel transition-transform duration-200 md:relative md:z-0 md:translate-x-0",
          sidebarCollapsed ? "md:w-16" : "md:w-[280px]",
          historyOpen && "translate-x-0",
        )}
      >
        <div className={cn("flex h-16 shrink-0 items-center gap-3 border-b border-line px-3", sidebarCollapsed && "md:justify-center md:px-2")}>
          <BrandMark className="size-9" />
          <div className={cn("min-w-0", sidebarCollapsed && "md:hidden")}>
            <p className="truncate text-sm font-semibold text-ink">LabReady AI</p>
            <p className="truncate text-[11px] text-ink-muted">AI Lab Assistant</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto px-2 md:hidden"
            onClick={() => setHistoryOpen(false)}
            aria-label="Close conversation history"
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>

        <div className={cn("shrink-0 p-3", sidebarCollapsed && "md:p-2")}>
          <Button
            onClick={startNew}
            className={cn("w-full justify-start", sidebarCollapsed && "md:justify-center md:px-0")}
            aria-label="Start a new conversation"
          >
            <Plus aria-hidden="true" className="size-4" />
            <span className={cn(sidebarCollapsed && "md:hidden")}>New Chat</span>
          </Button>
        </div>

        <div className={cn("shrink-0 px-3 pb-3", sidebarCollapsed && "md:hidden")}>
          <label className="relative block">
            <span className="sr-only">Search Conversations</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
            <input
              value={historyQuery}
              onChange={(event) => setHistoryQuery(event.target.value)}
              placeholder="Search Conversations"
              aria-label="Search Conversations"
              className="h-9 w-full rounded-lg border border-field-line bg-surface-2 pl-9 pr-3 text-xs text-ink outline-none placeholder:text-ink-muted focus:border-accent/50 focus:ring-2 focus:ring-accent/15"
            />
          </label>
        </div>

        <div id="saved-conversations" className={cn("min-h-0 flex-1 overflow-y-auto px-2 pb-3", sidebarCollapsed && "md:hidden")}>
          {filteredConversations.length === 0 ? (
            <p className="px-3 py-5 text-xs leading-5 text-ink-muted">
              {historyQuery ? "No conversations match this search." : "No saved conversations yet. Your questions will appear here."}
            </p>
          ) : (
            HISTORY_GROUPS.map((group) => {
              const grouped = filteredConversations.filter((conversation) => conversationHistoryGroup(conversation.updatedAt) === group);
              if (grouped.length === 0) return null;
              return (
                <div key={group} className="mb-4">
                  <p className="px-3 pb-1.5 pt-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">{group}</p>
                  <ul className="flex flex-col gap-0.5">
                    {grouped.map((conversation) => {
                      const preview = conversationPreview(conversation);
                      return (
                        <li key={conversation.id} className={cn("group rounded-lg", conversation.id === conversationId && "bg-surface-2")}>
                          {renaming === conversation.id ? (
                            <div className="flex items-center gap-1 px-2 py-1.5">
                              <label htmlFor={`rename-${conversation.id}`} className="sr-only">New title for this conversation</label>
                              <input
                                id={`rename-${conversation.id}`}
                                value={renameText}
                                onChange={(event) => setRenameText(event.target.value)}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter") { event.preventDefault(); void commitRename(conversation.id); }
                                  if (event.key === "Escape") { event.preventDefault(); setRenaming(null); }
                                }}
                                maxLength={90}
                                autoFocus
                                className="min-w-0 flex-1 rounded-md border border-field-line bg-surface-2 px-2 py-1 text-xs text-ink outline-none"
                              />
                              <Button variant="ghost" size="sm" className="px-2" onClick={() => void commitRename(conversation.id)} aria-label="Save the new title"><Check aria-hidden="true" className="size-3.5" /></Button>
                              <Button variant="ghost" size="sm" className="px-2" onClick={() => setRenaming(null)} aria-label="Cancel renaming"><X aria-hidden="true" className="size-3.5" /></Button>
                            </div>
                          ) : deleting === conversation.id ? (
                            <div className="flex items-center justify-between gap-2 px-3 py-2"><span className="text-xs text-warn-ink">Delete this conversation?</span><span className="flex gap-1"><Button variant="secondary" size="sm" onClick={() => setDeleting(null)}>Keep</Button><Button size="sm" onClick={() => { void conversations.remove(conversation.id); setDeleting(null); }}>Delete</Button></span></div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button type="button" onClick={() => openSaved(conversation)} className="min-w-0 flex-1 px-3 py-2 text-left text-xs leading-5 text-ink hover:text-accent-strong">
                                <span className="block truncate">{conversation.title}</span>
                                {preview && <span className="block truncate text-[11px] text-ink-soft">{preview}</span>}
                              </button>
                              <div className="hidden shrink-0 items-center gap-0.5 pr-1 group-hover:flex group-focus-within:flex">
                                <Button variant="ghost" size="sm" className="px-2" onClick={() => beginRename(conversation)} aria-label={`Rename conversation “${conversation.title}”`}><Pencil aria-hidden="true" className="size-3.5" /></Button>
                                <Button variant="ghost" size="sm" className="px-2" onClick={() => setDeleting(conversation.id)} aria-label={`Delete conversation “${conversation.title}”`}><Trash2 aria-hidden="true" className="size-3.5" /></Button>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })
          )}
        </div>

        {(conversations.error || storageNotice) && !sidebarCollapsed && <p role="alert" className="shrink-0 px-3 pb-2 text-xs leading-5 text-warn-ink">{conversations.error || storageNotice}</p>}
        <div className="hidden shrink-0 border-t border-line p-2 md:block">
          <Button variant="ghost" size="sm" className="w-full justify-center px-2" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {sidebarCollapsed ? <PanelLeftOpen aria-hidden="true" className="size-4" /> : <PanelLeftClose aria-hidden="true" className="size-4" />}
          </Button>
        </div>
      </aside>

      <section aria-label="Conversation" className="flex min-w-0 min-h-0 h-full flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-app/95 px-3 backdrop-blur-sm sm:px-5">
          <Button variant="ghost" size="sm" className="px-2 md:hidden" onClick={() => setHistoryOpen(true)} aria-label="Open conversation history"><Menu aria-hidden="true" className="size-5" /></Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-semibold text-ink">AI Lab Assistant</h1>
            <p className="truncate text-[11px] text-ink-muted">
              {liveEnabled ? "Knowledge base + model" : provider.live ? "Live model" : "Knowledge base"} · {liveEnabled ? LIVE_PROVENANCE : provider.provenance}
            </p>
          </div>
          {storageNotice && <span role="status" className="hidden text-xs text-warn-ink sm:block">{storageNotice}</span>}
          <Button variant="ghost" size="sm" className="hidden px-2 md:inline-flex" onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {sidebarCollapsed ? <PanelLeftOpen aria-hidden="true" className="size-4" /> : <PanelLeftClose aria-hidden="true" className="size-4" />}
          </Button>
        </header>

        <div aria-live="polite" className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-8 pb-12 sm:px-6 sm:py-10 sm:pb-14">
            {empty ? (
              <div className="flex flex-1 flex-col items-center justify-center pb-10 text-center">
                <BrandMark className="mb-5 size-12" />
                <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl">What would you like to learn today?</h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-ink-soft">{liveEnabled ? LIVE_WELCOME_BODY : WELCOME.body}</p>
                <SuggestedPrompts prompts={suggestions} onPick={(question) => void send(question)} />
              </div>
            ) : (
              <div aria-live="polite" className="flex flex-col gap-5">
                {messages.map((message) => message.role === "user" ? <UserMessage key={message.id} text={message.text} /> : <AssistantMessageView key={message.id} message={message} onFollowUp={(question) => void send(question)} onRetry={() => retryMessage(message.id)} />)}
                {pending ? <div className="flex gap-2.5" data-role="pending"><span aria-hidden="true" className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-teal/25 bg-teal-soft text-teal-strong"><Sparkles className="size-3.5" /></span><div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-panel px-4 py-4 shadow-card sm:px-5"><p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">Asking the configured model</p><p className="mt-2 text-[13px] leading-6 text-ink-soft">Waiting for the provider to answer…</p></div></div> : null}
                <div ref={endRef} />
              </div>
            )}
          </div>
        </div>

        <footer className="shrink-0 border-t border-line bg-app/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-sm sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Composer onSend={(question) => void send(question)} busy={pending} />
            <p className="mt-2 px-1 text-[11px] leading-5 text-ink-muted">LabReady AI is a study companion, not a substitute for laboratory supervision. Nothing here is a live measurement, and a circuit cannot be judged safe from a description.</p>
          </div>
        </footer>
      </section>
    </div>
  );
}
