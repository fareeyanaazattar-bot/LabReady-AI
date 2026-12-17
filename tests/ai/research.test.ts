import { describe, expect, it } from "../support/harness";

import {
  RESEARCH_REQUIRED,
  RESEARCH_SECTIONS,
  blockingGaps,
  duplicateKey,
  findDuplicate,
  researchToResult,
  type RawResearch,
} from "@/lib/ai/research";
import { CURATED_RECORDS } from "@/lib/experiments/model";
import { allRecords } from "@/lib/experiments/access";
import { buildRecord, emptyDraft, validateDraft } from "@/lib/experiments/model";

/**
 * Research → draft mapping.
 *
 * The whole point of this file is that a research result can become a *draft*
 * and nothing more. Every test below either checks that the mapping lands in the
 * right field or checks that something is deliberately left empty.
 */

const FULL: RawResearch = {
  title: "Zener Diode Characteristics",
  category: "electronics",
  subject: "Analog Electronics Laboratory",
  level: "core",
  sections: {
    overview: "Measures the reverse characteristics of a Zener diode and its regulation point.",
    aim: "To determine the Zener breakdown voltage and the regulation characteristic.",
    objectives: ["Plot the reverse V-I characteristic", "Identify the Zener voltage"],
    apparatus: [
      { name: "Zener diode", specification: "1N4742A, 12 V" },
      { name: "Series resistor", specification: "1 kΩ, 0.25 W" },
    ],
    theory: ["A Zener diode conducts in reverse once the field reaches breakdown."],
    connections: [
      { from: "Cathode", to: "Positive rail through 1 kΩ" },
      { from: "Anode", to: "Ground" },
    ],
    procedure: ["Set the supply to zero", "Increase in steps and record"],
    formulas: [{ expression: "V_Z = V_R", caption: "Zener voltage equals the reverse drop" }],
    observationColumns: [
      { label: "Reverse voltage", unit: "V" },
      { label: "Reverse current", unit: "mA" },
    ],
    calculations: [
      { expression: "I = (V_S − V_Z) / R", substitution: "(9 − 5) / 1000", result: "4 mA" },
    ],
    result: "The Zener voltage is established from the characteristic.",
    precautions: ["Observe the diode polarity", "Limit the current with a series resistor"],
    viva: [{ question: "Why is a Zener used in reverse?", answer: "It regulates in reverse breakdown." }],
    components: [{ name: "Zener diode", role: "Voltage reference", terminals: "Anode, cathode" }],
    diagram: "Cathode to the positive rail through the series resistor; anode to ground.",
  },
  circuitTemplate: "zener-regulator",
  sources: [
    { url: "https://www.ti.com/lit/ds/symlink/1n4742a.pdf", title: "1N4742A datasheet" },
    { url: "javascript:alert(1)", title: "Injected" },
  ],
  uncertain: ["result"],
};

describe("researchToResult — mapping", () => {
  const result = researchToResult(FULL);

  it("takes the title and the subject", () => {
    expect(result.draft.title).toBe("Zener Diode Characteristics");
    expect(result.draft.subject).toBe("Analog Electronics Laboratory");
  });

  it("maps the category and level onto the catalogue's vocabulary", () => {
    expect(result.draft.category).toBe("electronics");
    expect(result.draft.level).toBe("Core");
  });

  it("maps the apparatus into the form's dash format", () => {
    expect(result.draft.apparatus).toContain("Zener diode — 1N4742A, 12 V");
  });

  it("maps the connections into the form's arrow format", () => {
    expect(result.draft.connections).toContain("Cathode -> Positive rail through 1 kΩ");
  });

  it("maps the viva questions into question | answer lines", () => {
    expect(result.draft.viva).toContain("Why is a Zener used in reverse? |");
  });

  it("maps the observation columns with their units", () => {
    expect(result.draft.observationColumns).toContain("Reverse voltage | V");
    expect(result.draft.observationColumns).toContain("Reverse current | mA");
  });

  it("maps formulas with a caption", () => {
    expect(result.draft.formulas).toContain("V_Z = V_R — Zener voltage equals the reverse drop");
  });

  it("keeps only validated sources", () => {
    expect(result.sources).toHaveLength(1);
    expect(result.sources[0].host).toBe("ti.com");
  });

  it("writes the sources into the draft in the form's title | url format", () => {
    expect(result.draft.sources).toContain("1N4742A datasheet | https://www.ti.com");
  });

  it("carries the model's own uncertainty list through untouched", () => {
    expect(result.uncertain).toEqual(["result"]);
  });

  it("keeps the diagram as words, never as an image", () => {
    expect(result.diagramNote).toContain("Cathode");
    expect(result.draft.setupIntro).toContain("Cathode");
    expect(result.draft.circuitTemplate).toBe("zener-regulator");
    expect(result.draft.mediaSrc).toBe("");
    expect(result.draft.enabled.media).toBe(false);
  });
});

describe("topology-based imported template matching", () => {
  it("matches an R–2R DAC from component and behavior evidence without its title", () => {
    const result = researchToResult({
      title: "Digital converter practical",
      sections: {
        overview: "Build an R-2R ladder DAC.",
        components: [
          { name: "R-2R ladder", role: "binary weighted network", terminals: "D3 D2 D1 D0" },
          { name: "Op-amp", role: "summing amplifier", terminals: "inverting input, output" },
        ],
        connections: "Digital switches -> R-2R ladder -> op-amp summing node",
        theory: "The digital to analog converter produces an analog staircase.",
      },
    });

    expect(result.draft.circuitTemplate).toBe("r2r-ladder-dac");
    expect(result.circuitTemplateReason).toContain("R–2R");
  });

  it("matches validated rectifier and amplifier topologies from technical evidence", () => {
    expect(researchToResult({
      title: "Imported rectifier",
      sections: {
        overview: "Measure a bridge rectifier.",
        aim: "Study rectification.",
        components: ["Diodes", "Bridge rectifier"],
        connections: ["AC source -> bridge diode network -> load"],
        theory: ["The bridge rectifier conducts alternate diode pairs."],
      },
    }).draft.circuitTemplate).toBe("bridge-rectifier");

    expect(researchToResult({
      title: "Imported amplifier",
      sections: {
        overview: "Measure a common emitter amplifier.",
        aim: "Study voltage gain.",
        components: ["NPN transistor", "collector resistor"],
        connections: ["collector -> output", "emitter -> ground"],
        theory: ["The common-emitter amplifier inverts the signal."],
      },
    }).draft.circuitTemplate).toBe("bjt-common-emitter");

    expect(researchToResult({
      title: "Imported non-inverting amplifier",
      sections: {
        overview: "Measure a non-inverting operational amplifier.",
        aim: "Study closed-loop gain.",
        components: ["Operational amplifier", "feedback resistor"],
        connections: ["input -> non-inverting input", "output -> feedback network"],
        theory: ["The non-inverting amplifier uses negative feedback."],
      },
    }).draft.circuitTemplate).toBe("non-inverting-amplifier");
  });
});

describe("researchToResult — nothing is invented", () => {
  const result = researchToResult(FULL);

  it("leaves the observation table empty", () => {
    // Columns say what to measure; the draft has no cell values at all, and the
    // record builder only ever produces empty rows.
    expect(result.draft.observationRows).toBe("3");

    const record = buildRecord(result.draft, { now: "2026-01-01T00:00:00.000Z" });
    for (const table of record.observations) {
      expect(table.rows).toBeGreaterThan(0);
      expect(Object.keys(table)).not.toContain("values");
    }
  });

  it("does not attach a diagram image", () => {
    expect(result.draft.mediaName).toBe("");
    expect(result.draft.mediaSrc).toBe("");
  });

  it("marks the record as imported and unverified", () => {
    const record = buildRecord(result.draft, {
      now: "2026-01-01T00:00:00.000Z",
      origin: "imported",
    });

    expect(record.origin).toBe("imported");
    expect(record.review).toBe("unverified");
  });

  it("still defaults to a manual record when no origin is given", () => {
    const record = buildRecord(result.draft, { now: "2026-01-01T00:00:00.000Z" });
    expect(record.origin).toBe("manual");
  });

  it("keeps an imported record imported when it is edited later", () => {
    const first = buildRecord(result.draft, {
      now: "2026-01-01T00:00:00.000Z",
      origin: "imported",
    });
    const edited = buildRecord(result.draft, {
      now: "2026-01-02T00:00:00.000Z",
      existing: first,
    });

    expect(edited.origin).toBe("imported");
  });

  it("gives the record a student id that cannot collide with a curated one", () => {
    const record = buildRecord(result.draft, { now: "2026-01-01T00:00:00.000Z" });

    expect(record.id.startsWith("student:")).toBe(true);
    expect(record.id.startsWith("curated:")).toBe(false);
  });
});

describe("researchToResult — missing sections", () => {
  it("reports every section it could not fill", () => {
    const result = researchToResult({ title: "Something thin", sections: { overview: "Only this." } });

    expect(result.present).toEqual(["overview"]);
    expect(result.missing).toContain("theory");
    expect(result.missing).toContain("procedure");
    expect(result.missing.length).toBe(RESEARCH_SECTIONS.length - 1);
  });

  it("does not enable an optional section that came back empty", () => {
    const result = researchToResult({ title: "Thin", sections: { overview: "x", aim: "y" } });

    expect(result.draft.enabled.theory).toBe(false);
    expect(result.draft.enabled.viva).toBe(false);
    expect(result.draft.enabled.observations).toBe(false);
  });

  it("enables the sections that did come back", () => {
    const result = researchToResult(FULL);

    expect(result.draft.enabled.theory).toBe(true);
    expect(result.draft.enabled.viva).toBe(true);
    expect(result.draft.enabled.observations).toBe(true);
  });

  it("names the required sections that block saving", () => {
    const result = researchToResult({ title: "Thin", sections: { overview: "x" } });
    const gaps = blockingGaps(result);

    expect(gaps).toContain("aim");
    expect(gaps).toContain("objectives");
    expect(gaps).toContain("procedure");
    expect(gaps).not.toContain("overview");
  });

  it("has nothing blocking when every required section is present", () => {
    expect(blockingGaps(researchToResult(FULL))).toHaveLength(0);
  });

  it("leaves the draft invalid while a required section is empty, so it cannot be saved unnoticed", () => {
    const result = researchToResult({ title: "Thin", sections: { overview: "x" } });
    const issues = validateDraft(result.draft);

    expect(issues.length).toBeGreaterThan(0);
  });

  it("treats a completely empty result as a draft with everything missing", () => {
    const result = researchToResult({});

    expect(result.present).toHaveLength(0);
    expect(result.missing).toHaveLength(RESEARCH_SECTIONS.length);
    expect(result.sources).toHaveLength(0);
  });

  it("survives nonsense instead of throwing", () => {
    const result = researchToResult({
      title: 42,
      category: null,
      sections: "not an object",
      sources: "not an array",
      uncertain: { also: "not an array" },
    });

    expect(result.draft.title).toBe("");
    expect(result.draft.category).toBe("electronics");
    expect(result.sources).toHaveLength(0);
    expect(result.uncertain).toHaveLength(0);
  });
});

describe("researchToResult — sanitising", () => {
  it("removes the pipe delimiter from a part so the parse stays unambiguous", () => {
    const result = researchToResult({
      title: "T",
      sections: { viva: [{ question: "What is A | B?", answer: "A or B" }] },
    });

    const lines = result.draft.viva.split("\n");
    expect(lines).toHaveLength(1);
    expect(lines[0].split("|")).toHaveLength(2);
  });

  it("accepts a section given as a newline-delimited string", () => {
    const result = researchToResult({
      title: "T",
      sections: { objectives: "First objective\nSecond objective" },
    });

    expect(result.draft.objectives).toBe("First objective\nSecond objective");
  });

  it("strips list bullets from a plain-text section", () => {
    const result = researchToResult({
      title: "T",
      sections: { procedure: "- Step one\n2. Step two" },
    });

    expect(result.draft.procedure).toBe("Step one\nStep two");
  });

  it("prefers 'electrical' over 'electronics' when the text contains both", () => {
    const result = researchToResult({ title: "T", category: "electrical and electronics" });
    expect(result.draft.category).toBe("electrical");
  });

  it("maps an advanced level to Advanced", () => {
    expect(researchToResult({ title: "T", level: "advanced" }).draft.level).toBe("Advanced");
  });

  it("maps a beginner level down to Core, the catalogue's only other value", () => {
    expect(researchToResult({ title: "T", level: "beginner" }).draft.level).toBe("Core");
  });

  it("builds search keywords from the title and subject without inventing any", () => {
    const result = researchToResult(FULL);
    expect(result.draft.keywords).toContain("zener diode characteristics");
    expect(result.draft.keywords).toContain("analog electronics laboratory");
  });
});

describe("duplicate prevention", () => {
  it("normalises a title to a comparable key", () => {
    expect(duplicateKey("  Zener Diode  Characteristics! ")).toBe("zener diode characteristics");
  });

  it("finds an existing curated experiment by title", () => {
    const target = CURATED_RECORDS[0];
    const found = findDuplicate(target.title.toUpperCase(), allRecords());

    expect(found).toBeDefined();
    expect(found?.id).toBe(target.id);
  });

  it("finds nothing for a genuinely new title", () => {
    expect(findDuplicate("Quantum Tunnelling of Diode Noise", allRecords())).toBeUndefined();
  });

  it("finds nothing for an empty title rather than matching the first record", () => {
    expect(findDuplicate("   ", allRecords())).toBeUndefined();
  });

  it("sees a saved student record as a duplicate too", () => {
    const draft = emptyDraft();
    draft.title = "Zener Diode Characteristics";
    draft.summary = "x";
    draft.aim = "y";
    draft.objectives = "z";
    draft.procedure = "one";
    const saved = buildRecord(draft, { now: "2026-01-01T00:00:00.000Z" });

    const found = findDuplicate("zener diode characteristics", allRecords([saved]));
    expect(found?.id).toBe(saved.id);
  });
});

describe("the required-section list", () => {
  /**
   * Research names a section `overview`; the form calls the same thing `summary`.
   * The two vocabularies have to be bridged explicitly, or a research result that
   * left the overview empty would look saveable.
   */
  const FORM_FIELD: Record<string, string> = { overview: "summary" };

  it("matches what the form refuses to save without", () => {
    const issueFields = validateDraft(emptyDraft()).map((issue) => issue.field);

    for (const section of RESEARCH_REQUIRED) {
      expect(issueFields).toContain(FORM_FIELD[section] ?? section);
    }
  });

  it("does not name a section the form does not check", () => {
    const issueFields = validateDraft(emptyDraft()).map((issue) => issue.field);

    for (const section of RESEARCH_REQUIRED) {
      expect(issueFields).toContain(FORM_FIELD[section] ?? section);
    }

    expect(RESEARCH_REQUIRED).not.toContain("theory");
    expect(RESEARCH_REQUIRED).not.toContain("viva");
  });
});
