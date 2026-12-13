"use client";

import { useMemo, useState } from "react";
import { Info, MousePointerClick, Sigma } from "lucide-react";

import { CircuitDiagram } from "@/components/circuits/circuit-diagram";
import { useCircuitState } from "@/components/circuits/circuit-state";
import { ResponsePlot, WaveformPlot } from "@/components/circuits/plots";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { firstOrderResponse } from "@/lib/circuits/response";
import { outputValue } from "@/lib/circuits/solve";
import type { Circuit, CircuitComponent, VisualModeId } from "@/lib/circuits";
import { VISUAL_MODES, visualMode } from "@/lib/circuits/visuals";
import { waveformFor } from "@/lib/circuits/waveform-for";
import { cn } from "@/lib/utils";

/**
 * Diagram, visualisation modes and component breakdown.
 *
 * One client component so that selecting a symbol in the drawing, choosing a
 * mode and reading a component are all the same kind of action. The parameter
 * values live in `CircuitStateProvider`, so the numbers on the drawing follow
 * the sliders in the section below without either component owning the maths.
 *
 * The list is the accessible control: real buttons, real focus order. The
 * symbols are an equivalent shortcut for pointer users. Selecting nothing is a
 * valid state and is what the page opens in, so no component detail is invented
 * before the student asks for one.
 */

const VOLTAGE_NOTE =
  "Potential difference is measured between two points and is not a substance that flows. These generic model badges show calculated values, not signed terminal polarity; use the experiment-specific polarity marks when provided.";

const RESISTANCE_NOTE =
  "Resistance is the opposition to current. Change a resistance and the currents and the voltage drops change together — the supply does not change, its division does.";

const ANALYSIS_PARAMETERS = [
  { id: "current", label: "Current", mode: "current" },
  { id: "voltage", label: "Voltage", mode: "voltage" },
  { id: "resistance", label: "Resistance", mode: "resistance" },
  { id: "waveform", label: "Waveform", mode: "waveform" },
  { id: "theorem", label: "Theorem", mode: "principle" },
  { id: "input-output", label: "Input/Output", mode: "input-output" },
] as const;

/** A resistor or load: the parts the resistance view is about. */
function isResistor(part: CircuitComponent): boolean {
  return part.symbol.trim().startsWith("R") || /resistor|load/i.test(part.name);
}

/**
 * The parts of the drawing a parameter points at.
 *
 * Choosing a parameter has to light something up — the page says so under the
 * selector — so every mode names its own parts rather than falling back to an
 * empty list. Current is a property of the whole loop, voltage of every part
 * except an ideal meter, resistance of the resistors, input/output of the two
 * verified paths. The two list modes follow whichever row the pointer is on.
 */
function highlightedParts(
  circuit: Circuit,
  mode: VisualModeId | null,
  focusedPart: string | null,
): string[] {
  const ids = circuit.components.map((part) => part.id);

  if (mode === "current") return circuit.diagram.showsCurrent ? ids : [];
  if (mode === "principle") return ids;
  if (mode === "voltage") {
    // An ideal meter drops no voltage, so it is not part of this view.
    return circuit.components
      .filter((part) => !/meter/i.test(part.name))
      .map((part) => part.id);
  }
  if (mode === "resistance") {
    const resistors = circuit.components.filter(isResistor);
    return focusedPart && resistors.some((part) => part.id === focusedPart)
      ? [focusedPart]
      : resistors.map((part) => part.id);
  }
  if (mode === "input-output") {
    const paths = circuit.visuals.inputOutput;
    if (!paths) return [];
    const members = [...paths.inputParts, ...paths.outputParts];
    return focusedPart && members.includes(focusedPart) ? [focusedPart] : members;
  }
  if (mode === "behaviour") return focusedPart ? [focusedPart] : [];
  return [];
}

function ModePanel({ circuit }: { circuit: Circuit }) {
  const { mode, values, outcome, focusedPart, setFocusedPart } = useCircuitState();
  if (!mode) return null;

  const definition = visualMode(mode);

  if (mode === "behaviour") {
    return (
      <div className="flex flex-col gap-2.5">
        <p className="text-xs leading-5 text-ink-soft">{definition.summary}</p>
        <ul className="flex flex-col gap-1.5">
          {circuit.visuals.behaviour.map((note) => {
            const part = circuit.components.find((item) => item.id === note.partId);
            const active = focusedPart === note.partId;

            return (
              <li key={note.partId}>
                <button
                  type="button"
                  aria-pressed={active}
                  onMouseEnter={() => setFocusedPart(note.partId)}
                  onMouseLeave={() => setFocusedPart(null)}
                  onFocus={() => setFocusedPart(note.partId)}
                  onBlur={() => setFocusedPart(null)}
                  onClick={() => setFocusedPart(active ? null : note.partId)}
                  className={cn(
                    "flex w-full flex-col gap-1 rounded-xl border px-3 py-2 text-left transition-colors duration-200",
                    active
                      ? "border-accent/45 bg-accent-soft"
                      : "border-line bg-panel hover:border-accent/35 hover:bg-surface-2",
                  )}
                >
                  <span className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-[12px] font-medium text-ink">
                      {part?.symbol ?? note.partId}
                    </span>
                    <span className="rounded-full border border-teal/35 bg-teal-soft px-2 py-0.5 font-mono text-[10px] text-teal-strong">
                      {note.state}
                    </span>
                  </span>
                  <span className="text-xs leading-5 text-ink-soft">{note.detail}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-[11px] leading-5 text-ink-muted">
          Hover or focus a row to point at the symbol in the drawing.
        </p>
      </div>
    );
  }

  if (mode === "waveform") {
    const spec = circuit.visuals.waveform;
    if (!spec) {
      return (
        <p className="text-xs leading-5 text-ink-soft">
          This circuit has no verified waveform model, so no trace is drawn. Its diagram
          and working principle remain available without implying a waveform that was not
          specified.
        </p>
      );
    }

    const waveform = waveformFor(
      spec.kind,
      values,
      outcome,
      circuit.visuals.response?.kind,
    );

    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            {spec.inputLabel} → {spec.outputLabel}
          </p>
          <span className="font-mono text-[10px] text-ink-muted">
            {waveform ? `${waveform.traces.length} traces` : "no trace"}
          </span>
        </div>

        {waveform ? (
          <div className="rounded-xl border border-line bg-panel px-2 py-3 sm:px-3">
            <WaveformPlot waveform={waveform} />
          </div>
        ) : (
          <p className="rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-xs leading-5 text-ink-soft">
            No waveform is drawn for these values: the trace needs a positive
            amplitude and frequency, and the current settings do not describe one.
          </p>
        )}

        <p className="text-xs leading-5 text-ink-soft">{spec.note}</p>
        {waveform?.note && (
          <p className="text-xs leading-5 text-ink-muted">{waveform.note}</p>
        )}
      </div>
    );
  }

  if (mode === "response") {
    const spec = circuit.visuals.response;
    if (!spec) return null;

    const cutoff = outputValue(outcome, "f_c");

    return (
      <div className="flex flex-col gap-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          Gain against frequency
        </p>

        {cutoff && cutoff > 0 ? (
          <div className="rounded-xl border border-line bg-panel px-2 py-3 sm:px-3">
            <ResponsePlot
              sweep={firstOrderResponse({ cutoff, kind: spec.kind })}
              cutoff={cutoff}
              kind={spec.kind}
            />
          </div>
        ) : (
          <p className="rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-xs leading-5 text-ink-soft">
            The response needs a positive cutoff frequency, which these values do
            not produce.
          </p>
        )}

        <p className="text-xs leading-5 text-ink-soft">{spec.note}</p>
      </div>
    );
  }

  if (mode === "principle") {
    return (
      <div className="flex flex-col gap-2.5">
        <p className="text-xs leading-5 text-ink-soft">{definition.summary}</p>
        <ul className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3">
          {circuit.formulas.map((formula) => (
            <li key={formula.expression}>
              <code className="font-mono text-xs font-medium text-ink">
                {formula.expression}
              </code>
              <p className="mt-0.5 text-xs leading-5 text-ink-soft">{formula.caption}</p>
            </li>
          ))}
        </ul>
        <ol className="flex flex-col gap-2">
          {circuit.working.map((step, index) => (
            <li key={step.title} className="flex gap-2.5">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-accent-soft font-mono text-[10px] font-medium text-accent-strong">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-medium leading-5 text-ink">{step.title}</p>
                <p className="text-xs leading-5 text-ink-soft">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (mode === "input-output") {
    const spec = circuit.visuals.inputOutput;
    if (!spec) {
      return (
        <p className="text-xs leading-5 text-ink-soft">
          This circuit has no verified input/output path annotation. No terminals or
          connections are inferred from the drawing.
        </p>
      );
    }

    return (
      <div className="flex flex-col gap-3">
        <p className="text-xs leading-5 text-ink-soft">{spec.note}</p>
        {[
          { label: "Input path", partIds: spec.inputParts, terminal: spec.inputLabel },
          { label: "Output path", partIds: spec.outputParts, terminal: spec.outputLabel },
        ].map((path) => (
          <div key={path.label} className="rounded-lg border border-line bg-panel p-3">
            <p className="lr-label">{path.label}</p>
            <p className="mt-1 text-xs font-medium text-ink">{path.terminal}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {path.partIds.map((partId) => {
                const part = circuit.components.find((component) => component.id === partId);
                if (!part) return null;
                const active = focusedPart === partId;

                return (
                  <li key={partId}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onMouseEnter={() => setFocusedPart(partId)}
                      onMouseLeave={() => setFocusedPart(null)}
                      onFocus={() => setFocusedPart(partId)}
                      onBlur={() => setFocusedPart(null)}
                      onClick={() => setFocusedPart(active ? null : partId)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 font-mono text-[10px] transition-colors",
                        active
                          ? "border-accent/45 bg-accent-soft text-accent-strong"
                          : "border-line-strong bg-surface-2 text-ink-soft hover:border-accent/40",
                      )}
                    >
                      {part.symbol} · {part.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <p className="text-[11px] leading-5 text-ink-muted">
          Focus or select a part to highlight it in the schematic.
        </p>
      </div>
    );
  }

  if (mode === "resistance") {
    const resistors = circuit.components.filter(isResistor);

    return (
      <div className="flex flex-col gap-2.5">
        <p className="text-xs leading-5 text-ink-soft">{RESISTANCE_NOTE}</p>
        {resistors.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {resistors.map((part) => {
              const active = focusedPart === part.id;
              const value = circuit.explore?.fields.find(
                (field) => field.symbol === part.symbol,
              );
              const measuredValue = value ? values[value.key] : undefined;
              const measured =
                value && measuredValue !== undefined
                  ? `${measuredValue} ${value.unit}`
                  : undefined;

              return (
                <li key={part.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onMouseEnter={() => setFocusedPart(part.id)}
                    onMouseLeave={() => setFocusedPart(null)}
                    onFocus={() => setFocusedPart(part.id)}
                    onBlur={() => setFocusedPart(null)}
                    onClick={() => setFocusedPart(active ? null : part.id)}
                    className={cn(
                      "flex w-full flex-col gap-0.5 rounded-lg border px-3 py-2 text-left transition-colors",
                      active
                        ? "border-accent/45 bg-accent-soft"
                        : "border-line bg-panel hover:border-accent/35",
                    )}
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-mono text-xs font-medium text-ink">
                        {part.symbol} · {part.name}
                      </span>
                      {measured && (
                        <span className="font-mono text-[11px] text-warn-ink">{measured}</span>
                      )}
                    </span>
                    <span className="text-xs leading-5 text-ink-soft">{part.here}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs leading-5 text-ink-soft">
            No resistor is specified in this circuit model.
          </p>
        )}
      </div>
    );
  }

  // current, voltage, resistance
  const note =
    mode === "current"
      ? circuit.visuals.currentNote
      : mode === "voltage"
        ? VOLTAGE_NOTE
        : RESISTANCE_NOTE;

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-xs leading-5 text-ink-soft">{note}</p>
      {mode === "current" && (
        <p className="rounded-lg border border-accent/25 bg-accent-soft px-3 py-2 text-[11px] leading-5 text-ink-soft">
          {circuit.diagram.showsCurrent ? (
            <>
              The dashed arrows show <strong className="font-semibold text-ink">conventional
              current</strong>, from the positive terminal. They show direction, not a
              simulation of charge motion; electrons drift the other way.
            </>
          ) : (
            <>
              This schematic has multiple or signal-dependent current paths, so it does
              not draw a single closed-loop arrow. The notes above describe the current
              paths without implying one direction for all conditions.
            </>
          )}
        </p>
      )}
    </div>
  );
}

export function CircuitWorkbench({ circuit }: { circuit: Circuit }) {
  const { mode, setMode, probeValues, focusedPart } = useCircuitState();

  // Catalogue order, not alphabetical: the modes are listed in the order a
  // student meets them, and only the ones this circuit can honestly show.
  const modes = useMemo(
    () =>
      VISUAL_MODES.filter(
        (entry) =>
          circuit.visuals.modes.includes(entry.id) &&
          !ANALYSIS_PARAMETERS.some((parameter) => parameter.mode === entry.id),
      ),
    [circuit.visuals.modes],
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = circuit.components.find((part) => part.id === selectedId) ?? null;

  const highlight = highlightedParts(circuit, mode, focusedPart);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
      <Card>
        <CardHeader>
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle>Circuit diagram</CardTitle>
            <p className="text-xs leading-5 text-ink-soft">{circuit.diagram.caption}</p>
          </div>
          <Badge tone="neutral">{modes.length} views</Badge>
        </CardHeader>

        <CardBody className="flex flex-col gap-3">
          <div role="group" aria-label="Circuit analysis parameter" className="flex flex-wrap gap-1.5">
            {ANALYSIS_PARAMETERS.map((parameter) => {
              const active = mode === parameter.mode;
              return (
                <button
                  key={parameter.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMode(parameter.mode as VisualModeId)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] transition-colors duration-200",
                    active
                      ? "border-accent-solid bg-accent-solid text-white"
                      : "border-line-strong bg-panel text-ink-soft hover:border-accent/45 hover:text-accent-strong",
                  )}
                >
                  {parameter.label}
                </button>
              );
            })}
          </div>
          {modes.length > 0 && (
            <div
              role="group"
              aria-label="Additional circuit views"
              className="flex flex-wrap gap-1.5 border-t border-line pt-3"
            >
              {modes.map((entry) => {
                const active = mode === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMode(entry.id)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] transition-colors duration-200",
                      active
                        ? "border-accent-solid bg-accent-solid text-white"
                        : "border-line-strong bg-panel text-ink-soft hover:border-accent/45 hover:text-accent-strong",
                    )}
                  >
                    {entry.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="rounded-xl border border-line bg-surface-2 px-2 py-3 sm:px-4">
            <CircuitDiagram
              slug={circuit.slug}
              selectedId={selectedId}
              onSelect={setSelectedId}
              showCurrent={mode === "current" && circuit.diagram.showsCurrent}
              currentSupported={circuit.diagram.showsCurrent}
              mode={mode}
              values={probeValues}
              highlight={highlight}
            />
          </div>

          <p className="text-[11px] leading-5 text-ink-muted">
            Solver values are ideal-model calculations from the displayed settings, not
            laboratory observations or a substitute for the experiment record&apos;s
            component specifications.
          </p>

          {circuit.diagram.note && (
            <p className="flex items-start gap-2 text-xs leading-5 text-ink-muted">
              <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              <span>{circuit.diagram.note}</span>
            </p>
          )}

          <div aria-live="polite" className="min-h-0">
            {mode ? (
              <div className="rounded-xl border border-line bg-surface-2 px-3 py-3">
                <div className="mb-2 flex items-center gap-2">
                  <Sigma aria-hidden="true" className="size-3.5 text-teal-strong" />
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                    {visualMode(mode).label}
                  </p>
                </div>
                <ModePanel circuit={circuit} />
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-line-strong bg-panel/60 px-4 py-3 text-xs leading-5 text-ink-muted">
                Choose an analysis parameter above to highlight the schematic and read
                the circuit-specific explanation. Extra component and response views
                remain available where the model supports them.
              </p>
            )}
          </div>

          <p className="flex items-start gap-2 text-xs leading-5 text-ink-muted">
            <MousePointerClick aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>Select a symbol in the drawing, or a component below, to read what it does here.</span>
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle>Components</CardTitle>
            <p className="text-xs leading-5 text-ink-soft">
              {circuit.components.length} parts in this circuit
            </p>
          </div>
        </CardHeader>

        <CardBody className="flex flex-col gap-4">
          <ul className="flex flex-col gap-1.5">
            {circuit.components.map((part) => {
              const active = part.id === selectedId;

              return (
                <li key={part.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(active ? null : part.id)}
                    className={cn(
                      "flex w-full items-baseline gap-3 rounded-xl border px-3 py-2.5 text-left transition-[background-color,border-color,color] duration-200",
                      active
                        ? "border-accent/45 bg-accent-soft"
                        : "border-line bg-panel hover:border-accent/35 hover:bg-surface-2",
                    )}
                  >
                    <span
                      className={cn(
                        "w-14 shrink-0 font-mono text-[12px] font-medium",
                        active ? "text-accent-strong" : "text-ink",
                      )}
                    >
                      {part.symbol}
                    </span>
                    <span className="min-w-0 flex-1 text-[13px] leading-5 text-ink-soft">
                      {part.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {selected ? (
            <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">{selected.symbol}</Badge>
                <h3 className="text-sm font-semibold tracking-tight text-ink">
                  {selected.name}
                </h3>
              </div>

              <dl className="flex flex-col gap-2.5 text-[13px] leading-6">
                <div>
                  <dt className="lr-label">Function</dt>
                  <dd className="mt-0.5 text-ink-soft">{selected.role}</dd>
                </div>
                <div>
                  <dt className="lr-label">Characteristic</dt>
                  <dd className="mt-0.5 text-ink-soft">{selected.characteristic}</dd>
                </div>
                <div>
                  <dt className="lr-label">In this circuit</dt>
                  <dd className="mt-0.5 text-ink-soft">{selected.here}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line-strong bg-panel/60 px-4 py-3.5 text-xs leading-5 text-ink-muted">
              Nothing selected. Pick a component to see its function, its important
              characteristic and the role it plays in this particular circuit.
            </p>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
