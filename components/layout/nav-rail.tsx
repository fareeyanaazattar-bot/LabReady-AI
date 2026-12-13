"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_GROUPS, isActive, type Tool } from "@/lib/nav";
import { cn } from "@/lib/utils";

import { BrandMark } from "./brand-mark";
import { NAV_ICONS } from "./nav-icons";

/**
 * The navigation sidebar, in two densities.
 *
 * `full` is the desktop rail: brand, grouped labels, a system-status panel.
 * `compact` is the tablet rail: the same rows as icons, with the group split
 * kept as a divider so the structure is still legible.
 *
 * Coming-soon tools are disabled rows carrying the reason in `title` — never
 * links. The row is the same shape in both densities so the active indicator
 * never jumps.
 */

const ACTIVE_BAR =
  "pointer-events-none absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-accent-bright transition-opacity duration-200";

function FullRow({ tool, active }: { tool: Tool; active: boolean }) {
  const Icon = NAV_ICONS[tool.icon];

  if (tool.status === "coming-soon") {
    return (
      <div
        aria-disabled="true"
        title={tool.awaiting}
        className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-rail-ink-soft/55"
      >
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{tool.label}</span>
        <span className="shrink-0 rounded-full border border-rail-line px-1.5 py-px font-mono text-[9px] uppercase tracking-[0.1em] text-rail-ink-soft/80">
          Soon
        </span>
      </div>
    );
  }

  return (
    <Link
      href={tool.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors duration-200",
        active
          ? "bg-white/[0.09] font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]"
          : "text-rail-ink-soft hover:bg-white/[0.05] hover:text-rail-ink",
      )}
    >
      <span aria-hidden="true" className={cn(ACTIVE_BAR, active ? "opacity-100" : "opacity-0")} />
      <Icon
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 transition-colors duration-200",
          active ? "text-accent-bright" : "text-rail-ink-soft group-hover:text-rail-ink",
        )}
      />
      <span className="truncate">{tool.label}</span>
    </Link>
  );
}

function CompactRow({ tool, active }: { tool: Tool; active: boolean }) {
  const Icon = NAV_ICONS[tool.icon];

  if (tool.status === "coming-soon") {
    return (
      <span
        aria-disabled="true"
        title={`${tool.label} — coming soon. ${tool.awaiting ?? ""}`.trim()}
        className="grid size-10 cursor-not-allowed place-items-center rounded-xl text-rail-ink-soft/50"
      >
        <Icon aria-hidden="true" className="size-[18px]" />
      </span>
    );
  }

  return (
    <Link
      href={tool.href}
      aria-current={active ? "page" : undefined}
      title={tool.label}
      className={cn(
        "group relative grid size-10 place-items-center rounded-xl transition-colors duration-200",
        active
          ? "bg-white/[0.09] text-white"
          : "text-rail-ink-soft hover:bg-white/[0.05] hover:text-rail-ink",
      )}
    >
      <span aria-hidden="true" className={cn(ACTIVE_BAR, active ? "opacity-100" : "opacity-0")} />
      <Icon
        aria-hidden="true"
        className={cn("size-[18px]", active ? "text-accent-bright" : undefined)}
      />
      <span className="sr-only">{tool.label}</span>
    </Link>
  );
}

function SystemStatus() {
  return (
    <div className="border-t border-rail-line px-3 py-4">
      <div className="rounded-xl border border-rail-line bg-rail-raised/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-rail-ink-soft">
            System
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-accent-bright">
            <span className="size-1.5 rounded-full bg-teal animate-pulse-soft" />
            Offline
          </span>
        </div>

        <dl className="mt-2.5 flex flex-col gap-1.5 text-[11px] leading-4">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-rail-ink-soft">Mode</dt>
            <dd className="font-medium text-rail-ink">Offline demo</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-rail-ink-soft">AI provider</dt>
            <dd className="inline-flex items-center gap-1.5 text-rail-ink">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-warn" />
              Not configured
            </dd>
          </div>
        </dl>

        <p className="mt-2.5 text-[10px] leading-4 text-rail-ink-soft">
          Calculators run locally. No model is called and no credits are spent.
        </p>
      </div>
    </div>
  );
}

export function SidebarContent({ variant = "full" }: { variant?: "full" | "compact" }) {
  const pathname = usePathname();
  const compact = variant === "compact";

  if (compact) {
    return (
      <div className="on-rail lr-nav-rail flex h-full w-full flex-col items-center bg-rail">
        <Link href="/" aria-label="LabReady AI — dashboard" className="py-5">
          <BrandMark className="size-9" />
        </Link>

        <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto px-2 pb-4">
          {NAV_GROUPS.map((group, index) => (
            <div key={group.id} className="flex w-full flex-col items-center gap-1">
              {index > 0 && <span aria-hidden="true" className="my-2 h-px w-6 bg-rail-line" />}
              {group.items.map((tool) => (
                <CompactRow key={tool.id} tool={tool} active={isActive(tool, pathname)} />
              ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-rail-line py-4" title="Offline demo · AI provider not configured">
          <span aria-hidden="true" className="block size-2 rounded-full bg-teal animate-pulse-soft" />
          <span className="sr-only">Offline demo. AI provider not configured.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="on-rail lr-nav-rail flex h-full w-full flex-col bg-rail">
      <Link
        href="/"
        className="group flex items-center gap-3 px-4 pb-5 pt-5 transition-opacity hover:opacity-90"
      >
        <BrandMark className="size-9" />
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="text-[15px] font-semibold tracking-tight text-rail-ink">
            LabReady AI
          </span>
          <span className="truncate text-[11px] text-rail-ink-soft">
            Engineering Lab Companion
          </span>
        </span>
      </Link>

      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((group, index) => (
          <div key={group.id} className={index > 0 ? "mt-6" : undefined}>
            <p className="px-3 pb-2 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-rail-ink-soft/75">
              {group.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((tool) => (
                <li key={tool.id}>
                  <FullRow tool={tool} active={isActive(tool, pathname)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <SystemStatus />
    </div>
  );
}

export function NavRail({ variant = "full" }: { variant?: "full" | "compact" }) {
  return <SidebarContent variant={variant} />;
}
