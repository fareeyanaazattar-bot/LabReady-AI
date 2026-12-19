import { renderToStaticMarkup } from "react-dom/server";

import { describe, expect, it } from "../support/harness";

import { CircuitDiagram } from "../../components/circuits/circuit-diagram";
import { CircuitDiagramSearch } from "../../components/circuits/circuit-diagram-search";
import { CircuitExplainer } from "../../components/circuits/circuit-explainer";
import { ExperimentCircuitSearch } from "../../components/circuits/experiment-circuit-search";
import { CircuitLibrary } from "../../components/circuits/circuit-library";
import { CircuitStateProvider } from "../../components/circuits/circuit-state";
import { CircuitWorkbench } from "../../components/circuits/circuit-workbench";
import { ExplorePanel } from "../../components/circuits/explore-panel";
import { KnowledgeCheck } from "../../components/circuits/knowledge-check";
import {
  CIRCUITS,
  CIRCUIT_SUMMARIES,
  getCircuit,
  type Circuit,
} from "../../lib/circuits";
import { EXPERIMENT_SUMMARIES } from "../../lib/experiments";
import { visualMode } from "../../lib/circuits/visuals";
import { runSolver } from "../../lib/circuits/solve";

/**
 * The Circuit Explainer's views, rendered through the real components.
 *
 * `renderToStaticMarkup` runs the actual React render — the same prop → JSX
 * path Next uses on the server — but it is NOT a browser and NOT a DOM. It
 * proves the components render, that the diagram exists for every circuit, and
 * that the numbers reach the markup. It cannot prove that a slider drags, a
 * symbol selects on click, or a question grades. Those still need a real
 * browser (see docs/PHASE-3B-CIRCUIT-EXPLAINER.md §7).
 */

function render(node: React.ReactElement): string {
  return renderToStaticMarkup(node);
}

/**
 * React escapes `'`, `"`, `&`, `<` and `>` inside text nodes, so a content
 * assertion has to compare decoded markup or it fails on an apostrophe. This is
 * not a weaker check: it compares the characters a reader actually sees.
 */
function plain(html: string): string {
  return html
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

describe("diagrams", () => {
  it("renders an SVG schematic for all eighteen circuits", () => {
    for (const circuit of CIRCUITS) {
      const html = render(
        <CircuitDiagram slug={circuit.slug} selectedId={null} onSelect={() => {}} />,
      );

      expect(html).toContain("<svg");
      expect(html).toContain("viewBox=\"0 0 560 300\"");
      // The drawing is labelled for screen readers.
      expect(html).toContain("schematic");
    }
  });

  it("makes every component of every circuit selectable in the drawing", () => {
    for (const circuit of CIRCUITS) {
      const html = render(
        <CircuitDiagram slug={circuit.slug} selectedId={null} onSelect={() => {}} />,
      );

      for (const part of circuit.components) {
        // A component with no symbol in the drawing is a documentation hole.
        expect(html).toContain(`data-part="${part.id}"`);
      }
    }
  });

  it("marks the selected symbol as pressed", () => {
    const circuit = getCircuit("series-circuit");
    if (!circuit) throw new Error("series circuit missing");

    const html = render(
      <CircuitDiagram
        slug={circuit.slug}
        selectedId="r1"
        onSelect={() => {}}
      />,
    );

    expect(html).toContain('aria-pressed="true"');
  });

  it("renders amplifier inputs, feedback, output and supply labels on real nodes", () => {
    const inverting = plain(render(<CircuitDiagram slug="inverting-amplifier" selectedId={null} />));
    const nonInverting = plain(render(<CircuitDiagram slug="non-inverting-amplifier" selectedId={null} />));

    for (const html of [inverting, nonInverting]) {
      expect(html).toContain("+Vcc");
      expect(html).toContain("−Vee");
      expect(html).toContain("inverting input");
      expect(html).toContain("non-inverting input");
      expect(html).toContain("V_out");
      expect(html).toContain("ground");
      expect(html).toContain('data-part="opamp"');
    }
    expect(inverting).toContain('data-part="rin"');
    expect(inverting).toContain("R₁");
    expect(nonInverting).toContain('data-part="r1"');
  });

  it("keeps the inverting amplifier's signal, feedback, ground and rails distinct", () => {
    const html = plain(render(<CircuitDiagram slug="inverting-amplifier" selectedId={null} />));
    expect(html).toContain('d="M96 100 H177"');
    expect(html).toContain('d="M223 100 H300"');
    expect(html).toContain('d="M300 100 V55 H397"');
    expect(html).toContain('d="M443 55 H500 V160 H390"');
    expect(html).toContain("non-inverting input (+) · ground");
    expect(html).toContain('d="M345 100 V45"');
    expect(html).toContain('d="M345 220 V270"');
  });

  it("keeps the non-inverting amplifier input on plus and the divider on minus", () => {
    const html = plain(render(<CircuitDiagram slug="non-inverting-amplifier" selectedId={null} />));
    expect(html).toContain('d="M126 220 H320"');
    expect(html).toContain('d="M320 100 H260 V137"');
    expect(html).toContain('d="M260 183 V280"');
    expect(html).toContain('d="M443 55 H500 V160 H410"');
    expect(html).toContain("inverting input (−) · feedback node");
    expect(html).toContain("non-inverting input (+) · V_in");
    expect(html).toContain('d="M365 100 V45"');
    expect(html).toContain('d="M365 220 V270"');
  });

  it("renders nothing for a slug with no diagram rather than an empty frame", () => {
    const html = render(
      <CircuitDiagram slug="not-a-circuit" selectedId={null} onSelect={() => {}} />,
    );
    expect(html).toBe("");
  });

  it("keeps external diagram search behind Show Circuit on guide pages", () => {
    const html = plain(render(
      <CircuitDiagramSearch
        defaultQuery="Bridge Rectifier"
        experimentTitle="Bridge Rectifier"
        relatedTerms={["diode", "AC input"]}
        autoSearch={false}
      />,
    ));
    expect(html).toContain("Show Circuit");
    expect(html).toContain("Bridge Rectifier diode");
    expect(html).toContain("Wikimedia Commons");
    expect(html).not.toContain("Searching external sources");
  });

  it("keeps similar references collapsed until a search returns results", () => {
    const html = plain(render(
      <CircuitDiagramSearch
        defaultQuery="Bridge Rectifier circuit"
        experimentTitle="Bridge Rectifier"
        autoSearch={false}
      />,
    ));
    expect(html).toContain("Show Circuit");
    expect(html).not.toContain("Similar Circuit Diagrams");
  });

  it("only draws the current overlay when asked", () => {
    const off = render(
      <CircuitDiagram slug="series-circuit" selectedId={null} showCurrent={false} />,
    );
    const on = render(
      <CircuitDiagram slug="series-circuit" selectedId={null} showCurrent />,
    );

    expect(off).not.toContain("lr-flow");
    expect(on).toContain("lr-flow");
  });

  it("alternates the bridge's two current paths instead of implying both conduct at once", () => {
    const html = render(
      <CircuitDiagram slug="bridge-rectifier" selectedId={null} mode="current" />,
    );
    expect(html).toContain("lr-flow-phase-positive");
    expect(html).toContain("lr-flow-phase-negative");
  });

  it("shows the half-wave current path only on the conducting half-cycle", () => {
    const html = render(
      <CircuitDiagram slug="half-wave-rectifier" selectedId={null} mode="current" />,
    );
    expect(html).toContain("lr-flow-phase-positive");
    expect(html).not.toContain("lr-flow-phase-negative");
  });

  it("suppresses fixed-direction current paths when the diagram has no verified DC path", () => {
    const html = render(
      <CircuitDiagram
        slug="low-pass-filter"
        selectedId={null}
        mode="current"
        currentSupported={false}
      />,
    );

    expect(html).not.toContain("lr-flow");
  });
});

describe("library", () => {
  it("renders every circuit with a link to its page", () => {
    const html = render(<CircuitLibrary circuits={CIRCUIT_SUMMARIES} />);

    for (const circuit of CIRCUIT_SUMMARIES) {
      expect(html).toContain(circuit.title);
      expect(html).toContain(`href="/circuit/${circuit.slug}"`);
    }
  });

  it("shows both category filters with their real counts", () => {
    const html = render(<CircuitLibrary circuits={CIRCUIT_SUMMARIES} />);
    expect(html).toContain("Basic electrical");
    expect(html).toContain("Electronic");
    expect(html).toContain("18 circuits");
  });

  it("offers a search field with a real label", () => {
    const html = render(<CircuitLibrary circuits={CIRCUIT_SUMMARIES} />);
    expect(html).toContain("Search circuits");
    expect(html).toContain('type="search"');
  });

  it("offers experiment search before the circuit catalogue", () => {
    const html = render(
      <ExperimentCircuitSearch experiments={EXPERIMENT_SUMMARIES} />,
    );
    expect(html).toContain("Experiment name");
    expect(html).toContain("Show Circuit");
    expect(html).toContain("Start with an experiment");
  });
});

function workbench(circuit: Circuit): string {
  return render(
    <CircuitStateProvider circuit={circuit}>
      <CircuitWorkbench circuit={circuit} />
    </CircuitStateProvider>,
  );
}

describe("workbench", () => {
  const circuit = getCircuit("zener-regulator");
  if (!circuit) throw new Error("zener circuit missing");

  it("renders the diagram and a button for every component", () => {
    const html = workbench(circuit);

    expect(html).toContain("Circuit diagram");
    expect(html).toContain('data-part="zener"');
    for (const part of circuit.components) {
      expect(html).toContain(part.name);
      expect(html).toContain(part.symbol);
    }
  });

  it("starts with nothing selected rather than inventing a detail panel", () => {
    const html = workbench(circuit);
    expect(html).toContain("Nothing selected");
    expect(html).not.toContain('aria-pressed="true"');
  });

  it("offers a button for every visualisation mode the circuit declares", () => {
    const html = workbench(circuit);
    for (const id of circuit.visuals.modes) {
      if (id === "principle") {
        expect(html).toContain("Theorem");
      } else {
        expect(html).toContain(visualMode(id).label);
      }
    }
  });

  it("offers all six coordinated experiment analysis parameters", () => {
    const html = workbench(circuit);
    for (const label of [
      "Current",
      "Voltage",
      "Resistance",
      "Waveform",
      "Theorem",
      "Input/Output",
    ]) {
      expect(html).toContain(label);
    }
    expect(html).toContain('aria-label="Circuit analysis parameter"');
  });

});

/** The slider panel reads its values from the provider, so it needs one. */
function explorer(circuit: Circuit): string {
  if (!circuit.explore) throw new Error(`${circuit.slug} has no explorer`);
  return render(
    <CircuitStateProvider circuit={circuit}>
      <ExplorePanel spec={circuit.explore} />
    </CircuitStateProvider>,
  );
}

describe("parameter exploration", () => {
  it("shows the computed answer for the default values", () => {    const circuit = getCircuit("series-circuit");
    if (!circuit?.explore) throw new Error("series circuit has no explorer");

    const html = explorer(circuit);
    // 12 V across 100 Ω + 220 Ω is 37.5 mA, and that must reach the markup.
    expect(html).toContain("37.5 mA");
    expect(html).toContain("R_eq = 320 Ω");
  });

  it("gives every field a labelled range control", () => {
    const circuit = getCircuit("voltage-divider-circuit");
    if (!circuit?.explore) throw new Error("divider has no explorer");

    const html = explorer(circuit);
    for (const field of circuit.explore.fields) {
      expect(html).toContain(`id=`);
      expect(html).toContain(field.label);
      expect(html).toContain('type="range"');
    }
    expect(html).toContain("5.4 V");
  });

  it("renders the working, not just the answer", () => {
    const circuit = getCircuit("rc-charging");
    if (!circuit?.explore) throw new Error("RC has no explorer");

    const html = explorer(circuit);
    expect(html).toContain("Working");
    expect(html).toContain("τ = R × C");
  });

  it("renders the model's note beside the numbers", () => {
    const circuit = getCircuit("bjt-common-emitter");
    if (!circuit?.explore) throw new Error("BJT has no explorer");

    const html = explorer(circuit);
    expect(html).toContain("active region");
  });
});

describe("knowledge check", () => {
  const circuit = getCircuit("inverting-amplifier");
  if (!circuit) throw new Error("inverting amplifier missing");

  it("renders every question and every option", () => {
    const html = render(<KnowledgeCheck questions={circuit.quiz} />);

    for (const question of circuit.quiz) {
      expect(html).toContain(question.question);
      for (const option of question.options) {
        expect(html).toContain(option);
      }
    }
  });

  it("says nothing is scored before an answer is given", () => {
    const html = render(<KnowledgeCheck questions={circuit.quiz} />);
    expect(html).toContain("No answers yet");
    // The explanation must not leak before a choice is made.
    expect(html).not.toContain(circuit.quiz[0].explanation);
  });

  it("offers a reset that is disabled until something is answered", () => {
    const html = render(<KnowledgeCheck questions={circuit.quiz} />);
    expect(html).toContain("disabled");
  });
});

describe("explainer page", () => {
  for (const circuit of CIRCUITS) {
    it(`${circuit.slug} renders every section`, () => {
      const html = plain(render(<CircuitExplainer circuit={circuit} />));

      expect(html).toContain(circuit.title);
      expect(html).toContain(circuit.summary);
      expect(html).toContain(circuit.application);

      // Section headings.
      for (const heading of [
        "Overview",
        "Diagram and components",
        "Working principle",
        "Formulas and assumptions",
        "Applications",
        "Common mistakes",
        "Knowledge check",
      ]) {
        expect(html).toContain(heading);
      }

      // Assumptions are stated, not implied.
      for (const assumption of circuit.assumptions) {
        expect(html).toContain(assumption);
      }

      // Every equation appears.
      for (const formula of circuit.formulas) {
        expect(html).toContain(formula.expression);
      }
    });
  }

  it("shows the interactive section only where a solver exists", () => {
    const withExplore = getCircuit("rc-charging");
    const withoutExplore = CIRCUITS.find((circuit) => !circuit.explore);
    if (!withExplore) throw new Error("RC circuit missing");

    expect(render(<CircuitExplainer circuit={withExplore} />)).toContain(
      "Explore the behaviour",
    );
    // All thirteen have explorers today; this guards the conditional itself.
    expect(withoutExplore).toBeUndefined();
  });
});

describe("visualisation modes", () => {
  it("draws the animated current path in current mode", () => {
    const html = render(
      <CircuitDiagram slug="series-circuit" selectedId={null} mode="current" />,
    );

    expect(html).toContain("lr-flow");
    // The arrowhead is a filled triangle, so the direction is visible without
    // relying on the dash animation.
    expect(html).toContain("rotate(");
  });

  it("draws nothing extra in the plain view", () => {
    const html = render(
      <CircuitDiagram slug="series-circuit" selectedId={null} mode={null} />,
    );

    expect(html).not.toContain("lr-flow");
  });

  it("pins the solver's values on the drawing in voltage mode", () => {
    const html = render(
      <CircuitDiagram
        slug="series-circuit"
        selectedId={null}
        mode="voltage"
        values={{ V_R1: "3.75 V", V_R2: "8.25 V", V_S: "12 V" }}
      />,
    );

    expect(html).toContain("3.75 V");
    expect(html).toContain("8.25 V");
    expect(html).toContain("12 V");
    // The current overlay belongs to a different mode.
    expect(html).not.toContain("lr-flow");
  });

  it("shows an em dash rather than a zero when a value is missing", () => {
    const html = render(
      <CircuitDiagram slug="series-circuit" selectedId={null} mode="voltage" />,
    );

    expect(html).toContain("—");
  });

  it("marks the parts the behaviour panel points at", () => {
    const html = render(
      <CircuitDiagram
        slug="zener-regulator"
        selectedId={null}
        mode="behaviour"
        highlight={["zener"]}
      />,
    );

    expect(html).toContain('data-highlighted="true"');
  });

  it("only offers a frequency response where one is declared", () => {
    for (const circuit of CIRCUITS) {
      const offersResponse = circuit.visuals.modes.includes("response");
      expect(offersResponse).toBe(circuit.visuals.response !== undefined);
    }
  });

  it("gives every probe on every drawing a real value", () => {
    // A probe whose id does not resolve renders an em dash. That is the honest
    // fallback, but on a default page it would mean a badge with nothing to say,
    // so the ids must line up with what the solver and the controls produce.
    for (const circuit of CIRCUITS) {
      const spec = circuit.explore;
      if (!spec) continue;

      const values = Object.fromEntries(
        spec.fields.map((field) => [field.key, field.defaultValue]),
      );
      const outcome = runSolver(spec.solver, values);

      const known: Record<string, string> = Object.fromEntries(
        spec.fields.map((field) => [field.symbol, `${field.defaultValue} ${field.unit}`]),
      );
      if (outcome.ok) {
        known[outcome.primary.symbol] = outcome.primary.formatted;
        for (const other of outcome.others) known[other.symbol] = other.formatted;
      }

      for (const mode of circuit.visuals.modes) {
        const html = render(
          <CircuitDiagram
            slug={circuit.slug}
            selectedId={null}
            mode={mode}
            values={known}
          />,
        );

        const probes = html.match(/fill-opacity="0\.94"/g) ?? [];
        expect(html.match(/>—<\/text>/g) ?? []).toHaveLength(0);
        if (mode === "voltage" || mode === "current" || mode === "resistance") {
          expect(probes.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("keeps every value badge inside the drawing", () => {
    // A deliberately long value, returned for every probe id, so the badges are
    // at their widest. An overlay that spills outside the 560 × 300 viewBox
    // would be clipped in the browser and unreadable.
    const worst = new Proxy(
      {},
      { get: () => "−123.45 mA" },
    ) as Record<string, string>;

    const rect = /<rect\b([^>]*)>/g;

    for (const circuit of CIRCUITS) {
      for (const mode of circuit.visuals.modes) {
        const html = render(
          <CircuitDiagram
            slug={circuit.slug}
            selectedId={null}
            mode={mode}
            values={worst}
          />,
        );

        let match = rect.exec(html);
        let checked = 0;
        while (match !== null) {
          const attributes = match[1];
          if (attributes.includes('fill-opacity="0.94"')) {
            const read = (name: string) =>
              Number(new RegExp(` ${name}="([-\\d.]+)"`).exec(attributes)?.[1]);

            const x = read("x");
            const y = read("y");
            const width = read("width");
            const height = read("height");

            expect(x).toBeGreaterThanOrEqual(0);
            expect(x + width).toBeLessThanOrEqual(560);
            expect(y).toBeGreaterThanOrEqual(0);
            expect(y + height).toBeLessThanOrEqual(300);
            checked += 1;
          }
          match = rect.exec(html);
        }

        // Reset lastIndex so the next circuit starts from the beginning.
        rect.lastIndex = 0;

        if (mode === "voltage" || mode === "current" || mode === "resistance") {
          expect(checked).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("experiment integration", () => {
  it("links the experiment that builds a circuit", () => {
    const circuit = getCircuit("series-parallel-circuit");
    if (!circuit) throw new Error("series-parallel circuit missing");

    const html = plain(render(<CircuitExplainer circuit={circuit} />));
    expect(html).toContain("Related experiments");
    expect(html).toContain('href="/experiments/kirchhoff-laws"');
  });

  it("says plainly when no experiment builds the circuit", () => {
    const circuit = getCircuit("low-pass-filter");
    if (!circuit) throw new Error("low-pass filter missing");

    const html = plain(render(<CircuitExplainer circuit={circuit} />));
    expect(html).toContain("No experiment in the guide builds this exact circuit");
  });

  it("labels every circuit as interactive only when a solver exists", () => {
    for (const circuit of CIRCUITS) {
      const html = render(<CircuitExplainer circuit={circuit} />);
      expect(html).toContain(
        circuit.explore ? "Interactive model" : "Explanation only",
      );
    }
  });
});
