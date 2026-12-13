import type {
  CircuitElement,
  ExperimentCircuitScene,
} from "@/lib/experiments/types";

function nodeFor(scene: ExperimentCircuitScene, nodeId: string) {
  return scene.nodes.find((node) => node.id === nodeId);
}

function ElementMark({
  scene,
  element,
}: {
  scene: ExperimentCircuitScene;
  element: CircuitElement;
}) {
  const from = nodeFor(scene, element.from);
  const to = nodeFor(scene, element.to);
  if (!from || !to) return null;

  const x = (from.x + to.x) / 2;
  const y = (from.y + to.y) / 2;
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;

  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      {element.type === "resistor" || element.type === "load" ? (
        <rect
          x="-14"
          y="-6"
          width="28"
          height="12"
          rx="2"
          fill="var(--lr-thumbnail-surface, #0a1725)"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      ) : element.type === "voltage-source" ||
        element.type === "current-source" ||
        element.type === "voltmeter" ||
        element.type === "ammeter" ||
        element.type === "ohmmeter" ? (
        <circle
          r="7"
          fill="var(--lr-thumbnail-surface, #0a1725)"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      ) : null}
    </g>
  );
}

export function CircuitSceneThumbnail({
  scene,
  experimentTitle,
}: {
  scene: ExperimentCircuitScene;
  experimentTitle: string;
}) {
  return (
    <svg
      viewBox="0 0 560 300"
      role="img"
      aria-label={`${scene.title} schematic preview for ${experimentTitle}`}
      className="lr-circuit-scene-thumbnail"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {scene.elements.map((element) => {
          const from = nodeFor(scene, element.from);
          const to = nodeFor(scene, element.to);
          if (!from || !to) return null;

          return (
            <path
              key={element.id}
              d={`M${from.x} ${from.y} L${to.x} ${to.y}`}
              opacity={element.type === "wire" ? 0.62 : 0.95}
            />
          );
        })}
      </g>
      {scene.elements
        .filter((element) => element.type !== "wire")
        .map((element) => (
          <ElementMark key={element.id} scene={scene} element={element} />
        ))}
      {scene.nodes.map((node) => (
        <circle
          key={node.id}
          cx={node.x}
          cy={node.y}
          r="3"
          fill="currentColor"
          opacity="0.82"
        />
      ))}
    </svg>
  );
}
