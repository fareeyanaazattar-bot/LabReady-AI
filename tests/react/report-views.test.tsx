import { renderToStaticMarkup } from "react-dom/server";

import { CalculationEditor } from "@/components/report/calculation-editor";
import { ExperimentPicker } from "@/components/report/experiment-picker";
import { ObservationBuilder } from "@/components/report/observation-builder";
import { ReportPreview } from "@/components/report/report-preview";
import { ReportWorkspace } from "@/components/report/report-workspace";
import { SectionEditor } from "@/components/report/section-editor";
import { StudentDetailsForm } from "@/components/report/student-details-form";
import { EXPERIMENTS, EXPERIMENT_SUMMARIES, getExperiment } from "@/lib/experiments";
import {
  addCalculationLine,
  appendEngineLines,
  createBlankDraft,
  createDraftFromExperiment,
  setCell,
  setSectionBody,
  setStudentDetail,
  setTitle,
  toggleSection,
  validateDraft,
} from "@/lib/report/draft";

import { describe, expect, it } from "../support/harness";

/**
 * React-layer tests for the Lab Report Generator.
 *
 * These render the real components with `react-dom/server` and assert on the
 * markup, so the prop → JSX mapping is covered. What they do NOT cover is
 * interaction: typing into a cell, adding a row, pressing print and reopening a
 * saved draft all need a DOM, and no DOM implementation is installed in this
 * project. Those paths are covered by the pure suites in `tests/report`, which
 * are the functions the components call.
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

function filledDraft() {
  const experiment = getExperiment("zener-diode");
  if (!experiment) throw new Error("missing experiment: zener-diode");

  let draft = createDraftFromExperiment(experiment, { id: "draft-ui", now: 1_700_000_000_000 });
  draft = setTitle(draft, "Zener diode as a voltage regulator");
  draft = setStudentDetail(draft, "studentName", "A. Student");
  draft = setStudentDetail(draft, "semester", "4");
  draft = setStudentDetail(draft, "experimentDate", "2026-12-12");
  draft = setSectionBody(draft, "conclusion", "The zener holds the load voltage.");
  draft = setCell(
    draft,
    draft.observation.rows[0].id,
    draft.observation.columns[1].id,
    "6.14",
  );
  draft = appendEngineLines(draft, "Ohm's Law & Power", [
    {
      label: "Current",
      formula: "I = V / R",
      substitution: "I = 12 V / 4700 Ω",
      result: "I = 2.553 mA",
    },
  ]);

  return draft;
}

describe("report preview", () => {
  const draft = filledDraft();
  const html = render(<ReportPreview draft={draft} />);

  it("shows the title and the student details that were filled in", () => {
    expect(html).toContain("Zener diode as a voltage regulator");
    expect(html).toContain("A. Student");
    expect(html).toContain("2026-12-12");
    expect(html).toContain("Semester");
  });

  it("omits details the student left blank", () => {
    expect(html).not.toContain("Registration");
    expect(html).not.toContain("Branch");
  });

  it("prints every section that has text", () => {
    expect(html).toContain("Aim");
    expect(html).toContain("Required apparatus");
    expect(html).toContain("Procedure");
    expect(html).toContain("The zener holds the load voltage.");
  });

  it("says where reference text came from", () => {
    expect(html).toContain("from the experiment guide");
  });

  it("renders the observation table with the typed reading", () => {
    expect(html).toContain(draft.observation.caption);
    expect(html).toContain("6.14");
    expect(html).toContain("1 cell filled from your own measurements");
  });

  it("prints an unmeasured cell as a dash", () => {
    expect(html).toContain("—");
  });

  it("marks engine calculations as computed", () => {
    expect(html).toContain("Ohm's Law & Power · computed");
    expect(html).toContain("I = 12 V / 4700 Ω");
    expect(html).toContain("worked examples, not measurements");
  });

  it("carries the print hook so the stylesheet prints this and not the editor", () => {
    expect(html).toContain('data-print="report-sheet"');
  });

  it("shows an empty state instead of a blank sheet", () => {
    const empty = render(<ReportPreview draft={createBlankDraft({ id: "x", now: 1 })} />);

    expect(empty).toContain("Nothing to preview yet");
    expect(empty).not.toContain("report-sheet");
  });

  it("drops a section the student removed", () => {
    const withoutTheory = render(
      <ReportPreview draft={toggleSection(filledDraft(), "theory")} />,
    );

    expect(withoutTheory).not.toContain(">Theory<");
    expect(withoutTheory).toContain("Required apparatus");
  });
});

describe("section editor", () => {
  const draft = filledDraft();
  const theory = draft.sections.find((section) => section.id === "theory");
  if (!theory) throw new Error("missing theory section");

  const html = render(
    <SectionEditor section={theory} onBody={() => {}} onToggle={() => {}} />,
  );

  it("labels the section and shows its reference origin", () => {
    expect(html).toContain("Theory");
    expect(html).toContain("from the guide");
    expect(html).toContain("<textarea");
  });

  it("offers to remove an optional section", () => {
    expect(html).toContain("Remove from report");
  });

  it("does not offer to remove a required section", () => {
    const aim = draft.sections.find((section) => section.id === "aim");
    if (!aim) throw new Error("missing aim section");

    const aimHtml = render(
      <SectionEditor section={aim} onBody={() => {}} onToggle={() => {}} />,
    );

    expect(aimHtml).not.toContain("Remove from report");
  });

  it("says a removed section is hidden but kept", () => {
    const hidden = render(
      <SectionEditor
        section={{ ...theory, enabled: false }}
        onBody={() => {}}
        onToggle={() => {}}
      />,
    );

    expect(hidden).toContain("Hidden from the report");
    expect(hidden).toContain("Add back to report");
    expect(hidden).not.toContain("<textarea");
  });
});

describe("student details form", () => {
  const details = filledDraft().student;
  const issues = validateDraft({ ...filledDraft(), student: { ...details, semester: "four" } })
    .filter((issue) => issue.field.startsWith("student."));

  const html = render(
    <StudentDetailsForm details={details} issues={[]} onChange={() => {}} />,
  );

  it("offers every field the report can print", () => {
    for (const label of [
      "Student name",
      "USN / registration number",
      "Branch or department",
      "Semester",
      "Subject or laboratory",
      "Date of experiment",
      "Experiment number",
    ]) {
      expect(html).toContain(label);
    }
  });

  it("marks every field optional and uses a real date input", () => {
    expect(count(html, "optional")).toBe(7);
    expect(html).toContain('type="date"');
  });

  it("shows a validation message next to the field it concerns", () => {
    const invalid = render(
      <StudentDetailsForm
        details={{ ...details, semester: "four" }}
        issues={issues}
        onChange={() => {}}
      />,
    );

    expect(invalid).toContain("Semester is a number");
    expect(invalid).toContain('aria-invalid="true"');
  });
});

describe("observation builder", () => {
  const draft = filledDraft();
  const html = render(
    <ObservationBuilder draft={draft} issues={[]} onDraft={() => {}} />,
  );

  it("renders a labelled cell for every row and column", () => {
    expect(count(html, "<input")).toBeGreaterThan(
      draft.observation.rows.length * draft.observation.columns.length,
    );
    const column = draft.observation.columns[1];
    const unit = column.unit ? ` in ${column.unit}` : "";
    expect(html).toContain(`aria-label="Row 1, ${column.label}${unit}"`);
  });

  it("offers row and column controls", () => {
    expect(html).toContain(">Row<");
    expect(html).toContain(">Column<");
    expect(html).toContain("Table caption");
  });

  it("starts from the experiment's own columns", () => {
    for (const column of draft.observation.columns) {
      expect(html).toContain(column.label);
    }
  });

  it("states that only the student's readings are printed", () => {
    expect(html).toContain("Only your readings are printed");
  });

  it("shows a numeric warning without blocking the value", () => {
    const invalid = render(
      <ObservationBuilder
        draft={draft}
        issues={[
          {
            field: `cell.${draft.observation.rows[0].id}.${draft.observation.columns[1].id}`,
            message: "Row 1, Forward voltage: “about twelve” is not a number.",
          },
        ]}
        onDraft={() => {}}
      />,
    );

    expect(invalid).toContain("is not a number");
    expect(invalid).toContain('aria-invalid="true"');
  });
});

describe("calculation editor", () => {
  const draft = filledDraft();
  const experiment = getExperiment("zener-diode");
  const html = render(
    <CalculationEditor
      draft={draft}
      onDraft={() => {}}
      formulas={experiment?.formulas ?? []}
    />,
  );

  it("offers every calculator in the report picker", () => {
    for (const name of [
      "Ohm's Law & Power",
      "Resistor Networks",
      "Voltage Divider",
      "RC Time Constant",
      "Capacitive Reactance",
      "Inductive Reactance",
    ]) {
      expect(html).toContain(name);
    }
  });

  it("has a run control and says what it adds", () => {
    expect(html).toContain("Run and add");
    expect(html).toContain("computed");
    expect(html).toContain("not measurements");
  });

  it("shows the experiment's reference formulas without claiming they were used", () => {
    expect(html).toContain("Reference formulas from the experiment guide");
    expect(html).toContain("Reference only");
  });

  it("renders the student's own lines with labelled fields", () => {
    const own = createBlankDraft({ id: "x", now: 1 });
    const withLine = addCalculationLine(own, {
      expression: "τ = R × C",
      substitution: "= 1 kΩ × 100 µF",
      result: "= 0.1 s",
    });

    const lineHtml = render(<CalculationEditor draft={withLine} onDraft={() => {}} />);

    expect(lineHtml).toContain("τ = R × C");
    expect(lineHtml).toContain('aria-label="Formula"');
    expect(lineHtml).toContain('aria-label="Substitution"');
    expect(lineHtml).toContain('aria-label="Result"');
  });
});

describe("experiment picker", () => {
  const html = render(
    <ExperimentPicker
      experiments={EXPERIMENT_SUMMARIES}
      selectedSlug={null}
      onSelect={() => {}}
    />,
  );

  it("lists every experiment in the guide", () => {
    for (const experiment of EXPERIMENTS) {
      expect(html).toContain(experiment.title);
    }
  });

  it("offers a blank report and starts with it selected", () => {
    expect(html).toContain("Blank custom report");
    expect(count(html, 'aria-pressed="true"')).toBe(2);
  });

  it("offers search and the guide's own categories", () => {
    expect(html).toContain("Search experiments");
    expect(html).toContain("Electronics");
    expect(html).toContain("Electrical engineering");
  });
});

describe("report workspace", () => {
  const html = render(<ReportWorkspace />);

  it("offers the three exports that actually exist", () => {
    expect(html).toContain("Save draft");
    expect(html).toContain("Print / Save as PDF");
    expect(html).toContain("Copy text");
  });

  it("does not offer a download it cannot produce", () => {
    expect(html).not.toContain(".docx");
    expect(html).not.toContain("Download DOCX");
  });

  it("states the storage limit in the interface", () => {
    expect(html).toContain("stored in this browser on this device only");
    expect(html).toContain("not synchronised");
  });

  it("asks for a title and shows the live section counts", () => {
    expect(html).toContain("Report title");
    expect(html).toContain("0 sections · 0 readings · 0 calculations");
  });

  it("starts on a blank report and says so", () => {
    expect(html).toContain("Blank report");
    expect(html).toContain("Nothing to preview yet");
  });

  it("hides the editor from the printout but not the sheet", () => {
    expect(html).toContain('data-print="hide"');
    expect(html).not.toContain('data-print="report-sheet"');
  });

  it("asks for confirmation before clearing the report", () => {
    expect(html).toContain(">Reset<");
    expect(html).not.toContain("Clear this report");
  });
});
