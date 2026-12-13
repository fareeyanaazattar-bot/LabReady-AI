import Link from "next/link";
import { ArrowLeft, ArrowRight, Info, ShieldAlert, Sigma } from "lucide-react";

import { ObservationTable } from "@/components/experiments/observation-table";
import { PrintButton } from "@/components/experiments/print-button";
import { ExperimentVivaQuiz } from "@/components/experiments/experiment-viva-quiz";
import { VivaFootnote, VivaList } from "@/components/experiments/viva-list";
import { CircuitStateProvider } from "@/components/circuits/circuit-state";
import { CircuitWorkbench } from "@/components/circuits/circuit-workbench";
import { ExperimentCircuitAnalysisView } from "@/components/circuits/experiment-circuit-analysis";
import { ExperimentVisualizationPanel } from "@/components/circuits/experiment-visualization-panel";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { getCircuit } from "@/lib/circuits";
import { categoryLabel, type Experiment } from "@/lib/experiments";
import { circuitsForExperiment } from "@/lib/experiments/circuit-links";

/**
 * One experiment, in full.
 *
 * The order is the order a student works in: what it is, what you need, why it
 * works, how to wire it, what to do, what to calculate, where to write the
 * readings, what it should show, what can go wrong, and what you will be asked.
 *
 * Section anchors are listed in the side rail so a student mid-experiment can
 * jump straight to the procedure or the observation table.
 */

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "apparatus", label: "Apparatus" },
  { id: "circuit", label: "Circuit diagram" },
  { id: "theory", label: "Theory" },
  { id: "setup", label: "Circuit & setup" },
  { id: "procedure", label: "Procedure" },
  { id: "formulas", label: "Formulas" },
  { id: "example", label: "Worked example" },
  { id: "observations", label: "Observations" },
  { id: "result", label: "Result" },
  { id: "precautions", label: "Precautions" },
  { id: "viva", label: "Viva" },
  { id: "quiz", label: "Viva Quiz" },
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
      {hint && <span className="ml-auto hidden font-mono text-[11px] text-ink-muted sm:block">{hint}</span>}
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

export function ExperimentDetail({ experiment }: { experiment: Experiment }) {
  // Only circuits that actually exist are offered; a broken link would be worse
  // than no link at all.
  const linkedCircuits = circuitsForExperiment(experiment.slug)
    .map((slug) => getCircuit(slug))
    .filter((circuit) => circuit !== undefined);

  const step = (id: (typeof SECTIONS)[number]["id"]) =>
    SECTIONS.findIndex((section) => section.id === id) + 1;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-7">
        <header className="flex flex-col gap-4">
          <Link
            href="/experiments"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink-soft transition-colors hover:text-accent-strong"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            All experiments
          </Link>

          <div className="flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="teal">{categoryLabel(experiment.category)}</Badge>
              <Badge tone="neutral">{experiment.level}</Badge>
              <Badge tone="accent">Deterministic content</Badge>
            </div>

            <h1 className="max-w-3xl text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[2.1rem]">
              {experiment.title}
            </h1>

            <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
              {experiment.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <PrintButton />
            <dl className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[11px] text-ink-muted">
              <div className="flex gap-1.5">
                <dt>Apparatus</dt>
                <dd className="text-ink-soft">{experiment.apparatus.length} items</dd>
              </div>
              <div className="flex gap-1.5">
                <dt>Procedure</dt>
                <dd className="text-ink-soft">{experiment.procedure.length} steps</dd>
              </div>
              <div className="flex gap-1.5">
                <dt>Viva</dt>
                <dd className="text-ink-soft">{experiment.viva.length} questions</dd>
              </div>
            </dl>
          </div>
        </header>

        <div className="grid gap-7 lg:grid-cols-[210px_minmax(0,1fr)] lg:items-start">
          <nav
            aria-label="Experiment sections"
            data-print="hide"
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
                  <h3 className="lr-label">Aim</h3>
                  <p className="mt-1.5 text-sm leading-6 text-ink-soft">
                    {experiment.aim ?? experiment.summary}
                  </p>
                </div>
                <div>
                  <h3 className="lr-label">Learning objectives</h3>
                  <div className="mt-2.5">
                    <BulletList items={experiment.objectives} />
                  </div>
                </div>
              </div>
            </section>

            <section id="apparatus" className="scroll-mt-24">
              <SectionHeading
                id="apparatus"
                index={step("apparatus")}
                title="Required apparatus"
                hint={`${experiment.apparatus.length} items`}
              />
              <ul className="mt-4 flex flex-col gap-2">
                {experiment.apparatus.map((item) => (
                  <li
                    key={item.name}
                    className="flex flex-col gap-0.5 rounded-xl border border-line bg-panel px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                  >
                    <span className="text-sm font-medium text-ink">{item.name}</span>
                    {item.specification && (
                      <span className="font-mono text-[11px] leading-5 text-ink-soft sm:text-right">
                        {item.specification}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            <section id="circuit" className="scroll-mt-24">
              <SectionHeading
                id="circuit"
                index={step("circuit")}
                title="Circuit diagram"
                hint={
                  experiment.circuitAnalysis
                    ? `${experiment.circuitAnalysis.scenes.length} verified configurations`
                    : linkedCircuits.length
                    ? `${linkedCircuits.length} verified schematic${linkedCircuits.length === 1 ? "" : "s"}`
                    : "not available"
                }
              />
              <div className="mt-4 flex flex-col gap-4">
                {experiment.circuitAnalysis ? (
                  <Card>
                    <CardBody className="p-3 sm:p-4">
                      <ExperimentCircuitAnalysisView
                        title={experiment.title}
                        slug={experiment.slug}
                        analysis={experiment.circuitAnalysis}
                      />
                    </CardBody>
                  </Card>
                ) : linkedCircuits.length > 0 ? (
                  linkedCircuits.map((circuit) => (
                    <Card key={circuit.slug}>
                      <CardBody className="flex flex-col gap-3 p-3 sm:p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-ink">{circuit.title}</h3>
                          <Link
                            href={`/circuit/${circuit.slug}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-accent-strong hover:underline"
                          >
                            Open interactive explainer
                            <ArrowRight aria-hidden="true" className="size-3.5" />
                          </Link>
                        </div>
                        <CircuitStateProvider circuit={circuit}>
                          <CircuitWorkbench circuit={circuit} />
                        </CircuitStateProvider>
                      </CardBody>
                    </Card>
                  ))
                ) : (
                  <div className="rounded-xl border border-dashed border-warn/50 bg-warn-soft px-4 py-3.5">
                    <p className="text-sm font-medium text-warn-ink">
                      No verified circuit diagram is available for this experiment.
                    </p>
                    <p className="mt-1 text-xs leading-5 text-ink-soft">
                      The written connection list below is retained, but a different
                      circuit is not substituted where the catalogue has no matching
                      schematic.
                    </p>
                  </div>
                )}
                {experiment.circuitCoverageNote && (
                  <div className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3.5">
                    <p className="text-sm font-medium text-warn-ink">Diagram coverage limitation</p>
                    <p className="mt-1 text-xs leading-5 text-ink-soft">
                      {experiment.circuitCoverageNote}
                    </p>
                  </div>
                )}
                {/* An experiment with no analysis view has no Waveform mode to
                    select, so its visualisation is shown here instead. It is the
                    same panel, from the same mapping — this is a placement, not a
                    second implementation. */}
                {!experiment.circuitAnalysis && (
                  <Card>
                    <CardBody className="flex flex-col gap-3 p-3 sm:p-4">
                      <div className="flex flex-col gap-1">
                        <p className="lr-label">Signals and characteristics</p>
                        <h3 className="text-sm font-semibold text-ink">
                          What this experiment produces
                        </h3>
                      </div>
                      <section aria-label={`${experiment.title} visualisation`}>
                        <ExperimentVisualizationPanel slug={experiment.slug} />
                      </section>
                    </CardBody>
                  </Card>
                )}
              </div>
            </section>

            <section id="theory" className="scroll-mt-24">
              <SectionHeading
                id="theory"
                index={step("theory")}
                title="Theory"
                hint="Tap a heading to collapse"
              />
              <div className="mt-4 flex flex-col gap-2">
                {experiment.theory.map((section) => (
                  <details
                    key={section.heading}
                    open
                    className="group rounded-xl border border-line bg-panel open:border-line-strong"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
                      {section.heading}
                      <span
                        aria-hidden="true"
                        className="font-mono text-[11px] text-ink-muted transition-transform duration-200 group-open:rotate-90"
                      >
                        ›
                      </span>
                    </summary>
                    <div className="flex flex-col gap-3 border-t border-line px-4 py-3.5">
                      {section.paragraphs.map((paragraph) => (
                        <p
                          key={paragraph}
                          className="text-sm leading-7 text-ink-soft"
                        >
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            </section>

            <section id="setup" className="scroll-mt-24">
              <SectionHeading id="setup" index={step("setup")} title="Circuit and setup" />
              <div className="mt-4 flex flex-col gap-4">
                <p className="text-sm leading-6 text-ink-soft">{experiment.setup.intro}</p>

                <Card>
                  <CardBody className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[30rem] border-collapse text-sm">
                        <caption className="border-b border-line px-4 py-3 text-left font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
                          Connections
                        </caption>
                        <thead>
                          <tr className="bg-surface-2">
                            <th scope="col" className="px-4 py-2 text-left text-[11px] font-semibold text-ink-soft">
                              From
                            </th>
                            <th scope="col" className="px-4 py-2 text-left text-[11px] font-semibold text-ink-soft">
                              To
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {experiment.setup.connections.map((connection, index) => (
                            <tr
                              key={`${connection.from}-${connection.to}-${index}`}
                              className="border-t border-line align-top"
                            >
                              <td className="px-4 py-2.5 font-mono text-[12px] text-ink">
                                {connection.from}
                              </td>
                              <td className="px-4 py-2.5">
                                <span className="font-mono text-[12px] text-ink">
                                  {connection.to}
                                </span>
                                {connection.note && (
                                  <span className="mt-0.5 block text-xs leading-5 text-ink-soft">
                                    {connection.note}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardBody>
                </Card>

                <div className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3.5">
                  <h3 className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-warn-ink">
                    <ShieldAlert aria-hidden="true" className="size-3.5" />
                    Before switching on
                  </h3>
                  <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-6 text-ink-soft">
                    {experiment.setup.checks.map((check) => (
                      <li key={check} className="flex gap-2">
                        <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-warn" />
                        <span>{check}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="flex items-start gap-2 text-xs leading-5 text-ink-muted">
                  <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    Cross-check these wiring steps against the verified schematic above.
                    If no diagram is available, this page does not substitute a different
                    circuit.
                  </span>
                </p>

                {linkedCircuits.length > 0 && (
                  <div className="rounded-xl border border-teal/30 bg-teal-soft px-4 py-3.5">
                    <h3 className="lr-label">The same circuit, drawn</h3>
                    <p className="mt-1 text-sm leading-6 text-ink-soft">
                      The Circuit Explainer has this arrangement as a schematic, with
                      selectable components, the equations that govern it and sliders that
                      recompute the values on the drawing.
                    </p>
                    <ul className="mt-2.5 flex flex-wrap gap-2">
                      {linkedCircuits.map((circuit) => (
                        <li key={circuit.slug}>
                          <Link
                            href={`/circuit/${circuit.slug}`}
                            className="group inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-panel px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent-strong"
                          >
                            {circuit.title}
                            <ArrowRight
                              aria-hidden="true"
                              className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>

            <section id="procedure" className="scroll-mt-24">
              <SectionHeading
                id="procedure"
                index={step("procedure")}
                title="Procedure"
                hint={`${experiment.procedure.length} steps`}
              />
              <ol className="mt-4 flex flex-col gap-2.5">
                {experiment.procedure.map((item, index) => (
                  <li key={item} className="flex gap-3 rounded-xl border border-line bg-panel px-4 py-3">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-accent-soft font-mono text-[11px] font-medium text-accent-strong">
                      {index + 1}
                    </span>
                    <span className="text-sm leading-6 text-ink-soft">{item}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section id="formulas" className="scroll-mt-24">
              <SectionHeading
                id="formulas"
                index={step("formulas")}
                title="Formulas and calculations"
              />
              <div className="mt-4 flex flex-col gap-3">
                {experiment.formulas.map((formula) => (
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
                            <dt className="min-w-10 shrink-0 font-mono font-medium text-ink">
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

                      {formula.note && (
                        <p className="rounded-lg border border-teal/20 bg-teal-soft px-3 py-2 text-xs leading-5 text-ink-soft">
                          {formula.note}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section id="example" className="scroll-mt-24">
              <SectionHeading
                id="example"
                index={step("example")}
                title="Worked example"
              />
              <Card className="mt-4">
                <CardBody className="flex flex-col gap-3.5">
                  <Badge tone="warn">{experiment.example.label}</Badge>

                  <div>
                    <h3 className="lr-label">Given</h3>
                    <ul className="mt-1.5 flex flex-col gap-1 font-mono text-[12px] text-ink-soft">
                      {experiment.example.given.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="lr-label">Working</h3>
                    <ol className="mt-1.5 flex flex-col gap-1 font-mono text-[12px] leading-6 text-ink-soft">
                      {experiment.example.steps.map((line, index) => (
                        <li key={line} className="flex gap-2">
                          <span className="shrink-0 text-ink-muted">{index + 1}.</span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <p className="rounded-lg border border-line bg-surface-2 px-3.5 py-2.5 text-sm leading-6 text-ink">
                    {experiment.example.answer}
                  </p>
                </CardBody>
              </Card>
            </section>

            <section id="observations" className="scroll-mt-24">
              <SectionHeading
                id="observations"
                index={step("observations")}
                title="Observation tables"
                hint="Type your readings"
              />
              <div className="mt-4 flex flex-col gap-7">
                {experiment.observations.map((table, index) => (
                  <ObservationTable key={table.caption} table={table} index={index} />
                ))}
              </div>
            </section>

            <section id="result" className="scroll-mt-24">
              <SectionHeading id="result" index={step("result")} title="Result" />
              <div className="mt-4 flex flex-col gap-3">
                <p className="text-sm leading-6 text-ink-soft">
                  What this experiment is intended to establish:
                </p>
                <BulletList items={experiment.result} />
                <p className="rounded-lg border border-line bg-surface-2 px-3.5 py-2.5 text-xs leading-5 text-ink-soft">
                  No result is claimed for you. The conclusions belong in your record
                  book, written from the readings you took.
                </p>
              </div>
            </section>

            <section id="precautions" className="scroll-mt-24">
              <SectionHeading
                id="precautions"
                index={step("precautions")}
                title="Precautions"
              />
              <div className="mt-4">
                <BulletList items={experiment.precautions} />
              </div>
            </section>

            <section id="viva" className="scroll-mt-24">
              <SectionHeading
                id="viva"
                index={step("viva")}
                title="Viva preparation"
                hint="Reveal an answer"
              />
              <div className="mt-4 flex flex-col gap-3">
                <VivaList items={experiment.viva} />
                <VivaFootnote />
                <Link
                  href="#quiz"
                  className="inline-flex w-fit items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent-strong transition-colors hover:border-accent/50"
                >
                  Practice with this experiment&apos;s quiz
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              </div>
            </section>

            <section id="quiz" className="scroll-mt-24">
              <SectionHeading
                id="quiz"
                index={step("quiz")}
                title="Experiment-specific Viva Quiz"
                hint={`${experiment.vivaQuiz?.length ?? 0} curated questions`}
              />
              <div className="mt-4">
                {experiment.vivaQuiz && experiment.vivaQuiz.length > 0 ? (
                  <ExperimentVivaQuiz
                    experimentSlug={experiment.slug}
                    experimentTitle={experiment.title}
                    experimentSummary={experiment.summary}
                    questions={experiment.vivaQuiz}
                  />
                ) : (
                  <p className="rounded-xl border border-dashed border-warn/40 bg-warn-soft px-4 py-3 text-sm leading-6 text-ink-soft">
                    No experiment-specific quiz questions are available for this record yet. The viva question-and-answer material above remains available.
                  </p>
                )}
              </div>
            </section>

            <section aria-label="Content review" data-print="hide" className="scroll-mt-24">
              <div className="rounded-xl border border-dashed border-line-strong bg-panel/70 px-4 py-3.5">
                <h2 className="lr-label">Content review notes</h2>
                <ul className="mt-2 flex flex-col gap-1.5 text-xs leading-5 text-ink-soft">
                  {experiment.contentNotes.map((note) => (
                    <li key={note} className="flex gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1 shrink-0 rounded-full bg-ink-muted"
                      />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
