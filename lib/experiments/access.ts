import { filterExperiments, type CategoryFilter } from "./index";
import {
  CURATED_RECORDS,
  recordSummary,
  type ExperimentRecord,
} from "./model";
import type { ExperimentSummary } from "./types";

/**
 * Cross-module access to experiment records.
 *
 * This is the one place a module should look when it needs an experiment. The
 * rule it exists to enforce: an experiment is stored once, and every reader
 * goes through these functions rather than keeping a copy.
 *
 * There are two sources, and the difference matters:
 *
 * - **Curated** records are module constants. They are available on the server,
 *   during prerendering, and in the Node test suite. Every function here reads
 *   them synchronously.
 * - **Student** records live in this browser's IndexedDB, so they only exist
 *   after hydration. Callers pass them in — usually from
 *   `useStudentExperiments()` — and every function takes them as an optional
 *   second argument, which is also how the tests drive them without a browser.
 *
 * ## Which modules read what today
 *
 * | Module | Reads | State |
 * | --- | --- | --- |
 * | Experiment Guide | curated + student, search, create, edit, delete | **wired** |
 * | Lab Report Generator | curated + student, via `searchRecords` and `findRecordBySlug` | **wired** |
 * | AI Lab Assistant | curated, through `retrieveExperiments` in `lib/assistant` | curated only |
 * | Viva Questions | its own bank | not wired |
 * | Circuit Explainer | its own catalogue, joined to curated records by slug | **wired** |
 * | Troubleshooting | its own rule base | not wired |
 *
 * The Circuit Explainer's join is `lib/experiments/circuit-links.ts`: a slug
 * table rather than a duplicated record, so no experiment content changes when
 * the circuit catalogue grows. The remaining three have no join yet, and wiring
 * them would mean inventing a mapping.
 */

/** Curated records only. Safe on the server and in the test suite. */
export function curatedRecords(): readonly ExperimentRecord[] {
  return CURATED_RECORDS;
}

/** Curated records plus whatever this browser has saved, curated first. */
export function allRecords(
  student: readonly ExperimentRecord[] = [],
): readonly ExperimentRecord[] {
  return student.length === 0 ? CURATED_RECORDS : [...CURATED_RECORDS, ...student];
}

/** The projection the catalogue cards and the shared search work on. */
export function allSummaries(
  student: readonly ExperimentRecord[] = [],
): readonly ExperimentSummary[] {
  return allRecords(student).map(recordSummary);
}

/**
 * Search across both sources.
 *
 * The filtering itself is `filterExperiments`, the pure function the guide has
 * always used, so student records are searched by exactly the same rules as the
 * curated ones — title, summary, category, level and keywords, every term
 * required. The results are mapped back to records so a caller can tell a
 * student record from a curated one without a second lookup.
 */
export function searchRecords(
  query: string,
  category: CategoryFilter = "all",
  student: readonly ExperimentRecord[] = [],
): readonly ExperimentRecord[] {
  const records = allRecords(student);
  const bySlug = new Map(records.map((record) => [record.slug, record]));

  return filterExperiments(query, category, records)
    .map((summary) => bySlug.get(summary.slug))
    .filter((record): record is ExperimentRecord => record !== undefined);
}

export function findRecordBySlug(
  slug: string,
  student: readonly ExperimentRecord[] = [],
): ExperimentRecord | undefined {
  return allRecords(student).find((record) => record.slug === slug);
}

export function findRecordById(
  id: string,
  student: readonly ExperimentRecord[] = [],
): ExperimentRecord | undefined {
  return allRecords(student).find((record) => record.id === id);
}

/**
 * Resolve an experiment by its route slug or stable record id.
 * Handles URL-encoded ids (for example `student%3A...`) safely.
 */
export function findRecordBySlugOrId(
  slugOrId: string,
  student: readonly ExperimentRecord[] = [],
): ExperimentRecord | undefined {
  let decoded = slugOrId;
  try {
    decoded = decodeURIComponent(slugOrId);
  } catch {
    decoded = slugOrId;
  }

  return allRecords(student).find(
    (record) =>
      record.slug === slugOrId ||
      record.slug === decoded ||
      record.id === slugOrId ||
      record.id === decoded,
  );
}

/** Student records only, newest edit first. */
export function savedRecords(
  student: readonly ExperimentRecord[] = [],
): readonly ExperimentRecord[] {
  return [...student].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** A record's own viva questions, in the shape the guide renders. */
export function vivaFor(record: ExperimentRecord) {
  return record.viva;
}
