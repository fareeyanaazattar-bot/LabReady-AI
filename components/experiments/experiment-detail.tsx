import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ExternalLink, Info, ShieldAlert, Sigma } from "lucide-react";

import { ObservationTable } from "@/components/experiments/observation-table";
import {
  ComponentExplorer,
  ExperimentProgressToggle,
  FormulaCalculator,
  LearningCheck,
} from "@/components/experiments/experiment-interactions";
import { PrintButton } from "@/components/experiments/print-button";
import { ExperimentVivaQuiz } from "@/components/experiments/experiment-viva-quiz";
import { VivaFootnote, VivaList } from "@/components/experiments/viva-list";
import { CircuitStateProvider } from "@/components/circuits/circuit-state";
import { CircuitWorkbench } from "@/components/circuits/circuit-workbench";
import { ExperimentCircuitAnalysisView } from "@/components/circuits/experiment-circuit-analysis";
import { ExperimentVisualizationPanel } from "@/components/circuits/experiment-visualization-panel";
import { CircuitDiagramSearch } from "@/components/circuits/circuit-diagram-search";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { validateSourceUrl } from "@/lib/ai/sources";
import { getCircuit } from "@/lib/circuits";
import { categoryLabel, type Experiment } from "@/lib/experiments";
import { circuitsForExperiment } from "@/lib/experiments/circuit-links";
import type { ExperimentRecord } from "@/lib/experiments/model";
import { EXPERIMENT_PROGRESS_ITEMS } from "@/lib/experiments/progress";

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

const BASE_SECTIONS = EXPERIMENT_PROGRESS_ITEMS;

const SOURCES_SECTION = { id: "sources", label: "Sources" } as const;

function formatTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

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
      {items.map((item, index) => (
        <li key={`${index}-${item}`} className="flex gap-2.5">
          <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-teal" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function EmptySectionNote({ message }: { message: string }) {
  return (
    <p className="rounded-xl border border-dashed border-line-strong bg-surface-2/60 px-4 py-3 text-sm leading-6 text-ink-soft">
      {message}
    </p>
  );
}

export function ExperimentDetail({
  experiment,
  actions,
}: {
  experiment: Experiment | ExperimentRecord;
  actions?: ReactNode;
}) {
  const isRecord = "origin" in experiment;
  const origin = isRecord ? experiment.origin : "curated";
  const isStudent = origin !== "curated";
  const isVerified = !isRecord || experiment.review === "verified";
  const showSources = isStudent || (isRecord && experiment.sources.length > 0);
  const sections = showSources ? [...BASE_SECTIONS, SOURCES_SECTION] : [...BASE_SECTIONS];

  // Only circuits that actually exist are offered; a broken link would be worse
  // than no link at all.
  const importedTemplate =
    isRecord && experiment.review === "verified" && experiment.circuitTemplate
      ? [experiment.circuitTemplate]
      : [];
  const linkedCircuits = [...circuitsForExperiment(experiment.slug), ...importedTemplate]
    .filter((slug, index, slugs) => slugs.indexOf(slug) === index)
    .map((slug) => getCircuit(slug))
    .filter((circuit) => circuit !== undefined);

  const step = (id: (typeof sections)[number]["id"]) =>
    sections.findIndex((section) => section.id === id) + 1;

  const components = isRecord ? (experiment.components ?? []) : [];
  const calculations = isRecord ? (experiment.calculations ?? []) : [];
  const media = isRecord ? (experiment.media ?? []) : [];
  const sources = isRecord ? experiment.sources : [];
  const circuitSearchTerms = Array.from(
    new Set([
      ...experiment.apparatus.slice(0, 3).map((item) => item.name),
      ...(isRecord ? (experiment.components ?? []).slice(0, 3).map((item) => item.name) : []),
    ]),
  );
  const externalDiagramQuery = [experiment.title, ...circuitSearchTerms.slice(0, 2)].join(" ");
  const contentNotes =
    experiment.contentNotes.length > 0
      ? experiment.contentNotes
      : [
          "Saved in this browser. It has not been reviewed for accuracy — check it against your lab manual before relying on it.",
        ];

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
              {isRecord && experiment.subject && (
                <Badge tone="neutral">{experiment.subject}</Badge>
              )}
              {isVerified ? (
                <Badge tone={origin === "curated" ? "accent" : "success"}>
                  {origin === "curated" ? "Deterministic content" : "Verified"}
                </Badge>
              ) : (
                <>
                  <Badge tone="accent">
                    {origin === "imported" ? "Imported" : "Yours"}
                  </Badge>
                  <Badge tone="warn">Unverified</Badge>
                </>
              )}
            </div>

            <h1 className="max-w-3xl text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[2.1rem]">
              {experiment.title}
            </h1>

            <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
              {experiment.summary}
            </p>
          </div>

          {!isVerified && (
            <div
              role="note"
              className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3 text-xs leading-5 text-ink-soft"
            >
              <p className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-warn-ink">
                <ShieldAlert aria-hidden="true" className="size-3.5" />
                Unverified {origin === "imported" ? "imported" : "student"} record
              </p>
              <p className="mt-1">
                {origin === "imported"
                  ? "This experiment was imported from web research and saved in this browser. It has not been verified against a syllabus or lab manual — check values, wiring, and safety limits before using it on the bench."
                  : "This experiment was written and saved in this browser. It has not been reviewed for accuracy — check it against your lab manual before relying on it."}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <PrintButton />
            <ExperimentProgressToggle
              slug={experiment.slug}
              items={EXPERIMENT_PROGRESS_ITEMS}
            />
            {actions}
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
              {sections.map((section) => (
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
                    {experiment.objectives.length > 0 ? (
                      <BulletList items={experiment.objectives} />
                    ) : (
                      <EmptySectionNote message="No learning objectives were added to this experiment." />
                    )}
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
              {experiment.apparatus.length > 0 ? (
                <ul className="mt-4 flex flex-col gap-2">
                  {experiment.apparatus.map((item, index) => (
                    <li
                      key={`${index}-${item.name}`}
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
              ) : (
                <div className="mt-4">
                  <EmptySectionNote message="No apparatus list was added to this experiment." />
                </div>
              )}
            </section>

            <section id="components" className="scroll-mt-24">
              <SectionHeading id="components" index={step("components")} title="Component explorer" />
              <div className="mt-4 flex flex-col gap-3">
                <p className="text-sm leading-6 text-ink-soft">Expand each item to review its purpose, known specification and the consequences of an incorrect connection.</p>
                <ComponentExplorer
                  items={isRecord && experiment.components && experiment.components.length > 0
                    ? experiment.components.map((component) => ({ ...component }))
                    : experiment.apparatus}
                />
              </div>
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
                    : isRecord && experiment.circuitTemplate
                    ? "available after verification"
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
                      {isRecord && experiment.circuitTemplate
                        ? "A validated circuit template is waiting for experiment verification."
                        : "No verified circuit diagram is available for this experiment."}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-ink-soft">
                      {isRecord && experiment.circuitTemplate
                        ? "Review the connections, component terminals and source references before verifying; the deterministic diagram and its waveform modes will then be available."
                        : "The written connection list below is retained, but a different circuit is not substituted where the catalogue has no matching schematic."}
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
                <CircuitDiagramSearch
                  key={`${experiment.slug}-external-diagrams`}
                  defaultQuery={externalDiagramQuery}
                  experimentTitle={experiment.title}
                  relatedTerms={circuitSearchTerms}
                  autoSearch={false}
                />
                {media.length > 0 && (
                  <Card>
                    <CardBody className="flex flex-col gap-3 p-3 sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                          Attached diagram or reference image
                        </h3>
                        <Badge tone="warn">Unverified attachment</Badge>
                      </div>
                      <ul className="flex flex-col gap-3">
                        {media.map((item, index) => (
                          <li
                            key={`${index}-${item.name}`}
                            className="flex flex-col gap-2 rounded-xl border border-line bg-surface-2 p-3"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL stored in IndexedDB cannot go through the Next.js image optimiser */}
                            <img
                              src={item.src}
                              alt={item.name || "Attached diagram"}
                              className="max-h-96 w-full rounded-lg border border-line bg-panel object-contain"
                            />
                            <p className="text-xs text-ink-soft">
                              {item.caption || item.name}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </CardBody>
                  </Card>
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
              {experiment.theory.length > 0 ? (
                <details className="group rounded-xl border border-line bg-panel open:border-line-strong">
                  <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                    <div className="flex items-baseline gap-3 px-4 py-3">
                      <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                        {String(step("theory")).padStart(2, "0")}
                      </span>
                      <span className="text-lg font-semibold tracking-tight text-ink">Theory</span>
                      <span className="ml-auto hidden font-mono text-[11px] text-ink-muted sm:block">
                        Expand to study
                      </span>
                      <span aria-hidden="true" className="font-mono text-[11px] text-ink-muted transition-transform duration-200 group-open:rotate-90">›</span>
                    </div>
                  </summary>
                  <div className="flex flex-col gap-2 border-t border-line p-3 sm:p-4">
                    {experiment.theory.map((section, index) => (
                      <details
                        key={`${index}-${section.heading}`}
                        className="group rounded-xl border border-line bg-panel open:border-line-strong"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
                          {section.heading}
                          <span aria-hidden="true" className="font-mono text-[11px] text-ink-muted transition-transform duration-200 group-open:rotate-90">›</span>
                        </summary>
                        <div className="flex flex-col gap-3 border-t border-line px-4 py-3.5">
                          {section.paragraphs.map((paragraph, pIndex) => (
                            <p key={`${pIndex}-${paragraph}`} className="text-sm leading-7 text-ink-soft">
                              {paragraph}
                            </p>
                          ))}
                        </div>
                      </details>
                    ))}
                  </div>
                </details>
              ) : (
                <>
                  <SectionHeading id="theory" index={step("theory")} title="Theory" />
                  <div className="mt-4">
                    <EmptySectionNote message="No theory section was added to this experiment." />
                  </div>
                </>
              )}
            </section>

            <section id="setup" className="scroll-mt-24">
              <SectionHeading id="setup" index={step("setup")} title="Circuit and setup" />
              <div className="mt-4 flex flex-col gap-4">
                {experiment.setup.intro.trim().length > 0 && (
                  <p className="text-sm leading-6 text-ink-soft">{experiment.setup.intro}</p>
                )}

                {experiment.setup.connections.length > 0 && (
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
                                    {connection.to || "—"}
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
                )}

                {components.length > 0 && (
                  <Card>
                    <CardBody className="p-0">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[30rem] border-collapse text-sm">
                          <caption className="border-b border-line px-4 py-3 text-left font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
                            Components
                          </caption>
                          <thead>
                            <tr className="bg-surface-2">
                              <th scope="col" className="px-4 py-2 text-left text-[11px] font-semibold text-ink-soft">
                                Component
                              </th>
                              <th scope="col" className="px-4 py-2 text-left text-[11px] font-semibold text-ink-soft">
                                Role
                              </th>
                              <th scope="col" className="px-4 py-2 text-left text-[11px] font-semibold text-ink-soft">
                                Terminals
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {components.map((component, index) => (
                              <tr
                                key={`${component.name}-${index}`}
                                className="border-t border-line align-top"
                              >
                                <td className="px-4 py-2.5 font-medium text-ink">
                                  {component.name}
                                </td>
                                <td className="px-4 py-2.5 text-ink-soft">
                                  {component.role || "—"}
                                </td>
                                <td className="px-4 py-2.5 font-mono text-[12px] text-ink-soft">
                                  {component.terminals || "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardBody>
                  </Card>
                )}

                {experiment.setup.checks.length > 0 && (
                  <div className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3.5">
                    <h3 className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-warn-ink">
                      <ShieldAlert aria-hidden="true" className="size-3.5" />
                      Before switching on
                    </h3>
                    <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-6 text-ink-soft">
                      {experiment.setup.checks.map((check, index) => (
                        <li key={`${index}-${check}`} className="flex gap-2">
                          <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-warn" />
                          <span>{check}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {experiment.setup.intro.trim().length === 0 &&
                  experiment.setup.connections.length === 0 &&
                  experiment.setup.checks.length === 0 &&
                  components.length === 0 && (
                    <EmptySectionNote message="No wiring or setup notes were added to this experiment." />
                  )}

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
              {experiment.procedure.length > 0 ? (
                <ol className="mt-4 flex flex-col gap-2.5">
                  {experiment.procedure.map((item, index) => (
                    <li key={`${index}-${item}`} className="flex gap-3 rounded-xl border border-line bg-panel px-4 py-3">
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-accent-soft font-mono text-[11px] font-medium text-accent-strong">
                        {index + 1}
                      </span>
                      <span className="text-sm leading-6 text-ink-soft">{item}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="mt-4">
                  <EmptySectionNote message="No procedure steps were added to this experiment." />
                </div>
              )}
            </section>

            <section id="formulas" className="scroll-mt-24">
              <SectionHeading
                id="formulas"
                index={step("formulas")}
                title="Formulas and calculations"
              />
              <div className="mt-4 flex flex-col gap-3">
                {experiment.formulas.map((formula, index) => (
                  <div key={`${index}-${formula.expression}`} className="rounded-xl border border-line bg-panel">
                    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-2 px-4 py-2.5">
                      <Sigma aria-hidden="true" className="size-3.5 text-teal-strong" />
                      <code className="font-mono text-[13px] font-medium text-ink">
                        {formula.expression}
                      </code>
                    </div>
                    <div className="flex flex-col gap-3 px-4 py-3.5">
                      <p className="text-sm leading-6 text-ink-soft">{formula.caption}</p>

                      {formula.variables.length > 0 && (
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
                      )}

                      {formula.note && (
                        <p className="rounded-lg border border-teal/20 bg-teal-soft px-3 py-2 text-xs leading-5 text-ink-soft">
                          {formula.note}
                        </p>
                      )}
                    </div>
                  </div>
                ))}

                {calculations.length > 0 && (
                  <div className="rounded-xl border border-line bg-panel p-4">
                    <h3 className="lr-label">Calculation lines</h3>
                    <ul className="mt-2.5 flex flex-col gap-2">
                      {calculations.map((line, index) => (
                        <li
                          key={`${index}-${line.expression}`}
                          className="rounded-lg border border-line bg-surface-2 px-3 py-2 font-mono text-[12px] text-ink-soft"
                        >
                          <span className="font-medium text-ink">{line.expression}</span>
                          {line.substitution && <span> = {line.substitution}</span>}
                          {line.result && <span className="text-accent-strong"> → {line.result}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <FormulaCalculator formulas={experiment.formulas} />

                {experiment.formulas.length === 0 && calculations.length === 0 && (
                  <EmptySectionNote message="No formulas or calculation lines were added to this experiment." />
                )}
              </div>
            </section>

            <section id="example" className="scroll-mt-24">
              <SectionHeading
                id="example"
                index={step("example")}
                title="Worked example"
              />
              {experiment.example ? (
                <Card className="mt-4">
                  <CardBody className="flex flex-col gap-3.5">
                    <Badge tone="warn">{experiment.example.label}</Badge>

                    <div>
                      <h3 className="lr-label">Given</h3>
                      <ul className="mt-1.5 flex flex-col gap-1 font-mono text-[12px] text-ink-soft">
                        {experiment.example.given.map((line, index) => (
                          <li key={`${index}-${line}`}>{line}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="lr-label">Working</h3>
                      <ol className="mt-1.5 flex flex-col gap-1 font-mono text-[12px] leading-6 text-ink-soft">
                        {experiment.example.steps.map((line, index) => (
                          <li key={`${index}-${line}`} className="flex gap-2">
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
              ) : (
                <div className="mt-4">
                  <EmptySectionNote message="No worked example is included for this student record." />
                </div>
              )}
            </section>

            <section id="observations" className="scroll-mt-24">
              <SectionHeading
                id="observations"
                index={step("observations")}
                title="Observation tables"
                hint={experiment.observations.length > 0 ? "Type your readings" : undefined}
              />
              {experiment.observations.length > 0 ? (
                <div className="mt-4 flex flex-col gap-7">
                  {experiment.observations.map((table, index) => (
                    <ObservationTable key={`${index}-${table.caption}`} table={table} index={index} storageKey={`${experiment.slug}:${index}`} />
                  ))}
                </div>
              ) : (
                <div className="mt-4">
                  <EmptySectionNote message="No observation table was added to this experiment." />
                </div>
              )}
            </section>

            <section id="result" className="scroll-mt-24">
              <SectionHeading id="result" index={step("result")} title="Result" />
              <div className="mt-4 flex flex-col gap-3">
                {experiment.result.length > 0 ? (
                  <>
                    <p className="text-sm leading-6 text-ink-soft">
                      Expected interpretation — compare these points with your saved readings.
                    </p>
                    <BulletList items={experiment.result} />
                  </>
                ) : (
                  <EmptySectionNote message="No result expectations were added to this experiment." />
                )}
              </div>
            </section>

            <section id="precautions" className="scroll-mt-24">
              <SectionHeading
                id="precautions"
                index={step("precautions")}
                title="Precautions"
              />
              <div className="mt-4">
                {experiment.precautions.length > 0 ? (
                  <BulletList items={experiment.precautions} />
                ) : (
                  <EmptySectionNote message="No precautions were added to this experiment." />
                )}
              </div>
            </section>

            <section id="viva" className="scroll-mt-24">
              <SectionHeading
                id="viva"
                index={step("viva")}
                title="Viva preparation"
                hint={experiment.viva.length > 0 ? "Reveal an answer" : undefined}
              />
              <div className="mt-4 flex flex-col gap-3">
                {experiment.viva.length > 0 ? (
                  <>
                    <VivaList items={experiment.viva} />
                    <VivaFootnote />
                  </>
                ) : (
                  <EmptySectionNote message="No viva questions were added to this experiment." />
                )}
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

            <section id="learning" className="scroll-mt-24">
              <SectionHeading id="learning" index={step("learning")} title="Learning check" hint="5 concepts · 3 viva prompts" />
              <div className="mt-4">
                <LearningCheck questions={experiment.vivaQuiz ?? []} viva={experiment.viva} />
              </div>
            </section>

            {showSources && (
              <section id="sources" className="scroll-mt-24">
                <SectionHeading
                  id="sources"
                  index={step("sources")}
                  title="Sources and provenance"
                  hint={`${sources.length} source${sources.length === 1 ? "" : "s"}`}
                />
                <div className="mt-4 flex flex-col gap-4">
                  {isRecord && (
                    <dl className="grid gap-3 rounded-xl border border-line bg-panel px-4 py-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <dt className="lr-label">Origin</dt>
                        <dd className="mt-1 text-ink">
                          {origin === "imported"
                            ? "Imported from web research"
                            : origin === "manual"
                              ? "Written manually"
                              : "Curated catalogue"}
                        </dd>
                      </div>
                      <div>
                        <dt className="lr-label">Review status</dt>
                        <dd className="mt-1 text-ink">
                          {isVerified ? "Verified" : "Unverified"}
                        </dd>
                      </div>
                      <div>
                        <dt className="lr-label">Created</dt>
                        <dd className="mt-1 font-mono text-[11px] text-ink-soft">
                          {formatTimestamp(experiment.createdAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="lr-label">Last updated</dt>
                        <dd className="mt-1 font-mono text-[11px] text-ink-soft">
                          {formatTimestamp(experiment.updatedAt)}
                        </dd>
                      </div>
                    </dl>
                  )}

                  {sources.length > 0 ? (
                    <ul className="flex flex-col gap-2">
                      {sources.map((source, index) => {
                        const validated = source.url
                          ? validateSourceUrl(source.url)
                          : { ok: false as const };
                        return (
                          <li
                            key={`${index}-${source.title}-${source.url ?? ""}`}
                            className="rounded-xl border border-line bg-panel px-4 py-3"
                          >
                            {validated.ok ? (
                              <a
                                href={validated.url.toString()}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="group flex items-start justify-between gap-3 text-sm text-ink transition-colors hover:text-accent-strong"
                              >
                                <span className="min-w-0">
                                  <span className="block font-medium">
                                    {source.title || validated.url.hostname}
                                  </span>
                                  <span className="mt-0.5 block break-all font-mono text-[11px] text-ink-muted">
                                    {validated.url.toString()}
                                  </span>
                                </span>
                                <ExternalLink
                                  aria-hidden="true"
                                  className="mt-0.5 size-4 shrink-0 text-ink-muted group-hover:text-accent-strong"
                                />
                              </a>
                            ) : (
                              <div>
                                <p className="text-sm font-medium text-ink">{source.title}</p>
                                {source.url && (
                                  <p className="mt-0.5 break-all font-mono text-[11px] text-ink-muted">
                                    {source.url}
                                  </p>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <EmptySectionNote message="No external source references were saved with this record." />
                  )}
                </div>
              </section>
            )}

            <section aria-label="Technical notes" data-print="hide" className="scroll-mt-24">
              <div className="rounded-xl border border-dashed border-line-strong bg-panel/70 px-4 py-3.5">
                <h2 className="lr-label">Technical notes</h2>
                <ul className="mt-2 flex flex-col gap-1.5 text-xs leading-5 text-ink-soft">
                  {contentNotes.map((note, index) => (
                    <li key={`${index}-${note}`} className="flex gap-2">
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
