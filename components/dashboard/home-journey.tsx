import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  FlaskConical,
  ListChecks,
  Sparkles,
} from "lucide-react";

import { NAV_ICONS } from "@/components/layout/nav-icons";
import { CircuitSchematicIcon } from "@/components/ui/circuit-schematic-icon";
import { ShinyText } from "@/components/ui/shiny-text";
import { EXPERIMENTS } from "@/lib/experiments";
import { circuitsForExperiment } from "@/lib/experiments/circuit-links";
import { DASHBOARD_TOOLS } from "@/lib/nav";

const FEATURED_EXPERIMENTS = EXPERIMENTS.filter(
  (experiment) =>
    Boolean(experiment.circuitAnalysis?.scenes.length) ||
    circuitsForExperiment(experiment.slug).length > 0,
).slice(0, 3);

const WORKFLOW_TOOLS = DASHBOARD_TOOLS.filter(
  (tool) => tool.id === "troubleshoot" || tool.id === "viva",
);

export function HomeJourney() {
  return (
    <div className="flex flex-col gap-12 sm:gap-16">
      <section
        id="experiments"
        aria-labelledby="home-experiments-title"
        className="lr-story-reveal"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
          <div>
            <p className="lr-label">Explore experiments</p>
            <h2
              id="home-experiments-title"
              className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
            >
              Start with the experiment, not a guess.
            </h2>
          </div>
          <Link
            href="/experiments"
            className="group inline-flex items-center gap-1.5 text-sm font-medium text-accent-strong transition-colors hover:text-accent"
          >
            Browse all {EXPERIMENTS.length} guides
            <ArrowRight
              aria-hidden="true"
              className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </Link>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {FEATURED_EXPERIMENTS.map((experiment, index) => {
            const diagramCount =
              experiment.circuitAnalysis?.scenes.length ??
              circuitsForExperiment(experiment.slug).length;

            return (
              <Link
                key={experiment.slug}
                href={`/experiments/${experiment.slug}`}
                className="lr-story-experiment-card lr-premium-card group flex min-h-52 flex-col rounded-2xl border border-line bg-panel p-5 shadow-card"
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="grid size-9 place-items-center rounded-xl border border-accent/20 bg-accent-soft text-accent-strong">
                    <FlaskConical aria-hidden="true" className="size-4" />
                  </span>
                  <span className="lr-diagram-status">
                    <CircuitSchematicIcon className="size-5" />
                    {diagramCount} verified{" "}
                    {diagramCount === 1 ? "configuration" : "configurations"}
                  </span>
                </span>
                <span className="mt-4 text-[15px] font-semibold leading-6 tracking-tight text-ink">
                  {experiment.title}
                </span>
                <span className="mt-1.5 line-clamp-2 text-sm leading-6 text-ink-soft">
                  {experiment.summary}
                </span>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-medium text-accent-strong">
                  Open experiment guide
                  <ArrowUpRight
                    aria-hidden="true"
                    className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section
        id="circuits"
        aria-labelledby="home-circuits-title"
        className="lr-story-circuit lr-story-reveal relative isolate overflow-hidden rounded-[24px] border border-white/10"
      >
        <div className="lr-story-circuit-grid absolute inset-0" aria-hidden="true" />
        <div className="relative grid items-center gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)] lg:p-10">
          <div className="max-w-2xl">
            <p className="lr-label text-[#8FA6C0]">Understand circuits</p>
            <h2
              id="home-circuits-title"
              className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-white sm:text-3xl"
            >
              Follow the relationships.
              <br />
              <ShinyText>See what changes.</ShinyText>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-[#B3C1D2]">
              Explore supported circuit diagrams through connected paths,
              component roles and electrical references. The available analysis
              depends on the selected experiment; unsupported behavior is
              identified rather than guessed.
            </p>
            <Link
              href="/circuit"
              className="lr-hero-secondary mt-6 inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium"
            >
              Open Circuit Explainer
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>

          <div className="lr-story-circuit-preview" aria-hidden="true">
            <CircuitSchematicIcon className="lr-story-schematic-icon" />
            <div className="lr-story-analysis-labels">
              <span>Current</span>
              <span>Voltage</span>
              <span>Resistance</span>
              <span>Input / output</span>
            </div>
            <span className="lr-story-circuit-caption">
              Analysis layers follow the selected circuit data.
            </span>
          </div>
        </div>
      </section>

      <section aria-label="Solve problems and prepare for viva" className="grid gap-4 md:grid-cols-2">
        {WORKFLOW_TOOLS.map((tool, index) => {
          const Icon = NAV_ICONS[tool.icon];
          const isViva = tool.id === "viva";

          return (
            <Link
              key={tool.id}
              href={tool.href}
              className="lr-story-workflow-card lr-premium-card group relative flex min-h-56 flex-col overflow-hidden rounded-2xl border border-line bg-panel p-6 shadow-card"
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <span className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl border border-accent/20 bg-accent-soft text-accent-strong">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                {isViva ? (
                  <BookOpenCheck aria-hidden="true" className="size-5 text-accent/70" />
                ) : (
                  <ListChecks aria-hidden="true" className="size-5 text-accent/70" />
                )}
              </span>
              <span className="lr-label mt-5">
                {isViva ? "Prepare for viva" : "Solve problems"}
              </span>
              <span className="mt-1 text-lg font-semibold tracking-tight text-ink">
                {tool.label}
              </span>
              <span className="mt-1.5 max-w-lg text-sm leading-6 text-ink-soft">
                {isViva
                  ? "Practise curated, experiment-specific questions, review answers and revisit attempts saved in this browser."
                  : "Describe a fault, follow a written check and use your observations to narrow down likely causes."}
              </span>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-accent-strong">
                {isViva ? "Open Viva Questions" : "Open Troubleshooting"}
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </span>
              {isViva && (
                <Sparkles
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-8 -right-6 size-32 text-accent/5 transition-transform duration-300 group-hover:-translate-y-1"
                />
              )}
            </Link>
          );
        })}
      </section>
    </div>
  );
}
