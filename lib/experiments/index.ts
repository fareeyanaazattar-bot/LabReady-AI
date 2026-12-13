import { ELECTRICAL_EXPERIMENTS } from "./electrical";
import { ELECTRONICS_EXPERIMENTS } from "./electronics";
import type {
  Experiment,
  ExperimentCategory,
  ExperimentSummary,
} from "./types";

/**
 * The experiment catalogue.
 *
 * This is the only place the app learns what experiments exist. The browser,
 * the detail routes and the search index are all derived from `EXPERIMENTS`, so
 * adding an experiment is adding an object to one of the two content modules —
 * no route, component or test needs to know about it.
 */

export * from "./types";
export * from "./quiz";

export const CATEGORIES = [
  {
    id: "electronics",
    label: "Electronics",
    description: "Diodes, transistors and op-amps measured on the bench.",
  },
  {
    id: "electrical",
    label: "Electrical engineering",
    description: "Network theorems, transients and resonant circuits.",
  },
] as const satisfies readonly {
  id: ExperimentCategory;
  label: string;
  description: string;
}[];

/** Catalogue order: electronics first, then electrical engineering. */
export const EXPERIMENTS: readonly Experiment[] = [
  ...ELECTRONICS_EXPERIMENTS,
  ...ELECTRICAL_EXPERIMENTS,
];

/**
 * The light-weight projection the catalogue renders and the search matches
 * against. Built once at module load rather than per render.
 */
export const EXPERIMENT_SUMMARIES: readonly ExperimentSummary[] =
  EXPERIMENTS.map((experiment) => ({
    slug: experiment.slug,
    title: experiment.title,
    category: experiment.category,
    level: experiment.level,
    summary: experiment.summary,
    keywords: experiment.keywords,
  }));

export function getExperiment(slug: string): Experiment | undefined {
  return EXPERIMENTS.find((experiment) => experiment.slug === slug);
}

export function categoryLabel(id: ExperimentCategory): string {
  return CATEGORIES.find((category) => category.id === id)?.label ?? id;
}

/** Everything the search looks at, lowercased once per call. */
function haystack(experiment: ExperimentSummary): string {
  return [
    experiment.title,
    experiment.summary,
    categoryLabel(experiment.category),
    experiment.level,
    ...experiment.keywords,
  ]
    .join(" ")
    .toLowerCase();
}

export type CategoryFilter = ExperimentCategory | "all";

/**
 * Search and category filtering.
 *
 * A query is split into words and every word must appear somewhere in the
 * experiment's title, summary, category, level or keywords — so "diode reverse"
 * finds the diode experiments rather than everything containing "diode". An
 * empty query returns the whole category, which is what the empty state shows.
 *
 * Pure and synchronous, so it is covered by the test suite without a DOM.
 */
export function filterExperiments(
  query: string,
  category: CategoryFilter = "all",
  source: readonly ExperimentSummary[] = EXPERIMENT_SUMMARIES,
): readonly ExperimentSummary[] {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((term) => term.length > 0);

  return source.filter((experiment) => {
    if (category !== "all" && experiment.category !== category) return false;
    if (terms.length === 0) return true;

    const text = haystack(experiment);
    return terms.every((term) => text.includes(term));
  });
}

/** How many experiments each category holds, for the filter chips. */
export function categoryCounts(
  source: readonly ExperimentSummary[] = EXPERIMENT_SUMMARIES,
): Record<CategoryFilter, number> {
  const counts: Record<CategoryFilter, number> = {
    all: source.length,
    electronics: 0,
    electrical: 0,
  };

  for (const experiment of source) {
    counts[experiment.category] += 1;
  }

  return counts;
}
