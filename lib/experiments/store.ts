"use client";

import { useSyncExternalStore } from "react";

import {
  LABREADY_DB,
  idbCollection,
  indexedDbAvailable,
  memoryCollection,
  type Collection,
} from "@/lib/storage/idb";

import { parseRecord, type ExperimentRecord } from "./model";

/**
 * Student-created experiments, kept in IndexedDB.
 *
 * The store lives outside React and components subscribe with
 * `useSyncExternalStore` — the same pattern as the theme toggle, the viva
 * bookmarks and the report drafts. There is no effect, no cascading render and
 * no server/client mismatch: the server snapshot is empty, because a server
 * cannot know what this browser saved.
 *
 * The honest limits, which the UI repeats:
 *
 * - Records live in this browser on this device. They are not synchronised
 *   anywhere and do not follow the student to another machine.
 * - Clearing site data deletes them.
 * - Private browsing may refuse IndexedDB. The store then falls back to memory,
 *   the feature keeps working for the session, and the UI says the record was
 *   not stored rather than pretending it was.
 */

export type ExperimentStoreSnapshot = {
  /** Student records only, newest edit first. */
  records: readonly ExperimentRecord[];
  /** False until the first read from storage has finished. */
  ready: boolean;
  /** Set when storage refused a write or a read. */
  error: string | null;
};

const EMPTY_SNAPSHOT: ExperimentStoreSnapshot = {
  records: [],
  ready: false,
  error: null,
};

let snapshot: ExperimentStoreSnapshot = EMPTY_SNAPSHOT;
let collection: Collection<ExperimentRecord> | null = null;
let loading = false;

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function getCollection(): Collection<ExperimentRecord> {
  if (collection) return collection;

  collection = indexedDbAvailable()
    ? idbCollection<ExperimentRecord>(LABREADY_DB, "experiments")
    : memoryCollection<ExperimentRecord>();

  return collection;
}

function setSnapshot(next: ExperimentStoreSnapshot) {
  snapshot = next;
  notify();
}

function sortNewestFirst(records: readonly ExperimentRecord[]): readonly ExperimentRecord[] {
  return [...records].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function ensureLoaded() {
  if (snapshot.ready || loading) return;
  loading = true;

  getCollection()
    .all()
    .then((rows) => {
      // Anything unreadable is dropped rather than rendered as a broken card.
      const records = rows
        .map((row) => parseRecord(row))
        .filter((record): record is ExperimentRecord => record !== null);

      setSnapshot({ records: sortNewestFirst(records), ready: true, error: null });
    })
    .catch(() => {
      setSnapshot({
        records: [],
        ready: true,
        error: "This browser refused access to its own storage, so saved experiments are unavailable.",
      });
    })
    .finally(() => {
      loading = false;
    });
}

function read(): ExperimentStoreSnapshot {
  return snapshot;
}

function getServerSnapshot(): ExperimentStoreSnapshot {
  return EMPTY_SNAPSHOT;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // The first subscriber is what triggers the read: nothing is fetched until a
  // component actually wants the records.
  ensureLoaded();

  return () => {
    listeners.delete(listener);
  };
}

export type SaveResult = { stored: boolean; message: string };

/** Shown whenever the browser has no usable local storage at all. */
const NO_STORAGE =
  "This browser has no local storage available, so experiments you add are kept for this visit only.";

/**
 * Save a record, new or edited.
 *
 * The in-memory list is updated first so the guide shows the experiment
 * immediately; the write is then attempted. A refusal leaves the record usable
 * for this visit and returns `stored: false` so the caller can say so.
 *
 * `put` on the memory fallback *succeeds* — it writes to a Map — so a rejected
 * write alone cannot tell us the record is durable. When IndexedDB is missing
 * entirely the collection is the memory one and the save must still be reported
 * as not stored, because it will not survive a refresh. This was found by
 * driving the page in a real browser with `indexedDB` removed: it said "Saved"
 * and the record was gone after reload.
 */
export async function saveRecord(record: ExperimentRecord): Promise<SaveResult> {
  const existing = snapshot.records.some((entry) => entry.id === record.id);
  const next = existing
    ? snapshot.records.map((entry) => (entry.id === record.id ? record : entry))
    : [record, ...snapshot.records];

  const durable = indexedDbAvailable();
  setSnapshot({ records: sortNewestFirst(next), ready: true, error: durable ? null : NO_STORAGE });

  try {
    await getCollection().put(record);
  } catch {
    return {
      stored: false,
      message: `“${record.title}” is kept for this visit, but this browser refused to store it.`,
    };
  }

  if (!durable) {
    return {
      stored: false,
      message: `“${record.title}” is kept for this visit, but this browser has no local storage, so it will not be here after a refresh.`,
    };
  }

  return { stored: true, message: `Saved “${record.title}” in this browser.` };
}

/** Explicitly verify a student/imported record after the user reviews it. */
export async function verifyRecord(
  id: string,
  now = new Date().toISOString(),
): Promise<SaveResult> {
  const existing = snapshot.records.find((entry) => entry.id === id);
  if (!existing || existing.origin === "curated") {
    return {
      stored: false,
      message: "Only saved student or imported experiments can be verified here.",
    };
  }

  const verified: ExperimentRecord = {
    ...existing,
    review: "verified",
    verifiedAt: now,
    updatedAt: now,
  };
  setSnapshot({
    records: sortNewestFirst(
      snapshot.records.map((entry) => (entry.id === id ? verified : entry)),
    ),
    ready: true,
    error: null,
  });

  const durable = indexedDbAvailable();
  try {
    await getCollection().put(verified);
  } catch {
    return {
      stored: false,
      message: `“${existing.title}” is verified for this visit, but this browser refused to store the change.`,
    };
  }

  if (!durable) {
    return {
      stored: false,
      message: `“${existing.title}” is verified for this visit, but this browser has no local storage, so it will not be verified after a refresh.`,
    };
  }

  return { stored: true, message: `Verified “${existing.title}” in this browser.` };
}

/** Delete a record. Returns false when storage refused, so the UI can say so. */
export async function removeRecord(id: string): Promise<boolean> {
  setSnapshot({
    records: snapshot.records.filter((entry) => entry.id !== id),
    ready: true,
    error: null,
  });

  try {
    await getCollection().remove(id);
    return true;
  } catch {
    return false;
  }
}

export type StudentExperimentApi = ExperimentStoreSnapshot & {
  save: (record: ExperimentRecord) => Promise<SaveResult>;
  verify: (id: string) => Promise<SaveResult>;
  remove: (id: string) => Promise<boolean>;
  get: (id: string) => ExperimentRecord | undefined;
};

export function useStudentExperiments(): StudentExperimentApi {
  const state = useSyncExternalStore(subscribe, read, getServerSnapshot);

  return {
    ...state,
    save: saveRecord,
    verify: verifyRecord,
    remove: removeRecord,
    get: (id) => state.records.find((record) => record.id === id),
  };
}
