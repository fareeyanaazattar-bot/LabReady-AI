import type { ReactNode } from "react";

import { NavRail } from "./nav-rail";
import { TopBar } from "./top-bar";

/**
 * Application shell.
 *
 * Three navigation densities for three widths: a full rail on desktop, an
 * icon-only rail on tablets, and a drawer behind the floating bar on phones.
 * The content column is `min-w-0` so a wide formula can never push the page
 * sideways.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1">
      <aside data-print="hide" className="sticky top-0 hidden h-screen w-[72px] shrink-0 md:block lg:hidden">
        <NavRail variant="compact" />
      </aside>

      <aside data-print="hide" className="sticky top-0 hidden h-screen w-[268px] shrink-0 lg:block">
        <NavRail />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
