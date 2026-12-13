import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ExperimentDetail } from "@/components/experiments/experiment-detail";
import { EXPERIMENTS, getExperiment } from "@/lib/experiments";

/**
 * One experiment, e.g. `/experiments/zener-diode`.
 *
 * The slugs are enumerated at build time, so every experiment is a static page
 * and an unknown slug is a 404 rather than an empty template.
 */

type Params = { params: Promise<{ slug: string }> };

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

export default async function ExperimentPage({ params }: Params) {
  const { slug } = await params;
  const experiment = getExperiment(slug);
  if (!experiment) notFound();

  return <ExperimentDetail experiment={experiment} />;
}
