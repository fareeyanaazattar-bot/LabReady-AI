import Link from "next/link";
import { ArrowUpRight, Lock } from "lucide-react";

import { NAV_ICONS } from "@/components/layout/nav-icons";
import { CircuitSchematicIcon } from "@/components/ui/circuit-schematic-icon";
import { Badge } from "@/components/ui/badge";
import { DASHBOARD_TOOLS, type Tool } from "@/lib/nav";
import { cn } from "@/lib/utils";

/**
 * The tool grid.
 *
 * Ready tools are links. Everything else is a card that names what it is
 * waiting on — no fake demo output, no disabled button pretending to be a
 * feature. Heights are equal within a row because the action sits in an
 * `mt-auto` footer.
 */

function ToolCard({ tool, index }: { tool: Tool; index: number }) {
  const Icon = NAV_ICONS[tool.icon];
  const ready = tool.status === "ready";

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-xl border transition-colors duration-200",
            ready
              ? "border-accent/20 bg-accent-soft text-accent-strong"
              : "border-line bg-surface-2 text-ink-muted",
          )}
        >
          {tool.id === "circuit" ? (
            <CircuitSchematicIcon className="size-7 overflow-visible text-[#62DDF5]" />
          ) : (
            <Icon aria-hidden="true" className="size-5" />
          )}
        </span>
        {ready ? <Badge tone="success">Ready</Badge> : <Badge tone="neutral">Coming soon</Badge>}
      </div>

      <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-ink">
        {tool.label}
      </h3>
      <p className="mt-1.5 text-sm leading-6 text-ink-soft">{tool.description}</p>

      <div className="mt-auto pt-5">
        {ready ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-strong">
            Open tool
            <ArrowUpRight
              aria-hidden="true"
              className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs leading-5 text-ink-muted">
            <Lock aria-hidden="true" className="size-3 shrink-0" />
            {tool.awaiting}
          </span>
        )}
      </div>
    </>
  );

  return (
    <li className="h-full animate-rise" style={{ animationDelay: `${index * 45}ms` }}>
      {ready ? (
        <Link
          href={tool.href}
          data-tool-id={tool.id}
          className="lr-premium-card lr-tool-card relative group flex h-full flex-col rounded-2xl border border-line bg-panel p-5 shadow-card transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-accent/40 hover:shadow-lift"
        >
          {content}
        </Link>
      ) : (
        <div className="flex h-full flex-col rounded-2xl border border-dashed border-line-strong bg-panel/70 p-5">
          {content}
        </div>
      )}
    </li>
  );
}

export function ToolGrid() {
  return (
    <section id="tools" aria-labelledby="tools-heading" className="scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4">
        <div>
          <p className="lr-label">Lab workspace</p>
          <h2
            id="tools-heading"
            className="mt-1.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl"
          >
            Tools for the bench
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-6 text-ink-soft">
          Built tools open. The rest say what they are waiting on.
        </p>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {DASHBOARD_TOOLS.map((tool, index) => (
          <ToolCard key={tool.id} tool={tool} index={index} />
        ))}
      </ul>
    </section>
  );
}
