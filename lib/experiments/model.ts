import { EXPERIMENTS } from "./index";
import { CIRCUITS } from "@/lib/circuits";
import { matchImportedCircuit } from "@/lib/circuits/template-matching";
import type {
  ApparatusItem,
  ConnectionStep,
  Experiment,
  ExperimentCategory,
  ExperimentLevel,
  ExperimentSummary,
  FormulaBlock,
  ObservationColumn,
  ObservationTable,
  TheorySection,
  VivaItem,
  WorkedExample,
} from "./types";

/**
 * The canonical experiment record.
 *
 * One shape for every experiment in the product, whether it came from the
 * curated catalogue or was written by a student. Every module reads this record
 * — the guide renders it, the report generator starts a draft from it, and the
 * access functions in `access.ts` are how the others reach it — so an
 * experiment exists once and is never copied into a second module.
 *
 * `ExperimentRecord` extends `Experiment` rather than replacing it: the curated
 * catalogue keeps its own type and its own tests, and a record adds the
 * bookkeeping a record needs (identity, provenance, dates, review state).
 *
 * Two things are deliberately absent from a student record:
 *
 * - **No worked example.** `Experiment.example` is required for curated content
 *   because every curated experiment was written with one. A student's record
 *   may have none, and inventing one to satisfy a type would be fabrication.
 * - **No measurements.** Observation tables ship empty at every level; nothing
 *   in this file ever fills a cell.
 */

/** How the record came into being. */
export type ExperimentOrigin = "curated" | "manual" | "imported";

/**
 * Whether anyone has checked the content.
 *
 * `verified` is only ever set on curated records, which went through the Phase
 * 1 and 3A reviews. Anything a student writes is `unverified` until a later
 * phase introduces a review step — the UI says so rather than implying that
 * saved means checked.
 */
export type ExperimentReview = "verified" | "unverified";

export type ExperimentSource = {
  title: string;
  /** Only ever set for a real, checked reference — never guessed. */
  url?: string;
};

/** Component details and terminal identification, for the circuit panels. */
export type ExperimentComponent = {
  name: string;
  symbol?: string;
  role: string;
  terminals?: string;
};

/**
 * An attached diagram or reference image.
 *
 * `src` is a `data:` URL held in IndexedDB, not `localStorage`: one photographed
 * schematic can exceed the whole 5 MB `localStorage` quota for the origin.
 */
export type ExperimentMedia = {
  name: string;
  src: string;
  caption?: string;
};

/** One line of working, kept separate from the formulas it uses. */
export type ExperimentCalculation = {
  expression: string;
  substitution?: string;
  result?: string;
};

/**
 * Reserved for a later phase, present so records stay forward-compatible.
 *
 * Phase 4A's form does not collect these, and no module reads them yet. They
 * exist because the canonical model was asked to support related quiz questions
 * and troubleshooting information, and adding a field to a stored record later
 * is easier than migrating one.
 */
export type ExperimentQuizItem = {
  question: string;
  options: readonly string[];
  answerIndex: number;
  explanation?: string;
};

export type ExperimentTroubleshooting = {
  symptom: string;
  causes: readonly string[];
  checks: readonly string[];
};

/** The content half of an experiment, with the worked example optional. */
export type ExperimentContent = Omit<Experiment, "example"> & {
  example?: WorkedExample;
};

export type ExperimentRecord = ExperimentContent & {
  /** Stable identity: `curated:<slug>` or `student:<slug>`. */
  id: string;
  /** The paper or laboratory the experiment belongs to, when the student says. */
  subject?: string;
  /** One sentence stating what the experiment sets out to establish. */
  aim?: string;
  components?: readonly ExperimentComponent[];
  media?: readonly ExperimentMedia[];
  calculations?: readonly ExperimentCalculation[];
  quiz?: readonly ExperimentQuizItem[];
  troubleshooting?: ExperimentTroubleshooting;
  sources: readonly ExperimentSource[];
  /** ISO 8601. */
  createdAt: string;
  /** ISO 8601. */
  updatedAt: string;
  origin: ExperimentOrigin;
  review: ExperimentReview;
  /** A validated circuit-catalogue template selected during import, if any. */
  circuitTemplate?: string;
  /** ISO 8601 timestamp written by the explicit verification workflow. */
  verifiedAt?: string;
  /** For a student record: the curated experiment it was copied from. */
  basedOn?: string;
};

/**
 * The revision stamp for the curated catalogue.
 *
 * The curated content is reviewed as a body and has no per-experiment history,
 * so every curated record carries the same date rather than a date invented per
 * record. A student record gets a real timestamp when it is saved.
 */
export const CURATED_REVISED_AT = "2026-01-01T00:00:00.000Z";

/** Promote a curated experiment to a record. */
export function toRecord(experiment: Experiment): ExperimentRecord {
  return {
    ...experiment,
    id: `curated:${experiment.slug}`,
    sources: [],
    createdAt: CURATED_REVISED_AT,
    updatedAt: CURATED_REVISED_AT,
    origin: "curated",
    review: "verified",
  };
}

/** The curated catalogue as records. Built once, at module load. */
export const CURATED_RECORDS: readonly ExperimentRecord[] = EXPERIMENTS.map((experiment) =>
  toRecord(experiment),
);

export function isCurated(record: ExperimentRecord): boolean {
  return record.origin === "curated";
}

/** The projection the catalogue cards and the shared search use. */
export function recordSummary(record: ExperimentRecord): ExperimentSummary {
  return {
    slug: record.slug,
    title: record.title,
    category: record.category,
    level: record.level,
    summary: record.summary,
    keywords: record.keywords,
  };
}

/* -------------------------------------------------------------------------- */
/* The draft a student fills in                                                */
/* -------------------------------------------------------------------------- */

/** Sections a student may switch off. Required sections are not in this list. */
export type OptionalSection =
  | "theory"
  | "setup"
  | "components"
  | "formulas"
  | "calculations"
  | "observations"
  | "result"
  | "precautions"
  | "viva"
  | "media"
  | "sources";

export const OPTIONAL_SECTIONS: readonly { id: OptionalSection; title: string }[] = [
  { id: "theory", title: "Theory" },
  { id: "setup", title: "Circuit and setup" },
  { id: "components", title: "Component details" },
  { id: "formulas", title: "Formulas" },
  { id: "calculations", title: "Calculations" },
  { id: "observations", title: "Observation table" },
  { id: "result", title: "Result" },
  { id: "precautions", title: "Precautions" },
  { id: "viva", title: "Viva questions" },
  { id: "media", title: "Diagram or reference image" },
  { id: "sources", title: "Sources" },
];

/**
 * The form's state.
 *
 * Every list section is a textarea with one item per line, because that is what
 * a student writing an experiment actually has in front of them — a lab manual
 * page. The parsers below turn those lines into the structured record, and they
 * are pure functions, so the whole form is covered by tests without a DOM.
 */
export type ExperimentDraft = {
  /** Null for a new record; the record's id when editing. */
  id: string | null;
  title: string;
  category: ExperimentCategory;
  subject: string;
  summary: string;
  level: ExperimentLevel;
  /** Comma separated. */
  keywords: string;
  aim: string;
  /** One per line. */
  objectives: string;
  /** `Name — specification`, one per line. */
  apparatus: string;
  /** Blank line between paragraphs. */
  theory: string;
  setupIntro: string;
  /** Internal import metadata; the form does not let a model invent this. */
  circuitTemplate: string;
  /** `From -> To`, one per line. */
  connections: string;
  /** One per line. */
  checks: string;
  /** `Name | role | terminals`, one per line. */
  components: string;
  /** One per line, numbered automatically when displayed. */
  procedure: string;
  /** `Expression — what it computes`, one per line. */
  formulas: string;
  /** `Expression | substitution | result`, one per line. */
  calculations: string;
  /** `Label | unit`, one per line. */
  observationColumns: string;
  /** Kept as text so a half-typed value does not throw the field away. */
  observationRows: string;
  /** One per line. */
  result: string;
  /** One per line. */
  precautions: string;
  /** `Question | Answer`, one per line. */
  viva: string;
  /** `Title | URL`, one per line. */
  sources: string;
  mediaName: string;
  mediaSrc: string;
  enabled: Record<OptionalSection, boolean>;
};

function allSectionsEnabled(): Record<OptionalSection, boolean> {
  const enabled = {} as Record<OptionalSection, boolean>;
  for (const section of OPTIONAL_SECTIONS) enabled[section.id] = true;
  return enabled;
}

export function emptyDraft(): ExperimentDraft {
  return {
    id: null,
    title: "",
    category: "electronics",
    subject: "",
    summary: "",
    level: "Core",
    keywords: "",
    aim: "",
    objectives: "",
    apparatus: "",
    theory: "",
    setupIntro: "",
    circuitTemplate: "",
    connections: "",
    checks: "",
    components: "",
    procedure: "",
    formulas: "",
    calculations: "",
    observationColumns: "",
    observationRows: "3",
    result: "",
    precautions: "",
    viva: "",
    sources: "",
    mediaName: "",
    mediaSrc: "",
    enabled: allSectionsEnabled(),
  };
}

/* -------------------------------------------------------------------------- */
/* Line parsing                                                                */
/* -------------------------------------------------------------------------- */

/** Non-empty, trimmed lines. Blank lines carry no content. */
export function parseLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function pipeParts(line: string): string[] {
  return line.split("|").map((part) => part.trim());
}

/** Split on the first spaced dash, so "R1 - R2" keeps its second half intact. */
function dashParts(line: string): [string, string] {
  const match = line.match(/\s+[—–-]\s+/);
  if (!match || match.index === undefined) return [line.trim(), ""];
  return [
    line.slice(0, match.index).trim(),
    line.slice(match.index + match[0].length).trim(),
  ];
}

export function parseKeywords(value: string): string[] {
  return value
    .split(",")
    .map((word) => word.trim())
    .filter((word) => word.length > 0);
}

export function parseApparatus(value: string): ApparatusItem[] {
  return parseLines(value).map((line) => {
    const [name, specification] = dashParts(line);
    return specification.length > 0 ? { name, specification } : { name };
  });
}

export function parseConnections(value: string): ConnectionStep[] {
  return parseLines(value).map((line) => {
    const match = line.match(/^\s*(.+?)\s*(?:->|→|=>)\s*(.+)$/);
    if (!match) return { from: line, to: "" };
    return { from: match[1].trim(), to: match[2].trim() };
  });
}

export function parseComponents(value: string): ExperimentComponent[] {
  return parseLines(value).map((line) => {
    const [name, role, terminals] = pipeParts(line);
    const component: ExperimentComponent = { name: name ?? "", role: role ?? "" };
    if (terminals) component.terminals = terminals;
    return component;
  });
}

export function parseFormulas(value: string): FormulaBlock[] {
  return parseLines(value).map((line) => {
    const [expression, caption] = dashParts(line);
    return {
      expression,
      caption: caption.length > 0 ? caption : "As used in this experiment.",
      variables: [],
    };
  });
}

export function parseCalculations(value: string): ExperimentCalculation[] {
  return parseLines(value).map((line) => {
    const [expression, substitution, result] = pipeParts(line);
    const entry: ExperimentCalculation = { expression: expression ?? "" };
    if (substitution) entry.substitution = substitution;
    if (result) entry.result = result;
    return entry;
  });
}

export function parseViva(value: string): VivaItem[] {
  return parseLines(value).map((line) => {
    const [question, answer] = pipeParts(line);
    return { question: question ?? "", answer: answer ?? "" };
  });
}

export function parseSources(value: string): ExperimentSource[] {
  return parseLines(value).map((line) => {
    const [title, url] = pipeParts(line);
    return url ? { title: title ?? "", url } : { title: title ?? "" };
  });
}

/** `Label | unit`. A line with no unit is a text column. */
export function parseObservationColumns(value: string): ObservationColumn[] {
  return parseLines(value).map((line, index) => {
    const [label, unit] = pipeParts(line);
    const column: ObservationColumn = { key: `c${index + 1}`, label: label ?? `Column ${index + 1}` };
    if (unit) column.unit = unit;
    return column;
  });
}

export function parseTheory(value: string): TheorySection[] {
  const blocks = value
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  if (blocks.length === 0) return [];

  return [
    {
      heading: "Theory",
      paragraphs: blocks.map((block) => block.replace(/\s*\n\s*/g, " ")),
    },
  ];
}

function positiveInt(value: string, fallback: number, maximum: number): number {
  const parsed = Number.parseInt(value.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, maximum);
}

/** The largest image the form will hold, before base64 inflation. */
export const MAX_MEDIA_BYTES = 300 * 1024;

/* -------------------------------------------------------------------------- */
/* Validation                                                                  */
/* -------------------------------------------------------------------------- */

export type DraftIssue = {
  /** The draft field the message belongs to, so the form can place it. */
  field: keyof ExperimentDraft;
  message: string;
};

/**
 * What a record must have to be worth saving.
 *
 * Only the identity of the experiment is required — its name, its category, the
 * one-line overview and the aim. Everything else is optional by design: a
 * student who has written the aim and the procedure before the lab and the
 * theory afterwards must be able to save in between, and the brief forbids
 * forcing optional sections.
 */
export function validateDraft(draft: ExperimentDraft): DraftIssue[] {
  const issues: DraftIssue[] = [];

  if (draft.title.trim().length < 3) {
    issues.push({ field: "title", message: "Give the experiment a name of at least 3 characters." });
  }
  if (draft.category !== "electronics" && draft.category !== "electrical") {
    issues.push({ field: "category", message: "Choose a category." });
  }
  if (draft.summary.trim().length < 10) {
    issues.push({
      field: "summary",
      message: "Write a one-sentence overview of at least 10 characters.",
    });
  }
  if (draft.aim.trim().length < 5) {
    issues.push({ field: "aim", message: "State the aim in at least 5 characters." });
  }
  if (parseLines(draft.objectives).length === 0) {
    issues.push({ field: "objectives", message: "Add at least one learning objective." });
  }
  if (parseLines(draft.procedure).length === 0) {
    issues.push({ field: "procedure", message: "Add at least one procedure step." });
  }
  if (draft.enabled.observations) {
    const rows = Number.parseInt(draft.observationRows.trim(), 10);
    if (!Number.isFinite(rows) || rows < 1 || rows > 50) {
      issues.push({
        field: "observationRows",
        message: "The observation table needs between 1 and 50 rows.",
      });
    }
  }
  if (draft.enabled.media && draft.mediaSrc.length > 0) {
    // A data URL is base64, so the bytes are about three quarters of its length.
    const bytes = Math.round(draft.mediaSrc.length * 0.75);
    if (bytes > MAX_MEDIA_BYTES) {
      issues.push({
        field: "mediaSrc",
        message: `That image is about ${Math.round(bytes / 1024)} KB. Keep it under ${MAX_MEDIA_BYTES / 1024} KB.`,
      });
    }
  }

  return issues;
}

/* -------------------------------------------------------------------------- */
/* Draft → record                                                              */
/* -------------------------------------------------------------------------- */

export type BuildOptions = {
  /** ISO timestamp, injected so this stays a pure function. */
  now: string;
  /** The record being edited, when there is one. */
  existing?: ExperimentRecord;
  /**
   * How the record came to exist, when it is not a hand-written one.
   *
   * Defaults to `manual`, which is what every caller before Phase 4B wanted.
   * The internet import passes `imported` so the record is labelled truthfully
   * everywhere it appears, instead of claiming a student typed it.
   */
  origin?: "manual" | "imported";
};

function isCuratedSlug(slug: string): boolean {
  return EXPERIMENTS.some((experiment) => experiment.slug === slug);
}

function isKnownCircuitTemplate(slug: string): boolean {
  return CIRCUITS.some((circuit) => circuit.slug === slug);
}

function isSafeStudentSlug(slug: string): boolean {
  return /^student-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !isCuratedSlug(slug);
}

/** A slug that is unique per record and can never collide with a curated one. */
export function studentSlug(id: string): string {
  const suffix =
    id
      .replace(/^student:/, "")
      .replace(/[^a-zA-Z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "record";
  let slug = `student-${suffix}`;
  while (isCuratedSlug(slug)) slug = `student-${slug}`;
  return slug;
}

export function newRecordId(now: string, sequence?: number): string {
  const stamp = now.replace(/[^0-9]/g, "").slice(0, 14);
  const suffix =
    sequence === undefined
      ? typeof globalThis.crypto?.randomUUID === "function"
        ? globalThis.crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
      : sequence.toString(36);
  return `student:${stamp}-${suffix}`;
}

/**
 * Turn the form into a record.
 *
 * Disabled optional sections produce empty content rather than being carried
 * over, so switching a section off and saving really does remove it. Nothing is
 * filled in: every value here came from what the student typed.
 */
export function buildRecord(draft: ExperimentDraft, options: BuildOptions): ExperimentRecord {
  const existing = options.existing;
  const id = draft.id ?? existing?.id ?? newRecordId(options.now);
  const slug =
    existing?.slug && isSafeStudentSlug(existing.slug) ? existing.slug : studentSlug(id);

  const objectives = parseLines(draft.objectives);
  const procedure = parseLines(draft.procedure);
  const columns = draft.enabled.observations ? parseObservationColumns(draft.observationColumns) : [];

  const observations: ObservationTable[] =
    columns.length > 0
      ? [
          {
            caption: "Observations",
            columns,
            rows: positiveInt(draft.observationRows, 3, 50),
            guidance: [],
          },
        ]
      : [];

  const setup = {
    intro: draft.enabled.setup ? draft.setupIntro.trim() : "",
    connections: draft.enabled.setup ? parseConnections(draft.connections) : [],
    checks: draft.enabled.setup ? parseLines(draft.checks) : [],
  };

  const media: ExperimentMedia[] =
    draft.enabled.media && draft.mediaSrc.length > 0
      ? [
          {
            name: draft.mediaName.trim() || "Attached image",
            src: draft.mediaSrc,
          },
        ]
      : [];

  const record: ExperimentRecord = {
    id,
    slug,
    title: draft.title.trim(),
    category: draft.category,
    summary: draft.summary.trim(),
    level: draft.level,
    keywords: parseKeywords(draft.keywords),
    aim: draft.aim.trim(),
    objectives,
    apparatus: draft.apparatus.trim().length > 0 ? parseApparatus(draft.apparatus) : [],
    theory: draft.enabled.theory ? parseTheory(draft.theory) : [],
    setup,
    procedure,
    formulas: draft.enabled.formulas ? parseFormulas(draft.formulas) : [],
    observations,
    result: draft.enabled.result ? parseLines(draft.result) : [],
    precautions: draft.enabled.precautions ? parseLines(draft.precautions) : [],
    viva: draft.enabled.viva ? parseViva(draft.viva) : [],
    components: draft.enabled.components ? parseComponents(draft.components) : [],
    media,
    calculations: draft.enabled.calculations ? parseCalculations(draft.calculations) : [],
    sources: draft.enabled.sources ? parseSources(draft.sources) : [],
    contentNotes: [
      options.origin === "imported" || existing?.origin === "imported"
        ? "Imported from web research and edited in this browser. It has not been reviewed for accuracy — check it against your lab manual and cited sources before relying on it."
        : "Written by a student in this browser. It has not been reviewed for accuracy — check it against your lab manual before relying on it.",
    ],
    createdAt: existing?.createdAt ?? options.now,
    updatedAt: options.now,
    origin:
      existing?.origin === "imported" || options.origin === "imported" ? "imported" : "manual",
    review: existing?.review === "verified" ? "verified" : "unverified",
  };

  if (draft.subject.trim().length > 0) record.subject = draft.subject.trim();
  const circuitTemplate = draft.circuitTemplate.trim();
  if (isKnownCircuitTemplate(circuitTemplate)) record.circuitTemplate = circuitTemplate;
  else if (existing?.circuitTemplate && isKnownCircuitTemplate(existing.circuitTemplate)) {
    record.circuitTemplate = existing.circuitTemplate;
  }
  if (existing?.basedOn) record.basedOn = existing.basedOn;
  if (existing?.verifiedAt) record.verifiedAt = existing.verifiedAt;

  return record;
}

/* -------------------------------------------------------------------------- */
/* Record → draft (editing)                                                    */
/* -------------------------------------------------------------------------- */

function linesOf(items: readonly string[]): string {
  return items.join("\n");
}

/** Fill the form from an existing record so it can be edited. */
export function recordToDraft(record: ExperimentRecord): ExperimentDraft {
  const table = record.observations[0];

  return {
    id: record.id,
    title: record.title,
    category: record.category,
    subject: record.subject ?? "",
    summary: record.summary,
    level: record.level,
    keywords: record.keywords.join(", "),
    aim: record.aim ?? "",
    objectives: linesOf(record.objectives),
    apparatus: linesOf(
      record.apparatus.map((item) =>
        item.specification ? `${item.name} — ${item.specification}` : item.name,
      ),
    ),
    theory: record.theory.map((section) => section.paragraphs.join("\n\n")).join("\n\n"),
    setupIntro: record.setup.intro,
    circuitTemplate: record.circuitTemplate ?? "",
    connections: linesOf(record.setup.connections.map((step) => `${step.from} -> ${step.to}`)),
    checks: linesOf(record.setup.checks),
    components: linesOf(
      (record.components ?? []).map((component) =>
        [component.name, component.role, component.terminals ?? ""].join(" | "),
      ),
    ),
    procedure: linesOf(record.procedure),
    formulas: linesOf(
      record.formulas.map((formula) => `${formula.expression} — ${formula.caption}`),
    ),
    calculations: linesOf(
      (record.calculations ?? []).map((line) =>
        [line.expression, line.substitution ?? "", line.result ?? ""].join(" | "),
      ),
    ),
    observationColumns: table
      ? linesOf(table.columns.map((column) => (column.unit ? `${column.label} | ${column.unit}` : column.label)))
      : "",
    observationRows: String(table?.rows ?? 3),
    result: linesOf(record.result),
    precautions: linesOf(record.precautions),
    viva: linesOf(record.viva.map((item) => `${item.question} | ${item.answer}`)),
    sources: linesOf(
      record.sources.map((source) => (source.url ? `${source.title} | ${source.url}` : source.title)),
    ),
    mediaName: record.media?.[0]?.name ?? "",
    mediaSrc: record.media?.[0]?.src ?? "",
    enabled: {
      ...allSectionsEnabled(),
      theory: record.theory.length > 0,
      setup:
        record.setup.intro.length > 0 ||
        record.setup.connections.length > 0 ||
        record.setup.checks.length > 0,
      components: (record.components ?? []).length > 0,
      formulas: record.formulas.length > 0,
      calculations: (record.calculations ?? []).length > 0,
      observations: record.observations.length > 0,
      result: record.result.length > 0,
      precautions: record.precautions.length > 0,
      viva: record.viva.length > 0,
      media: (record.media ?? []).length > 0,
      sources: record.sources.length > 0,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Reading back from storage                                                   */
/* -------------------------------------------------------------------------- */

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function storedTopologyEvidence(raw: Record<string, unknown>) {
  const components = Array.isArray(raw.components)
    ? raw.components.filter(isRecordObject).map((component) =>
        [component.name, component.role, component.terminals].filter((value) => typeof value === "string").join(" "),
      )
    : [];
  const connections = isRecordObject(raw.setup) && Array.isArray(raw.setup.connections)
    ? raw.setup.connections.filter(isRecordObject).map((connection) =>
        [connection.from, connection.to].filter((value) => typeof value === "string").join(" "),
      )
    : [];
  const theory = Array.isArray(raw.theory)
    ? raw.theory.filter(isRecordObject).flatMap((section) => strings(section.paragraphs))
    : [];

  return {
    components,
    connections,
    theory,
    summary: text(raw.summary),
  };
}

/**
 * Read a stored record back.
 *
 * Storage is untrusted: a record can be hand-edited in devtools, written by an
 * older version of the app, or half-written when a tab was closed. Anything
 * without an id, a title, a category and a summary is dropped rather than
 * rendered as a broken card, and the list sections fall back to empty arrays so
 * one bad field cannot make the whole record unreadable.
 */
export function parseRecord(raw: unknown): ExperimentRecord | null {
  if (!isRecordObject(raw)) return null;

  const id = text(raw.id);
  const title = text(raw.title);
  const summary = text(raw.summary);
  const category = raw.category === "electrical" ? "electrical" : raw.category === "electronics" ? "electronics" : null;

  if (id.length === 0 || title.length === 0 || summary.length === 0 || category === null) return null;

  // IndexedDB is student-owned storage, so its contents can never establish
  // curated provenance or verification. Preserve the legitimate imported
  // distinction, but treat every other stored record as manually created.
  const origin: ExperimentOrigin = raw.origin === "imported" ? "imported" : "manual";
  const storedSlug = text(raw.slug);
  const slug = isSafeStudentSlug(storedSlug) ? storedSlug : studentSlug(id);
  const verifiedAt =
    (raw.origin === "imported" || raw.origin === "manual") &&
    raw.review === "verified" &&
    typeof raw.verifiedAt === "string" &&
    !Number.isNaN(new Date(raw.verifiedAt).getTime())
      ? raw.verifiedAt
      : undefined;
  const storedTemplate =
    typeof raw.circuitTemplate === "string" && isKnownCircuitTemplate(raw.circuitTemplate)
      ? raw.circuitTemplate
      : undefined;
  const recoveredTemplate =
    !storedTemplate
      ? matchImportedCircuit(storedTopologyEvidence(raw))?.slug
      : undefined;

  return {
    id,
    slug,
    title,
    category,
    summary,
    level: raw.level === "Advanced" ? "Advanced" : "Core",
    keywords: strings(raw.keywords),
    subject: text(raw.subject) || undefined,
    aim: text(raw.aim) || undefined,
    objectives: strings(raw.objectives),
    apparatus: Array.isArray(raw.apparatus)
      ? raw.apparatus.filter(isRecordObject).map((item) => {
          const name = text(item.name);
          const specification = text(item.specification);
          return specification ? { name, specification } : { name };
        })
      : [],
    theory: Array.isArray(raw.theory)
      ? raw.theory.filter(isRecordObject).map((section) => ({
          heading: text(section.heading, "Theory"),
          paragraphs: strings(section.paragraphs),
        }))
      : [],
    setup: isRecordObject(raw.setup)
      ? {
          intro: text(raw.setup.intro),
          connections: Array.isArray(raw.setup.connections)
            ? raw.setup.connections.filter(isRecordObject).map((step) => ({
                from: text(step.from),
                to: text(step.to),
              }))
            : [],
          checks: strings(raw.setup.checks),
        }
      : { intro: "", connections: [], checks: [] },
    procedure: strings(raw.procedure),
    formulas: Array.isArray(raw.formulas)
      ? raw.formulas.filter(isRecordObject).map((formula) => ({
          expression: text(formula.expression),
          caption: text(formula.caption),
          variables: [],
        }))
      : [],
    observations: Array.isArray(raw.observations)
      ? raw.observations.filter(isRecordObject).map((table) => ({
          caption: text(table.caption, "Observations"),
          columns: Array.isArray(table.columns)
            ? table.columns.filter(isRecordObject).map((column, index) => {
                const key = text(column.key) || `c${index + 1}`;
                const label = text(column.label, `Column ${index + 1}`);
                const unit = text(column.unit);
                return unit ? { key, label, unit } : { key, label };
              })
            : [],
          rows: typeof table.rows === "number" ? table.rows : 3,
          guidance: strings(table.guidance),
        }))
      : [],
    result: strings(raw.result),
    precautions: strings(raw.precautions),
    viva: Array.isArray(raw.viva)
      ? raw.viva.filter(isRecordObject).map((item) => ({
          question: text(item.question),
          answer: text(item.answer),
        }))
      : [],
    components: Array.isArray(raw.components)
      ? raw.components.filter(isRecordObject).map((component) => {
          const entry: ExperimentComponent = {
            name: text(component.name),
            role: text(component.role),
          };
          const symbol = text(component.symbol);
          const terminals = text(component.terminals);
          if (symbol) entry.symbol = symbol;
          if (terminals) entry.terminals = terminals;
          return entry;
        })
      : undefined,
    media: Array.isArray(raw.media)
      ? raw.media.filter(isRecordObject).map((item) => {
          const entry: ExperimentMedia = {
            name: text(item.name, "Attached image"),
            src: text(item.src),
          };
          const caption = text(item.caption);
          if (caption) entry.caption = caption;
          return entry;
        })
      : undefined,
    calculations: Array.isArray(raw.calculations)
      ? raw.calculations.filter(isRecordObject).map((line) => {
          const entry: ExperimentCalculation = { expression: text(line.expression) };
          const substitution = text(line.substitution);
          const result = text(line.result);
          if (substitution) entry.substitution = substitution;
          if (result) entry.result = result;
          return entry;
        })
      : undefined,
    sources: Array.isArray(raw.sources)
      ? raw.sources.filter(isRecordObject).map((source) => {
          const entry: ExperimentSource = { title: text(source.title) };
          const url = text(source.url);
          if (url) entry.url = url;
          return entry;
        })
      : [],
    contentNotes: strings(raw.contentNotes),
    createdAt: text(raw.createdAt, CURATED_REVISED_AT),
    updatedAt: text(raw.updatedAt, CURATED_REVISED_AT),
    origin,
    review: verifiedAt ? "verified" : "unverified",
    ...(storedTemplate || recoveredTemplate
      ? { circuitTemplate: storedTemplate ?? recoveredTemplate }
      : {}),
    ...(verifiedAt ? { verifiedAt } : {}),
  };
}
