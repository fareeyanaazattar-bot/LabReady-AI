import { getCalculator } from "@/lib/calc/registry";
import { getExperiment, EXPERIMENTS } from "@/lib/experiments";
import { runCalculator } from "@/lib/report/calc-bridge";
import {
  PRINT_ORDER,
  SECTION_META,
  addCalculationLine,
  addColumn,
  addRow,
  appendEngineLines,
  clearObservations,
  countFilledCells,
  createBlankDraft,
  createDraftFromExperiment,
  draftIsEmpty,
  filledSections,
  parseDrafts,
  removeColumn,
  removeRow,
  reportToText,
  serialiseDrafts,
  setCell,
  setSectionBody,
  setStudentDetail,
  setTitle,
  summariseDraft,
  toggleSection,
  updateCalculationLine,
  updateColumn,
  validateDraft,
  validateObservation,
  validateStudentDetails,
} from "@/lib/report/draft";
import type { ReportDraft } from "@/lib/report/types";

import { describe, expect, it } from "../support/harness";

/**
 * The report model.
 *
 * Everything the editor does is one of these pure functions, so this suite
 * covers the whole editing surface without a DOM: choosing an experiment, adding
 * and removing rows and columns, validating a reading, saving and reopening a
 * draft, and producing the text that gets printed.
 *
 * The two rules that matter most are asserted directly: the app never fills in a
 * reading, and a printed report never contains a section the student removed.
 */

function draftWithExperiment(): ReportDraft {
  const experiment = getExperiment("pn-junction-diode");
  if (!experiment) throw new Error("missing experiment: pn-junction-diode");
  return createDraftFromExperiment(experiment, { id: "draft-test", now: 1_700_000_000_000 });
}

describe("creating a report", () => {
  it("starts blank with no experiment and no text", () => {
    const draft = createBlankDraft({ id: "blank", now: 1 });

    expect(draft.experimentSlug).toBeNull();
    expect(draft.title).toBe("");
    expect(draft.calculations).toHaveLength(0);
    expect(filledSections(draft)).toHaveLength(0);
    expect(countFilledCells(draft)).toBe(0);
    expect(draftIsEmpty(draft)).toBe(true);
  });

  it("gives a blank report every section, in print order", () => {
    const draft = createBlankDraft({ id: "blank", now: 1 });

    expect(draft.sections.map((section) => section.id)).toEqual(
      SECTION_META.map((meta) => meta.id),
    );
  });

  it("gives a blank report a usable table rather than an empty one", () => {
    const draft = createBlankDraft({ id: "blank", now: 1 });

    expect(draft.observation.columns).toHaveLength(3);
    expect(draft.observation.rows).toHaveLength(3);
    expect(draft.observation.rows[0].cells[draft.observation.columns[1].id]).toBe("");
  });

  it("fills the reference sections from the experiment guide", () => {
    const draft = draftWithExperiment();
    const experiment = getExperiment("pn-junction-diode");
    if (!experiment) throw new Error("missing experiment");

    expect(draft.experimentSlug).toBe("pn-junction-diode");
    expect(draft.title).toBe(experiment.title);

    const aim = draft.sections.find((section) => section.id === "aim");
    expect(aim?.source).toBe("reference");
    expect(aim?.body).toContain(experiment.objectives[0]);

    const procedure = draft.sections.find((section) => section.id === "procedure");
    expect(procedure?.body).toContain("1. ");
    expect(procedure?.body).toContain(experiment.procedure[0]);
  });

  it("leaves the conclusion to the student even when an experiment was chosen", () => {
    const draft = draftWithExperiment();
    const conclusion = draft.sections.find((section) => section.id === "conclusion");

    expect(conclusion?.source).toBe("student");
    expect(conclusion?.body).toBe("");
  });

  it("takes its observation columns from the experiment's own table", () => {
    const experiment = getExperiment("pn-junction-diode");
    if (!experiment) throw new Error("missing experiment");

    const draft = draftWithExperiment();
    const source = experiment.observations[0];

    expect(draft.observation.columns.map((column) => column.label)).toEqual(
      source.columns.map((column) => column.label),
    );
    expect(draft.observation.columns.map((column) => column.unit)).toEqual(
      source.columns.map((column) => column.unit ?? ""),
    );
    expect(draft.observation.rows).toHaveLength(source.rows);
    expect(draft.observation.caption).toBe(source.caption);
  });

  it("starts every cell empty: no reading is ever pre-filled", () => {
    for (const experiment of EXPERIMENTS) {
      const draft = createDraftFromExperiment(experiment, { id: "x", now: 1 });

      expect(countFilledCells(draft)).toBe(0);
      for (const row of draft.observation.rows) {
        for (const column of draft.observation.columns) {
          expect((row.cells[column.id] ?? "").trim()).toBe("");
        }
      }
    }
  });

  it("works for every experiment in the catalogue", () => {
    for (const experiment of EXPERIMENTS) {
      const draft = createDraftFromExperiment(experiment, { id: "x", now: 1 });
      const aim = draft.sections.find((section) => section.id === "aim");

      expect(aim?.body.length).toBeGreaterThan(0);
      expect(draft.observation.columns.length).toBeGreaterThan(0);
      expect(draft.observation.rows.length).toBeGreaterThan(0);
    }
  });
});

describe("editing sections", () => {
  it("marks a reference section as edited once its text changes", () => {
    const draft = draftWithExperiment();
    const next = setSectionBody(draft, "aim", "Measure the diode characteristic.");

    const aim = next.sections.find((section) => section.id === "aim");
    expect(aim?.body).toBe("Measure the diode characteristic.");
    expect(aim?.edited).toBe(true);
    expect(aim?.source).toBe("reference");
  });

  it("removes an optional section from the report without losing its text", () => {
    const draft = draftWithExperiment();
    const before = draft.sections.find((section) => section.id === "theory")?.body ?? "";

    const next = toggleSection(draft, "theory");
    const theory = next.sections.find((section) => section.id === "theory");

    expect(theory?.enabled).toBe(false);
    expect(theory?.body).toBe(before);
    expect(filledSections(next).some((section) => section.id === "theory")).toBe(false);
  });

  it("refuses to remove a required section", () => {
    const draft = draftWithExperiment();
    const next = toggleSection(draft, "aim");

    expect(next.sections.find((section) => section.id === "aim")?.enabled).toBe(true);
  });

  it("stamps every edit so the saved draft sorts correctly", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const next = setTitle(draft, "Zener regulation");

    expect(next.updatedAt).toBeGreaterThan(1);
    expect(next.title).toBe("Zener regulation");
  });
});

describe("student details", () => {
  it("accepts an empty form: nothing is required to export", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    expect(validateStudentDetails(draft.student)).toHaveLength(0);
  });

  it("accepts a complete, well-formed form", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    draft = setStudentDetail(draft, "studentName", "A. Student");
    draft = setStudentDetail(draft, "registrationNumber", "1AB21EC000");
    draft = setStudentDetail(draft, "branch", "Electronics and Communication");
    draft = setStudentDetail(draft, "semester", "4");
    draft = setStudentDetail(draft, "subject", "Analog Electronics Lab");
    draft = setStudentDetail(draft, "experimentDate", "2026-12-12");
    draft = setStudentDetail(draft, "experimentNumber", "3");

    expect(validateStudentDetails(draft.student)).toHaveLength(0);
  });

  it("rejects a date that does not exist", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const next = setStudentDetail(draft, "experimentDate", "2026-02-31");

    const issues = validateStudentDetails(next.student);
    expect(issues).toHaveLength(1);
    expect(issues[0].field).toBe("student.experimentDate");
  });

  it("rejects a semester that is not a number", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const next = setStudentDetail(draft, "semester", "four");

    const issues = validateStudentDetails(next.student);
    expect(issues).toHaveLength(1);
    expect(issues[0].field).toBe("student.semester");
  });

  it("rejects a value that would overflow the printed line", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const next = setStudentDetail(draft, "studentName", "x".repeat(200));

    const issues = validateStudentDetails(next.student);
    expect(issues).toHaveLength(1);
    expect(issues[0].field).toBe("student.studentName");
  });
});

describe("observation table", () => {
  it("adds and removes rows", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const added = addRow(draft);
    expect(added.observation.rows).toHaveLength(4);

    const removed = removeRow(added, added.observation.rows[3].id);
    expect(removed.observation.rows).toHaveLength(3);
  });

  it("keeps at least one row so the table always has somewhere to write", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    while (draft.observation.rows.length > 1) {
      draft = removeRow(draft, draft.observation.rows[0].id);
    }

    const attempted = removeRow(draft, draft.observation.rows[0].id);
    expect(attempted.observation.rows).toHaveLength(1);
  });

  it("adds a column to every row, empty", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const next = addColumn(draft, "Power", "mW");

    expect(next.observation.columns).toHaveLength(4);
    for (const row of next.observation.rows) {
      expect(row.cells[next.observation.columns[3].id]).toBe("");
    }
  });

  it("renames a column and keeps its cells", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const column = draft.observation.columns[1];
    draft = setCell(draft, draft.observation.rows[0].id, column.id, "12.4");
    draft = updateColumn(draft, column.id, { label: "Forward voltage", unit: "V" });

    expect(draft.observation.columns[1].label).toBe("Forward voltage");
    expect(draft.observation.rows[0].cells[column.id]).toBe("12.4");
  });

  it("removes a column and its cells together", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const column = draft.observation.columns[2];
    const next = removeColumn(draft, column.id);

    expect(next.observation.columns).toHaveLength(2);
    expect(next.observation.rows[0].cells[column.id]).toBeUndefined();
  });

  it("keeps at least one column", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    while (draft.observation.columns.length > 1) {
      draft = removeColumn(draft, draft.observation.columns[0].id);
    }

    expect(removeColumn(draft, draft.observation.columns[0].id).observation.columns).toHaveLength(
      1,
    );
  });

  it("preserves typed readings while rows and columns change", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const rowId = draft.observation.rows[0].id;
    const column = draft.observation.columns[1];

    draft = setCell(draft, rowId, column.id, "0.62");
    draft = addRow(draft);
    draft = addColumn(draft, "Current", "mA");
    draft = updateColumn(draft, column.id, { label: "Voltage" });

    expect(draft.observation.rows[0].cells[column.id]).toBe("0.62");
  });

  it("clears readings without destroying the table's shape", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const column = draft.observation.columns[1];
    for (const row of draft.observation.rows) {
      draft = setCell(draft, row.id, column.id, "1.5");
    }

    const cleared = clearObservations(draft);
    expect(countFilledCells(cleared)).toBe(0);
    expect(cleared.observation.rows).toHaveLength(3);
    expect(cleared.observation.columns).toHaveLength(3);
  });

  it("counts only the cells that were actually filled", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const [first, second] = draft.observation.columns;
    draft = setCell(draft, draft.observation.rows[0].id, first.id, "1");
    draft = setCell(draft, draft.observation.rows[1].id, second.id, "2");

    expect(countFilledCells(draft)).toBe(2);
  });
});

describe("numeric validation", () => {
  it("flags a value that is not a number in a numeric column", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const column = draft.observation.columns[1];
    draft = setCell(draft, draft.observation.rows[0].id, column.id, "about twelve");

    const issues = validateObservation(draft);
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toContain("Row 1");
    expect(issues[0].message).toContain("about twelve");
  });

  it("stays silent about empty cells: not measuring is not an error", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    expect(validateObservation(draft)).toHaveLength(0);
  });

  it("accepts decimals, negatives and scientific notation", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const column = draft.observation.columns[1];
    const row = draft.observation.rows[0];

    for (const value of ["0.62", "-4.5", "1e-3", " 12 "]) {
      draft = setCell(draft, row.id, column.id, value);
      expect(validateObservation(draft)).toHaveLength(0);
    }
  });

  it("never flags a text column", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const textColumn = draft.observation.columns[0];
    draft = setCell(draft, draft.observation.rows[0].id, textColumn.id, "knee voltage");

    expect(validateObservation(draft)).toHaveLength(0);
  });

  it("reports every bad cell, not just the first", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const column = draft.observation.columns[1];
    draft = setCell(draft, draft.observation.rows[0].id, column.id, "n/a");
    draft = setCell(draft, draft.observation.rows[2].id, column.id, "—");

    expect(validateObservation(draft)).toHaveLength(2);
  });

  it("combines student and observation checks in validateDraft", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    draft = setStudentDetail(draft, "semester", "four");
    draft = setCell(
      draft,
      draft.observation.rows[0].id,
      draft.observation.columns[1].id,
      "bad",
    );

    expect(validateDraft(draft)).toHaveLength(2);
  });
});

describe("calculations", () => {
  it("adds an empty student line", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const next = addCalculationLine(draft);

    expect(next.calculations).toHaveLength(1);
    expect(next.calculations[0].source).toBe("student");
  });

  it("edits a line without disturbing the others", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    draft = addCalculationLine(draft, { expression: "I = V / R" });
    draft = addCalculationLine(draft, { expression: "P = V I" });

    draft = updateCalculationLine(draft, draft.calculations[0].id, {
      substitution: "= 12 / 4700",
      result: "= 2.553 mA",
    });

    expect(draft.calculations[0].substitution).toBe("= 12 / 4700");
    expect(draft.calculations[1].expression).toBe("P = V I");
    expect(draft.calculations[1].substitution).toBe("");
  });

  it("marks engine lines as computed and names the calculator", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const next = appendEngineLines(draft, "Ohm's Law & Power", [
      {
        label: "Current",
        formula: "I = V / R",
        substitution: "I = 12 V / 4700 Ω",
        result: "I = 2.553 mA",
      },
    ]);

    expect(next.calculations[0].source).toBe("engine");
    expect(next.calculations[0].origin).toBe("Ohm's Law & Power");
    expect(next.calculations[0].label).toBe("Current");
  });
});

describe("the calculator engine behind a report calculation", () => {
  it("computes a real answer through the same engine the calculator page uses", () => {
    const run = runCalculator("ohms-law", { voltage: "12", resistance: "4700" }, {}, "");

    expect(run.ok).toBe(true);
    if (!run.ok) return;

    expect(run.summary).toBe("I = 2.553 mA");
    expect(run.steps.length).toBeGreaterThan(0);
  });

  it("scales units to SI, so kΩ and Ω agree", () => {
    const ohms = runCalculator("ohms-law", { voltage: "12", resistance: "4700" }, {}, "");
    const kiloOhms = runCalculator("ohms-law", { voltage: "12", resistance: "4.7" }, { resistance: 1 }, "");

    expect(ohms.ok && kiloOhms.ok).toBe(true);
    if (!ohms.ok || !kiloOhms.ok) return;

    expect(kiloOhms.summary).toBe(ohms.summary);
  });

  it("is not hardcoded: different inputs give different answers", () => {
    const first = runCalculator("ohms-law", { voltage: "12", resistance: "4700" }, {}, "");
    const second = runCalculator("ohms-law", { voltage: "5", resistance: "100" }, {}, "");

    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;

    expect(second.summary).not.toBe(first.summary);
    expect(second.summary).toBe("I = 50 mA");
  });

  it("refuses unusable input with an explanation", () => {
    const run = runCalculator("ohms-law", { voltage: "twelve" }, {}, "");

    expect(run.ok).toBe(false);
    if (run.ok) return;

    expect(run.errors[0]).toContain("must be a number");
  });

  it("refuses a calculation with too few values", () => {
    const run = runCalculator("ohms-law", { voltage: "12" }, {}, "");

    expect(run.ok).toBe(false);
  });

  it("runs every calculator in the report picker", () => {
    const inputs: Record<string, Record<string, string>> = {
      "ohms-law": { voltage: "12", resistance: "4700" },
      "resistor-network": { r1: "100", r2: "220" },
      "voltage-divider": { supplyVoltage: "9", r1: "2200", r2: "3300" },
      "rc-timing": { resistance: "1000", capacitance: "1e-6" },
      "capacitive-reactance": { frequency: "1000", capacitance: "1e-6" },
      "inductive-reactance": { frequency: "1000", inductance: "0.01" },
    };

    for (const [id, raw] of Object.entries(inputs)) {
      const run = runCalculator(id, raw, {}, "");
      expect(run.ok).toBe(true);
      if (run.ok) expect(run.steps.length).toBeGreaterThan(0);
    }
  });

  it("agrees with a direct engine call", () => {
    const spec = getCalculator("rc-timing");
    const direct = spec.solve({ resistance: 1000, capacitance: 1e-6 }, {});
    const run = runCalculator("rc-timing", { resistance: "1000", capacitance: "1e-6" }, {}, "");

    expect(direct.ok && run.ok).toBe(true);
    if (!direct.ok || !run.ok) return;

    // τ = 1000 Ω × 1 µF = 1 ms. The headline is the primary quantity, which for
    // RC timing is τ — not the last step in the working (the 99 % charge time).
    expect(run.summary).toBe("τ = 1 ms");
    expect(run.steps).toHaveLength(direct.steps.length);
  });
});

describe("saving and reopening a draft", () => {
  it("round-trips a full draft without losing anything", () => {
    let draft = draftWithExperiment();
    draft = setTitle(draft, "PN junction — forward and reverse");
    draft = setStudentDetail(draft, "studentName", "A. Student");
    draft = setSectionBody(draft, "conclusion", "The diode conducts above the knee.");
    draft = setCell(
      draft,
      draft.observation.rows[0].id,
      draft.observation.columns[1].id,
      "0.62",
    );
    draft = appendEngineLines(draft, "Ohm's Law & Power", [
      { label: "Current", formula: "I = V / R", substitution: "I = 12 / 4700", result: "2.553 mA" },
    ]);

    const restored = parseDrafts(serialiseDrafts([draft]));

    expect(restored).toHaveLength(1);
    expect(restored[0].id).toBe(draft.id);
    expect(restored[0].title).toBe("PN junction — forward and reverse");
    expect(restored[0].student.studentName).toBe("A. Student");
    expect(restored[0].experimentSlug).toBe("pn-junction-diode");
    expect(restored[0].calculations[0].source).toBe("engine");
    expect(countFilledCells(restored[0])).toBe(1);
    expect(
      restored[0].sections.find((section) => section.id === "conclusion")?.body,
    ).toBe("The diode conducts above the knee.");
  });

  it("preserves units, symbols and formulas exactly", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const column = draft.observation.columns[1];
    draft = updateColumn(draft, column.id, { label: "Voltage", unit: "µV" });
    draft = setCell(draft, draft.observation.rows[0].id, column.id, "1.2×10⁻³");
    draft = addCalculationLine(draft, {
      expression: "τ = R × C = 1 kΩ × 100 µF",
      result: "τ = 0.1 s",
    });

    const restored = parseDrafts(serialiseDrafts([draft]))[0];

    expect(restored.observation.columns[1].unit).toBe("µV");
    expect(restored.observation.rows[0].cells[column.id]).toBe("1.2×10⁻³");
    expect(restored.calculations[0].expression).toBe("τ = R × C = 1 kΩ × 100 µF");
  });

  it("keeps a long table intact", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const column = draft.observation.columns[1];

    for (let index = 0; index < 120; index += 1) {
      draft = addRow(draft);
      const row = draft.observation.rows[index];
      draft = setCell(draft, row.id, column.id, String(index / 10));
    }

    const restored = parseDrafts(serialiseDrafts([draft]))[0];
    expect(restored.observation.rows).toHaveLength(123);
    expect(countFilledCells(restored)).toBe(120);
  });

  it("sorts saved drafts newest first", () => {
    const older = createBlankDraft({ id: "older", now: 1_000 });
    const newer = createBlankDraft({ id: "newer", now: 2_000 });

    const restored = parseDrafts(serialiseDrafts([older, newer]));
    expect(restored.map((draft) => draft.id)).toEqual(["newer", "older"]);
  });

  it("survives unreadable storage instead of crashing", () => {
    expect(parseDrafts(null)).toHaveLength(0);
    expect(parseDrafts("")).toHaveLength(0);
    expect(parseDrafts("{not json")).toHaveLength(0);
    expect(parseDrafts('{"version":1}')).toHaveLength(0);
    expect(parseDrafts('[1,2,3]')).toHaveLength(0);
    expect(parseDrafts('{"drafts":[{"title":"no id"}]}')).toHaveLength(0);
  });

  it("repairs a draft saved before a section existed", () => {
    const draft = createBlankDraft({ id: "x", now: 1 });
    const stored = JSON.parse(serialiseDrafts([draft])) as {
      drafts: { sections: unknown[] }[];
    };
    stored.drafts[0].sections = stored.drafts[0].sections.slice(0, 2);

    const restored = parseDrafts(JSON.stringify(stored))[0];
    expect(restored.sections.map((section) => section.id)).toEqual(
      SECTION_META.map((meta) => meta.id),
    );
  });

  it("summarises a draft for the saved list", () => {
    let draft = draftWithExperiment();
    draft = setCell(
      draft,
      draft.observation.rows[0].id,
      draft.observation.columns[1].id,
      "0.62",
    );

    const summary = summariseDraft(draft);
    expect(summary.title).toBe("PN Junction Diode Characteristics");
    expect(summary.filledCells).toBe(1);
    expect(summary.filledSections).toBeGreaterThan(0);
  });

  it("falls back to a placeholder title rather than an empty row", () => {
    expect(summariseDraft(createBlankDraft({ id: "x", now: 1 })).title).toBe(
      "Untitled report",
    );
  });
});

describe("the printed report", () => {
  it("prints sections in the documented order", () => {
    let draft = draftWithExperiment();
    draft = setSectionBody(draft, "conclusion", "Conclusion text.");
    draft = setCell(
      draft,
      draft.observation.rows[0].id,
      draft.observation.columns[1].id,
      "0.62",
    );

    const text = reportToText(draft);
    const order = [
      "AIM",
      "REQUIRED APPARATUS",
      "THEORY",
      "PROCEDURE",
      draft.observation.caption.toUpperCase(),
      "RESULT",
      "PRECAUTIONS",
      "CONCLUSION",
    ];

    let cursor = -1;
    for (const heading of order) {
      const at = text.indexOf(heading);
      expect(at).toBeGreaterThan(cursor);
      cursor = at;
    }
  });

  it("matches the preview's block list exactly", () => {
    expect(PRINT_ORDER.map((block) => (block.kind === "section" ? block.id : block.kind))).toEqual(
      [
        "aim",
        "apparatus",
        "theory",
        "setup",
        "procedure",
        "observations",
        "calculations",
        "result",
        "precautions",
        "conclusion",
      ],
    );
  });

  it("leaves a removed section out of the printout", () => {
    const draft = toggleSection(draftWithExperiment(), "theory");
    const text = reportToText(draft);

    expect(text).not.toContain("THEORY");
  });

  it("prints an empty reading as a dash, never as a zero", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    const column = draft.observation.columns[1];
    draft = setCell(draft, draft.observation.rows[0].id, column.id, "0.62");

    const text = reportToText(draft);
    expect(text).toContain("0.62");
    expect(text).toContain("—");
    expect(text).not.toContain(" | 0 |");
  });

  it("marks engine calculations as computed", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    draft = appendEngineLines(draft, "Ohm's Law & Power", [
      { label: "Current", formula: "I = V / R", substitution: "I = 12 / 4700", result: "2.553 mA" },
    ]);

    const text = reportToText(draft);
    expect(text).toContain("CALCULATIONS");
    expect(text).toContain("computed");
    expect(text).toContain("I = 12 / 4700");
  });

  it("includes the student details that were filled in and omits the rest", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    draft = setStudentDetail(draft, "studentName", "A. Student");
    draft = setStudentDetail(draft, "semester", "4");

    const text = reportToText(draft);
    expect(text).toContain("Student: A. Student");
    expect(text).toContain("Semester: 4");
    expect(text).not.toContain("Registration:");
  });

  it("prints the experiment's title when the student has not renamed it", () => {
    const text = reportToText(draftWithExperiment());
    expect(text).toContain("PN Junction Diode Characteristics");
  });

  it("never prints an empty calculation line", () => {
    let draft = createBlankDraft({ id: "x", now: 1 });
    draft = addCalculationLine(draft);

    expect(reportToText(draft)).not.toContain("CALCULATIONS");
  });
});
