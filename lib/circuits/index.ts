import { BASIC_CIRCUITS } from "./basic";
import { ELECTRONIC_CIRCUITS } from "./electronic";
import type { Circuit, CircuitCategory, CircuitSummary } from "./types";

/**
 * The circuit catalogue.
 *
 * The single place the app learns what circuits exist. The library, the detail
 * routes and the search index are all derived from `CIRCUITS`, so adding a
 * circuit is adding one object to a content module — no route, component or
 * test has to know about it.
 */

export * from "./types";
export { SOLVERS, runSolver, type ExploreOutcome } from "./solve";
export { validateCircuitTopology, type TopologyValidationIssue } from "./topology";

export const CATEGORIES = [
  {
    id: "basic",
    label: "Basic electrical",
    description: "Loops, dividers and transients built from R, C and L.",
  },
  {
    id: "electronic",
    label: "Electronic",
    description: "Diodes, transistors and op-amps doing real work.",
  },
] as const satisfies readonly {
  id: CircuitCategory;
  label: string;
  description: string;
}[];

/** Catalogue order: basic electrical first, then electronic. */
export const CIRCUITS: readonly Circuit[] = [
  ...BASIC_CIRCUITS,
  ...ELECTRONIC_CIRCUITS,
];

/** The light projection the library renders and the search matches against. */
export const CIRCUIT_SUMMARIES: readonly CircuitSummary[] = CIRCUITS.map(
  (circuit) => ({
    slug: circuit.slug,
    title: circuit.title,
    category: circuit.category,
    summary: circuit.summary,
    application: circuit.application,
    keywords: circuit.keywords,
  }),
);

export function getCircuit(slug: string): Circuit | undefined {
  return CIRCUITS.find((circuit) => circuit.slug === slug);
}

export function categoryLabel(id: CircuitCategory): string {
  return CATEGORIES.find((category) => category.id === id)?.label ?? id;
}

/** Everything the search looks at, lowercased once per call. */
function haystack(circuit: CircuitSummary): string {
  return [
    circuit.title,
    circuit.summary,
    circuit.application,
    categoryLabel(circuit.category),
    ...circuit.keywords,
  ]
    .join(" ")
    .toLowerCase();
}

export type CategoryFilter = CircuitCategory | "all";

/**
 * Search and category filtering.
 *
 * A query is split into words and every word must appear somewhere in the
 * circuit's title, summary, application, category or keywords — so "zener
 * regulator" narrows to the regulator rather than everything mentioning
 * either word. An empty query returns the whole category.
 *
 * Pure and synchronous, so it is covered by the suite without a DOM.
 */
export function filterCircuits(
  query: string,
  category: CategoryFilter = "all",
  source: readonly CircuitSummary[] = CIRCUIT_SUMMARIES,
): readonly CircuitSummary[] {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length > 0);

  return source.filter((circuit) => {
    if (category !== "all" && circuit.category !== category) return false;
    if (terms.length === 0) return true;

    const text = haystack(circuit);
    return terms.every((term) => text.includes(term));
  });
}

/** How many circuits each category holds, for the filter chips. */
export function categoryCounts(
  source: readonly CircuitSummary[] = CIRCUIT_SUMMARIES,
): Record<CategoryFilter, number> {
  const counts: Record<CategoryFilter, number> = {
    all: source.length,
    basic: 0,
    electronic: 0,
  };

  for (const circuit of source) {
    counts[circuit.category] += 1;
  }

  return counts;
}
