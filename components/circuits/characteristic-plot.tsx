"use client";

import { useId, useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";

import { formatEngineering } from "@/lib/calc/format";
import type {
  CharacteristicCurve,
  CharacteristicGraph,
} from "@/lib/experiments/characteristic";
import { cn } from "@/lib/utils";

/**
 * A device characteristic drawn from a model.
 *
 * Hand-drawn SVG for the same reason as the rest of the module: no chart
 * library, no canvas, no animation loop — a fixed number of points drawn once.
 *
 * Two things this plot must do that a picture cannot:
 *
 * 1. Say what its axes are. The units come from the graph object, so a curve
 *    cannot be drawn without a labelled x and y axis.
 * 2. Let the student read a value. Moving the pointer drops a rule at that
 *    voltage and reports every curve's current there, which is the reading a
 *    bench measurement would produce.
 */

const WIDTH = 560;
const HEIGHT = 268;
const PAD = { left: 84, right: 16, top: 14, bottom: 44 };

/** Five x ticks and four y ticks: enough to read, few enough to stay legible. */
const X_TICKS = 5;
const Y_TICKS = 4;

const CURVE_TONES = ["text-teal", "text-accent", "text-warn", "text-accent-bright"] as const;

function niceTick(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function nearestIndex(points: readonly { x: number }[], target: number): number {
  let best = 0;
  let bestDistance = Infinity;
  for (let index = 0; index < points.length; index += 1) {
    const distance = Math.abs(points[index].x - target);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return best;
}

export function CharacteristicPlot({ graph }: { graph: CharacteristicGraph }) {
  const titleId = useId();
  const [inspectX, setInspectX] = useState<number | null>(null);

  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;

  const { xAxis, yAxis } = graph;
  const x = (value: number) =>
    PAD.left + ((value - xAxis.min) / (xAxis.max - xAxis.min)) * plotWidth;
  const y = (value: number) =>
    PAD.top + ((yAxis.max - value) / (yAxis.max - yAxis.min)) * plotHeight;

  const xStep = (xAxis.max - xAxis.min) / X_TICKS;
  const yStep = (yAxis.max - yAxis.min) / Y_TICKS;

  const readouts = useMemo(() => {
    if (inspectX === null) return [];
    return graph.curves.map((curve: CharacteristicCurve) => {
      const index = nearestIndex(curve.points, inspectX);
      const point = curve.points[index];
      return { label: curve.label, x: point?.x ?? 0, y: point?.y ?? 0 };
    });
  }, [graph.curves, inspectX]);

  function handlePointer(event: ReactPointerEvent<SVGSVGElement>) {
    // The SVG is scaled by CSS, so the pointer has to be mapped back through the
    // viewBox before it can be turned into an axis value.
    const bounds = event.currentTarget.getBoundingClientRect();
    const svgX = ((event.clientX - bounds.left) / bounds.width) * WIDTH;
    const value =
      xAxis.min + ((svgX - PAD.left) / plotWidth) * (xAxis.max - xAxis.min);
    setInspectX(Math.min(xAxis.max, Math.max(xAxis.min, value)));
  }

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm font-medium text-ink">{graph.title}</figcaption>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby={titleId}
        aria-label={`${graph.title}. Horizontal axis ${xAxis.label} in ${xAxis.unit}, vertical axis ${yAxis.label} in ${yAxis.unit}.`}
        className="lr-plot h-auto w-full cursor-crosshair touch-pan-y"
        onPointerMove={handlePointer}
        onPointerLeave={() => setInspectX(null)}
      >
        <title id={titleId}>{graph.title}</title>

        {/* Named regions, drawn behind the curves. */}
        {graph.regions.map((region) => {
          const from = region.x?.[0] ?? xAxis.min;
          const to = region.x?.[1] ?? xAxis.max;
          const top = region.y?.[1] ?? yAxis.max;
          const bottom = region.y?.[0] ?? yAxis.min;
          return (
            <rect
              key={region.label}
              x={x(from)}
              y={y(top)}
              width={Math.max(0, x(to) - x(from))}
              height={Math.max(0, y(bottom) - y(top))}
              className="text-surface-2"
              fill="currentColor"
              opacity={0.9}
            />
          );
        })}

        {/* Grid and ticks. */}
        {Array.from({ length: X_TICKS + 1 }, (_, index) => {
          const value = niceTick(xAxis.min + index * xStep, xStep);
          return (
            <g key={`x-${index}`}>
              <line
                x1={x(value)}
                y1={PAD.top}
                x2={x(value)}
                y2={PAD.top + plotHeight}
                stroke="currentColor"
                strokeWidth={0.6}
                className="text-line"
              />
              <text
                x={x(value)}
                y={HEIGHT - 26}
                textAnchor="middle"
                fontSize={11}
                className="font-mono text-ink-muted"
                fill="currentColor"
              >
                {Number.isInteger(value) ? value : value.toFixed(2)}
              </text>
            </g>
          );
        })}
        {Array.from({ length: Y_TICKS + 1 }, (_, index) => {
          const value = niceTick(yAxis.min + index * yStep, yStep);
          return (
            <g key={`y-${index}`}>
              <line
                x1={PAD.left}
                y1={y(value)}
                x2={WIDTH - PAD.right}
                y2={y(value)}
                stroke="currentColor"
                strokeWidth={0.6}
                className="text-line"
              />
              <text
                x={PAD.left - 6}
                y={y(value) + 4}
                textAnchor="end"
                fontSize={11}
                className="font-mono text-ink-muted"
                fill="currentColor"
              >
                {Number.isInteger(value) ? value : value.toFixed(1)}
              </text>
            </g>
          );
        })}

        <line
          x1={PAD.left}
          y1={PAD.top}
          x2={PAD.left}
          y2={PAD.top + plotHeight}
          stroke="currentColor"
          strokeWidth={1}
          className="text-line-strong"
        />
        <line
          x1={PAD.left}
          y1={PAD.top + plotHeight}
          x2={WIDTH - PAD.right}
          y2={PAD.top + plotHeight}
          stroke="currentColor"
          strokeWidth={1}
          className="text-line-strong"
        />

        <text
          x={PAD.left + plotWidth / 2}
          y={HEIGHT - 6}
          textAnchor="middle"
          fontSize={12}
          className="text-ink-soft"
          fill="currentColor"
        >
          {xAxis.label} [{xAxis.unit}]
        </text>
        <text
          x={14}
          y={PAD.top + plotHeight / 2}
          textAnchor="middle"
          fontSize={12}
          transform={`rotate(-90 14 ${PAD.top + plotHeight / 2})`}
          className="text-ink-soft"
          fill="currentColor"
        >
          {yAxis.label} [{yAxis.unit}]
        </text>

        {/* The curves. */}
        {graph.curves.map((curve, index) => (
          <polyline
            key={curve.label}
            points={curve.points
              .map((point) => `${x(point.x).toFixed(2)},${y(point.y).toFixed(2)}`)
              .join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            className={CURVE_TONES[index % CURVE_TONES.length]}
            data-curve={curve.label}
          />
        ))}

        {/* Inspection rule and markers. */}
        {inspectX !== null && (
          <g>
            <line
              x1={x(inspectX)}
              y1={PAD.top}
              x2={x(inspectX)}
              y2={PAD.top + plotHeight}
              stroke="currentColor"
              strokeWidth={1}
              strokeDasharray="4 4"
              className="text-ink-muted"
            />
            {readouts.map((readout, index) => (
              <circle
                key={readout.label}
                cx={x(readout.x)}
                cy={y(readout.y)}
                r={3.2}
                fill="currentColor"
                className={CURVE_TONES[index % CURVE_TONES.length]}
              />
            ))}
          </g>
        )}
      </svg>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink-soft">
        {graph.curves.map((curve, index) => (
          <li key={curve.label} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn(
                "h-0.5 w-4 rounded-full",
                index % CURVE_TONES.length === 0
                  ? "bg-teal"
                  : index % CURVE_TONES.length === 1
                    ? "bg-accent"
                    : index % CURVE_TONES.length === 2
                      ? "bg-warn"
                      : "bg-accent-bright",
              )}
            />
            <span className="font-mono">{curve.label}</span>
          </li>
        ))}
      </ul>

      <div aria-live="polite" className="min-h-6 rounded-lg border border-line bg-surface-2 px-3 py-1.5">
        {inspectX === null ? (
          <p className="text-[11px] text-ink-muted">
            Move the pointer across the plot to read a value at that {xAxis.label.toLowerCase()}.
          </p>
        ) : (
          <p className="font-mono text-[11px] text-ink">
            {readouts.map((readout) => (
              <span key={readout.label} className="mr-3 whitespace-nowrap">
                {formatEngineering(readout.x, xAxis.unit, 3)} →{" "}
                {formatEngineering(readout.y, yAxis.unit, 3)}
              </span>
            ))}
          </p>
        )}
      </div>

      <p className="text-xs leading-5 text-ink-soft">{graph.explanation}</p>

      {graph.regions.length > 0 && (
        <ul className="flex flex-col gap-1">
          {graph.regions.map((region) => (
            <li key={region.label} className="text-[11px] leading-5 text-ink-soft">
              <span className="font-medium text-ink">{region.label}:</span> {region.note}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
