import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { calculatorIcon } from "@/components/layout/nav-icons";
import { CALCULATORS } from "@/lib/calc/registry";

/**
 * Direct shortcuts into the six calculators.
 *
 * Every entry here is generated from `CALCULATORS`, so the list cannot drift
 * from the engine, and each one deep-links with `?calc=<id>` — a real
 * destination, not six links to the same default view. This is the only
 * "quick access" the app can honestly offer: there is no usage history to
 * personalise it with, and inventing one would be a fake.
 */
export function CalculatorShortcuts() {
  return (
    <section aria-labelledby="shortcuts-heading">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4">
        <div>
          <p className="lr-label">Available now</p>
          <h2
            id="shortcuts-heading"
            className="mt-1.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl"
          >
            Jump straight into a calculation
          </h2>
        </div>
        <Link
          href="/calculator"
          className="group inline-flex items-center gap-1.5 text-sm font-medium text-accent-strong transition-colors hover:text-accent"
        >
          All calculators
          <ArrowRight
            aria-hidden="true"
            className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </Link>
      </div>

      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {CALCULATORS.map((calculator) => {
          const Icon = calculatorIcon(calculator.id);

          return (
            <li key={calculator.id} className="min-w-0">
              <Link
                href={`/calculator/${calculator.id}`}
                className="lr-premium-card group flex min-w-0 h-full items-center gap-3 rounded-xl border border-line bg-panel px-3.5 py-3 shadow-card transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-px hover:border-accent/40 hover:shadow-lift"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-accent/20 bg-accent-soft text-accent-strong">
                  <Icon aria-hidden="true" className="size-4" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-ink">
                    {calculator.name}
                  </span>
                  <span className="mt-0.5 block truncate font-mono text-[11px] leading-4 text-ink-muted">
                    {calculator.summary}
                  </span>
                </span>

                <ArrowUpRight
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-ink-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
