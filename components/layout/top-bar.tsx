"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronRight, Menu } from "lucide-react";

import { toolForPath } from "@/lib/nav";

import { BrandMark } from "./brand-mark";
import { MobileDrawer } from "./mobile-drawer";
import { ThemeToggle } from "./theme-toggle";

/**
 * Floating pill navigation.
 *
 * It carries the breadcrumb, the honest run-mode chip and the theme switch, and
 * on phones it is the only way into the navigation. Nothing here is decorative:
 * every control does something, and there is no search box until there is
 * something to search.
 */
export function TopBar() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const current = toolForPath(pathname);
  const section = current?.section === "lab" ? "Lab tools" : "Workspace";

  return (
    <div
      data-print="hide"
      className="sticky top-0 z-40 bg-gradient-to-b from-surface from-45% via-surface/85 to-transparent px-3 pb-3 pt-3 sm:px-5"
    >
      <header className="lr-top-bar mx-auto flex h-14 w-full max-w-6xl items-center gap-2 rounded-full border border-line lr-glass px-2.5 shadow-pill sm:gap-3 sm:px-3.5">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-expanded={drawerOpen}
          aria-controls="mobile-navigation"
          className="grid size-8 shrink-0 place-items-center rounded-full text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink md:hidden"
        >
          <Menu aria-hidden="true" className="size-4" />
          <span className="sr-only">Open navigation</span>
        </button>

        <Link href="/" className="shrink-0 md:hidden" aria-label="LabReady AI — dashboard">
          <BrandMark className="size-7" />
        </Link>

        <nav
          aria-label="Breadcrumb"
          className="hidden min-w-0 flex-1 items-center gap-1.5 text-sm md:flex"
        >
          <span className="shrink-0 text-ink-muted">{section}</span>
          <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-ink-muted/60" />
          <span aria-current="page" className="truncate font-medium text-ink">
            {current?.label ?? "Dashboard"}
          </span>
        </nav>

        <div className="flex-1 md:hidden" />

        <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface-2/70 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft lg:inline-flex">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-teal" />
          Offline demo
        </span>

        <ThemeToggle />
      </header>

      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
