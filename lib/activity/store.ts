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
  ACTIVITY_LIMIT,
  createEntry,
  parseEntry,
  pruneActivities,
  sortActivities,
  type ActivityEntry,
  type ActivityInput,
} from "./model";

/**
 * Where the activity log is kept: IndexedDB, on this device.
 *
 * Same contract as the experiment store. `recordActivity` is a plain async
 * function rather than a hook, so any module can call it from an event handler
 * without subscribing to the log at all.
 */

export type ActivitySnapshot = {
  entries: readonly ActivityEntry[];
  ready: boolean;
  error: string | null;
};

const EMPTY_SNAPSHOT: ActivitySnapshot = { entries: [], ready: false, error: null };

let snapshot: ActivitySnapshot = EMPTY_SNAPSHOT;
let collection: Collection<ActivityEntry> | null = null;
let loadPromise: Promise<void> | null = null;
let sequence = 0;

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function setSnapshot(next: ActivitySnapshot) {
  snapshot = next;
  notify();
}

function getCollection(): Collection<ActivityEntry> {
  if (collection) return collection;

  collection = indexedDbAvailable()
    ? idbCollection<ActivityEntry>(LABREADY_DB, "activity")
    : memoryCollection<ActivityEntry>();

  return collection;
}

function ensureLoaded(): Promise<void> {
  if (snapshot.ready) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = getCollection()
    .all()
    .then((rows) => {
      const entries = rows
        .map((row) => parseEntry(row))
        .filter((entry): entry is ActivityEntry => entry !== null);

      setSnapshot({ entries: sortActivities(entries), ready: true, error: null });
    })
    .catch(() => {
      setSnapshot({
        entries: [],
        ready: true,
        error: "This browser refused access to its own storage, so the activity log is unavailable.",
      });
    })
    .finally(() => {
      loadPromise = null;
    });

  return loadPromise;
}

function read(): ActivitySnapshot {
  return snapshot;
}

function getServerSnapshot(): ActivitySnapshot {
  return EMPTY_SNAPSHOT;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void ensureLoaded();

  return () => {
    listeners.delete(listener);
  };
}

/**
 * Record that something happened.
 *
 * Called by the modules that actually do the work — saving an experiment,
 * finishing a viva session, saving a conversation. It never invents an entry:
 * if nothing calls it, the log stays empty, which is the truth.
 *
 * Resolves `true` when the entry reached storage, `false` when it only reached
 * memory. Callers may ignore the result; nothing in the app depends on the log.
 */
export async function recordActivity(input: ActivityInput): Promise<boolean> {
  const at = new Date().toISOString();

  await ensureLoaded();

  sequence += 1;
  const entry = createEntry(input, at, sequence);
  const combined = [entry, ...snapshot.entries];
  const entries = pruneActivities(combined);

  setSnapshot({ entries, ready: true, error: null });

  try {
    await getCollection().put(entry);

    // Trim the tail out of storage too, so the cap is a real cap rather than a
    // list that keeps growing until the quota runs out.
    if (combined.length > ACTIVITY_LIMIT) {
      const kept = new Set(entries.map((row) => row.id));
      const stale = (await getCollection().all())
        .map((row) => parseEntry(row))
        .filter((row): row is ActivityEntry => row !== null && !kept.has(row.id));

      for (const row of stale) await getCollection().remove(row.id);
    }

    return true;
  } catch {
    return false;
  }
}

export async function removeActivity(id: string): Promise<void> {
  setSnapshot({ entries: snapshot.entries.filter((entry) => entry.id !== id), ready: true, error: null });

  try {
    await getCollection().remove(id);
  } catch {
    // The in-memory removal stands for this visit.
  }
}

export async function clearActivity(): Promise<void> {
  setSnapshot({ entries: [], ready: true, error: null });

  try {
    await getCollection().clear();
  } catch {
    // Nothing more to do: the list is already empty in memory.
  }
}

export type ActivityHistoryApi = ActivitySnapshot & {
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
};

export function useActivityHistory(): ActivityHistoryApi {
  const state = useSyncExternalStore(subscribe, read, getServerSnapshot);

  return { ...state, remove: removeActivity, clear: clearActivity };
}
