import Link from "next/link";
import { ArrowLeft, ArrowRight, Info, ShieldAlert, Sigma, Wrench } from "lucide-react";

import { CircuitStateProvider } from "@/components/circuits/circuit-state";
import { CircuitWorkbench } from "@/components/circuits/circuit-workbench";
import { ExplorePanel } from "@/components/circuits/explore-panel";
import { KnowledgeCheck } from "@/components/circuits/knowledge-check";
import { Badge } from "@/components/ui/badge";
import { categoryLabel, type Circuit } from "@/lib/circuits";
import { getExperiment } from "@/lib/experiments";
import { experimentsForCircuit } from "@/lib/experiments/circuit-links";

/**
 * One circuit, in full.
 *
 * The order follows how a student reads a schematic: what it is for, what the
 * symbols mean, how it behaves, what the equations say, what happens when you
 * change a value, where it is used, what goes wrong, and finally whether they
 * understood it.
 *
 * Sections are anchored so the side rail can jump straight to the equations or
 * the knowledge check.
 */

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "diagram", label: "Diagram & components" },
  { id: "working", label: "Working principle" },
  { id: "formulas", label: "Formulas" },
  { id: "explore", label: "Explore" },
  { id: "applications", label: "Applications" },
  { id: "experiments", label: "Related experiments" },
  { id: "mistakes", label: "Common mistakes" },
  { id: "check", label: "Knowledge check" },
] as const;

function SectionHeading({
  id,
  index,
  title,
  hint,
}: {
  id: string;
  index: number;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex items-baseline gap-3 border-b border-line pb-3">
      <span className="font-mono text-[11px] tabular-nums text-ink-muted">
        {String(index).padStart(2, "0")}
      </span>
      <h2 className="text-lg font-semibold tracking-tight text-ink">
        <a href={`#${id}`} className="hover:text-accent-strong">
          {title}
        </a>
      </h2>
      {hint && (
        <span className="ml-auto hidden font-mono text-[11px] text-ink-muted sm:block">
          {hint}
        </span>
      )}
    </div>
  );
}

function BulletList({ items }: { items: readonly string[] }) {
  return (
    <ul className="flex flex-col gap-2 text-sm leading-6 text-ink-soft">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-teal" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The page, with the parameter state provided above the diagram and the sliders
 * so both read one set of numbers: dragging a control moves the values on the
 * drawing, the readouts and the plots together.
 */
export function CircuitExplainer({ circuit }: { circuit: Circuit }) {
  return (
    <CircuitStateProvider circuit={circuit}>
      <CircuitExplainerBody circuit={circuit} />
    </CircuitStateProvider>
  );
}

function CircuitExplainerBody({ circuit }: { circuit: Circuit }) {
  const relatedExperiments = experimentsForCircuit(circuit.slug)
    .map((slug) => getExperiment(slug))
    .filter((experiment) => experiment !== undefined);

  const step = (id: (typeof SECTIONS)[number]["id"]) =>
    SECTIONS.findIndex((section) => section.id === id) + 1;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-7">
        <header className="flex flex-col gap-4">
          <Link
            href="/circuit"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink-soft transition-colors hover:text-accent-strong"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            All circuits
          </Link>

          <div className="flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="teal">{categoryLabel(circuit.category)}</Badge>
              <Badge tone="accent">Deterministic content</Badge>
              <Badge tone="neutral">{circuit.components.length} components</Badge>
              <Badge tone={circuit.explore ? "success" : "neutral"}>
                {circuit.explore ? "Interactive model" : "Explanation only"}
              </Badge>
            </div>

            <h1 className="max-w-3xl text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[2.1rem]">
              {circuit.title}
            </h1>

            <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
              {circuit.summary}
            </p>
          </div>

          <dl className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[11px] text-ink-muted">
            <div className="flex gap-1.5">
              <dt>Equations</dt>
              <dd className="text-ink-soft">{circuit.formulas.length}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Steps</dt>
              <dd className="text-ink-soft">{circuit.working.length}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Knowledge check</dt>
              <dd className="text-ink-soft">{circuit.quiz.length} questions</dd>
            </div>
            <div className="flex gap-1.5">
              <dt>Interactive</dt>
              <dd className="text-ink-soft">{circuit.explore ? "yes" : "read-only"}</dd>
            </div>
          </dl>
        </header>

        <div className="grid gap-7 lg:grid-cols-[210px_minmax(0,1fr)] lg:items-start">
          <nav
            aria-label="Circuit sections"
            className="hidden lg:sticky lg:top-24 lg:block"
          >
            <p className="lr-label pb-2">On this page</p>
            <ul className="flex flex-col gap-0.5 border-l border-line">
              {SECTIONS.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="-ml-px flex items-center gap-2 border-l border-transparent py-1.5 pl-3 text-[13px] text-ink-soft transition-colors hover:border-accent hover:text-accent-strong"
                  >
                    <span className="font-mono text-[10px] tabular-nums text-ink-muted">
                      {String(step(section.id)).padStart(2, "0")}
                    </span>
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex min-w-0 flex-col gap-9">
            <section id="overview" className="scroll-mt-24">
              <SectionHeading id="overview" index={step("overview")} title="Overview" />
              <div className="mt-4 flex flex-col gap-4">
                <div>
                  <h3 className="lr-label">Main application</h3>
                  <p className="mt-1.5 text-sm leading-6 text-ink-soft">
                    {circuit.application}
                  </p>
                </div>
                <div>
                  <h3 className="lr-label">Learning objectives</h3>
                  <div className="mt-2.5">
                    <BulletList items={circuit.objectives} />
                  </div>
                </div>
              </div>
            </section>

            <section id="diagram" className="scroll-mt-24">
              <SectionHeading
                id="diagram"
                index={step("diagram")}
                title="Diagram and components"
                hint="Select a symbol"
              />
              <div className="mt-4">
                <CircuitWorkbench circuit={circuit} />
              </div>
            </section>

            <section id="working" className="scroll-mt-24">
              <SectionHeading
                id="working"
                index={step("working")}
                title="Working principle"
                hint={`${circuit.working.length} steps`}
              />
              <ol className="mt-4 flex flex-col gap-2.5">
                {circuit.working.map((item, index) => (
                  <li
                    key={item.title}
                    className="flex gap-3 rounded-xl border border-line bg-panel px-4 py-3"
                  >
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-accent-soft font-mono text-[11px] font-medium text-accent-strong">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-6 text-ink">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-sm leading-6 text-ink-soft">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section id="formulas" className="scroll-mt-24">
              <SectionHeading
                id="formulas"
                index={step("formulas")}
                title="Formulas and assumptions"
                hint={`${circuit.formulas.length} equations`}
              />
              <div className="mt-4 flex flex-col gap-3">
                {circuit.formulas.map((formula) => (
                  <div key={formula.expression} className="rounded-xl border border-line bg-panel">
                    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-2 px-4 py-2.5">
                      <Sigma aria-hidden="true" className="size-3.5 text-teal-strong" />
                      <code className="font-mono text-[13px] font-medium text-ink">
                        {formula.expression}
                      </code>
                    </div>
                    <div className="flex flex-col gap-3 px-4 py-3.5">
                      <p className="text-sm leading-6 text-ink-soft">{formula.caption}</p>

                      <dl className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                        {formula.variables.map((variable) => (
                          <div key={variable.symbol} className="flex items-baseline gap-2 text-xs">
                            <dt className="min-w-12 shrink-0 font-mono font-medium text-ink">
                              {variable.symbol}
                            </dt>
                            <dd className="min-w-0 flex-1 leading-5 text-ink-soft">
                              {variable.meaning}
                              <span className="ml-1 font-mono text-[10px] text-ink-muted">
                                [{variable.unit}]
                              </span>
                            </dd>
                          </div>
                        ))}
                      </dl>

                      {formula.assumptions && (
                        <p className="rounded-lg border border-teal/20 bg-teal-soft px-3 py-2 text-xs leading-5 text-ink-soft">
                          {formula.assumptions}
                        </p>
                      )}
                    </div>
                  </div>
                ))}

                <div className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3.5">
                  <h3 className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-warn-ink">
                    <ShieldAlert aria-hidden="true" className="size-3.5" />
                    Assumptions this analysis depends on
                  </h3>
                  <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-6 text-ink-soft">
                    {circuit.assumptions.map((assumption) => (
                      <li key={assumption} className="flex gap-2">
                        <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-warn" />
                        <span>{assumption}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {circuit.explore && (
              <section id="explore" className="scroll-mt-24">
                <SectionHeading
                  id="explore"
                  index={step("explore")}
                  title="Explore the behaviour"
                  hint="Change a value"
                />
                <div className="mt-4">
                  <ExplorePanel spec={circuit.explore} />
                </div>
              </section>
            )}

            <section id="applications" className="scroll-mt-24">
              <SectionHeading
                id="applications"
                index={step("applications")}
                title="Applications"
              />
              <div className="mt-4">
                <BulletList items={circuit.applications} />
              </div>
            </section>

            <section id="experiments" className="scroll-mt-24">
              <SectionHeading
                id="experiments"
                index={step("experiments")}
                title="Related experiments"
                hint={
                  relatedExperiments.length > 0
                    ? `${relatedExperiments.length} in the guide`
                    : "none"
                }
              />
              {relatedExperiments.length > 0 ? (
                <>
                  <p className="mt-4 text-sm leading-6 text-ink-soft">
                    The same arrangement, with the apparatus list, the wiring, the
                    observation table and the viva questions for a lab session.
                  </p>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                    {relatedExperiments.map((experiment) => (
                      <li key={experiment.slug}>
                        <Link
                          href={`/experiments/${experiment.slug}`}
                          className="group flex h-full flex-col gap-1 rounded-xl border border-line bg-panel px-4 py-3 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/40"
                        >
                          <span className="flex items-center gap-2">
                            <Badge tone="teal">{experiment.level}</Badge>
                            <ArrowRight
                              aria-hidden="true"
                              className="ml-auto size-3.5 text-ink-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-accent-strong"
                            />
                          </span>
                          <span className="text-[13px] font-medium leading-5 text-ink">
                            {experiment.title}
                          </span>
                          <span className="text-xs leading-5 text-ink-soft">
                            {experiment.summary}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-line-strong bg-panel/70 px-4 py-3 text-sm leading-6 text-ink-soft">
                  No experiment in the guide builds this exact circuit. The explainer
                  stands on its own here: the diagram, the equations and the model are
                  still complete, but there is no lab procedure to follow alongside them.
                </p>
              )}
            </section>

            <section id="mistakes" className="scroll-mt-24">
              <SectionHeading
                id="mistakes"
                index={step("mistakes")}
                title="Common mistakes"
                hint={`${circuit.mistakes.length} to avoid`}
              />
              <ul className="mt-4 flex flex-col gap-2">
                {circuit.mistakes.map((mistake) => (
                  <li
                    key={mistake}
                    className="flex gap-2.5 rounded-xl border border-line bg-panel px-4 py-2.5"
                  >
                    <Wrench aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-ink-muted" />
                    <span className="text-sm leading-6 text-ink-soft">{mistake}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section id="check" className="scroll-mt-24">
              <SectionHeading
                id="check"
                index={step("check")}
                title="Knowledge check"
                hint="Answers not saved"
              />
              <div className="mt-4">
                <KnowledgeCheck questions={circuit.quiz} />
              </div>
            </section>

            <section aria-label="Content review" className="scroll-mt-24">
              <div className="rounded-xl border border-dashed border-line-strong bg-panel/70 px-4 py-3.5">
                <h2 className="lr-label">Content review notes</h2>
                <ul className="mt-2 flex flex-col gap-1.5 text-xs leading-5 text-ink-soft">
                  {circuit.contentNotes.map((note) => (
                    <li key={note} className="flex gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1 shrink-0 rounded-full bg-ink-muted"
                      />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex items-start gap-2 border-t border-line pt-3 text-xs leading-5 text-ink-muted">
                  <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    Every number on this page comes from a written formula or the tested
                    solver behind the sliders. No model is called and no circuit is
                    simulated: this is analysis, not SPICE.
                  </span>
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
