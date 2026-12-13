"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

import { SidebarContent } from "./nav-rail";

/**
 * Mobile navigation drawer.
 *
 * Slides in from the left over a dimmed backdrop. It is a modal dialog, so it
 * has to behave like one: focus moves to the close button on open, Tab and
 * Shift+Tab cycle inside the panel, Escape closes it, and focus returns to
 * whatever opened it. Without the cycle a keyboard user tabs straight out of
 * the drawer and into the page behind the backdrop, which is invisible.
 *
 * Closing is deliberate, never incidental: the backdrop closes it, Escape
 * closes it, and following a destination closes it. A click on any other part
 * of the panel — a group label, the status block, empty space — leaves it open.
 */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function MobileDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  // The parent passes a new arrow function on every render. Reading it through
  // a ref keeps the effect keyed on `open` alone, so an unrelated re-render
  // cannot re-run the cleanup and pull focus back to the trigger mid-session.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    restoreRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;

      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((node) => node.getClientRects().length > 0);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && panel.contains(active);

      if (event.shiftKey && (!inside || active === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!inside || active === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const restore = restoreRef.current;
      restoreRef.current = null;
      restore?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close navigation"
        onClick={onClose}
        className="absolute inset-0 bg-rail/55 animate-fade"
      />

      <div
        ref={panelRef}
        id="mobile-navigation"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className="relative flex h-full w-[86%] max-w-[300px] flex-col bg-rail shadow-lift animate-slide-in"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="on-rail absolute right-3 top-4 z-10 grid size-8 place-items-center rounded-full text-rail-ink-soft transition-colors hover:bg-white/10 hover:text-rail-ink"
        >
          <X aria-hidden="true" className="size-4" />
        </button>

        {/*
         * One delegated handler instead of one per row: a click that lands on a
         * link is a destination, so the drawer gets out of the way before the
         * route changes; a click anywhere else is not, so it does nothing.
         */}
        <div
          className="min-h-0 flex-1"
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("a")) {
              onClose();
            }
          }}
        >
          <SidebarContent variant="full" />
        </div>
      </div>
    </div>
  );
}
