"use client";

import { formatEngineering } from "@/lib/calc/format";
import type { CroCapture } from "@/lib/experiments/experiment-visuals";

/**
 * A two-channel oscilloscope view of a modelled signal.
 *
 * Two panels rather than one, because that is what a scope actually gives you:
 * each channel has its own volts/division, so a 20 mV base signal and a 7 V
 * collector signal can be read at the same time. Plotting both against one
 * vertical scale would hide the input entirely, and scaling them onto a shared
 * axis would misrepresent the ratio the experiment is about.
 *
 * Every number drawn here comes from `CroCapture`, which is sampled from a
 * closed-form model. The caption says so, and nothing in this component labels
 * the trace as a measurement.
 */

const WIDTH = 560;
const PANEL_HEIGHT = 104;
const AXIS_HEIGHT = 26;
const PAD = { left: 92, right: 14, top: 12, bottom: 12 };

const CHANNEL_TONE: Record<"CH1" | "CH2", { stroke: string; text: string }> = {
  CH1: { stroke: "text-accent", text: "text-accent-strong" },
  CH2: { stroke: "text-teal", text: "text-teal" },
};

/** Ten horizontal divisions, as a scope has. */
const DIVISIONS = 10;

function domainOf(points: readonly number[]): [number, number] {
  const min = Math.min(...points);
  const max = Math.max(...points);
  // A trace that sits close to zero is drawn from zero, so a rectified output
  // shows its baseline rather than floating in the middle of its own panel.
  const includeZero = min >= 0 && min <= 0.35 * Math.max(max, 1e-12);
  const bottom = includeZero ? 0 : min - (max - min) * 0.12;
  const top = max + (max - bottom) * 0.12;
  if (top - bottom < 1e-12) return [bottom, bottom + 1];
  return [bottom, top];
}

function ChannelPanel({
  channel,
  probe,
  points,
  index,
}: {
  channel: "CH1" | "CH2";
  probe: string;
  points: readonly number[];
  index: number;
}) {
  const tone = CHANNEL_TONE[channel];
  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = PANEL_HEIGHT - PAD.top - PAD.bottom;
  const [bottom, top] = domainOf(points);

  const x = (i: number) => PAD.left + (i / (points.length - 1)) * plotWidth;
  const y = (value: number) => PAD.top + ((top - value) / (top - bottom)) * plotHeight;

  const zeroY = y(Math.min(top, Math.max(bottom, 0)));
  const polyline = points
    .map((point, i) => `${x(i).toFixed(2)},${y(point).toFixed(2)}`)
    .join(" ");

  const perDivision = (top - bottom) / DIVISIONS;

  return (
    <g data-cro-channel={channel} transform={`translate(0 ${index * PANEL_HEIGHT})`}>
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

      <text
        x={PAD.left - 6}
        y={PAD.top + 8}
        textAnchor="end"
        fontSize={11}
        className={tone.text}
        fill="currentColor"
      >
        {channel}
      </text>
      <text
        x={PAD.left - 6}
        y={PAD.top + 22}
        textAnchor="end"
        fontSize={10}
        className="font-mono text-ink-muted"
        fill="currentColor"
      >
        {formatEngineering(perDivision, "V", 2)}/div
      </text>
      <text
        x={PAD.left - 6}
        y={PAD.top + plotHeight}
        textAnchor="end"
        fontSize={10}
        className="font-mono text-ink-muted"
        fill="currentColor"
      >
        {formatEngineering(bottom, "V", 2)}
      </text>

      <polyline
        points={polyline}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinejoin="round"
        strokeLinecap="round"
        className={tone.stroke}
        data-channel-trace={channel}
      />

      <text
        x={WIDTH - PAD.right}
        y={PAD.top + 9}
        textAnchor="end"
        fontSize={10}
        className="text-ink-soft"
        fill="currentColor"
      >
        {probe}
      </text>
      {/* The top of the scale, at the top of the panel — where the eye looks for
          it. Drawn under the probe label so the two do not collide. */}
      <text
        x={WIDTH - PAD.right}
        y={PAD.top + 23}
        textAnchor="end"
        fontSize={10}
        className="font-mono text-ink-muted"
        fill="currentColor"
      >
        {formatEngineering(top, "V", 2)}
      </text>
    </g>
  );
}

export function CroPlot({ capture }: { capture: CroCapture }) {
  const height = PANEL_HEIGHT * capture.channels.length + AXIS_HEIGHT;
  const plotWidth = WIDTH - PAD.left - PAD.right;

  return (
    <div className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="img"
        aria-label={`Oscilloscope view, theoretical model: ${capture.channels
          .map((channel) => `${channel.channel} ${channel.trace.label}`)
          .join(", ")} against time`}
        className="lr-plot h-auto w-full"
      >
        {capture.channels.map((channel, index) => (
          <ChannelPanel
            key={channel.channel}
            channel={channel.channel}
            probe={channel.probe}
            points={channel.trace.points}
            index={index}
          />
        ))}

        <g transform={`translate(0 ${PANEL_HEIGHT * capture.channels.length})`}>
          {Array.from({ length: DIVISIONS + 1 }, (_, division) => {
            const at = PAD.left + (division / DIVISIONS) * plotWidth;
            return (
              <line
                key={division}
                x1={at}
                y1={0}
                x2={at}
                y2={5}
                stroke="currentColor"
                strokeWidth={0.7}
                className="text-line-strong"
              />
            );
          })}
          <text
            x={PAD.left}
            y={18}
            textAnchor="start"
            fontSize={10}
            className="font-mono text-ink-muted"
            fill="currentColor"
          >
            0
          </text>
          <text
            x={PAD.left + plotWidth / 2}
            y={18}
            textAnchor="middle"
            fontSize={10}
            className="font-mono text-ink-muted"
            fill="currentColor"
          >
            time · {formatEngineering(capture.duration / DIVISIONS, "s", 2)}/div
          </text>
          <text
            x={WIDTH - PAD.right}
            y={18}
            textAnchor="end"
            fontSize={10}
            className="font-mono text-ink-muted"
            fill="currentColor"
          >
            {formatEngineering(capture.duration, "s", 2)}
          </text>
        </g>
      </svg>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink-soft">
        {capture.channels.map((channel) => (
          <li key={channel.channel} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={
                channel.channel === "CH1" ? "h-0.5 w-4 rounded-full bg-accent" : "h-0.5 w-4 rounded-full bg-teal"
              }
            />
            <span className="font-mono">
              {channel.channel} · {channel.trace.label}
            </span>
            <span className="text-ink-muted">[{channel.trace.unit}]</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
