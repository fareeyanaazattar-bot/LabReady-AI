"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Light/dark switch.
 *
 * The attribute is already on `<html>` before paint (see the bootstrap script in
 * `app/layout.tsx`), so the current theme is external state that React has to
 * read, not state it owns. `useSyncExternalStore` reads it during render — no
 * effect, no cascading re-render, and no server/client markup mismatch.
 */

const STORAGE_KEY = "labready-theme";

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return document.documentElement.dataset.theme === "dark";
}

/** The server cannot know the reader's preference; light is the documented default. */
function getServerSnapshot(): boolean {
  return false;
}

function applyTheme(dark: boolean) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  try {
    localStorage.setItem(STORAGE_KEY, dark ? "dark" : "light");
  } catch {
    // Private browsing can refuse storage; the switch still works this visit.
  }
  for (const listener of listeners) listener();
}

export function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const label = isDark ? "Switch to light theme" : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={() => applyTheme(!isDark)}
      aria-pressed={isDark}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full border border-line text-ink-soft",
        "transition-colors duration-200 hover:border-line-strong hover:bg-surface-2 hover:text-ink",
      )}
    >
      {isDark ? (
        <Sun aria-hidden="true" className="size-4" />
      ) : (
        <Moon aria-hidden="true" className="size-4" />
      )}
    </button>
  );
}
