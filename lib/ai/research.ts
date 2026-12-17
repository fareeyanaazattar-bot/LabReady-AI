import {
  emptyDraft,
  type ExperimentDraft,
} from "@/lib/experiments/model";
import type { ExperimentCategory, ExperimentLevel } from "@/lib/experiments/types";
import { CIRCUITS } from "@/lib/circuits";
import { matchImportedCircuit } from "@/lib/circuits/template-matching";

import { normaliseSources, type WebSource } from "./sources";

/**
 * Turning a research result into an editable experiment draft.
 *
 * The rule that shapes this whole file: **research produces a draft, never a
 * record.** Nothing here writes to storage, and nothing here can be reached
 * except through the review screen the student then edits. An imported
 * experiment is saved only when a student presses save, which is what makes
 * "no automatic publishing" a property of the code rather than a promise in a
 * document.
 *
 * The draft is the *same* `ExperimentDraft` the manual form uses. That is the
 * point of mapping to it rather than to a record: the review screen is the
 * existing form, so an imported experiment gets exactly the same editing,
 * validation and optional-section behaviour a hand-written one gets, and there
 * is no second code path to keep in step.
 *
 * Two things are refused outright:
 *
 * - **Observation values.** A research call cannot know a student's readings.
 *   The mapper can produce *columns* — which quantities the experiment measures
 *   — but the row count is a blank table, and no cell is ever filled.
 * - **A diagram it cannot vouch for.** A model can describe a schematic; it
 *   cannot draw a correct one reliably. `diagramNote` carries a written
 *   description for the student to check, and no image is attached.
 */

/** The sections research is asked to fill. */
export const RESEARCH_SECTIONS = [
  "overview",
  "aim",
  "objectives",
  "apparatus",
  "theory",
  "connections",
  "procedure",
  "formulas",
  "observationColumns",
  "calculations",
  "result",
  "precautions",
  "viva",
  "components",
] as const;

export type ResearchSectionId = (typeof RESEARCH_SECTIONS)[number];

/** The sections an experiment cannot be saved without. Matches `validateDraft`. */
export const RESEARCH_REQUIRED: readonly ResearchSectionId[] = [
  "overview",
  "aim",
  "objectives",
  "procedure",
];

/**
 * What a research call returns, before validation.
 *
 * Every field is `unknown` on purpose: this is parsed from model output, and
 * assuming a shape is how a malformed response becomes a crash.
 */
export type RawResearch = {
  title?: unknown;
  category?: unknown;
  subject?: unknown;
  level?: unknown;
  sections?: unknown;
  /** Per-section source URLs, when the model attributes them. */
  sectionSources?: unknown;
  /** Sections the model itself flagged as uncertain or incomplete. */
  uncertain?: unknown;
  sources?: unknown;
  /** Optional exact slug from the validated circuit catalogue. */
  circuitTemplate?: unknown;
};

/** A validated research result, ready for the review screen. */
export type ResearchResult = {
  /** The editable draft. Never saved by this module. */
  draft: ExperimentDraft;
  /** Validated citations, shown above the review form. */
  sources: WebSource[];
  /** Sections that came back empty. The review screen highlights these. */
  missing: readonly ResearchSectionId[];
  /** Sections that came back with content. */
  present: readonly ResearchSectionId[];
  /**
   * Sections the model flagged as uncertain. Kept verbatim so the student sees
   * what the model itself was unsure about, rather than the app deciding.
   */
  uncertain: readonly string[];
  /**
   * A written description of the circuit, if one was returned. Deliberately not
   * an image: see the file header.
   */
  diagramNote: string;
  circuitTemplate: string;
  circuitTemplateReason: string;
};

/**
 * The catalogue's own vocabulary, not a parallel one.
 *
 * `ExperimentCategory` has two members and `ExperimentLevel` is `Core` /
 * `Advanced` — capitalised, because it is displayed. A research result may say
 * "intermediate", so the level is mapped down to the nearest real one rather
 * than inventing a third level to fit the input.
 */
const CATEGORIES: readonly ExperimentCategory[] = ["electronics", "electrical"];

/** Words that mean the two levels the catalogue actually has. */
const CORE_WORDS = ["core", "beginner", "basic", "intermediate", "undergraduate"];
const ADVANCED_WORDS = ["advanced", "difficult", "hard", "final year"];

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** A section as a list of lines: accepts an array or a newline-delimited string. */
function asLines(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item : asString(asRecord(item)?.text)))
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }

  const text = asString(value);
  if (text.length === 0) return [];

  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter((line) => line.length > 0);
}

/**
 * One line of a structured field.
 *
 * The draft's list fields are pipe- or dash-delimited text, so a value that
 * itself contains the delimiter would corrupt the record. Any delimiter inside a
 * part is replaced, which loses nothing a student cannot retype and keeps the
 * parse unambiguous.
 */
function clean(part: string): string {
  return part.replace(/[|—]/g, "/").replace(/\s+/g, " ").trim();
}

/** `Name — specification` lines, the apparatus format. */
function apparatusLines(value: unknown): string[] {
  if (!Array.isArray(value)) return asLines(value).map((line) => line.replace(/\s*—\s*/g, " — "));

  return value
    .map((item) => {
      const record = asRecord(item);
      if (!record) return asString(item);
      const name = asString(record.name);
      const specification = asString(record.specification ?? record.spec);
      if (name.length === 0) return "";
      return specification.length > 0 ? `${clean(name)} — ${clean(specification)}` : clean(name);
    })
    .filter((line) => line.length > 0);
}

/** `Name | role | terminals` lines, the component format. */
function componentLines(value: unknown): string[] {
  if (!Array.isArray(value)) return asLines(value);

  return value
    .map((item) => {
      const record = asRecord(item);
      if (!record) return asString(item);
      const name = clean(asString(record.name));
      const role = clean(asString(record.role ?? record.function));
      const terminals = clean(asString(record.terminals));
      if (name.length === 0) return "";
      return terminals.length > 0 ? `${name} | ${role} | ${terminals}` : `${name} | ${role}`;
    })
    .filter((line) => line.length > 0);
}

/** `From -> To` lines. A pair given as two fields is also accepted. */
function connectionLines(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return asLines(value).map((line) =>
      /->|→|=>/.test(line) ? line.replace(/\s*(?:→|=>)\s*/g, " -> ") : line,
    );
  }

  return value
    .map((item) => {
      const record = asRecord(item);
      if (!record) return asString(item);
      const from = clean(asString(record.from));
      const to = clean(asString(record.to));
      if (from.length === 0) return "";
      return to.length > 0 ? `${from} -> ${to}` : from;
    })
    .filter((line) => line.length > 0);
}

/** `Question | Answer` lines. */
function vivaLines(value: unknown): string[] {
  if (!Array.isArray(value)) return asLines(value);

  return value
    .map((item) => {
      const record = asRecord(item);
      if (!record) return asString(item);
      const question = clean(asString(record.question));
      const answer = clean(asString(record.answer));
      if (question.length === 0) return "";
      return `${question} | ${answer}`;
    })
    .filter((line) => line.length > 0);
}

/** `Label | unit` lines. */
function columnLines(value: unknown): string[] {
  if (!Array.isArray(value)) return asLines(value);

  return value
    .map((item) => {
      const record = asRecord(item);
      if (!record) return asString(item);
      const label = clean(asString(record.label ?? record.name));
      const unit = clean(asString(record.unit));
      if (label.length === 0) return "";
      return unit.length > 0 ? `${label} | ${unit}` : label;
    })
    .filter((line) => line.length > 0);
}

/** `Expression — caption` lines. */
function formulaLines(value: unknown): string[] {
  if (!Array.isArray(value)) return asLines(value);

  return value
    .map((item) => {
      const record = asRecord(item);
      if (!record) return asString(item);
      const expression = clean(asString(record.expression ?? record.formula));
      const caption = clean(asString(record.caption ?? record.description));
      if (expression.length === 0) return "";
      return caption.length > 0 ? `${expression} — ${caption}` : expression;
    })
    .filter((line) => line.length > 0);
}

/** `Expression | substitution | result` lines. */
function calculationLines(value: unknown): string[] {
  if (!Array.isArray(value)) return asLines(value);

  return value
    .map((item) => {
      const record = asRecord(item);
      if (!record) return asString(item);
      const expression = clean(asString(record.expression));
      const substitution = clean(asString(record.substitution));
      const result = clean(asString(record.result));
      if (expression.length === 0) return "";
      return [expression, substitution, result].filter((part) => part.length > 0).join(" | ");
    })
    .filter((line) => line.length > 0);
}

function pickCategory(value: unknown): ExperimentCategory {
  const text = asString(value).toLowerCase();

  // "electrical" contains "electric", and "electronics" contains "electro", so a
  // plain substring search cannot tell them apart. The word that appears first
  // wins: "electrical and electronics" is an electrical-lab experiment that
  // mentions electronics, while "electronics laboratory" is the reverse.
  const positions = CATEGORIES.map((category) => ({ category, at: text.indexOf(category) }))
    .filter((entry) => entry.at >= 0)
    .sort((a, b) => a.at - b.at);

  return positions[0]?.category ?? "electronics";
}

function pickLevel(value: unknown): ExperimentLevel {
  const text = asString(value).toLowerCase();
  if (ADVANCED_WORDS.some((word) => text.includes(word))) return "Advanced";
  if (CORE_WORDS.some((word) => text.includes(word))) return "Core";
  return "Core";
}

function sectionMap(raw: RawResearch): Record<string, unknown> {
  return asRecord(raw.sections) ?? {};
}

/**
 * Build a draft from a research result.
 *
 * Optional sections are enabled only when they have content, so the review form
 * does not open on eight empty panels. The four required sections are always
 * enabled, and are reported in `missing` when empty so the review screen can say
 * which ones the student must write.
 */
export function researchToResult(raw: RawResearch): ResearchResult {
  const sections = sectionMap(raw);
  const draft = emptyDraft();

  const overview = asLines(sections.overview ?? sections.summary).join(" ");
  const aim = asLines(sections.aim).join(" ");
  const objectives = asLines(sections.objectives);
  const apparatus = apparatusLines(sections.apparatus);
  const theory = asLines(sections.theory);
  const connections = connectionLines(sections.connections ?? sections.setup);
  const procedure = asLines(sections.procedure);
  const formulas = formulaLines(sections.formulas);
  const calculations = calculationLines(sections.calculations);
  const columns = columnLines(sections.observationColumns ?? sections.observations);
  const result = asLines(sections.result);
  const precautions = asLines(sections.precautions);
  const viva = vivaLines(sections.viva);
  const components = componentLines(sections.components);

  const title = asString(raw.title);
  const requestedTemplate = asString(raw.circuitTemplate ?? sections.circuitTemplate);
  const explicitTemplate = CIRCUITS.some((circuit) => circuit.slug === requestedTemplate)
    ? requestedTemplate
    : "";
  const topologyMatch = matchImportedCircuit({
    components,
    connections,
    theory,
    summary: overview,
  });
  const circuitTemplate = explicitTemplate || topologyMatch?.slug || "";
  const circuitTemplateReason = explicitTemplate
    ? "The research response selected a validated circuit catalogue template."
    : topologyMatch?.reason ?? "No validated circuit template matched the imported topology evidence.";

  draft.title = title;
  draft.category = pickCategory(raw.category);
  draft.subject = asString(raw.subject);
  draft.level = pickLevel(raw.level);
  draft.summary = overview;
  draft.aim = aim;
  draft.objectives = objectives.join("\n");
  draft.apparatus = apparatus.join("\n");
  draft.theory = theory.join("\n\n");
  draft.setupIntro = asString(sections.diagram ?? sections.diagramNote);
  draft.circuitTemplate = circuitTemplate;
  draft.connections = connections.join("\n");
  draft.components = components.join("\n");
  draft.procedure = procedure.join("\n");
  draft.formulas = formulas.join("\n");
  draft.calculations = calculations.join("\n");
  draft.observationColumns = columns.join("\n");
  // A blank table for the student to fill. Never a prefilled one.
  draft.observationRows = "3";
  draft.result = result.join("\n");
  draft.precautions = precautions.join("\n");
  draft.viva = viva.join("\n");
  draft.mediaName = "";
  draft.mediaSrc = "";

  const sources = normaliseSources(
    Array.isArray(raw.sources) ? (raw.sources as { url?: unknown; title?: unknown }[]) : [],
  );

  draft.sources = sources.map((source) => `${clean(source.title)} | ${source.url}`).join("\n");

  // Keywords from the title and subject, so the record is findable by search
  // without inventing relevance terms.
  draft.keywords = [title, draft.subject, draft.category]
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.length > 0)
    .join(", ");

  draft.enabled = {
    ...draft.enabled,
    theory: theory.length > 0,
    setup: connections.length > 0,
    components: components.length > 0,
    formulas: formulas.length > 0,
    calculations: calculations.length > 0,
    observations: columns.length > 0,
    result: result.length > 0,
    precautions: precautions.length > 0,
    viva: viva.length > 0,
    media: false,
    sources: sources.length > 0,
  };

  const content: Record<ResearchSectionId, string[]> = {
    overview: overview.length > 0 ? [overview] : [],
    aim: aim.length > 0 ? [aim] : [],
    objectives,
    apparatus,
    theory,
    connections,
    procedure,
    formulas,
    observationColumns: columns,
    calculations,
    result,
    precautions,
    viva,
    components,
  };

  const present = RESEARCH_SECTIONS.filter((id) => content[id].length > 0);
  const missing = RESEARCH_SECTIONS.filter((id) => content[id].length === 0);

  return {
    draft,
    sources,
    present,
    missing,
    uncertain: asLines(raw.uncertain),
    diagramNote: draft.setupIntro,
    circuitTemplate,
    circuitTemplateReason,
  };
}

/** The sections that block saving, among those research left empty. */
export function blockingGaps(result: ResearchResult): readonly ResearchSectionId[] {
  return RESEARCH_REQUIRED.filter((id) => result.missing.includes(id));
}

/**
 * A stable key for spotting a duplicate.
 *
 * Two imports of "Zener Diode Characteristics" must not both land in the
 * library, so the review step compares this key against what is already saved.
 */
export function duplicateKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Whether a title already exists among the records the guide can see. */
export function findDuplicate<T extends { title: string }>(
  title: string,
  existing: readonly T[],
): T | undefined {
  const key = duplicateKey(title);
  if (key.length === 0) return undefined;
  return existing.find((record) => duplicateKey(record.title) === key);
}
