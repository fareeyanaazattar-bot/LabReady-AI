"use client";

import { formatEngineering, formatNumber } from "@/lib/calc/format";
import type { ResponsePoint, ResponseKind } from "@/lib/circuits/response";
import { responseBottomDb, responseTopDb } from "@/lib/circuits/response";
import type { Trace, Waveform } from "@/lib/circuits/waveform";
import { cn } from "@/lib/utils";

/**
 * Waveform and frequency-response plots.
 *
 * Hand-drawn SVG for the same reason the schematics are: no chart library, no
 * canvas, no animation loop. Each plot is a fixed number of points drawn once,
 * so it costs one paint on a low-power laptop and the same parameters always
 * produce the same picture.
 *
 * The plots never compute a value the solver has not already produced. A
 * waveform is sampled from a closed-form expression in `lib/circuits/waveform`;
 * a response is sampled from the transfer function in `lib/circuits/response`.
 */

const WIDTH = 560;
// The gutter clears the widest y-axis label ("+16.97 V") at the largest font
// size the plots use, which is the one applied to narrow screens in globals.css.
const PAD = { left: 88, right: 14, top: 12, bottom: 22 };

/** A quantity keeps its colour: voltage is teal, current is blue. */
function traceClass(trace: Trace): string {
  if (trace.unit === "V") return "text-teal";
  if (trace.unit === "A") return "text-accent";
  return "text-warn";
}

/** Group traces that share a unit so different quantities never share a scale. */
function groupByUnit(traces: readonly Trace[]): Trace[][] {
  const groups: Trace[][] = [];
  for (const trace of traces) {
    const existing = groups.find((group) => group[0]?.unit === trace.unit);
    if (existing) existing.push(trace);
    else groups.push([trace]);
  }
  return groups;
}

function Panel({
  traces,
  duration,
  index,
}: {
  traces: readonly Trace[];
  duration: number;
  index: number;
}) {
  const height = 96;
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = height - PAD.top - PAD.bottom;

  const peak = Math.max(
    ...traces.flatMap((trace) => trace.points.map((point) => Math.abs(point))),
    1e-12,
  );
  const symmetric = traces.some((trace) => trace.points.some((point) => point < 0));

  const x = (i: number) => PAD.left + (i / (traces[0].points.length - 1)) * plotWidth;
  // A trace that goes negative is drawn about zero; one that does not is drawn
  // from zero upwards, so the baseline sits on the axis it belongs to.
  const bottom = symmetric ? -peak : 0;
  const y = (value: number) => PAD.top + ((peak - value) / (peak - bottom)) * plotHeight;

  const zeroY = y(0);

  return (
    <g data-panel={index}>
      {/* baseline and frame */}
      <line
        x1={PAD.left}
        y1={zeroY}
        x2={WIDTH - PAD.right}
        y2={zeroY}
        stroke="currentColor"
        strokeWidth={0.8}
        className="text-line-strong"
      />
      <line
        x1={PAD.left}
        y1={PAD.top}
        x2={PAD.left}
        y2={PAD.top + plotHeight}
        stroke="currentColor"
        strokeWidth={0.8}
        className="text-line"
      />

      {/* axis labels */}
      <text
        x={PAD.left - 6}
        y={PAD.top + 4}
        textAnchor="end"
        fontSize={12}
        className="font-mono text-ink-muted"
        fill="currentColor"
      >
        +{formatEngineering(peak, traces[0].unit, 2)}
      </text>
      <text
        x={PAD.left - 6}
        y={PAD.top + plotHeight}
        textAnchor="end"
        fontSize={12}
        className="font-mono text-ink-muted"
        fill="currentColor"
      >
        {symmetric ? `−${formatEngineering(peak, traces[0].unit, 2)}` : "0"}
      </text>
      <text
        x={PAD.left}
        y={height - 6}
        textAnchor="start"
        fontSize={12}
        className="font-mono text-ink-muted"
        fill="currentColor"
      >
        0
      </text>
      <text
        x={WIDTH - PAD.right}
        y={height - 6}
        textAnchor="end"
        fontSize={12}
        className="font-mono text-ink-muted"
        fill="currentColor"
      >
        {formatEngineering(duration, "s")}
      </text>

      {/* The second trace of a unit shares its colour, so it is dashed instead:
          colour says which quantity, the dash says which trace. */}
      {traces.map((trace, index) => {
        const points = trace.points
          .map((point, i) => `${x(i).toFixed(2)},${y(point).toFixed(2)}`)
          .join(" ");

        return (
          <polyline
            key={trace.label}
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={index > 0 ? "6 4" : undefined}
            className={traceClass(trace)}
            data-trace={trace.label}
          />
        );
      })}
    </g>
  );
}

export function WaveformPlot({ waveform }: { waveform: Waveform }) {
  const groups = groupByUnit(waveform.traces);
  const panelHeight = 96;

  return (
    <div className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${WIDTH} ${panelHeight * groups.length}`}
        role="img"
        aria-label={`Waveform: ${waveform.traces.map((trace) => trace.label).join(", ")} against time`}
        className="lr-plot h-auto w-full"
      >
        {groups.map((group, index) => (
          <g key={group[0].unit} transform={`translate(0 ${index * panelHeight})`}>
            <Panel traces={group} duration={waveform.duration} index={index} />
          </g>
        ))}
      </svg>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink-soft">
        {waveform.traces.map((trace) => {
          // Matches the drawing: the second trace of a unit is the dashed one.
          const dashed =
            waveform.traces.filter((candidate) => candidate.unit === trace.unit).indexOf(trace) > 0;
          const tone =
            trace.unit === "V"
              ? { solid: "bg-teal", line: "border-teal" }
              : trace.unit === "A"
                ? { solid: "bg-accent", line: "border-accent" }
                : { solid: "bg-warn", line: "border-warn" };

          return (
            <li key={trace.label} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  "w-4 shrink-0",
                  dashed ? `border-t-2 border-dashed ${tone.line}` : `h-0.5 rounded-full ${tone.solid}`,
                )}
              />
              <span className="font-mono">{trace.label}</span>
              <span className="text-ink-muted">[{trace.unit}]</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ResponsePlot({
  sweep,
  cutoff,
  kind,
}: {
  sweep: readonly ResponsePoint[];
  cutoff: number;
  kind: ResponseKind;
}) {
  const height = 240;
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = height - PAD.top - PAD.bottom;

  const top = responseTopDb(sweep);
  const bottom = responseBottomDb(sweep);
  const minFrequency = sweep[0].frequency;
  const maxFrequency = sweep[sweep.length - 1].frequency;

  const x = (frequency: number) =>
    PAD.left +
    ((Math.log10(frequency) - Math.log10(minFrequency)) /
      (Math.log10(maxFrequency) - Math.log10(minFrequency))) *
      plotWidth;
  const y = (db: number) => PAD.top + ((top - db) / (top - bottom)) * plotHeight;

  const curve = sweep
    .map((point) => `${x(point.frequency).toFixed(2)},${y(point.gainDb).toFixed(2)}`)
    .join(" ");

  // One tick per decade, plus the cutoff, which is never a round decade.
  const decades: number[] = [];
  for (let exponent = Math.ceil(Math.log10(minFrequency)); exponent <= Math.floor(Math.log10(maxFrequency)); exponent += 1) {
    decades.push(10 ** exponent);
  }

  const gridlines = [-3, -20, -40].filter((db) => db > bottom && db < top);

  return (
    <div className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="img"
        aria-label={`${kind === "low-pass" ? "Low-pass" : "High-pass"} frequency response: gain in decibels against frequency, cutoff at ${formatEngineering(cutoff, "Hz")}`}
        className="lr-plot h-auto w-full"
      >
        {gridlines.map((db) => (
          <g key={db}>
            <line
              x1={PAD.left}
              y1={y(db)}
              x2={WIDTH - PAD.right}
              y2={y(db)}
              stroke="currentColor"
              strokeWidth={0.7}
              strokeDasharray={db === -3 ? "4 4" : undefined}
              className={db === -3 ? "text-warn" : "text-line"}
            />
            <text
              x={PAD.left - 6}
              y={y(db) + 3}
              textAnchor="end"
              fontSize={12}
              className={cn("font-mono", db === -3 ? "text-warn" : "text-ink-muted")}
              fill="currentColor"
            >
              {db} dB
            </text>
          </g>
        ))}

        <line
          x1={PAD.left}
          y1={PAD.top}
          x2={WIDTH - PAD.right}
          y2={PAD.top}
          stroke="currentColor"
          strokeWidth={0.7}
          className="text-line"
        />

        <polyline
          points={curve}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinejoin="round"
          className="text-accent"
        />

        <line
          x1={x(cutoff)}
          y1={PAD.top}
          x2={x(cutoff)}
          y2={PAD.top + plotHeight}
          stroke="currentColor"
          strokeWidth={1}
          className="text-accent-strong"
        />
        <circle
          cx={x(cutoff)}
          cy={y(-3.0103)}
          r={3.4}
          fill="currentColor"
          className="text-warn"
        />
        <text
          x={x(cutoff) + 6}
          y={PAD.top + 12}
          fontSize={12}
          className="font-mono text-ink-soft"
          fill="currentColor"
        >
          f_c = {formatEngineering(cutoff, "Hz")}
        </text>

        {decades.map((frequency) => (
          <text
            key={frequency}
            x={x(frequency)}
            y={height - 6}
            textAnchor="middle"
            fontSize={12}
            className="font-mono text-ink-muted"
            fill="currentColor"
          >
            {formatEngineering(frequency, "Hz", 1)}
          </text>
        ))}
      </svg>

      <p className="font-mono text-[11px] text-ink-muted">
        gain at f_c = −3.01 dB ({formatNumber(1 / Math.SQRT2, 4)} of the input) · slope
        beyond the corner = 20 dB per decade
      </p>
    </div>
  );
}
