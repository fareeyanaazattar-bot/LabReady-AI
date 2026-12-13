"use client";

import { useSyncExternalStore } from "react";

import {
  LABREADY_DB,
  idbCollection,
  indexedDbAvailable,
  memoryCollection,
  type Collection,
} from "@/lib/storage/idb";

import {
  CONVERSATION_LIMIT,
  conversationTitle,
  parseConversation,
  pruneConversations,
  sortConversations,
  type StoredConversation,
} from "./conversation";

/** The longest title a student can type when renaming. */
const RENAME_LIMIT = 90;

/**
 * Saved Lab Assistant conversations, kept in IndexedDB on this device.
 *
 * Same store contract as the experiment and activity logs. The conversation is
 * saved when a turn is added, so a reload does not lose the session — the thing
 * the assistant previously said it could not do.
 *
 * The limits are the browser's: this device, this browser, deleted when site
 * data is cleared. No account, no sync, no server.
 */

export type ConversationSnapshot = {
  conversations: readonly StoredConversation[];
  ready: boolean;
  error: string | null;
};

const EMPTY_SNAPSHOT: ConversationSnapshot = { conversations: [], ready: false, error: null };

let snapshot: ConversationSnapshot = EMPTY_SNAPSHOT;
let collection: Collection<StoredConversation> | null = null;
let loadPromise: Promise<void> | null = null;

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function setSnapshot(next: ConversationSnapshot) {
  snapshot = next;
  notify();
}

function getCollection(): Collection<StoredConversation> {
  if (collection) return collection;

  collection = indexedDbAvailable()
    ? idbCollection<StoredConversation>(LABREADY_DB, "conversations")
    : memoryCollection<StoredConversation>();

  return collection;
}

function ensureLoaded(): Promise<void> {
  if (snapshot.ready) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = getCollection()
    .all()
    .then((rows) => {
      const conversations = rows
        .map((row) => parseConversation(row))
        .filter((row): row is StoredConversation => row !== null);

      setSnapshot({ conversations: sortConversations(conversations), ready: true, error: null });
    })
    .catch(() => {
      setSnapshot({
        conversations: [],
        ready: true,
        error: "This browser refused access to its own storage, so saved conversations are unavailable.",
      });
    })
    .finally(() => {
      loadPromise = null;
    });

  return loadPromise;
}

function read(): ConversationSnapshot {
  return snapshot;
}

function getServerSnapshot(): ConversationSnapshot {
  return EMPTY_SNAPSHOT;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void ensureLoaded();

  return () => {
    listeners.delete(listener);
  };
}

/** Save or update a conversation. Resolves false when storage refused. */
export async function saveConversation(conversation: StoredConversation): Promise<boolean> {
  await ensureLoaded();

  const combined = sortConversations(
    snapshot.conversations.some((entry) => entry.id === conversation.id)
      ? snapshot.conversations.map((entry) =>
          entry.id === conversation.id ? conversation : entry,
        )
      : [conversation, ...snapshot.conversations],
  );

  const next = pruneConversations(combined);

  setSnapshot({ conversations: next, ready: true, error: null });

  try {
    await getCollection().put(conversation);

    // Enforce the cap in storage as well, so old conversations cannot grow
    // without bound.
    if (combined.length > CONVERSATION_LIMIT) {
      const kept = new Set(next.map((entry) => entry.id));
      const stale = (await getCollection().all())
        .map((row) => parseConversation(row))
        .filter((row): row is StoredConversation => row !== null && !kept.has(row.id));

      for (const row of stale) await getCollection().remove(row.id);
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Rename a conversation.
 *
 * `updatedAt` is deliberately **not** touched: renaming is a label change, not
 * new activity, and bumping it would silently reorder the saved list under the
 * student's cursor. An empty title falls back to the derived one rather than
 * leaving a nameless row.
 *
 * Resolves false when the conversation is gone or storage refused.
 */
export async function renameConversation(id: string, title: string): Promise<boolean> {
  await ensureLoaded();

  const existing = snapshot.conversations.find((conversation) => conversation.id === id);
  if (!existing) return false;

  const cleaned = title.replace(/\s+/g, " ").trim().slice(0, RENAME_LIMIT);
  const next: StoredConversation = {
    ...existing,
    title: cleaned.length > 0 ? cleaned : conversationTitle(existing.turns),
  };

  setSnapshot({
    conversations: sortConversations(
      snapshot.conversations.map((conversation) => (conversation.id === id ? next : conversation)),
    ),
    ready: true,
    error: null,
  });

  try {
    await getCollection().put(next);
    return true;
  } catch {
    return false;
  }
}

export async function removeConversation(id: string): Promise<void> {
  setSnapshot({
    conversations: snapshot.conversations.filter((entry) => entry.id !== id),
    ready: true,
    error: null,
  });

  try {
    await getCollection().remove(id);
  } catch {
    // The in-memory removal stands for this visit.
  }
}

export async function clearConversations(): Promise<void> {
  setSnapshot({ conversations: [], ready: true, error: null });

  try {
    await getCollection().clear();
  } catch {
    // Nothing more to do.
  }
}

export type ConversationApi = ConversationSnapshot & {
  save: (conversation: StoredConversation) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
  rename: (id: string, title: string) => Promise<boolean>;
  clear: () => Promise<void>;
  get: (id: string) => StoredConversation | undefined;
};

export function useConversations(): ConversationApi {
  const state = useSyncExternalStore(subscribe, read, getServerSnapshot);

  return {
    ...state,
    save: saveConversation,
    remove: removeConversation,
    rename: renameConversation,
    clear: clearConversations,
    get: (id) => state.conversations.find((conversation) => conversation.id === id),
  };
}
