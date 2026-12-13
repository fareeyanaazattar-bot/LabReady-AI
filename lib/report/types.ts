/**
 * Lab report model.
 *
 * A report is plain data, exactly like the experiment catalogue: the editor
 * mutates a `ReportDraft` through the pure functions in `./draft`, the preview
 * renders that same object, and the print stylesheet prints that same object.
 * There is no second copy of the content anywhere, so what the student sees is
 * what comes out of the printer.
 *
 * Three rules hold everywhere in this model:
 *
 * 1. Nothing is a measurement. Observation cells start empty and stay empty
 *    until the student types into them; the app never fills one in.
 * 2. Reference text is marked as reference. A section carries `source` so the
 *    report can say "from the Experiment Guide" instead of passing catalogue
 *    prose off as the student's own writing.
 * 3. Every field is optional. Nothing here blocks an export, because a report
 *    is still a report without a registration number.
 */

/** The prose sections, in the order a report presents them. */
export type TextSectionId =
  | "aim"
  | "apparatus"
  | "theory"
  | "setup"
  | "procedure"
  | "result"
  | "precautions"
  | "conclusion";

/** Where a section's current text came from. */
export type SectionSource = "reference" | "student";

export type ReportSection = {
  id: TextSectionId;
  title: string;
  /** Plain text, one paragraph or list item per line. */
  body: string;
  enabled: boolean;
  /** Optional sections can be removed from the report entirely. */
  optional: boolean;
  source: SectionSource;
  /** True once the student has changed reference text. */
  edited: boolean;
};

/**
 * Student details.
 *
 * Every field is optional on purpose. A student who does not want to type their
 * registration number into a browser can still produce a complete report, and
 * the app asks for nothing it does not print.
 */
export type StudentDetails = {
  studentName: string;
  registrationNumber: string;
  branch: string;
  semester: string;
  subject: string;
  /** ISO `YYYY-MM-DD`, or "" when not given. */
  experimentDate: string;
  experimentNumber: string;
};

export type ObservationColumn = {
  id: string;
  label: string;
  unit: string;
  /** Whether a value in this column should look like a number. */
  numeric: boolean;
};

export type ObservationRow = {
  id: string;
  /** Values keyed by column id. Missing means "not measured". */
  cells: Record<string, string>;
};

export type ReportObservation = {
  caption: string;
  columns: ObservationColumn[];
  rows: ObservationRow[];
};

/**
 * One line of a calculation.
 *
 * `source: "engine"` means the line was produced by the tested calculator
 * engine from values the student typed — not measured, and labelled as such in
 * the report. `source: "student"` is the student's own working.
 */
export type CalculationLine = {
  id: string;
  source: "student" | "engine";
  /** For engine lines: the calculator that produced them. */
  origin?: string;
  /** What the line computes, e.g. "Equivalent resistance". */
  label?: string;
  expression: string;
  substitution: string;
  result: string;
};

export type ReportDraft = {
  id: string;
  /** `null` for a blank custom report. */
  experimentSlug: string | null;
  title: string;
  createdAt: number;
  updatedAt: number;
  student: StudentDetails;
  sections: ReportSection[];
  observation: ReportObservation;
  calculations: CalculationLine[];
};

/** What a drafts list shows without loading a whole report. */
export type DraftSummary = {
  id: string;
  title: string;
  experimentSlug: string | null;
  updatedAt: number;
  /** How many sections currently carry text. */
  filledSections: number;
  filledCells: number;
};

export type ValidationIssue = {
  /** Where the problem is, for focusing and for the test suite. */
  field: string;
  message: string;
};
