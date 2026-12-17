import type { Metadata } from "next";
import { Suspense } from "react";

import { ExperimentDetail } from "@/components/experiments/experiment-detail";
import { StudentExperimentGuide } from "@/components/experiments/student-experiment-guide";
import { EXPERIMENTS, getExperiment } from "@/lib/experiments";

/**
 * One experiment, e.g. `/experiments/zener-diode` or a student-saved
 * `/experiments/student-...`.
 *
 * Curated slugs are enumerated at build time so every curated experiment is
 * statically prerendered. Unknown slugs fall back to the client-side
 * `StudentExperimentGuide`, which resolves saved student/imported experiments
 * from IndexedDB (and handles missing/deleted records gracefully).
 */

type Params = { params: Promise<{ slug: string }> };

// Student records are resolved after hydration from this browser's IndexedDB;
// allow this dynamic route to block instead of making the URL param part of the
// instant-navigation shell.
export const instant = false;

export function generateStaticParams() {
  return EXPERIMENTS.map((experiment) => ({ slug: experiment.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const experiment = getExperiment(slug);

  return {
    title: experiment ? `${experiment.title} — LabReady AI` : "Experiment Guide — LabReady AI",
    description: experiment?.summary,
  };
}

async function ExperimentPageContent({ params }: Params) {
  const { slug } = await params;
  const experiment = getExperiment(slug);
  if (experiment) {
    return <ExperimentDetail experiment={experiment} />;
  }

  return <StudentExperimentGuide slug={slug} />;
}

export default function ExperimentPage({ params }: Params) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
          Loading experiment guide…
        </div>
      }
    >
      <ExperimentPageContent params={params} />
    </Suspense>
  );
}
