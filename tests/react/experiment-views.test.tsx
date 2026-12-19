import { renderToStaticMarkup } from "react-dom/server";

import {
  ExperimentBrowser,
  StudentExperimentCard,
} from "@/components/experiments/experiment-browser";
import { ExperimentDetail } from "@/components/experiments/experiment-detail";
import { ExperimentVivaQuiz } from "@/components/experiments/experiment-viva-quiz";
import { ObservationTable } from "@/components/experiments/observation-table";
import { FormulaCalculator, calculateFormula, calculationInputSymbols, summarizeProgress } from "@/components/experiments/experiment-interactions";
import { StudentExperimentGuideView } from "@/components/experiments/student-experiment-guide";
import { VivaList } from "@/components/experiments/viva-list";
import { EXPERIMENTS, EXPERIMENT_SUMMARIES, getExperiment } from "@/lib/experiments";
import { getCircuit } from "@/lib/circuits";
import { circuitsForExperiment } from "@/lib/experiments/circuit-links";
import { buildRecord, emptyDraft } from "@/lib/experiments/model";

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

  it("renders the universal progress dashboard from the catalogue", () => {
    expect(html).toContain("Learning overview");
    expect(html).toContain("My Progress");
    expect(html).toContain(`>${EXPERIMENTS.length}<`);
    expect(html).toContain("0% complete");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("Not started");
  });

  it("summarizes independent progress without mixing experiment slugs", () => {
    const summary = summarizeProgress(
      [{ slug: "first", title: "First" }, { slug: "second", title: "Second" }],
      {
        first: ["overview", "apparatus"],
        second: Array.from({ length: 15 }, (_, index) => [
          "overview", "apparatus", "components", "circuit", "theory", "setup", "procedure", "formulas", "example", "observations", "result", "precautions", "viva", "quiz", "learning",
        ][index]),
      },
    );
    expect(summary.total).toBe(2);
    expect(summary.completed).toBe(1);
    expect(summary.ongoing).toBe(1);
    expect(summary.completedSections).toBe(17);
    expect(summary.percentage).toBe(57);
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

  it("states that entries are saved locally and nothing is uploaded", () => {
    expect(html).toContain("Save Readings");
    expect(html.toLowerCase()).toContain("nothing is uploaded");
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
      "components",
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
      "learning",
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
    expect(html).toContain("Try a calculation");
    expect(html).toContain("theoretical calculations, not measurements");
  });

  it("renders the component explorer, local progress controls and learning check", () => {
    expect(html).toContain("Component explorer");
    expect(html).toContain("My Progress");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("Mark sections as you study");
    expect(html).toContain("Three viva prompts");
    expect(html).toContain("I can explain the aim");
  });

  it("labels the result as an expected interpretation rather than a claimed measurement", () => {
    expect(html).toContain("Expected interpretation — compare these points with your saved readings.");
    expect(html).not.toContain("No result is claimed for you");
  });

  it("treats the amplifier gain as a calculated output", () => {
    const experiment = getExperiment("opamp-amplifiers");
    if (!experiment) throw new Error("op-amp experiment missing");
    const formula = experiment.formulas.find((item) => item.expression === "A_v = −R_f / R₁");
    if (!formula) throw new Error("inverting gain formula missing");

    const markup = render(<FormulaCalculator formulas={[formula]} />);
    expect(markup).toContain("Calculated output");
    expect(markup).toContain("A_v");
    expect(markup.match(/name="A_v"/g)).toBeNull();

    const calculation = calculateFormula(formula, { R_f: "34", "R₁": "22" });
    expect(calculation).toEqual({
      result: "A_v = -1.54545",
      substitution: "A_v = −34 Ω ÷ 22 Ω",
    });
  });

  it("calculates representative diode, rectifier, transistor, RC and resonance formulas", () => {
    const diode = getExperiment("pn-junction-diode");
    const rectifier = getExperiment("rectifiers");
    const transistor = getExperiment("bjt-common-emitter");
    const rc = getExperiment("rc-transient-response");
    const resonance = getExperiment("rlc-resonance");
    if (!diode || !rectifier || !transistor || !rc || !resonance) throw new Error("missing representative experiment");

    expect(calculateFormula(diode.formulas.find((item) => item.expression === "R_f = V_f / I_f")!, { V_f: "0.7", I_f: "0.001" })).toEqual({
      result: "R_f = 700 Ω",
      substitution: "R_f = 0.7 V ÷ 0.001 A",
    });
    expect(calculateFormula(rectifier.formulas.find((item) => item.expression === "V_dc = V_m / π")!, { V_m: "10" })).toEqual({
      result: "V_dc = 3.1831 V",
      substitution: "V_m ÷ π",
    });
    expect(calculateFormula(transistor.formulas.find((item) => item.expression === "β = I_C / I_B")!, { I_C: "0.01", I_B: "0.0001" })).toEqual({
      result: "β = 100",
      substitution: "I_C ÷ I_B",
    });
    expect(calculateFormula(rc.formulas.find((item) => item.expression === "τ = R C")!, { R: "1000", C: "0.000001" })).toEqual({
      result: "τ = 0.001 s",
      substitution: "τ = 1000 Ω × 0.000001 F",
    });
    expect(calculateFormula(resonance.formulas.find((item) => item.expression === "f₀ = 1 / (2π √(L C))")!, { L: "0.01", C: "0.000001" })).toEqual({
      result: "f₀ = 1591.55 Hz",
      substitution: "f₀ = 1 ÷ (2π√(0.01 H × 0.000001 F))",
    });
  });

  it("does not present unsupported symbolic laws as live calculators", () => {
    const experiment = getExperiment("kirchhoff-laws");
    if (!experiment) throw new Error("Kirchhoff experiment missing");
    const formula = experiment.formulas.find((item) => item.expression.startsWith("Σ I"));
    if (!formula) throw new Error("KCL formula missing");
    expect(calculationInputSymbols(formula)).toEqual([]);
    expect(calculateFormula(formula, {})).toBeNull();
  });

  it("marks the worked example as illustrative", () => {
    expect(html.toLowerCase()).toContain("illustrative");
    expect(html).toContain("not lab readings");
  });

  it("renders an observation table per measurement, all empty", () => {
    for (const table of experiment.observations) {
      expect(html).toContain(table.caption);
    }
    expect(html).not.toMatch(/<input[^>]*type="number"[^>]*value="[^"]+"/);
  });

  it("collapses the theory section and its subsections by default", () => {
    expect(html).toContain(">Theory</span>");
    expect(html).not.toContain('<details open');
    expect(html).toContain("Expand to study");
  });

  it("renders the print control and concise technical notes", () => {
    expect(html).toContain("Print guide");
    expect(html).toContain("Technical notes");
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

describe("student and imported experiment guides", () => {
  const importedBridge = buildRecord(
    {
      ...emptyDraft(),
      title: "Bridge Rectifier",
      category: "electronics",
      subject: "Analog Electronics Lab",
      level: "Core",
      summary: "Measure the DC output voltage and ripple factor of a full-wave bridge rectifier.",
      aim: "To construct a bridge rectifier and compare DC output and ripple with and without a filter capacitor.",
      objectives: "Assemble a four-diode bridge rectifier\nMeasure DC load voltage and ripple voltage",
      apparatus: "1N4007 diodes — 4 nos.\nStep-down transformer — 12 V RMS, 50 Hz\nLoad resistor — 1 kΩ",
      theory: "During each half cycle, two diagonally opposite diodes conduct in series through the load.",
      setupIntro: "Connect the secondary winding across the bridge AC terminals.",
      connections: "Transformer secondary A -> Bridge AC1\nBridge + -> Load resistor terminal 1",
      checks: "Check diode cathode bands before powering on.",
      components: "1N4007 | Rectifier diode | Anode, cathode",
      procedure: "Wire the bridge circuit\nObserve the waveform on the CRO",
      formulas: "Vdc = 2Vm / π — Average DC output without filter",
      calculations: "Vdc = 2 * 16.97 / 3.1416 | 33.94 / 3.1416 | 10.8 V",
      observationColumns: "Load resistance | kΩ\nDC voltage | V",
      observationRows: "4",
      result: "The full-wave bridge rectifier produces pulsing DC smoothed by the capacitor.",
      precautions: "Verify diode polarity before switching on.",
      viva: "How many diodes conduct per half cycle? | Two diodes conduct in series.",
      sources:
        "All About Circuits — Bridge Rectifier | https://www.allaboutcircuits.com/textbook/semiconductors/chpt-3/rectifier-circuits/",
    },
    { now: "2026-12-16T08:00:00.000Z", origin: "imported" },
  );

  const minimalManual = buildRecord(
    {
      ...emptyDraft(),
      title: "Custom Half-Wave Check",
      summary: "Minimal manually written experiment with optional sections switched off.",
      aim: "Verify the diode conducts only on positive half cycles.",
      objectives: "Record rectified output polarity",
      procedure: "Connect diode in series with resistor and measure output",
      enabled: {
        theory: false,
        setup: false,
        components: false,
        formulas: false,
        calculations: false,
        observations: false,
        result: false,
        precautions: false,
        viva: false,
        media: false,
        sources: false,
      },
    },
    { now: "2026-12-16T09:00:00.000Z", origin: "manual" },
  );

  it("gives saved student experiment cards a working Open guide link alongside Edit and Delete", () => {
    const html = render(
      <ul>
        <StudentExperimentCard
          record={importedBridge}
          index={0}
          confirming={false}
          onEdit={() => {}}
          onAskDelete={() => {}}
          onCancelDelete={() => {}}
          onDelete={async () => {}}
        />
      </ul>,
    );

    expect(html).toContain(`href="/experiments/${importedBridge.slug}"`);
    expect(html).toContain("Open guide");
    expect(html).toContain("Edit");
    expect(html).toContain("Delete");
    expect(html).toContain("Unverified");
    expect(html).toContain("Imported");
  });

  it("labels a verified student card without calling it deterministic content", () => {
    const html = render(
      <ul>
        <StudentExperimentCard
          record={{ ...importedBridge, review: "verified", verifiedAt: "2026-12-16T10:00:00.000Z" }}
          index={0}
          confirming={false}
          onEdit={() => {}}
          onAskDelete={() => {}}
          onCancelDelete={() => {}}
          onDelete={async () => {}}
        />
      </ul>,
    );

    expect(html).toContain("Verified");
    expect(html).not.toContain("Unverified");
  });

  it("renders a recovered verified imported circuit template", () => {
    const importedR2r = {
      ...importedBridge,
      title: "R–2R Ladder DAC",
      summary: "Convert a digital word into an analog voltage.",
      circuitTemplate: "r2r-ladder-dac",
      review: "verified" as const,
      verifiedAt: "2026-12-17T10:00:00.000Z",
      components: [
        { name: "R–2R ladder", role: "binary weighted network" },
        { name: "Operational amplifier", role: "summing amplifier" },
      ],
    };
    const html = renderToStaticMarkup(<ExperimentDetail experiment={importedR2r} />);
    expect(html).toContain("R–2R Ladder DAC");
    expect(html).toContain("Open interactive explainer");
    expect(html).toContain("D3");
  });

  it("opens an unverified imported Bridge Rectifier experiment with its full content and source URLs", () => {
    const html = render(<ExperimentDetail experiment={importedBridge} />);

    expect(html).toContain("Bridge Rectifier");
    expect(html).toContain("Unverified");
    expect(html).toContain("Imported");
    expect(html).not.toContain("Deterministic content");
    expect(html).toContain("Analog Electronics Lab");
    expect(html).toContain("1N4007 diodes");
    expect(html).toContain("Two diodes conduct in series.");
    expect(html).toContain("Vdc = 2Vm / π");
    expect(html).toContain("10.8 V");
    expect(html).toContain("All About Circuits — Bridge Rectifier");
    expect(html).toContain(
      'href="https://www.allaboutcircuits.com/textbook/semiconductors/chpt-3/rectifier-circuits/"',
    );
    expect(html).toContain('id="sources"');
    expect(html).toContain('href="#sources"');
    expect(html).toContain("No worked example is included for this student record.");
  });

  it("renders a minimal manual student experiment without crashing on disabled optional sections", () => {
    const html = render(<ExperimentDetail experiment={minimalManual} />);

    expect(html).toContain("Custom Half-Wave Check");
    expect(html).toContain("Yours");
    expect(html).toContain("Unverified");
    expect(html).not.toContain("Deterministic content");
    expect(html).toContain("No theory section was added to this experiment.");
    expect(html).toContain("No observation table was added to this experiment.");
  });

  it("handles loading, loaded unverified records, and missing/deleted records in StudentExperimentGuideView", () => {
    const loadingHtml = render(
      <StudentExperimentGuideView
        slug={importedBridge.slug}
        ready={false}
        error={null}
        record={undefined}
      />,
    );
    expect(loadingHtml).toContain("Loading saved experiment from this browser");

    const loadedHtml = render(
      <StudentExperimentGuideView
        slug={importedBridge.slug}
        ready={true}
        error={null}
        record={importedBridge}
        onAskVerify={() => {}}
        onCancelVerify={() => {}}
        onConfirmVerify={() => {}}
      />,
    );
    expect(loadedHtml).toContain("Bridge Rectifier");
    expect(loadedHtml).toContain("Unverified");
    expect(loadedHtml).toContain("Edit");
    expect(loadedHtml).toContain("Delete");
    expect(loadedHtml).toContain("Verify Experiment");

    const reviewHtml = render(
      <StudentExperimentGuideView
        slug={importedBridge.slug}
        ready={true}
        error={null}
        record={importedBridge}
        confirmingVerification
        onCancelVerify={() => {}}
        onConfirmVerify={() => {}}
      />,
    );
    expect(reviewHtml).toContain("Review before verifying");
    expect(reviewHtml).toContain("theory, components, circuit diagram");
    expect(reviewHtml).toContain("source references");
    expect(reviewHtml).toContain("Confirm verification");
    expect(reviewHtml).not.toContain("Verified</span>");

    const verifiedHtml = render(
      <ExperimentDetail
        experiment={{ ...importedBridge, review: "verified", verifiedAt: "2026-12-16T10:00:00.000Z" }}
      />,
    );
    expect(verifiedHtml).toContain("Verified");
    expect(verifiedHtml).not.toContain("Deterministic content");

    const missingHtml = render(
      <StudentExperimentGuideView
        slug="student-deleted-record"
        ready={true}
        error={null}
        record={undefined}
      />,
    );
    expect(missingHtml).toContain("Saved experiment not found");
    expect(missingHtml).toContain("student-deleted-record");
    expect(missingHtml).toContain('href="/experiments"');
    expect(missingHtml).toContain("Return to experiment catalogue");
  });
});
