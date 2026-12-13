import { renderToStaticMarkup } from "react-dom/server";

import { ExperimentBrowser } from "@/components/experiments/experiment-browser";
import { ExperimentDetail } from "@/components/experiments/experiment-detail";
import { ExperimentVivaQuiz } from "@/components/experiments/experiment-viva-quiz";
import { ObservationTable } from "@/components/experiments/observation-table";
import { VivaList } from "@/components/experiments/viva-list";
import { EXPERIMENTS, EXPERIMENT_SUMMARIES, getExperiment } from "@/lib/experiments";
import { getCircuit } from "@/lib/circuits";
import { circuitsForExperiment } from "@/lib/experiments/circuit-links";

import { describe, expect, it } from "../support/harness";

/**
 * React-layer tests for the Experiment Guide.
 *
 * These render the real components with `react-dom/server` and assert on the
 * markup, so the prop → JSX mapping is covered. What they do NOT cover is
 * interaction: typing into a cell, pressing Reset, collapsing a theory section
 * and revealing a viva answer all need a DOM, and no DOM implementation is
 * installed in this project. Those paths are verified by reading the code and
 * by the fact that the controls are native `<details>` and `<button>` elements.
 */

function decode(html: string): string {
  return html
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function render(node: Parameters<typeof renderToStaticMarkup>[0]): string {
  return decode(renderToStaticMarkup(node));
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

describe("experiment catalogue component", () => {
  const html = render(<ExperimentBrowser experiments={EXPERIMENT_SUMMARIES} />);

  it("lists every experiment in the catalogue", () => {
    for (const experiment of EXPERIMENTS) {
      expect(html).toContain(experiment.title);
    }
  });

  it("links each card to its own detail route", () => {
    for (const experiment of EXPERIMENTS) {
      expect(html).toContain(`href="/experiments/${experiment.slug}"`);
    }
  });

  it("labels the search box and offers a subject filter", () => {
    expect(html).toContain("Search experiments");
    expect(html).toContain('type="search"');
    expect(html).toContain('aria-label="Filter by subject"');
    expect(html).toContain("Electronics");
    expect(html).toContain("Electrical engineering");
  });

  it("marks exactly one filter as pressed on first render", () => {
    // "All" is the default; no category should also claim to be selected.
    expect(count(html, 'aria-pressed="true"')).toBe(1);
    expect(count(html, 'aria-pressed="false"')).toBe(2);
  });

  it("reports the real catalogue size rather than a fixed number", () => {
    expect(html).toContain(`${EXPERIMENTS.length} experiments`);
    expect(html).toContain(`>${EXPERIMENTS.length}<`);
  });

  it("renders no empty state while results exist", () => {
    expect(html).not.toContain("No experiment matches that search");
  });
});

describe("observation table component", () => {
  const experiment = getExperiment("pn-junction-diode");
  if (!experiment) throw new Error("missing experiment: pn-junction-diode");

  const table = experiment.observations[0];
  const html = render(<ObservationTable table={table} index={0} />);

  it("renders the caption and every column heading", () => {
    expect(html).toContain(table.caption);

    for (const column of table.columns) {
      expect(html).toContain(column.label);
    }
  });

  it("renders one editable input per cell, each with an accessible name", () => {
    const inputs = count(html, "<input");
    expect(inputs).toBe(table.rows * table.columns.length);
    expect(html).toContain('aria-label="Row 1, Forward voltage in V"');
    expect(html).toContain(`aria-label="Row ${table.rows}, Forward current in mA"`);
  });

  it("starts empty: no cell carries a value", () => {
    // React renders value="" for a controlled empty input, so the assertion is
    // that no input carries a *non-empty* value — anything else would mean the
    // app had invented a reading.
    expect(html).not.toMatch(/value="[^"]+"/);
    expect(html).toContain("empty");
  });

  it("offers a Reset control that is disabled until something is typed", () => {
    expect(html).toContain("Reset");
    expect(html).toContain("disabled");
  });

  it("states that entries stay in the tab and nothing is uploaded", () => {
    expect(html).toContain("cleared on reload");
    expect(html).toContain("Nothing is uploaded");
  });
});

describe("viva component", () => {
  const experiment = getExperiment("zener-diode");
  if (!experiment) throw new Error("missing experiment: zener-diode");

  const html = render(<VivaList items={experiment.viva} />);

  it("renders every question inside a native disclosure", () => {
    expect(count(html, "<details")).toBe(experiment.viva.length);

    for (const item of experiment.viva) {
      expect(html).toContain(item.question);
    }
  });

  describe("experiment viva quiz", () => {
    const experiment = getExperiment("pn-junction-diode");
    if (!experiment || !experiment.vivaQuiz?.length) {
      throw new Error("missing curated quiz: pn-junction-diode");
    }

    const html = render(
      <ExperimentVivaQuiz
        experimentSlug={experiment.slug}
        experimentTitle={experiment.title}
        experimentSummary={experiment.summary}
        questions={experiment.vivaQuiz}
      />,
    );

    it("starts with the selected experiment and a truthful question count", () => {
      expect(html).toContain(experiment.title);
      expect(html).toContain(`${experiment.vivaQuiz?.length} questions`);
      expect(html).toContain("Beginner");
      expect(html).toContain("Intermediate");
      expect(html).toContain("Advanced");
      expect(html).toContain("Start quiz");
    });

    it("does not reveal a question answer before a quiz starts", () => {
      const first = experiment.vivaQuiz?.[0];
      if (!first) throw new Error("missing quiz question");
      expect(html).not.toContain(first.question);
      expect(html).not.toContain(first.options.find((option) => option.id === first.correctOptionId)?.text ?? "");
    });
  });

  it("keeps answers in the markup so they work without JavaScript", () => {
    for (const item of experiment.viva) {
      expect(html).toContain(item.answer.slice(0, 60));
    }
  });

  it("numbers the questions", () => {
    expect(html).toContain("Q1");
    expect(html).toContain(`Q${experiment.viva.length}`);
  });
});

describe("experiment detail component", () => {
  const experiment = getExperiment("rc-transient-response");
  if (!experiment) throw new Error("missing experiment: rc-transient-response");

  const html = render(<ExperimentDetail experiment={experiment} />);

  it("renders every section anchor the side rail points at", () => {
    for (const id of [
      "overview",
      "apparatus",
      "circuit",
      "theory",
      "setup",
      "procedure",
      "formulas",
      "example",
      "observations",
      "result",
      "precautions",
      "viva",
    ]) {
      expect(html).toContain(`id="${id}"`);
      expect(html).toContain(`href="#${id}"`);
    }
  });

  it("shows the title, category and level", () => {
    expect(html).toContain(experiment.title);
    expect(html).toContain("Electrical engineering");
    expect(html).toContain(experiment.level);
  });

  it("labels the experiment aim", () => {
    expect(html).toContain("Aim");
    expect(html).toContain(experiment.aim ?? experiment.summary);
  });

  it("lists the apparatus with its specification", () => {
    for (const item of experiment.apparatus) {
      expect(html).toContain(item.name);
    }
    expect(html).toContain("100 µF, 25 V electrolytic");
  });

  it("numbers every procedure step", () => {
    expect(count(html, "<li")).toBeGreaterThanOrEqual(experiment.procedure.length);
    expect(html).toContain(experiment.procedure[0] ?? "");
    expect(html).toContain(experiment.procedure[experiment.procedure.length - 1] ?? "");
  });

  it("prints every formula with its variables", () => {
    for (const formula of experiment.formulas) {
      expect(html).toContain(formula.caption);
      for (const variable of formula.variables) {
        expect(html).toContain(variable.meaning);
      }
    }
  });

  it("marks the worked example as illustrative", () => {
    expect(html.toLowerCase()).toContain("illustrative");
    expect(html).toContain("not lab readings");
  });

  it("renders an observation table per measurement, all empty", () => {
    for (const table of experiment.observations) {
      expect(html).toContain(table.caption);
    }
    expect(html).not.toMatch(/<input[^>]*value="[^"]+"/);
  });

  it("does not claim the experiment succeeded", () => {
    expect(html).toContain("No result is claimed for you");
  });

  it("renders the print control and the content review notes", () => {
    expect(html).toContain("Print guide");
    expect(html).toContain("Content review notes");
    expect(html).toContain(experiment.contentNotes[0] ?? "");
  });
});

describe("experiment circuit sections", () => {
  for (const experiment of EXPERIMENTS) {
    it(`${experiment.slug} has its verified diagram or an honest missing state`, () => {
      const markup = render(<ExperimentDetail experiment={experiment} />);
      const linked = circuitsForExperiment(experiment.slug)
        .map((slug) => getCircuit(slug))
        .filter((circuit) => circuit !== undefined);

      if (experiment.circuitAnalysis) {
        expect(markup).toContain("<svg");
        for (const scene of experiment.circuitAnalysis.scenes) {
          expect(markup).toContain(scene.title);
        }
        expect(markup).toContain(experiment.circuitAnalysis.scenes[0]?.caption ?? "");
        for (const parameter of ["Current", "Voltage", "Resistance", "Waveform", "Theorem", "Input/Output"]) {
          expect(markup).toContain(parameter);
        }
      } else if (linked.length > 0) {
        expect(markup).toContain("<svg");
        for (const circuit of linked) {
          expect(markup).toContain(circuit.title);
          expect(markup).toContain(circuit.diagram.caption);
        }
      } else {
        expect(markup).toContain("No verified circuit diagram is available");
      }

      expect(markup.indexOf('id="apparatus"')).toBeLessThan(
        markup.indexOf('id="circuit"'),
      );
      expect(markup.indexOf('id="circuit"')).toBeLessThan(
        markup.indexOf('id="theory"'),
      );
      if (experiment.circuitCoverageNote) {
        expect(markup).toContain(experiment.circuitCoverageNote);
        expect(markup).toContain("Diagram coverage limitation");
      }
    });
  }
});
