"use client";

import { useSyncExternalStore } from "react";

import { parseBookmarks, serialiseBookmarks } from "./index";

/**
 * Bookmarked questions, kept in `localStorage`.
 *
 * The same pattern as the theme toggle: the store lives outside React and the
 * component subscribes with `useSyncExternalStore`, so there is no effect, no
 * cascading render and no server/client mismatch. The server snapshot is the
 * empty list, because a server cannot know what this browser saved.
 *
 * The honest limit: this is browser-local storage. It does not follow the
 * student to another device, it disappears if site data is cleared, and it is
 * not an account feature. The UI says so rather than implying a profile.
 */

const STORAGE_KEY = "labready.viva.bookmarks";

const EMPTY: readonly string[] = [];

let cache: readonly string[] | null = null;
const listeners = new Set<() => void>();

function read(): readonly string[] {
  if (cache) return cache;

  try {
    cache = parseBookmarks(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    // Private browsing can refuse storage; bookmarks then last for this visit.
    cache = EMPTY;
  }

  return cache;
}

function getServerSnapshot(): readonly string[] {
  return EMPTY;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function write(ids: readonly string[]) {
  cache = ids;

  try {
    window.localStorage.setItem(STORAGE_KEY, serialiseBookmarks(ids));
  } catch {
    // Storage refused: the in-memory list still works for this visit.
  }

  for (const listener of listeners) listener();
}

export type BookmarkApi = {
  ids: readonly string[];
  has: (id: string) => boolean;
  toggle: (id: string) => void;
  count: number;
};

export function useBookmarks(): BookmarkApi {
  const ids = useSyncExternalStore(subscribe, read, getServerSnapshot);

  return {
    ids,
    has: (id: string) => ids.includes(id),
    toggle: (id: string) => {
      write(ids.includes(id) ? ids.filter((entry) => entry !== id) : [...ids, id]);
    },
    count: ids.length,
  };
}
