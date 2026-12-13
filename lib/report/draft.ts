import type { ExperimentContent } from "@/lib/experiments/model";

import type {
  CalculationLine,
  DraftSummary,
  ObservationColumn,
  ObservationRow,
  ReportDraft,
  ReportObservation,
  ReportSection,
  StudentDetails,
  TextSectionId,
  ValidationIssue,
} from "./types";

/**
 * Pure operations on a report draft.
 *
 * Everything the editor does to a report goes through one of these functions,
 * which is why the suite can cover the whole editor without a DOM: add a row,
 * remove a column, validate a reading, serialise a draft and read it back are
 * all ordinary functions over plain objects.
 *
 * The functions never mutate. Each returns a new draft, so the preview cannot
 * be left showing a half-applied edit.
 */

/** Section metadata: order, title, and whether the student may remove it. */
export const SECTION_META: readonly {
  id: TextSectionId;
  title: string;
  optional: boolean;
}[] = [
  { id: "aim", title: "Aim", optional: false },
  { id: "apparatus", title: "Required apparatus", optional: false },
  { id: "theory", title: "Theory", optional: true },
  { id: "setup", title: "Circuit diagram and setup", optional: true },
  { id: "procedure", title: "Procedure", optional: false },
  { id: "result", title: "Result", optional: true },
  { id: "precautions", title: "Precautions", optional: true },
  { id: "conclusion", title: "Conclusion", optional: false },
];

let counter = 0;

/**
 * A locally unique id.
 *
 * Counter-based, deliberately without a timestamp: this runs while a client
 * component is being prerendered, and `Date.now()` is an unstable value there —
 * Next.js refuses to render it. Uniqueness only has to hold inside one draft,
 * and a saved draft keeps whatever ids it was given.
 */
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter.toString(36)}`;
}

/**
 * A draft id, minted when a draft is actually saved or chosen.
 *
 * This one does carry a timestamp, because two reports saved in two sessions
 * must not collide. It is only ever called from an event handler, never during
 * a render.
 */
export function newDraftId(): string {
  counter += 1;
  return `draft-${Date.now().toString(36)}-${counter.toString(36)}`;
}

export const EMPTY_STUDENT: StudentDetails = {
  studentName: "",
  registrationNumber: "",
  branch: "",
  semester: "",
  subject: "",
  experimentDate: "",
  experimentNumber: "",
};

function section(
  meta: (typeof SECTION_META)[number],
  body: string,
  source: ReportSection["source"],
): ReportSection {
  return {
    id: meta.id,
    title: meta.title,
    body,
    enabled: true,
    optional: meta.optional,
    source,
    edited: false,
  };
}

function emptySections(): ReportSection[] {
  return SECTION_META.map((meta) => section(meta, "", "student"));
}

function bullets(lines: readonly string[]): string {
  return lines.map((line) => `• ${line}`).join("\n");
}

/**
 * Turn the catalogue's structured experiment into report prose.
 *
 * The shapes differ on purpose: the catalogue stores apparatus as objects and
 * connections as pairs, while a report needs lines of text the student can
 * edit. This is the only place that translation happens.
 */
function sectionsFromExperiment(experiment: ExperimentContent): ReportSection[] {
  const byId = new Map<TextSectionId, string>([
    ["aim", bullets(experiment.objectives)],
    [
      "apparatus",
      bullets(
        experiment.apparatus.map((item) =>
          item.specification ? `${item.name} — ${item.specification}` : item.name,
        ),
      ),
    ],
    ["theory", experiment.theory.map((part) => part.paragraphs.join("\n")).join("\n\n")],
    [
      "setup",
      [
        experiment.setup.intro,
        "",
        ...experiment.setup.connections.map(
          (step) =>
            `• ${step.from} → ${step.to}${step.note ? ` (${step.note})` : ""}`,
        ),
        "",
        ...experiment.setup.checks.map((check) => `• Before power on: ${check}`),
      ].join("\n"),
    ],
    ["procedure", experiment.procedure.map((step, index) => `${index + 1}. ${step}`).join("\n")],
    ["result", bullets(experiment.result)],
    ["precautions", bullets(experiment.precautions)],
    ["conclusion", ""],
  ]);

  return SECTION_META.map((meta) => {
    const body = byId.get(meta.id) ?? "";
    // Conclusion is the student's own argument even when the experiment was
    // chosen from the catalogue; everything else is reference text until edited.
    const source: ReportSection["source"] =
      meta.id === "conclusion" ? "student" : body.length > 0 ? "reference" : "student";
    return section(meta, body, source);
  });
}

/** Labels that describe a measurement; anything else is text the student types. */
const NON_NUMERIC_COLUMN = /observ|remark|note|colour|color|condition|state|nature|reading type|parameter/i;

function inferNumeric(label: string): boolean {
  return !NON_NUMERIC_COLUMN.test(label);
}

function columnsFromExperiment(experiment: ExperimentContent): ObservationColumn[] {
  const table = experiment.observations[0];
  if (!table) return DEFAULT_COLUMNS();

  return table.columns.map((column) => ({
    id: newId("col"),
    label: column.label,
    unit: column.unit ?? "",
    numeric: inferNumeric(column.label),
  }));
}

/** The columns a blank report starts with: one text label, one measured value. */
export function DEFAULT_COLUMNS(): ObservationColumn[] {
  return [
    { id: newId("col"), label: "Parameter", unit: "", numeric: false },
    { id: newId("col"), label: "Measured value", unit: "", numeric: true },
    { id: newId("col"), label: "Unit", unit: "", numeric: false },
  ];
}

export function emptyRow(columns: readonly ObservationColumn[]): ObservationRow {
  const cells: Record<string, string> = {};
  for (const column of columns) cells[column.id] = "";
  return { id: newId("row"), cells };
}

function observationFromExperiment(experiment: ExperimentContent): ReportObservation {
  const columns = columnsFromExperiment(experiment);
  const rows = Math.max(1, experiment.observations[0]?.rows ?? 3);

  return {
    caption: experiment.observations[0]?.caption ?? "Observations",
    columns,
    rows: Array.from({ length: rows }, () => emptyRow(columns)),
  };
}

function blankObservation(): ReportObservation {
  const columns = DEFAULT_COLUMNS();
  return {
    caption: "Observations",
    columns,
    rows: Array.from({ length: 3 }, () => emptyRow(columns)),
  };
}

export type DraftInit = {
  id?: string;
  now?: number;
};

/** A report with no experiment behind it. */
export function createBlankDraft(init: DraftInit = {}): ReportDraft {
  const now = init.now ?? Date.now();

  return {
    id: init.id ?? newDraftId(),
    experimentSlug: null,
    title: "",
    createdAt: now,
    updatedAt: now,
    student: { ...EMPTY_STUDENT },
    sections: emptySections(),
    observation: blankObservation(),
    calculations: [],
  };
}

/** A report pre-filled from the Experiment Guide, ready to edit. */
export function createDraftFromExperiment(
  experiment: ExperimentContent,
  init: DraftInit = {},
): ReportDraft {
  const now = init.now ?? Date.now();

  return {
    id: init.id ?? newDraftId(),
    experimentSlug: experiment.slug,
    title: experiment.title,
    createdAt: now,
    updatedAt: now,
    student: { ...EMPTY_STUDENT },
    sections: sectionsFromExperiment(experiment),
    observation: observationFromExperiment(experiment),
    calculations: [],
  };
}

/** Stamp an edit. Every mutator goes through this so `updatedAt` never lies. */
function touch(draft: ReportDraft, patch: Partial<ReportDraft>): ReportDraft {
  return { ...draft, ...patch, updatedAt: Date.now() };
}

export function setTitle(draft: ReportDraft, title: string): ReportDraft {
  return touch(draft, { title });
}

export function setStudentDetail<K extends keyof StudentDetails>(
  draft: ReportDraft,
  key: K,
  value: StudentDetails[K],
): ReportDraft {
  return touch(draft, { student: { ...draft.student, [key]: value } });
}

export function setSectionBody(
  draft: ReportDraft,
  id: TextSectionId,
  body: string,
): ReportDraft {
  return touch(draft, {
    sections: draft.sections.map((entry) =>
      entry.id === id ? { ...entry, body, edited: true } : entry,
    ),
  });
}

export function toggleSection(draft: ReportDraft, id: TextSectionId): ReportDraft {
  return touch(draft, {
    sections: draft.sections.map((entry) =>
      entry.id === id && entry.optional ? { ...entry, enabled: !entry.enabled } : entry,
    ),
  });
}

export function getSection(
  draft: ReportDraft,
  id: TextSectionId,
): ReportSection | undefined {
  return draft.sections.find((entry) => entry.id === id);
}

/* -------------------------------------------------------------------------- */
/* Observation table                                                           */
/* -------------------------------------------------------------------------- */

export function addRow(draft: ReportDraft): ReportDraft {
  return touch(draft, {
    observation: {
      ...draft.observation,
      rows: [...draft.observation.rows, emptyRow(draft.observation.columns)],
    },
  });
}

/** Removing the last row would leave a table with nowhere to write. */
export function removeRow(draft: ReportDraft, rowId: string): ReportDraft {
  const rows = draft.observation.rows.filter((row) => row.id !== rowId);
  if (rows.length === 0) return draft;
  return touch(draft, { observation: { ...draft.observation, rows } });
}

export function addColumn(
  draft: ReportDraft,
  label: string,
  unit = "",
  numeric = true,
): ReportDraft {
  const column: ObservationColumn = {
    id: newId("col"),
    label: label.trim() || "Column",
    unit: unit.trim(),
    numeric,
  };

  return touch(draft, {
    observation: {
      ...draft.observation,
      columns: [...draft.observation.columns, column],
      rows: draft.observation.rows.map((row) => ({
        ...row,
        cells: { ...row.cells, [column.id]: "" },
      })),
    },
  });
}

export function updateColumn(
  draft: ReportDraft,
  columnId: string,
  patch: Partial<Pick<ObservationColumn, "label" | "unit" | "numeric">>,
): ReportDraft {
  return touch(draft, {
    observation: {
      ...draft.observation,
      columns: draft.observation.columns.map((column) =>
        column.id === columnId ? { ...column, ...patch } : column,
      ),
    },
  });
}

/** A table needs at least one column, so the last one cannot be removed. */
export function removeColumn(draft: ReportDraft, columnId: string): ReportDraft {
  if (draft.observation.columns.length <= 1) return draft;

  return touch(draft, {
    observation: {
      ...draft.observation,
      columns: draft.observation.columns.filter((column) => column.id !== columnId),
      rows: draft.observation.rows.map((row) => {
        const cells = { ...row.cells };
        delete cells[columnId];
        return { ...row, cells };
      }),
    },
  });
}

export function setCell(
  draft: ReportDraft,
  rowId: string,
  columnId: string,
  value: string,
): ReportDraft {
  return touch(draft, {
    observation: {
      ...draft.observation,
      rows: draft.observation.rows.map((row) =>
        row.id === rowId
          ? { ...row, cells: { ...row.cells, [columnId]: value } }
          : row,
      ),
    },
  });
}

/** Blank every reading but keep the table's shape, so the layout survives. */
export function clearObservations(draft: ReportDraft): ReportDraft {
  return touch(draft, {
    observation: {
      ...draft.observation,
      rows: draft.observation.rows.map((row) => {
        const cells: Record<string, string> = {};
        for (const column of draft.observation.columns) cells[column.id] = "";
        return { ...row, cells };
      }),
    },
  });
}

export function setObservationCaption(draft: ReportDraft, caption: string): ReportDraft {
  return touch(draft, { observation: { ...draft.observation, caption } });
}

/* -------------------------------------------------------------------------- */
/* Calculations                                                                */
/* -------------------------------------------------------------------------- */

export function addCalculationLine(
  draft: ReportDraft,
  line: Partial<Omit<CalculationLine, "id" | "source">> = {},
): ReportDraft {
  const entry: CalculationLine = {
    id: newId("calc"),
    source: "student",
    expression: line.expression ?? "",
    substitution: line.substitution ?? "",
    result: line.result ?? "",
    ...(line.label ? { label: line.label } : {}),
  };

  return touch(draft, { calculations: [...draft.calculations, entry] });
}

export function updateCalculationLine(
  draft: ReportDraft,
  id: string,
  patch: Partial<Pick<CalculationLine, "expression" | "substitution" | "result" | "label">>,
): ReportDraft {
  return touch(draft, {
    calculations: draft.calculations.map((line) =>
      line.id === id ? { ...line, ...patch } : line,
    ),
  });
}

export function removeCalculationLine(draft: ReportDraft, id: string): ReportDraft {
  return touch(draft, {
    calculations: draft.calculations.filter((line) => line.id !== id),
  });
}

/**
 * Insert the tested engine's working as calculation lines.
 *
 * The lines keep `source: "engine"` and the calculator's name, so the printed
 * report says where the numbers came from. They are labelled computed, never
 * measured — an engine result is not an observation.
 */
export function appendEngineLines(
  draft: ReportDraft,
  origin: string,
  steps: readonly {
    label: string;
    formula: string;
    substitution: string;
    result: string;
  }[],
): ReportDraft {
  const lines: CalculationLine[] = steps.map((step) => ({
    id: newId("calc"),
    source: "engine",
    origin,
    label: step.label,
    expression: step.formula,
    substitution: step.substitution,
    result: step.result,
  }));

  return touch(draft, { calculations: [...draft.calculations, ...lines] });
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                  */
/* -------------------------------------------------------------------------- */

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Catches 2026-02-31, which Date happily rolls over to March.
  return parsed.toISOString().slice(0, 10) === value;
}

const LIMITS: Partial<Record<keyof StudentDetails, number>> = {
  studentName: 80,
  registrationNumber: 24,
  branch: 60,
  subject: 80,
  experimentDate: 10,
  experimentNumber: 10,
};

/**
 * Student-detail checks.
 *
 * Nothing is required. The checks only fire on input that would print badly —
 * a date that does not exist, a semester that is not a number, or a value so
 * long it would overflow the printed line.
 */export function validateStudentDetails(details: StudentDetails): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  for (const [key, limit] of Object.entries(LIMITS) as [
    keyof StudentDetails,
    number,
  ][]) {
    const value = details[key].trim();
    if (value.length > limit) {
      issues.push({
        field: `student.${key}`,
        message: `Keep this under ${limit} characters.`,
      });
    }
  }

  const date = details.experimentDate.trim();
  if (date.length > 0 && !isValidIsoDate(date)) {
    issues.push({
      field: "student.experimentDate",
      message: "Use a real date in the form YYYY-MM-DD.",
    });
  }

  const semester = details.semester.trim();
  if (semester.length > 0 && !/^\d{1,2}$/.test(semester)) {
    issues.push({
      field: "student.semester",
      message: "Semester is a number, for example 4.",
    });
  }

  return issues;
}

/**
 * Observation checks.
 *
 * A numeric column whose cell holds something that is not a number gets a
 * warning — it is never blocked, because "2.5 to 3.0" is a legitimate thing to
 * write in a record book. Empty cells are silent: not measuring a point is not
 * an error, and the app will not invent one.
 */
export function validateObservation(draft: ReportDraft): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  draft.observation.rows.forEach((row, rowIndex) => {
    for (const column of draft.observation.columns) {
      if (!column.numeric) continue;
      const value = (row.cells[column.id] ?? "").trim();
      if (value.length === 0) continue;

      const numeric = Number(value);
      if (!Number.isFinite(numeric)) {
        issues.push({
          field: `cell.${row.id}.${column.id}`,
          message: `Row ${rowIndex + 1}, ${column.label}: “${value}” is not a number.`,
        });
      }
    }
  });

  return issues;
}

export function validateDraft(draft: ReportDraft): ValidationIssue[] {
  return [...validateStudentDetails(draft.student), ...validateObservation(draft)];
}

/* -------------------------------------------------------------------------- */
/* Derived state                                                               */
/* -------------------------------------------------------------------------- */

export function countFilledCells(draft: ReportDraft): number {
  return draft.observation.rows.reduce((total, row) => {
    return (
      total +
      draft.observation.columns.filter(
        (column) => (row.cells[column.id] ?? "").trim().length > 0,
      ).length
    );
  }, 0);
}

export function filledSections(draft: ReportDraft): ReportSection[] {
  return draft.sections.filter(
    (section) => section.enabled && section.body.trim().length > 0,
  );
}

export function summariseDraft(draft: ReportDraft): DraftSummary {
  return {
    id: draft.id,
    title: draft.title.trim() || "Untitled report",
    experimentSlug: draft.experimentSlug,
    updatedAt: draft.updatedAt,
    filledSections: filledSections(draft).length,
    filledCells: countFilledCells(draft),
  };
}

/** True when there is nothing to print yet. */
export function draftIsEmpty(draft: ReportDraft): boolean {
  return (
    draft.title.trim().length === 0 &&
    filledSections(draft).length === 0 &&
    countFilledCells(draft) === 0 &&
    draft.calculations.every((line) => isBlankLine(line)) &&
    Object.values(draft.student).every((value) => value.trim().length === 0)
  );
}

export function isBlankLine(line: CalculationLine): boolean {
  return (
    line.expression.trim().length === 0 &&
    line.substitution.trim().length === 0 &&
    line.result.trim().length === 0
  );
}

/* -------------------------------------------------------------------------- */
/* Report order                                                                */
/* -------------------------------------------------------------------------- */

/**
 * The order a report is printed in.
 *
 * The preview and the plain-text export both walk this list, so the two can
 * never drift: a section that prints on paper also appears in the copied text,
 * in the same place. The structured sections (observations, calculations) sit
 * between the procedure and the result, which is where a lab record puts them.
 */
export type PrintBlock =
  | { kind: "section"; id: TextSectionId }
  | { kind: "observations" }
  | { kind: "calculations" };

export const PRINT_ORDER: readonly PrintBlock[] = [
  { kind: "section", id: "aim" },
  { kind: "section", id: "apparatus" },
  { kind: "section", id: "theory" },
  { kind: "section", id: "setup" },
  { kind: "section", id: "procedure" },
  { kind: "observations" },
  { kind: "calculations" },
  { kind: "section", id: "result" },
  { kind: "section", id: "precautions" },
  { kind: "section", id: "conclusion" },
];

/* -------------------------------------------------------------------------- */
/* Persistence                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Drafts are stored in `localStorage`, keyed by this version.
 *
 * The version is part of the key rather than a migration system: a shape change
 * starts a new key and the old drafts are simply not read, which is honest —
 * this is a browser convenience, not an account.
 */
export const STORAGE_KEY = "labready:reports:v1";

export function serialiseDrafts(drafts: readonly ReportDraft[]): string {
  return JSON.stringify({ version: 1, drafts });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function stamp(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : Date.now();
}

function coerceStudent(value: unknown): StudentDetails {
  if (!isRecord(value)) return { ...EMPTY_STUDENT };
  return {
    studentName: text(value.studentName),
    registrationNumber: text(value.registrationNumber),
    branch: text(value.branch),
    semester: text(value.semester),
    subject: text(value.subject),
    experimentDate: text(value.experimentDate),
    experimentNumber: text(value.experimentNumber),
  };
}

function coerceColumns(value: unknown): ObservationColumn[] {
  if (!Array.isArray(value)) return DEFAULT_COLUMNS();

  const columns = value.filter(isRecord).map((column) => ({
    id: text(column.id) || newId("col"),
    label: text(column.label) || "Column",
    unit: text(column.unit),
    numeric: column.numeric !== false,
  }));

  return columns.length > 0 ? columns : DEFAULT_COLUMNS();
}

function coerceObservation(value: unknown): ReportObservation {
  if (!isRecord(value)) return blankObservation();

  const columns = coerceColumns(value.columns);

  const rows: ObservationRow[] = Array.isArray(value.rows)
    ? value.rows.filter(isRecord).map((row) => {
        const cells: Record<string, string> = {};
        const stored = isRecord(row.cells) ? row.cells : {};
        for (const column of columns) cells[column.id] = text(stored[column.id]);
        return { id: text(row.id) || newId("row"), cells };
      })
    : [];

  return {
    caption: text(value.caption) || "Observations",
    columns,
    rows: rows.length > 0 ? rows : [emptyRow(columns)],
  };
}

function coerceCalculations(value: unknown): CalculationLine[] {
  if (!Array.isArray(value)) return [];

  return value.filter(isRecord).map((line) => {
    const entry: CalculationLine = {
      id: text(line.id) || newId("calc"),
      source: line.source === "engine" ? "engine" : "student",
      expression: text(line.expression),
      substitution: text(line.substitution),
      result: text(line.result),
    };
    if (typeof line.origin === "string") entry.origin = line.origin;
    if (typeof line.label === "string") entry.label = line.label;
    return entry;
  });
}

/**
 * Sections are rebuilt from `SECTION_META`, not trusted from storage.
 *
 * That way a draft saved before a section existed still opens: the missing
 * section comes back with an empty body instead of vanishing, and an unknown
 * section in storage is dropped rather than rendered.
 */
function coerceSections(value: unknown): ReportSection[] {
  const stored = Array.isArray(value) ? value.filter(isRecord) : [];

  return SECTION_META.map((meta) => {
    const match = stored.find((entry) => entry.id === meta.id);
    if (!match) return section(meta, "", "student");

    const body = text(match.body);
    return {
      ...section(meta, body, match.source === "reference" ? "reference" : "student"),
      enabled: match.enabled !== false,
      edited: match.edited === true,
    };
  });
}

function coerceDraft(value: unknown): ReportDraft | null {
  if (!isRecord(value)) return null;

  const id = text(value.id);
  if (id.length === 0) return null;

  return {
    id,
    experimentSlug: typeof value.experimentSlug === "string" ? value.experimentSlug : null,
    title: text(value.title),
    createdAt: stamp(value.createdAt),
    updatedAt: stamp(value.updatedAt),
    student: coerceStudent(value.student),
    sections: coerceSections(value.sections),
    observation: coerceObservation(value.observation),
    calculations: coerceCalculations(value.calculations),
  };
}

/** Anything unreadable in storage yields an empty list rather than a crash. */
export function parseDrafts(raw: string | null): ReportDraft[] {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.drafts)) return [];

    const drafts: ReportDraft[] = [];
    for (const entry of parsed.drafts) {
      const draft = coerceDraft(entry);
      if (draft) drafts.push(draft);
    }

    return drafts.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

/* -------------------------------------------------------------------------- */
/* Plain-text export                                                           */
/* -------------------------------------------------------------------------- */

function studentLine(label: string, value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? `${label}: ${trimmed}` : null;
}

/**
 * The report as plain text, for "Copy text".
 *
 * It walks `PRINT_ORDER`, so the copy matches the print. Observation rows are
 * rendered as `a | b | c`; an empty cell stays empty rather than becoming a
 * zero, because the report must not invent a reading.
 */
export function reportToText(draft: ReportDraft): string {
  const out: string[] = [];

  out.push(draft.title.trim() || "Untitled laboratory report");
  out.push("");

  const details = [
    studentLine("Student", draft.student.studentName),
    studentLine("Registration", draft.student.registrationNumber),
    studentLine("Branch", draft.student.branch),
    studentLine("Semester", draft.student.semester),
    studentLine("Subject", draft.student.subject),
    studentLine("Date of experiment", draft.student.experimentDate),
    studentLine("Experiment number", draft.student.experimentNumber),
  ].filter((line): line is string => line !== null);

  if (details.length > 0) {
    out.push(...details);
    out.push("");
  }

  for (const block of PRINT_ORDER) {
    if (block.kind === "section") {
      const sectionEntry = draft.sections.find((entry) => entry.id === block.id);
      if (!sectionEntry || !sectionEntry.enabled) continue;
      if (sectionEntry.body.trim().length === 0) continue;

      out.push(sectionEntry.title.toUpperCase());
      out.push(sectionEntry.body.trim());
      out.push("");
      continue;
    }

    if (block.kind === "observations") {
      if (countFilledCells(draft) === 0) continue;

      out.push(draft.observation.caption.toUpperCase());

      const header = draft.observation.columns
        .map((column) => (column.unit ? `${column.label} (${column.unit})` : column.label))
        .join(" | ");
      out.push(header);

      draft.observation.rows.forEach((row, index) => {
        const cells = draft.observation.columns.map(
          (column) => (row.cells[column.id] ?? "").trim() || "—",
        );
        out.push(`${index + 1} | ${cells.join(" | ")}`);
      });

      out.push("");
      continue;
    }

    const lines = draft.calculations.filter((line) => !isBlankLine(line));
    if (lines.length === 0) continue;

    out.push("CALCULATIONS");
    lines.forEach((line, index) => {
      const origin =
        line.source === "engine" && line.origin ? ` (${line.origin}, computed)` : "";
      const label = line.label ? `${line.label}${origin}` : origin.trim();
      out.push(`${index + 1}.${label ? ` ${label}` : ""}`);
      if (line.expression.trim()) out.push(`   ${line.expression.trim()}`);
      if (line.substitution.trim()) out.push(`   ${line.substitution.trim()}`);
      if (line.result.trim()) out.push(`   ${line.result.trim()}`);
    });
    out.push("");
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}
