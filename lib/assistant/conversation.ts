import type { AssistantAnswer, AssistantMessage } from "./types";

/**
 * Saved conversations for the Lab Assistant.
 *
 * The assistant has always been able to answer; it could not remember. This is
 * the storage model for remembering — a conversation is a titled list of turns
 * with timestamps, stored in this browser's IndexedDB.
 *
 * What is stored is exactly what was shown: the student's text, and the
 * composed answer object, so reopening a conversation reproduces it rather than
 * re-running retrieval against a catalogue that may since have changed.
 *
 * Nothing here calls a model. When a live provider is connected in Phase 4B the
 * only change is what fills `answer` — the storage shape already carries it.
 */

export type StoredTurn = {
  id: string;
  role: "user" | "assistant";
  /** What the student typed. Empty for an assistant turn. */
  text: string;
  /** The answer that was displayed, kept verbatim. */
  answer?: AssistantAnswer;
  /** ISO 8601. */
  at: string;
};

export type StoredConversation = {
  id: string;
  title: string;
  /** ISO 8601. */
  createdAt: string;
  /** ISO 8601. */
  updatedAt: string;
  turns: readonly StoredTurn[];
};

/** How many conversations are kept before the oldest fall away. */
export const CONVERSATION_LIMIT = 40;

/** The longest title taken from the first question. */
export const TITLE_LENGTH = 64;

export function newConversationId(at: string, sequence = 0): string {
  const stamp = at.replace(/[^0-9]/g, "").slice(0, 14);
  return `conv-${stamp}-${sequence.toString(36)}`;
}

/** The visible turns as stored turns, keeping the answer objects intact. */
export function toTurns(
  messages: readonly AssistantMessage[],
  fallbackAt: string,
): StoredTurn[] {
  return messages.map((message) => {
    const turn: StoredTurn = {
      id: message.id,
      role: message.role,
      text: message.text,
      at: message.at ?? fallbackAt,
    };

    if (message.answer) turn.answer = message.answer;

    return turn;
  });
}

/**
 * A conversation's title: the student's first question, trimmed.
 *
 * Taking the first question rather than summarising it is the honest option —
 * there is no model to summarise with, and a title made of the words the
 * student actually used is more recognisable anyway.
 */
export function conversationTitle(turns: readonly StoredTurn[]): string {
  const first = turns.find((turn) => turn.role === "user" && turn.text.trim().length > 0);
  if (!first) return "Untitled conversation";

  const text = first.text.trim().replace(/\s+/g, " ");
  if (text.length <= TITLE_LENGTH) return text;

  const cut = text.slice(0, TITLE_LENGTH);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export type ConversationInit = {
  id?: string;
  /** ISO 8601. Injected so the function is pure. */
  at: string;
  /** Keeps `createdAt` when a conversation is re-saved. */
  existing?: StoredConversation;
};

export function createConversation(
  turns: readonly StoredTurn[],
  init: ConversationInit,
): StoredConversation {
  return {
    id: init.id ?? init.existing?.id ?? newConversationId(init.at),
    title: conversationTitle(turns),
    createdAt: init.existing?.createdAt ?? init.at,
    updatedAt: init.at,
    turns,
  };
}

/** Newest activity first. */
export function sortConversations(
  conversations: readonly StoredConversation[],
): readonly StoredConversation[] {
  return [...conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function pruneConversations(
  conversations: readonly StoredConversation[],
  limit: number = CONVERSATION_LIMIT,
): readonly StoredConversation[] {
  return conversations.length <= limit ? conversations : conversations.slice(0, limit);
}

export type ConversationSummary = {
  id: string;
  title: string;
  updatedAt: string;
  turns: number;
};

export function summariseConversation(conversation: StoredConversation): ConversationSummary {
  return {
    id: conversation.id,
    title: conversation.title,
    updatedAt: conversation.updatedAt,
    turns: conversation.turns.length,
  };
}

/** The longest preview line kept for the saved list. */
export const PREVIEW_LENGTH = 90;

/**
 * A one-line preview of where a conversation got to.
 *
 * The most recent question is more useful than the first: the list already shows
 * the first as the title, so repeating it would waste the line. Falls back to the
 * last thing the assistant said when the student has not asked anything since.
 */
export function conversationPreview(conversation: StoredConversation): string {
  const lastStudent = [...conversation.turns]
    .reverse()
    .find((turn) => turn.role === "user" && turn.text.trim().length > 0);

  const text = lastStudent?.text ?? conversation.turns[conversation.turns.length - 1]?.text ?? "";
  const flat = text.trim().replace(/\s+/g, " ");
  if (flat.length === 0) return "";

  return flat.length <= PREVIEW_LENGTH ? flat : `${flat.slice(0, PREVIEW_LENGTH).trimEnd()}…`;
}

/**
 * When a conversation was last touched, in a fixed format.
 *
 * `en-GB` and UTC are pinned rather than taken from the host: the tests compare
 * these strings, and a formatter that follows the machine's locale would make
 * the same stored conversation render differently on two laptops.
 */
export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown date";

  const formatter = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    hour12: false,
  });

  return formatter.format(date);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

/**
 * Read a stored conversation back.
 *
 * A conversation with no turns is dropped: it would render as an empty row with
 * nothing to reopen.
 */
export function parseConversation(raw: unknown): StoredConversation | null {
  if (!isObject(raw)) return null;

  const id = text(raw.id);
  const createdAt = text(raw.createdAt);
  if (id.length === 0 || createdAt.length === 0) return null;

  const turns: StoredTurn[] = Array.isArray(raw.turns)
    ? raw.turns.filter(isObject).map((turn, index) => {
        const role = turn.role === "assistant" ? "assistant" : "user";
        const entry: StoredTurn = {
          id: text(turn.id) || `t-${index + 1}`,
          role,
          text: text(turn.text),
          at: text(turn.at, createdAt),
        };

        if (isObject(turn.answer)) {
          entry.answer = turn.answer as unknown as AssistantAnswer;
        }

        return entry;
      })
    : [];

  if (turns.length === 0) return null;

  return {
    id,
    title: text(raw.title) || conversationTitle(turns),
    createdAt,
    updatedAt: text(raw.updatedAt, createdAt),
    turns,
  };
}
