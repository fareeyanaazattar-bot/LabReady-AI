import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CircuitExplainer } from "@/components/circuits/circuit-explainer";
import { CIRCUITS, getCircuit } from "@/lib/circuits";

/**
 * One circuit, e.g. `/circuit/zener-regulator`.
 *
 * Slugs are enumerated at build time, so every circuit is a static page and an
 * unknown slug is a 404 rather than an empty template.
 */

type Params = { params: Promise<{ slug: string }> };

export const instant = false;

export function generateStaticParams() {
  return CIRCUITS.map((circuit) => ({ slug: circuit.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const circuit = getCircuit(slug);

  return {
    title: circuit ? `${circuit.title} — LabReady AI` : "Circuit Explainer — LabReady AI",
    description: circuit?.summary,
  };
}

export default async function CircuitPage({ params }: Params) {
  const { slug } = await params;
  const circuit = getCircuit(slug);
  if (!circuit) notFound();

  return <CircuitExplainer circuit={circuit} />;
}
