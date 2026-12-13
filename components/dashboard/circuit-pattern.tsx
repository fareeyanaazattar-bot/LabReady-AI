/**
 * Decorative schematic for the hero.
 *
 * Drawn in SVG rather than as a raster image: it stays crisp at any density,
 * costs nothing to download and recolours itself from the design tokens, so it
 * is correct in both themes. It is `aria-hidden` and masked towards the text so
 * it can never compete with the heading.
 */
export function CircuitPattern({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 360"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
      className={className}
    >
      <g
        stroke="var(--lr-blue)"
        strokeOpacity="0.2"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lr-circuit-draw"
      >
        <path d="M28 72h96v54h84" />
        <path d="M208 126v64h34" />
        <path d="M286 190h54v58h112" />
        <path d="M28 288h64v-56h58" />
        <path d="M150 232v-42h58" />
        <path d="M208 126h62V78h132" />
        <path d="M402 78v46" />
        <path d="M452 190v-66" />
      </g>

      <g
        stroke="var(--lr-teal)"
        strokeOpacity="0.24"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lr-circuit-draw lr-circuit-draw-delay"
      >
        <path d="M124 72v-34h96" />
        <path d="M336 190v40" />
        <path d="M92 288v34h120" />
      </g>

      {/* A component sitting on the main trace. */}
      <rect
        x="242"
        y="166"
        width="44"
        height="30"
        rx="7"
        stroke="var(--lr-blue)"
        strokeOpacity="0.24"
        strokeWidth="1.4"
      />
      <rect
        x="252"
        y="177"
        width="24"
        height="8"
        rx="2"
        fill="var(--lr-blue)"
        fillOpacity="0.14"
      />

      <g fill="var(--lr-blue)" fillOpacity="0.38">
        <circle className="lr-circuit-node" cx="208" cy="126" r="3" />
        <circle className="lr-circuit-node lr-circuit-node-delay" cx="286" cy="190" r="3" />
        <circle className="lr-circuit-node" cx="150" cy="232" r="3" />
        <circle className="lr-circuit-node lr-circuit-node-delay" cx="402" cy="78" r="3" />
      </g>

      <g fill="var(--lr-teal)" fillOpacity="0.45">
        <circle className="lr-circuit-node lr-circuit-node-delay" cx="220" cy="38" r="3" />
        <circle className="lr-circuit-node" cx="92" cy="322" r="3" />
        <circle className="lr-circuit-node lr-circuit-node-delay" cx="336" cy="230" r="3" />
      </g>

      <path
        d="M350 288h16l8-13 9 26 9-26 9 26 9-13h26"
        fill="none"
        stroke="var(--lr-teal)"
        strokeOpacity="0.3"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="lr-circuit-wave"
      />
    </svg>
  );
}
