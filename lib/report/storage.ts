"use client";

import { useSyncExternalStore } from "react";

import { STORAGE_KEY, parseDrafts, serialiseDrafts } from "./draft";
import type { ReportDraft } from "./types";

/**
 * Saved report drafts, kept in `localStorage`.
 *
 * The same pattern as the theme toggle and the viva bookmarks: the store lives
 * outside React and components subscribe with `useSyncExternalStore`, so there
 * is no effect, no cascading render and no server/client mismatch. The server
 * snapshot is empty, because a server cannot know what this browser saved.
 *
 * The honest limits, which the UI repeats:
 *
 * - Drafts live in this browser on this device. They do not follow the student
 *   to another machine and are not synchronised anywhere.
 * - Clearing site data deletes them.
 * - Private browsing may refuse storage entirely; the draft then works for the
 *   session and the save button says it could not be stored.
 */

const EMPTY: readonly ReportDraft[] = [];

let cache: readonly ReportDraft[] | null = null;
let writeFailed = false;
const listeners = new Set<() => void>();

function read(): readonly ReportDraft[] {
  if (cache) return cache;

  try {
    cache = parseDrafts(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    writeFailed = true;
    cache = EMPTY;
  }

  return cache;
}

function getServerSnapshot(): readonly ReportDraft[] {
  return EMPTY;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function write(drafts: readonly ReportDraft[]) {
  cache = drafts;

  try {
    window.localStorage.setItem(STORAGE_KEY, serialiseDrafts(drafts));
    writeFailed = false;
  } catch {
    // Storage refused or full: the drafts still work for this visit.
    writeFailed = true;
  }

  for (const listener of listeners) listener();
}

export type ReportStorageApi = {
  drafts: readonly ReportDraft[];
  /** True when the last write could not reach storage. */
  writeFailed: boolean;
  save: (draft: ReportDraft) => void;
  remove: (id: string) => void;
  get: (id: string) => ReportDraft | undefined;
};

export function useReportStorage(): ReportStorageApi {
  const drafts = useSyncExternalStore(subscribe, read, getServerSnapshot);

  return {
    drafts,
    writeFailed,
    save: (draft) => {
      const next = drafts.some((entry) => entry.id === draft.id)
        ? drafts.map((entry) => (entry.id === draft.id ? draft : entry))
        : [draft, ...drafts];
      write(next);
    },
    remove: (id) => {
      write(drafts.filter((entry) => entry.id !== id));
    },
    get: (id) => drafts.find((entry) => entry.id === id),
  };
}
