"use client";

import { createContext, useContext, type ComponentType, type ReactNode } from "react";

import type { VisualModeId } from "@/lib/circuits/types";
import { QUANTITY_CLASS, type Quantity } from "@/lib/circuits/visuals";
import { cn } from "@/lib/utils";

/**
 * Schematic diagrams for the Circuit Explainer.
 *
 * Drawn as hand-built SVG rather than images: it scales without blurring,
 * inherits the theme's ink colour, and every symbol can be selected so the
 * component panel and the drawing stay in sync.
 *
 * Conventions used throughout, chosen once so the whole module is consistent:
 *
 * - Resistors are IEC rectangles (IS 10182 / IEC 60617), not ANSI zigzags.
 * - A diode is a triangle pointing at a bar. Current flows anode → cathode, so
 *   the bar is the cathode. A zener bar has the two bent tips.
 * - An NPN transistor's emitter arrow points away from the base.
 * - The op-amp's inverting input carries the minus sign.
 * - Conventional current is shown, not electron flow: the dashed overlay leaves
 *   the positive terminal. It is a direction indicator, not a simulation.
 *
 * Every symbol is a `<g role="button">` so it can be selected by click or by
 * keyboard. The component list beside the diagram is the primary accessible
 * control; the drawing is an equivalent shortcut.
 *
 * The visual modes overlay the same drawing rather than replacing it. Colour
 * carries meaning: blue is conventional current, teal is potential difference,
 * amber is resistance. A probe shows the value the solver produced for that
 * point — the diagram never computes anything of its own.
 */

/**
 * What the current visual mode is, and the values to pin on the drawing.
 *
 * Passed by context rather than through every diagram's props, so a diagram
 * declares only the overlays it actually needs and a mode it does not implement
 * renders nothing extra.
 */
const DiagramContext = createContext<{
  mode: VisualModeId | null;
  values?: Readonly<Record<string, string>>;
  highlight: readonly string[];
  currentSupported: boolean;
}>({ mode: null, highlight: [], currentSupported: true });

/** Renders its children only while the given mode is selected. */
function InMode({ mode, children }: { mode: VisualModeId; children: ReactNode }) {
  return useContext(DiagramContext).mode === mode ? <>{children}</> : null;
}

type PartProps = {
  id: string;
  label: string;
  selectedId: string | null;
  onSelect?: (id: string) => void;
  children: ReactNode;
};

/** One selectable symbol. */
function Part({ id, label, selectedId, onSelect, children }: PartProps) {
  const active = selectedId === id;
  const highlighted = useContext(DiagramContext).highlight.includes(id);


  return (
    <g
      data-part={id}
      role="button"
      tabIndex={0}
      aria-label={`Select ${label}`}
      aria-pressed={active}
      data-highlighted={highlighted ? "true" : undefined}
      onClick={() => onSelect?.(id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect?.(id);
        }
      }}
      className={cn(
        "cursor-pointer transition-colors",
        active
          ? "text-accent"
          : highlighted
            ? "text-accent-strong"
            : "text-ink hover:text-accent-strong",
      )}
    >
      {children}
    </g>
  );
}

/**
 * An invisible pad that gives a whole symbol one click target.
 *
 * A `<g>` has no hit area of its own: only its painted children respond to the
 * pointer. The gap between a resistor body and its label, and the gap between
 * the two plates of a battery, were therefore dead — clicking the middle of the
 * symbol did nothing at all. A transparent fill still counts as painted for hit
 * testing, and is never seen.
 */
function Hit({
  x,
  y,
  width,
  height,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  return <rect x={x} y={y} width={width} height={height} fill="transparent" stroke="none" />;
}

/** A plain conductor. */
function W({ d }: { d: string }) {
  return (
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** A junction: two or more wires meeting at one electrical node. */
function Dot({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r={3} fill="currentColor" stroke="none" />;
}

function T({
  x,
  y,
  children,
  anchor = "middle",
  soft = true,
}: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: "start" | "middle" | "end";
  soft?: boolean;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={11}
      className={cn("font-mono", soft ? "text-ink-soft" : "text-ink")}
      fill="currentColor"
      stroke="none"
    >
      {children}
    </text>
  );
}

/** IEC resistor: a rectangle on the wire, filled so the conductor hides behind it. */
function Resistor({
  x,
  y,
  label,
  vertical = false,
}: {
  x: number;
  y: number;
  label: string;
  vertical?: boolean;
}) {
  const rect = vertical
    ? { x: x - 8, y: y - 23, width: 16, height: 46 }
    : { x: x - 23, y: y - 8, width: 46, height: 16 };

  return (
    <g>
      <rect
        {...rect}
        rx={2}
        className="fill-surface-2"
        stroke="currentColor"
        strokeWidth={1.6}
      />
      <T x={vertical ? x + 15 : x} y={vertical ? y + 4 : y - 13} anchor={vertical ? "start" : "middle"}>
        {label}
      </T>
    </g>
  );
}

/** DC source. The long plate is the positive terminal. */
function Battery({
  x,
  y,
  label,
  vertical = true,
}: {
  x: number;
  y: number;
  label: string;
  vertical?: boolean;
}) {
  if (!vertical) {
    return (
      <g>
        <line x1={x - 6} y1={y - 14} x2={x - 6} y2={y + 14} stroke="currentColor" strokeWidth={1.6} />
        <line x1={x + 6} y1={y - 7} x2={x + 6} y2={y + 7} stroke="currentColor" strokeWidth={1.6} />
        <T x={x} y={y - 22}>{label}</T>
      </g>
    );
  }

  return (
    <g>
      <line x1={x - 14} y1={y - 6} x2={x + 14} y2={y - 6} stroke="currentColor" strokeWidth={1.6} />
      <line x1={x - 7} y1={y + 6} x2={x + 7} y2={y + 6} stroke="currentColor" strokeWidth={1.6} />
      <T x={x - 22} y={y + 4} anchor="end">{label}</T>
      <T x={x + 20} y={y - 4} anchor="start">+</T>
    </g>
  );
}

/** AC source: a circle with a tilde. */
function AcSource({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={16} fill="none" stroke="currentColor" strokeWidth={1.6} />
      <path d={`M${x - 7} ${y} q3.5 -7 7 0 q3.5 7 7 0`} fill="none" stroke="currentColor" strokeWidth={1.6} />
      <T x={x} y={y - 24}>{label}</T>
    </g>
  );
}

function Ground({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <line x1={x - 12} y1={y} x2={x + 12} y2={y} stroke="currentColor" strokeWidth={1.6} />
      <line x1={x - 7} y1={y + 5} x2={x + 7} y2={y + 5} stroke="currentColor" strokeWidth={1.6} />
      <line x1={x - 3} y1={y + 10} x2={x + 3} y2={y + 10} stroke="currentColor" strokeWidth={1.6} />
    </g>
  );
}

/** Moving-coil meter: the letter says which quantity it reads. */
function Meter({ x, y, letter }: { x: number; y: number; letter: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={13} className="fill-surface-2" stroke="currentColor" strokeWidth={1.6} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={11} className="font-mono text-ink" fill="currentColor" stroke="none">
        {letter}
      </text>
    </g>
  );
}

/** Diode pointing along +x from its centre: triangle, then the cathode bar. */
function DiodeH({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x - 11} ${y - 8} L${x - 11} ${y + 8} L${x + 6} ${y} Z`} className="fill-surface-2" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
      <line x1={x + 6} y1={y - 8} x2={x + 6} y2={y + 8} stroke="currentColor" strokeWidth={1.6} />
    </g>
  );
}

/** Zener pointing along −y (cathode up), as used in a shunt regulator. */
function ZenerV({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x - 8} ${y + 11} L${x + 8} ${y + 11} L${x} ${y - 6} Z`} className="fill-surface-2" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
      <path d={`M${x - 12} ${y - 1} L${x - 8} ${y - 6} L${x + 8} ${y - 6} L${x + 12} ${y - 11}`} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
    </g>
  );
}

/** Diode pointing along −y (cathode up), used on the vertical bridge rails. */
function DiodeV({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x - 8} ${y + 11} L${x + 8} ${y + 11} L${x} ${y - 6} Z`} className="fill-surface-2" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
      <line x1={x - 8} y1={y - 6} x2={x + 8} y2={y - 6} stroke="currentColor" strokeWidth={1.6} />
    </g>
  );
}

/** Capacitor on a vertical wire: two horizontal plates. */
function CapacitorV({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <line x1={x - 15} y1={y - 5} x2={x + 15} y2={y - 5} stroke="currentColor" strokeWidth={2} />
      <line x1={x - 15} y1={y + 5} x2={x + 15} y2={y + 5} stroke="currentColor" strokeWidth={2} />
      <T x={x + 20} y={y + 4} anchor="start">{label}</T>
    </g>
  );
}

/** Capacitor on a horizontal wire: two vertical plates. */
function CapacitorH({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <line x1={x - 5} y1={y - 15} x2={x - 5} y2={y + 15} stroke="currentColor" strokeWidth={2} />
      <line x1={x + 5} y1={y - 15} x2={x + 5} y2={y + 15} stroke="currentColor" strokeWidth={2} />
      <T x={x} y={y - 24}>{label}</T>
    </g>
  );
}

/** Inductor on a horizontal wire: four half-circles. */
function InductorH({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <path
        d={`M${x - 22} ${y} a5.5 5.5 0 0 1 11 0 a5.5 5.5 0 0 1 11 0 a5.5 5.5 0 0 1 11 0 a5.5 5.5 0 0 1 11 0`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
      />
      <T x={x} y={y - 13}>{label}</T>
    </g>
  );
}

/** Single-pole switch, drawn open. */
function SwitchH({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <g>
      <circle cx={x - 16} cy={y} r={2.5} fill="currentColor" stroke="none" />
      <circle cx={x + 16} cy={y} r={2.5} fill="currentColor" stroke="none" />
      <line x1={x - 16} y1={y} x2={x + 12} y2={y - 16} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
      <T x={x} y={y - 26}>{label}</T>
    </g>
  );
}

/** NPN transistor: base bar, collector up-right, emitter down-right with the arrow. */
function Npn({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x + 8} cy={y} r={36} fill="none" stroke="currentColor" strokeWidth={1.6} />
      <line x1={x - 10} y1={y - 16} x2={x - 10} y2={y + 16} stroke="currentColor" strokeWidth={2.4} />
      <line x1={x - 34} y1={y} x2={x - 10} y2={y} stroke="currentColor" strokeWidth={1.6} />
      <line x1={x - 10} y1={y - 8} x2={x + 22} y2={y - 26} stroke="currentColor" strokeWidth={1.6} />
      <line x1={x - 10} y1={y + 8} x2={x + 22} y2={y + 26} stroke="currentColor" strokeWidth={1.6} />
      <path
        d={`M${x + 4} ${y + 15} L${x + 15} ${y + 22} L${x + 9} ${y + 29} Z`}
        className="fill-surface-2"
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
    </g>
  );
}

/** Op-amp: triangle with the inverting input on top. */
function OpAmp({ x, y, showSupplies = false }: { x: number; y: number; showSupplies?: boolean }) {
  return (
    <g>
      <path
        d={`M${x} ${y - 60} L${x} ${y + 60} L${x + 90} ${y} Z`}
        className="fill-surface-2"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <T x={x + 10} y={y - 28} anchor="start" soft={false}>−</T>
      <T x={x + 10} y={y + 33} anchor="start" soft={false}>+</T>
      {showSupplies && (
        <>
          <W d={`M${x + 45} ${y - 60} V${y - 88}`} />
          <W d={`M${x + 45} ${y + 60} V${y + 88}`} />
          <T x={x + 45} y={y - 96}>+Vcc</T>
          <T x={x + 45} y={y + 104}>−Vee</T>
        </>
      )}
    </g>
  );
}

/** A solid arrowhead, rotated into the direction of travel. */
function ArrowHead({
  x,
  y,
  deg = 0,
  size = 1,
}: {
  x: number;
  y: number;
  deg?: number;
  size?: number;
}) {
  return (
    <path
      d="M-6 -4.5 L7 0 L-6 4.5 Z"
      transform={`translate(${x} ${y}) rotate(${deg}) scale(${size})`}
      fill="currentColor"
      stroke="none"
    />
  );
}

/**
 * The dashed current overlay, marching along a conductor.
 *
 * One path can carry several branches in a single `d` (SVG allows several
 * subpaths), which is how a parallel circuit shows the same total current
 * splitting without drawing three separate overlays.
 */
function Flow({
  d,
  show,
  tone = "current",
  arrow,
  phase,
}: {
  d: string;
  show: boolean;
  tone?: Quantity;
  arrow?: { x: number; y: number; deg?: number };
  phase?: "positive" | "negative";
}) {
  const { mode, currentSupported } = useContext(DiagramContext);
  if (mode === "current" ? !currentSupported : !show) return null;

  return (
    <g
      className={cn(
        QUANTITY_CLASS[tone],
        phase && `lr-flow-phase-${phase}`,
      )}
      aria-hidden="true"
    >
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
        strokeDasharray="7 10"
        strokeLinecap="round"
        className="lr-flow"
      />
      {arrow && <ArrowHead x={arrow.x} y={arrow.y} deg={arrow.deg} />}
    </g>
  );
}

/**
 * A value badge pinned to a point on the drawing.
 *
 * The text is whatever the solver produced — this component never formats or
 * computes a number, so what is drawn and what is listed beside it cannot
 * disagree. A missing key renders an em dash rather than a zero, because a
 * zero would be a claim.
 */
function Probe({
  x,
  y,
  id,
  values,
  tone = "voltage",
  anchor = "middle",
}: {
  x: number;
  y: number;
  id: string;
  values?: Readonly<Record<string, string>>;
  tone?: Quantity;
  anchor?: "start" | "middle" | "end";
}) {
  const context = useContext(DiagramContext);
  const text = values?.[id] ?? context.values?.[id] ?? "—";
  const width = Math.max(28, text.length * 5.5 + 12);
  const left =
    anchor === "middle" ? x - width / 2 : anchor === "end" ? x - width : x;

  return (
    <g className={QUANTITY_CLASS[tone]} aria-hidden="true">
      <rect
        x={left}
        y={y - 9}
        width={width}
        height={17}
        rx={4}
        className="fill-surface-2"
        fillOpacity={0.94}
        stroke="currentColor"
        strokeWidth={1}
      />
      <text
        x={left + width / 2}
        y={y + 3.6}
        textAnchor="middle"
        fontSize={9.5}
        className="font-mono"
        fill="currentColor"
        stroke="none"
      >
        {text}
      </text>
    </g>
  );
}

/** A note pinned to the drawing, used where a mode needs one sentence. */
function Note({
  x,
  y,
  children,
  tone = "voltage",
  anchor = "middle",
}: {
  x: number;
  y: number;
  children: ReactNode;
  tone?: Quantity;
  anchor?: "start" | "middle" | "end";
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={9.5}
      className={cn("font-mono", QUANTITY_CLASS[tone])}
      fill="currentColor"
      stroke="none"
    >
      {children}
    </text>
  );
}

type DiagramProps = {
  selectedId: string | null;
  onSelect?: (id: string) => void;
  /** Kept for the pre-Phase-5 call sites; equivalent to mode === "current". */
  showCurrent?: boolean;
  /** Whether this topology has a verified conventional-current path. */
  currentSupported?: boolean;
  mode?: VisualModeId | null;
  /** Formatted values keyed by solver symbol, e.g. { I: "37.5 mA" }. */
  values?: Readonly<Record<string, string>>;
  /** Parts the behaviour panel is pointing at. */
  highlight?: readonly string[];
};

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 560 300"
      role="group"
      aria-label={label}
      className="h-auto w-full text-ink"
    >
      {children}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// 1. Series circuit
// ---------------------------------------------------------------------------

function SeriesDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="Series circuit schematic">
      <W d="M80 130 V60 H460 V240 H80 V170" />
      <W d="M80 60 V70" />
      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="V_S" />
      </Part>
      <Part id="r1" label="R1" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={250} y={60} label="R₁" />
      </Part>
      <Part id="r2" label="R2" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={460} y={150} label="R₂" vertical />
      </Part>
      <Part id="ammeter" label="the ammeter" selectedId={selectedId} onSelect={onSelect}>
        <Meter x={250} y={240} letter="A" />
      </Part>
      <Part id="voltmeter" label="the voltmeter" selectedId={selectedId} onSelect={onSelect}>
        <Meter x={520} y={150} letter="V" />
      </Part>
      <W d="M460 120 L520 137" />
      <W d="M520 163 L460 180" />
      <T x={250} y={272}>I</T>
      <T x={543} y={154} anchor="start">V₂</T>
      <Flow
        d="M80 70 H460 V240 H80 Z"
        show={Boolean(showCurrent)}
        arrow={{ x: 370, y: 70 }}
      />

      <InMode mode="current">
        <Probe x={150} y={100} id="I" tone="current" />
        <Note x={250} y={292} tone="current">
          one loop, so the same current at every point
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={250} y={100} id="V_R1" />
        <Probe x={400} y={120} id="V_R2" />
        <Probe x={140} y={190} id="V_S" />
        <Note x={250} y={292}>V₁ + V₂ = V_S — the drops add up</Note>
      </InMode>

      <InMode mode="resistance">
        <Probe x={250} y={100} id="R₁" tone="resistance" />
        <Probe x={400} y={120} id="R₂" tone="resistance" />
        <Probe x={160} y={190} id="R_eq" tone="resistance" />
        <Note x={250} y={292} tone="resistance">
          the larger resistance takes the larger share of the supply
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 2. Parallel circuit
// ---------------------------------------------------------------------------

function ParallelDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="Parallel circuit schematic">
      <W d="M80 130 V70 H460 V230 H80 V170" />
      {/* Both branches leave the one top rail and return to the one bottom rail,
          so there is a single node at each end rather than a node per dot. The
          branch wires are drawn before the symbols so each resistor's body
          covers its own lead: painted afterwards they would run visibly through
          the body, which draws a short across the part, and they would sit on
          top of the part's only click target. */}
      <W d="M280 70 V230" />
      <W d="M400 70 V230" />
      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Hit x={60} y={126} width={40} height={48} />
        <Battery x={80} y={150} label="V_S" />
      </Part>
      <Part id="r1" label="R1" selectedId={selectedId} onSelect={onSelect}>
        <Hit x={266} y={122} width={46} height={56} />
        <Resistor x={280} y={150} label="R₁" vertical />
      </Part>
      <Part id="r2" label="R2" selectedId={selectedId} onSelect={onSelect}>
        <Hit x={386} y={122} width={46} height={56} />
        <Resistor x={400} y={150} label="R₂" vertical />
      </Part>
      <Part id="ammeter" label="the ammeter" selectedId={selectedId} onSelect={onSelect}>
        <Meter x={180} y={70} letter="A" />
      </Part>
      <Dot x={280} y={70} />
      <Dot x={400} y={70} />
      <Dot x={280} y={230} />
      <Dot x={400} y={230} />
      <Flow
        d="M80 70 H460 V230 H80 Z M280 70 V230 M400 70 V230"
        show={Boolean(showCurrent)}
        arrow={{ x: 120, y: 70 }}
      />

      <InMode mode="current">
        <Probe x={150} y={100} id="I_total" tone="current" />
        <Probe x={240} y={115} id="I_R1" tone="current" />
        <Probe x={360} y={115} id="I_R2" tone="current" />
        <Note x={280} y={290} tone="current">
          I_total = I₁ + I₂ — the branches do not share it equally
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={175} y={150} id="V_S" />
        <Probe x={240} y={115} id="V_S" />
        <Probe x={360} y={115} id="V_S" />
        <Note x={280} y={290}>
          one potential difference across both branches
        </Note>
      </InMode>

      <InMode mode="resistance">
        <Probe x={240} y={115} id="R₁" tone="resistance" />
        <Probe x={360} y={115} id="R₂" tone="resistance" />
        <Probe x={175} y={150} id="R_eq" tone="resistance" />
        <Note x={280} y={290} tone="resistance">
          R_eq is smaller than either branch on its own
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 3. Series-parallel circuit
// ---------------------------------------------------------------------------

function SeriesParallelDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="Series-parallel circuit schematic">
      <W d="M80 130 V70 H440 V230 H80 V170" />
      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="V_S" />
      </Part>
      <Part id="r1" label="R1" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={200} y={70} label="R₁" />
      </Part>
      <Part id="r2" label="R2" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={330} y={150} label="R₂" vertical />
      </Part>
      <Part id="r3" label="R3" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={440} y={150} label="R₃" vertical />
      </Part>
      <W d="M330 70 V230" />
      <Dot x={330} y={70} />
      <Dot x={330} y={230} />
      <Flow
        d="M80 70 H440 V230 H80 Z M330 70 V230"
        show={Boolean(showCurrent)}
        arrow={{ x: 150, y: 70 }}
      />

      <InMode mode="current">
        <Probe x={150} y={100} id="I_total" tone="current" />
        <Probe x={290} y={120} id="I_R2" tone="current" />
        <Probe x={395} y={120} id="I_R3" tone="current" />
        <Note x={240} y={290} tone="current">
          R₁ carries the total; R₂ and R₃ split it
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={200} y={100} id="V_R1" />
        <Probe x={385} y={150} id="V_pair" />
        <Probe x={150} y={190} id="V_S" />
        <Note x={240} y={290}>
          the pair shares one potential difference
        </Note>
      </InMode>

      <InMode mode="resistance">
        <Probe x={200} y={100} id="R₁" tone="resistance" />
        <Probe x={290} y={120} id="R₂" tone="resistance" />
        <Probe x={395} y={120} id="R₃" tone="resistance" />
        <Probe x={160} y={190} id="R_eq" tone="resistance" />
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 4. Voltage divider
// ---------------------------------------------------------------------------

function DividerDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="Voltage divider schematic">
      <W d="M80 130 V70 H380 V250 H80 V170" />
      <W d="M380 70 V87" />
      <W d="M380 133 V147" />
      <W d="M380 193 V250" />
      <W d="M380 160 H470" />
      <circle cx={482} cy={160} r={5} fill="none" stroke="currentColor" strokeWidth={1.6} />
      <T x={494} y={164} anchor="start" soft={false}>V_out</T>
      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="V_in" />
      </Part>
      <Part id="r1" label="R1" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={380} y={110} label="R₁" vertical />
      </Part>
      <Part id="r2" label="R2" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={380} y={210} label="R₂" vertical />
      </Part>
      <Dot x={380} y={160} />
      <Flow
        d="M80 70 H380 V250 H80 Z"
        show={Boolean(showCurrent)}
        arrow={{ x: 150, y: 70 }}
      />

      <InMode mode="current">
        <Probe x={150} y={100} id="I" tone="current" />
        <Note x={150} y={215} tone="current">
          one current through both resistors
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={150} y={190} id="V_in" />
        <Probe x={445} y={190} id="V_out" />
        <Note x={150} y={215}>
          V_in − V_out is dropped across R₁
        </Note>
      </InMode>

      <InMode mode="resistance">
        <Probe x={330} y={110} id="R₁" tone="resistance" />
        <Probe x={330} y={210} id="R₂" tone="resistance" />
        <Probe x={150} y={190} id="R_total" tone="resistance" />
        <Note x={150} y={215} tone="resistance">
          raising R₁ lowers V_out
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 15. NE555 astable multivibrator
// ---------------------------------------------------------------------------

function Astable555Diagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="NE555 astable multivibrator schematic">
      <W d="M80 120 V30 H300" />
      <W d="M300 30 V55 M300 30 H430 V80" />
      <W d="M300 220 V275 H80 V160" />
      <W d="M180 30 V60" />
      <W d="M180 90 V115 H240" />
      <W d="M240 115 V135" />
      <W d="M240 165 V190 H300" />
      <W d="M240 190 V207 M240 253 V275" />
      <W d="M300 130 H440" />
      <W d="M400 175 H470 V205" />
      <W d="M470 235 V275 H300" />
      <Part id="supply" label="the DC supply" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="VCC" />
      </Part>
      <Part id="ra" label="R_A" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={180} y={75} label="R_A" vertical />
      </Part>
      <Part id="rb" label="R_B" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={240} y={150} label="R_B" vertical />
      </Part>
      <Part id="timing-capacitor" label="the timing capacitor C" selectedId={selectedId} onSelect={onSelect}>
        <CapacitorV x={240} y={230} label="C" />
      </Part>
      <Part id="timer" label="the NE555 timer" selectedId={selectedId} onSelect={onSelect}>
        <rect x={300} y={55} width={100} height={165} rx={5} className="fill-surface-2" stroke="currentColor" strokeWidth={1.8} />
        <T x={350} y={95} soft={false}>NE555</T>
        <T x={292} y={62} anchor="end">8 VCC</T>
        <T x={292} y={87} anchor="end">4 RESET</T>
        <T x={292} y={134} anchor="end">7 DISCH</T>
        <T x={292} y={164} anchor="end">6 THRESH</T>
        <T x={292} y={189} anchor="end">2 TRIG</T>
        <T x={292} y={215} anchor="end">1 GND</T>
        <T x={408} y={134} anchor="start">3 OUT</T>
        <T x={408} y={194} anchor="start">5 CTRL</T>
      </Part>
      <Part id="output" label="pin 3 square-wave output" selectedId={selectedId} onSelect={onSelect}>
        <circle cx={440} cy={130} r={5} fill="none" stroke="currentColor" strokeWidth={1.6} />
        <T x={450} y={124} anchor="start" soft={false}>V_OUT</T>
      </Part>
      <Part id="bypass" label="the control-pin bypass capacitor" selectedId={selectedId} onSelect={onSelect}>
        <CapacitorV x={470} y={220} label="C_B" />
      </Part>
      <Dot x={180} y={30} />
      <Dot x={180} y={115} />
      <Dot x={240} y={115} />
      <Dot x={240} y={190} />
      <Dot x={300} y={190} />
      <Flow d="M180 30 V115 H240 V190 H300" show={Boolean(showCurrent)} arrow={{ x: 210, y: 115 }} phase="positive" />
      <Flow d="M300 190 H240 V115" show={Boolean(showCurrent)} arrow={{ x: 270, y: 190 }} phase="negative" />

      <InMode mode="current">
        <Probe x={120} y={285} id="f" tone="current" />
        <Note x={175} y={285} tone="current">charge: VCC → R_A → R_B → C</Note>
        <Note x={445} y={285} tone="current">C → R_B → pin 7</Note>
      </InMode>
      <InMode mode="voltage">
        <Probe x={240} y={205} id="V_H" />
        <Probe x={430} y={155} id="V_L" />
        <Note x={240} y={285}>C switches at 1/3 VCC and 2/3 VCC</Note>
      </InMode>
      <InMode mode="resistance">
        <Probe x={180} y={45} id="R_A" tone="resistance" />
        <Probe x={240} y={180} id="R_B" tone="resistance" />
        <Probe x={240} y={265} id="C" tone="resistance" />
      </InMode>
    </Frame>
  );
}

function R2rDacDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  const taps = [150, 205, 260, 315];
  return (
    <Frame label="Four-bit R-2R ladder DAC schematic">
      <W d="M110 150 H390" />
      <W d="M110 250 H390" />
      <W d="M150 150 V105 M150 195 V250" />
      <W d="M205 150 V105 M205 195 V250" />
      <W d="M260 150 V105 M260 195 V250" />
      <W d="M315 150 V105 M315 195 V250" />
      <W d="M390 150 H390" />
      <W d="M480 150 H525 V210 H430" />
      <Part id="vref" label="the reference source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={90} y={200} label="VREF" />
      </Part>
      {taps.map((x, index) => (
        <Part key={x} id={`d${3 - index}`} label={`digital bit D${3 - index}`} selectedId={selectedId} onSelect={onSelect}>
          <SwitchH x={x} y={150} label={`D${3 - index}`} />
        </Part>
      ))}
      <Part id="ladder-network" label="the R-2R ladder" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={178} y={150} label="R" />
        <Resistor x={233} y={150} label="2R" />
        <Resistor x={288} y={150} label="R" />
        <Resistor x={343} y={150} label="2R" />
      </Part>
      <Part id="opamp" label="the summing op-amp" selectedId={selectedId} onSelect={onSelect}>
        <OpAmp x={390} y={150} />
        <T x={402} y={127} soft={false}>−</T>
        <T x={402} y={183} soft={false}>+</T>
      </Part>
      <Part id="output" label="the analog output" selectedId={selectedId} onSelect={onSelect}>
        <circle cx={525} cy={150} r={5} fill="none" stroke="currentColor" strokeWidth={1.6} />
        <T x={535} y={144} anchor="start" soft={false}>VOUT</T>
      </Part>
      <Part id="feedback" label="the feedback resistor" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={470} y={210} label="R_F" />
      </Part>
      <Dot x={150} y={150} />
      <Dot x={205} y={150} />
      <Dot x={260} y={150} />
      <Dot x={315} y={150} />
      <Flow d="M110 150 H390" show={Boolean(showCurrent)} arrow={{ x: 340, y: 150 }} />
      <InMode mode="current">
        <Probe x={350} y={130} id="V_OUT" tone="current" />
        <Note x={280} y={285} tone="current">selected bits contribute binary-weighted current</Note>
      </InMode>
      <InMode mode="voltage">
        <Probe x={525} y={125} id="V_OUT" />
        <Probe x={90} y={235} id="VREF" />
      </InMode>
      <InMode mode="resistance">
        <Probe x={205} y={135} id="V_OUT" tone="resistance" />
        <Probe x={290} y={135} id="VREF" tone="resistance" />
      </InMode>
    </Frame>
  );
}

function Monostable555Diagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="NE555 monostable multivibrator schematic">
      <W d="M80 120 V30 H300 V55" />
      <W d="M300 220 V275 H80 V160" />
      <W d="M180 30 V75 M180 105 V130 H300" />
      <W d="M300 130 H440" />
      <W d="M300 190 H240 V205 M240 235 V275" />
      <W d="M300 190 H240" />
      <W d="M400 175 H470 V205 M470 235 V275 H300" />
      <Part id="supply" label="the DC supply" selectedId={selectedId} onSelect={onSelect}><Battery x={80} y={140} label="VCC" /></Part>
      <Part id="trigger" label="the negative trigger" selectedId={selectedId} onSelect={onSelect}>
        <SwitchH x={150} y={215} label="TRIG" />
      </Part>
      <Part id="timing-resistor" label="the timing resistor" selectedId={selectedId} onSelect={onSelect}><Resistor x={180} y={90} label="R" vertical /></Part>
      <Part id="timing-capacitor" label="the timing capacitor" selectedId={selectedId} onSelect={onSelect}><CapacitorV x={240} y={220} label="C" /></Part>
      <Part id="timer" label="the NE555 timer" selectedId={selectedId} onSelect={onSelect}>
        <rect x={300} y={55} width={100} height={165} rx={5} className="fill-surface-2" stroke="currentColor" strokeWidth={1.8} />
        <T x={350} y={95} soft={false}>NE555</T><T x={292} y={62} anchor="end">8 VCC</T><T x={292} y={87} anchor="end">4 RESET</T><T x={292} y={164} anchor="end">6 THRESH</T><T x={292} y={189} anchor="end">2 TRIG</T><T x={292} y={215} anchor="end">1 GND</T><T x={408} y={134} anchor="start">3 OUT</T><T x={408} y={194} anchor="start">5 CTRL</T>
      </Part>
      <Part id="output" label="pin 3 output pulse" selectedId={selectedId} onSelect={onSelect}><circle cx={440} cy={130} r={5} fill="none" stroke="currentColor" strokeWidth={1.6} /><T x={450} y={124} anchor="start" soft={false}>VOUT</T></Part>
      <Part id="bypass" label="the control-pin bypass capacitor" selectedId={selectedId} onSelect={onSelect}><CapacitorV x={470} y={220} label="C_B" /></Part>
      <Flow d="M180 30 V130 H300" show={Boolean(showCurrent)} arrow={{ x: 220, y: 130 }} />
      <InMode mode="current"><Probe x={120} y={285} id="t_W" tone="current" /><Note x={280} y={285} tone="current">C charges through R during the pulse</Note></InMode>
      <InMode mode="voltage"><Probe x={240} y={190} id="V_T" /><Probe x={440} y={155} id="V_H" /><Note x={260} y={285}>pulse ends at 2/3 VCC</Note></InMode>
      <InMode mode="resistance"><Probe x={180} y={55} id="R" tone="resistance" /><Probe x={240} y={260} id="C" tone="resistance" /></InMode>
    </Frame>
  );
}

const DIAGRAMS: Record<string, ComponentType<DiagramProps>> = {
  "series-circuit": SeriesDiagram,
  "parallel-circuit": ParallelDiagram,
  "series-parallel-circuit": SeriesParallelDiagram,
  "voltage-divider-circuit": DividerDiagram,
  "rc-charging": RcDiagram,
  "rl-circuit": RlDiagram,
  "pn-junction-diode": DiodeDiagram,
  "zener-regulator": ZenerDiagram,
  "half-wave-rectifier": HalfWaveDiagram,
  "bridge-rectifier": BridgeDiagram,
  "bjt-common-emitter": BjtDiagram,
  "inverting-amplifier": InvertingDiagram,
  "non-inverting-amplifier": NonInvertingDiagram,
  "low-pass-filter": LowPassDiagram,
  "high-pass-filter": HighPassDiagram,
  "555-astable-multivibrator": Astable555Diagram,
  "r2r-ladder-dac": R2rDacDiagram,
  "555-monostable-multivibrator": Monostable555Diagram,
};

/**
 * The schematic for one circuit.
 *
 * A circuit whose drawing has not been built renders nothing rather than a
 * placeholder: an empty frame would suggest a diagram exists.
 *
 * The mode, the live values and the highlighted parts travel by context so the
 * overlay for a mode lives beside the geometry it annotates, rather than in a
 * second file that would drift from the drawing.
 */
export function CircuitDiagram({
  slug,
  selectedId,
  onSelect,
  showCurrent,
  mode = null,
  values,
  highlight = [],
  currentSupported = true,
}: { slug: string } & DiagramProps) {
  const Diagram = DIAGRAMS[slug];
  if (!Diagram) return null;

  return (
    <DiagramContext.Provider value={{ mode, values, highlight, currentSupported }}>
      <Diagram
        selectedId={selectedId}
        onSelect={onSelect}
        showCurrent={showCurrent}
        mode={mode}
        values={values}
        highlight={highlight}
      />
    </DiagramContext.Provider>
  );
}


// ---------------------------------------------------------------------------
// 5. RC charging
// ---------------------------------------------------------------------------

function RcDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="RC charging circuit schematic">
      <W d="M80 130 V70 H314" />
      <W d="M346 70 H460 V150" />
      <W d="M460 160 V240 H80 V170" />
      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="V_S" />
      </Part>
      <Part id="r1" label="R" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={220} y={70} label="R" />
      </Part>
      <Part id="switch" label="the switch" selectedId={selectedId} onSelect={onSelect}>
        <SwitchH x={330} y={70} label="S" />
      </Part>
      <Part id="capacitor" label="C" selectedId={selectedId} onSelect={onSelect}>
        <CapacitorV x={460} y={155} label="C" />
      </Part>
      <T x={460} y={132} anchor="middle">+</T>
      <Flow
        d="M80 70 H314 M346 70 H460 V150 M460 160 V240 H80"
        show={Boolean(showCurrent)}
        arrow={{ x: 150, y: 70 }}
      />

      <InMode mode="current">
        <Probe x={150} y={100} id="i" tone="current" />
        <Note x={250} y={205} tone="current">
          the current falls as the capacitor charges
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={390} y={115} id="v_C" />
        <Probe x={150} y={190} id="V_S" />
        <Note x={250} y={205}>
          V_S is split between R and C at every instant
        </Note>
      </InMode>

      <InMode mode="resistance">
        <Probe x={220} y={100} id="R" tone="resistance" />
        <Probe x={390} y={115} id="C" tone="resistance" />
        <Probe x={250} y={275} id="τ" tone="resistance" />
        <Note x={250} y={205} tone="resistance">
          doubling either R or C doubles τ
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 6. RL circuit
// ---------------------------------------------------------------------------

function RlDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="RL circuit schematic">
      <W d="M80 130 V70 H460 V240 H80 V170" />
      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="V_S" />
      </Part>
      <Part id="r1" label="R" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={200} y={70} label="R" />
      </Part>
      <Part id="inductor" label="L" selectedId={selectedId} onSelect={onSelect}>
        <InductorH x={340} y={70} label="L" />
      </Part>
      <Part id="freewheel" label="the freewheeling diode" selectedId={selectedId} onSelect={onSelect}>
        {/*
          The freewheeling diode sits across the inductor with its cathode on
          the supply side: when the switch opens, the inductor current keeps
          flowing left-to-right inside L and returns through the diode, which
          therefore has to conduct right-to-left. Drawn faded because it is not
          part of the transient model below.
        */}
        <g opacity={0.55}>
          <W d="M318 70 V38 H329" />
          <W d="M346 38 H362 V70" />
          <path d="M346 30 L346 46 L329 38 Z" className="fill-surface-2" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
          <line x1={329} y1={30} x2={329} y2={46} stroke="currentColor" strokeWidth={1.6} />
          <T x={340} y={22}>D</T>
        </g>
      </Part>
      <T x={392} y={42} anchor="start">D across L</T>
      <Flow
        d="M80 70 H460 V240 H80 Z"
        show={Boolean(showCurrent)}
        arrow={{ x: 150, y: 70 }}
      />

      <InMode mode="current">
        <Probe x={150} y={100} id="i_L" tone="current" />
        <Probe x={250} y={150} id="I_max" tone="current" />
        <Note x={250} y={285} tone="current">
          the current rises towards V_S/R, never above it
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={200} y={100} id="V_R" />
        <Probe x={340} y={100} id="V_L" />
        <Note x={250} y={285}>
          V_R + V_L = V_S at every instant
        </Note>
      </InMode>

      <InMode mode="resistance">
        <Probe x={200} y={100} id="R" tone="resistance" />
        <Probe x={340} y={100} id="L" tone="resistance" />
        <Probe x={250} y={285} id="τ" tone="resistance" />
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 7. Forward-biased diode
// ---------------------------------------------------------------------------

function DiodeDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="Forward-biased diode circuit schematic">
      <W d="M80 130 V70 H460 V240 H80 V170" />
      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="V_S" />
      </Part>
      <Part id="r1" label="R" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={200} y={70} label="R" />
      </Part>
      <Part id="diode" label="the diode" selectedId={selectedId} onSelect={onSelect}>
        <DiodeH x={350} y={70} />
        <T x={350} y={44}>D</T>
      </Part>
      <Part id="ammeter" label="the ammeter" selectedId={selectedId} onSelect={onSelect}>
        <Meter x={270} y={240} letter="A" />
      </Part>
      <W d="M330 70 V150 H337" />
      <W d="M370 70 V150 H363" />
      <Meter x={350} y={150} letter="V" />
      <T x={350} y={188}>V_F</T>
      <Flow
        d="M80 70 H460 V240 H80 Z"
        show={Boolean(showCurrent)}
        arrow={{ x: 150, y: 70 }}
      />

      <InMode mode="current">
        <Probe x={150} y={100} id="I" tone="current" />
        <Note x={150} y={215} tone="current">
          anode → cathode, into the bar
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={200} y={100} id="V_R" />
        <Probe x={350} y={215} id="V_F" />
        <Note x={150} y={215}>
          V_S − V_F appears across R
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 8. Zener shunt regulator
// ---------------------------------------------------------------------------

function ZenerDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="Zener shunt regulator schematic">
      <W d="M80 130 V70 H440 V250 H80 V170" />
      <W d="M300 70 V149" />
      <W d="M300 171 V250" />
      <W d="M440 70 V137" />
      <W d="M440 183 V250" />
      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="V_S" />
      </Part>
      <Part id="rs" label="the series resistor" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={200} y={70} label="R_S" />
      </Part>
      <Part id="zener" label="the zener diode" selectedId={selectedId} onSelect={onSelect}>
        <ZenerV x={300} y={160} />
        <T x={272} y={164} anchor="end">D_Z</T>
      </Part>
      <Part id="load" label="the load" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={440} y={160} label="R_L" vertical />
      </Part>
      <Dot x={300} y={70} />
      <Dot x={440} y={70} />
      <Dot x={300} y={250} />
      <Dot x={440} y={250} />
      <T x={370} y={94} soft={false}>V_out = V_Z</T>
      <Flow
        d="M80 70 H440 V250 H80 Z M300 70 V250"
        show={Boolean(showCurrent)}
        arrow={{ x: 150, y: 70 }}
      />

      <InMode mode="current">
        <Probe x={150} y={100} id="I_S" tone="current" />
        <Probe x={255} y={110} id="I_Z" tone="current" />
        <Probe x={395} y={110} id="I_L" tone="current" />
        <Note x={370} y={215} tone="current">
          I_Z = I_S − I_L
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={370} y={150} id="V_Z" />
        <Probe x={370} y={215} id="V_out" />
        <Probe x={150} y={190} id="V_S" />
        <Note x={370} y={285}>
          the zener holds V_out equal to V_Z
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 9. Half-wave rectifier
// ---------------------------------------------------------------------------

function HalfWaveDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="Half-wave rectifier schematic">
      <W d="M80 139 V70 H460 V250 H80 V171" />
      <W d="M460 70 V137" />
      <W d="M460 183 V250" />
      <Part id="source" label="the secondary" selectedId={selectedId} onSelect={onSelect}>
        <AcSource x={80} y={155} label="V_S (AC)" />
      </Part>
      <Part id="diode" label="the diode" selectedId={selectedId} onSelect={onSelect}>
        <DiodeH x={300} y={70} />
        <T x={300} y={44}>D</T>
      </Part>
      <Part id="load" label="the load" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={460} y={160} label="R_L" vertical />
      </Part>
      <T x={520} y={164} anchor="start">V_out</T>
      <W d="M460 160 H505" />
      <circle cx={517} cy={160} r={5} fill="none" stroke="currentColor" strokeWidth={1.6} />
      <Flow
        d="M80 70 H460 V250 H80 V170"
        show={Boolean(showCurrent)}
        arrow={{ x: 180, y: 70 }}
        phase="positive"
      />

      <InMode mode="voltage">
        <Probe x={150} y={210} id="V_p" />
        <Probe x={300} y={110} id="V_F" />
        <Probe x={520} y={205} id="V_p,out" />
        <Note x={300} y={285}>
          one diode drop is lost from each peak
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 10. Full-wave bridge rectifier
// ---------------------------------------------------------------------------

function BridgeDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="Full-wave bridge rectifier schematic">
      {/* rails */}
      <W d="M190 70 H370" />
      <W d="M190 230 H370" />
      {/* vertical arms, each carrying one diode pointing up */}
      <W d="M190 150 V70" />
      <W d="M190 230 V150" />
      <W d="M370 150 V70" />
      <W d="M370 230 V150" />
      {/* load across the top and bottom rails */}
      <W d="M280 70 V127" />
      <W d="M280 173 V230" />
      {/* AC source into the two midpoints, with the return routed outside */}
      <W d="M111 150 H190" />
      <W d="M370 150 H430 V275 H55 V150 H79" />

      <Part id="source" label="the AC source" selectedId={selectedId} onSelect={onSelect}>
        <AcSource x={95} y={150} label="AC in" />
      </Part>
      <Part id="d1" label="D1" selectedId={selectedId} onSelect={onSelect}>
        <DiodeV x={190} y={110} />
        <T x={168} y={114} anchor="end">D₁</T>
      </Part>
      <Part id="d2" label="D2" selectedId={selectedId} onSelect={onSelect}>
        <DiodeV x={370} y={110} />
        <T x={392} y={114} anchor="start">D₂</T>
      </Part>
      <Part id="d3" label="D3" selectedId={selectedId} onSelect={onSelect}>
        <DiodeV x={190} y={190} />
        <T x={168} y={194} anchor="end">D₃</T>
      </Part>
      <Part id="d4" label="D4" selectedId={selectedId} onSelect={onSelect}>
        <DiodeV x={370} y={190} />
        <T x={392} y={194} anchor="start">D₄</T>
      </Part>
      <Part id="load" label="the load" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={280} y={150} label="R_L" vertical />
      </Part>

      <Dot x={190} y={150} />
      <Dot x={370} y={150} />
      <T x={280} y={92} soft={false}>+</T>
      <T x={280} y={222} soft={false}>−</T>
      <Flow
        d="M190 150 V70 H280 V127 M280 173 V230 H370 V150"
        show={Boolean(showCurrent)}
        arrow={{ x: 280, y: 192, deg: 90 }}
        phase="positive"
      />
      <Flow
        d="M370 150 V70 H280 V127 M280 173 V230 H190 V150"
        show={Boolean(showCurrent)}
        arrow={{ x: 280, y: 192, deg: 90 }}
        phase="negative"
      />

      <InMode mode="voltage">
        <Probe x={95} y={205} id="V_p" />
        <Probe x={280} y={252} id="V_p,out" />
        <Note x={280} y={292}>
          two diode drops are lost — one per conducting pair
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 11. BJT common emitter
// ---------------------------------------------------------------------------

function BjtDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="Common-emitter transistor schematic">
      {/* supply rail */}
      <W d="M150 50 H352" />
      <W d="M352 50 V72" />
      <W d="M352 118 V144" />
      {/* base network */}
      <W d="M177 170 H150 V50" />
      <W d="M223 170 H296" />
      {/* emitter to the ground rail */}
      <W d="M352 196 V250" />
      <W d="M150 250 H352" />

      <Part id="vcc" label="the supply" selectedId={selectedId} onSelect={onSelect}>
        <g>
          <circle cx={150} cy={50} r={3} fill="currentColor" stroke="none" />
          <T x={150} y={38} soft={false}>V_CC</T>
        </g>
      </Part>
      <Part id="rc" label="the collector resistor" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={352} y={95} label="R_C" vertical />
      </Part>
      <Part id="rb" label="the base resistor" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={200} y={170} label="R_B" />
      </Part>
      <Part id="transistor" label="the transistor" selectedId={selectedId} onSelect={onSelect}>
        <Npn x={330} y={170} />
        <T x={392} y={150} anchor="start">Q₁</T>
      </Part>
      <Ground x={250} y={250} />
      <T x={400} y={196} anchor="start">V_CE</T>
      <W d="M352 214 H392" />
      <Flow
        d="M150 55 V170 H296 L320 170 L352 196 V250 H250"
        show={Boolean(showCurrent)}
        arrow={{ x: 340, y: 186, deg: 38 }}
      />
      <Flow
        d="M352 72 V144 L352 196 V250 H250"
        show={Boolean(showCurrent)}
        arrow={{ x: 352, y: 228, deg: 90 }}
      />

      <InMode mode="current">
        <Probe x={250} y={150} id="I_B" tone="current" />
        <Probe x={400} y={95} id="I_C" tone="current" />
        <Note x={250} y={215} tone="current">
          the base current controls the collector current
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={420} y={215} id="V_CE" />
        <Probe x={400} y={62} id="V_RC" />
        <Note x={250} y={215}>
          V_CE = V_CC − I_C R_C
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 12. Op-amp inverting amplifier
// ---------------------------------------------------------------------------

function InvertingDiagram({ selectedId, onSelect }: DiagramProps) {
  return (
    <Frame label="Inverting amplifier schematic">
      <W d="M84 100 V280 H300" />
      <W d="M96 100 H177" />
      <W d="M223 100 H300" />
      <W d="M300 220 V280" />
      <W d="M300 100 V55 H397" />
      <W d="M443 55 H500 V160 H390" />
      <W d="M390 160 H530" />

      <Part id="source" label="the input source" selectedId={selectedId} onSelect={onSelect}>
        <g>
          <Battery x={90} y={100} label="V_in" vertical={false} />
        </g>
      </Part>
      <Part id="rin" label="R_in" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={200} y={100} label="R₁" />
      </Part>
      <Part id="rf" label="R_f" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={420} y={55} label="R_f" />
      </Part>
      <Part id="opamp" label="the op-amp" selectedId={selectedId} onSelect={onSelect}>
        <OpAmp x={300} y={160} />
        <T x={400} y={132} anchor="start">U₁</T>
      </Part>

      <W d="M345 100 V45" />
      <circle cx={345} cy={45} r={3} fill="none" stroke="currentColor" strokeWidth={1.4} />
      <T x={356} y={49} anchor="start" soft={false}>+Vcc</T>
      <W d="M345 220 V270" />
      <circle cx={345} cy={270} r={3} fill="none" stroke="currentColor" strokeWidth={1.4} />
      <T x={356} y={274} anchor="start" soft={false}>−Vee</T>

      <Dot x={300} y={100} />
      <Dot x={390} y={160} />
      <Ground x={84} y={280} />
      <Ground x={300} y={280} />
      <T x={530} y={156} anchor="end">V_out</T>
      <T x={304} y={82} anchor="start" soft>inverting input (−)</T>
      <T x={304} y={242} anchor="start" soft>non-inverting input (+) · ground</T>

      <InMode mode="current">
        <Probe x={150} y={80} id="I_in" tone="current" />
        <Probe x={420} y={35} id="I_in" tone="current" />
        <Note x={180} y={245} tone="current">
          the same current flows in R_in and R_f
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={120} y={140} id="V_in" />
        <Probe x={450} y={190} id="V_out" />
        <Note x={180} y={245}>
          the inverting input sits at a virtual ground
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 13. Op-amp non-inverting amplifier
// ---------------------------------------------------------------------------

function NonInvertingDiagram({ selectedId, onSelect }: DiagramProps) {
  return (
    <Frame label="Non-inverting amplifier schematic">
      <W d="M126 220 H320" />
      <W d="M114 220 V280 H260" />
      <W d="M320 100 H260 V137" />
      <W d="M260 183 V280" />
      <W d="M320 100 V55 H397" />
      <W d="M443 55 H500 V160 H410" />
      <W d="M410 160 H530" />

      <Part id="source" label="the input source" selectedId={selectedId} onSelect={onSelect}>
        <g>
          <Battery x={120} y={220} label="V_in" vertical={false} />
        </g>
      </Part>
      <Part id="rf" label="R_f" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={420} y={55} label="R_f" />
      </Part>
      <Part id="r1" label="R1" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={260} y={160} label="R₁" vertical />
      </Part>
      <Part id="opamp" label="the op-amp" selectedId={selectedId} onSelect={onSelect}>
        <OpAmp x={320} y={160} />
        <T x={420} y={132} anchor="start">U₁</T>
      </Part>

      <W d="M365 100 V45" />
      <circle cx={365} cy={45} r={3} fill="none" stroke="currentColor" strokeWidth={1.4} />
      <T x={376} y={49} anchor="start" soft={false}>+Vcc</T>
      <W d="M365 220 V270" />
      <circle cx={365} cy={270} r={3} fill="none" stroke="currentColor" strokeWidth={1.4} />
      <T x={376} y={274} anchor="start" soft={false}>−Vee</T>

      <Dot x={320} y={100} />
      <Dot x={410} y={160} />
      <Ground x={114} y={280} />
      <Ground x={260} y={280} />
      <T x={530} y={156} anchor="end">V_out</T>
      <T x={326} y={82} anchor="start" soft>inverting input (−) · feedback node</T>
      <T x={326} y={242} anchor="start" soft>non-inverting input (+) · V_in</T>
      <T x={266} y={294} anchor="start" soft>ground</T>

      <InMode mode="current">
        <Probe x={420} y={35} id="I_fb" tone="current" />
        <Note x={180} y={245} tone="current">
          almost no current enters the op-amp input
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={180} y={240} id="V_in" />
        <Probe x={450} y={190} id="V_out" />
        <Note x={180} y={245}>
          the feedback forces V⁻ to equal V_in
        </Note>
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 14. RC low-pass filter
// ---------------------------------------------------------------------------

/**
 * R in series, C across the output.
 *
 * The capacitor is drawn on the branch from the output node to the return
 * rail — the thing that makes this a low-pass rather than a high-pass. The tap
 * leaves the node between R and C, which is where V_out is defined.
 */
function LowPassDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="RC low-pass filter schematic">
      <W d="M80 130 V70 H400" />
      <W d="M400 70 V145" />
      <W d="M400 160 V240 H80 V170" />
      <W d="M400 70 H520" />
      <circle cx={520} cy={70} r={5} fill="none" stroke="currentColor" strokeWidth={1.6} />
      <T x={534} y={74} anchor="start" soft={false}>V_out</T>

      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="V_in" />
      </Part>
      <Part id="r" label="R" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={240} y={70} label="R" />
      </Part>
      <Part id="capacitor" label="C" selectedId={selectedId} onSelect={onSelect}>
        <CapacitorV x={400} y={152} label="C" />
      </Part>

      <Dot x={400} y={70} />
      <Flow d="M80 70 H400 V145 M400 160 V240 H80" show={Boolean(showCurrent)} arrow={{ x: 150, y: 70 }} />

      <InMode mode="current">
        <Probe x={150} y={100} id="I" tone="current" />
        <Note x={250} y={205} tone="current">
          the current grows as the capacitor conducts better
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={150} y={190} id="V_in" />
        <Probe x={470} y={100} id="V_out" />
        <Note x={250} y={205}>
          V_out is taken across the capacitor
        </Note>
      </InMode>

      <InMode mode="resistance">
        <Probe x={240} y={100} id="R" tone="resistance" />
        <Probe x={330} y={150} id="C" tone="resistance" />
        <Probe x={250} y={275} id="f_c" tone="resistance" />
      </InMode>
    </Frame>
  );
}

// ---------------------------------------------------------------------------
// 15. RC high-pass filter
// ---------------------------------------------------------------------------

/**
 * C in series, R to ground.
 *
 * The mirror image of the low-pass: the capacitor is now in the signal path and
 * the output is taken across the resistor.
 */
function HighPassDiagram({ selectedId, onSelect, showCurrent }: DiagramProps) {
  return (
    <Frame label="RC high-pass filter schematic">
      <W d="M80 130 V70 H244" />
      <W d="M256 70 H460 V127" />
      <W d="M460 173 V240 H80 V170" />
      <W d="M460 70 H520" />
      <circle cx={520} cy={70} r={5} fill="none" stroke="currentColor" strokeWidth={1.6} />
      <T x={534} y={74} anchor="start" soft={false}>V_out</T>

      <Part id="source" label="the source" selectedId={selectedId} onSelect={onSelect}>
        <Battery x={80} y={150} label="V_in" />
      </Part>
      <Part id="capacitor" label="C" selectedId={selectedId} onSelect={onSelect}>
        <CapacitorH x={250} y={70} label="C" />
      </Part>
      <Part id="r" label="R" selectedId={selectedId} onSelect={onSelect}>
        <Resistor x={460} y={150} label="R" vertical />
      </Part>

      <Flow d="M80 70 H244 M256 70 H460 V127 M460 173 V240 H80" show={Boolean(showCurrent)} arrow={{ x: 150, y: 70 }} />

      <InMode mode="current">
        <Probe x={150} y={100} id="I" tone="current" />
        <Note x={250} y={205} tone="current">
          current flows only while the input changes
        </Note>
      </InMode>

      <InMode mode="voltage">
        <Probe x={150} y={190} id="V_in" />
        <Probe x={500} y={100} id="V_out" />
        <Note x={250} y={205}>
          V_out is taken across the resistor
        </Note>
      </InMode>

      <InMode mode="resistance">
        <Probe x={250} y={110} id="C" tone="resistance" />
        <Probe x={400} y={150} id="R" tone="resistance" />
        <Probe x={250} y={275} id="f_c" tone="resistance" />
      </InMode>
    </Frame>
  );
}
