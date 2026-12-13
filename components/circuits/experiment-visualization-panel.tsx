"use client";

import { useMemo, useState } from "react";
import { Activity, FlaskConical, Sigma } from "lucide-react";

import { CharacteristicPlot } from "@/components/circuits/characteristic-plot";
import { CroPlot } from "@/components/circuits/cro-plot";
import { Badge } from "@/components/ui/badge";
import {
  defaultVisualizationValues,
  experimentVisualization,
  type VisualizationSource,
} from "@/lib/experiments/experiment-visuals";

/**
 * The visualisation an experiment actually supports, with its parameters.
 *
 * This is what the Waveform option shows. It is deliberately explicit about
 * where its data comes from, because a plot of a sine wave on a page that also
 * talks about oscilloscopes is very easy to mistake for a recorded trace:
 *
 * - every panel carries a THEORETICAL badge,
 * - the model's idealisations are printed under the plot rather than hidden,
 * - and nothing on this panel is ever labelled as a measurement.
 *
 * A student's own readings are EXPERIMENTAL data and live in the observation
 * table, which ships empty. They are never merged into these plots.
 */

const SOURCE_LABEL: Record<VisualizationSource, string> = {
  theoretical: "Theoretical model",
  reference: "Reference source",
  experimental: "Experimental data",
};

const SOURCE_DETAIL: Record<VisualizationSource, string> = {
  theoretical:
    "Generated from the equations shown beside each plot. These are not CRO readings and contain no observation.",
  reference: "Taken from an external technical source, attributed in place.",
  experimental: "Your own measured readings.",
};

function ParameterControl({
  label,
  symbol,
  unit,
  min,
  max,
  step,
  value,
  hint,
  onChange,
}: {
  label: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  value: number;
  hint?: string;
  onChange: (next: number) => void;
}) {
  const id = `visual-${symbol.replace(/[^a-zA-Z0-9]/g, "")}-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[11px] font-medium text-ink">
          {label} <span className="font-mono text-ink-muted">{symbol}</span>
        </label>
        <span className="font-mono text-[11px] text-ink">
          {value} {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-2 accent-accent-strong"
      />
      {hint && (
        <p id={`${id}-hint`} className="text-[10px] leading-4 text-ink-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function ExperimentVisualizationPanel({
  slug,
  configurationId,
}: {
  slug: string;
  configurationId?: string;
}) {
  const [values, setValues] = useState<Record<string, number>>(() =>
    defaultVisualizationValues(slug),
  );

  const visualization = useMemo(
    () => experimentVisualization(slug, values, configurationId),
    [slug, values, configurationId],
  );

  const source = visualization.source;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={source === "theoretical" ? "accent" : source === "reference" ? "teal" : "warn"}>
          {SOURCE_LABEL[source]}
        </Badge>
        <span className="text-[11px] leading-5 text-ink-soft">{SOURCE_DETAIL[source]}</span>
      </div>

      {visualization.noVisualization ? (
        <div className="rounded-xl border border-dashed border-line-strong bg-surface-2 px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-ink">
            <FlaskConical aria-hidden="true" className="size-3.5" />
            No waveform or characteristic graph applies
          </p>
          <p className="mt-1 text-xs leading-5 text-ink-soft">{visualization.noVisualization}</p>
        </div>
      ) : (
        <>
          <p className="text-xs leading-5 text-ink-soft">{visualization.summary}</p>

          {visualization.parameters.length > 0 && (
            <div className="rounded-xl border border-line bg-panel p-3">
              <p className="lr-label flex items-center gap-1.5">
                <Sigma aria-hidden="true" className="size-3.5" />
                Model parameters
              </p>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                {visualization.parameters.map((parameter) => (
                  <ParameterControl
                    key={parameter.key}
                    label={parameter.label}
                    symbol={parameter.symbol}
                    unit={parameter.unit}
                    min={parameter.min}
                    max={parameter.max}
                    step={parameter.step}
                    value={values[parameter.key] ?? parameter.defaultValue}
                    {...(parameter.hint ? { hint: parameter.hint } : {})}
                    onChange={(next) =>
                      setValues((current) => ({ ...current, [parameter.key]: next }))
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {visualization.capture && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-line bg-panel p-3">
              <p className="lr-label flex items-center gap-1.5">
                <Activity aria-hidden="true" className="size-3.5" />
                CRO view — channel 1 and channel 2
              </p>
              <CroPlot capture={visualization.capture} />
              <dl className="grid gap-1.5 text-[11px] leading-5 sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-ink">Amplitude</dt>
                  <dd className="text-ink-soft">{visualization.capture.amplitude}</dd>
                </div>
                {visualization.capture.frequency !== undefined && (
                  <div>
                    <dt className="font-medium text-ink">Frequency</dt>
                    <dd className="text-ink-soft">{visualization.capture.frequency} Hz</dd>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <dt className="font-medium text-ink">Phase relationship</dt>
                  <dd className="text-ink-soft">{visualization.capture.phase}</dd>
                </div>
              </dl>
              <p className="text-[11px] leading-5 text-ink-soft">{visualization.capture.note}</p>
            </div>
          )}

          {visualization.cro && (
            <div className="rounded-xl border border-line bg-surface-2 p-3">
              <p className="text-xs font-medium text-ink">Where the probes go</p>
              <ul className="mt-1.5 flex flex-col gap-1">
                {visualization.cro.probes.map((probe) => (
                  <li key={probe.channel} className="text-[11px] leading-5 text-ink-soft">
                    <span className="font-mono font-medium text-ink">{probe.channel}</span>{" "}
                    {probe.point}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] leading-5 text-ink-soft">
                <span className="font-medium text-ink">Ground: </span>
                {visualization.cro.ground}
              </p>
              <p className="mt-1.5 text-[11px] leading-5 text-ink-muted">
                {visualization.cro.modelNote}
              </p>
            </div>
          )}

          {visualization.graphs.map((graph) => (
            <div key={graph.id} className="rounded-xl border border-line bg-panel p-3">
              <CharacteristicPlot graph={graph} />
            </div>
          ))}

          {visualization.assumptions.length > 0 && (
            <div className="rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-3">
              <p className="text-[11px] font-medium text-warn-ink">Model assumptions</p>
              <ul className="mt-1 flex list-disc flex-col gap-1 pl-4">
                {visualization.assumptions.map((assumption) => (
                  <li key={assumption} className="text-[11px] leading-5 text-ink-soft">
                    {assumption}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
