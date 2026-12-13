"use client";

import { useState } from "react";
import { ExperimentVisualizationPanel } from "@/components/circuits/experiment-visualization-panel";
import { Badge } from "@/components/ui/badge";
import type {
  CircuitElement,
  CircuitPathStep,
  CircuitVoltageReference,
  ExperimentCircuitAnalysis,
  ExperimentCircuitScene,
} from "@/lib/experiments/types";
import { cn } from "@/lib/utils";

const MODES = [
  { id: "current", label: "Current" },
  { id: "voltage", label: "Voltage" },
  { id: "resistance", label: "Resistance" },
  { id: "waveform", label: "Waveform" },
  { id: "theorem", label: "Theorem" },
  { id: "input-output", label: "Input/Output" },
] as const;

type AnalysisMode = (typeof MODES)[number]["id"];

function basisLabel(basis: CircuitElement["valueBasis"]) {
  if (basis === "apparatus-nominal") return "nominal";
  if (basis === "procedure-setting") return "procedure setting";
  if (basis === "illustrative-derived") return "illustrative calculation";
  return "";
}

function pointFor(scene: ExperimentCircuitScene, nodeId: string) {
  return scene.nodes.find((node) => node.id === nodeId);
}

function elementNames(scene: ExperimentCircuitScene, ids: readonly string[]) {
  return ids.map((id) => {
    const element = scene.elements.find((item) => item.id === id);
    return element?.label ?? id;
  });
}

function FlowArrow({
  step,
  element,
  scene,
}: {
  step: CircuitPathStep;
  element: CircuitElement;
  scene: ExperimentCircuitScene;
}) {
  const first = pointFor(scene, step.direction === "forward" ? element.from : element.to);
  const last = pointFor(scene, step.direction === "forward" ? element.to : element.from);
  if (!first || !last) return null;

  const x = first.x + (last.x - first.x) * 0.62;
  const y = first.y + (last.y - first.y) * 0.62;
  const angle = (Math.atan2(last.y - first.y, last.x - first.x) * 180) / Math.PI;

  return (
    <g className="text-accent" aria-hidden="true">
      <path
        d={`M${first.x} ${first.y} L${last.x} ${last.y}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeDasharray="7 9"
        strokeLinecap="round"
        className="lr-flow"
      />
      <path
        d="M-6 -4 L7 0 L-6 4 Z"
        transform={`translate(${x} ${y}) rotate(${angle})`}
        fill="currentColor"
      />
    </g>
  );
}

function ElementSymbol({
  element,
  scene,
  mode,
}: {
  element: CircuitElement;
  scene: ExperimentCircuitScene;
  mode: AnalysisMode;
}) {
  const from = pointFor(scene, element.from);
  const to = pointFor(scene, element.to);
  if (!from || !to) return null;

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const x = (from.x + to.x) / 2;
  const y = (from.y + to.y) / 2;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const isResistance = scene.resistanceComponents.includes(element.id);
  const isInput = scene.inputComponents.includes(element.id);
  const isOutput = scene.outputComponents.includes(element.id);
  const highlighted =
    (mode === "resistance" && isResistance) ||
    (mode === "input-output" && (isInput || isOutput));
  const tone =
    mode === "resistance" && isResistance
      ? "text-warn"
      : mode === "input-output" && isInput
        ? "text-accent-bright"
        : mode === "input-output" && isOutput
          ? "text-teal"
          : "text-ink";
  const valueBasis = basisLabel(element.valueBasis);

  return (
    <g
      className={cn(tone, highlighted && "drop-shadow-sm")}
      aria-label={`${element.label ?? element.id}${element.value ? `, ${element.value}` : ""}`}
    >
      <g transform={`translate(${x} ${y}) rotate(${angle})`}>
        {element.type === "resistor" || element.type === "load" ? (
          <rect
            x={-23}
            y={-9}
            width={46}
            height={18}
            rx={2}
            fill="var(--color-panel)"
            stroke="currentColor"
            strokeWidth={highlighted ? 2.8 : 1.7}
          />
        ) : element.type === "voltage-source" || element.type === "current-source" ? (
          <circle
            r={18}
            fill="var(--color-panel)"
            stroke="currentColor"
            strokeWidth={highlighted ? 2.8 : 1.7}
          />
        ) : element.type === "voltmeter" || element.type === "ammeter" || element.type === "ohmmeter" ? (
          <circle
            r={17}
            fill="var(--color-panel)"
            stroke="currentColor"
            strokeWidth={highlighted ? 2.8 : 1.7}
          />
        ) : null}
        {element.type === "voltage-source" && (
          <>
            <text x={-8} y={4} textAnchor="middle" fontSize={12} fill="currentColor">+</text>
            <text x={8} y={4} textAnchor="middle" fontSize={12} fill="currentColor">−</text>
          </>
        )}
        {element.type === "current-source" && (
          <path
            d="M-9 0 L8 0 M3 -5 L8 0 L3 5"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {element.type === "ammeter" && (
          <text x={0} y={4} textAnchor="middle" fontSize={10} fill="currentColor">A</text>
        )}
        {element.type === "voltmeter" && (
          <text x={0} y={4} textAnchor="middle" fontSize={10} fill="currentColor">V</text>
        )}
        {element.type === "ohmmeter" && (
          <text x={0} y={4} textAnchor="middle" fontSize={11} fill="currentColor">Ω</text>
        )}
      </g>
      {element.label && (
        <text
          x={horizontal ? x : x + 31}
          y={horizontal ? y - 16 : y + 3}
          textAnchor={horizontal ? "middle" : "start"}
          fontSize={12}
          fontWeight={600}
          fill="currentColor"
        >
          {element.label}
        </text>
      )}
      {element.value && (
        <text
          x={horizontal ? x : x + 31}
          y={horizontal ? y + 30 : y + 14}
          textAnchor={horizontal ? "middle" : "start"}
          fontSize={10}
          fill="currentColor"
        >
          {element.value}
        </text>
      )}
      {valueBasis && element.value && (
        <text
          x={horizontal ? x : x + 31}
          y={horizontal ? y + 41 : y + 24}
          textAnchor={horizontal ? "middle" : "start"}
          fontSize={8}
          fill="currentColor"
          opacity={0.78}
        >
          {valueBasis}
        </text>
      )}
    </g>
  );
}

function PolarityMark({
  reference,
  scene,
}: {
  reference: CircuitVoltageReference;
  scene: ExperimentCircuitScene;
}) {
  const positive = pointFor(scene, reference.positiveNode);
  const negative = pointFor(scene, reference.negativeNode);
  if (!positive || !negative) return null;

  const mx = (positive.x + negative.x) / 2;
  const my = (positive.y + negative.y) / 2;
  const horizontal = positive.y === negative.y;

  return (
    <g className="text-teal" aria-label={`${reference.label}, positive at ${reference.positiveNode}, negative at ${reference.negativeNode}`}>
      <circle cx={positive.x} cy={positive.y} r={8} fill="var(--color-panel)" stroke="currentColor" strokeWidth={1.4} />
      <text x={positive.x} y={positive.y + 3} textAnchor="middle" fontSize={10} fontWeight={700} fill="currentColor">+</text>
      <circle cx={negative.x} cy={negative.y} r={8} fill="var(--color-panel)" stroke="currentColor" strokeWidth={1.4} />
      <text x={negative.x} y={negative.y + 3} textAnchor="middle" fontSize={10} fontWeight={700} fill="currentColor">−</text>
      <text
        x={mx + (horizontal ? 0 : 19)}
        y={my + (horizontal ? -13 : 0)}
        textAnchor="middle"
        fontSize={10}
        fontWeight={600}
        fill="currentColor"
      >
        {reference.label}{reference.value ? ` = ${reference.value}` : ""}
      </text>
    </g>
  );
}

function CircuitSvg({
  scene,
  mode,
}: {
  scene: ExperimentCircuitScene;
  mode: AnalysisMode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-panel p-2 sm:p-3">
      <svg
        viewBox="0 0 560 300"
        role="img"
        aria-label={`${scene.title} circuit diagram`}
        className="h-auto w-full text-ink"
      >
        <g fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
          {scene.elements.map((element) => {
            const from = pointFor(scene, element.from);
            const to = pointFor(scene, element.to);
            if (!from || !to) return null;
            return (
              <path
                key={element.id}
                d={`M${from.x} ${from.y} L${to.x} ${to.y}`}
                className={cn(
                  element.type === "wire" ? "text-line-strong" : "text-line-strong",
                  mode === "resistance" && scene.resistanceComponents.includes(element.id) && "text-warn",
                  mode === "input-output" && scene.inputComponents.includes(element.id) && "text-accent-bright",
                  mode === "input-output" && scene.outputComponents.includes(element.id) && "text-teal",
                )}
              />
            );
          })}
        </g>
        {scene.elements
          .filter((element) => element.type !== "wire")
          .map((element) => (
            <ElementSymbol key={element.id} element={element} scene={scene} mode={mode} />
          ))}
        {mode === "current" &&
          scene.currentPaths.flatMap((currentPath) =>
            currentPath.steps.map((step, index) => {
              const element = scene.elements.find((item) => item.id === step.elementId);
              return element ? (
                <FlowArrow key={`${currentPath.id}-${index}`} step={step} element={element} scene={scene} />
              ) : null;
            }),
          )}
        {mode === "voltage" &&
          scene.voltageReferences.map((reference) => (
            <PolarityMark key={reference.id} reference={reference} scene={scene} />
          ))}
        {scene.nodes.map((node) => (
          <g key={node.id} className="text-ink">
            <circle cx={node.x} cy={node.y} r={2.8} fill="currentColor" />
            {node.label && (
              <text
                x={node.x}
                y={node.y < 150 ? node.y - 12 : node.y + 17}
                textAnchor="middle"
                fontSize={10}
                fill="currentColor"
              >
                {node.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function ModeExplanation({
  mode,
  scene,
  analysis,
}: {
  mode: AnalysisMode;
  scene: ExperimentCircuitScene;
  analysis: ExperimentCircuitAnalysis;
}) {
  if (mode === "current") {
    return (
      <div>
        <p className="text-sm font-medium text-ink">Conventional current direction</p>
        <p className="mt-1 text-xs leading-5 text-ink-soft">
          {scene.currentPaths.length
            ? "Arrows follow the ordered, connected circuit elements from the stated reference direction; current is charge flow, not voltage."
            : "No current reference is drawn in this configuration. The source is suppressed for the resistance measurement."}
        </p>
        {scene.currentPaths.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {scene.currentPaths.map((item) => (
              <li key={item.id}>
                <Badge tone="accent">{item.label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (mode === "voltage") {
    return (
      <div>
        <p className="text-sm font-medium text-ink">Potential differences</p>
        <p className="mt-1 text-xs leading-5 text-ink-soft">
          Polarity marks identify the positive and negative reference nodes. Voltage is a
          difference between points; it does not flow along the wires.
        </p>
        {scene.voltageReferences.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {scene.voltageReferences.map((item) => (
              <li key={item.id}>
                <Badge tone="teal">
                  {item.label}{item.value ? `: ${item.value}` : ""}
                  {item.valueBasis ? ` (${basisLabel(item.valueBasis)})` : ""}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-ink-muted">No voltage reference is specified for this stage.</p>
        )}
      </div>
    );
  }

  if (mode === "resistance") {
    const parts = scene.elements.filter((item) => scene.resistanceComponents.includes(item.id));
    return (
      <div>
        <p className="text-sm font-medium text-ink">Resistive elements</p>
        <p className="mt-1 text-xs leading-5 text-ink-soft">
          Highlighted resistors limit and divide current. Nominal marked values are distinguished
          from values derived for the illustrative calculation.
        </p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {parts.map((item) => (
            <li key={item.id}>
              <Badge tone="warn">{item.label ?? item.id}{item.value ? `: ${item.value}` : ""}</Badge>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (mode === "waveform") {
    return (
      <div>
        <p className="text-sm font-medium text-ink">Signals against time and device curves</p>
        <p className="mt-1 text-xs leading-5 text-ink-soft">
          The waveform this experiment produces — or the characteristic it measures — is drawn
          below from the model for this configuration, with the parameters you can change beside
          it. The panel states which of those it is.
        </p>
      </div>
    );
  }

  if (mode === "input-output") {
    return (
      <div>
        <p className="text-sm font-medium text-ink">Input and output</p>
        <p className="mt-1 text-xs leading-5 text-ink-soft">{scene.principle}</p>
        <p className="mt-2 text-xs text-ink-muted">
          Input: {elementNames(scene, scene.inputComponents).join(", ") || "none in this measurement stage"}
          {" · "}
          Output: {elementNames(scene, scene.outputComponents).join(", ") || "open terminals A–B"}
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm font-medium text-ink">Working principle</p>
      <p className="mt-1 text-xs leading-5 text-ink-soft">{scene.principle}</p>
      <ul className="mt-2 flex flex-col gap-1">
        {scene.equations.map((equation) => (
          <li key={equation}>
            <code className="font-mono text-xs text-ink">{equation}</code>
          </li>
        ))}
      </ul>
      {analysis.relationship && (
        <p className="mt-2 text-xs leading-5 text-ink-soft">{analysis.relationship}</p>
      )}
    </div>
  );
}

export function ExperimentCircuitAnalysisView({
  title,
  slug,
  analysis,
}: {
  title: string;
  /** The experiment this analysis belongs to; drives the Waveform visualisation. */
  slug?: string;
  analysis: ExperimentCircuitAnalysis;
}) {
  const [sceneId, setSceneId] = useState(analysis.scenes[0]?.id ?? "");
  const [mode, setMode] = useState<AnalysisMode>("theorem");
  const scene =
    analysis.scenes.find((item) => item.id === sceneId) ?? analysis.scenes[0];

  if (!scene) return null;

  return (
    <section aria-label={`${title} interactive circuit analysis`} className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="lr-label">Experiment-specific circuit</p>
        <h3 className="text-base font-semibold text-ink">{title}</h3>
        <p className="text-xs leading-5 text-ink-soft">
          Stages are drawn from this experiment&apos;s stated connections. Select a stage, then a
          parameter to inspect its connected paths and references.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Circuit configuration">
        {analysis.scenes.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={scene.id === item.id}
            onClick={() => setSceneId(item.id)}
            className={cn(
              "min-h-9 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              scene.id === item.id
                ? "border-accent/50 bg-accent-soft text-ink"
                : "border-line bg-panel text-ink-soft hover:bg-surface-2",
            )}
          >
            {item.title}
          </button>
        ))}
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(250px,0.7fr)]">
        <div className="min-w-0">
          <CircuitSvg scene={scene} mode={mode} />
          <p className="mt-2 text-xs leading-5 text-ink-soft">{scene.caption}</p>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3" role="group" aria-label="Circuit analysis parameter">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={mode === item.id}
                onClick={() => setMode(item.id)}
                className={cn(
                  "min-h-9 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors",
                  mode === item.id
                    ? "border-accent/50 bg-accent-soft text-ink"
                    : "border-line bg-panel text-ink-soft hover:bg-surface-2",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="min-h-28 rounded-xl border border-line bg-surface-2 p-3">
            <ModeExplanation mode={mode} scene={scene} analysis={analysis} />
          </div>
        </div>
      </div>

      {mode === "waveform" && slug && (
        <section
          aria-label={`${title} visualisation`}
          className="min-w-0 rounded-xl border border-line bg-surface-2 p-3 sm:p-4"
        >
          <ExperimentVisualizationPanel slug={slug} configurationId={scene.id} />
        </section>
      )}

      <p className="rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-xs leading-5 text-ink-soft">
        {analysis.accuracyNote}
      </p>
    </section>
  );
}
